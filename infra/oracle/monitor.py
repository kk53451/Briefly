#!/usr/bin/env python3
"""Bounded read-only VM sampler; run as root and redirect to a private JSONL."""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

duration = min(int(sys.argv[1]) if len(sys.argv) > 1 else 14400, 14400)
pid = subprocess.check_output(["docker", "inspect", "--format", "{{.State.Pid}}", "oracle-api-1"], text=True).strip()
started = time.monotonic()
while time.monotonic() - started < duration:
    info = {}
    for line in Path("/proc/meminfo").read_text().splitlines():
        key, value = line.split(":", 1)
        if key in ("MemTotal", "MemAvailable", "SwapTotal", "SwapFree"):
            info[key] = int(value.strip().split()[0]) * 1024
    disk = os.statvfs("/opt/briefly/infra/oracle/data")
    process = Path(f"/proc/{pid}")
    print(json.dumps({"at": time.time(), "host_cpu_ticks": Path("/proc/stat").read_text().splitlines()[0],
                      "memory": info, "disk_free_bytes": disk.f_bavail * disk.f_frsize,
                      "disk_io": Path("/proc/diskstats").read_text(), "network": Path("/proc/net/dev").read_text(),
                      "api_process_alive": process.exists(),
                      "api_io": (process / "io").read_text() if process.exists() else None}), flush=True)
    if not process.exists():
        raise SystemExit("API process changed during measurement; stop and investigate")
    time.sleep(5)
