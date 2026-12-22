import { item } from "./core.js";
import { altitude } from "./stream.js";
export function construct(list, kind, x, z, quarter = 0) {
  const a = (quarter * Math.PI) / 2,
    cs = Math.cos(a),
    sn = Math.sin(a),
    base = altitude(x, z, list[0].region);
  const parts = [];
  let seq = 1;
  function block(dx, y, dz, w, h, d, color, solid = false, tilt = 0) {
    let id;
    do {
      id = kind + " " + seq++;
    } while (list.some((o) => o.id === id));
    parts.push(
      item("Box", id, {
        x: x + dx * cs + dz * sn,
        z: z + dz * cs - dx * sn,
        y: base + y,
        ry: quarter * 90,
        rz: tilt,
        sx: w / 1.6,
        sy: h / 1.6,
        sz: d / 1.6,
        color,
        role: solid ? "Wall" : "Prop",
        surface: "stone",
        rough: 0.78,
        metal: 0.04,
      }),
    );
  }
  const stone = "#b9a58d",
    slate = "#495561",
    wood = "#865338";
  if (kind === "wall") {
    block(0, 1.2, 0, 4, 3, 0.6, stone, true);
    block(0, 2.8, 0, 4, 0.24, 0.83, slate);
  } else if (kind === "gate") {
    for (let s of [-1, 1]) block(s * 2, 1.8, 0, 0.75, 4.2, 1, stone, true);
    block(0, 4, 0, 5, 0.55, 1.2, wood);
  } else if (kind === "tower") {
    block(0, 3.3, 0, 4, 7.5, 4, stone, true);
    block(0, 7.15, 0, 4.7, 0.45, 4.7, slate);
    for (let s of [-1, 1])
      for (let j of [-1, 1]) block(1.8 * s, 7.7, 1.8 * j, 0.9, 0.9, 0.9, stone);
    for (let y of [2.5, 5.5]) block(0, y, 2, 0.44, 1.2, 0.12, "#253b40");
  } else if (kind === "house") {
    block(0, 1.3, 0, 5, 3.6, 4, stone, true);
    for (let s of [-1, 1]) {
      block(1.38 * s, 3.65, 0, 3.3, 0.26, 4.75, wood, false, -s * 26);
      block(1.5 * s, 1.65, 2.01, 0.83, 1, 0.12, "#265463");
    }
    block(0, 1.1, 2.05, 1.16, 2.2, 0.16, wood);
    block(1.6, 4, -1, 0.54, 2, 0.58, slate);
  } else throw Error("Unknown building");
  return [...list, ...parts];
}
