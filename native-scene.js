import { writeFileSync, readFileSync } from "node:fs";
import { Vector3 } from "three";
import { demo, validate, model } from "./core.js";
import { encodeScene } from "./scene-format.js";
const list =
  process.argv[2] && process.argv[2] !== "--demo"
    ? validate(JSON.parse(readFileSync(process.argv[2], "utf8")))
    : demo;
if (!list.length) throw Error("No scene objects");
const target = list.find((o) => o.role === "Player") || list[0];
const center = new Vector3(target.x, target.y, target.z);
const binary = encodeScene(
  list.map(model),
  list,
  center.clone().add(new Vector3(3, 6, 11)),
  center,
);
writeFileSync(process.argv[3] || "scene.mng", new Uint8Array(binary));
