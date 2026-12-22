import test from "node:test";
import assert from "node:assert/strict";
import { daylight, defaults, validateSky, waves } from "./atmosphere.js";
test("time, weather and continuous surface", () => {
  assert.equal(daylight(0), 0);
  assert.equal(daylight(12), 1);
  assert.notEqual(waves(1, 0, 0), waves(1, 0, 1));
  assert.throws(() => validateSky({ ...defaults, cycle: -1 }));
});
import { construct } from "./construction.js";
import { expedition } from "./examples.js";
import { validate } from "./core.js";
import { altitude } from "./stream.js";
test("terrain stamps and snap building footprints", () => {
  const list = expedition(),
    w = list[0].region;
  w.stamps = [[0, 0, 10, 4, "delta"]];
  assert.equal(altitude(0, 0, w), 2);
  assert.equal(altitude(0, 12, w), -2);
  for (let kind of ["house", "tower", "gate", "wall"])
    assert.ok(
      validate(construct(list, kind, 0, 0, 1)).some((a) => a.role === "Wall"),
    );
});
