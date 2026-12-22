import test from "node:test";
import assert from "node:assert/strict";
import { daylight, defaults, validateSky, waves } from "./atmosphere.js";
test("time, weather and continuous surface", () => {
  assert.equal(daylight(0), 0);
  assert.equal(daylight(12), 1);
  assert.notEqual(waves(1, 0, 0), waves(1, 0, 1));
  assert.throws(() => validateSky({ ...defaults, cycle: -1 }));
});
