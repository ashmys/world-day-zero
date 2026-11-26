var fs = require("fs"),
  path = require("path");
var root = path.join(__dirname, "..", "..");
var dirs = ["core", "data", "game", "ui"];
var bad = 0;
var files = 0;

dirs.forEach((dir) => {
  fs.readdirSync(path.join(root, "scripts", dir)).forEach((file) => {
    if (file.slice(-3) != ".js") return;
    files++;
    var lines = fs.readFileSync(path.join(root, "scripts", dir, file), "utf8").split("\n");
    var seen_fn = false;
    var globals_after_fn = [];
    lines.forEach((line, idx) => {
      var mt = line.match(/^(var|let|const)\s+([A-Za-z_$][\w$]*)\s*=/);
      if (mt) {
        var name = mt[2];
        if (name == name.toUpperCase() && seen_fn) globals_after_fn.push(name + " (line " + (idx + 1) + ")");
      }
      if (/^(function\s|var\s+[A-Za-z_$][\w$]*\s*=\s*function|var\s+[A-Za-z_$][\w$]*\s*=\s*\()/.test(line)) seen_fn = true;
    });
    if (globals_after_fn.length) {
      bad++;
      console.log("[globals_check] " + dir + "/" + file + ": globals declared after functions -> " + globals_after_fn.join(", "));
    }
  });
});
console.log("[globals_check] " + files + " files checked, " + bad + " file(s) with late globals");
process.exit(bad ? 1 : 0);
