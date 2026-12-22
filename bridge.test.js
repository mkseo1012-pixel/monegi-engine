import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { once } from "node:events";
import { callAgent, target } from "./agent.js";
import { item } from "./core.js";
test(
  "HTTP pairing, scoped model request and rejection of wrong code",
  { timeout: 12000 },
  async (t) => {
    let observed;
    const mock = http.createServer(async (req, res) => {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      observed = JSON.parse(raw);
      res.end(
        JSON.stringify({
          choices: [{ message: { content: '{"changes":{"metal":0.8}}' } }],
        }),
      );
    });
    mock.listen(0, "127.0.0.1");
    await once(mock, "listening");
    t.after(() => mock.close());
    const server = spawn(process.execPath, ["bridge.js"], {
      env: {
        ...process.env,
        MODEL_URL: "http://127.0.0.1:" + mock.address().port,
        MODEL_NAME: "test",
        MODEL_TOKEN: "",
        MONEGI_PORT: "0",
      },
    });
    t.after(() => server.kill());
    const [out] = await once(server.stdout, "data");
    const [url, token] = out.toString().trim().split("\nPairing code: ");
    const c = new AbortController();
    await assert.rejects(
      callAgent(url, "wrong", { op: "ping" }, c.signal),
      /403/,
    );
    assert.equal(
      (await callAgent(url, token, { op: "ping" }, c.signal)).name,
      "Model bridge",
    );
    const selected = target(item("Rocket", "r"), 2);
    const result = await callAgent(
      url,
      token,
      { op: "edit", target: selected, instruction: "금속으로" },
      c.signal,
    );
    assert.deepEqual(result.changes, { metal: 0.8 });
    assert.deepEqual(JSON.parse(observed.messages[1].content).target, selected);
    assert.ok(!JSON.stringify(observed).includes(token));
  },
);
