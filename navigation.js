import { altitude } from "./stream.js";
export function obstacles(list) {
  return list
    .filter((a) => a.role === "Wall")
    .map((a) => {
      const angle = (a.ry * Math.PI) / 180,
        cs = Math.abs(Math.cos(angle)),
        sn = Math.abs(Math.sin(angle));
      return {
        x: a.x,
        z: a.z,
        w: 0.8 * (cs * a.sx + sn * a.sz) + 0.48,
        h: 0.8 * (cs * a.sz + sn * a.sx) + 0.48,
      };
    });
}
export function route(start, end, blocks) {
  const sx = Math.round(start.x),
    sz = Math.round(start.z);
  const dx = end.x - sx,
    dz = end.z - sz,
    span = Math.max(1, Math.hypot(dx, dz) / 35);
  const tx = Math.round(sx + dx / span),
    tz = Math.round(sz + dz / span);
  const dist = (x, z) => Math.abs(tx - x) + Math.abs(tz - z);
  const key = (x, z) => x + "," + z;
  const startNode = { x: sx, z: sz, cost: 0, f: dist(sx, sz) },
    open = [startNode],
    cost = new Map([[key(sx, sz), 0]]);
  let best = startNode;
  for (let steps = 0; open.length && steps < 1400; steps++) {
    let idx = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f <= open[idx].f) idx = i;
    const cur = open.splice(idx, 1)[0];
    if (dist(cur.x, cur.z) < dist(best.x, best.z)) best = cur;
    if (cur.x === tx && cur.z === tz) break;
    for (let [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = cur.x + a,
        z = cur.z + b,
        k = key(x, z),
        g = cur.cost + 1;
      if (
        g >= (cost.get(k) ?? Infinity) ||
        blocks.some((o) => Math.abs(x - o.x) < o.w && Math.abs(z - o.z) < o.h)
      )
        continue;
      cost.set(k, g);
      open.push({ x, z, cost: g, f: g + dist(x, z), prev: cur });
    }
  }
  const result = [];
  while (best.prev) {
    result.unshift([best.x, best.z]);
    best = best.prev;
  }
  return result;
}
export function crowd(list, actors) {
  const walls = obstacles(list),
    group = [];
  list.forEach((a, i) => {
    if (a.behavior && a.behavior !== "idle" && a.role === "Prop")
      group.push({ a, o: actors[i], path: [], timer: 0, side: 1 });
  });
  return (player, dt) => {
    for (const npc of group) {
      const { a, o } = npc,
        p = o.position,
        dist = p.distanceTo(player.position);
      if (dist > 110) continue;
      npc.timer -= dt;
      if (npc.timer <= 0) {
        const patrol = { x: a.x + npc.side * 6, z: a.z };
        if (Math.hypot(patrol.x - p.x, patrol.z - p.z) < 1) npc.side *= -1;
        let goal =
          a.behavior === "follow"
            ? player.position
            : a.behavior === "flee" && dist < 12
              ? {
                  x: p.x + (p.x - player.position.x) * 1.8,
                  z: p.z + (p.z - player.position.z) * 1.8,
                }
              : patrol;
        npc.path = route(p, goal, walls);
        npc.timer = 0.7 + Math.random() * 0.25;
      }
      if (!npc.path.length || (a.behavior === "follow" && dist < 2)) continue;
      const [x, z] = npc.path[0],
        dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz),
        k = Math.min(1, (dt * (a.speed || 3)) / Math.max(0.001, d));
      p.x += dx * k;
      p.z += dz * k;
      o.rotation.y = Math.atan2(dx, dz);
      if (list[0].region) p.y = a.y + altitude(p.x, p.z, list[0].region) + 2;
      if (d < 0.15 || k === 1) npc.path.shift();
    }
  };
}
