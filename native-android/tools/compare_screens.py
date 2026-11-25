"""Capture the reference QA routes and produce a local old/new screen comparison."""
import argparse
import html
import io
import json
import os
from pathlib import Path
import shlex
import subprocess
import time

from PIL import Image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", required=True, type=int)
    parser.add_argument("--serial", required=True)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--package", default="com.briefly.preview")
    args = parser.parse_args()
    project = Path(__file__).resolve().parents[2]
    baseline = project / "docs/qa/qa-compare/2026-10-27-221533"
    screens = json.loads((baseline / "comparison.json").read_text(encoding="utf-8"))["screens"]
    args.output.mkdir(parents=True, exist_ok=True)
    adb = ["adb","-P",str(args.port),"-s",args.serial]
    cards = []
    for screen in screens:
        route = screen["route"]
        launch = ["am","start","-W","-a","android.intent.action.VIEW","-d","briefly-preview://"+route,"-p",args.package]
        status = subprocess.check_output(adb+["shell",shlex.join(launch)], text=True,timeout=30)
        if "Status: ok" not in status:
            raise RuntimeError(f"Could not open {route}: {status}")
        time.sleep(1.2)
        window = subprocess.check_output(adb+["shell","dumpsys","window","windows"],text=True,encoding="utf-8",errors="replace")
        if not any(args.package in line for line in window.splitlines() if "mCurrentFocus" in line or "mFocusedApp" in line):
            activity = subprocess.check_output(adb+["shell","dumpsys","activity","activities"],text=True,encoding="utf-8",errors="replace")
            if not any(args.package + "/kr.briefly.app.MainActivity" in line for line in activity.splitlines() if "ResumedActivity" in line or "topResumed" in line):
                raise RuntimeError(f"App left foreground at {route}")
        shot = subprocess.check_output(adb+["exec-out","screencap","-p"],timeout=20)
        with Image.open(io.BytesIO(shot)) as im:
            im.thumbnail((720,1600),Image.Resampling.LANCZOS)
            im.convert("RGB").save(args.output/(screen["screen"]+".webp"), quality=88)
        original = Path(os.path.relpath(baseline/screen["actual"],args.output)).as_posix()
        cards.append(f'<section id="{screen["screen"]}"><h2>{html.escape(screen["label_ko"])}</h2><code>{html.escape(route)}</code><div>'
                     f'<figure><figcaption>Expo · Galaxy Note9</figcaption><img loading="lazy" src="{original}"></figure>'
                     f'<figure><figcaption>Kotlin · {html.escape(args.serial)}</figcaption><img loading="lazy" src="{screen["screen"]}.webp"></figure></div></section>')
    page = """<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Briefly Android 화면 비교</title>
<style>body{font:16px system-ui,sans-serif;margin:auto;max-width:1000px;padding:1rem;background:#171717;color:white}section{padding:1rem 0;border-bottom:1px solid #555}section div{display:flex;gap:1rem}figure{margin:.7rem 0;width:48%}img{max-width:100%;max-height:740px}code,figcaption{color:#bbb}h2{margin-bottom:.4rem}</style><h1>Briefly Android 화면 비교</h1>"""
    (args.output/"index.html").write_text(page+"".join(cards)+"</html>",encoding="utf-8")


if __name__ == "__main__":
    main()
