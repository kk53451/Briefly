"""Exercise pilot job control and synthetic publication without invoking AI.

Run only after the pilot API's AUDIO_ORIGINS configuration is ready. The explicit
--execute flag allows two synthetic control jobs, one pilot-category feed and one
synthetic date/AM podcast publication. No scheduler/model module is imported.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import sys
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, build_opener

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.services.oracle_publish_service import ApiError, OraclePublishClient, R2AudioStore, _NoRedirect
from app.tasks.cloud_runner import CloudRunner


def read_env(path):
    result = {}
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        name, separator, value = line.partition("=")
        if separator and not name.strip().startswith("#"):
            result[name.strip()] = value.strip().strip('"').strip("'")
    return result


class CheckFailed(RuntimeError):
    pass


class Network:
    def __init__(self):
        self.api_requests = 0
        self.r2_requests = 0
        self._open = build_opener(_NoRedirect()).open

    def api(self, request, timeout=30):
        if self.api_requests >= 60:
            raise CheckFailed("API request budget reached")
        self.api_requests += 1
        request.add_header("User-Agent", "Briefly-Control-Smoke/1.0")
        return self._open(request, timeout=timeout)

    def r2(self, request, timeout=120):
        if self.r2_requests >= 2:
            raise CheckFailed("R2 request budget reached")
        self.r2_requests += 1
        request.add_header("User-Agent", "Briefly-Control-Smoke/1.0")
        return self._open(request, timeout=timeout)

    def public(self, base, path):
        with self.api(Request(base + path, headers={"Accept": "application/json"})) as response:
            raw = response.read(2 * 1024 * 1024 + 1)
        if len(raw) > 2 * 1024 * 1024:
            raise CheckFailed("Public response size exceeded")
        return json.loads(raw)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cloud-env", type=Path, required=True)
    parser.add_argument("--r2-env", type=Path, required=True)
    parser.add_argument("--r2-report", type=Path, required=True)
    parser.add_argument("--r2-work-dir", type=Path, required=True)
    parser.add_argument("--runner-state-dir", type=Path, required=True)
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--date", default="2026-10-28", help="Fixed synthetic publication target")
    parser.add_argument("--execute", action="store_true", required=True)
    args = parser.parse_args()
    network = Network()
    report = {"schema_version": 1, "checked_at": datetime.now(timezone.utc).isoformat(),
              "purpose": "PC control and synthetic publication integration; no live AI execution",
              "passed": False, "checks": {}, "counts": {}, "live_ai_execution": False,
              "real_cron_to_ai_execution": "not_tested", "synthetic_only": True}

    def check(name, value):
        report["checks"][name] = bool(value)
        if not value:
            raise CheckFailed(name)

    def expect_conflict(name, action):
        try:
            action()
        except ApiError as exc:
            check(name, exc.status == 409)
        else:
            check(name, False)

    try:
        cloud, r2_values = read_env(args.cloud_env), read_env(args.r2_env)
        client = OraclePublishClient(cloud["BETTER_AUTH_URL"], cloud["RUNNER_TOKEN"])
        client._open = network.api
        r2 = R2AudioStore(r2_values["R2_ENDPOINT"], r2_values["R2_BUCKET"], r2_values["R2_ACCESS_KEY_ID"],
                          r2_values["R2_SECRET_ACCESS_KEY"], r2_values["R2_PUBLIC_BASE_URL"])
        r2._open = network.r2
        r2_report = json.loads(args.r2_report.read_text(encoding="utf-8"))
        am = next(item for item in r2_report["files"] if item["slot"] == "AM")
        source = args.r2_work_dir / "synthetic-tone-am.mp3"
        check("existing_synthetic_r2_tone", r2_report["passed"] and source.exists()
              and r2.public_url(r2.audio_key(source, args.date, "AM")) == am["public_url"])
        check("api_ready", network.public(client.base_url, "/readyz")["status"] == "ready")
        before_podcasts = network.public(client.base_url, "/v1/podcasts?" + urlencode({"date": args.date, "slot": "AM"}))["items"]
        report["counts"]["target_podcasts_before"] = len(before_podcasts)
        report["podcast_ids_before"] = [item["id"] for item in before_podcasts]

        stale = client.request("POST", "/internal/jobs", {"kind": "scheduled_batch", "date": "2026-01-01", "slot": "AM"})["job"]
        check("stale_job_newly_queued", stale["status"] == "queued")
        executor_calls = []
        def forbidden_executor(*unused):
            executor_calls.append(True)
            raise CheckFailed("Scheduler execution is forbidden in this smoke")
        runner = CloudRunner(client, "pc-control-smoke-stale", args.runner_state_dir.resolve(), executor=forbidden_executor)
        check("pc_runner_rejects_stale_job", runner.poll_once() == "failed")
        stale_done = client.request("GET", "/internal/jobs/" + quote(stale["id"], safe=""))["job"]
        check("stale_failure_receipt", stale_done["status"] == "failed" and stale_done["result"]["reason"] == "expired_or_wrong_date")
        check("pc_runner_returns_idle", runner.poll_once() == "idle")
        check("no_scheduler_executor_called", not executor_calls)

        today = datetime.now(timezone(timedelta(hours=9))).date().isoformat()
        job_body = {"kind": "scheduled_batch", "date": today, "slot": "AM"}
        job = client.request("POST", "/internal/jobs", job_body)["job"]
        repeated_job = client.request("POST", "/internal/jobs", job_body)["job"]
        check("job_enqueue_idempotent", job["id"] == repeated_job["id"] and job["status"] == "queued")
        claimed = client.request("POST", "/internal/jobs/claim", {"runner_id": "pc-control-smoke-direct"})
        check("job_claim", claimed["job"]["id"] == job["id"] and claimed["resumed"] is False)
        resumed = client.request("POST", "/internal/jobs/claim", {"runner_id": "pc-control-smoke-direct"})
        check("job_resumed_same_runner", resumed["job"]["id"] == job["id"] and resumed["resumed"] is True)
        expect_conflict("other_runner_rejected", lambda: client.request("POST", "/internal/jobs/claim", {"runner_id": "pc-control-smoke-other"}))
        completion = {"runner_id": "pc-control-smoke-direct", "status": "succeeded", "result": {"mode": "synthetic-control-smoke"}}
        complete_path = "/internal/jobs/" + quote(job["id"], safe="") + "/complete"
        completed = client.request("POST", complete_path, completion)["job"]
        repeated_completion = client.request("POST", complete_path, completion)["job"]
        check("terminal_completion_idempotent", completed == repeated_completion and completed["status"] == "succeeded")
        expect_conflict("terminal_state_change_rejected", lambda: client.request("POST", complete_path, {**completion, "status": "failed"}))
        report["control_jobs"] = [{"id": stale_done["id"], "status": stale_done["status"], "reason": stale_done["result"]["reason"]},
                                  {"id": completed["id"], "status": completed["status"], "mode": completed["result"]["mode"]}]
        report["counts"]["control_jobs"] = 2

        news_id = "pilot-smoke-20261028"
        news = [{"news_id": news_id, "rank": 1, "cluster_size": 1, "title": "합성 연결 시험 기사", "provider": "Briefly synthetic smoke",
                 "content": "제어 경로 검증용 합성 기사입니다. 수집한 뉴스나 AI 생성물이 아닙니다."}]
        headlines = [{"topic_id": "pilot-control", "headline": "합성 연결 시험", "summary": "기사와 헤드라인 원자 발행 검증",
                      "cluster_size": 1, "representative_news_id": news_id}]
        feed_args = {"publication_id": "pilot-feed-smoke-20261028", "category": "pilot", "date": args.date, "slot": "AM", "version": 1,
                     "news": news, "headlines": headlines}
        feed = client.publish_feed(**feed_args)
        check("feed_exact_retry_idempotent", client.publish_feed(**feed_args) == feed)
        expect_conflict("feed_changed_retry_rejected", lambda: client.publish_feed(**{**feed_args, "news": [{**news[0], "title": "충돌해야 하는 변경"}]}))
        stored_news = network.public(client.base_url, "/v1/news/" + quote(news_id, safe=""))
        query = urlencode({"category": "pilot", "date": args.date, "slot": "AM"})
        feed_news = network.public(client.base_url, "/v1/news?" + query)["items"]
        feed_headlines = network.public(client.base_url, "/v1/headlines?" + query)["items"]
        check("original_feed_retained_after_conflict", stored_news["title"] == news[0]["title"] and len(feed_news) == 1
              and len(feed_headlines) == 1 and feed_headlines[0]["items"][0]["headline"] == headlines[0]["headline"])
        report["counts"].update(pilot_news=len(feed_news), pilot_headline_groups=len(feed_headlines))
        report["feed_publication_id"] = feed["publication_id"]

        podcast_args = {"publication_id": "pilot-podcast-smoke-20261028", "date": args.date, "slot": "AM", "version": 1,
                        "script": "합성 연결 시험용 대본입니다. 실제 뉴스나 AI 생성물이 아닙니다.", "audio_path": source, "r2": r2,
                        "title": "합성 연결 시험", "covered_keywords": [["연결", "시험"]], "duration_sec": 1}
        podcast = client.publish_podcast(**podcast_args)
        check("podcast_exact_retry_idempotent", client.publish_podcast(**podcast_args) == podcast)
        row = client.published_podcast(args.date, "AM")
        check("podcast_metadata_script_audio_match", row["script"] == podcast_args["script"] and row["title"] == podcast_args["title"]
              and row["audio_url"] == am["public_url"] and row["covered_keywords"] == [["연결", "시험"]] and row["duration_sec"] == 1)
        after_podcasts = network.public(client.base_url, "/v1/podcasts?" + urlencode({"date": args.date, "slot": "AM"}))["items"]
        check("podcast_target_single_row", len(after_podcasts) == 1 and after_podcasts[0]["id"] == f"{args.date}:AM")
        report["counts"]["target_podcasts_after"] = len(after_podcasts)
        report["podcast"] = {"publication_id": podcast["publication_id"], "id": row["id"], "audio_url": row["audio_url"], "version": row["version"]}
        check("keywords_read_after_publication", ["연결", "시험"] in client.recent_covered_keywords(24))
        report["passed"] = all(report["checks"].values())
    except Exception as exc:
        error = {"type": type(exc).__name__}
        if isinstance(exc, ApiError):
            error["http_status"] = exc.status
        elif isinstance(exc, HTTPError):
            error["http_status"] = exc.code
            exc.close()
        elif isinstance(exc, CheckFailed):
            error["check"] = str(exc)
        report["error"] = error
    finally:
        report["usage"] = {"api_requests": network.api_requests, "r2_requests": network.r2_requests}
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"passed": report["passed"], "checks": len(report["checks"]), "usage": report["usage"], "error": report.get("error"), "report": str(args.report)}, ensure_ascii=False))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
