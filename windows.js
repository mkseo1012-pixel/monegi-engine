import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
const source = process.argv[2] || "Monegi.html";
const name = process.argv[2] ? "Monegi-Game" : "Monegi-Engine";
const hash = createHash("sha256")
  .update(readFileSync(source))
  .digest("hex")
  .slice(0, 16);
mkdirSync("dist", { recursive: true });
copyFileSync(source, "dist/payload.html");
writeFileSync("dist/app.rc", '101 RCDATA "payload.html"\n');
execFileSync(
  process.env.ZIG || "zig",
  [
    "cc",
    "-target",
    "x86_64-windows-gnu",
    "-Os",
    "-Wl,--subsystem,windows",
    "-s",
    '-DAPPFILE=L"\\\\' + name + "-" + hash + '.html"',
    "../desktop.c",
    "app.rc",
    "-lshlwapi",
    "-lshell32",
    "-luser32",
    "-o",
    name + ".exe",
  ],
  { cwd: "dist", stdio: "inherit" },
);
