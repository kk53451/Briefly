"""Collect only pilot telemetry over verified SSH, then summarize each recorded phase."""
import argparse
from collections import Counter
import csv
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import statistics
import subprocess


def epoch(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()


def bounds(values):
    values = [float(value) for value in values if value is not None]
    if not values:
        return None
    p95 = statistics.quantiles(values, n=100, method="inclusive")[94] if len(values) > 1 else values[0]
    return {"min": min(values), "max": max(values), "mean": statistics.mean(values), "p95": p95}


def cpu_ticks(sample):
    values = [int(value) for value in sample["host_cpu_ticks"].split()[1:9]]
    return sum(values), values[3], values[4], values[7]


def host_usage(samples):
    cpu, steal, iowait = [], [], []
    for before, after in zip(samples, samples[1:]):
        first, last = cpu_ticks(before), cpu_ticks(after)
        delta = last[0] - first[0]
        if delta > 0:
            cpu.append(100 * (delta - (last[1] - first[1]) - (last[2] - first[2])) / delta)
            iowait.append(100 * (last[2] - first[2]) / delta)
            steal.append(100 * (last[3] - first[3]) / delta)
    result = {"samples": len(samples), "host_non_idle_percent": bounds(cpu), "host_iowait_percent": bounds(iowait),
            "host_steal_percent": bounds(steal), "memory_available_bytes": bounds(sample["memory"]["MemAvailable"] for sample in samples),
            "disk_free_bytes": bounds(sample["disk_free_bytes"] for sample in samples),
            "all_process_alive_samples": all(sample["api_process_alive"] for sample in samples) if samples else None}
    if len(samples) >= 2:
        first, last = samples[0], samples[-1]
        seconds = last["at"] - first["at"]
        def disk(sample):
            return next((line.split() for line in sample["disk_io"].splitlines() if line.split()[2] == "sda"), None)
        def network(sample):
            return next((line.split(":", 1)[1].split() for line in sample["network"].splitlines() if line.split(":", 1)[0].strip() == "ens3"), None)
        start_disk, end_disk = disk(first), disk(last)
        start_net, end_net = network(first), network(last)
        if start_disk and end_disk:
            result["disk_io"] = {"device": "sda", "window_seconds": seconds,
                                 "read_bytes": (int(end_disk[5]) - int(start_disk[5])) * 512,
                                 "written_bytes": (int(end_disk[9]) - int(start_disk[9])) * 512,
                                 "busy_percent": (int(end_disk[12]) - int(start_disk[12])) / (seconds * 10)}
        if start_net and end_net:
            result["network"] = {"interface": "ens3", "window_seconds": seconds,
                                 "received_bytes": int(end_net[0]) - int(start_net[0]),
                                 "transmitted_bytes": int(end_net[8]) - int(start_net[8])}
    return result


def remote_telemetry(args, started_at):
    # The script reads only named pilot logs and selected Docker state fields. No env/config/keys.
    remote = r'''
import json, subprocess
from pathlib import Path
def output(args): return subprocess.check_output(args,text=True,stderr=subprocess.DEVNULL)
api=[]
errors=[]
logs=subprocess.run(['sudo','docker','logs','--timestamps','--since',STARTED_AT,'oracle-api-1'],capture_output=True,text=True,check=True)
for line in (logs.stdout+'\n'+logs.stderr).splitlines():
    brace=line.find('{')
    if brace < 0: continue
    try: sample=json.loads(line[brace:])
    except json.JSONDecodeError: continue
    if sample.get('event')=='pilot_metrics': api.append(sample)
    if sample.get('event')=='api_error':
        sample['at']=line[:brace].strip()
        errors.append(sample)
host=[]
for line in Path(HOST_LOG).read_text().splitlines():
    try: host.append(json.loads(line))
    except json.JSONDecodeError: pass
fmt='{"id":"{{.Id}}","image":"{{.Image}}","started_at":"{{.State.StartedAt}}","restart_count":{{.RestartCount}},"oom_killed":{{.State.OOMKilled}},"running":{{.State.Running}}}'
state=json.loads(output(['sudo','docker','inspect','--format',fmt,'oracle-api-1']))
print(json.dumps({'api_samples':api,'api_errors':errors,'host_samples':host,'container_state':state}))
'''.replace("STARTED_AT", repr(started_at)).replace("HOST_LOG", repr(args.host_log))
    result = subprocess.run(["ssh", "-i", str(args.ssh_key.resolve()), "-o", f"UserKnownHostsFile={args.known_hosts.resolve()}",
                             "-o", "StrictHostKeyChecking=yes", args.ssh_host, "python3 -"],
                            input=remote, text=True, capture_output=True, check=True)
    return json.loads(result.stdout)


def summarize_run(run, telemetry):
    directory = Path(run["directory"])
    summary = json.loads((directory / "summary.json").read_text(encoding="utf-8"))
    start, finish = epoch(run["started_at"]), epoch(run["finished_at"])
    api = [sample for sample in telemetry["api_samples"] if start <= epoch(sample["at"]) <= finish]
    errors = [sample for sample in telemetry["api_errors"] if start <= epoch(sample["at"]) <= finish]
    host = [sample for sample in telemetry["host_samples"] if start <= sample["at"] <= finish]
    generator_file = directory / "generator.csv"
    generator = list(csv.DictReader(generator_file.open(encoding="utf-8-sig", newline=""))) if generator_file.exists() else []
    def numeric(field):
        return [float(sample[field]) for sample in generator if sample.get(field)]
    metrics = summary["metrics"]
    duration = metrics["http_req_duration"]["values"]
    thresholds = {name: value["thresholds"] for name, value in metrics.items() if value.get("thresholds")}
    failed_thresholds = [f"{name}:{threshold}" for name, checks in thresholds.items() for threshold, result in checks.items() if not result["ok"]]
    return {"stage": run["stage"], "requested_rps": run["rate"], "status": run["status"],
            "started_at": run["started_at"], "finished_at": run["finished_at"], "http_requests": metrics["http_reqs"]["values"]["count"],
            "actual_rps": metrics["http_reqs"]["values"]["rate"], "latency_ms": duration,
            "http_error_rate": metrics["http_req_failed"]["values"]["rate"], "check_rate": metrics["checks"]["values"]["rate"],
            "dropped_iterations": metrics.get("dropped_iterations", {}).get("values", {}).get("count", 0), "failed_thresholds": failed_thresholds,
            "endpoint_latency_ms": {name[len("http_req_duration{"):-1]: value["values"] for name, value in metrics.items() if name.startswith("http_req_duration{endpoint:")},
            "network_timing_ms": {name: metrics[name]["values"] for name in ["http_req_blocked", "http_req_connecting", "http_req_tls_handshaking", "http_req_waiting", "http_req_receiving"] if name in metrics},
            "api": {"samples": len(api), "observed_sqlite_errors": dict(Counter(sample.get("sqlite_code", "non_sqlite") for sample in errors)),
                    "sqlite_wait_duration": "Not instrumented; error counts do not measure internal waits", "cpu_one_core_percent": bounds(sample["cpu_one_core_percent"] for sample in api),
                    "rss_bytes": bounds(sample["rss_bytes"] for sample in api), "event_loop_p99_ms": bounds(sample["event_loop_p99_ms"] for sample in api),
                    "event_loop_max_ms": bounds(sample["event_loop_max_ms"] for sample in api), "wal_bytes": bounds(sample["wal_bytes"] for sample in api)},
            "host": host_usage(host),
            "generator": {"samples": len(generator), "monitor_exit_code": run.get("generator_monitor_exit_code"),
                          "cpu_percent_of_host": bounds(numeric("generator_cpu_percent_of_host")), "host_cpu_percent": bounds(numeric("host_cpu_percent")),
                          "working_set_bytes": bounds(numeric("generator_working_set_bytes"))}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--experiment", type=Path, required=True)
    parser.add_argument("--ssh-host", required=True)
    parser.add_argument("--ssh-key", type=Path, required=True)
    parser.add_argument("--known-hosts", type=Path, required=True)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--from-run", type=int, default=1, help="First run number in this unchanged-deployment epoch")
    parser.add_argument("--epoch", help="Separate output suffix, e.g. epoch2; preserve previous evidence")
    parser.add_argument("--host-log", default="/home/ubuntu/briefly-host-monitor.jsonl")
    args = parser.parse_args()
    if args.from_run < 1 or (args.epoch and not re.fullmatch(r"[A-Za-z0-9_-]{1,32}", args.epoch)):
        parser.error("from-run must be positive and epoch must be a simple output label")
    if not (args.host_log.startswith("/home/ubuntu/briefly-host-monitor") and args.host_log.endswith(".jsonl")):
        parser.error("host-log must name a pilot host-monitor JSONL under /home/ubuntu")
    budget = json.loads((args.experiment / "budget.json").read_text(encoding="utf-8"))
    selected = [run for run in budget["runs"] if run["run_number"] >= args.from_run]
    if not selected:
        parser.error("No runs exist for this epoch yet")
    telemetry = remote_telemetry(args, selected[0]["started_at"])
    suffix = f"-{args.epoch}" if args.epoch else ""
    raw_path = args.experiment / f"server-telemetry{suffix}.json"
    raw_path.write_text(json.dumps(telemetry), encoding="utf-8")
    completed = [run for run in selected if run["status"] != "running" and (Path(run["directory"]) / "summary.json").exists()]
    results = {"schema_version": 1, "target": budget["target"], "container_after": telemetry["container_state"],
               "phases": [summarize_run(run, telemetry) for run in completed],
               "raw_telemetry": {"path": str(raw_path.resolve()), "sha256": hashlib.sha256(raw_path.read_bytes()).hexdigest()},
               "limitation": "Short exploratory stages only; sustained maximum, spike recovery and soak not established"}
    results_path = args.experiment / f"results{suffix}.json"
    results_path.write_text(json.dumps(results, indent=2), encoding="utf-8")
    if args.manifest:
        manifest = json.loads(args.manifest.read_text(encoding="utf-8-sig"))
        manifest["load_results"] = results
        manifest["metrics_source"] = "infra/oracle/metrics.mjs loaded by Dockerfile --import; five-second observation cadence"
        args.manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"completed_phases": len(completed), "container_state": telemetry["container_state"],
                      "results_path": str(results_path.resolve())}))


if __name__ == "__main__": main()
