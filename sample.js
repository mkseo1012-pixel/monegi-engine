import { harbor } from "./harbor.js";
import { expedition, valley } from "./examples.js";
import { validate } from "./core.js";
import fs from "node:fs";
const template = fs.readFileSync("Monegi.html", "utf8");
const scene = JSON.stringify(
  validate(
    process.argv.includes("--harbor")
      ? harbor()
      : process.argv.includes("--world")
        ? expedition()
        : valley(),
  ),
).replaceAll("<", "\\u003c");
if (!template.includes(">null</script>")) throw Error("Missing scene marker");
fs.writeFileSync(
  process.argv.includes("--harbor")
    ? "Monegi-Harbor.html"
    : process.argv.includes("--world")
      ? "Monegi-World.html"
      : "Monegi-Game.html",
  template.replace(">null</script>", () => ">" + scene + "</script>"),
);
