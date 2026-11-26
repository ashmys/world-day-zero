var T = {
  pass: 0,
  fail: 0,
  fails: [],
  cat: "",
  slabel: "",
  seed: "",
  cur: "",
  by_cat: {},
  order: [],
};
var SOPTS = {
  mode: "normal",
  size: 3,
  permadeath: false,
  endless: false,
  npcs_on: true,
  origin: "reborn",
  cls: "sword",
  race: "human",
  seed: "sys-seed-1",
  dials: { mob: 1, loot: 1, danger: 1 },
  flavor: { fan: 2, grim: 2, sys: 2 },
  spawn: "town",
};

function suite(cat, label) {
  T.cat = cat;
  T.slabel = label;
  T.cur = "";
  T.seed = "";
  if (!T.by_cat[cat]) {
    T.by_cat[cat] = { pass: 0, fail: 0, suites: {} };
    T.order.push(cat);
  }
  if (!T.by_cat[cat].suites[label]) T.by_cat[cat].suites[label] = { pass: 0, fail: 0 };
}

function section(n) {
  T.cur = n;
}

function tag() {
  var bits = [];
  if (T.cat) bits.push(T.cat);
  if (T.slabel) bits.push(T.slabel);
  if (T.seed) bits.push(T.seed);
  if (T.cur) bits.push(T.cur);
  return "[" + (bits.join(" / ") || "uncategorized") + "]";
}

function _bump(good) {
  var c = T.by_cat[T.cat];
  if (!c) {
    suite(T.cat || "uncategorized", T.slabel || "(no label)");
    c = T.by_cat[T.cat];
    if (good === undefined) return;
  }
  var s = c.suites[T.slabel];
  if (good) {
    T.pass++;
    c.pass++;
    s.pass++;
  } else {
    T.fail++;
    c.fail++;
    s.fail++;
  }
}

function fail(msg) {
  _bump(false);
  T.fails.push(tag() + " — " + msg);
}

function ok(v, msg) {
  if (v === undefined) {
    fail(msg + " (got undefined — false positive guard)");
    return;
  }
  if (v) _bump(true);
  else fail(msg);
}

function eq(a, b, msg) {
  if (a === undefined || b === undefined) {
    fail((msg || "eq") + " (undefined side: got " + String(a) + ", want " + String(b) + ")");
    return;
  }
  var ja = JSON.stringify(a),
    jb = JSON.stringify(b);
  if (ja === jb) _bump(true);
  else fail((msg || "eq") + " (got " + ja + ", want " + jb + ")");
}

function near(a, b, d, msg) {
  if (typeof a != "number" || !isFinite(a)) {
    fail((msg || "near") + " (non-finite got " + String(a) + ")");
    return;
  }
  if (Math.abs(a - b) <= d) _bump(true);
  else fail((msg || "near") + " (got " + a + ", want " + b + "±" + d + ")");
}

function gt(a, b, msg) {
  if (typeof a != "number" || !isFinite(a)) {
    fail((msg || "gt") + " (non-finite got " + String(a) + ")");
    return;
  }
  if (a > b) _bump(true);
  else fail((msg || "gt") + " (got " + a + ", want >" + b + ")");
}

function lt(a, b, msg) {
  if (typeof a != "number" || !isFinite(a)) {
    fail((msg || "lt") + " (non-finite got " + String(a) + ")");
    return;
  }
  if (a < b) _bump(true);
  else fail((msg || "lt") + " (got " + a + ", want <" + b + ")");
}

function has(list, val, msg) {
  if (!list || !list.length) {
    fail(msg + " (empty list)");
    return;
  }
  if (list.indexOf(val) >= 0) _bump(true);
  else fail(msg + " (missing " + JSON.stringify(val) + " in " + JSON.stringify(list.slice(0, 8)) + ")");
}

function chk(msg, fn) {
  try {
    fn();
    _bump(true);
  } catch (err) {
    fail(msg + " threw: " + err.message);
  }
}

function sys_world(seed, pd) {
  var o = clone(SOPTS);
  o.seed = seed || "sys-seed-1";
  o.permadeath = !!pd;
  MAP.walk = null;
  MAP.hit = 0;
  if (MAP.timer) {
    clearInterval(MAP.timer);
    MAP.timer = null;
  }
  SET.act_react = "all";
  SET.act_auto = false;
  start_run(o);
  T.seed = seed || "sys-seed-1";
}

function go_wild() {
  var spot = find_wild(STATE.hero.pos.x + 40, STATE.hero.pos.y + 40, 77);
  STATE.hero.pos = { x: spot.x, y: spot.y };
  ensure_chunks();
  fov();
  return STATE.hero.pos;
}

function world_footprint() {
  var ex = Object.keys(STATE.extra_objs || {}).length;
  var dead = Object.keys(STATE.obj_dead || {}).length;
  return WORLD.mobs.length * 1e9 + WORLD.npcs.length * 1e6 + WORLD.ground.length * 1e3 + ex * 500 + dead;
}

function tile_delta(spot, radius) {
  var out = 0;
  for (var dy = -radius; dy <= radius; dy++)
    for (var dx = -radius; dx <= radius; dx++) {
      var ch = tile_at(spot.x + dx, spot.y + dy);
      if (ch == "r" || ch == "p" || ch == "u" || ch == "d") out++;
    }
  return out;
}

function report() {
  var out = [];
  out.push("=== Unknown World tests — by category ===");
  T.order.forEach(function (cat) {
    var c = T.by_cat[cat];
    out.push("");
    out.push("[" + cat + "]  " + c.pass + " passed, " + c.fail + " failed");
    Object.keys(c.suites).forEach(function (lbl) {
      var s = c.suites[lbl];
      out.push("    " + lbl + " — " + s.pass + " ok" + (s.fail ? ", " + s.fail + " FAIL" : ""));
    });
  });
  out.push("");
  out.push("total: " + T.pass + " passed, " + T.fail + " failed across " + T.order.length + " categories");
  if (T.fails.length) {
    out.push("--- failures ---");
    T.fails.forEach(function (f) {
      out.push("  x " + f);
    });
  } else out.push("all green");
  var txt = out.join("\n");
  if (typeof console !== "undefined") console.log(txt);
  if (typeof document !== "undefined") {
    var d = document.getElementById("results");
    if (d) {
      d.textContent = txt;
      d.style.color = T.fail ? "#e05656" : "#4cc07a";
    }
  }
  return T.fail;
}
