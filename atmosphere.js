import * as T from "three";
export const defaults = {
  hour: 16,
  cycle: 0,
  weather: "clear",
  water: false,
  level: -2.6,
};
export function validateSky(s) {
  if (
    !s ||
    !["clear", "mist", "rain", "snow"].includes(s.weather) ||
    typeof s.water !== "boolean" ||
    !["hour", "cycle", "level"].every((k) => Number.isFinite(s[k])) ||
    s.hour < 0 ||
    s.hour > 24 ||
    s.cycle < 0 ||
    s.cycle > 3600 ||
    Math.abs(s.level) > 100
  )
    throw Error("환경 값을 확인하세요.");
}
export function daylight(hour) {
  return T.MathUtils.smoothstep(
    Math.sin(((hour - 6) * Math.PI) / 12),
    -0.14,
    0.46,
  );
}
export function waves(x, z, t) {
  return (
    0.085 * Math.sin(0.7 * x + 0.25 * z + t * 1.1) +
    0.055 * Math.sin(0.4 * x - 0.8 * z + 1.4 * t) +
    0.024 * Math.sin(1.6 * z + 0.4 * x - t * 2)
  );
}
function cloudMap() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d");
  let seed = 79;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 180; i++) {
    const x = rnd() * 360 + 76,
      y = 116 - rnd() * 62 * Math.sin(((x - 76) * Math.PI) / 360),
      r = 15 + 45 * rnd();
    let g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,.23)");
    g.addColorStop(1, "rgba(220,231,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  return new T.CanvasTexture(c);
}
export class Atmosphere {
  constructor(scene, sun, fill) {
    this.scene = scene;
    this.sun = sun;
    this.fill = fill;
    this.group = new T.Group();
    scene.add(this.group);
    this.ocean = new T.Mesh(
      new T.PlaneGeometry(240, 240, 144, 144).rotateX(-Math.PI / 2),
      new T.MeshPhysicalMaterial({
        color: 0x186374,
        metalness: 0.24,
        roughness: 0.18,
        clearcoat: 1,
        transparent: true,
        opacity: 0.82,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ocean.receiveShadow = true;
    this.clouds = new T.Group();
    const material = new T.SpriteMaterial({
      map: cloudMap(),
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    for (let i = 0; i < 24; i++) {
      const s = new T.Sprite(material),
        a = i * 2.4;
      s.scale.set(88 + (i % 5) * 10, 32, 1);
      s.position.set(Math.sin(a) * 143, 19 + 13 * (i % 5), Math.cos(a) * 143);
      this.clouds.add(s);
    }
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: 3600 }, () => Math.random() * 34 - 17),
        3,
      ),
    );
    this.drops = new T.Points(
      g,
      new T.PointsMaterial({
        transparent: true,
        opacity: 0.7,
        color: 0xdaebff,
      }),
    );
    this.group.add(this.ocean, this.clouds, this.drops);
    this.group.visible = false;
  }
  configure(s, hdr, range) {
    this.s = s;
    this.hdr = hdr;
    this.clock = s?.hour || 0;
    this.group.visible = !!s;
    if (!s) return;
    this.ocean.visible = s.water;
    this.clouds.visible = !hdr;
    this.drops.visible = ["rain", "snow"].includes(s.weather);
    this.drops.material.size = s.weather === "snow" ? 0.09 : 0.038;
    this.scene.fog = new T.FogExp2(
      0xffffff,
      s.weather === "mist"
        ? 0.047
        : s.weather === "clear"
          ? 1.5 / range
          : 2.4 / range,
    );
    this.color = new T.Color();
    if (!hdr) this.scene.background = this.color;
  }
  frame(p, t, dt) {
    const s = this.s;
    if (!s) return;
    if (s.cycle) this.clock = (this.clock + (24 * dt) / s.cycle) % 24;
    const a = ((this.clock - 6) * Math.PI) / 12,
      d = daylight(this.clock),
      warm = 1 - Math.min(1, Math.abs(Math.sin(a)) * 2.1);
    this.color
      .set(0x09162f)
      .lerp(new T.Color(0x99cbec), d)
      .lerp(new T.Color(0xff9966), warm * 0.75);
    if (s.weather !== "clear") this.color.lerp(new T.Color(0x788b9c), 0.52);
    this.scene.fog.color.copy(this.color);
    this.sun.position
      .set(Math.cos(a) * 26, Math.max(4, Math.abs(Math.sin(a)) * 27), 9)
      .add(p);
    this.sun.target.position.copy(p);
    this.sun.color
      .set(0x739be6)
      .lerp(new T.Color(0xfff4df), d)
      .lerp(new T.Color(0xff9155), warm);
    this.sun.intensity = (0.3 + 3 * d) * (s.weather === "clear" ? 1 : 0.48);
    this.fill.intensity = 0.14 + d * 0.64;
    this.scene.environmentIntensity = 0.1 + d * 0.62;
    this.clouds.position.copy(p);
    this.clouds.rotation.y = t * 0.008;
    this.clouds.children[0].material.color
      .copy(this.color)
      .lerp(new T.Color(0xffffff), 0.28 * d);
    if (this.ocean.visible) {
      const o = this.ocean,
        pos = o.geometry.attributes.position;
      o.position.set(Math.round(p.x / 5) * 5, s.level, Math.round(p.z / 5) * 5);
      for (let i = 0; i < pos.count; i++)
        pos.setY(
          i,
          waves(pos.getX(i) + o.position.x, pos.getZ(i) + o.position.z, t),
        );
      pos.needsUpdate = true;
      o.geometry.computeVertexNormals();
    }
    if (this.drops.visible) {
      this.drops.position.copy(p);
      const pos = this.drops.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * (s.weather === "rain" ? 19 : 2.5);
        pos.setY(i, y < -14 ? 16 : y);
        pos.setX(i, ((pos.getX(i) + 17 + dt * 1.1) % 34) - 17);
      }
      pos.needsUpdate = true;
    }
  }
}
