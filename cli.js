import fs from "node:fs";
import { apply, demo, validate } from "./core.js";
// stdout stays machine-readable. The caller chooses where to save the result.
try {
  const [scene, commands] = process.argv.slice(2);
  const read = (file) =>
    JSON.parse(fs.readFileSync(file === "-" ? 0 : file, "utf8"));
  const initial = scene ? validate(read(scene)) : demo;
  console.log(
    JSON.stringify(
      commands ? apply(initial, read(commands)) : initial,
      null,
      2,
    ),
  );
} catch (error) {
  console.error(JSON.stringify({ error: error.message }));
  process.exitCode = 1;
}
