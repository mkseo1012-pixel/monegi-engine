import { valley } from "./examples.js";
import { validate } from "./core.js";
import fs from "node:fs";
const template = fs.readFileSync("Monegi.html", "utf8");
const scene = JSON.stringify(validate(valley())).replaceAll("<", "\\u003c");
if (!template.includes(">null</script>")) throw Error("Missing scene marker");
fs.writeFileSync(
  "Monegi-Game.html",
  template.replace(">null</script>", () => ">" + scene + "</script>"),
);
