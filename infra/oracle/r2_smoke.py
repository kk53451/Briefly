"""Upload two generated tones and check the pilot R2 developer address.

No existing user audio is accepted. Secrets are read from a private env file,
never written to the report or printed. Requires Python 3.12 and ffmpeg/ffprobe.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.error import HTTPError
from urllib.request import Request, build_opener

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.services.oracle_publish_service import R2AudioStore, _NoRedirect

MAX_REQUESTS = 48
MAX_BYTES = 1_000_000


class Budget:
    def __init__(self, prior_requests=0):
        self.requests = prior_requests
        self.received_bytes = 0
        self._opener = build_opener(_NoRedirect())

    def open(self, request, timeout=30):
        if self.requests >= MAX_REQUESTS:
            raise RuntimeError("Request budget reached")
        self.requests += 1
        # Identify this program explicitly. The default Python-urllib identity
        # was rejected by r2.dev with Cloudflare error 1010 in the pilot smoke.
        request.add_header("User-Agent", "Briefly-R2-Smoke/1.0")
        return self._opener.open(request, timeout=timeout)

    def public(self, method, url, headers=None):
        with self.open(Request(url, method=method, headers=headers or {})) as response:
            content = response.read(MAX_BYTES - self.received_bytes + 1)
            self.received_bytes += len(content)
            if self.received_bytes > MAX_BYTES:
                raise RuntimeError("Download budget reached")
            return response.status, {name.lower(): value for name, value in response.headers.items()}, content


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env-file", type=Path, required=True)
    parser.add_argument("--work-dir", type=Path, required=True)
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--origin", action="append", required=True, help="An already configured CORS origin; repeat to check each")
    parser.add_argument("--date", default=datetime.now(timezone(timedelta(hours=9))).date().isoformat())
    parser.add_argument("--ffmpeg", default=shutil.which("ffmpeg"))
    parser.add_argument("--ffprobe", default=shutil.which("ffprobe"))
    parser.add_argument("--prior-requests", type=int, default=0, help="Already-used requests in the same bounded smoke")
    args = parser.parse_args()
    if not 0 <= args.prior_requests < MAX_REQUESTS:
        parser.error("prior-requests must be 0..47")
    budget = Budget(args.prior_requests)
    report = {"schema_version": 1, "checked_at": datetime.now(timezone.utc).isoformat(),
              "purpose": "Two one-second generated tones; R2 developer-address functionality only",
              "transport_user_agent": "Briefly-R2-Smoke/1.0",
              "prior_diagnostic_requests": args.prior_requests,
              "limits": {"requests": MAX_REQUESTS, "stored_bytes": MAX_BYTES, "download_bytes": MAX_BYTES},
              "files": [], "passed": False, "browser_playback": "not_tested", "autoplay": False}
    uploaded_bytes = 0
    try:
        if not args.ffmpeg or not args.ffprobe:
            raise ValueError("ffmpeg and ffprobe are required")
        values = {}
        for line in args.env_file.read_text(encoding="utf-8-sig").splitlines():
            name, separator, value = line.partition("=")
            if separator and not name.strip().startswith("#"):
                values[name.strip()] = value.strip().strip('"').strip("'")
        store = R2AudioStore(values["R2_ENDPOINT"], values["R2_BUCKET"], values["R2_ACCESS_KEY_ID"],
                             values["R2_SECRET_ACCESS_KEY"], values["R2_PUBLIC_BASE_URL"])
        store._open = budget.open
        args.work_dir.mkdir(parents=True, exist_ok=True)
        for slot, frequency in (("AM", 440), ("PM", 660)):
            source = args.work_dir / f"synthetic-tone-{slot.lower()}.mp3"
            subprocess.run([args.ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi",
                            "-i", f"sine=frequency={frequency}:duration=1", "-map_metadata", "-1",
                            "-c:a", "libmp3lame", "-b:a", "64k", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                            "-write_xing", "0", "-id3v2_version", "0", str(source)],
                           check=True, capture_output=True, timeout=30)
            payload = source.read_bytes()
            if uploaded_bytes + len(payload) >= MAX_BYTES:
                raise RuntimeError("Storage budget reached")
            entry = {"slot": slot, "synthetic_frequency_hz": frequency, "bytes": len(payload),
                     "sha256": hashlib.sha256(payload).hexdigest(), "checks": {}, "http_statuses": {}}
            report["files"].append(entry)
            key = store.audio_key(source, args.date, slot)
            url = store.upload_audio(source, key)
            uploaded_bytes += len(payload)
            entry.update(object_key=key, public_url=url)
            entry["checks"]["signed_upload"] = True

            status, headers, _ = budget.public("HEAD", url)
            entry["http_statuses"]["head"] = status
            entry["checks"]["head_type_length"] = status == 200 and headers.get("content-type", "").split(";")[0] == "audio/mpeg" and headers.get("content-length") == str(len(payload))
            entry["content_type"] = headers.get("content-type")
            entry["content_length"] = headers.get("content-length")
            entry["etag"] = headers.get("etag")

            status, _, downloaded = budget.public("GET", url)
            entry["http_statuses"]["get"] = status
            entry["checks"]["download_sha256"] = status == 200 and hashlib.sha256(downloaded).hexdigest() == entry["sha256"]
            downloaded_path = args.work_dir / f"downloaded-tone-{slot.lower()}.mp3"
            downloaded_path.write_bytes(downloaded)
            subprocess.run([args.ffmpeg, "-hide_banner", "-loglevel", "error", "-xerror", "-i", str(downloaded_path),
                            "-map", "0:a:0", "-f", "null", "-"], check=True, capture_output=True, timeout=30)
            probe = subprocess.run([args.ffprobe, "-v", "error", "-show_entries", "format=duration:stream=codec_name,codec_type",
                                    "-of", "json", str(downloaded_path)], check=True, capture_output=True, text=True, timeout=30)
            metadata = json.loads(probe.stdout)
            duration = float(metadata["format"]["duration"])
            entry["duration_sec"] = duration
            entry["checks"]["download_decode"] = duration > 0 and any(stream.get("codec_name") == "mp3" and stream.get("codec_type") == "audio" for stream in metadata["streams"])

            end = min(127, len(payload) - 1)
            status, headers, partial = budget.public("GET", url, {"Range": f"bytes=0-{end}"})
            entry["http_statuses"]["range"] = status
            entry["content_range"] = headers.get("content-range")
            entry["checks"]["range_206"] = status == 206 and partial == payload[:end + 1] and headers.get("content-range") == f"bytes 0-{end}/{len(payload)}"

            cors_results = []
            for origin in args.origin:
                status, headers, body = budget.public("GET", url, {"Origin": origin, "Range": "bytes=0-127"})
                exposed = {name.strip().lower() for name in headers.get("access-control-expose-headers", "").split(",")}
                get_ok = status == 206 and body == payload[:128] and headers.get("access-control-allow-origin") == origin and {"content-range", "content-length", "etag"}.issubset(exposed)
                status, headers, _ = budget.public("OPTIONS", url, {"Origin": origin, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "range"})
                methods = {name.strip().upper() for name in headers.get("access-control-allow-methods", "").split(",")}
                allowed = {name.strip().lower() for name in headers.get("access-control-allow-headers", "").split(",")}
                options_ok = status in {200, 204} and headers.get("access-control-allow-origin") == origin and "GET" in methods and ("range" in allowed or "*" in allowed)
                cors_results.append({"origin": origin, "get_range": get_ok, "preflight": options_ok, "preflight_status": status})
            entry["cors"] = cors_results
            entry["checks"]["cors"] = all(item["get_range"] and item["preflight"] for item in cors_results)
        report["passed"] = len(report["files"]) == 2 and all(all(item["checks"].values()) for item in report["files"])
    except Exception as exc:
        # Never serialize exception text, request objects, headers, or response
        # bodies. S3 authorization/secret data must not reach console/report.
        error = {"type": type(exc).__name__}
        if isinstance(exc, HTTPError):
            error["http_status"] = exc.code
            exc.close()
        elif isinstance(exc, RuntimeError) and (match := re.fullmatch(r"R2 upload HTTP (\d{3})", str(exc))):
            error["http_status"] = int(match[1])
        report["error"] = error
    finally:
        report["usage"] = {"requests": budget.requests, "stored_bytes_uploaded": uploaded_bytes, "downloaded_bytes": budget.received_bytes}
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"passed": report["passed"], "requests": budget.requests, "files_uploaded": sum(bool(item["checks"].get("signed_upload")) for item in report["files"]),
                      "report": str(args.report), "error": report.get("error")}, ensure_ascii=False))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
