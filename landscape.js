import * as T from "three";
const mix = T.MathUtils.lerp,
  smooth = (t) => t * t * (3 - 2 * t);
function noise(x, z, seed) {
  const X = Math.floor(x),
    Z = Math.floor(z),
    u = smooth(x - X),
    v = smooth(z - Z);
  function hash(i, j) {
    let n = Math.imul(i, 1597334677) ^ Math.imul(j, 3812015801) ^ seed;
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  return mix(
    mix(hash(X, Z), hash(X + 1, Z), u),
    mix(hash(X, Z + 1), hash(X + 1, Z + 1), u),
    v,
  );
}
export function height(x, z, seed) {
  let h = 0,
    amp = 12,
    f = 0.042;
  for (let i = 0; i < 6; i++) {
    h += amp * (1 - Math.abs(2 * noise(x * f, z * f, seed + i) - 1));
    amp *= 0.46;
    f *= 2.06;
  }
  return (
    smooth(T.MathUtils.clamp((Math.hypot(x, z) - 10) / 26, 0, 1)) * (h - 4)
  );
}
export function terrain(seed = 42) {
  const g = new T.PlaneGeometry(256, 256, 320, 320).rotateX(-Math.PI / 2);
  const pos = g.attributes.position,
    colors = [];
  const grass = new T.Color("#739575"),
    stone = new T.Color("#596375"),
    ice = new T.Color("#eeeef8");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = height(x, z, seed);
    pos.setY(i, h);
    const c = grass
      .clone()
      .lerp(stone, T.MathUtils.smoothstep(h, 2, 8))
      .lerp(ice, T.MathUtils.smoothstep(h, 10, 14));
    c.multiplyScalar(0.7 + 0.45 * noise(x, z, seed));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
