import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";
test(
  "two clients share movement, deduplicate claims and restore room state",
  { timeout: 10000 },
  async (t) => {
    const proc = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "0", HOST: "127.0.0.1" },
    });
    t.after(() => proc.kill());
    const [data] = await once(proc.stdout, "data"),
      url = "ws://127.0.0.1:" + data.toString().trim().split(" ").pop();
    async function join() {
      const s = new WebSocket(url);
      t.after(() => s.terminate());
      const msgs = [];
      s.on("message", (v) => msgs.push(JSON.parse(v)));
      await once(s, "open");
      s.send(JSON.stringify({ op: "join", room: "TEST", scene: "one" }));
      await once(s, "message");
      return { s, msgs };
    }
    const a = await join(),
      b = await join();
    a.s.send(JSON.stringify({ op: "move", x: 3, y: 0, z: 5 }));
    for (const c of [a, b])
      c.s.send(JSON.stringify({ op: "take", item: "box" }));
    while (
      !b.msgs.some((m) => m.actors?.some((v) => v.x === 3)) ||
      !b.msgs.some((m) => m.op === "take")
    )
      await once(b.s, "message");
    assert.equal(b.msgs.filter((m) => m.op === "take").length, 1);
    const c = await join();
    assert.deepEqual(c.msgs[0].items, ["box"]);
  },
);
