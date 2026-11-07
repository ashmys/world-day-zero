// One-time extractor: JS data tables -> JSON for the Godot port.
// Run: node tools/extract_data.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const js = path.join(root, "javascript-project");
const outDir = path.join(root, "Resources", "Data");
fs.mkdirSync(outDir, { recursive: true });

function load(rel) {
  const code = fs.readFileSync(path.join(js, rel), "utf8");
  const fn = new Function(
    "var DATA = {}; var ICON_LIST = [];\n" +
      code +
      "\n;return { DATA: DATA, ICON_LIST: ICON_LIST };",
  );
  return fn();
}

const jobs = [
  ["scripts/data/data_world.js", "world.json", null],
  ["scripts/data/data_mobs.js", "mobs.json", null],
  ["scripts/data/data_items.js", "items.json", null],
  ["scripts/data/data_classes.js", "classes.json", null],
  ["scripts/data/data_story.js", "story.json", null],
  ["scripts/data/data_tree.js", "tree.json", null],
  ["scripts/data/data_names.js", "names.json", null],
  ["scripts/data/data_ach.js", "ach.json", null],
  ["scripts/data/data_glyph.js", "glyph.json", null],
];

for (const [rel, outName, filter] of jobs) {
  const { DATA, ICON_LIST } = load(rel);
  let payload;
  if (outName === "glyph.json") payload = ICON_LIST;
  else payload = filter ? filter(DATA) : DATA;
  const out = path.join(outDir, outName);
  fs.writeFileSync(out, JSON.stringify(payload, null, 1));
  console.log(outName, Object.keys(payload).length, "keys");
}
console.log("done");
