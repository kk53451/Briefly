"""Poll the Oracle pilot for one fixed local pipeline job at a time.

Run with ``python -m app.tasks.cloud_runner --once`` for one poll. An interrupted
generation is deliberately not restarted: reconcile its retained artifacts first.
"""

from __future__ import annotations

import argparse
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
import logging
import os
from pathlib import Path
import subprocess
import sys
import time
from typing import Callable, Iterator
from urllib.error import URLError
from urllib.parse import quote
import uuid

from app.services.oracle_publish_service import ApiError, JsonObject, OraclePublishClient

BACKEND = Path(__file__).resolve().parents[2]
KST = timezone(timedelta(hours=9))
logger = logging.getLogger(__name__)


class ReconciliationRequired(RuntimeError):
    """Existing generation may have produced side effects; operator must inspect."""


@dataclass(frozen=True)
class Job:
    id: str
    date: str
    slot: str
    created_at: datetime

    @classmethod
    def parse(cls, value: object, runner_id: str) -> Job:
        if not isinstance(value, dict) or value.get("kind") != "scheduled_batch" or value.get("status") != "running" or value.get("runner_id") != runner_id:
            raise ValueError("Claimed job must be this runner's scheduled_batch")
        job_id, job_date, slot = value.get("id"), value.get("date"), value.get("slot")
        if not isinstance(job_id, str) or not job_id or len(job_id) > 200 or not isinstance(job_date, str) or not isinstance(slot, str) or slot not in {"AM", "PM"}:
            raise ValueError("Claimed job has invalid identity/date/slot")
        if date.fromisoformat(job_date).isoformat() != job_date:
            raise ValueError("Claimed job date must be canonical ISO")
        raw_created = value.get("created_at")
        if not isinstance(raw_created, str):
            raise ValueError("Claimed job requires created_at")
        created = datetime.fromisoformat(raw_created.replace("Z", "+00:00"))
        if created.tzinfo is None:
            raise ValueError("Job created_at requires a timezone")
        return cls(job_id, job_date, slot, created)


def _write_json(path: Path, data: JsonObject) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    with temporary.open("w", encoding="utf-8") as output:
        json.dump(data, output, ensure_ascii=False, indent=2, allow_nan=False)
        output.flush()
        os.fsync(output.fileno())
    os.replace(temporary, path)


@contextmanager
def _runner_lock(folder: Path) -> Iterator[None]:
    folder.mkdir(parents=True, exist_ok=True)
    with (folder / "runner.lock").open("a+b") as handle:
        handle.seek(0)
        if os.name == "nt":
            import msvcrt
            if os.fstat(handle.fileno()).st_size == 0:
                handle.write(b"0")
                handle.flush()
            handle.seek(0)
            try:
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                raise RuntimeError("Another runner is using this state directory") from None
        else:
            import fcntl
            try:
                fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            except OSError:
                raise RuntimeError("Another runner is using this state directory") from None
        try:
            yield
        finally:
            if os.name == "nt":
                handle.seek(0)
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


def read_scheduler_receipt(job: Job, receipt_path: Path) -> JsonObject:
    if not receipt_path.exists():
        return {"status": "failed", "result": {"reason": "scheduler_receipt_missing"}}
    if receipt_path.stat().st_size > 64 * 1024:
        return {"status": "failed", "result": {"reason": "scheduler_receipt_too_large"}}
    receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
    if not isinstance(receipt, dict) or receipt.get("date") != job.date or receipt.get("slot") != job.slot or receipt.get("status") not in {"succeeded", "failed"} or not isinstance(receipt.get("result"), dict):
        return {"status": "failed", "result": {"reason": "scheduler_receipt_invalid"}}
    return {"status": receipt["status"], "result": receipt["result"]}


def run_scheduler(job: Job, run_id: str, receipt_path: Path) -> JsonObject:
    env = os.environ.copy()
    env.update({"BRIEFLY_STORAGE_BACKEND": "oracle", "BRIEFLY_RUN_ID": run_id,
                "BRIEFLY_JOB_DATE": job.date, "BRIEFLY_JOB_SLOT": job.slot,
                "BRIEFLY_RUN_RECEIPT_PATH": str(receipt_path)})
    # The command and flags are fixed here. No command from the cloud is run.
    with receipt_path.with_suffix(".log").open("ab") as output:
        result = subprocess.run([sys.executable, "-m", "app.tasks.scheduler", "--time-slot", job.slot],
                                cwd=BACKEND, env=env, stdout=output, stderr=subprocess.STDOUT, shell=False)
    if result.returncode:
        return {"status": "failed", "result": {"reason": "scheduler_exit", "returncode": result.returncode}}
    return read_scheduler_receipt(job, receipt_path)


class CloudRunner:
    def __init__(self, client: OraclePublishClient, runner_id: str, state_dir: Path, *,
                 executor: Callable[[Job, str, Path], JsonObject] = run_scheduler,
                 clock: Callable[[], datetime] = lambda: datetime.now(timezone.utc),
                 max_job_age_hours: float = 12):
        if not runner_id or len(runner_id) > 100 or any(c.isspace() for c in runner_id):
            raise ValueError("runner_id must be 1..100 non-whitespace characters")
        if not 0 < max_job_age_hours <= 24:
            raise ValueError("max_job_age_hours must be greater than 0 and at most 24")
        self.client, self.runner_id, self.state_dir = client, runner_id, state_dir
        self.executor, self.clock = executor, clock
        self.max_job_age = timedelta(hours=max_job_age_hours)

    def _report(self, path: Path, journal: JsonObject) -> None:
        self.client.request("POST", "/internal/jobs/" + quote(str(journal["job_id"]), safe="") + "/complete", {
            "runner_id": self.runner_id, "status": journal["status"], "result": journal["result"],
        })
        journal["phase"] = "reported"
        _write_json(path, journal)

    def poll_once(self) -> str:
        with _runner_lock(self.state_dir):
            # Finish response-loss recovery before claiming another job. Never run
            # generation again just because completion's HTTP response was lost.
            for path in sorted(self.state_dir.glob("job-*.json")):
                journal = json.loads(path.read_text(encoding="utf-8"))
                if journal.get("phase") == "completed":
                    self._report(path, journal)
                elif journal.get("phase") == "running":
                    receipt_path = self.state_dir / f"run-{journal['run_id']}.json"
                    if not receipt_path.exists():
                        raise ReconciliationRequired(f"Inspect interrupted run {journal['run_id']} in {self.state_dir}")
                    job = Job(str(journal["job_id"]), str(journal["date"]), str(journal["slot"]), self.clock())
                    journal.update(read_scheduler_receipt(job, receipt_path))
                    journal["phase"] = "completed"
                    _write_json(path, journal)
                    self._report(path, journal)

            response = self.client.request("POST", "/internal/jobs/claim", {"runner_id": self.runner_id})
            if response.get("job") is None:
                return "idle"
            if type(response.get("resumed")) is not bool:
                raise ValueError("Claim response must declare resumed")
            job = Job.parse(response["job"], self.runner_id)
            path = self.state_dir / ("job-" + hashlib.sha256(job.id.encode()).hexdigest() + ".json")
            if response["resumed"]:
                if path.exists():
                    journal = json.loads(path.read_text(encoding="utf-8"))
                    if journal.get("phase") in {"completed", "reported"}:
                        self._report(path, journal)
                        return "reconciled"
                raise ReconciliationRequired("Server reports a running job without a completed local receipt")
            if path.exists():
                raise ReconciliationRequired("Job already has a local journal; refusing another generation")
            now = self.clock()
            if now.tzinfo is None:
                raise ValueError("Runner clock must have a timezone")
            run_id = str(uuid.uuid4())
            journal = {"job_id": job.id, "date": job.date, "slot": job.slot,
                       "run_id": run_id, "phase": "running"}
            _write_json(path, journal)
            if job.date != now.astimezone(KST).date().isoformat() or now - job.created_at > self.max_job_age or job.created_at > now + timedelta(minutes=5):
                outcome: JsonObject = {"status": "failed", "result": {"reason": "expired_or_wrong_date"}}
            else:
                receipt_path = self.state_dir / f"run-{run_id}.json"
                try:
                    outcome = self.executor(job, run_id, receipt_path)
                except (OSError, ValueError) as exc:
                    outcome = {"status": "failed", "result": {"reason": "local_execution_error", "error_type": type(exc).__name__}}
                if outcome.get("status") not in {"succeeded", "failed"} or not isinstance(outcome.get("result"), dict):
                    raise ReconciliationRequired("Executor returned no valid completion; inspect retained run")
            journal.update(outcome)
            journal["phase"] = "completed"
            _write_json(path, journal)
            self._report(path, journal)
            return str(outcome["status"])


def main() -> int:
    # Existing backend convention: dotenv is loaded only at the entry point.
    from dotenv import load_dotenv
    load_dotenv(BACKEND / ".env")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--once", action="store_true")
    parser.add_argument("--poll-seconds", type=int, default=60)
    parser.add_argument("--state-dir", type=Path, default=BACKEND / "outputs" / "cloud-runner")
    args = parser.parse_args()
    if args.poll_seconds < 10:
        parser.error("poll-seconds must be at least 10")
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    runner = CloudRunner(OraclePublishClient.from_env(), os.getenv("BRIEFLY_RUNNER_ID", "pc-main"), args.state_dir.resolve())
    while True:
        try:
            logger.info("Poll result: %s", runner.poll_once())
        except ReconciliationRequired as exc:
            logger.error("%s", exc)
            return 2
        except (ApiError, URLError, TimeoutError, OSError) as exc:
            # Do not log exception bodies/URLs that may contain credentials.
            logger.warning("Pilot connection failed (%s); retained state will be retried", type(exc).__name__)
            if args.once:
                return 1
        if args.once:
            return 0
        time.sleep(args.poll_seconds)


if __name__ == "__main__":
    raise SystemExit(main())
