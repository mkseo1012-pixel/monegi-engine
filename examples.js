import { item } from "./core.js";
export function valley() {
  return [
    item("Rocket", "Comet", {
      role: "Player",
      color: "#ff633c",
      bones: 5,
      light: "day",
      keys: [
        { t: 0, pose: [0, -4] },
        { t: 1, pose: [0, 4] },
        { t: 2, pose: [0, -4] },
      ],
    }),
    ...[
      [-4, -2],
      [0, -6],
      [5, 2],
      [6, -5],
      [-5, 5],
    ].map(([x, z], i) =>
      item("Crystal", "Star " + i, {
        role: "Pickup",
        x,
        z,
        y: -0.6,
        sy: 1.3,
        sx: 1.3,
        sz: 1.3,
        color: "#ffe44d",
      }),
    ),
    ...[
      [-2, -3],
      [0, -3],
      [2, -3],
      [-2, 3],
      [-4, 3],
    ].map(([x, z], i) =>
      item("Box", "Brick " + i, {
        x,
        z,
        y: -0.6,
        sy: 1.75,
        color: "#be7552",
        role: "Breakable",
      }),
    ),
    ...[
      [-6, 0],
      [3, 4],
      [4, -2],
    ].map(([x, z], i) =>
      item("Box", "Block " + i, {
        x,
        z,
        y: -1.2,
        color: "#94afbd",
        role: "Rigid",
      }),
    ),
    ...[
      [-3, -5],
      [4, 0],
    ].map(([x, z], i) =>
      item("Sphere", "Plasma " + i, {
        x,
        z,
        y: -0.55,
        color: "#d72142",
        role: "Hazard",
      }),
    ),
    item("Terrain", "Highlands", {
      seed: 61,
      metal: 0,
      rough: 1,
      y: -2,
      color: "#ffffff",
    }),
  ];
}
export function expedition() {
  const props = Array.from({ length: 12 }, (_, i) => [
    Math.sin(i * 0.7) * 2,
    -10 - i * 30,
    "gem",
    1,
    0,
  ]);
  return [
    item("Rocket", "Pathfinder", {
      role: "Player",
      sx: 0.65,
      sy: 0.65,
      sz: 0.65,
      y: -0.48,
      rx: -18,
      color: "#bc6334",
      surface: "alloy",
      metal: 0.78,
      rough: 0.34,
      light: "day",
      exposure: 0.83,
      region: { radius: 2, density: 44, seed: 61, props },
    }),
  ];
}
