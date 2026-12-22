import * as T from "three";
export function validateLamp(l) {
  if (
    !l ||
    !["point", "spot"].includes(l.type) ||
    typeof l.color !== "string" ||
    !/^#[a-f0-9]{6}$/i.test(l.color) ||
    !Number.isFinite(l.power) ||
    l.power < 0 ||
    l.power > 1000 ||
    !Number.isFinite(l.range) ||
    l.range < 1 ||
    l.range > 200
  )
    throw Error("광원 값을 확인하세요.");
}
// Fibonacci sphere sampling of local diffuse radiance, projected onto 9 SH terms.
export function bake(origin, objects, sun, samples = 192) {
  const sh = new T.SphericalHarmonics3(),
    basis = [],
    ray = new T.Raycaster(),
    axis = new T.Vector3(),
    normal = new T.Vector3();
  ray.near = 0.05;
  ray.far = 36;
  const incoming = sun.position.clone().sub(sun.target.position).normalize();
  const sky = new T.Color(0xb7d7ff),
    soil = new T.Color(0x807360);
  for (let i = 0; i < samples; i++) {
    const y = 1 - (2 * (i + 0.5)) / samples,
      r = Math.sqrt(1 - y * y),
      a = 2.399963 * i;
    axis.set(r * Math.cos(a), y, r * Math.sin(a));
    ray.set(origin, axis);
    const hit = ray.intersectObjects(objects, false)[0];
    let light;
    if (hit) {
      normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if (normal.dot(axis) > 0) normal.negate();
      const mat = Array.isArray(hit.object.material)
        ? hit.object.material[hit.face.materialIndex]
        : hit.object.material;
      light = mat.color
        .clone()
        .multiply(sun.color)
        .multiplyScalar(
          (0.09 +
            (Math.max(0, normal.dot(incoming)) * sun.intensity) / Math.PI) *
            (1 - (mat.metalness || 0)),
        );
      if (mat.emissive)
        light.add(mat.emissive.clone().multiplyScalar(mat.emissiveIntensity));
    } else
      light = soil
        .clone()
        .lerp(sky, (axis.y + 1) * 0.5)
        .multiplyScalar(0.36);
    T.SphericalHarmonics3.getBasisAt(axis, basis);
    const v = new T.Vector3(light.r, light.g, light.b);
    for (let j = 0; j < 9; j++)
      sh.coefficients[j].addScaledVector(v, (basis[j] * 4 * Math.PI) / samples);
  }
  return sh.toArray();
}
export function lights(scene) {
  const group = new T.Group();
  scene.add(group);
  let spots = [];
  return {
    reset(list, actors) {
      for (const l of group.children) l.dispose?.();
      group.clear();
      spots = [];
      const sh = list[0]?.probe;
      if (sh)
        group.add(
          new T.LightProbe(new T.SphericalHarmonics3().fromArray(sh), 1),
        );
      list.forEach((o, i) => {
        if (!o.lamp) return;
        const { type, color, power, range } = o.lamp,
          light =
            type === "spot"
              ? new T.SpotLight(color, power, range, 0.62, 0.56)
              : new T.PointLight(color, power, range);
        if (light.target) group.add(light.target);
        group.add(light);
        spots.push([light, actors[i]]);
      });
    },
    update() {
      for (const [l, o] of spots) {
        l.visible = o.visible;
        l.position.copy(o.position);
        l.position.y += o.scale.y + 1;
        if (l.target) l.target.position.copy(o.position);
      }
    },
  };
}
