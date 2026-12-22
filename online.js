import * as T from "three";
export function identity(list) {
  const data = JSON.stringify(list);
  let id = 0;
  for (let i = 0; i < data.length; i++)
    id = (Math.imul(31, id) + data.charCodeAt(i)) | 0;
  return data.length + "-" + id;
}
export function connect(world, url, room, name, list, receive, status) {
  const socket = new WebSocket(url),
    others = new Map();
  let id,
    last = 0;
  function remove(key) {
    const o = others.get(key);
    world.remove(o);
    o.geometry.dispose();
    o.material.dispose();
    others.delete(key);
  }
  socket.onopen = () =>
    socket.send(
      JSON.stringify({ op: "join", room, name, scene: identity(list) }),
    );
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.op === "welcome") {
      id = m.id;
      m.items.forEach(receive);
    }
    if (m.op === "take") receive(m.item);
    if (m.op !== "frame" || !id) return;
    status(
      room +
        " · " +
        m.actors.length +
        "/8 · " +
        m.actors.map((a) => a.name).join(" / "),
    );
    for (const key of others.keys())
      if (!m.actors.some((a) => a.id === key)) remove(key);
    for (const a of m.actors) {
      if (a.id === id) continue;
      if (!others.has(a.id)) {
        const o = new T.Mesh(
          new T.CapsuleGeometry(0.45, 1, 6, 14),
          new T.MeshStandardMaterial({ color: 0x35c9ef, emissive: 0x126483 }),
        );
        o.castShadow = true;
        o.position.set(a.x, a.y, a.z);
        world.add(o);
        others.set(a.id, o);
      }
      others.get(a.id).userData.to = new T.Vector3(a.x, a.y, a.z);
    }
  };
  socket.onclose = (e) => {
    for (const k of others.keys()) remove(k);
    status(
      e.reason === "scene"
        ? "같은 장면을 여세요"
        : e.reason === "full"
          ? "방 정원 초과"
          : "서버 연결 종료",
    );
  };
  return {
    tick(t, p) {
      if (id && socket.readyState === 1 && t - last > 0.065) {
        socket.send(JSON.stringify({ op: "move", x: p.x, y: p.y, z: p.z }));
        last = t;
      }
      for (const o of others.values()) o.position.lerp(o.userData.to, 0.26);
    },
    take(item) {
      if (id && socket.readyState === 1)
        socket.send(JSON.stringify({ op: "take", item }));
    },
    close() {
      socket.onclose = null;
      socket.onmessage = null;
      socket.close();
      for (const k of others.keys()) remove(k);
    },
  };
}
