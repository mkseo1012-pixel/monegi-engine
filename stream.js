import { needles } from "./foliage.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { materialMaps } from "./surface.js";
export const SIZE = 64;
export function altitude(x, z, seed) {
  const opts = typeof seed === "object" ? seed : null;
  const d = (opts?.seed ?? seed) * 0.071;
  const hills =
    Math.sin(x * 0.024 + d) * Math.cos(z * 0.031 - d) * 6 +
    Math.sin(0.061 * x - 0.049 * z) * 1.85 +
    Math.cos(0.13 * x + 0.053 * z) * 0.38;
  const ridge = 13 * Math.pow(Math.abs(Math.sin(x * 0.012 + z * 0.007 + d)), 3);
  let h = (hills + ridge) * T.MathUtils.smoothstep(Math.abs(x), 4, 42) - 2;
  if (opts?.stamps)
    for (const [px, pz, r, v, mode] of opts.stamps) {
      const dx = x - px,
        dz = z - pz;
      if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
      const w =
        1 - T.MathUtils.smoothstep(Math.sqrt(dx * dx + dz * dz) / r, 0.12, 1);
      h += w * (mode === "level" ? v - h : v);
    }
  return h;
}
export function plan(x, z, radius = 3) {
  const out = new Map(),
    cx = Math.floor(x / SIZE),
    cz = Math.floor(z / SIZE);
  for (let dx = -radius; dx <= radius; dx++)
    for (let dz = -radius; dz <= radius; dz++) {
      const ix = cx + dx,
        iz = cz + dz,
        d = Math.max(Math.abs(dx), Math.abs(dz));
      out.set(ix + "," + iz, { ix, iz, lod: d <= 1 ? 0 : d === 2 ? 1 : 2 });
    }
  return out;
}
function rand(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
export function scatter(ix, iz, seed, density) {
  const random = rand(Math.imul(ix, 5311) ^ Math.imul(iz, 7211) ^ seed),
    out = [];
  for (let i = 0; i < density; i++) {
    const x = (ix + random()) * SIZE,
      z = (iz + random()) * SIZE,
      k = random(),
      height = 0.65 + random() * 1.1,
      spin = random() * 6.28;
    if (Math.abs(x) < 5 || Math.hypot(x, z) < 10) continue;
    out.push([x, z, k < 0.78 ? "pine" : "rock", height, spin]);
  }
  return out;
}
function pine(lod) {
  const n = [5, 3, 2][lod];
  return mergeGeometries(
    Array.from({ length: n }, (_, i) =>
      new T.PlaneGeometry(3, 6).translate(0, 3, 0).rotateY((i * Math.PI) / n),
    ),
  );
}
export function ground(ix, iz, lod, seed) {
  const n = [32, 16, 8][lod],
    p = [],
    colors = [],
    uv = [],
    index = [];
  function point(x, z, skirt = 0) {
    const y = altitude(x, z, seed),
      v =
        0.86 +
        0.07 * Math.sin(x * 0.7 + z * 0.4) +
        0.08 * Math.sin(x * 0.25 - z * 0.4);
    const c = new T.Color(0x687140)
      .lerp(new T.Color(0x7e786d), T.MathUtils.smoothstep(y, 6, 15))
      .lerp(
        new T.Color(0xb1a086),
        1 -
          T.MathUtils.smoothstep(
            Math.abs(x + 0.3 * Math.sin(z * 0.3)),
            2.2,
            3.4,
          ),
      )
      .multiplyScalar(v);
    p.push(x, y - skirt, z);
    uv.push(x / 5, z / 5);
    colors.push(...c.toArray());
    return p.length / 3 - 1;
  }
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const a = point((ix + i / n) * SIZE, (iz + j / n) * SIZE);
      if (i && j) index.push(a - n - 2, a - 1, a, a - n - 2, a, a - n - 1);
    }
  // Downward skirts cover cracks at transitions between resolutions.
  for (const edge of [
    (i) => i,
    (i) => n * (n + 1) + i,
    (i) => i * (n + 1),
    (i) => i * (n + 1) + n,
  ]) {
    let prev;
    for (let i = 0; i <= n; i++) {
      const a = edge(i),
        b = point(p[a * 3], p[a * 3 + 2], 2);
      if (i) index.push(edge(i - 1), prev, b, edge(i - 1), b, a);
      prev = b;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
export class Stream {
  constructor(scene, options) {
    this.scene = scene;
    this.options = options;
    this.chunks = new Map();
    this.last = "";
    this.geometry = {
      pine: [0, 1, 2].map(pine),
      rock: [1, 0, 0].map((d) => new T.DodecahedronGeometry(1, d)),
    };
    this.materials = {
      ground: new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 1,
        ...materialMaps("soil"),
      }),
      pine: new T.MeshStandardMaterial({
        color: 0xadb99e,
        roughness: 1,
        side: T.DoubleSide,
        alphaTest: 0.4,
        map: typeof document !== "undefined" ? needles() : null,
      }),
      rock: new T.MeshStandardMaterial({
        color: 0x878885,
        roughness: 0.92,
        flatShading: true,
      }),
    };
    this.collected = new Set();
    this.gems = new Map();
    this.gemGeo = new T.OctahedronGeometry(0.65);
    this.gemMat = new T.MeshStandardMaterial({
      color: 0xffb744,
      emissive: 0xff8011,
      emissiveIntensity: 1.2,
    });
    this.authored = new Map();
    for (let entry of options.props || []) {
      const [x, z] = entry,
        key = Math.floor(x / SIZE) + "," + Math.floor(z / SIZE);
      if (!this.authored.has(key)) this.authored.set(key, []);
      this.authored.get(key).push(entry);
    }
  }
  create(key, { ix, iz, lod }) {
    const { seed, density } = this.options,
      group = new T.Group();
    const tile = new T.Mesh(
      ground(ix, iz, lod, this.options),
      this.materials.ground,
    );
    tile.receiveShadow = true;
    tile.userData.tile = true;
    group.add(tile);
    const placements = scatter(ix, iz, seed, density).concat(
      this.authored.get(key) || [],
    );
    for (const [x, z] of placements.filter((a) => a[2] === "gem")) {
      const id = x + ":" + z;
      if (this.collected.has(id) || this.gems.has(id)) continue;
      const gem = new T.Mesh(this.gemGeo, this.gemMat);
      gem.position.set(x, altitude(x, z, this.options) + 2, z);
      gem.scale.y = 1.7;
      gem.userData.gem = id;
      group.add(gem);
      this.gems.set(id, gem);
    }
    for (const type of ["pine", "rock"]) {
      const batch = placements.filter((a) => a[2] === type);
      if (!batch.length) continue;
      const m = new T.InstancedMesh(
        this.geometry[type][lod],
        this.materials[type],
        batch.length,
      );
      m.castShadow = lod === 0;
      m.receiveShadow = lod === 0;
      const dummy = new T.Object3D();
      batch.forEach(([x, z, kind, s, angle], i) => {
        dummy.position.set(x, altitude(x, z, this.options) - 0.16, z);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.set(s, kind === "rock" ? s * 0.72 : s, s);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        m.setColorAt(i, new T.Color().setScalar(0.72 + 0.35 * Math.cos(angle)));
      });
      group.add(m);
    }
    this.scene.add(group);
    this.chunks.set(key, { lod, group, count: placements.length });
  }
  drop(key) {
    const { group } = this.chunks.get(key);
    this.scene.remove(group);
    for (const obj of group.children)
      if (obj.userData.gem) this.gems.delete(obj.userData.gem);
      else if (obj.isInstancedMesh) obj.dispose();
      else obj.geometry.dispose();
    this.chunks.delete(key);
  }
  update(x, z) {
    const center = Math.floor(x / SIZE) + "," + Math.floor(z / SIZE);
    if (center === this.last) return;
    this.last = center;
    const next = plan(x, z, this.options.radius);
    for (const [key, val] of this.chunks)
      if (next.get(key)?.lod !== val.lod) this.drop(key);
    for (const [key, desc] of next)
      if (!this.chunks.has(key)) this.create(key, desc);
    this.count = [...this.chunks.values()].reduce((sum, c) => sum + c.count, 0);
  }
  collect(x, z, onTake) {
    let n = 0;
    for (const [id, o] of this.gems)
      if (Math.hypot(x - o.position.x, z - o.position.z) < 1.65) {
        o.removeFromParent();
        this.gems.delete(id);
        this.collected.add(id);
        onTake?.(id);
        n++;
      }
    return n;
  }
  dispose() {
    this.materials.pine.map?.dispose();
    this.gemGeo.dispose();
    this.gemMat.dispose();
    for (const k of this.chunks.keys()) this.drop(k);
    Object.values(this.geometry)
      .flat()
      .forEach((g) => g.dispose());
    Object.values(this.materials).forEach((m) => m.dispose());
  }
}
