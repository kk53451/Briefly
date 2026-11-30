import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { clampTime, segmentAt, validateEdition } from "../src/domain/edition";
import edition from "../src/data/edition.json";
import audio from "../src/data/audio-manifest.json";

test("audio belongs to the same edition/revision and exactly covers all issues", () =>
  validateEdition(edition, audio));
test("wrong revision, duplicate IDs, gaps, overlap and invalid times are rejected", () => {
  assert.throws(() =>
    validateEdition(edition, { ...audio, revision: "stale" }),
  );
  assert.throws(() =>
    validateEdition(
      {
        ...edition,
        issues: [edition.issues[0], edition.issues[0], edition.issues[2]],
      },
      audio,
    ),
  );
  for (const start of [
    audio.segments[1].start + 1,
    audio.segments[1].start - 1,
    NaN,
  ]) {
    const copy = structuredClone(audio);
    copy.segments[1].start = start;
    assert.throws(() => validateEdition(edition, copy));
  }
});
test("seek boundaries select the matching issue, including the last sample", () => {
  assert.equal(segmentAt(audio.segments, -10).issueId, "seat");
  assert.equal(
    segmentAt(audio.segments, audio.segments[1].start - 0.001).issueId,
    "seat",
  );
  assert.equal(
    segmentAt(audio.segments, audio.segments[1].start).issueId,
    "music",
  );
  assert.equal(segmentAt(audio.segments, audio.duration).issueId, "city");
  assert.equal(clampTime(Infinity, audio.duration), 0);
  assert.equal(clampTime(1000, audio.duration), audio.duration);
});
test("spoken text and committed audio cannot silently drift from reading content", () => {
  for (const [index, issue] of edition.issues.entries()) {
    const text =
      issue.title + ". " + issue.summary + " " + issue.paragraphs.join(" ");
    assert.equal(
      createHash("sha256").update(text).digest("hex"),
      audio.segments[index].textSha256,
    );
  }
  assert.equal(
    createHash("sha256")
      .update(readFileSync("assets/audio/edition-024.mp3"))
      .digest("hex"),
    audio.sha256,
  );
});
