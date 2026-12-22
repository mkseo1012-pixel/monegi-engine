import test from "node:test";
import assert from "node:assert/strict";
import { item, model, validate } from "./core.js";
import { Vector3 } from "three";
test("sculpt operations persist on rebuild", () => {
  for (let kind of ["face", "vertex", "brush"]) {
    const a = item("Box", "a"),
      g = model(a).geometry,
      i = g.index.getX(0),
      center = new Vector3()
        .fromBufferAttribute(g.attributes.position, i)
        .toArray();
    a.edits = [{ kind, center, face: 0, radius: 1, delta: [0.3, 0, 0] }];
    assert.ok(
      Math.abs(
        model(a).geometry.attributes.position.getX(i) - center[0] - 0.3,
      ) < 1e-5,
    );
  }
});
import { sample, solveIK } from "./rig.js";
test("right hand IK reaches local target, animation blends angles", () => {
  const o = model(item("Human", "T", { bones: 15, human: true }));
  const a = solveIK(o.geometry, 6, 0.6, -0.6);
  o.skeleton.bones.forEach((b, i) => (b.rotation.z = (a[i] * Math.PI) / 180));
  const w = (i) => o.skeleton.bones[i].getWorldPosition(new Vector3());
  assert.ok(
    w(8)
      .sub(w(6))
      .distanceTo(new Vector3(0.6, -0.6, 0)) < 0.001,
  );
  assert.deepEqual(
    sample(
      [
        { t: 0, pose: [0] },
        { t: 2, pose: [90] },
      ],
      1,
      1,
    ),
    [45],
  );
});
import { simulation } from "./physics.js";
import { Scene } from "three";
test("gravity, collision fracture, cleanup", () => {
  const list = [
    item("Box", "actor", { role: "Player" }),
    item("Box", "crate", { role: "Breakable", x: 2 }),
    item("Box", "drop", { role: "Rigid", x: -4, y: 3 }),
  ];
  const objects = list.map(model),
    scene = new Scene(),
    sim = simulation(list, objects, scene);
  for (let i = 0; i < 90; i++) sim.step(1 / 60, 5, 0);
  assert.equal(objects[1].visible, false);
  assert.equal(scene.children.length, 8);
  assert.ok(Math.abs(objects[2].position.y + 1.2) < 0.1);
  sim.dispose();
  assert.equal(scene.children.length, 0);
});
import { patchFor, local, target } from "./agent.js";
test("agent can only edit selected fields, not rename, delete or inject invalid colors", () => {
  const a = item("Rocket", "r");
  assert.throws(() => patchFor(a, null, { id: "victim" }));
  assert.throws(() => patchFor(a, 2, { x: 3 }));
  assert.throws(() =>
    validate([{ ...a, ...patchFor(a, 2, { color: "bad" }) }]),
  );
  const patch = patchFor(a, 2, local(target(a, 2), "파란색 금속"));
  assert.equal(
    model({ ...a, ...patch }).material[2].color.getHexString(),
    "2675ff",
  );
  assert.equal(local(target(a), "20% 키워줘").sx, 1.2);
});
import { height } from "./landscape.js";
test("terrain preserves spawn area and varies by seed", () => {
  assert.equal(Math.abs(height(2, 3, 5)), 0);
  assert.notEqual(height(60, 45, 1), height(60, 45, 2));
});
import { makeClips } from "./rig.js";
test("animation clips target actual exported joints", () => {
  let a = item("Box", "stem", {
    bones: 3,
    keys: [
      { t: 0, pose: [] },
      { t: 1, pose: [0, 50] },
    ],
  });
  let scene = new Scene();
  scene.add(model(a));
  let clip = makeClips(scene, [a])[0];
  assert.equal(clip.tracks.length, 3);
  assert.equal(clip.duration, 1);
  assert.equal(
    clip.tracks[1].name,
    scene.children[0].skeleton.bones[1].uuid + ".quaternion",
  );
});
import { valley } from "./examples.js";
test("mountain sample survives save and reload", () => {
  const s = validate(JSON.parse(JSON.stringify(valley())));
  assert.equal(s.filter((a) => a.role === "Pickup").length, 5);
  assert.equal(s.filter((a) => a.role === "Player").length, 1);
});
test("human skin weights normalize across joints", () => {
  const m = model(item("Human", "리그", { human: true, bones: 15 }));
  const { skinIndex, skinWeight } = m.geometry.attributes;
  assert.ok(skinIndex.array.every((i) => i < 15));
  for (let i = 0; i < skinWeight.count; i++)
    assert.ok(Math.abs(1 - skinWeight.getX(i) - skinWeight.getY(i)) < 1e-6);
});
