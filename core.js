import { validateLamp } from "./illumination.js";
import { validateLogic } from "./logic.js";
import { validateSky } from "./atmosphere.js";
import { decode } from "./raw.js";
import { validMaps } from "./surface.js";
import { terrain } from "./landscape.js";
import { mannequin, humanRig } from "./rig.js";
import { sculpt, validateEdits } from "./mesh.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const types = [
  "Rocket",
  "Box",
  "Sphere",
  "Ring",
  "Crystal",
  "Sketch",
  "Vase",
  "Human",
  "Terrain",
];
export const roles = [
  "Prop",
  "Player",
  "Pickup",
  "Wall",
  "Hazard",
  "Rigid",
  "Breakable",
];
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
export function item(type, id, patch = {}) {
  return {
    type,
    id,
    color: "#ff633f",
    x: 0,
    y: 0,
    z: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    sx: 1,
    sy: 1,
    sz: 1,
    metal: 0.36,
    rough: 0.32,
    depth: 0.45,
    bones: 0,
    pose: [],
    role: "Prop",
    ...patch,
  };
}
export function validate(list) {
  check(Array.isArray(list) && list.length <= 512, "Maximum 512 actors");
  check(list.filter((a) => a?.lamp).length <= 12, "광원 최대 12개");
  const ids = new Set();
  for (const a of list) {
    check(
      types.includes(a.type) && roles.includes(a.role),
      "Invalid type / role",
    );
    check(
      typeof a.id === "string" &&
        /^[\w가-힣 -]{1,48}$/.test(a.id) &&
        !ids.has(a.id),
      "Invalid or duplicate ID",
    );
    ids.add(a.id);
    validateEdits(a.edits);
    if (a.lamp !== undefined) validateLamp(a.lamp);
    if (a.probe !== undefined)
      check(
        Array.isArray(a.probe) &&
          a.probe.length === 27 &&
          a.probe.every(Number.isFinite),
        "Invalid SH probe",
      );
    if (a.rules !== undefined) validateLogic(a.rules);
    if (a.behavior !== undefined)
      check(
        ["idle", "follow", "patrol", "flee"].includes(a.behavior),
        "Unknown AI",
      );
    if (a.speed !== undefined)
      check(
        Number.isFinite(a.speed) && a.speed >= 0.1 && a.speed <= 15,
        "NPC speed 0.1–15",
      );
    if (a.sky !== undefined) validateSky(a.sky);
    if (a.raw !== undefined) {
      if (a.type !== "Box") throw Error("GLB type");
      decode(a.raw).dispose();
    }
    if (a.surface !== undefined)
      check(
        ["", "alloy", "stone", "soil"].includes(a.surface),
        "Invalid surface",
      );
    if (a.maps !== undefined) check(validMaps(a.maps), "Invalid PBR maps");
    if (a.skyHDR !== undefined)
      check(
        typeof a.skyHDR === "string" &&
          a.skyHDR.length < 34e6 &&
          /^data:[^,]{0,100};base64,/.test(a.skyHDR),
        "Invalid HDR",
      );
    if (a.exposure !== undefined)
      check(
        Number.isFinite(a.exposure) && a.exposure >= 0.1 && a.exposure <= 4,
        "Invalid exposure",
      );
    if (a.region !== undefined) {
      const w = a.region;
      check(
        w &&
          Number.isInteger(w.seed) &&
          [1, 2, 3, 4].includes(w.radius) &&
          Number.isInteger(w.density) &&
          w.density >= 0 &&
          w.density <= 160 &&
          Array.isArray(w.props) &&
          w.props.length <= 100000,
        "Invalid world settings",
      );
      if (w.stamps !== undefined)
        check(
          Array.isArray(w.stamps) &&
            w.stamps.length <= 256 &&
            w.stamps.every(
              (t) =>
                Array.isArray(t) &&
                t.length === 5 &&
                t.slice(0, 4).every(Number.isFinite) &&
                t[2] >= 2 &&
                t[2] <= 80 &&
                Math.abs(t[3]) <= 200 &&
                ["level", "delta"].includes(t[4]),
            ),
          "지형 편집은 최대 256회입니다.",
        );
      const gems = new Set();
      for (const row of w.props) {
        check(
          Array.isArray(row) &&
            row.length === 5 &&
            ["pine", "rock", "gem"].includes(row[2]) &&
            [row[0], row[1], row[3], row[4]].every(
              (v) => Number.isFinite(v) && Math.abs(v) <= 100000,
            ) &&
            row[3] > 0 &&
            row[3] <= 20,
          "Invalid placement",
        );
        if (row[2] === "gem") {
          const id = row[0] + ":" + row[1];
          check(!gems.has(id), "Duplicate pickup");
          gems.add(id);
        }
      }
    }
    if (a.seed !== undefined)
      check(Number.isInteger(a.seed) && Math.abs(a.seed) < 1e7, "Invalid seed");
    if (a.light !== undefined)
      check(
        ["studio", "dusk", "day", "night"].includes(a.light),
        "Invalid light",
      );
    if (a.finish !== undefined)
      check(
        a.type === "Rocket" &&
          a.finish &&
          typeof a.finish === "object" &&
          Object.entries(a.finish).every(
            ([i, f]) =>
              /^[0-4]$/.test(i) &&
              f &&
              typeof f === "object" &&
              Object.entries(f).every(([k, v]) =>
                k === "color"
                  ? typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)
                  : ["metal", "rough"].includes(k) &&
                    Number.isFinite(v) &&
                    v >= 0 &&
                    v <= 1,
              ),
          ),
        "Invalid material",
      );
    if (a.keys !== undefined)
      check(
        Array.isArray(a.keys) &&
          a.keys.length <= 101 &&
          a.keys.every(
            (k, i) =>
              Number.isFinite(k.t) &&
              k.t >= 0 &&
              k.t <= 10 &&
              (!i || k.t > a.keys[i - 1].t) &&
              Array.isArray(k.pose) &&
              k.pose.length <= 15 &&
              k.pose.every((v) => Number.isFinite(v) && Math.abs(v) <= 180),
          ),
        "Invalid animation",
      );
    check(
      typeof a.color === "string" && /^#[a-f0-9]{6}$/i.test(a.color),
      "Invalid color",
    );
    for (let k of [
      "x",
      "y",
      "z",
      "rx",
      "ry",
      "rz",
      "sx",
      "sy",
      "sz",
      "metal",
      "rough",
      "depth",
      "bones",
    ]) {
      const v = a[k],
        scale = k.startsWith("s");
      check(
        Number.isFinite(v) &&
          v >=
            (scale || k === "depth"
              ? 0.02
              : ["metal", "rough", "bones"].includes(k)
                ? 0
                : ["x", "z"].includes(k)
                  ? -100000
                  : -1000) &&
          v <=
            (scale || k === "depth"
              ? 20
              : ["metal", "rough"].includes(k)
                ? 1
                : ["x", "z"].includes(k)
                  ? 100000
                  : 1000),
        "Invalid " + k,
      );
    }
    check(
      Number.isInteger(a.bones) &&
        (a.human ? a.bones === 15 : a.bones <= 10) &&
        Array.isArray(a.pose) &&
        a.pose.length <= 15 &&
        a.pose.every((v) => Number.isFinite(v) && Math.abs(v) <= 180),
      "Invalid rig",
    );
    if (["Sketch", "Vase"].includes(a.type)) {
      check(
        Array.isArray(a.points) &&
          a.points.length >= 3 &&
          a.points.length <= 256 &&
          a.points.every(
            (p) =>
              Array.isArray(p) &&
              p.length === 2 &&
              p.every((v) => Number.isFinite(v) && Math.abs(v) <= 10),
          ),
        "Invalid points",
      );
      check(
        Math.abs(T.ShapeUtils.area(a.points.map((p) => new T.Vector2(...p)))) >
          0.001 || a.type === "Vase",
        "Draw a wider outline",
      );
    }
  }
  check(
    list.filter((a) => a.role === "Player").length <= 1,
    "Only one Player allowed",
  );
  check(list.filter((a) => a.type === "Terrain").length <= 2, "최대 지형 2개");
  return list;
}
export function apply(scene, commands) {
  let next = structuredClone(scene);
  for (let c of Array.isArray(commands) ? commands : [commands]) {
    let i = next.findIndex((a) => a.id === c.id);
    if (c.op === "add") next.push(item(c.type, c.id, c.values));
    else if (c.op === "clear") next = [];
    else if (i < 0) throw Error("Unknown ID");
    else if (c.op === "set") next[i] = { ...next[i], ...c.values };
    else if (c.op === "remove") next.splice(i, 1);
    else throw Error("Unknown operation");
  }
  return validate(next);
}
export const demo = [
  item("Rocket", "Nova 01", { role: "Player", bones: 5 }),
  ...[
    [4, 2],
    [-4, -2],
    [0, -5],
    [4, -4],
    [-4, 4],
  ].map(([x, z], i) =>
    item("Crystal", "Shard 0" + (i + 1), {
      x,
      z,
      y: -1,
      role: "Pickup",
      color: "#52f3dc",
      metal: 0.18,
    }),
  ),
];
function rocket() {
  const parts = [],
    slots = [];
  function part(g, m, x = 0, y = 0, z = 0, angle = 0) {
    g.translate(x, y, z).rotateY(angle);
    parts.push(g.index ? g.toNonIndexed() : g);
    slots.push(m);
  }
  function shell(points, m) {
    part(
      new T.LatheGeometry(
        points.map((p) => new T.Vector2(...p)),
        64,
      ),
      m,
    );
  }
  shell(
    [
      [0, -1.27],
      [0.49, -1.27],
      [0.67, -0.82],
      [0.81, -0.21],
      [0.825, 0.2],
      [0.79, 0.54],
      [0.69, 0.95],
      [0.59, 1.2],
      [0, 1.2],
    ],
    1,
  );
  shell(
    [
      [0.598, 1.18],
      [0.55, 1.31],
      [0.4, 1.56],
      [0.23, 1.78],
      [0.075, 1.93],
      [0, 1.96],
    ],
    0,
  );
  shell(
    [
      [0, -1.64],
      [0.51, -1.64],
      [0.4, -1.32],
      [0.53, -1.24],
      [0.55, -1.12],
      [0, -1.12],
    ],
    2,
  );
  for (let [y, r, m] of [
    [1.18, 0.59, 3],
    [-0.84, 0.67, 0],
    [-0.94, 0.635, 0],
    [-1.6, 0.5, 3],
    [-1.2, 0.53, 3],
  ])
    part(new T.TorusGeometry(r, 0.035, 10, 64).rotateX(Math.PI / 2), m, 0, y);
  for (let i = 0; i < 4; i++) {
    let shape = new T.Shape();
    shape.moveTo(0.55, -0.32);
    shape.bezierCurveTo(1.25, -0.58, 1.33, -1.36, 1.24, -1.86);
    shape.lineTo(0.95, -1.48);
    shape.lineTo(0.47, -1.19);
    shape.closePath();
    part(
      new T.ExtrudeGeometry(shape, {
        depth: 0.13,
        bevelThickness: 0.055,
        bevelSize: 0.055,
        bevelSegments: 4,
      }),
      0,
      0,
      0,
      -0.065,
      (i * Math.PI) / 2,
    );
  }
  part(new T.SphereGeometry(0.37, 48, 32).scale(1, 1, 0.49), 2, 0, 0.3, 0.8);
  part(new T.TorusGeometry(0.386, 0.077, 16, 64), 3, 0, 0.3, 0.8);
  part(new T.TorusGeometry(0.32, 0.013, 10, 64), 4, 0, 0.3, 0.87);
  for (let i = 0; i < 10; i++)
    part(
      new T.SphereGeometry(0.025, 10, 8),
      2,
      0.389 * Math.cos(i * 0.6283),
      0.3 + 0.389 * Math.sin(i * 0.6283),
      0.875,
    );
  let g = mergeGeometries(parts, true);
  g.groups.forEach((group, i) => (group.materialIndex = slots[i]));
  return g;
}
export function model(a) {
  let g;
  switch (a.type) {
    case "Terrain":
      g = terrain(a.seed);
      break;
    case "Human":
      g = mannequin();
      break;
    case "Rocket":
      g = rocket();
      break;
    case "Box":
      g = a.raw ? decode(a.raw) : new T.BoxGeometry(1.6, 1.6, 1.6, 8, 16, 8);
      break;
    case "Sphere":
      g = new T.SphereGeometry(1, 64, 48);
      break;
    case "Ring":
      g = new T.TorusGeometry(1, 0.21, 24, 80);
      break;
    case "Crystal":
      g = new T.OctahedronGeometry(0.32).scale(1, 1.65, 1);
      break;
    case "Sketch":
      g = new T.ExtrudeGeometry(
        new T.Shape(a.points.map((p) => new T.Vector2(...p))),
        {
          depth: a.depth,
          bevelSegments: 3,
          bevelSize: 0.025,
          bevelThickness: 0.025,
          steps: 5,
        },
      );
      break;
    case "Vase":
      g = new T.LatheGeometry(
        a.points.map(([x, y]) => new T.Vector2(Math.abs(x), y)),
        80,
      );
      break;
  }
  if (a.type !== "Terrain") g.center();
  sculpt(g, a.edits);
  g.computeBoundingBox();
  const mat = (color, metalness, roughness) =>
    new T.MeshPhysicalMaterial({
      color,
      metalness,
      roughness,
      clearcoat: 0.38,
      side: T.DoubleSide,
    });
  let m = mat(a.color, a.metal, a.rough);
  if (a.type === "Terrain") m.vertexColors = true;
  if (a.type === "Rocket")
    m = [
      m,
      mat("#f0f1e9", 0.2, 0.32),
      mat("#102239", 0.75, 0.16),
      mat("#ffc079", 0.85, 0.23),
      mat("#68ffff", 0.1, 0.2),
    ];
  if (a.role === "Pickup" && !Array.isArray(m)) {
    m.emissive.set(a.color);
    m.emissiveIntensity = 0.36;
  }
  if (a.finish)
    for (let [i, f] of Object.entries(a.finish)) {
      if (f.color) m[i].color.set(f.color);
      if (f.metal !== undefined) m[i].metalness = f.metal;
      if (f.rough !== undefined) m[i].roughness = f.rough;
    }
  let obj;
  if (a.human) obj = humanRig(g, m, a);
  else if (a.bones) {
    const n = a.bones,
      p = g.attributes.position,
      idx = [],
      w = [],
      low = g.boundingBox.min.y,
      h = Math.max(0.001, g.boundingBox.max.y - low);
    for (let i = 0; i < p.count; i++) {
      const t = T.MathUtils.clamp(((p.getY(i) - low) / h) * n, 0, n - 1),
        j = Math.floor(t);
      idx.push(j, Math.min(j + 1, n - 1), 0, 0);
      w.push(1 - (t - j), t - j, 0, 0);
    }
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(idx, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(w, 4));
    obj = new T.SkinnedMesh(g, m);
    const bs = [];
    for (let i = 0; i < n; i++) {
      let b = new T.Bone();
      b.name = a.id + "_joint_" + i;
      b.position.y = i ? h / n : low;
      (bs[i - 1] || obj).add(b);
      bs.push(b);
    }
    obj.bind(new T.Skeleton(bs));
    bs.forEach((b, i) => (b.rotation.z = ((a.pose[i] || 0) * Math.PI) / 180));
  } else obj = new T.Mesh(g, m);
  obj.name = a.id;
  obj.position.set(a.x, a.y, a.z);
  obj.scale.set(a.sx, a.sy, a.sz);
  obj.rotation.set(...[a.rx, a.ry, a.rz].map((v) => (v * Math.PI) / 180));
  obj.castShadow = obj.receiveShadow = true;
  obj.frustumCulled = false;
  return obj;
}
