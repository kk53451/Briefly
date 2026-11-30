"""Local k6 launcher with a persistent, conservative first-experiment budget."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import time
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
MAX_REQUESTS = 5_000_000
MAX_SECONDS = 4 * 3600
DURATIONS = {"smoke": 120, "warmup": 180, "sweep": 180, "confirm": 1800, "spike": 180, "soak": 3600, "probe": 10}
SWEEP_RATES = [1, 5, 10, 25, 50, 100, 200, 400]


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def target_origin(value, allow_local=False):
    parsed = urlsplit(value)
    local = parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    if parsed.username or parsed.password or parsed.path not in {"", "/"} or parsed.query or parsed.fragment or not parsed.hostname:
        raise ValueError("Target must be an origin without credentials, path, query or fragment")
    if parsed.scheme != "https" and not (allow_local and local and parsed.scheme == "http"):
        raise ValueError("HTTPS is required; only explicit localhost development may use HTTP")
    return f"{parsed.scheme}://{parsed.netloc}"


def phase_budget(stage, rate):
    if stage not in DURATIONS or not isinstance(rate, int) or not 1 <= rate <= 400:
        raise ValueError("Stage must be known and rate must be an integer in 1..400")
    if stage == "probe" and rate != 10:
        raise ValueError("Local probe is fixed at 10 RPS for 10 seconds")
    duration = DURATIONS[stage]
    # Every iteration sends one request, redirects/retries/setup HTTP are absent.
    # k6 can start one boundary iteration at the duration endpoint of each scenario.
    requests = rate * (240 if stage == "spike" else duration) + (3 if stage == "spike" else 1)
    return {"stage": stage, "rate": rate, "duration_seconds": duration, "reserved_requests": requests,
            "reserved_seconds": duration + 25}  # 5s graceful stop + 20s startup/summary margin


def experiment_plan(candidate):
    stages = [phase_budget("smoke", 1), phase_budget("warmup", 5)]
    stages += [phase_budget("sweep", rate) for rate in SWEEP_RATES]
    stages += [phase_budget("confirm", candidate) for _ in range(3)]
    stages += [phase_budget("spike", candidate), phase_budget("soak", math.floor(candidate * .6) or 1)]
    return {"candidate_rps": candidate, "stages": stages,
            "reserved_requests": sum(stage["reserved_requests"] for stage in stages),
            "reserved_seconds": sum(stage["reserved_seconds"] for stage in stages),
            "maximum_requests": MAX_REQUESTS, "maximum_seconds": MAX_SECONDS}


def reserve(budget, phase, origin, now):
    if budget["target"] != origin:
        raise ValueError("An experiment cannot change its target")
    if any(run["status"] == "running" for run in budget["runs"]):
        raise ValueError("A previous run is unfinished; reconcile it before further load")
    requests = sum(run["reserved_requests"] for run in budget["runs"]) + phase["reserved_requests"]
    seconds = sum(run["reserved_seconds"] for run in budget["runs"]) + phase["reserved_seconds"]
    remaining_wall = MAX_SECONDS - (now - budget["started_epoch"])
    if requests > MAX_REQUESTS or seconds > MAX_SECONDS or phase["reserved_seconds"] > remaining_wall:
        raise ValueError("First-experiment 5M request / 4h budget would be exceeded")
    return {**phase, "status": "running", "started_at": utc_now(), "run_number": len(budget["runs"]) + 1}


def write_json(path, data):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(path)


def fixture_manifest(path):
    raw = path.read_bytes()
    fixture = json.loads(raw)
    expiry = datetime.fromisoformat(fixture["expires_at"].replace("Z", "+00:00"))
    if fixture.get("schema_version") != 1 or expiry.tzinfo is None or (expiry - datetime.now(timezone.utc)).total_seconds() < 6 * 3600:
        raise ValueError("Fixture must have schema1 and sessions valid for at least six more hours")
    return {key: fixture.get(key) for key in ["schema_version", "seed", "created_at", "expires_at", "counts"]} | {"sha256": hashlib.sha256(raw).hexdigest()}


def run_phase(args):
    origin = target_origin(args.target, args.allow_local)
    if not args.deployment_ready:
        raise ValueError("--deployment-ready is required after target ownership, HTTPS and fixture deployment are verified")
    if args.stage == "probe" and urlsplit(origin).hostname not in {"localhost", "127.0.0.1", "::1"}:
        raise ValueError("Probe is restricted to localhost")
    phase = phase_budget(args.stage, args.rate)
    preallocated_vus = args.preallocated_vus if args.preallocated_vus is not None else max(20, math.ceil(args.rate * 1.5))
    max_vus = args.max_vus if args.max_vus is not None else max(50, args.rate * 3)
    if preallocated_vus < 1 or max_vus < preallocated_vus:
        raise ValueError("VU limits must be positive and max-vus must be at least preallocated-vus")
    fixture_path = args.fixture.resolve()
    fixture = fixture_manifest(fixture_path)
    executable = shutil.which(args.k6)
    if executable is None:
        raise ValueError("k6 was not found; provide --k6 with the official local executable path")
    experiment = args.experiment.resolve()
    experiment.mkdir(parents=True, exist_ok=True)
    lock = experiment / "budget.lock"
    try:
        descriptor = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        raise ValueError("Experiment is locked. Check for an active generator before reconciling its lock") from None
    os.close(descriptor)
    try:
        budget_path = experiment / "budget.json"
        now = time.time()
        budget = json.loads(budget_path.read_text(encoding="utf-8")) if budget_path.exists() else {
            "schema_version": 1, "target": origin, "started_at": utc_now(), "started_epoch": now, "runs": []}
        for previous in budget["runs"]:
            actual = previous.get("actual_http_requests")
            if isinstance(actual, int) and actual > previous["reserved_requests"]:
                previous["original_reserved_requests"] = previous["reserved_requests"]
                previous["reserved_requests"] = actual
        run = reserve(budget, phase, origin, now)
        run_dir = experiment / f"{run['run_number']:02d}-{args.stage}-{args.rate}rps"
        run_dir.mkdir(exist_ok=False)
        summary_path = run_dir / "summary.json"
        config_path = run_dir / "k6-config.json"
        write_json(config_path, {})  # Ignore any personal k6 debug/exporter configuration.
        harness_dir = run_dir / "harness"
        harness_dir.mkdir()
        harness_hashes = {}
        for source_name in ["api.js", "workload.js", "run.py", "monitor-generator.ps1"]:
            content = (ROOT / source_name).read_bytes()
            (harness_dir / source_name).write_bytes(content)
            harness_hashes[source_name] = hashlib.sha256(content).hexdigest()
        run["directory"] = str(run_dir)
        budget["runs"].append(run)
        write_json(budget_path, budget)  # Reserve before k6 starts; unknown failures are never refunded.
        version = subprocess.run([executable, "version"], capture_output=True, text=True, check=True).stdout.strip()
        revision = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        dirty = bool(subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, capture_output=True, text=True).stdout.strip())
        write_json(run_dir / "manifest.json", {"schema_version": 1, "target": origin, "phase": phase,
                   "started_at": run["started_at"], "fixture": fixture, "k6_version": version,
                   "git_revision": revision, "git_dirty": dirty, "generator_platform": platform.platform(),
                   "generator_vus": {"preallocated": preallocated_vus, "maximum": max_vus},
                   "harness_sha256": harness_hashes,
                   "vm_manifest": str(args.vm_manifest.resolve()) if args.vm_manifest else None,
                   "capacity_claim": "Not established by this individual run"})
        environment = os.environ.copy()
        # Prevent inherited debugging/output configuration from leaking Cookie headers to exporters.
        for key in list(environment):
            if key.startswith("K6_"):
                environment.pop(key)
        environment.update({"K6_NO_USAGE_REPORT": "true", "BUDGET_APPROVED": "1", "TARGET_URL": origin,
                            "ALLOW_LOCAL": "1" if args.allow_local else "0", "STAGE": args.stage,
                            "RATE": str(args.rate), "DURATION_SECONDS": str(phase["duration_seconds"]),
                            "FIXTURE_PATH": str(fixture_path), "SUMMARY_PATH": str(summary_path)})
        environment["PREALLOCATED_VUS"] = str(preallocated_vus)
        environment["MAX_VUS"] = str(max_vus)
        started = time.monotonic()
        process = None
        monitor = None
        try:
            process = subprocess.Popen([executable, "run", "--quiet", "--config", str(config_path), "--no-color", "--log-output", f"file={run_dir / 'k6.log'}", str(ROOT / "api.js")], cwd=ROOT, env=environment)
            run["generator_pid"] = process.pid
            write_json(budget_path, budget)
            if os.name == "nt":
                monitor = subprocess.Popen(["powershell.exe", "-NoProfile", "-NonInteractive", "-File", str(ROOT / "monitor-generator.ps1"),
                                            "-GeneratorPid", str(process.pid), "-OutputPath", str(run_dir / "generator.csv")],
                                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            run["exit_code"] = process.wait(timeout=phase["reserved_seconds"])
            run["status"] = "passed" if process.returncode == 0 else "failed"
        except subprocess.TimeoutExpired:
            run["status"] = "timed_out"
            run["exit_code"] = None
        except KeyboardInterrupt:
            run["status"] = "interrupted"
            run["exit_code"] = None
        finally:
            if process is not None and process.poll() is None:
                process.kill()
                process.wait()
            if monitor is not None:
                try:
                    run["generator_monitor_exit_code"] = monitor.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    monitor.terminate()
                    monitor.wait()
                    run["generator_monitor_exit_code"] = None
            run["elapsed_seconds"] = round(time.monotonic() - started, 3)
            run["finished_at"] = utc_now()
            if summary_path.exists():
                summary = json.loads(summary_path.read_text(encoding="utf-8"))
                run["actual_http_requests"] = summary.get("metrics", {}).get("http_reqs", {}).get("values", {}).get("count")
            write_json(budget_path, budget)
        print(json.dumps({key: run[key] for key in ["run_number", "stage", "status", "reserved_requests", "directory"]}))
        return 0 if run["status"] == "passed" else 1
    finally:
        lock.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    plan = commands.add_parser("plan", help="Print a dry-run budget; sends no requests")
    plan.add_argument("--candidate", type=int, default=400)
    run = commands.add_parser("run", help="Run one independently recorded phase")
    run.add_argument("--stage", choices=DURATIONS, required=True)
    run.add_argument("--rate", type=int, required=True)
    run.add_argument("--target", required=True)
    run.add_argument("--deployment-ready", action="store_true")
    run.add_argument("--allow-local", action="store_true")
    run.add_argument("--fixture", type=Path, default=ROOT.parent / "api/.local/load-fixture.json")
    run.add_argument("--experiment", type=Path, default=ROOT / ".local/first-experiment")
    run.add_argument("--k6", default="k6")
    run.add_argument("--preallocated-vus", type=int)
    run.add_argument("--max-vus", type=int)
    run.add_argument("--vm-manifest", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "plan":
            print(json.dumps(experiment_plan(args.candidate), indent=2))
            return 0
        return run_phase(args)
    except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
        print(f"Load run refused: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
