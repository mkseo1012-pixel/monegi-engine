import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Stream, plan, scatter, ground } from "./stream.js";
import { materialMaps, validMaps, hdrTexture } from "./surface.js";
import { expedition } from "./examples.js";
import { item, model, validate } from "./core.js";
import { importGLB } from "./assets.js";
test("bounded terrain, deterministic population and LOD rings", () => {
  const chunks = plan(-1, -1, 4);
  assert.equal(chunks.size, 81);
  assert.equal(chunks.get("-1,-1").lod, 0);
  assert.equal(chunks.get("-5,-5").lod, 2);
  assert.deepEqual(scatter(-4, 5, 23, 80), scatter(-4, 5, 23, 80));
  const a = ground(0, 0, 0, 42),
    b = ground(1, 0, 1, 42);
  for (let i = 0; i <= 16; i++)
    assert.equal(
      a.attributes.position.getY(i * 66 + 32),
      b.attributes.position.getY(i * 17),
    );
});
test("100,000 distributed records stream on demand and collected items stay removed", () => {
  const list = expedition(),
    settings = list[0].region;
  settings.props = Array.from({ length: 99999 }, (_, i) => [
    i - 50000,
    17,
    "pine",
    1,
    0,
  ]);
  settings.props.push([1, -3, "gem", 1, 0]);
  validate(list);
  const scene = new T.Scene(),
    s = new Stream(scene, settings);
  s.update(0, 0);
  assert.equal(s.chunks.size, 25);
  assert.ok(s.count < 1500);
  assert.equal(s.collect(1, -3), 1);
  for (const x of [65, 1000, 40000, -35000, 0]) {
    s.update(x, 0);
    assert.equal(scene.children.length, 25);
  }
  assert.equal(s.collect(1, -3), 0);
  s.dispose();
  assert.equal(scene.children.length, 0);
});
test("512 actors, reject invalid stream and coordinates", () => {
  const list = Array.from({ length: 512 }, (_, i) =>
    item("Box", "id" + i, { x: i * 100 }),
  );
  validate(list);
  assert.throws(() => validate([...list, item("Box", "too many")]));
  assert.throws(() =>
    validate([item("Box", "a", { region: { radius: 400 } })]),
  );
});
test("PBR maps, image source policy and floating-point HDR decode", () => {
  const maps = materialMaps("alloy");
  assert.equal(maps.normalMap.image.width, 256);
  assert.equal(maps.map.colorSpace, T.SRGBColorSpace);
  assert.equal(validMaps({ map: "https://invalid.test/x.png" }), false);
  const bytes = Buffer.concat([
    Buffer.from("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1 +X 2\n"),
    Buffer.from([255, 220, 190, 128, 220, 205, 192, 129]),
  ]);
  const tex = hdrTexture(
    "data:application/octet-stream;base64," + bytes.toString("base64"),
  );
  assert.equal(tex.image.width, 2);
  assert.equal(tex.type, T.HalfFloatType);
});
test("GLB triangle imports, serializes and reconstructs", async () => {
  const bin = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
  const json = JSON.stringify({
    asset: { version: "2.0" },
    buffers: [{ byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
    scene: 0,
  });
  const j = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4)),
    b = Buffer.alloc(28 + j.length + bin.length);
  b.write("glTF");
  b.writeUInt32LE(2, 4);
  b.writeUInt32LE(b.length, 8);
  b.writeUInt32LE(j.length, 12);
  b.write("JSON", 16);
  j.copy(b, 20);
  b.writeUInt32LE(bin.length, 20 + j.length);
  b.write("BIN", 24 + j.length);
  bin.copy(b, 28 + j.length);
  const parts = validate(
    JSON.parse(JSON.stringify(await importGLB(b.buffer, []))),
  );
  assert.equal(model(parts[0]).geometry.attributes.position.count, 3);
});
