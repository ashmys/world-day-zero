var fs = require("fs"),
  path = require("path");
var ROOT = path.join(__dirname, "..", "..");
var DIRS = ["core", "data", "game", "ui"];
var BUCKETS = {
  core: "engine: rng, settings, audio, saves, boot",
  data: "static tables: items, mobs, classes, world, icons, pools",
  game: "simulation: world gen, entities, combat, time, actions",
  ui: "render + input + panels: canvas, touch, menus",
};
var FN_DECL = /^function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/;
var FN_ASSIGN = /^([A-Za-z_$][\w$]*)\s*=\s*function\s*\(([^)]*)\)/;
var FN_ARROW = /^([A-Za-z_$][\w$]*)\s*=\s*(?:\(([^)]*)\)|([A-Za-z_$][\w$]*))\s*=>/;
var VAR_DECL = /^var\s+([A-Za-z_$][\w$]*)\s*(?:=[^,;]+)?\s*(,|$)/;
var MULTI_VAR = /^var\s+(.+);?\s*$/;
var METHOD_DECL = /^  ([A-Za-z_$][\w$]*)\s*=\s*function\s*\(([^)]*)\)/;
var files = read_files().map((r) => scan_file(r.rel));
var mode = process.argv[2] || "";

function read_files() {
  var out = [];
  DIRS.forEach((dir) => {
    fs.readdirSync(path.join(ROOT, "scripts", dir)).forEach((f) => {
      if (f.slice(-3) == ".js") out.push({ rel: dir + "/" + f, dir: dir });
    });
  });
  return out;
}

function split_var_parts(body) {
  var parts = [];
  var cur = "";
  var in_str = null;
  for (var idx = 0; idx < body.length; idx++) {
    var ch = body[idx];
    if (in_str) {
      cur += ch;
      if (ch == in_str) in_str = null;
      continue;
    }
    if (ch == '"' || ch == "'") {
      in_str = ch;
      cur += ch;
      continue;
    }
    if (ch == ",") {
      parts.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  parts.push(cur);
  return parts;
}

function scan_file(rel) {
  var src = fs.readFileSync(path.join(ROOT, "scripts", rel), "utf8");
  var lines = src.split("\n");
  var globals = [];
  var funcs = [];
  var methods = [];
  var consts = [];
  var seen_fn = {};
  lines.forEach((line, idx) => {
    var hit = line.match(FN_DECL);
    if (hit && !seen_fn[hit[1]]) {
      seen_fn[hit[1]] = 1;
      funcs.push({ name: hit[1], params: hit[2].trim(), line: idx + 1 });
      return;
    }
    hit = line.match(FN_ASSIGN);
    if (hit && !seen_fn[hit[1]]) {
      seen_fn[hit[1]] = 1;
      funcs.push({ name: hit[1], params: hit[2].trim(), line: idx + 1 });
      return;
    }
    hit = line.match(FN_ARROW);
    if (hit && !seen_fn[hit[1]]) {
      seen_fn[hit[1]] = 1;
      funcs.push({ name: hit[1], params: (hit[2] != null ? hit[2] : hit[3] || "").trim(), line: idx + 1 });
      return;
    }
    hit = line.match(VAR_DECL);
    if (hit) {
      var val = line.slice(line.indexOf(hit[1]) + hit[1].length).trim();
      var bucket = /^["'\[\{]/.test(val) || /^[A-Z0-9_]+$/.test(hit[1]) ? "const" : "var";
      if (bucket == "const") consts.push({ name: hit[1], line: idx + 1 });
      else globals.push({ name: hit[1], line: idx + 1 });
      return;
    }
    hit = line.match(METHOD_DECL);
    if (hit) methods.push({ name: hit[1], params: hit[2].trim(), line: idx + 1 });
  });
  lines.forEach((line, idx) => {
    if (line.indexOf("var ") != 0) return;
    var body = line.slice(4);
    var has_bracket = body.indexOf("[") >= 0 || body.indexOf("{") >= 0;
    var names = [];
    if (has_bracket) {
      var head = body.split("=")[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(head)) names.push({ name: head, val: "bracket" });
    } else {
      split_var_parts(body).forEach((part) => {
        var nm = part.split("=")[0].trim();
        if (!/^[A-Za-z_$][\w$]*$/.test(nm)) return;
        names.push({ name: nm, val: part.slice(part.indexOf("=") + 1).trim() });
      });
    }
    names.forEach((row) => {
      var is_const = /^[A-Z0-9_]+$/.test(row.name) || /^["'\[\{]/.test(row.val);
      var hit_g = globals.some((g) => g.name == row.name);
      var hit_c = consts.some((g) => g.name == row.name);
      if (!hit_g && !hit_c) {
        if (is_const) consts.push({ name: row.name, line: idx + 1 });
        else globals.push({ name: row.name, line: idx + 1 });
      }
    });
  });
  return { rel: rel, dir: dir_of(rel), globals: globals, consts: consts, funcs: funcs, methods: methods, lines: lines.length };
}

function dir_of(rel) {
  return rel.split("/")[0];
}

function name_ok(nm) {
  if (/^[A-Z][A-Z0-9_]*$/.test(nm)) return nm.length >= 2;
  if (/^[a-z][a-z0-9_]*$/.test(nm)) return nm.length >= 2;
  return false;
}

function name_issues(files) {
  var out = [];
  files.forEach((f) => {
    f.funcs.forEach((fn) => {
      if (!name_ok(fn.name)) out.push(f.rel + ":" + fn.line + " function " + fn.name);
    });
    f.globals.forEach((g) => {
      if (!name_ok(g.name)) out.push(f.rel + ":" + g.line + " global " + g.name);
    });
    f.consts.forEach((g) => {
      if (!name_ok(g.name)) out.push(f.rel + ":" + (g.line || "?") + " const " + g.name);
    });
  });
  return out;
}

function fmt_params(params) {
  if (!params) return "()";
  return "(" + params.replace(/\s+/g, " ") + ")";
}

function print_text(files) {
  var total_fn = 0,
    total_gl = 0;
  files.forEach((f) => {
    console.log("");
    console.log("== scripts/" + f.rel + "  (" + f.lines + " lines, " + BUCKETS[f.dir] + ")");
    if (f.consts.length) {
      console.log("  CONSTANTS: " + f.consts.map((g) => g.name).join(", "));
      total_gl += f.consts.length;
    }
    if (f.globals.length) {
      console.log("  GLOBALS:   " + f.globals.map((g) => g.name).join(", "));
      total_gl += f.globals.length;
    }
    if (f.funcs.length) {
      total_fn += f.funcs.length;
      var rows = f.funcs.map((fn) => fn.name + fmt_params(fn.params));
      rows.sort();
      console.log("  FUNCTIONS (" + f.funcs.length + "):");
      rows.forEach((r) => console.log("    " + r));
    }
  });
  console.log("");
  console.log("total: " + files.length + " files, " + total_fn + " functions, " + total_gl + " globals/constants");
}

function print_json(files) {
  var out = files.map((f) => ({
    file: "scripts/" + f.rel,
    lines: f.lines,
    globals: f.globals.map((g) => g.name),
    constants: f.consts.map((g) => g.name),
    functions: f.funcs.map((fn) => ({ name: fn.name, params: fn.params.split(",").map((p) => p.trim()).filter(Boolean) })),
  }));
  console.log(JSON.stringify(out, null, 1));
}

function print_md(files) {
  var out = ["# API map (generated by `node scripts/dev/api_map.js --md`)", ""];
  out.push("Every top-level global, constant and function with its parameters, per file.");
  out.push("Names follow the convention: `UPPER_SNAKE` = constant or shared state object,");
  out.push("`lower_snake` = function or mutable global. One-char names are forbidden.");
  out.push("");
  files.forEach((f) => {
    out.push("## scripts/" + f.rel + " (" + f.lines + " lines)");
    out.push("");
    if (f.consts.length || f.globals.length) {
      out.push("- Globals: " + f.consts.concat(f.globals).map((g) => "`" + g.name + "`").join(", "));
    }
    if (f.funcs.length) {
      out.push("- Functions:");
      f.funcs
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((fn) => out.push("  - `" + fn.name + fmt_params(fn.params) + "`"));
    }
    out.push("");
  });
  console.log(out.join("\n"));
}

if (mode == "--json") {
  print_json(files);
} else if (mode == "--md") {
  print_md(files);
} else if (mode == "--check") {
  var issues = name_issues(files);
  if (issues.length) {
    issues.forEach((i) => console.log("naming: " + i));
    console.log("naming check FAILED: " + issues.length + " issue(s)");
    process.exit(1);
  }
  console.log("naming check ok: every global, constant and function is UPPER_SNAKE or lower_snake, no one-char names");
} else {
  print_text(files);
}
