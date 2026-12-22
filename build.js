import { build } from "esbuild";
import fs from "node:fs";
const js = (
  await build({
    entryPoints: ["studio.js"],
    bundle: true,
    minify: true,
    write: false,
  })
).outputFiles[0].text;
const read = (p) => fs.readFileSync(p, "utf8");
fs.writeFileSync(
  "Monegi.html",
  read("index.html").replace(
    '<script id="bundle">',
    () =>
      '<script id="bundle">/*' +
      read("LICENSE") +
      read("node_modules/three/LICENSE") +
      read("node_modules/cannon-es/LICENSE").replaceAll("*\/", "* /") +
      "*/\n" +
      js.replaceAll(/<\/script/gi, "<\\/script"),
  ),
);
