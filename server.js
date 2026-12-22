import http from "node:http";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
const server = http.createServer(async (req, res) => {
  if (req.method !== "GET" || req.url !== "/") {
    res.writeHead(404);
    return res.end();
  }
  try {
    const file = await readFile(process.env.GAME_FILE || "Monegi.html");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(file);
  } catch {
    res.writeHead(503);
    res.end("Run npm run build first");
  }
});
const ws = new WebSocketServer({
  server,
  maxPayload: 2048,
  clientTracking: true,
});
const rooms = new Map();
function send(s, data) {
  if (s.readyState === 1 && s.bufferedAmount < 262144)
    s.send(JSON.stringify(data));
}
function broadcast(room, data) {
  for (const s of room.players) send(s, data);
}
ws.on("connection", (s, req) => {
  const origin = req.headers.origin;
  if (
    origin &&
    origin !== "null" &&
    origin !== "http://" + req.headers.host &&
    origin !== process.env.PUBLIC_ORIGIN
  )
    return s.close(1008, "origin");
  let room,
    budget = 80,
    last = Date.now();
  s.on("message", (buf) => {
    try {
      const now = Date.now();
      budget = Math.min(80, budget + (now - last) * 0.03) - 1;
      last = now;
      if (budget < 0) return s.close(1008, "rate");
      const m = JSON.parse(buf.toString());
      if (!room) {
        if (
          m.op !== "join" ||
          typeof m.room !== "string" ||
          !/^[A-Z0-9]{4,12}$/.test(m.room) ||
          typeof m.scene !== "string" ||
          m.scene.length > 32
        )
          throw Error();
        if (!rooms.has(m.room)) {
          if (rooms.size >= 64) return s.close(1008, "full");
          rooms.set(m.room, {
            key: m.room,
            scene: m.scene,
            players: new Set(),
            collected: new Set(),
          });
        }
        const dest = rooms.get(m.room);
        if (dest.scene !== m.scene) return s.close(1008, "scene");
        if (dest.players.size >= 8) return s.close(1008, "full");
        room = dest;
        room.players.add(s);
        s.actor = {
          id: randomUUID(),
          name: String(m.name || "Pilot").slice(0, 18),
          x: 0,
          y: 0,
          z: 0,
        };
        send(s, { op: "welcome", id: s.actor.id, items: [...room.collected] });
        return;
      }
      if (
        m.op === "move" &&
        [m.x, m.y, m.z].every(
          (v) => Number.isFinite(v) && Math.abs(v) <= 200000,
        )
      ) {
        Object.assign(s.actor, { x: m.x, y: m.y, z: m.z });
      } else if (
        m.op === "take" &&
        typeof m.item === "string" &&
        m.item.length <= 90 &&
        room.collected.size < 101000 &&
        !room.collected.has(m.item)
      ) {
        room.collected.add(m.item);
        broadcast(room, { op: "take", item: m.item });
      }
    } catch {
      s.close(1008, "invalid");
    }
  });
  s.on("error", () => s.terminate());
  s.on("close", () => {
    if (room) {
      room.players.delete(s);
      if (!room.players.size) rooms.delete(room.key);
    }
  });
});
setInterval(() => {
  for (let room of rooms.values())
    broadcast(room, {
      op: "frame",
      actors: [...room.players].map((s) => s.actor),
    });
}, 66).unref();
server.listen(
  Number(process.env.PORT ?? 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("Monegi port " + server.address().port),
);
