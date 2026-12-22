import { writeFileSync, readFileSync } from "node:fs";
import { Vector3 } from "three";
import { demo, validate, model } from "./core.js";
import { encodeScene } from "./scene-format.js";
const list = process.argv[2]
  ? validate(JSON.parse(readFileSync(process.argv[2], "utf8")))
  : demo;
const target = list.find((o) => o.role === "Player") || list[0];
const center = new Vector3(target.x, target.y, target.z);
const binary = encodeScene(
  list.map(model),
  list,
  center.clone().add(new Vector3(3, 6, 11)),
  center,
);
writeFileSync(process.argv[3] || "scene.mng", new Uint8Array(binary));
