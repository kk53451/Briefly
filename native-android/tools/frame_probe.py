"""Measure HWUI frames on an explicitly selected, already provisioned Android target."""
import argparse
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


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, required=True)
    ap.add_argument("--serial", required=True)
    ap.add_argument("--output", type=Path, required=True)
    ap.add_argument("--package", default="com.briefly.preview.benchmark")
    args = ap.parse_args()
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
    ]:
        if label == "player-sheet":
            launch("/edition")
        launch(route)
        gestures = [("swipe",int(x*width),int(y*height),int(ex*width),int(ey*height),320)
                    for x,y,ex,ey in pairs]
        if gestures:
            def visible_content():
                return {(n["text"],n["bounds"]) for n in ui() if n["text"]}
            before = visible_content()
            shell("input",*gestures[0])
            time.sleep(.8)
            after = visible_content()
            if not before or not after or before == after:
                raise RuntimeError(f"{label} gesture did not change visible content")
            shell("input",*gestures[1])
            time.sleep(.8)
        if label in ("home-category","player-sheet"):
            initial = ui()
            first = tap_text(initial,"세계") if label=="home-category" else handle(initial,True)
            shell("input",*first)
            time.sleep(.8)
            changed = ui()
            labels = {n["text"] for n in changed}
            if label=="home-category" and "주요 뉴스" not in labels:
                raise RuntimeError("World category not visible after category tap")
            if label=="player-sheet" and not any("BRIEFLY · 024" in title for title in labels):
                raise RuntimeError("Player failed to collapse onto reader")
            second = tap_text(changed,"최신") if label=="home-category" else handle(changed,False)
            shell("input",*second)
            time.sleep(.8)
            reverted = ui()
            if label=="home-category" and any(n["text"]=="주요 뉴스" for n in reverted):
                raise RuntimeError("Recent category was not restored")
            if label=="player-sheet" and not any(n["text"]=="+10초" for n in reverted):
                raise RuntimeError("Full player was not restored")
            gestures = [first,second]
        batches = []
        for trial in range(6):
            shell("dumpsys","gfxinfo",args.package,"reset")
            for gesture in gestures:
                shell("input",*gesture)
                time.sleep(.65)
            dump = shell("dumpsys","gfxinfo",args.package,"framestats")
            if trial == 0:
                continue  # warm-up
            (args.output / f"{label}-{trial}.txt").write_text(dump,encoding="utf-8")
            for block in dump.split("---PROFILEDATA---")[1::2]:
                for row in csv.DictReader(io.StringIO(block.strip())):
                    if row.get("Flags") != "0":
                        continue
                    start, end = int(row["IntendedVsync"]), int(row["FrameCompleted"])
                    interval = int(row.get("FrameInterval") or 0)
                    deadline = int(row.get("FrameDeadline") or 0)
                    if end > start and end < 2**63-1:
                        batches.append(((end-start)/1e6, interval/1e6, end > deadline if start < deadline < 2**63-1 else None))
        if len(batches) < 10:
            raise RuntimeError(f"{label} produced only {len(batches)} eligible frames")
        timings = sorted(n for n,_,_ in batches)
        deadlines = [m for _,_,m in batches if m is not None]
        periods = [p for _,p,_ in batches if 1 < p < 100]
        result["scenarios"][label] = {
            "frames": len(timings), "frame_interval_ms": round(statistics.median(periods),2) if periods else None,
            "p50_ms": round(statistics.median(timings),2),
            "p95_ms": round(timings[math.ceil(len(timings)*.95)-1],2),
            "p99_ms": round(timings[math.ceil(len(timings)*.99)-1],2),
            "missed_deadlines": sum(deadlines) if deadlines else None,
            "deadline_samples": len(deadlines),
            "elapsed_above_nominal_period": sum(t > nominal_ms for t in timings) if nominal_ms else None,
        }
        (args.output/"summary.json").write_text(json.dumps(result,indent=2),encoding="utf-8")
    print(json.dumps(result,indent=2))


if __name__ == "__main__":
    main()
