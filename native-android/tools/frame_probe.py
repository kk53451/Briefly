"""Measure HWUI frames on an explicitly selected, already provisioned Android target."""
import argparse
from collections import Counter
import hashlib
import xml.etree.ElementTree as ET
import csv
import io
import json
import math
from pathlib import Path
import re
import shlex
import statistics
import subprocess
import time


def presentation_times(dump):
    # Android 10 FrameTracker::dumpStats: desiredPresent, actualPresent, frameReady.
    timestamps = set()
    for line in dump.splitlines()[1:]:
        fields = line.split()
        if len(fields) == 3 and fields[1].isdigit():
            timestamp = int(fields[1])
            if 0 < timestamp < 2**63 - 1:
                timestamps.add(timestamp)
    return sorted(timestamps)


def hwui_histogram(dump):
    line = re.search(r"^HISTOGRAM: (.+)$", dump, re.MULTILINE)
    return Counter({int(ms): int(count) for ms, count in re.findall(r"(\d+)ms=(\d+)", line[1])}) if line else Counter()


def percentile_bucket(histogram, quantile):
    rank = math.ceil(sum(histogram.values()) * quantile)
    for ms, count in sorted(histogram.items()):
        rank -= count
        if rank <= 0:
            return ms


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, required=True)
    ap.add_argument("--serial", required=True)
    ap.add_argument("--output", type=Path, required=True)
    ap.add_argument("--package", default="com.briefly.preview.benchmark")
    ap.add_argument("--scenario", action="append", choices=["home-scroll", "feed-swipe", "home-category", "player-sheet", "tab-switch"])
    ap.add_argument("--trials", type=int, default=5, help="Measured gesture pairs after one warm-up")
    args = ap.parse_args()
    if args.trials < 1:
        ap.error("--trials must be positive")
    adb = ["adb", "-P", str(args.port), "-s", args.serial]

    def shell(*words):
        command = adb + ["shell", shlex.join(map(str, words))]
        try:
            return subprocess.check_output(command, encoding="utf-8", stderr=subprocess.PIPE, timeout=30)
        except subprocess.CalledProcessError as error:
            # Windows adb can briefly lose the private server. Retry only reads; repeating input would invalidate a sample.
            if words[0] not in {"cat", "dumpsys", "getprop", "wm", "pm"} or "cannot connect to daemon" not in (error.stderr or ""):
                raise
            time.sleep(1)
            return subprocess.check_output(command, encoding="utf-8", timeout=30)

    def send_input(gesture):
        window = shell("dumpsys", "window")
        focus = next((line for line in window.splitlines() if "mCurrentFocus=" in line), "")
        if args.package + "/" not in focus:
            raise RuntimeError(f"Foreground changed before {gesture[0]}; discard this measurement")
        shell("input", *gesture)

    size = re.findall(r"(\d+)x(\d+)", shell("wm", "size"))[-1]
    width, height = map(int, size)
    args.output.mkdir(exist_ok=True, parents=True)
    display = shell("dumpsys","display")
    (args.output/"display.txt").write_text(display, encoding="utf-8")
    package_info = shell("dumpsys","package",args.package)
    apk = next(path.removeprefix("package:") for path in shell("pm","path",args.package).splitlines() if path.endswith("/base.apk"))
    digest = hashlib.sha256()
    with subprocess.Popen(adb + ["exec-out","cat",apk], stdout=subprocess.PIPE) as stream:
        for chunk in iter(lambda: stream.stdout.read(1024 * 1024), b""):
            digest.update(chunk)
        if stream.wait() != 0:
            raise RuntimeError("Cannot identify installed APK")
    latency = shell("dumpsys", "SurfaceFlinger", "--latency").splitlines()
    nominal_ms = int(latency[0]) / 1e6 if latency and latency[0].isdigit() and int(latency[0]) > 0 else None
    result = {"nominal_period_ms": nominal_ms, "model": shell("getprop","ro.product.model").strip(), "device": args.serial,
              "package": args.package, "apk_sha256": digest.hexdigest(),
              "version_code": re.search(r"versionCode=(\d+)",package_info)[1],
              "version_name": re.search(r"versionName=([^\s]+)",package_info)[1],
              "display_size": size, "density": shell("wm","density").strip(),
              "display_info": next((line.strip() for line in display.splitlines() if "DisplayDeviceInfo{" in line),None),
              "scenarios": {}}

    def ui():
        file = "/data/local/tmp/briefly-frame-window.xml"
        shell("uiautomator","dump",file)
        return [node.attrib for node in ET.fromstring(shell("cat",file)).iter("node")
                if node.get("package") == args.package]

    def bounds(node):
        return tuple(map(int,re.findall(r"-?\d+",node["bounds"])))

    def tap_text(nodes,label):
        node = next(n for n in nodes if n["text"] == label)
        x,y,r,b = bounds(node)
        return ("tap",(x+r)//2,(y+b)//2)

    def handle(nodes,expanded):
        # The sheet handle spans the display and is 36dp tall.
        candidates = [bounds(n) for n in nodes if n["clickable"]=="true"]
        candidates = [(l,t,r,b) for l,t,r,b in candidates if r-l > width*.9 and
                      0 < b-t < height*.09 and (t < height*.2 if expanded else t > height*.70)]
        if not candidates:
            raise RuntimeError("Player drag handle missing")
        l,t,r,b = min(candidates,key=lambda box: box[1])
        x,y = (l+r)//2,(t+b)//2
        return ("swipe",x,y,x,int(height*(.86 if expanded else .15)),315)

    def launch(route):
        shell("am","start","-W","-a","android.intent.action.VIEW","-d","briefly-preview://"+route,"-p",args.package)
        time.sleep(1)

    for label,route,pairs in [
        ("home-scroll","/?view=world",[(.5,.78,.5,.32),(.5,.32,.5,.78)]),
        ("feed-swipe","/feed",[(.85,.51,.15,.51),(.15,.51,.85,.51)]),
        ("home-category","/?view=recent",[]),
        ("player-sheet","/player",[]),
        ("tab-switch","/",[]),
    ]:
        if label == "tab-switch" and not args.scenario:
            continue
        if args.scenario and label not in args.scenario:
            continue
        if label == "player-sheet":
            launch("/edition")
        launch(route)
        gestures = [("swipe",int(x*width),int(y*height),int(ex*width),int(ey*height),320)
                    for x,y,ex,ey in pairs]
        if gestures:
            def visible_content():
                return {(n["text"],n["bounds"]) for n in ui() if n["text"]}
            before = visible_content()
            send_input(gestures[0])
            time.sleep(.8)
            after = visible_content()
            if not before or not after or before == after:
                raise RuntimeError(f"{label} gesture did not change visible content")
            send_input(gestures[1])
            time.sleep(.8)
        if label == "tab-switch":
            first = tap_text(ui(), "피드")
            send_input(first)
            time.sleep(.65)
            feed = ui()
            if not any(n["text"] == "팔로잉" for n in feed):
                raise RuntimeError("Feed tab was not opened")
            second = tap_text(feed, "홈")
            send_input(second)
            time.sleep(.65)
            if not any(n["text"] == "세계" for n in ui()):
                raise RuntimeError("Home tab was not restored")
            gestures = [first, second]
        if label in ("home-category","player-sheet"):
            initial = ui()
            first = tap_text(initial,"세계") if label=="home-category" else handle(initial,True)
            send_input(first)
            time.sleep(.8)
            changed = ui()
            labels = {n["text"] for n in changed}
            if label=="home-category" and "주요 뉴스" not in labels:
                raise RuntimeError("World category not visible after category tap")
            if label=="player-sheet" and not any("BRIEFLY · 024" in title for title in labels):
                raise RuntimeError("Player failed to collapse onto reader")
            second = tap_text(changed,"최신") if label=="home-category" else handle(changed,False)
            send_input(second)
            time.sleep(.8)
            reverted = ui()
            if label=="home-category" and any(n["text"]=="주요 뉴스" for n in reverted):
                raise RuntimeError("Recent category was not restored")
            if label=="player-sheet" and not any(n["text"]=="+10초" for n in reverted):
                raise RuntimeError("Full player was not restored")
            gestures = [first,second]
        batches = []
        # Snapshot a single app buffer layer around each gesture, excluding inter-gesture idle.
        layers = shell("dumpsys", "SurfaceFlinger", "--list").splitlines()
        candidates = [name.strip() for name in layers
                      if name.strip().startswith(args.package + "/") and "MainActivity" in name]
        layer = None
        for candidate in candidates:
            snapshot = shell("dumpsys", "SurfaceFlinger", "--latency", candidate)
            if presentation_times(snapshot):
                if layer is not None:
                    layer = None  # ambiguous: never combine multiple surfaces
                    break
                layer = candidate
        intervals = []
        missing_gestures = 0
        transitions = []
        aggregate_counts = []
        histogram = Counter()
        missed_frame_deadlines = []
        for trial in range(args.trials + 1):
            seen = set()
            roundtrip = []
            shell("dumpsys","gfxinfo",args.package,"reset")
            for number, gesture in enumerate(gestures):
                if trial and layer:
                    before = presentation_times(shell("dumpsys", "SurfaceFlinger", "--latency", layer))
                send_input(gesture)
                time.sleep(.65)
                if trial and label == "tab-switch":
                    stats = shell("dumpsys", "gfxinfo", args.package, "framestats")
                    (args.output / f"{label}-{trial}-{number}-hwui.txt").write_text(stats, encoding="utf-8")
                    frames = {}
                    for block in stats.split("---PROFILEDATA---")[1::2]:
                        for row in csv.DictReader(io.StringIO(block.strip())):
                            if row.get("Flags") == "0":
                                start, end = int(row["IntendedVsync"]), int(row["FrameCompleted"])
                                if start not in seen and start < end < 2**63-1:
                                    frames[start] = (end-start)/1e6
                    seen.update(frames)
                    if frames:
                        spans = list(frames.values())
                        roundtrip.extend(spans)
                        transitions.append({"trial":trial,"destination":("feed","home")[number],
                            "frame_count":len(spans),"first_observed_frame_ms":round(frames[min(frames)],2),
                            "longest_observed_frame_ms":round(max(spans),2)})
                    else:
                        transitions.append({"trial":trial,"destination":("feed","home")[number],"frame_count":0,
                            "first_observed_frame_ms":None,"longest_observed_frame_ms":None})
                if trial and layer:
                    snapshot = shell("dumpsys", "SurfaceFlinger", "--latency", layer)
                    cutoff = before[-1] if before else None
                    evidence = f"# preceding actualPresentTime cutoff (ns): {cutoff}\n" + snapshot
                    (args.output / f"{label}-{trial}-{number}-surface.txt").write_text(evidence, encoding="utf-8")
                    samples = [t for t in presentation_times(snapshot) if before and t > before[-1]]
                    if len(samples) < 2:
                        missing_gestures += 1
                    intervals.extend((b-a)/1e6 for a,b in zip(samples, samples[1:]))
            if len(roundtrip) >= 10:
                transitions[-1]["roundtrip_frame_p95_ms"] = round(sorted(roundtrip)[math.ceil(len(roundtrip)*.95)-1],2)
            dump = shell("dumpsys","gfxinfo",args.package,"framestats")
            if trial == 0:
                continue  # warm-up
            (args.output / f"{label}-{trial}.txt").write_text(dump,encoding="utf-8")
            total = re.search(r"^Total frames rendered:\s*(\d+)", dump, re.MULTILINE)
            janky = re.search(r"^Janky frames:\s*(\d+)", dump, re.MULTILINE)
            if total and janky:
                aggregate_counts.append((int(total[1]), int(janky[1])))
            histogram.update(hwui_histogram(dump))
            missed = re.search(r"^Number Frame deadline missed:\s*(\d+)", dump, re.MULTILINE)
            if missed:
                missed_frame_deadlines.append(int(missed[1]))
            for block in dump.split("---PROFILEDATA---")[1::2]:
                for row in csv.DictReader(io.StringIO(block.strip())):
                    if row.get("Flags") != "0":
                        continue
                    start, end = int(row["IntendedVsync"]), int(row["FrameCompleted"])
                    interval = int(row.get("FrameInterval") or 0)
                    deadline = int(row.get("FrameDeadline") or 0)
                    if end > start and end < 2**63-1:
                        batches.append(((end-start)/1e6, interval/1e6, end > deadline if start < deadline < 2**63-1 else None))
        reported = sum(total for total, _ in aggregate_counts)
        if not batches and not intervals and not reported:
            raise RuntimeError(f"{label} produced no usable frame data")
        # Some Samsung Android 10 builds return just two HWUI CSV rows for a full gesture.
        representative = len(batches) >= 10 and (not reported or len(batches) >= reported * .5)
        timings = sorted(n for n,_,_ in batches)
        deadlines = [m for _,_,m in batches if m is not None]
        periods = [p for _,p,_ in batches if 1 < p < 100]
        result["scenarios"][label] = {
            "presentation_layer": layer,
            "presentation_intervals": len(intervals),
            "gestures_without_presentation_samples": missing_gestures if layer else args.trials * len(gestures),
            "active_present_rate_hz": round(1000 * len(intervals) / sum(intervals), 2) if intervals else None,
            "present_gap_p95_ms": round(sorted(intervals)[math.ceil(len(intervals)*.95)-1],2) if intervals else None,
            "estimated_skipped_present_slots": sum(max(0, round(gap/nominal_ms)-1) for gap in intervals) if intervals and nominal_ms else None,
            "platform_rendered_frames": reported if aggregate_counts else None,
            "platform_janky_frames": sum(janky for _, janky in aggregate_counts) if aggregate_counts else None,
            "frames": len(timings), "frame_interval_ms": round(statistics.median(periods),2) if periods else None,
            "p50_ms": round(statistics.median(timings),2) if representative else None,
            "p95_ms": round(timings[math.ceil(len(timings)*.95)-1],2) if representative else None,
            "p99_ms": round(timings[math.ceil(len(timings)*.99)-1],2) if representative else None,
            "missed_deadlines": sum(deadlines) if deadlines else None,
            "deadline_samples": len(deadlines),
            "elapsed_above_nominal_period": sum(t > nominal_ms for t in timings) if nominal_ms else None,
        }
        if transitions:
            result["scenarios"][label]["tab_switch_hwui_timings"] = transitions
        if reported and sum(histogram.values()) == reported:
            result["scenarios"][label]["platform_frame_time_p95_bucket_ms"] = percentile_bucket(histogram, .95)
            result["scenarios"][label]["platform_frame_time_p99_bucket_ms"] = percentile_bucket(histogram, .99)
        if len(missed_frame_deadlines) == args.trials:
            result["scenarios"][label]["platform_missed_frame_deadlines"] = sum(missed_frame_deadlines)
        (args.output/"summary.json").write_text(json.dumps(result,indent=2),encoding="utf-8")
    print(json.dumps(result,indent=2))


if __name__ == "__main__":
    main()
