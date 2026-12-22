// Local agent adapter. Keep provider credentials in this process.
import http from "node:http";
import { randomBytes } from "node:crypto";
import { local } from "./agent.js";
const token = randomBytes(18).toString("hex");
const { MODEL_URL, MODEL_NAME, MODEL_TOKEN } = process.env;
const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Content-Type", "application/json");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  if (
    req.method !== "POST" ||
    req.url !== "/agent" ||
    req.headers.authorization !== "Bearer " + token
  ) {
    res.writeHead(403);
    return res.end("{}");
  }
  try {
    let data = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      data += chunk;
      if (data.length > 16384) throw Error();
    }
    const { op, target, instruction } = JSON.parse(data);
    if (op === "ping")
      return res.end(
        JSON.stringify({ name: MODEL_URL ? "Model bridge" : "Local bridge" }),
      );
    if (op !== "edit" || typeof instruction !== "string") throw Error();
    let changes;
    if (MODEL_URL) {
      const upstream = await fetch(MODEL_URL, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(55000),
        headers: {
          "Content-Type": "application/json",
          ...(MODEL_TOKEN ? { Authorization: "Bearer " + MODEL_TOKEN } : {}),
        },
        body: JSON.stringify({
          model: MODEL_NAME,
          stream: false,
          messages: [
            {
              role: "system",
              content:
                'Return only JSON {"changes":{...}} for the selected 3D object. Only change requested fields present in target.values. RGB #rrggbb, metal and rough 0-1, scale 0.02-20, rotations in degrees, pose array of bone angles. If impossible return {"changes":{}}.',
            },
            { role: "user", content: JSON.stringify({ target, instruction }) },
          ],
        }),
      });
      if (!upstream.ok) throw Error();
      changes = JSON.parse(
        (await upstream.json()).choices[0].message.content,
      ).changes;
    } else changes = local(target, instruction);
    res.end(JSON.stringify({ changes }));
  } catch {
    res.writeHead(422);
    res.end("{}");
  }
});
server.listen(Number(process.env.MONEGI_PORT ?? 4973), "127.0.0.1", () =>
  console.log(
    "http://127.0.0.1:" +
      server.address().port +
      "/agent\nPairing code: " +
      token,
  ),
);
