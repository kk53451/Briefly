#!/usr/bin/env python3
"""Oracle timer: enqueue a fixed batch; never execute PC commands here."""
import json
import os
import sys
from datetime import datetime, timezone, timedelta
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def main():
    slot = sys.argv[1] if len(sys.argv) == 2 else ""
    if slot not in ("AM", "PM"):
        raise SystemExit("Usage: enqueue.py AM|PM")
    domain = os.environ["API_DOMAIN"]
    payload = json.dumps({"kind": "scheduled_batch", "date": datetime.now(timezone(timedelta(hours=9))).date().isoformat(), "slot": slot}).encode()
    request = Request(f"https://{domain}/internal/jobs", data=payload, headers={"Content-Type": "application/json", "Authorization": f"Bearer {os.environ['RUNNER_TOKEN']}"}, method="POST")
    with build_opener(NoRedirect()).open(request, timeout=30) as response:
        job = json.load(response)["job"]
    print(json.dumps({"job_id": job["id"], "status": job["status"]}))


if __name__ == "__main__":
    main()
