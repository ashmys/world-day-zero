const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..", "scripts");
const test_root = path.join(__dirname, "..", "..", "tests");
let bad = 0;
let indent_bad = 0;

function list_js(dir, out) {
  fs.readdirSync(dir).forEach((f) => {
    const p = path.join(dir, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) list_js(p, out);
    else if (f.endsWith(".js")) out.push(p);
  });
  return out;
}

function check_indent(f, src) {
  const lines = src.split("\n");
  lines.forEach((line, idx) => {
    if (/^\t/.test(line)) {
      console.log(path.relative(path.join(root, ".."), f) + ":" + (idx + 1) + ": tab in indent (2 spaces only)");
      indent_bad++;
      return;
    }
    const lead = line.match(/^ +/);
    if (lead && lead[0].length % 2 != 0) {
      console.log(path.relative(path.join(root, ".."), f) + ":" + (idx + 1) + ": indent not a multiple of 2 spaces");
      indent_bad++;
    }
  });
}

list_js(root, []).filter((f) => f.indexOf("name_check") < 0 && f.indexOf("rename_globals") < 0).forEach((f) => {
  const src = fs.readFileSync(f, "utf8");
  check_indent(f, src);
  const re = /\b(?:var|let|const)\s+([a-zA-Z_$])(?![a-zA-Z0-9_$])/g;
  let m;
  while ((m = re.exec(src))) {
    console.log(path.relative(root, f) + ": 1-char name '" + m[1] + "'");
    bad++;
  }
});
list_js(test_root, []).forEach((f) => {
  const src = fs.readFileSync(f, "utf8");
  check_indent(f, src);
});
console.log(bad ? "naming check FAILED: " + bad : "naming check ok: no 1-char variables");
console.log(indent_bad ? "indent check FAILED: " + indent_bad + " lines (2-space indent only, no tabs)" : "indent check ok: 2-space indent everywhere");
process.exitCode = bad || indent_bad ? 1 : 0;
