import copy
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("load_run", Path(__file__).with_name("run.py"))
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
collector_spec = importlib.util.spec_from_file_location("load_collect", Path(__file__).with_name("collect_results.py"))
collector = importlib.util.module_from_spec(collector_spec)
collector_spec.loader.exec_module(collector)


class BudgetTests(unittest.TestCase):
    def setUp(self):
        self.origin = "https://briefly.example"
        self.budget = {"target": self.origin, "started_epoch": 1000, "runs": []}

    def test_full_400rps_protocol_fits_first_budget(self):
        plan = runner.experiment_plan(400)
        self.assertEqual(plan["reserved_requests"], 3_263_417)
        self.assertEqual(plan["reserved_seconds"], 11_295)
        self.assertLess(plan["reserved_requests"], runner.MAX_REQUESTS)
        self.assertLess(plan["reserved_seconds"], runner.MAX_SECONDS)
        self.assertEqual(sum(stage["stage"] == "confirm" for stage in plan["stages"]), 3)

    def test_exhaustion_target_changes_and_unfinished_run_fail_closed(self):
        phase = runner.phase_budget("confirm", 400)
        changed = copy.deepcopy(self.budget)
        changed["runs"] = [{"status": "failed", "reserved_requests": 4_500_000, "reserved_seconds": 1800}]
        with self.assertRaises(ValueError): runner.reserve(changed, phase, self.origin, 1000)
        with self.assertRaises(ValueError): runner.reserve(self.budget, phase, self.origin, 14_000)
        with self.assertRaises(ValueError): runner.reserve(self.budget, phase, "https://other.example", 1000)
        changed["runs"][0]["status"] = "running"
        with self.assertRaises(ValueError): runner.reserve(changed, phase, self.origin, 1000)

    def test_every_phase_reserves_exact_one_request_per_arrival(self):
        self.assertEqual(runner.phase_budget("spike", 400)["reserved_requests"], 96_003)
        self.assertEqual(runner.phase_budget("probe", 10)["reserved_requests"], 101)
        with self.assertRaises(ValueError): runner.phase_budget("sweep", 401)
        with self.assertRaises(ValueError): runner.phase_budget("probe", 100)

    def test_target_origin_does_not_transmit_cookies_over_public_http(self):
        self.assertEqual(runner.target_origin("https://briefly.example/"), self.origin)
        self.assertEqual(runner.target_origin("http://127.0.0.1:8789", True), "http://127.0.0.1:8789")
        for target in ["http://briefly.example", "https://user:secret@briefly.example", "https://briefly.example/?token=x", "https://briefly.example/path"]:
            with self.subTest(target=target), self.assertRaises(ValueError): runner.target_origin(target, True)


class EvidenceTests(unittest.TestCase):
    def test_host_counters_separate_steal_iowait_and_bytes(self):
        base = {"memory": {"MemAvailable": 100}, "disk_free_bytes": 1000, "api_process_alive": True}
        first = {**base, "at": 10, "host_cpu_ticks": "cpu 0 0 0 90 5 0 0 5 0 0",
                 "disk_io": "8 0 sda 1 0 10 0 1 0 20 0 0 100 0", "network": "ens3: 100 0 0 0 0 0 0 0 200 0 0 0 0 0 0 0"}
        last = {**base, "at": 15, "host_cpu_ticks": "cpu 10 0 0 170 10 0 0 10 0 0",
                "disk_io": "8 0 sda 1 0 15 0 1 0 30 0 0 150 0", "network": "ens3: 150 0 0 0 0 0 0 0 300 0 0 0 0 0 0 0"}
        result = collector.host_usage([first, last])
        self.assertEqual(result["host_non_idle_percent"]["max"], 15)
        self.assertEqual(result["host_steal_percent"]["max"], 5)
        self.assertEqual(result["host_iowait_percent"]["max"], 5)
        self.assertEqual(result["disk_io"]["read_bytes"], 2560)
        self.assertEqual(result["disk_io"]["written_bytes"], 5120)
        self.assertEqual(result["disk_io"]["busy_percent"], 1)
        self.assertEqual(result["network"]["transmitted_bytes"], 100)

    def test_missing_telemetry_does_not_invent_zero_cpu(self):
        result = collector.host_usage([])
        self.assertIsNone(result["host_non_idle_percent"])
        self.assertIsNone(result["all_process_alive_samples"])
        self.assertEqual(result["samples"], 0)


if __name__ == "__main__": unittest.main()
