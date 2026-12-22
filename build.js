import { build } from "esbuild";
import fs from "node:fs";
for (const gpu of [false, true]) {
  const js = (
    await build({
      entryPoints: [gpu ? "gpu.js" : "studio.js"],
      bundle: true,
      minify: true,
      write: false,
    })
  ).outputFiles[0].text;
  const read = (p) => fs.readFileSync(p, "utf8");
  fs.writeFileSync(
    gpu ? "Monegi-GPU.html" : "Monegi.html",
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
}
