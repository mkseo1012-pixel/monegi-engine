import * as C from "cannon-es";
import * as T from "three";
export function simulation(list, objects, scene) {
  const world = new C.World({ gravity: new C.Vec3(0, -12, 0) });
  world.defaultContactMaterial.friction = 0.42;
  const floor = new C.Body({ mass: 0, shape: new C.Plane() });
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  floor.position.y = -2;
  world.addBody(floor);
  const pairs = [],
    broken = new Set(),
    debris = [],
    geo = new T.BoxGeometry(1, 1, 1);
  let pilot;
  function bind(o, half, mass, sphere = false) {
    const shape = sphere
      ? new C.Sphere(Math.max(half.x, half.y, half.z))
      : new C.Box(new C.Vec3(half.x, half.y, half.z));
    const b = new C.Body({ mass, shape });
    b.position.copy(o.position);
    b.quaternion.copy(o.quaternion);
    world.addBody(b);
    pairs.push([o, b]);
    return b;
  }
  list.forEach((a, i) => {
    if (!["Player", "Wall", "Rigid", "Breakable"].includes(a.role)) return;
    const o = objects[i],
      half = o.geometry.boundingBox
        .getSize(new T.Vector3())
        .multiply(o.scale)
        .multiplyScalar(0.5)
        .max(new T.Vector3(0.02, 0.02, 0.02));
    if (a.role === "Player") half.set(0.55 * a.sx, 0.55 * a.sy, 0.55 * a.sz);
    const b = bind(
      o,
      half,
      a.role === "Rigid" ? 1 : a.role === "Player" ? 6 : 0,
      a.role === "Player" || a.type === "Sphere",
    );
    if (a.role === "Wall" && list[0]?.region) {
      b.position.y = list.find((a) => a.role === "Player")?.y ?? 0;
      pairs.pop();
    }
    if (a.role === "Player") {
      pilot = b;
      b.linearFactor.set(1, 0, 1);
      b.fixedRotation = true;
      b.updateMassProperties();
    }
    if (a.role === "Breakable")
      b.addEventListener("collide", (e) => {
        if (Math.abs(e.contact.getImpactVelocityAlongNormal()) > 1.5)
          broken.add({ o, b, half, a });
      });
  });
  function step(dt, dx, dz) {
    pilot.velocity.set(dx, 0, dz);
    world.step(1 / 60, dt, 5);
    for (let { o, b, half, a } of broken) {
      if (!o.visible) continue;
      o.visible = false;
      world.removeBody(b);
      if (debris.length >= 256) continue;
      for (let x of [-1, 1])
        for (let y of [-1, 1])
          for (let z of [-1, 1]) {
            const shard = new T.Mesh(
              geo,
              new T.MeshStandardMaterial({ color: a.color }),
            );
            shard.castShadow = true;
            shard.scale.copy(half).multiplyScalar(0.92);
            shard.position
              .set((x * half.x) / 2, (y * half.y) / 2, (z * half.z) / 2)
              .applyQuaternion(o.quaternion)
              .add(o.position);
            shard.quaternion.copy(o.quaternion);
            scene.add(shard);
            debris.push(shard);
            const piece = bind(
              shard,
              shard.scale.clone().multiplyScalar(0.5),
              0.16,
            );
            piece.velocity.set(x * 1.7, 3 + y, z * 1.7);
            piece.angularVelocity.set(z * 3, x * 2, y * 3);
          }
    }
    broken.clear();
    for (let [o, b] of pairs) {
      o.position.copy(b.position);
      o.quaternion.copy(b.quaternion);
    }
  }
  return {
    step,
    dispose() {
      for (let o of debris) {
        scene.remove(o);
        o.material.dispose();
      }
      geo.dispose();
    },
  };
}
