import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from app.tasks.cloud_runner import CloudRunner, Job, ReconciliationRequired, run_scheduler

NOW = datetime(2026, 10, 28, 8, tzinfo=timezone.utc)


def claimed_job(**overrides):
    return {"id": "scheduled_batch:2026-10-28:PM", "kind": "scheduled_batch",
            "date": "2026-10-28", "slot": "PM", "status": "running", "runner_id": "pc-main",
            "created_at": NOW.isoformat(), **overrides}


class FakeApi:
    def __init__(self, job=None, resumed=False):
        self.job, self.resumed = job, resumed
        self.calls = []
        self.fail_completion_once = False

    def request(self, method, path, body=None):
        self.calls.append((method, path, body))
        if path == "/internal/jobs/claim":
            return {"job": self.job, "resumed": self.resumed}
        if path.endswith("/complete"):
            self.job = None
            if self.fail_completion_once:
                self.fail_completion_once = False
                raise TimeoutError("response lost after commit")
            return {"job": {"status": body["status"]}}
        raise AssertionError(path)


class CloudRunnerTests(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)
        self.api = FakeApi(claimed_job())
        self.execute = Mock(return_value={"status": "succeeded", "result": {"published": 6}})
        self.runner = CloudRunner(self.api, "pc-main", self.folder, executor=self.execute, clock=lambda: NOW)

    def test_fixed_job_runs_once_and_completion_is_persisted(self):
        self.assertEqual(self.runner.poll_once(), "succeeded")
        self.assertEqual(self.runner.poll_once(), "idle")
        self.execute.assert_called_once()
        journal = json.loads(next(self.folder.glob("job-*.json")).read_text())
        self.assertEqual(journal["phase"], "reported")
        self.assertEqual(journal["result"], {"published": 6})

    def test_response_loss_retries_completion_without_generation(self):
        self.api.fail_completion_once = True
        with self.assertRaises(TimeoutError):
            self.runner.poll_once()
        self.assertEqual(self.runner.poll_once(), "idle")
        self.execute.assert_called_once()
        completions = [call for call in self.api.calls if call[1].endswith("/complete")]
        self.assertEqual(len(completions), 2)
        self.assertEqual(completions[0][2], completions[1][2])

    def test_interrupted_generation_is_not_restarted(self):
        self.execute.side_effect = KeyboardInterrupt
        with self.assertRaises(KeyboardInterrupt):
            self.runner.poll_once()
        with self.assertRaises(ReconciliationRequired):
            self.runner.poll_once()
        self.execute.assert_called_once()

    def test_interrupted_parent_recovers_completed_child_receipt(self):
        self.execute.side_effect = KeyboardInterrupt
        with self.assertRaises(KeyboardInterrupt):
            self.runner.poll_once()
        journal = json.loads(next(self.folder.glob("job-*.json")).read_text())
        receipt = self.folder / f"run-{journal['run_id']}.json"
        receipt.write_text(json.dumps({"date": "2026-10-28", "slot": "PM", "status": "succeeded", "result": {"published": 6}}))
        self.assertEqual(self.runner.poll_once(), "idle")
        self.execute.assert_called_once()
        self.assertEqual(self.api.calls[-2][2]["status"], "succeeded")

    def test_existing_remote_execution_without_local_receipt_stops(self):
        self.api.resumed = True
        with self.assertRaises(ReconciliationRequired):
            self.runner.poll_once()
        self.execute.assert_not_called()

    def test_old_or_wrong_date_job_does_not_run(self):
        for changes in ({"date": "2026-10-27"}, {"created_at": (NOW - timedelta(hours=13)).isoformat()},
                        {"created_at": (NOW + timedelta(hours=1)).isoformat()}):
            with self.subTest(changes=changes), TemporaryDirectory() as folder:
                api = FakeApi(claimed_job(**changes))
                execute = Mock()
                runner = CloudRunner(api, "pc-main", Path(folder), executor=execute, clock=lambda: NOW)
                self.assertEqual(runner.poll_once(), "failed")
                execute.assert_not_called()
                self.assertEqual(api.calls[-1][2]["result"]["reason"], "expired_or_wrong_date")

    def test_unrecognized_kind_is_not_executed(self):
        self.api.job = claimed_job(kind="shell", command="something")
        with self.assertRaises(ValueError):
            self.runner.poll_once()
        self.execute.assert_not_called()

    def test_concurrent_process_lock_refuses_second_runner(self):
        def run_nested(*args):
            with self.assertRaisesRegex(RuntimeError, "Another runner"):
                self.runner.poll_once()
            return {"status": "succeeded", "result": {}}
        self.execute.side_effect = run_nested
        self.assertEqual(self.runner.poll_once(), "succeeded")

    def test_scheduler_command_is_fixed_and_requires_success_receipt(self):
        job = Job.parse(claimed_job(), "pc-main")
        receipt = self.folder / "run.json"
        with patch("app.tasks.cloud_runner.subprocess.run", return_value=SimpleNamespace(returncode=0)) as run:
            self.assertEqual(run_scheduler(job, "run-id", receipt)["status"], "failed")
            call = run.call_args
            self.assertEqual(call.args[0][1:], ["-m", "app.tasks.scheduler", "--time-slot", "PM"])
            self.assertFalse(call.kwargs["shell"])
            self.assertEqual(call.kwargs["env"]["BRIEFLY_STORAGE_BACKEND"], "oracle")
            self.assertEqual(call.kwargs["env"]["BRIEFLY_JOB_DATE"], "2026-10-28")
            receipt.write_text(json.dumps({"date": job.date, "slot": job.slot, "status": "succeeded", "result": {}}))
            self.assertEqual(run_scheduler(job, "run-id", receipt)["status"], "succeeded")

    def test_scheduler_mismatched_receipt_is_failure(self):
        job = Job.parse(claimed_job(), "pc-main")
        receipt = self.folder / "run.json"
        receipt.write_text(json.dumps({"date": "2026-10-27", "slot": "PM", "status": "succeeded", "result": {}}))
        with patch("app.tasks.cloud_runner.subprocess.run", return_value=SimpleNamespace(returncode=0)):
            self.assertEqual(run_scheduler(job, "run-id", receipt)["result"]["reason"], "scheduler_receipt_invalid")


if __name__ == "__main__":
    unittest.main()
