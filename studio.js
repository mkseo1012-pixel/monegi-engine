import { encodeScene } from "./scene-format.js";
import { harbor } from "./harbor.js";
import { bake, lights } from "./illumination.js";
import { logic, editor } from "./logic.js";
import { connect } from "./online.js";
import { crowd } from "./navigation.js";
import { construct } from "./construction.js";
import { Atmosphere, defaults } from "./atmosphere.js";
import { importGLB } from "./assets.js";
import { expedition } from "./examples.js";
import {
  attachMaps,
  chooseFile,
  pruneMaps,
  hdrTexture,
  prepareImages,
} from "./surface.js";
import { Stream, altitude } from "./stream.js";
import { valley } from "./examples.js";
import { makeClips } from "./rig.js";
import { parts, target, patchFor, callAgent, local } from "./agent.js";
import { simulation } from "./physics.js";
import { labels, pose, solveIK, sample } from "./rig.js";
import { stamp, makeStamp } from "./mesh.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { apply, model, demo, validate, types, roles } from "./core.js";
const $ = (id) => document.getElementById(id),
  view = $("view"),
  standalone = JSON.parse($("data").textContent),
  template = document.documentElement.outerHTML;
const gpu = globalThis.monegiGraphics;
const r =
  gpu?.renderer ||
  new T.WebGLRenderer({ canvas: view, antialias: true, alpha: true });
r.setPixelRatio(Math.min(devicePixelRatio, 2));
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFSoftShadowMap;
r.toneMapping = T.ACESFilmicToneMapping;
r.toneMappingExposure = 1.22;
const world = new T.Scene(),
  cam = new T.PerspectiveCamera(37, 1, 0.04, 400),
  orbit = new OrbitControls(cam, view),
  tool = new TransformControls(cam, view),
  root = new T.Group();
world.add(root, tool.getHelper());
if (gpu) {
  document.querySelector("footer strong").textContent = r.backend
    .isWebGPUBackend
    ? "● WEBGPU"
    : "● WEBGL 2 FALLBACK";
  r.shadowMap.type = T.PCFShadowMap;
}
const pm = new (gpu?.PMREMGenerator || T.PMREMGenerator)(r);
world.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
world.environmentIntensity = 0.63;
pm.dispose();
function light(c, p, x, y, z) {
  let l = new T.DirectionalLight(c, p);
  l.position.set(x, y, z);
  world.add(l);
  return l;
}
const key = light(0xffeedb, 3, 5, 9, 6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {
  left: -12,
  right: 12,
  top: 12,
  bottom: -12,
});
key.shadow.normalBias = 0.018;
const fill = light(0x9adaff, 4, -4, 3, -4);
const looks = {
  studio: [0xffeedb, 3, 0x9adaff, 4, 1.22, 0.63, null],
  day: [0xfff3cc, 3.4, 0x9ac8ff, 1.2, 1.15, 0.7, 0xb8dafa],
  dusk: [0xff8746, 4.1, 0xb180ff, 2.6, 1, 0.32, 0xa77489],
  night: [0x71aaff, 1.4, 0x645aff, 2.9, 0.91, 0.16, 0x101831],
};
function lighting() {
  const name = list[0]?.light || "studio";
  $("lighting").value = name;
  const [c, k, f, l, e, a, sky] = looks[name];
  key.color.set(c);
  key.intensity = k;
  fill.color.set(f);
  fill.intensity = l;
  world.background = sky ? new T.Color(sky) : null;
  world.fog = sky ? new T.FogExp2(sky, 0.012) : null;
  world.environmentIntensity = a;
  r.toneMappingExposure = e;
  grid.visible = !list.some((o) => o.type === "Terrain");
}
$("lighting").onchange = () => {
  if (list.length)
    commit(list.map((o) => ({ ...o, light: $("lighting").value })));
};
$("land").onclick = () => {
  if (list.some((a) => a.type === "Terrain")) {
    selected = list.findIndex((a) => a.type === "Terrain");
    refresh();
    focus();
    return;
  }
  const old = selected;
  add("Terrain", { color: "#ffffff", y: -2, rough: 1, metal: 0, seed: 42 });
  selected = old;
  refresh();
  focus();
  if (list[0]?.light === undefined) {
    $("lighting").value = "day";
    $("lighting").onchange();
  }
};
const floor = new T.Mesh(
    new T.PlaneGeometry(100, 100),
    new T.ShadowMaterial({ opacity: 0.45 }),
  ),
  grid = new T.GridHelper(64, 64, 0x94aac3, 0x899db8);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.02;
floor.receiveShadow = true;
grid.position.y = -2;
grid.material.transparent = true;
grid.material.opacity = 0.19;
world.add(floor, grid);
const air = new Atmosphere(world, key, fill);
$("skyOpen").onclick = () => {
  const s = list[0]?.sky || defaults;
  for (const k of Object.keys(defaults))
    $(k)[k === "water" ? "checked" : "value"] = s[k];
  $("skyPanel").showModal();
};
$("setSky").onclick = () => {
  const sky = {};
  for (const k of Object.keys(defaults))
    sky[k] =
      k === "water" ? $(k).checked : k === "weather" ? $(k).value : +$(k).value;
  settings({ sky });
  $("skyPanel").close();
};
$("noSky").onclick = () => {
  settings({ sky: undefined });
  $("skyPanel").close();
};
const lamps = lights(world);
$("lightOpen").onclick = () => {
  if (!current()) return alert("객체를 선택하세요.");
  const lamp = current().lamp || {
    type: "point",
    color: "#ffc992",
    power: 28,
    range: 12,
  };
  for (let k of Object.keys(lamp))
    if ($("lamp" + k)) $("lamp" + k).value = lamp[k];
  $("lightPanel").showModal();
};
$("lampSet").onclick = () => {
  try {
    edit({
      lamp: {
        type: $("lamptype").value,
        color: $("lampcolor").value,
        power: +$("lamppower").value,
        range: +$("lamprange").value,
      },
    });
    $("lightPanel").close();
  } catch (e) {
    alert(e.message);
  }
};
$("lampOff").onclick = () => {
  edit({ lamp: undefined });
  $("lightPanel").close();
};
$("probe").onclick = () => {
  world.updateMatrixWorld(true);
  const surfaces = root.children.filter((o) => o !== object());
  if (stream)
    for (const tile of stream.chunks.values())
      surfaces.push(tile.group.children[0]);
  settings({ probe: bake(object().position, surfaces, key) });
  $("lightPanel").close();
};
$("clearProbe").onclick = () => {
  settings({ probe: undefined });
  $("lightPanel").close();
};
const studioEnvironment = world.environment;
let hdr = null,
  previousHDR,
  stream = null,
  previousRegion = "";
function extras() {
  pruneMaps(list);
  const a = list[0],
    s = a?.region,
    signature = JSON.stringify(s);
  if (previousRegion !== signature) {
    stream?.dispose();
    stream = s ? new Stream(world, s) : null;
    previousRegion = signature;
  }
  if (previousHDR !== a?.skyHDR) {
    hdr?.dispose();
    hdr = null;
    previousHDR = a?.skyHDR;
    if (previousHDR)
      try {
        hdr = hdrTexture(previousHDR);
      } catch (e) {
        $("status").textContent = e.message;
      }
  }
  world.environment = hdr || studioEnvironment;
  if (hdr) world.background = hdr;
  $("exposure").value = r.toneMappingExposure =
    a?.exposure ?? r.toneMappingExposure;
  $("nohdr").disabled = !hdr;
  $("regions").hidden = $("tiles").hidden = !stream;
  $("toggleWorld").textContent = stream ? "스트리밍 끄기" : "스트리밍 켜기";
  $("land").hidden = !!stream;
  floor.visible = !stream;
  if (s) {
    $("distance").value = s.radius;
    $("density").value = s.density;
    $("seed").value = s.seed;
    grid.visible = false;
    world.fog = new T.FogExp2(
      hdr ? 0xb9cbd4 : world.background || 0xb8dafa,
      1.75 / (s.radius * 64),
    );
    key.shadow.camera.left = key.shadow.camera.bottom = -24;
    key.shadow.camera.right = key.shadow.camera.top = 24;
    key.shadow.camera.far = 110;
    key.target.position.set(0, 0, 0);
    key.position.set(22, 33, 12);
  } else {
    key.shadow.camera.left = key.shadow.camera.bottom = -12;
    key.shadow.camera.right = key.shadow.camera.top = 12;
    key.position.set(5, 9, 6);
    key.target.position.set(0, 0, 0);
    $("placement").value = "";
  }
  key.shadow.camera.updateProjectionMatrix();
  air.configure(a?.sky, hdr, s ? s.radius * 64 : 140);
}
world.add(key.target);
function settings(changes) {
  if (!list.length) return alert("모델을 먼저 추가하세요.");
  if (proposal || playing) return;
  try {
    commit([{ ...list[0], ...changes }, ...list.slice(1)]);
  } catch (e) {
    alert(e.message);
  }
}
function region(changes) {
  settings({ region: { ...list[0].region, ...changes } });
}
$("harbor").onclick = () => {
  commit(harbor(), 0);
  focus();
  cam.position.set(5, 4, 11);
  orbit.update();
};
$("expedition").onclick = () => {
  commit(expedition(), 0);
  focus();
  cam.position.set(5, 4, 11);
  orbit.update();
};
$("hdr").onclick = () =>
  chooseFile(".hdr", 24e6, (data) => {
    hdrTexture(data).dispose();
    settings({ skyHDR: data });
  });
$("nohdr").onclick = () => settings({ skyHDR: undefined });
$("exposure").oninput = (e) => (r.toneMappingExposure = +e.target.value);
$("exposure").onchange = (e) => settings({ exposure: +e.target.value });
$("toggleWorld").onclick = () => {
  if (!stream && list.some((a) => a.type === "Terrain"))
    return alert("기존 산악 지형을 삭제하거나 오픈 월드 샘플을 여세요.");
  if (
    stream &&
    list[0].region.props.length &&
    !confirm(
      "직접 배치한 항목을 포함해 월드를 끄시겠습니까? 실행 취소로 복원할 수 있습니다.",
    )
  )
    return;
  settings({
    region: stream
      ? undefined
      : { radius: 2, density: 44, seed: 61, props: [] },
    light: "day",
  });
};
$("distance").onchange = (e) => region({ radius: +e.target.value });
$("density").onchange = (e) => region({ density: +e.target.value });
$("seed").onchange = (e) => region({ seed: +e.target.value });
$("jump").onclick = () => {
  const x = T.MathUtils.clamp(+$("gotoX").value, -100000, 100000),
    z = T.MathUtils.clamp(+$("gotoZ").value, -100000, 100000);
  orbit.target.set(x, altitude(x, z, list[0].region), z);
  cam.position.copy(orbit.target).add(new T.Vector3(15, 20, 25));
  orbit.update();
};
$("terrainOpen").onclick = () => {
  if (!list.length || !stream)
    return alert("먼저 오픈 월드 샘플을 열거나 스트리밍을 켜세요.");
  $("toolChoice").value = $("placement").value;
  $("terrainPanel").showModal();
};
$("chooseTerrain").onclick = () => {
  $("placement").value = $("toolChoice").value;
  $("brush").value = "";
  mode = "orbit";
  orbit.enabled = true;
  controls();
  $("terrainPanel").close();
};
$("placement").onchange = () => {
  if ($("placement").value) {
    $("brush").value = "";
    mode = "orbit";
    orbit.enabled = true;
    controls();
  }
};
function place(ray) {
  const hit = ray.intersectObjects(
    [...stream.chunks.values()].map((c) => c.group.children[0]),
    false,
  )[0];
  if (!hit) return;
  const { x, z } = hit.point,
    s = list[0].region,
    kind = $("placement").value;
  if (["raise", "lower", "level"].includes(kind)) {
    const radius = +$("brushSize").value;
    const amount =
      kind === "level"
        ? altitude(x, z, s)
        : (kind === "raise" ? 1 : -1) * +$("heightStep").value;
    return region({
      stamps: [
        ...(s.stamps || []),
        [x, z, radius, amount, kind === "level" ? "level" : "delta"],
      ],
    });
  }
  if (["house", "wall", "gate", "tower"].includes(kind)) {
    try {
      const next = construct(
        list,
        kind,
        Math.round(x / 2) * 2,
        Math.round(z / 2) * 2,
        +$("turn").value,
      );
      commit(next, list.length);
    } catch (e) {
      alert(e.message);
    }
    return;
  }
  if (kind === "remove") {
    let index = -1,
      best = 4;
    s.props.forEach(([a, b], i) => {
      const d = Math.hypot(a - x, b - z);
      if (d < best) {
        best = d;
        index = i;
      }
    });
    if (index >= 0) region({ props: s.props.filter((_, i) => i !== index) });
  } else region({ props: [...s.props, [x, z, kind, 1, 0]] });
}
function streamFrame() {
  if (!stream) return;
  const p = playing ? player.position : orbit.target;
  stream.update(p.x, p.z);
  key.target.position.copy(p);
  key.position.copy(p).add(sunOffset);
  const label =
    stream.chunks.size +
    " tiles · " +
    stream.count +
    " instances · " +
    Math.round(p.x) +
    " / " +
    Math.round(p.z);
  if ($("tiles").textContent !== label) $("tiles").textContent = label;
}
const sunOffset = new T.Vector3(22, 33, 12);

let list = validate(standalone || demo),
  selected = 0,
  mode = "orbit",
  wire = false,
  helper,
  playing = false,
  history = [],
  future = [],
  preview = false;
const current = () => list[selected],
  object = () => root.children[selected];
function size() {
  cam.aspect = view.clientWidth / view.clientHeight;
  cam.updateProjectionMatrix();
  r.setSize(view.clientWidth, view.clientHeight, false);
}
new ResizeObserver(size).observe(view);
size();
function focus() {
  let o = object(),
    d = o
      ? o.geometry.boundingBox
          .getSize(new T.Vector3())
          .multiply(o.scale)
          .length()
      : 6;
  orbit.target.copy(o?.position || new T.Vector3());
  if (o && current().type === "Terrain") d = 64;
  cam.position
    .copy(orbit.target)
    .add(
      new T.Vector3(0.36, 0.21, 1).multiplyScalar(
        (d * 1.68) / Math.min(1, cam.aspect * 1.25),
      ),
    );
  orbit.update();
}
function controls() {
  tool.detach();
  if (helper) {
    world.remove(helper);
    helper.dispose();
    helper = null;
  }
  if (!playing && object()) {
    if (mode === "rig" && object().skeleton) {
      helper = new T.SkeletonHelper(object());
      helper.material.depthTest = false;
      helper.renderOrder = 9;
      world.add(helper);
    }
    if (["translate", "rotate", "scale"].includes(mode)) {
      tool.setMode(mode);
      tool.attach(object());
    }
  }
  for (let b of document.querySelectorAll("nav button"))
    b.classList.toggle("active", b.id === mode || (b.id === "wire" && wire));
}
function refresh() {
  lighting();
  extras();
  updateTarget();
  tool.detach();
  const old = new Map(root.children.map((o) => [o.name, o]));
  root.clear();
  for (const a of list) {
    const key = JSON.stringify(a);
    let o = old.get(a.id);
    if (!playing && o?.userData.sourceKey === key) {
      old.delete(a.id);
      pose(o, a.pose);
      o.position.set(a.x, a.y, a.z);
      o.scale.set(a.sx, a.sy, a.sz);
      o.rotation.set(...[a.rx, a.ry, a.rz].map(T.MathUtils.degToRad));
    } else {
      o = model(a);
      attachMaps(o, a);
      if (!playing) o.userData.sourceKey = key;
    }
    for (let m of [o.material].flat()) m.wireframe = wire && !playing;
    root.add(o);
  }
  for (let o of old.values()) {
    o.geometry.dispose();
    o.skeleton?.dispose();
    for (let m of [o.material].flat()) m.dispose();
  }
  lamps.reset(list, root.children);
  controls();
  panel();
  $("stats").textContent =
    list.length +
    " objects   /   " +
    root.children
      .reduce(
        (n, o) =>
          n + (o.geometry.index || o.geometry.attributes.position).count / 3,
        0,
      )
      .toLocaleString() +
    " tris";
}
function commit(next, i = selected) {
  validate(next);
  history.push([list, selected]);
  if (history.length > 60) history.shift();
  future = [];
  list = next;
  selected = Math.max(0, Math.min(i, list.length - 1));
  refresh();
}
function travel(from, to) {
  if (from.length) {
    to.push([list, selected]);
    [list, selected] = from.pop();
    refresh();
  }
}
$("undo").onclick = () => travel(history, future);
$("redo").onclick = () => travel(future, history);
function edit(values) {
  if (
    current()?.finish?.[0] &&
    ["color", "metal", "rough"].some((k) => Object.hasOwn(values, k))
  ) {
    const finish = structuredClone(current().finish);
    for (const k of Object.keys(values)) delete finish[0][k];
    values = { ...values, finish };
  }
  let ops = [{ op: "set", id: current().id, values }];
  if (values.role === "Player")
    for (let a of list)
      if (a !== current() && a.role === "Player")
        ops.unshift({ op: "set", id: a.id, values: { role: "Prop" } });
  commit(apply(list, ops));
}
function add(type, values = {}) {
  if (type !== "Terrain" && values.x === undefined) {
    let x = 0;
    while (
      list.some(
        (a) =>
          a.type !== "Terrain" &&
          Math.abs(a.x - x) < 2.5 &&
          Math.abs(a.z) < 2.5,
      )
    )
      x += 4;
    values = { ...values, x };
  }
  let n = 1;
  while (list.some((a) => a.id === type + " " + n)) n++;
  commit(
    apply(list, { op: "add", type, id: type + " " + n, values }),
    list.length,
  );
  focus();
}
function button(parent, name, fn, active = false) {
  let b = document.createElement("button");
  b.textContent = name;
  b.onclick = fn;
  b.classList.toggle("active", active);
  parent.append(b);
  return b;
}
types
  .slice(0, 5)
  .forEach((t, i) =>
    button(
      $("add"),
      ["🚀 로켓", "◇ 큐브", "◉ 구체", "◎ 링", "♦ 수정"][i],
      () => add(t),
    ),
  );
button($("add"), "인체", () =>
  add("Human", { human: true, bones: 15, color: "#68c5ba" }),
);
let playhead = 0,
  animating = false;
function panel() {
  let tree = $("tree"),
    p = $("props"),
    a = current();
  tree.replaceChildren();
  p.replaceChildren();
  list.forEach((v, i) => {
    let b = button(
      tree,
      "",
      () => {
        pick = null;
        selected = i;
        preview = false;
        refresh();
      },
      selected === i,
    );
    b.innerHTML =
      '<span style="color:' +
      v.color +
      '">◆</span><em></em><small>' +
      v.role +
      "</small>";
    b.querySelector("em").textContent = v.id;
    b.ondblclick = focus;
  });
  $("timeline").hidden = !a?.bones || playing;
  $("marks").replaceChildren();
  for (let k of a?.keys || [])
    button($("marks"), "◆ " + k.t, () => {
      playhead = k.t;
      $("time").value = k.t;
      edit({ pose: k.pose });
    });
  $("clock").textContent = playhead.toFixed(1) + "s";
  $("time").value = playhead;
  if (!a) return;
  function title(t) {
    p.insertAdjacentHTML("beforeend", "<h4>" + t + "</h4>");
  }
  function row() {
    let el = document.createElement("div");
    el.className = "row";
    p.append(el);
    return el;
  }
  function field(
    parent,
    name,
    key,
    type = "number",
    val = a[key],
    fn = (v) => edit({ [key]: v }),
  ) {
    let l = document.createElement("label");
    l.innerHTML = "<span>" + name + "</span>";
    let input = document.createElement("input");
    input.type = type;
    input.step = 0.05;
    input.value = typeof val === "number" ? +val.toFixed(3) : val;
    input.title = name;
    if (parent !== p) {
      l.style.minWidth = 0;
      l.firstChild.style.minWidth = "9px";
    }
    input.onchange = () => {
      try {
        fn(type === "number" ? +input.value : input.value);
      } catch (e) {
        panel();
        alert(e.message);
      }
    };
    l.append(input);
    parent.append(l);
    return input;
  }
  title("INSPECTOR　/　" + (a.raw ? "GLB" : a.type));
  field(p, "이름", "id", "text");
  if (a.type === "Terrain")
    field(p, "시드", "seed", "number", a.seed ?? 42).step = 1;
  let actions = row();
  button(actions, "복제", () =>
    add(a.type, {
      ...Object.fromEntries(
        Object.entries(a).filter(
          ([k]) => !["id", "region", "sky", "skyHDR", "exposure"].includes(k),
        ),
      ),
      role: a.role === "Player" ? "Prop" : a.role,
      x: a.x + 2,
    }),
  );
  button(actions, "삭제", () => {
    const next = list.filter((v) => v !== a);
    if (a === list[0] && next.length)
      next[0] = {
        ...next[0],
        region: a.region,
        sky: a.sky,
        probe: a.probe,
        skyHDR: a.skyHDR,
        exposure: a.exposure,
        light: a.light,
      };
    commit(next);
  });
  button(actions, "초점", focus);
  for (let [name, keys] of [
    ["POSITION", ["x", "y", "z"]],
    ["ROTATION °", ["rx", "ry", "rz"]],
    ["SCALE", ["sx", "sy", "sz"]],
  ]) {
    title(name);
    let line = row();
    keys.forEach((k, i) => field(line, "XYZ"[i], k));
  }
  title("PBR　/　재질");
  field(p, "기본 색상", "color", "color");
  for (let [name, k] of [
    ["금속성", "metal"],
    ["거칠기", "rough"],
  ]) {
    let input = field(p, name, k, "range", a[k], (v) => edit({ [k]: +v }));
    input.max = 1;
    input.value = a[k];
    input.oninput = () =>
      ([object().material].flat()[0][
        k === "metal" ? "metalness" : "roughness"
      ] = +input.value);
  }
  if (a.type === "Sketch") field(p, "두께", "depth");
  title("SURFACE　/　표면 질감");
  const preset = document.createElement("select");
  for (const [id, name] of [
    ["", "기본"],
    ["alloy", "헤어라인 금속"],
    ["stone", "석재"],
  ])
    preset.add(new Option(name, id));
  preset.value = a.surface || "";
  preset.onchange = () =>
    edit({
      surface: preset.value,
      metal: preset.value === "alloy" ? 0.88 : 0.08,
      rough: preset.value === "alloy" ? 0.33 : 0.85,
    });
  p.append(preset);
  const tex = row();
  for (const [id, name] of [
    ["map", "기본색"],
    ["normalMap", "노멀"],
    ["roughnessMap", "거칠기"],
    ["metalnessMap", "금속성"],
  ]) {
    button(tex, (a.maps?.[id] ? "✓ " : "") + name, () =>
      chooseFile("image/png,image/jpeg,image/webp", 8e6, async (data) => {
        const img = new Image();
        img.src = data;
        await img.decode();
        if (Math.max(img.width, img.height) > 4096)
          throw Error("텍스처 최대 4096px");
        if (a !== current() || proposal || playing) return;
        edit({
          maps: { ...a.maps, [id]: data },
          ...(id === "map"
            ? { color: "#ffffff" }
            : id === "metalnessMap"
              ? { metal: 1 }
              : id === "roughnessMap"
                ? { rough: 1 }
                : {}),
        });
      }),
    );
  }
  if (a.maps) button(tex, "맵 제거", () => edit({ maps: undefined }));

  title("GAME　/　역할");
  let sel = document.createElement("select");
  roles.forEach((v, i) =>
    sel.add(
      new Option(
        v +
          " · " +
          ["장식", "플레이어", "수집품", "장벽", "위험물", "강체", "파괴 가능"][
            i
          ],
        v,
      ),
    ),
  );
  sel.value = a.role;
  sel.onchange = () => edit({ role: sel.value });
  p.append(sel);
  if (a.role === "Prop") {
    title("NPC　/　행동");
    let ai = document.createElement("select");
    for (let [id, label] of Object.entries({
      idle: "정지",
      follow: "플레이어 추적",
      patrol: "좌우 순찰",
      flee: "접근 시 도망",
    }))
      ai.add(new Option(label, id));
    ai.value = a.behavior || "idle";
    ai.onchange = () => edit({ behavior: ai.value });
    p.append(ai);
    if (a.behavior && a.behavior !== "idle")
      field(p, "속도", "speed", "number", a.speed || 3);
  }
  title("RIG　/　자동 스키닝");
  let bar = row();
  if (!a.human)
    button(bar, "인체 맞춤", () => {
      mode = "rig";
      edit({ bones: 15, human: true, pose: [], keys: [] });
    });
  button(
    bar,
    a.bones ? "뼈대 표시" : "자동 리깅",
    () => {
      mode = mode === "rig" && a.bones ? "orbit" : "rig";
      if (!a.bones) edit({ bones: 5 });
      else {
        controls();
        panel();
      }
    },
    mode === "rig",
  );
  if (a.bones) {
    button(
      bar,
      preview ? "정지" : "동작 보기",
      () => {
        preview = !preview;
        refresh();
      },
      preview,
    );
    button(bar, "해제", () => {
      preview = false;
      mode = "orbit";
      edit({ bones: 0, pose: [], human: false, keys: [] });
    });
    if (a.human) {
      title("IK · 관절 기준 X / Y");
      const limb = document.createElement("select");
      for (let i of [3, 6, 9, 12]) limb.add(new Option(labels[i + 2], i));
      p.append(limb);
      let line = row();
      let x = field(line, "X", "", "number", -0.8, () => {}),
        y = field(line, "Y", "", "number", -0.6, () => {});
      button(line, "IK", () =>
        edit({
          pose: solveIK(
            object().geometry,
            +limb.value,
            +x.value,
            +y.value,
            a.pose,
          ),
        }),
      );
    } else {
      let count = field(p, "관절 수", "bones");
      count.step = 1;
      count.min = 1;
      count.max = 10;
    }
    for (let i = 0; i < a.bones; i++) {
      let input = field(
        p,
        a.human ? labels[i] : "관절 " + (i + 1),
        "",
        "range",
        a.pose[i] || 0,
        (v) => {
          let pose = Array.from({ length: a.bones }, (_, j) =>
            j === i ? +v : a.pose[j] || 0,
          );
          edit({ pose });
        },
      );
      input.min = -180;
      input.max = 180;
      input.step = 1;
      input.value = a.pose[i] || 0;
      input.oninput = () =>
        (object().skeleton.bones[i].rotation.z = (input.value * Math.PI) / 180);
    }
  }
}
for (let id of ["orbit", "translate", "rotate", "scale"])
  $(id).onclick = () => {
    mode = id;
    controls();
    panel();
  };
$("wire").onclick = () => {
  wire = !wire;
  refresh();
};
$("focus").onclick = focus;
$("valley").onclick = () => {
  commit(valley(), 0);
  focus();
};
$("reset").onclick = () => {
  commit(demo, 0);
  focus();
};
$("clear").onclick = () => commit([]);
tool.addEventListener("dragging-changed", (e) => (orbit.enabled = !e.value));
tool.addEventListener("mouseUp", () => {
  let o = object(),
    [x, y, z] = o.position.toArray(),
    [rx, ry, rz] = o.rotation.toArray().slice(0, 3).map(T.MathUtils.radToDeg),
    [sx, sy, sz] = o.scale.toArray();
  try {
    edit({ x, y, z, rx, ry, rz, sx, sy, sz });
  } catch {
    refresh();
  }
});
let start;
view.addEventListener("pointerdown", (e) => (start = [e.clientX, e.clientY]));
view.addEventListener("click", (e) => {
  if (
    playing ||
    $("brush").value ||
    tool.axis ||
    !start ||
    Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 4
  )
    return;
  let b = view.getBoundingClientRect(),
    ray = new T.Raycaster();
  ray.setFromCamera(
    {
      x: (2 * (e.clientX - b.left)) / b.width - 1,
      y: 1 - (2 * (e.clientY - b.top)) / b.height,
    },
    cam,
  );
  if (stream && !proposal && $("placement").value) return place(ray);
  let hit = ray.intersectObjects(root.children, false)[0];
  if (hit && !proposal) {
    selected = root.children.indexOf(hit.object);
    pick =
      !$("dock").hidden && current().type === "Rocket"
        ? hit.face.materialIndex
        : null;
    preview = false;
    refresh();
  }
});
$("brush").onchange = () => {
  mode = "orbit";
  controls();
  orbit.enabled = !$("brush").value;
  $("hint").textContent = orbit.enabled
    ? "드래그로 회전 · 휠로 확대"
    : "선택한 모델을 터치 · 음수 강도는 안쪽으로 · 선택 모드로 종료";
};
$("restore").onclick = () => current() && edit({ edits: [] });
let stroke;
view.addEventListener("pointerdown", (e) => {
  if (playing || !$("brush").value || !object()) return;
  stroke = [];
  view.setPointerCapture(e.pointerId);
  dab(e);
});
function dab(e) {
  if (
    !stroke ||
    !object() ||
    stroke.length + (current().edits?.length || 0) >= 300
  )
    return;
  const rect = view.getBoundingClientRect(),
    ray = new T.Raycaster();
  ray.setFromCamera(
    {
      x: ((e.clientX - rect.left) * 2) / rect.width - 1,
      y: 1 - ((e.clientY - rect.top) * 2) / rect.height,
    },
    cam,
  );
  const hit = ray.intersectObject(object(), false)[0];
  if (!hit) return;
  delete object().userData.sourceKey;
  const op = makeStamp(
    hit,
    $("brush").value,
    +$("radius").value,
    +$("strength").value,
  );
  if (
    stroke.length &&
    new T.Vector3(...op.center).distanceTo(
      new T.Vector3(...stroke.at(-1).center),
    ) <
      op.radius * 0.25
  )
    return;
  stamp(object().geometry, op);
  object().geometry.computeVertexNormals();
  stroke.push(op);
}
view.addEventListener("pointermove", (e) => {
  if ($("brush").value === "brush" && e.buttons) dab(e);
});
view.addEventListener("lostpointercapture", () => {
  if (stroke?.length) edit({ edits: [...(current().edits || []), ...stroke] });
  stroke = null;
});
const pad = $("pad"),
  ctx = pad.getContext("2d");
let points = [];
$("draw").onclick = () => {
  points = [];
  ctx.clearRect(0, 0, 500, 500);
  $("sketch").showModal();
};
$("cancel").onclick = () => $("sketch").close();
function pen(e) {
  const b = pad.getBoundingClientRect(),
    x = ((e.clientX - b.left) / b.width) * 500,
    y = ((e.clientY - b.top) / b.height) * 500,
    p = [(x - 250) / 120, (250 - y) / 120];
  if (
    points.length &&
    Math.hypot(p[0] - points.at(-1)[0], p[1] - points.at(-1)[1]) < 0.045
  )
    return;
  points.push(p);
  ctx.lineTo(x, y);
  ctx.stroke();
}
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  points = [];
  ctx.clearRect(0, 0, 500, 500);
  ctx.beginPath();
  ctx.strokeStyle = "#b9f476";
  ctx.lineWidth = 3;
  pen(e);
};
pad.onpointermove = (e) => {
  if (pad.hasPointerCapture(e.pointerId)) pen(e);
};
function draw(type) {
  try {
    let ps = points.filter((_, i) => i % Math.ceil(points.length / 256) === 0);
    if (type === "Vase" && ps[0]?.[1] > ps.at(-1)?.[1]) ps.reverse();
    add(type, { points: ps, color: "#80bfff" });
    $("sketch").close();
  } catch (e) {
    alert(e.message);
  }
}
$("lathe").onclick = () => draw("Vase");
$("extrude").onclick = () => draw("Sketch");
const plugins = new Map();
window.monegi = {
  read: () => structuredClone(list),
  stats: () => ({
    chunks: stream?.chunks.size || 0,
    instances: stream?.count || 0,
    drawCalls: r.info.render.calls,
    triangles: r.info.render.triangles,
  }),
  run: (commands) => {
    if (playing || proposal) throw Error("Stop first");
    let next = apply(list, commands);
    commit(next, next.length - 1);
    return structuredClone(list);
  },
  use: (name, fn) => {
    if (typeof fn !== "function" || plugins.has(name))
      throw Error("Invalid plugin");
    plugins.set(name, fn);
  },
  invoke: (name, args) =>
    window.monegi.run(plugins.get(name)(window.monegi.read(), args)),
};
$("cmd").value = JSON.stringify(
  [
    {
      op: "add",
      type: "Ring",
      id: "Halo",
      values: { y: 2.3, rx: 90, color: "#baff80", metal: 0.8 },
    },
  ],
  null,
  2,
);
$("ai").onclick = () => $("agent").showModal();
$("closeAI").onclick = () => $("agent").close();
$("inspect").onclick = () =>
  ($("cmd").value = JSON.stringify(
    [
      { op: "clear" },
      ...list.map((a) => ({ op: "add", id: a.id, type: a.type, values: a })),
    ],
    null,
    2,
  ));
$("apply").onclick = () => {
  try {
    window.monegi.run(JSON.parse($("cmd").value));
    $("agent").close();
  } catch (e) {
    alert(e.message);
  }
};
$("native").onclick = () => {
  try {
    const objects = [...root.children],
      actors = [...list];
    if (stream) {
      for (const tile of stream.chunks.values())
        for (const mesh of tile.group.children) {
          if (mesh.isInstancedMesh) continue;
          objects.push(mesh);
          actors.push({ role: mesh.userData.gem ? "Pickup" : "Prop" });
        }
    }
    if (air.group.visible && air.ocean.visible) {
      objects.push(air.ocean);
      actors.push({ role: "Prop" });
    }
    download(
      "scene.mng",
      encodeScene(objects, actors, cam.position, orbit.target),
    );
  } catch (e) {
    alert(e.message);
  }
};
function download(name, data) {
  let link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data]));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
$("save").onclick = () => download("scene.json", JSON.stringify(list, null, 2));
$("import").onclick = () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".glb";
  input.onchange = async () => {
    try {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 32e6) throw Error("GLB 최대 32 MB");
      const parts = await importGLB(await file.arrayBuffer(), list);
      if (playing || proposal) return;
      commit([...list, ...parts], list.length);
      focus();
    } catch (e) {
      alert(e.message);
    }
  };
  input.click();
};
$("open").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  try {
    commit(validate(JSON.parse(await e.target.files[0].text())), 0);
    focus();
  } catch (err) {
    alert(err.message);
  }
  e.target.value = "";
};
$("glb").onclick = async () => {
  try {
    let scene = new T.Scene();
    list.forEach((a) => {
      const o = model(a);
      attachMaps(o, a);
      scene.add(o);
    });
    await prepareImages(scene);
    scene.updateMatrixWorld(true);
    download(
      "Monegi.glb",
      await new GLTFExporter().parseAsync(scene, {
        binary: true,
        trs: true,
        animations: makeClips(scene, list),
      }),
    );
  } catch (e) {
    alert(e.message);
  }
};
function ready() {
  if (!list.some((a) => a.role === "Player")) {
    alert("플레이어 역할을 지정하세요.");
    return false;
  }
  return true;
}
$("game").onclick = () => {
  if (ready())
    download(
      "Monegi-Game.html",
      "<!doctype html>" +
        template.replace(
          ">null</script>",
          () =>
            ">" + JSON.stringify(list).replaceAll("<", "\\u003c") + "</script>",
        ),
    );
};
let keys = new Set(),
  player,
  total,
  score,
  over,
  stick = [0, 0],
  anchor;
let rulesUI,
  runRules,
  multiplier = 1;
$("logicOpen").onclick = () => {
  if (!current()) return alert("객체를 선택하세요.");
  $("ruleTitle").textContent = current().id + " · 이벤트 규칙";
  rulesUI = editor($("rules"), current().rules || []);
  $("logicPanel").showModal();
};
$("addRule").onclick = () => rulesUI.add();
$("saveRule").onclick = () => {
  try {
    edit({ rules: rulesUI.read() });
    $("logicPanel").close();
  } catch (e) {
    alert(e.message);
  }
};
function trigger(action, value) {
  if (action === "boost") multiplier = +value;
  if (action === "message") $("hint").textContent = value;
  if (action === "win" || action === "lose") {
    over = true;
    $("score").textContent = action === "win" ? "CLEAR" : "GAME OVER";
  }
}
let session = null;
$("host").value = location.protocol.startsWith("http")
  ? (location.protocol === "https:" ? "wss://" : "ws://") + location.host
  : "ws://127.0.0.1:4173";
$("roomCode").value = Array.from(
  crypto.getRandomValues(new Uint8Array(6)),
  (v) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[v % 32],
).join("");
$("network").onclick = () => {
  keys.clear();
  $("roomPanel").showModal();
};
$("leave").onclick = () => {
  session?.close();
  session = null;
  $("status").textContent = "오프라인";
  $("roomPanel").close();
};
$("join").onclick = () => {
  const room = $("roomCode").value.toUpperCase().trim();
  if (!/^[A-Z0-9]{4,12}$/.test(room)) return alert("영문·숫자 4~12자리");
  if (!ready()) return;
  $("roomPanel").close();
  if (playing) restart();
  else play();
  $("status").textContent = "연결 중…";
  try {
    session = connect(
      world,
      $("host").value,
      room,
      $("pilot").value,
      list,
      receivePickup,
      (text) => ($("status").textContent = text),
    );
  } catch (e) {
    alert(e.message);
  }
};
function receivePickup(key) {
  if (!playing) return;
  if (key.startsWith("g:")) {
    const id = key.slice(2);
    if (
      !stream ||
      stream.collected.has(id) ||
      !stream.options.props.some(
        ([x, z, k]) => k === "gem" && x + ":" + z === id,
      )
    )
      return;
    stream.collected.add(id);
    stream.gems.get(id)?.removeFromParent();
    stream.gems.delete(id);
  } else {
    const i = list.findIndex((a) => a.role === "Pickup" && "o:" + a.id === key);
    if (i < 0 || root.children[i].userData.taken) return;
    root.children[i].userData.taken = true;
    root.children[i].visible = false;
  }
  score++;
  over = over || score === total;
  $("score").textContent =
    (score === total ? "CLEAR  " : "") + "◆ " + score + " / " + total;
}

let physics, agents;
function play() {
  session?.close();
  session = null;
  $("status").textContent = "Ready";
  physics?.dispose();
  if (!ready()) return;
  playing = standalone ? true : !playing;
  stream?.dispose();
  stream = null;
  previousRegion = null;
  preview = false;
  animating = false;
  $("anim").textContent = "▶";
  keys.clear();
  stick = [0, 0];
  anchor = null;
  over = false;
  document.body.classList.toggle("run", playing);
  $("play").textContent = standalone
    ? "다시 시작"
    : playing
      ? "■ 편집"
      : "▶ 실행";
  $("score").hidden = !playing;
  $("dock").hidden = true;
  $("assistant").classList.remove("active");
  $("map").hidden = !playing;
  $("brush").value = "";
  orbit.enabled = !playing;
  refresh();
  size();
  $("hint").textContent = playing
    ? "WASD · 방향키 · 화면 드래그로 이동　/　R 재시작"
    : "드래그로 회전　·　휠로 확대　·　클릭으로 선택";
  if (!playing) {
    focus();
    return;
  }
  player = root.children[list.findIndex((a) => a.role === "Player")];
  multiplier = 1;
  runRules = logic(list, root.children);
  agents = crowd(list, root.children);
  physics = simulation(list, root.children, world);
  score = 0;
  total =
    list.filter((v) => v.role === "Pickup").length +
    (list[0]?.region?.props.filter((v) => v[2] === "gem").length || 0);
  $("score").textContent = total ? "◆ 0 / " + total : "자유 이동";
}
$("play").onclick = play;
function restart() {
  if (!standalone) playing = false;
  play();
}
window.onkeydown = (e) => {
  if (playing && !$("roomPanel").open) {
    keys.add(e.code);
    if (e.code === "KeyR" && !e.repeat) restart();
  }
};
window.onkeyup = (e) => keys.delete(e.code);
window.onblur = () => {
  keys.clear();
  stick = [0, 0];
};
view.addEventListener("pointerdown", (e) => {
  if (playing) {
    view.setPointerCapture(e.pointerId);
    anchor = [e.clientX, e.clientY];
  }
});
view.addEventListener("pointermove", (e) => {
  if (anchor)
    stick = [(e.clientX - anchor[0]) / 42, (e.clientY - anchor[1]) / 42];
});
view.addEventListener("lostpointercapture", () => {
  anchor = null;
  stick = [0, 0];
});
function tick(dt, t) {
  const held = (...codes) => +codes.some((c) => keys.has(c)),
    p = player.position;
  const dx = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft") + stick[0],
    dz = held("KeyS", "ArrowDown") - held("KeyW", "ArrowUp") + stick[1],
    speed =
      (stream ? (keys.has("ShiftLeft") ? 32 : 13) : 5) /
      Math.max(1, Math.hypot(dx, dz));

  if (!over) {
    physics.step(dt, dx * speed * multiplier, dz * speed * multiplier);
    agents(player, dt);
    if (stream) {
      p.y =
        list.find((a) => a.role === "Player").y +
        altitude(p.x, p.z, stream.options) +
        2;
      const hits = stream.collect(p.x, p.z, (id) => session?.take("g:" + id));
      if (hits) {
        score += hits;
        over = score === total;
        $("score").textContent =
          (over ? "CLEAR  " : "") + "◆ " + score + " / " + total;
      }
    }
    for (let i = 0; i < list.length; i++) {
      let a = list[i],
        o = root.children[i];
      if (!o.visible || o === player) continue;
      if (a.role === "Pickup") {
        o.rotation.y = t * 2;
        o.position.y = a.y + Math.sin(t * 3 + i) * 0.14;
      }
      if (
        Math.hypot(p.x - a.x, p.z - a.z) >
        0.55 * Math.max(player.scale.x, player.scale.z) +
          0.65 * Math.max(a.sx, a.sz)
      )
        continue;

      if (a.role === "Hazard") {
        over = true;
        $("score").textContent = "충돌!　R ↻";
        break;
      }
      if (a.role === "Pickup") {
        o.visible = false;
        o.userData.taken = true;
        session?.take("o:" + a.id);
        score++;
        over = score === total;
        $("score").textContent = over
          ? "CLEAR　◆ " + score + " / " + total
          : "◆ " + score + " / " + total;
      }
    }
  }
  runRules(dt, score, player, trigger);
  session?.tick(t, p);
  const map = $("map").getContext("2d");
  map.clearRect(0, 0, 124, 124);
  for (let i = 0; i < list.length; i++) {
    const o = root.children[i],
      role = list[i].role;
    if (!o.visible || role === "Prop") continue;
    const x = T.MathUtils.clamp(62 + 5 * (o.position.x - p.x), 4, 120),
      y = T.MathUtils.clamp(62 + 5 * (o.position.z - p.z), 4, 120);
    map.fillStyle =
      {
        Player: "#fff",
        Pickup: "#fafa59",
        Hazard: "#ff4461",
        Breakable: "#db956b",
      }[role] || "#94afbd";
    map.beginPath();
    map.arc(x, y, role === "Player" ? 5 : 3, 0, Math.PI * 2);
    map.fill();
  }
  if (stream) {
    map.fillStyle = "#fed960";
    for (const o of stream.gems.values())
      map.fillRect(
        T.MathUtils.clamp(62 + 2 * (o.position.x - p.x), 2, 118),
        T.MathUtils.clamp(62 + 2 * (o.position.z - p.z), 2, 118),
        4,
        4,
      );
  }
  cam.position
    .copy(p)
    .add(stream ? new T.Vector3(0, 1.75, 8.5) : new T.Vector3(0, 10, 12));
  cam.lookAt(p);
}
function keyframe(remove) {
  animating = false;
  $("anim").textContent = "▶";
  const a = current(),
    keys = (a.keys || []).filter((k) => k.t !== playhead);
  if (!remove) keys.push({ t: playhead, pose: a.pose });
  edit({ keys: keys.sort((a, b) => a.t - b.t) });
}
$("key").onclick = () => keyframe(false);
$("delkey").onclick = () => keyframe(true);
$("time").oninput = (e) => {
  playhead = +e.target.value;
  $("clock").textContent = playhead.toFixed(1) + "s";
  if (current()?.keys?.length)
    pose(object(), sample(current().keys, playhead, current().bones));
};
$("time").onchange = () => {
  if (current()?.keys?.length)
    edit({ pose: sample(current().keys, playhead, current().bones) });
};
$("anim").onclick = () => {
  if (!(current()?.keys?.length > 1))
    return alert("서로 다른 시간에 키를 두 개 이상 추가하세요.");
  animating = !animating;
  $("anim").textContent = animating ? "Ⅱ" : "▶";
  if (!animating) pose(object(), current().pose);
};
let prev = 0;
function frame(ms) {
  let t = ms / 1000,
    dt = Math.min(0.05, t - prev);
  prev = t;
  if (playing || animating)
    list.forEach((a, i) => {
      if (a.keys?.length > 1 && (playing || i === selected)) {
        const at = t % a.keys.at(-1).t;
        pose(root.children[i], sample(a.keys, at, a.bones));
        if (!playing) {
          $("time").value = at;
          $("clock").textContent = at.toFixed(1) + "s";
        }
      }
    });
  if (playing) tick(dt, t);
  else if (!animating && preview && object()?.skeleton)
    object().skeleton.bones.forEach(
      (b, i) =>
        (b.rotation.z =
          ((current().pose[i] || 0) * Math.PI) / 180 +
          0.12 * Math.sin(t * 3 - i * 0.6)),
    );
  streamFrame();
  air.frame(playing ? player.position : orbit.target, t, dt);
  lamps.update();
  r.render(world, cam);
}
let pick = null,
  proposal = null,
  controller = null,
  connected = false;
const external = () => $("provider").value === "http";
function say(text) {
  $("message").textContent = text;
}
function updateTarget() {
  controller?.abort();
  if (current()?.type !== "Rocket") pick = null;
  if (!proposal)
    say(
      external() ? (connected ? "연결됨" : "연결 대기") : "내장 명령 준비 완료",
    );
  $("part").hidden = current()?.type !== "Rocket";
  $("part").value = pick ?? "";
  $("chosen").textContent = current()?.id || "모델을 선택하세요";
  $("request").disabled = !current() || !!proposal;
}
$("part").add(new Option("전체 모델", ""));
parts.forEach((name, i) => $("part").add(new Option("부품 · " + name, i)));
$("part").onchange = () => {
  pick = $("part").value === "" ? null : +$("part").value;
  updateTarget();
};
function lock(on) {
  document.body.classList.toggle("pending", on);
  for (let el of document.querySelectorAll(
    "header button:not(#assistant),aside:first-of-type,#props,nav,#timeline,#part,#provider,#connection,#prompt",
  ))
    el.inert = on;
  $("decision").hidden = !on;
  $("request").disabled = on;
  if (on) {
    tool.detach();
    orbit.enabled = true;
    $("brush").value = "";
  }
}
function finish(accept) {
  controller?.abort();
  if (!proposal) return;
  const next = proposal;
  proposal = null;
  lock(false);
  $("diff").textContent = "";
  if (accept) commit(next);
  else refresh();
  say(
    accept ? "적용했습니다. ↶ 로 되돌릴 수 있습니다." : "변경을 취소했습니다.",
  );
}
$("assistant").onclick = () => {
  finish(false);
  $("dock").hidden = !$("dock").hidden;
  if (!$("dock").hidden) {
    $("brush").value = "";
    orbit.enabled = true;
    mode = "orbit";
    controls();
  }
  $("assistant").classList.toggle("active", !$("dock").hidden);
  $("right").scrollTop = 0;
  updateTarget();
};
function disconnect() {
  controller?.abort();
  connected = false;
  $("token").value = "";
  say(external() ? "연결 대기" : "내장 명령 준비 완료");
}
$("disconnect").onclick = disconnect;
$("provider").onchange = () => {
  $("connection").hidden = !external();
  disconnect();
};
$("endpoint").oninput = disconnect;
$("token").oninput = () => {
  controller?.abort();
  connected = false;
  say("연결 대기");
};
async function send(body) {
  controller?.abort();
  const c = (controller = new AbortController());
  const response = await callAgent(
    $("endpoint").value,
    $("token").value,
    body,
    c.signal,
  );
  c.signal.throwIfAborted();
  return response;
}
$("connect").onclick = async () => {
  try {
    say("연결 중…");
    const result = await send({ op: "ping" });
    if (!result.name) throw Error("연결 형식이 올바르지 않습니다.");
    connected = true;
    say("연결됨 · " + result.name);
  } catch (e) {
    connected = false;
    say(e.message);
  }
};
$("request").onclick = async () => {
  try {
    const instruction = $("prompt").value.trim();
    if (!instruction) throw Error("원하는 변경을 입력하세요.");
    if (external() && !connected) throw Error("먼저 연결하세요.");
    const a = current(),
      part = pick,
      subject = target(a, part);
    say("변경 준비 중…");
    const changes = external()
      ? (await send({ op: "edit", target: subject, instruction })).changes
      : local(subject, instruction);
    if (a !== current() || pick !== part || playing || proposal)
      throw Error("대상이 바뀌었습니다.");
    const next = apply(list, {
      op: "set",
      id: a.id,
      values: patchFor(a, part, changes),
    });
    const o = model(next[selected]),
      old = object();
    attachMaps(o, next[selected]);
    root.remove(old);
    root.add(o);
    root.children.splice(root.children.indexOf(o), 1);
    root.children.splice(selected, 0, o);
    old.geometry.dispose();
    old.skeleton?.dispose();
    for (let m of [old.material].flat()) m.dispose();
    proposal = next;
    lock(true);
    preview = false;
    animating = false;
    $("diff").textContent = Object.keys(changes)
      .map((k) => k + "  " + subject.values[k] + " → " + changes[k])
      .join("\n");
    say("장면에서 확인한 뒤 적용하세요.");
  } catch (e) {
    say(e.message);
  }
};
$("accept").onclick = () => finish(true);
$("reject").onclick = () => finish(false);

if (standalone) play();
else {
  refresh();
  focus();
}
r.setAnimationLoop(frame);
