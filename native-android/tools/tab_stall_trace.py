"""Summarize app RenderThread flushes in an Android text atrace of alternating tab taps."""
import argparse
from bisect import bisect_right
from collections import Counter, defaultdict
import json
from pathlib import Path
import re


EVENT = re.compile(r"-(\d+)\s+(?:\(\s*[\d-]+\s*\)\s*)?\[(\d+)\]\s+\S+\s+(\d+\.\d+):\s+(\w+):\s*(.*)$")
SWITCH = re.compile(r"prev_pid=(\d+).*?prev_state=(\S+).*?next_pid=(\d+)")
INTEREST = {"flush commands", "ShaderCache::load", "ShaderCache::store", "DrawFrame", "Record View#draw()"}


def read_markers(path, pid):
    stacks = defaultdict(list)
    slices = []
    header = None
    with path.open(encoding="utf-8-sig", errors="replace") as source:
        for line_no, line in enumerate(source, 1):
            if "entries-in-buffer/entries-written:" in line:
                header = list(map(int, re.search(r": (\d+)/(\d+)", line).groups()))
            if "tracing_mark_write:" not in line:
                continue
            m = EVENT.search(line)
            if not m:
                continue
            tid, cpu, ts, _, value = m.groups()
            tid, cpu, ts = int(tid), int(cpu), float(ts) * 1000
            if value.startswith(f"B|{pid}|"):
                stacks[tid].append((ts, value.split("|", 2)[2], cpu, line_no))
            elif (value == "E" or value == f"E|{pid}") and stacks[tid]:
                start, name, start_cpu, first_line = stacks[tid].pop()
                if name in INTEREST or (tid == pid and name.startswith("Choreographer#doFrame")):
                    slices.append((start, ts, name, tid, start_cpu, first_line))
    return sorted(slices), header


def read_scheduler(path, pid, tids):
    states = defaultdict(list)
    frequencies = defaultdict(list)
    blocked = defaultdict(list)
    mali_fences = {}
    observed = Counter()
    with path.open(encoding="utf-8-sig", errors="replace") as source:
        for line in source:
            if not any(tag in line for tag in ("sched_", "frequency:", "fence_", "mali_", "kgsl_")):
                continue
            m = EVENT.search(line)
            if not m:
                continue
            _, cpu, ts, name, fields = m.groups()
            ts, cpu = float(ts) * 1000, int(cpu)
            if name == "tracing_mark_write":
                continue
            observed[name] += 1
            if name == "sched_switch":
                change = SWITCH.search(fields)
                if change:
                    prev, state, nxt = change.groups()
                    if int(prev) in tids:
                        states[int(prev)].append((ts, "runnable" if state.startswith("R") else state, cpu))
                    if int(nxt) in tids:
                        states[int(nxt)].append((ts, "running", cpu))
            elif name in ("sched_wakeup", "sched_wakeup_new"):
                task = re.search(r"\bpid=(\d+)", fields)
                if task and int(task[1]) in tids and "success=0" not in fields:
                    states[int(task[1])].append((ts, "woken", cpu))
            elif name == "cpu_frequency":
                freq = re.search(r"state=(\d+) cpu_id=(\d+)", fields)
                if freq:
                    frequencies[int(freq[2])].append((ts, int(freq[1])))
            elif name == "sched_blocked_reason":
                task = re.search(r"\bpid=(\d+)", fields)
                if task and int(task[1]) in tids:
                    blocked[int(task[1])].append((ts, fields))
            elif name in ("fence_init", "fence_signaled") and "driver=mali " in fields:
                key = re.search(r"context=(\d+) seqno=(\d+)", fields)
                if key:
                    key = key.groups()
                    if name == "fence_init" and re.search(rf"\(\s*{pid}\s*\)", line[:m.start(2)]):
                        mali_fences[key] = [ts, None]
                    elif name == "fence_signaled" and key in mali_fences:
                        mali_fences[key][1] = ts
    return states, frequencies, blocked, observed, list(mali_fences.values())


def cpu_time(start, end, cpu, switches, frequencies, blocked):
    # The thread emitted the begin marker itself, so it is running at start.
    spans = [(start, "running", cpu)]
    for ts, state, core in switches:
        if start < ts < end:
            if state == "woken":
                if spans[-1][1] in ("running", "runnable"):
                    continue
                state = "runnable"
            spans.append((ts, state, core))
    spans.append((end, "", cpu))
    totals, speeds = Counter(), Counter()
    for (left, state, core), (right, _, _) in zip(spans, spans[1:]):
        totals[state] += right - left
        if state == "running":
            freq = frequencies[core]
            index = bisect_right(freq, (left, float("inf")))
            speed = freq[index - 1][1] if index else "unknown"
            for when, next_speed in freq[index:]:
                if when >= right:
                    break
                speeds[f"cpu{core}@{speed}"] += when - left
                left, speed = when, next_speed
            speeds[f"cpu{core}@{speed}"] += right - left
    return {
        "state_ms": {k: round(v, 3) for k, v in totals.items()},
        "running_ms_by_cpu_khz": {k: round(v, 3) for k, v in speeds.items()},
        "blocked_reasons": [text for ts, text in blocked if start < ts < end],
    }


def analyze(path, pid):
    slices, header = read_markers(path, pid)
    flushes = [s for s in slices if s[2] == "flush commands"]
    states, frequencies, blocked, observed, fences = read_scheduler(path, pid, {s[3] for s in flushes})
    frames = [s for s in slices if s[3] == pid and s[2].startswith("Choreographer#doFrame")]
    groups = []
    for frame in frames:
        if not groups or frame[0] - groups[-1][-1][1] > 250:
            groups.append([])
        groups[-1].append(frame)
    starts = [group[0][0] for group in groups]
    detail = []
    for a, b, _, tid, cpu, line in flushes:
        group = bisect_right(starts, a)
        callbacks = [
            {"name": s[2], "offset_ms": round(s[0]-a, 3), "duration_ms": round(s[1]-s[0], 3)}
            for s in slices if s[3] == tid and s[2].startswith("ShaderCache::") and a <= s[0] <= s[1] <= b
        ]
        entry = {"line": line, "tap": group or None, "flush_ms": round(b-a, 3), "shader_callbacks": callbacks}
        # The init belongs to a worker in the target process. Its signal can
        # come from a kernel worker; neither marker proves this thread waited.
        if observed["fence_init"]:
            entry["app_mali_fences_created_in_flush"] = [
                {"init_offset_ms": round(created-a, 3), "init_to_signal_ms": round(signaled-created, 3) if signaled is not None else None}
                for created, signaled in fences if a <= created <= b
            ]
        if header and header[0] == header[1] and observed["sched_switch"] and states[tid]:
            entry.update(cpu_time(a, b, cpu, states[tid], frequencies, blocked[tid]))
        detail.append(entry)
    return {
        "entries_buffered_written": header, "events": dict(observed), "tap_count": len(groups),
        "peak_ui_ms_per_tap": [round(max(s[1]-s[0] for s in group), 3) for group in groups],
        "flushes": detail,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trace", type=Path)
    parser.add_argument("--pid", type=int, help="Defaults to adjacent .pid file")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    pid = args.pid or int(args.trace.with_suffix(".pid").read_text(encoding="utf-8-sig").strip())
    report = json.dumps(analyze(args.trace, pid), indent=2)
    if args.output:
        args.output.write_text(report + "\n", encoding="utf8")
    else:
        print(report)
