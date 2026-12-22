import { item, validate } from "./core.js";
import { construct } from "./construction.js";
export function harbor() {
  const region = {
    radius: 2,
    seed: 12,
    density: 21,
    stamps: [
      [13, 0, 18, -5, "level"],
      [14, -24, 17, -6, "level"],
      [8, -49, 13, -5, "level"],
      [-9, -15, 10, -2, "level"],
    ],
    props: [
      [0, -6, "gem", 1, 0],
      [0, -16, "gem", 1, 0],
      [-2, -27, "gem", 1, 0],
      [0, -36, "gem", 1, 0],
      [-1, -52, "gem", 1, 0],
    ],
  };
  const a = item("Rocket", "Aurora", {
    role: "Player",
    sx: 0.6,
    sy: 0.6,
    sz: 0.6,
    rx: -12,
    y: -0.5,
    color: "#e85c29",
    metal: 0.5,
    rough: 0.28,
    surface: "alloy",
    light: "dusk",
    exposure: 1.15,
    region,
    sky: {
      hour: 17.25,
      cycle: 240,
      weather: "snow",
      water: true,
      level: -2.36,
    },
    rules: [
      {
        event: "start",
        n: 0,
        action: "message",
        value:
          "등대 항구  ·  성문을 지나 황금 수정 5개를 모으세요  ·  WASD / 드래그",
      },
      {
        event: "score",
        n: 3,
        action: "message",
        value: "남은 수정 2개  ·  왼쪽 Shift로 가속",
      },
    ],
  });
  let list = [
    a,
    item("Human", "Scout", {
      behavior: "patrol",
      x: -6,
      z: -9,
      speed: 1.3,
      y: -0.25,
      sx: 0.85,
      sy: 0.85,
      sz: 0.85,
      color: "#47b7bc",
      human: true,
      bones: 15,
      pose: [0, 0, 0, 63, 12, 0, -63, -12],
      keys: [
        { t: 0, pose: [0, 0, 0, 64, 0, 0, -70, 0, 0, 18, 0, 0, -18] },
        { t: 0.45, pose: [0, 0, 0, 70, 0, 0, -64, 0, 0, -18, 0, 0, 18] },
        { t: 0.9, pose: [0, 0, 0, 64, 0, 0, -70, 0, 0, 18, 0, 0, -18] },
      ],
    }),
  ];
  for (const [kind, x, z] of [
    ["gate", 0, -12],
    ["house", -8, -5],
    ["tower", -6, -13],
    ["house", -9, -21],
    ["tower", 6, -33],
    ["gate", 0, -44],
    ["tower", -6, -47],
  ])
    list = construct(list, kind, x, z);
  for (const z of [-12, -44])
    for (const x of [-2, 2])
      list.push(
        item("Sphere", "Beacon " + x + " " + z, {
          x,
          z,
          y: 2.65,
          sx: 0.25,
          sy: 0.35,
          sz: 0.25,
          color: "#ffe3aa",
          lamp: { type: "point", power: 42, color: "#ffad53", range: 9 },
        }),
      );
  return validate(list);
}
