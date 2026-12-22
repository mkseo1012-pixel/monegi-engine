export const parts = ["도장", "동체", "유리·엔진", "테두리", "발광 링"];
export const fields = [
  "x",
  "y",
  "z",
  "sx",
  "sy",
  "sz",
  "rx",
  "ry",
  "rz",
  "color",
  "metal",
  "rough",
  "depth",
  "pose",
];
export function target(a, part = null) {
  const obj = Object.fromEntries(fields.map((k) => [k, a[k]]));
  if (part !== null) {
    if (a.type !== "Rocket" || !Number.isInteger(part) || !parts[part])
      throw Error("잘못된 부품");
    const [color, metal, rough] = [
      [a.color, a.metal, a.rough],
      ["#f0f1e9", 0.2, 0.32],
      ["#102239", 0.75, 0.16],
      ["#ffc079", 0.85, 0.23],
      ["#68ffff", 0.1, 0.2],
    ][part];
    return {
      id: a.id,
      type: a.type,
      part: parts[part],
      values: { color, metal, rough, ...a.finish?.[part] },
    };
  }
  return { id: a.id, type: a.type, bones: a.bones, values: obj };
}
export function patchFor(a, part, changes) {
  const allowed = target(a, part).values;
  if (
    !changes ||
    typeof changes !== "object" ||
    Array.isArray(changes) ||
    !Object.keys(changes).length
  )
    throw Error("변경할 속성이 없습니다.");
  for (let [k, v] of Object.entries(changes)) {
    if (
      !Object.hasOwn(allowed, k) ||
      (k === "pose" && (!Array.isArray(v) || !a.bones || v.length > a.bones)) ||
      (k === "depth" && a.type !== "Sketch")
    )
      throw Error("허용되지 않는 속성 · " + k);
  }
  if (part === null && a.finish?.[0]) {
    const finish = structuredClone(a.finish);
    for (const k of Object.keys(changes)) delete finish[0][k];
    return { ...changes, finish };
  }
  return part === null
    ? changes
    : { finish: { ...a.finish, [part]: { ...a.finish?.[part], ...changes } } };
}
export function local({ values: v }, text) {
  const patch = {},
    s = text.toLowerCase();
  for (const [pattern, color] of [
    [/빨|붉|red/, "#ed3241"],
    [/파랑|파란|파랗|푸른|blue/, "#2675ff"],
    [/보라|purple/, "#9655ee"],
    [/초록|녹색|green/, "#31c580"],
    [/검정|검은|black/, "#151920"],
    [/흰|하얀|white/, "#ffffff"],
    [/노랑|노란|gold|금색/, "#ffbb23"],
  ])
    if (pattern.test(s)) patch.color = color;
  const hex = s.match(/#[0-9a-f]{6}/);
  if (hex) patch.color = hex[0];
  if (/금속|메탈|metal/.test(s))
    Object.assign(patch, { metal: 0.95, rough: 0.2 });
  if (/유광|반짝/.test(s)) patch.rough = 0.09;
  if (/무광|매트/.test(s)) patch.rough = 0.9;
  const factor = s.match(/([0-9]+(?:\.[0-9]+)?)\s*(배|%|x)/);
  if (factor || /크게|작게|키워|줄여/.test(s)) {
    const down = /줄여|작게|축소/.test(s);
    const n = factor
      ? factor[2] === "%"
        ? 1 + ((down ? -1 : 1) * Number(factor[1])) / 100
        : Number(factor[1])
      : down
        ? 0.8
        : 1.2;
    for (let k of /높이|세로/.test(s)
      ? ["sy"]
      : /너비|가로/.test(s)
        ? ["sx"]
        : ["sx", "sy", "sz"])
      patch[k] = v[k] * n;
  }
  const distance = Number(s.match(/\d+(?:\.\d+)?/)?.[0] || 1);
  for (let [word, key, sign] of [
    ["위로", "y", 1],
    ["아래로", "y", -1],
    ["왼쪽", "x", -1],
    ["오른쪽", "x", 1],
    ["회전", "ry", 1],
  ])
    if (s.includes(word)) patch[key] = v[key] + distance * sign;
  if (!Object.keys(patch).length)
    throw Error("내장 명령 예시 · 파란색으로, 1.5배 크게, 위로 2");
  return patch;
}
export async function callAgent(url, token, body, signal) {
  const u = new URL(url);
  if (
    u.protocol !== "https:" &&
    !(
      u.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)
    )
  )
    throw Error("HTTPS 또는 로컬 주소를 사용하세요.");
  const res = await fetch(u, {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
  });
  if (!res.ok) throw Error("에이전트 응답 " + res.status);
  return res.json();
}
