"""Host-side regression checks which require neither a connected device nor the Android SDK."""

import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import tab_burst as burst


class TabBurstTest(unittest.TestCase):
    def test_summary_counts_one_reset_per_trial_and_checks_destination(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for routes in (4, 2):
                raw = root / f"fixed-example-{routes}"
                raw.mkdir()
                lines = []
                for i in range(8):
                    taps = 5 + i % routes
                    starts = [120 * n for n in range(taps)]
                    line = (f"BURST trial={i} taps={taps} expected={taps % routes} correct=true "
                            f"starts_ms={starts} click_ms={[35] * taps}")
                    lines.append(line)
                    (raw / f"{i}-result.txt").write_text(line)
                    (raw / f"{i}-hwui.txt").write_text(
                        f"** Graphics info for pid 1 [{burst.APP}] **\nStats since: {1000 + i}ns\n"
                        "Total frames rendered: 5\nNumber Frame deadline missed: 2\nHISTOGRAM: 15ms=3 30ms=2\n")
                lines.extend(["INSTRUMENTATION_RESULT: stream=PASS", "INSTRUMENTATION_CODE: -1"])
                (raw / "runner.log").write_text("\n".join(lines))

            (root / "before.json").write_text('{"phase":"example"}')
            data = burst.summarize(root)
            self.assertEqual([data[str(n)]["taps"] for n in (4, 2)], [52, 44])
            self.assertEqual(data["4"]["hwui_bucket_ms"], {"p50": 15, "p95": 30})
            self.assertEqual((data["2"]["missed_deadlines"], data["2"]["rendered_frames"]), (16, 40))
            raw = root / "fixed-example-4"
            (raw / "1-hwui.txt").write_bytes((raw / "0-hwui.txt").read_bytes())
            with self.assertRaisesRegex(ValueError, "duplicate"):
                burst.summarize(root)
            (raw / "0-result.txt").write_text((raw / "0-result.txt").read_text().replace("correct=true", "correct=false"))
            with self.assertRaisesRegex(ValueError, "destination"):
                burst.summarize(root)

    def test_raw_runs_must_share_the_recorded_phase(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "fixed-control3-4").mkdir()
            pair = root / "fixed-final-2"
            pair.mkdir()
            with self.assertRaisesRegex(ValueError, "different run phases"):
                burst.summarize(root)
            pair.rename(root / "fixed-control3-2")
            (root / "before.json").write_text('{"phase":"final"}')
            with self.assertRaisesRegex(ValueError, "differs from before.json"):
                burst.summarize(root)
            # Old archives sometimes have metadata without a phase key.
            (root / "before.json").write_text("{}")
            with self.assertRaisesRegex(ValueError, "eight result"):
                burst.summarize(root)

    def test_wrong_hardware_aborts_before_any_mutation(self):
        args = SimpleNamespace(port=5038, serial="192.0.2.5:5556", hardware_serial="expected")
        with patch.object(burst.Note9, "shell", side_effect=["SM-N960N", "different"]) as shell:
            with self.assertRaisesRegex(ValueError, "hardware serial"):
                burst.Note9(args)
        self.assertEqual([c.args for c in shell.call_args_list],
                         [("getprop", "ro.product.model"), ("getprop", "ro.serialno")])

    def test_transport_policy_runs_before_sdk_and_adb(self):
        with patch.object(burst, "verify_probe_apk") as sdk, patch.object(burst, "Note9") as device:
            for port, serial in ((5037, "192.0.2.5:5556"), (5038, "USB123"), (5038, "note9:5556"),
                                 (5038, "192.0.2.5:5555"), (5038, "999.0.0.1:5556")):
                with self.subTest(port=port, serial=serial), self.assertRaises(ValueError):
                    burst.run(SimpleNamespace(port=port, serial=serial, hardware_serial="expected"))
            sdk.assert_not_called()
            device.assert_not_called()

    def test_foreign_and_temporary_helpers_have_distinct_cleanup(self):
        with tempfile.TemporaryDirectory() as tmp:
            args = SimpleNamespace(port=5038, serial="192.0.2.5:5556", hardware_serial="hardware",
                                   probe_apk=Path("probe.apk"), output=Path(tmp) / "first")
            device = MagicMock()
            device.adb = ["adb", "-P", "5038", "-s", args.serial]
            device.environment.return_value = {}
            device.identity.return_value = {}
            device.shell.return_value = "package:" + burst.PROBE
            device.installed_hash.return_value = "other-apk"
            with (patch.object(burst, "Note9", return_value=device),
                  patch.object(burst, "verify_probe_apk", return_value="local-apk"),
                  patch.object(burst, "checked_output", return_value="Success") as cmd):
                with self.assertRaisesRegex(ValueError, "left untouched"):
                    burst.run(args)
                cmd.assert_not_called()

                args.output = Path(tmp) / "second"
                device.shell.return_value = ""
                device.installed_hash.return_value = "local-apk"
                device.settings_fingerprints.side_effect = ValueError("incomplete onboarding")
                with self.assertRaisesRegex(ValueError, "incomplete onboarding"):
                    burst.run(args)
                self.assertEqual([c.args[0] for c in cmd.call_args_list], [
                    device.adb + ["install", args.probe_apk],
                    device.adb + ["uninstall", burst.PROBE],
                ])


if __name__ == "__main__":
    unittest.main()
