import { test } from "node:test";
import assert from "node:assert/strict";
import { feedSwipeDirection, moveFeedIndex } from "../src/domain/feed";

test("feed arrows and swipes clamp at first and last card", () => {
  assert.equal(moveFeedIndex(0, -1, 10), 0);
  assert.equal(moveFeedIndex(9, 1, 10), 9);
  assert.equal(moveFeedIndex(0, 1, 10), 1);
  assert.equal(moveFeedIndex(2, -1, 10), 1);
  assert.equal(moveFeedIndex(0, 1, 0), 0);
});
test("ten cards can be traversed in both directions without wrapping", () => {
  let index = 0;
  const visited = [index];
  for (let step = 0; step < 9; step++) {
    index = moveFeedIndex(index, 1, 10);
    visited.push(index);
  }
  assert.deepEqual(visited, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(moveFeedIndex(index, 1, 10), 9);
  for (let step = 0; step < 9; step++) index = moveFeedIndex(index, -1, 10);
  assert.equal(index, 0);
  assert.equal(moveFeedIndex(index, -1, 10), 0);
});
test("intentional swipe distance or velocity chooses direction", () => {
  assert.equal(feedSwipeDirection(-61, 0), 1);
  assert.equal(feedSwipeDirection(61, 0), -1);
  assert.equal(feedSwipeDirection(10, -0.6), 1);
  assert.equal(feedSwipeDirection(-10, 0.6), -1);
  assert.equal(feedSwipeDirection(20, 0.1), 0);
});
