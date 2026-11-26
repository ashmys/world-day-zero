var fs = require("fs"),
  path = require("path"),
  cp = require("child_process");
var root = path.join(__dirname, "..");
var CATS = ["core", "world", "travel", "store", "regression", "bot", "all"];
var wanted = process.argv.slice(2).filter((arg) => CATS.indexOf(arg.replace("cat:", "")) >= 0);
var fails = 0;

if (wanted.indexOf("all") >= 0) wanted = ["all"];
if (!wanted.length) wanted = ["default"];
wanted.forEach((cat) => {
  var arg = "cat:" + cat;
  if (cat == "all") arg = "all";
  if (cat == "default") arg = "";
  console.log("=== category: " + cat + " ===");
  try {
    var out = cp.execSync("node " + path.join(__dirname, "runner.js") + " " + arg, {
      cwd: root,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 420000,
    });
    console.log(out.trim().split("\n").slice(-3).join("\n"));
  } catch (err) {
    fails++;
    console.log((err.stdout || "").trim().split("\n").slice(-12).join("\n"));
    console.log("[run] category FAILED: " + cat);
  }
});
console.log(
  "[run] categories done: " +
    wanted.join(", ") +
    (fails ? " — " + fails + " FAILED" : " — all ok") +
    " (default = everything except bot; use `node tests/run.js all` to include bot)",
);
process.exit(fails ? 1 : 0);
