"""Oracle pilot API and immutable R2 audio publishing (Python standard library).

This module does not import Supabase, models, or NotebookLM. A publication retry
reuses the same ID and payload; the API owns conflict detection and transactions.
"""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
from typing import BinaryIO, TypeAlias
from urllib.error import HTTPError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

JsonValue: TypeAlias = None | bool | int | float | str | list["JsonValue"] | dict[str, "JsonValue"]
JsonObject: TypeAlias = dict[str, JsonValue]


class ApiError(RuntimeError):
    def __init__(self, status: int, path: str):
        self.status = status
        super().__init__(f"Pilot API HTTP {status} at {path.split('?')[0]}")


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Never forward the runner token or signed upload to a redirect target.
        return None


def _validate_url(value: str, *, allow_local_http: bool = False) -> str:
    parsed = urlsplit(value)
    local_http = allow_local_http and parsed.scheme == "http" and parsed.hostname in {"127.0.0.1", "localhost", "::1"}
    if (parsed.scheme != "https" and not local_http) or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ValueError("An HTTPS URL without credentials, query or fragment is required")
    return value.rstrip("/")


class OraclePublishClient:
    def __init__(self, base_url: str, token: str, *, allow_local_http: bool = False, timeout: float = 30):
        self.base_url = _validate_url(base_url, allow_local_http=allow_local_http)
        if len(token) < 32 or any(char.isspace() for char in token):
            raise ValueError("Runner token must contain at least 32 non-whitespace characters")
        self._token = token
        self.timeout = timeout
        self._open = build_opener(_NoRedirect()).open

    @classmethod
    def from_env(cls) -> OraclePublishClient:
        return cls(os.environ["BRIEFLY_API_URL"], os.environ["BRIEFLY_RUNNER_TOKEN"],
                   allow_local_http=os.getenv("BRIEFLY_ALLOW_LOCAL_HTTP") == "1")

    def request(self, method: str, path: str, payload: JsonObject | None = None) -> JsonObject:
        if not path.startswith("/internal/") or ".." in path or "#" in path:
            raise ValueError("Only fixed internal API paths are supported")
        return self._request_json(method, path, payload, authenticated=True)

    def published_podcast(self, date: str, slot: str) -> JsonObject:
        return self._request_json("GET", "/v1/podcasts/" + quote(f"{date}:{slot}", safe=""), None, authenticated=False)

    def _request_json(self, method: str, path: str, payload: JsonObject | None, *, authenticated: bool) -> JsonObject:
        data = None if payload is None else json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if authenticated:
            headers["Authorization"] = f"Bearer {self._token}"
        request = Request(self.base_url + path, data=data, method=method, headers=headers)
        try:
            with self._open(request, timeout=self.timeout) as response:
                raw = response.read(2 * 1024 * 1024 + 1)
        except HTTPError as exc:
            exc.close()
            raise ApiError(exc.code, path) from None
        if len(raw) > 2 * 1024 * 1024:
            raise ValueError("Pilot API response exceeds 2 MiB")
        result = json.loads(raw)
        if not isinstance(result, dict):
            raise ValueError("Pilot API response must be a JSON object")
        return result

    def publication_receipt(self, publication_id: str) -> JsonObject | None:
        try:
            return self.request("GET", "/internal/publications/" + quote(publication_id, safe=""))
        except ApiError as exc:
            if exc.status == 404:
                return None
            raise

    def publish_feed(self, *, publication_id: str, category: str, date: str, slot: str,
                     version: int, news: list[JsonObject], headlines: list[JsonObject]) -> JsonObject:
        # Re-POST even when a receipt exists: the API must reject changed retries.
        return self.request("POST", "/internal/publications/feed", {
            "publication_id": publication_id, "category": category, "date": date,
            "slot": slot, "version": version, "news": news, "headlines": headlines,
        })

    def publish_topic_feed(self, topics: list[dict], category_en: str, date_str: str,
                           slot: str, headlines: list[dict], max_cards: int = 20) -> JsonObject:
        """Normalize the current pipeline's topic objects into one feed commit."""
        if not 1 <= max_cards <= 100:
            raise ValueError("max_cards must be 1..100")
        rows: list[JsonObject] = []
        for rank, topic in enumerate(topics[:max_cards], start=1):
            rep = topic.get("representative_article", {})
            link = rep.get("link") or ""
            match = re.search(r"/article/(\d+)/(\d+)", link)
            news_id = f"naver_{match[1]}_{match[2]}" if match else f"{category_en}_{date_str}_{slot}_rank{rank}"
            published_at = rep.get("published_at") or None
            if published_at:
                try:
                    parsed = datetime.fromisoformat(published_at.replace("Z", "+00:00"))
                    if parsed.tzinfo is None:
                        published_at = None
                except ValueError:
                    published_at = None
            rows.append({
                "news_id": news_id, "rank": rank, "cluster_size": int(topic.get("size", 0)),
                "title": (rep.get("title") or "")[:500], "images": rep.get("thumbnail") or None,
                "hero_image": _hero_image(rep), "provider_link_page": link or None,
                "provider": rep.get("press") or rep.get("provider") or None,
                "byline": rep.get("journalist") or None, "published_at": published_at,
                "hilight": (rep.get("lede") or "")[:300] or None,
                "content": (rep.get("content") or "")[:3000] or None,
                "keywords": [word for word, _ in topic.get("keywords", []) if word][:5],
            })
        items: list[JsonObject] = []
        for headline in headlines:
            rep = headline.get("representative_article", {})
            items.append({
                "topic_id": headline.get("topic_id", 0), "headline": headline.get("headline", ""),
                "summary": headline.get("summary", ""), "cluster_size": int(headline.get("size", 0)),
                "representative_news_id": rep.get("news_id", rep.get("link", "")) or "",
                "representative_title": rep.get("title") or "",
                "representative_image": rep.get("thumbnail") or (rep.get("images") if isinstance(rep.get("images"), str) else "") or "",
                "representative_hero_image": _hero_image(rep) or "",
                "representative_press": rep.get("press") or rep.get("provider") or "",
                "keywords": [word for word, _ in headline.get("keywords", [])],
            })
        return self.publish_feed(publication_id=_publication_id("feed", category_en, date_str, slot),
                                 category=category_en, date=date_str, slot=slot,
                                 version=_publication_version(), news=rows, headlines=items)

    def publish_podcast(self, *, publication_id: str, date: str, slot: str, version: int,
                        script: str, audio_path: str | Path, r2: R2AudioStore,
                        title: str | None = None, covered_keywords: list[list[str]] | None = None,
                        duration_sec: int | None = None) -> JsonObject:
        # Recover an acknowledged upload/publication before making another PUT.
        # The deterministic URL still goes through POST conflict verification.
        object_key = r2.audio_key(audio_path, date, slot)
        if self.publication_receipt(publication_id) is None:
            r2.upload_audio(audio_path, object_key)
        return self.request("POST", "/internal/publications/podcast", {
            "publication_id": publication_id, "date": date, "slot": slot,
            "version": version, "script": script, "audio_url": r2.public_url(object_key),
            "title": title, "covered_keywords": covered_keywords or [], "duration_sec": duration_sec,
        })

    def recent_covered_keywords(self, lookback_hours: int = 24) -> list[list[str]]:
        if not 1 <= lookback_hours <= 168:
            raise ValueError("lookback_hours must be 1..168")
        data = self.request("GET", "/internal/recent-keywords?" + urlencode({"lookback_hours": lookback_hours}))
        items = data.get("items")
        if not isinstance(items, list) or any(not isinstance(group, list) or any(not isinstance(word, str) for word in group) for group in items):
            raise ValueError("Recent keywords response must contain string arrays")
        return items


def _hero_image(article: dict) -> str | None:
    images = article.get("images")
    if isinstance(images, list) and images and isinstance(images[0], str) and images[0]:
        return images[0]
    if isinstance(images, str) and images:
        return images
    return article.get("thumbnail") or None


def _publication_id(kind: str, *target: str) -> str:
    run_id = os.environ.get("BRIEFLY_RUN_ID", "")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", run_id):
        raise ValueError("BRIEFLY_RUN_ID must identify this retained publication run")
    publication_id = ":".join((run_id, kind, *target))
    if len(publication_id) > 160:
        raise ValueError("Publication ID exceeds API limit")
    return publication_id


def _publication_version() -> int:
    value = int(os.environ.get("BRIEFLY_PUBLICATION_VERSION", "1"))
    if value < 1:
        raise ValueError("BRIEFLY_PUBLICATION_VERSION must be a positive integer")
    return value


def save_podcast(date_str: str, slot: str, script: str, audio_path: str | None = None,
                 title: str | None = None, covered_keywords: list[list[str]] | None = None,
                 duration_sec: int | None = None) -> JsonObject:
    """Legacy call signature, with required completed audio on the Oracle path."""
    if not audio_path:
        raise ValueError("Oracle podcast publication requires completed audio")
    client, r2 = OraclePublishClient.from_env(), R2AudioStore.from_env()
    publication_id = _publication_id("podcast", date_str, slot)
    receipt = client.publish_podcast(publication_id=publication_id, date=date_str, slot=slot,
                                     version=_publication_version(), script=script, audio_path=audio_path,
                                     r2=r2, title=title, covered_keywords=covered_keywords, duration_sec=duration_sec)
    return {"podcast_id": f"{date_str}#{slot}", "audio_path": r2.public_url(r2.audio_key(audio_path, date_str, slot)),
            "saved": True, "publication_id": receipt["publication_id"]}


def fetch_recent_covered_keywords(lookback_hours: int = 24) -> list[list[str]]:
    return OraclePublishClient.from_env().recent_covered_keywords(lookback_hours)


class R2AudioStore:
    """Small single-PUT MP3 uploads; immutable content-addressed object names.

    R2 uses the S3 signature region ``auto``. No bucket creation, credential
    mutation, public-access mutation, or multipart upload is performed here.
    """

    def __init__(self, endpoint: str, bucket: str, access_key: str, secret_key: str,
                 public_base_url: str, *, timeout: float = 120):
        self.endpoint = _validate_url(endpoint)
        parsed = urlsplit(self.endpoint)
        if not re.fullmatch(r"[a-fA-F0-9]{32}(?:\.(?:eu|fedramp))?\.r2\.cloudflarestorage\.com", parsed.hostname or "") or parsed.path not in {"", "/"} or parsed.port:
            raise ValueError("Use the account's official R2 S3 endpoint")
        if not re.fullmatch(r"[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]", bucket):
            raise ValueError("Invalid R2 bucket name")
        if not access_key or not secret_key:
            raise ValueError("R2 access and secret keys are required")
        self.bucket = bucket
        self._access_key = access_key
        self._secret_key = secret_key
        self.public_base_url = _validate_url(public_base_url)
        self.timeout = timeout
        self._open = build_opener(_NoRedirect()).open

    @classmethod
    def from_env(cls) -> R2AudioStore:
        return cls(os.environ["R2_ENDPOINT"], os.environ["R2_BUCKET"],
                   os.environ["R2_ACCESS_KEY_ID"], os.environ["R2_SECRET_ACCESS_KEY"],
                   os.environ["R2_PUBLIC_BASE_URL"])

    def audio_key(self, path: str | Path, date: str, slot: str) -> str:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) or slot not in {"AM", "PM"}:
            raise ValueError("Audio key requires an ISO date and AM/PM slot")
        datetime.strptime(date, "%Y-%m-%d")
        with Path(path).open("rb") as audio:
            digest = hashlib.file_digest(audio, "sha256").hexdigest()
        return f"briefings/{date}/{slot}/{digest}.mp3"

    def public_url(self, object_key: str) -> str:
        return self.public_base_url + "/" + quote(object_key, safe="/~-._")

    def upload_audio(self, path: str | Path, object_key: str) -> str:
        source = Path(path)
        if not re.fullmatch(r"briefings/\d{4}-\d{2}-\d{2}/(?:AM|PM)/[a-f0-9]{64}\.mp3", object_key):
            raise ValueError("Only immutable briefing audio keys are supported")
        size = source.stat().st_size
        if not 0 < size <= 100 * 1024 * 1024:
            raise ValueError("Pilot audio must be 1 byte..100 MiB")
        with source.open("rb") as audio:
            digest = hashlib.file_digest(audio, "sha256").hexdigest()
            if not object_key.endswith(f"/{digest}.mp3"):
                raise ValueError("Audio content changed after its object key was computed")
            audio.seek(0)
            request = self._signed_put(object_key, digest, size, audio)
            try:
                with self._open(request, timeout=self.timeout) as response:
                    response.read(1024)
            except HTTPError as exc:
                exc.close()
                raise RuntimeError(f"R2 upload HTTP {exc.code}") from None
        return self.public_url(object_key)

    def _signed_put(self, object_key: str, digest: str, size: int, audio: BinaryIO,
                    now: datetime | None = None) -> Request:
        stamp = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
        amz_date, day = stamp.strftime("%Y%m%dT%H%M%SZ"), stamp.strftime("%Y%m%d")
        host = urlsplit(self.endpoint).netloc
        uri = "/" + quote(self.bucket + "/" + object_key, safe="/~-._")
        headers = {"cache-control": "public, max-age=31536000, immutable", "content-type": "audio/mpeg",
                   "host": host, "x-amz-content-sha256": digest, "x-amz-date": amz_date}
        signed_headers = ";".join(sorted(headers))
        canonical_headers = "".join(f"{key}:{headers[key]}\n" for key in sorted(headers))
        canonical = f"PUT\n{uri}\n\n{canonical_headers}\n{signed_headers}\n{digest}"
        scope = f"{day}/auto/s3/aws4_request"
        string_to_sign = f"AWS4-HMAC-SHA256\n{amz_date}\n{scope}\n{hashlib.sha256(canonical.encode()).hexdigest()}"
        key = ("AWS4" + self._secret_key).encode()
        for part in (day, "auto", "s3", "aws4_request"):
            key = hmac.new(key, part.encode(), hashlib.sha256).digest()
        signature = hmac.new(key, string_to_sign.encode(), hashlib.sha256).hexdigest()
        headers["Authorization"] = f"AWS4-HMAC-SHA256 Credential={self._access_key}/{scope}, SignedHeaders={signed_headers}, Signature={signature}"
        headers["Content-Length"] = str(size)
        return Request(self.endpoint + uri, data=audio, headers=headers, method="PUT")
