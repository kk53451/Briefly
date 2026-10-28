import assert from "node:assert/strict";
import test from "node:test";
import { movePlaylistItem, normalizePlaylist } from "../src/domain/podcast-playlist";

test("stored playlist retains intentional empty state and rejects unknown or duplicate ids", () => {
  assert.deepEqual(normalizePlaylist([], ["seat", "music", "city"]), []);
  assert.deepEqual(normalizePlaylist(["city", "missing", "city", 7, "seat"], ["seat", "music", "city"]), ["city", "seat"]);
  assert.deepEqual(normalizePlaylist(null, ["seat", "music"]), ["seat", "music"]);
});

test("reorder moves one item and respects both boundaries without mutating input", () => {
  const order = ["seat", "music", "city"];
  assert.deepEqual(movePlaylistItem(order, "music", -1), ["music", "seat", "city"]);
  assert.deepEqual(movePlaylistItem(order, "music", 1), ["seat", "city", "music"]);
  assert.deepEqual(movePlaylistItem(order, "seat", -1), order);
  assert.deepEqual(movePlaylistItem(order, "city", 1), order);
  assert.deepEqual(movePlaylistItem(order, "unknown", 1), order);
  assert.deepEqual(order, ["seat", "music", "city"]);
});
