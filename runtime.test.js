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
import { route } from "./navigation.js";
test("A* finds a detour without entering a wall", () => {
  const path = route({ x: 0, z: 0 }, { x: 6, z: 0 }, [
    { x: 3, z: 0, w: 1.2, h: 2.3 },
  ]);
  assert.deepEqual(path.at(-1), [6, 0]);
  assert.ok(path.some(([, z]) => Math.abs(z) > 2));
  assert.ok(
    path.every(([x, z]) => Math.abs(x - 3) >= 1.2 || Math.abs(z) >= 2.3),
  );
});
import { logic } from "./logic.js";
test("graph nodes trigger once, then reset with a new runtime", () => {
  let a = expedition();
  a[0].rules = [{ event: "score", n: 2, action: "win", value: "" }];
  let step = logic(validate(a), [{}]),
    n = 0;
  for (const v of [0, 1, 2, 2, 3]) step(0.1, v, {}, () => n++);
  assert.equal(n, 1);
});
import { bake } from "./illumination.js";
import * as T from "three";
test("baked lighting changes with nearby colored geometry", () => {
  const sun = new T.DirectionalLight(0xffffff, 3);
  const panel = new T.Mesh(
    new T.BoxGeometry(10, 1, 10),
    new T.MeshStandardMaterial({ color: 0xff2222 }),
  );
  panel.position.y = -1;
  panel.updateMatrixWorld();
  const l = bake(new T.Vector3(), [panel], sun);
  assert.equal(l.length, 27);
  assert.ok(l.every(Number.isFinite));
  assert.ok(l[0] > l[2]);
});
import { encodeScene } from "./scene-format.js";
import { demo, model } from "./core.js";
test("MNG2 preserves world geometry, material and role records", () => {
  const b = encodeScene(
    demo.map(model),
    demo,
    new T.Vector3(3, 4, 9),
    new T.Vector3(),
  );
  assert.equal(new Uint32Array(b)[0], 0x32474e4d);
  const dv = new DataView(b);
  let i = 32;
  for (const a of demo) {
    assert.equal(dv.getUint32(i, true), a.role === "Player" ? 1 : 2);
    i += 24 + 88 * dv.getUint32(i + 4, true);
  }
  assert.equal(i, b.byteLength);
});
