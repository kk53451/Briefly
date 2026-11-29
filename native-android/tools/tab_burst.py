"""Run or re-aggregate the Note9 120 ms bottom-tab experiment with stock Python and the Android SDK."""

import argparse
from collections import Counter
import hashlib
import ipaddress
import json
import math
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
import time
import uuid
import xml.etree.ElementTree as ET

from frame_probe import hwui_histogram, percentile_bucket


APP = "com.briefly.preview"
PROBE = "kr.briefly.qa.note9motion"
COMPONENT = PROBE + "/kr.briefly.qa.AsyncBurst"
DEFAULT_APK = Path(__file__).resolve().parents[1] / "tab-probe/build/outputs/apk/debug/tab-probe-debug.apk"
TRIALS = 8
CADENCE = 120


def save_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def checked_output(cmd, timeout=30):
    proc = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if proc.returncode:
        detail = (proc.stderr or proc.stdout).decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"{cmd[0]} exited {proc.returncode}: {detail[-500:]}")
    return proc.stdout.decode("utf-8", errors="replace")


def field(pattern, text, label):
    match = re.search(pattern, text, re.MULTILINE)
    if not match:
        raise ValueError(f"Missing {label}")
    return match[1]


def summarize(folder):
    """Read original per-trial files; never combine rendered frames from diagnostic trace runs."""
    directories = {}
    for routes in (4, 2):
        matches = [path for path in folder.glob(f"fixed-*-{routes}") if path.is_dir()]
        if len(matches) != 1:
            raise ValueError(f"Expected one fixed-*-{routes} directory in {folder}")
        directories[routes] = matches[0]
    phase = directories[4].name.removeprefix("fixed-").removesuffix("-4")
    if not phase or directories[2].name != f"fixed-{phase}-2":
        raise ValueError("Two-tab and four-tab directories belong to different run phases")
    metadata = folder / "before.json"
    if metadata.is_file() and json.loads(metadata.read_text(encoding="utf-8")).get("phase", phase) != phase:
        raise ValueError("Raw directory phase differs from before.json")
    summary = {}
    for routes, raw in directories.items():
        if len(list(raw.glob("*-result.txt"))) != TRIALS or len(list(raw.glob("*-hwui.txt"))) != TRIALS:
            raise ValueError(f"{raw} must contain eight result and eight gfxinfo files")
        runner = (raw / "runner.log").read_text(encoding="utf-8")
        check_runner(runner)
        counts = Counter()
        intervals = []
        rows = []
        resets = set()
        for i in range(TRIALS):
            line = (raw / f"{i}-result.txt").read_text(encoding="utf-8").strip()
            match = re.fullmatch(
                r"BURST trial=(\d+) taps=(\d+) expected=(\d+) correct=true "
                r"starts_ms=(\[[0-9, ]+\]) click_ms=(\[[0-9, ]+\])", line
            )
            taps = 5 + i % routes
            if not match or tuple(map(int, match.group(1, 2, 3))) != (i, taps, taps % routes):
                raise ValueError(f"{raw.name} trial {i}: wrong schedule or wrong destination")
            if line not in runner:
                raise ValueError(f"{raw.name} trial {i}: result differs from instrumentation log")
            starts, holds = map(json.loads, match.group(4, 5))
            if (len(starts) != taps or len(holds) != taps or any(h < 35 for h in holds)
                    or any(t2 <= t1 for t1, t2 in zip(starts, starts[1:]))):
                raise ValueError(f"{raw.name} trial {i}: incomplete input timestamps")
            intervals.extend(t2 - t1 for t1, t2 in zip(starts, starts[1:]))
            hwui = (raw / f"{i}-hwui.txt").read_text(encoding="utf-8")
            if re.findall(r"^\*\* Graphics info for pid \d+ \[([^\]]+)\]", hwui, re.M) != [APP]:
                raise ValueError(f"{raw.name} trial {i}: unexpected gfxinfo process")
            reset = field(r"^Stats since: (\d+)ns", hwui, "reset timestamp")
            frames = int(field(r"^Total frames rendered: (\d+)", hwui, "rendered frames"))
            missed = int(field(r"^Number Frame deadline missed: (\d+)", hwui, "missed deadlines"))
            hist = +hwui_histogram(hwui)
            if frames == 0 or sum(hist.values()) != frames or missed > frames or reset in resets:
                raise ValueError(f"{raw.name} trial {i}: incomplete or duplicate gfxinfo reset")
            resets.add(reset)
            counts.update(hist)
            rows.append(dict(trial=i, taps=taps, expected_tab=taps % routes, correct=True,
                             starts_ms=starts, click_ms=holds, frames=frames, missed=missed))
        frames = sum(counts.values())
        misses = sum(row["missed"] for row in rows)
        summary[str(routes)] = dict(
            trials=rows, taps=sum(row["taps"] for row in rows), rendered_frames=frames,
            missed_deadlines=misses, missed_deadline_pct=round(100 * misses / frames, 2),
            nonzero_hwui_buckets_ms=dict(sorted(counts.items())),
            hwui_bucket_ms={p: percentile_bucket(counts, q) for p, q in (("p50", .5), ("p95", .95))},
            tap_start_interval_ms=dict(min=min(intervals), max=max(intervals),
                                       p50=percentile_bucket(Counter(intervals), .5),
                                       p95=percentile_bucket(Counter(intervals), .95)),
        )
    return summary


def check_runner(text):
    if (not re.search(r"^INSTRUMENTATION_RESULT: stream=PASS\s*$", text, re.M)
            or not re.search(r"^INSTRUMENTATION_CODE: -1\s*$", text, re.M)):
        detail = next((line for line in text.splitlines()
                       if "stream=FAIL" in line or line.startswith("INSTRUMENTATION_FAILED")), "")
        raise RuntimeError(f"Instrumentation did not complete successfully; inspect runner.log. {detail}".strip())


def verify_probe_apk(apk):
    if not apk.is_file():
        raise ValueError(f"Missing {apk}; build :tab-probe:assembleDebug first")
    aapt = shutil.which("aapt")
    if not aapt:
        sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
        if not sdk:
            raise ValueError("Set ANDROID_HOME or add the Android SDK aapt tool to PATH")
        candidates = [p for p in (Path(sdk) / "build-tools").glob("*/aapt" + (".exe" if os.name == "nt" else ""))
                      if re.fullmatch(r"\d+(\.\d+)*", p.parent.name)]
        if not candidates:
            raise ValueError("No stable Android SDK Build Tools installation contains aapt")
        aapt = max(candidates, key=lambda p: tuple(map(int, p.parent.name.split("."))))
    manifest = checked_output([aapt, "dump", "xmltree", apk, "AndroidManifest.xml"])
    targets = re.findall(r'android:targetPackage\([^)]*\)="([^"]*)"', manifest)
    package = field(r'^\s*A: package="([^"]+)"', manifest, "APK package")
    if package != PROBE or targets != [PROBE]:
        raise ValueError("APK must be the self-instrumenting Briefly QA probe")
    return hashlib.sha256(apk.read_bytes()).hexdigest()


class Note9:
    def __init__(self, args):
        self.adb = ["adb", "-P", str(args.port), "-s", args.serial]
        if (self.shell("getprop", "ro.product.model") != "SM-N960N"
                or self.shell("getprop", "ro.serialno") != args.hardware_serial):
            raise ValueError("Selected transport does not match both the Note9 model and hardware serial")

    def shell(self, *words):
        return checked_output(self.adb + ["shell", shlex.join(words)]).strip()

    def apk_path(self, package):
        paths = self.shell("pm", "path", package).splitlines()
        if len(paths) != 1 or not paths[0].startswith("package:/") or not paths[0].endswith("/base.apk"):
            raise ValueError(f"Expected an installed single-APK {package}")
        return paths[0].removeprefix("package:")

    def installed_hash(self, path):
        return field(r"^([0-9a-f]{64})\s", self.shell("sha256sum", path), "installed SHA-256")

    def identity(self):
        apk = self.apk_path(APP)
        info = self.shell("dumpsys", "package", APP)
        identity = {k: field(r"^\s*" + k + r"=([^\r\n]+)", info, k).strip() for k in (
            "userId", "dataDir", "firstInstallTime", "lastUpdateTime", "versionCode", "versionName")}
        dm = apk.removesuffix(".apk") + ".dm"
        identity["apk_sha256"] = self.installed_hash(apk)
        readable = subprocess.run(self.adb + ["shell", shlex.join(["test", "-r", dm])], timeout=10)
        identity["art_profile_sha256"] = self.installed_hash(dm) if readable.returncode == 0 else None
        compilation = re.search(r"^\s*arm64: ([^\r\n]+)", info, re.M)
        identity["art_compilation"] = compilation[1].strip() if compilation else None
        return identity

    def environment(self):
        size = re.findall(r"(\d+x\d+)", self.shell("wm", "size"))
        density = re.findall(r"density:\s*(\d+)", self.shell("wm", "density"))
        latency = self.shell("dumpsys", "SurfaceFlinger", "--latency").splitlines()
        period = int(latency[0]) if latency and latency[0].isdigit() else 0
        sdk = self.shell("getprop", "ro.build.version.sdk")
        if (not size or size[-1] != "1440x2960" or not density or density[-1] != "560"
                or not period or not math.isclose(1e9 / period, 60, abs_tol=.5) or sdk != "29"):
            raise ValueError(f"Expected Note9 API 29, 1440x2960, 560 dpi, 60 Hz; read {sdk}, {size}, {density}, {period} ns")
        return dict(model="SM-N960N", api=int(sdk), display=size[-1], dpi=int(density[-1]),
                    nominal_period_ns=period, refresh_hz=round(1e9 / period, 3),
                    build_fingerprint=self.shell("getprop", "ro.build.fingerprint"))

    def open_route(self, route):
        output = self.shell("am", "start", "-W", "-a", "android.intent.action.VIEW",
                            "-d", "briefly-preview:///" + route, "-p", APP)
        if "Error:" in output or not re.search(r"^Status: ok\s*$", output, re.M):
            raise RuntimeError(f"Cannot open Briefly route /{route}: {output}")
        window = self.shell("dumpsys", "window")
        if not re.search(r"mCurrentFocus=[^\n]*\bcom\.briefly\.preview/", window):
            raise RuntimeError("Briefly has no foreground window; check that the Note9 is unlocked")

    def settings_fingerprints(self, phase):
        fingerprints = {}
        tmp = "/data/local/tmp/briefly-tab-burst-" + phase + ".xml"
        try:
            for route, marker in (("reading-settings", "글꼴"), ("topics", "주제")):
                self.open_route(route)
                time.sleep(1)
                self.shell("uiautomator", "dump", tmp)
                nodes = ET.fromstring(self.shell("cat", tmp)).iter("node")
                values = [[n.get(k, "") for k in ("text", "content-desc", "checkable", "checked", "selected")]
                          for n in nodes if n.get("package") == APP
                          and (n.get("text") or n.get("content-desc") or n.get("checkable") == "true")]
                if not any(marker in item for row in values for item in row):
                    raise ValueError(f"/{route} did not show its expected content")
                fingerprints[route] = hashlib.sha256(json.dumps(values, ensure_ascii=False).encode()).hexdigest()
        finally:
            self.shell("rm", "-f", tmp)
        return fingerprints


def run(args):
    if args.port != 5038:
        raise ValueError("The Note9 uses its private ADB server on port 5038")
    host, _, port = args.serial.rpartition(":")
    try:
        address = ipaddress.IPv4Address(host)
    except ipaddress.AddressValueError:
        address = None
    if (port != "5556" or address is None or address.is_loopback or address.is_unspecified
            or address.is_multicast or int(address) == 0xffffffff):
        raise ValueError("Specify the Note9 Wi-Fi transport as an IPv4 address followed by :5556")
    if not args.hardware_serial.strip():
        raise ValueError("Specify the expected Note9 hardware serial")
    sha = verify_probe_apk(args.probe_apk)
    device = Note9(args)
    env = device.environment()
    output = args.output
    output.mkdir(parents=True, exist_ok=False)
    phase = uuid.uuid4().hex
    before = device.identity()
    save_json(output / "before.json", dict(package=APP, identity=before, environment=env,
              probe_sha256=sha, phase=phase, routes=[4, 2], trials=TRIALS, cadence_ms=CADENCE,
              hold_target_ms=35, home_wait_ms=700, post_burst_wait_ms=450))
    present = "package:" + PROBE in device.shell("pm", "list", "packages", PROBE).splitlines()
    if present and device.installed_hash(device.apk_path(PROBE)) != sha:
        raise ValueError(f"Different {PROBE} already installed; it has been left untouched")

    installed = False
    try:
        if not present:
            install = checked_output(device.adb + ["install", args.probe_apk], timeout=120)
            if "Success" not in install:
                raise RuntimeError(f"Probe installation failed: {install}")
            installed = True
        if device.installed_hash(device.apk_path(PROBE)) != sha:
            raise RuntimeError("Installed probe differs from the selected APK")
        prior_settings = device.settings_fingerprints(phase)
        save_json(output / "settings-before.json", prior_settings)
        device.open_route("")
        for routes in (4, 2):
            raw = output / f"fixed-{phase}-{routes}"
            raw.mkdir()
            words = ("am", "instrument", "-w", "-r", "-e", "phase", phase, "-e", "routes", str(routes),
                     "-e", "trials", str(TRIALS), "-e", "cadence", str(CADENCE), COMPONENT)
            device_dir = f"/sdcard/Android/data/{PROBE}/files"
            names = [f"async-{phase}-{routes}-{i}-{kind}.txt" for i in range(TRIALS)
                     for kind in ("result", "hwui")]
            try:
                with (raw / "runner.log").open("wb") as log:
                    proc = subprocess.run(device.adb + ["shell", shlex.join(words)], stdout=log,
                                          stderr=subprocess.STDOUT, timeout=150)
            finally:
                # Even if am instrument times out, save each completed trial before removing our probe.
                available = set(device.shell("sh", "-c", 'if [ -d "$1" ]; then ls -1 "$1"; fi',
                                             "sh", device_dir).splitlines())
                for name in names:
                    if name in available:
                        path = raw / name.removeprefix(f"async-{phase}-{routes}-")
                        checked_output(device.adb + ["pull", f"{device_dir}/{name}", path])
            if proc.returncode:
                raise RuntimeError(f"Instrumentation exited {proc.returncode}; inspect {raw / 'runner.log'}")
            check_runner((raw / "runner.log").read_text(encoding="utf-8"))
            if not set(names).issubset(available):
                raise RuntimeError(f"Missing raw trial output in {raw}")
            if present:
                device.shell("rm", "-f", *(f"{device_dir}/{n}" for n in names))
        tabs = summarize(output)
        post_settings = device.settings_fingerprints(phase)
        save_json(output / "settings-after.json", post_settings)
        after = device.identity()
        end_env = device.environment()
        save_json(output / "after.json", dict(package=APP, identity=after, environment=end_env))
        device.open_route("")
        if prior_settings != post_settings or before != after or env != end_env:
            raise RuntimeError("App identity, settings, or measurement conditions changed; inspect raw output")
    finally:
        if installed:
            if device.installed_hash(device.apk_path(PROBE)) != sha:
                raise RuntimeError("Probe APK changed during run; left in place")
            checked_output(device.adb + ["uninstall", PROBE])
    save_json(output / "summary.json", dict(tabs=tabs, app_and_settings_unchanged=True,
              probe_package=PROBE, probe_installed_for_run=installed))
    for n, v in tabs.items():
        print(f"{n} tabs, {v['taps']} taps: {v['hwui_bucket_ms']}, "
              f"missed {v['missed_deadlines']}/{v['rendered_frames']}")
    print(output.resolve())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    live = sub.add_parser("run", help="Measure the installed preview app without replacing it")
    live.add_argument("--port", required=True, type=int, help="Note9 private ADB server port (5038)")
    live.add_argument("--serial", required=True, help="Explicit Note9 Wi-Fi IPv4 endpoint on port 5556")
    live.add_argument("--hardware-serial", required=True, help="Expected Note9 hardware ro.serialno")
    live.add_argument("--output", type=Path, required=True, help="New run directory; existing directories are preserved")
    live.add_argument("--probe-apk", type=Path, default=DEFAULT_APK)
    offline = sub.add_parser("summarize", help="Recheck raw trial files without ADB")
    offline.add_argument("--input", type=Path, required=True, help="Run directory containing two fixed-* directories")
    args = parser.parse_args()
    try:
        if args.command == "run":
            run(args)
        else:
            print(json.dumps(summarize(args.input), indent=2))
    except (OSError, RuntimeError, ValueError, ET.ParseError, subprocess.TimeoutExpired) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
