import assert from "node:assert/strict";
import { test } from "node:test";
import { logicalPosition, resistPosition, rubberBand, screenVelocity, shouldExpand } from "../src/domain/player-motion";

test("normal movement tracks 1:1 and edge resistance is continuous and bounded", () => {
  for (const value of [0, 1, 180, 420]) assert.equal(resistPosition(value, 420), value);
  assert.equal(rubberBand(0), 0);
  assert.ok(rubberBand(50) < rubberBand(100));
  assert.ok(rubberBand(100) - rubberBand(50) < rubberBand(50));
  assert.ok(rubberBand(100000) < 120);
  assert.ok(Math.abs(resistPosition(-0.001, 420)) < 0.001);
  assert.ok(resistPosition(420.001, 420) - 420 < 0.001);
});

test("regrabbing at either resisted edge preserves the current screen position", () => {
  for (const raw of [-500, -80, -1, 0, 130, 420, 421, 500, 900]) {
    const screen = resistPosition(raw, 420);
    const grabbed = logicalPosition(screen, 420);
    assert.ok(Math.abs(resistPosition(grabbed, 420) - screen) < 0.00001);
    assert.ok(Math.abs(grabbed - raw) < 0.00001);
  }
});

test("release uses screen-space velocity, while direction can override midpoint", () => {
  assert.equal(screenVelocity(200, 500, 420), 500);
  assert.ok(screenVelocity(-100, -500, 420) > -275);
  assert.ok(screenVelocity(520, 500, 420) < 275);
  assert.equal(shouldExpand(100, 0, 420), true);
  assert.equal(shouldExpand(320, 0, 420), false);
  assert.equal(shouldExpand(100, 1200, 420), false);
  assert.equal(shouldExpand(320, -1200, 420), true);
});
