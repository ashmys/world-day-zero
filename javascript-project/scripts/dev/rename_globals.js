const fs = require("fs");
const path = require("path");
const acorn = require("/home/z/.npm-global/lib/node_modules/acorn");
const root = process.argv[2] || path.join(__dirname, "..", "..", "scripts");
const PAIR_LIST = [
  ["S", "STATE"],
  ["W", "WORLD"],
];
let total = 0;

function list_js(dir, out) {
  fs.readdirSync(dir).forEach((f) => {
    const p = path.join(dir, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) list_js(p, out);
    else if (f.endsWith(".js")) out.push(p);
  });
  return out;
}

function rename_global(file, old_name, new_name) {
  const src = fs.readFileSync(file, "utf8");
  let ast;
  try {
    ast = acorn.parse(src, { ecmaVersion: 2022, allowReturnOutsideFunction: true });
  } catch (err) {
    console.log("PARSE FAIL", file, err.message);
    return 0;
  }
  const scopes = new Map();
  function is_scope_node(node) {
    return (
      node.type == "FunctionDeclaration" ||
      node.type == "FunctionExpression" ||
      node.type == "ArrowFunctionExpression" ||
      node.type == "CatchClause" ||
      node.type == "Program"
    );
  }
  function collect_pattern_names(pat, out) {
    if (!pat) return;
    if (pat.type == "Identifier") out.push(pat);
    else if (pat.type == "AssignmentPattern") collect_pattern_names(pat.left, out);
    else if (pat.type == "RestElement") collect_pattern_names(pat.argument, out);
    else if (pat.type == "ObjectPattern")
      pat.properties.forEach((pr) => collect_pattern_names(pr.value || pr.argument, out));
    else if (pat.type == "ArrayPattern") pat.elements.forEach((e2) => collect_pattern_names(e2, out));
  }
  function pass_a(node) {
    if (!node || typeof node.type != "string") return;
    if (is_scope_node(node)) {
      const sc = { names: new Set() };
      scopes.set(node, sc);
      if (node.type == "Program") {
        node.body.forEach((st) => {
          if (st.type == "VariableDeclaration")
            st.declarations.forEach((decl) => {
              const ids = [];
              collect_pattern_names(decl.id, ids);
              ids.forEach((id) => sc.names.add(id.name));
            });
          if (st.type == "FunctionDeclaration" && st.id) sc.names.add(st.id.name);
        });
      }
      (node.params || []).forEach((prm) => {
        const ids = [];
        collect_pattern_names(prm, ids);
        ids.forEach((id) => sc.names.add(id.name));
      });
      if (node.type == "CatchClause" && node.param) {
        const ids = [];
        collect_pattern_names(node.param, ids);
        ids.forEach((id) => sc.names.add(id.name));
      }
      if (node.type == "FunctionDeclaration" && node.id) sc.names.add(node.id.name);
    }
    if (node.type == "VariableDeclaration") {
      const sc = scopes.get(nearest_scope());
    }
    for (const key of Object.keys(node)) {
      if (key == "loc" || key == "range") continue;
      const val = node[key];
      if (Array.isArray(val)) val.forEach((v) => pass_a(v));
      else if (val && typeof val.type == "string") pass_a(val);
    }
  }
  const scope_chain = [];
  function nearest_scope() {
    return scope_chain[scope_chain.length - 1];
  }
  function pass_b(node, parent, parent_key) {
    if (!node || typeof node.type != "string") return;
    let pushed = false;
    if (is_scope_node(node)) {
      scope_chain.push(scopes.get(node));
      pushed = true;
    }
    if (node.type == "VariableDeclaration" || node.type == "FunctionDeclaration") {
      const sc = scope_chain[scope_chain.length - 1];
      if (node.type == "VariableDeclaration" && sc) {
        node.declarations.forEach((decl) => {
          const ids = [];
          collect_pattern_names(decl.id, ids);
          ids.forEach((id) => sc.names.add(id.name));
        });
      }
      if (node.type == "FunctionDeclaration" && node.id) sc.names.add(node.id.name);
    }
    if (node.type == "Identifier" && parent && node.name == old_name) {
      let skip = false;
      if (parent.type == "MemberExpression" && parent.property === node && !parent.computed)
        skip = true;
      if (parent.type == "Property" && parent.key === node && !parent.computed && !parent.shorthand)
        skip = true;
      if (
        parent.type == "VariableDeclarator" &&
        parent.id === node &&
        scope_chain.length > 1
      )
        skip = true;
      if (parent.type == "LabeledStatement" || parent.type == "BreakStatement" || parent.type == "ContinueStatement")
        skip = true;
      let is_local = false;
      for (const sc of scope_chain) if (sc.names.has(node.name)) is_local = true;
      if (!skip && !is_local) {
        const shorthand = parent.type == "Property" && parent.shorthand && parent.value === node;
        edits.push({ start: node.start, end: node.end, text: shorthand ? new_name + ": " + new_name : new_name });
      }
    }
    for (const key of Object.keys(node)) {
      if (key == "loc" || key == "range") continue;
      const val = node[key];
      if (Array.isArray(val)) val.forEach((v) => pass_b(v, node, key));
      else if (val && typeof val.type == "string") pass_b(val, node, key);
    }
    if (pushed) scope_chain.pop();
  }
  const edits = [];
  pass_a(ast);
  pass_b(ast, null, null);
  edits.sort((a, b) => b.start - a.start);
  let out = src;
  let last = Infinity;
  for (const ed of edits) {
    if (ed.start >= last) continue;
    out = out.slice(0, ed.start) + ed.text + out.slice(ed.end);
    last = ed.start;
  }
  if (out != src) fs.writeFileSync(file, out);
  return edits.length;
}

list_js(root, []).forEach((f) => {
  let n = 0;
  PAIR_LIST.forEach((pair_item) => {
    n += rename_global(f, pair_item[0], pair_item[1]);
  });
  if (n) {
    console.log(String(n).padStart(5), f);
    total += n;
  }
});
console.log("global renames:", total);
