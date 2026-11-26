var fs = require("fs"),
  path = require("path"),
  vm = require("vm");
var root = path.join(__dirname, "..");
var game_files = [
  "core/rng.js",
  "core/core.js",
  "core/audio.js",
  "../assets/audio/sfx_voices.js",
  "../assets/audio/sfx_names.js",
  "core/bgm.js",
  "core/vfs.js",
  "data/data_names.js",
  "data/data_classes.js",
  "data/data_world.js",
  "data/data_mobs.js",
  "data/data_bp.js",
  "data/data_items.js",
  "data/data_tree.js",
  "data/data_story.js",
  "data/data_ach.js",
  "data/data_glyph.js",
  "data/pools.js",
  "game/desc.js",
  "game/gen.js",
  "game/gen_stock.js",
  "game/gen_fauna.js",
  "game/world.js",
  "game/world_town.js",
  "game/world_poi.js",
  "game/world_live.js",
  "game/world_tile.js",
  "game/world_view.js",
  "game/world_region.js",
  "game/world_plan.js",
  "game/town.js",
  "game/town_stamp.js",
  "game/path.js",
  "core/store.js",
  "game/mods.js",
  "game/fx.js",
  "game/combat.js",
  "game/combat_life.js",
  "game/fauna.js",
  "game/adventurer.js",
  "game/campaign.js",
  "game/items.js",
  "game/tilework.js",
  "game/container.js",
  "game/terrain_live.js",
  "game/skills.js",
  "game/walk.js",
  "game/travel.js",
  "game/events.js",
  "game/talk.js",
  "game/dialog.js",
  "game/quests.js",
  "game/needs.js",
  "game/game.js",
  "game/game_items.js",
  "game/game_act.js",
  "game/chat.js",
  "ui/render.js",
  "ui/render_draw.js",
  "ui/render_tex.js",
  "ui/render_sec.js",
  "ui/render_sec_comp.js",
  "ui/render_perf.js",
  "ui/bbcode.js",
  "ui/input.js",
  "ui/input_keys.js",
  "ui/ui_keys.js",
  "ui/ui.js",
  "ui/ui_exit.js",
  "ui/ui_vtabs.js",
  "ui/ui_log.js",
  "ui/ui_chat.js",
  "ui/ui_tips.js",
  "ui/ui_boot.js",
  "ui/ui_quests.js",
  "ui/ui_inspect.js",
  "ui/ui_talk.js",
  "ui/ui_trade.js",
  "ui/ui_cont.js",
  "ui/ui_panels.js",
  "ui/ui_game.js",
  "ui/ui_inv.js",
  "ui/ui_create.js",
  "ui/ui_saves.js",
  "ui/ui_mods.js",
  "ui/ui_modals.js",
  "ui/ui_forge.js",
  "core/main.js",
];
// Suites in STRICT execution order — entity spawns shift the global RNG stream,
// so never reorder: main feature suites first, each reg_* bug suite directly after
// the main suite whose state it reuses. Categories: cat:regression picks all reg suites.
// cat:bot holds the long full-run simulation suites (test_game, test_features) —
// excluded from the DEFAULT `node tests/runner.js` run to keep it fast; run them
// explicitly via `node tests/runner.js bot` or `node tests/runner.js all`.
// Every suite starts with sys_world(...) so a changed suite order only shifts the
// shared RNG stream position, it never reuses stale world state.
var SUITES = [
  { cat: "core", file: "test_core.js" },
  { cat: "world", file: "test_world.js" },
  { cat: "regression", file: "reg/reg_legacy.js" },
  { cat: "travel", file: "test_travel.js" },
  { cat: "world", file: "test_under.js" },
  { cat: "store", file: "test_store.js" },
  { cat: "regression", file: "reg/reg_v149.js" },
  { cat: "regression", file: "reg/reg_v150.js" },
  { cat: "regression", file: "reg/reg_v151.js" },
  { cat: "regression", file: "reg/reg_v152.js" },
  { cat: "bot", file: "test_game.js" },
];
var wanted = process.argv.slice(2);
var CATS = ["core", "world", "regression", "travel", "store", "bot"];
var picked = wanted.length ? SUITES.filter(pick) : SUITES.filter(function (s) {
  return s.cat != "bot";
});
var DOM_STUB = null;
var PREFLIGHT = [
  "DATA",
  "POOLS",
  "SET",
  "clone",
  "rnd",
  "chance",
  "roll",
  "pick",
  "start_run",
  "save_to",
  "load_from",
  "del_slot",
  "storage_migrate",
  "gen_mob",
  "gen_npc",
  "gen_item",
  "chunk_route",
  "start_travel",
  "event_fire",
  "event_ambush",
  "EVENT_DEFS",
  "set_tile",
  "obj_at",
  "cache_chunk_pack",
  "end_turn",
  "fov",
];
var code = 1;

function pick(s) {
  var hit = false;
  wanted.forEach(function (w) {
    if (w == "all") hit = true;
    else if (w.indexOf("cat:") === 0) {
      if (s.cat === w.slice(4)) hit = true;
    } else if (CATS.indexOf(w) >= 0) {
      // bare category name (e.g. `node tests/runner.js bot`) — same as cat:<name>
      if (s.cat === w) hit = true;
    } else if (s.file.indexOf(w.replace(/\.js$/, "")) >= 0) hit = true;
  });
  return hit;
}

function load(f) {
  vm.runInThisContext(fs.readFileSync(path.join(root, "scripts", f), "utf8"), {
    filename: "scripts/" + f,
  });
}

global.window = global;
global.requestAnimationFrame = function (fn) {
  return setTimeout(fn, 16);
};
global.cancelAnimationFrame = function (id) {
  clearTimeout(id);
};
global.performance = global.performance || { now: function () { return Date.now(); } };
global.localStorage = {
  _m: {},
  getItem(k) {
    return k in this._m ? this._m[k] : null;
  },
  setItem(k, v) {
    this._m[k] = String(v);
  },
  removeItem(k) {
    delete this._m[k];
  },
  clear() {
    this._m = {};
  },
  get length() {
    return Object.keys(this._m).length;
  },
  key(i) {
    return Object.keys(this._m)[i] || null;
  },
};
global.toast = function () {};
global.alert = function (m) {
  throw new Error("alert: " + m);
};
global.btoa = (s) => Buffer.from(s, "binary").toString("base64");
global.atob = (s) => Buffer.from(s, "base64").toString("binary");
game_files.forEach(load);
global.toast = function () {};
UI.enter = function () {};
UI.refresh = function () {};
UI.log_line = function () {};
set_theme = function () {};
REN.request = function () {};
REN.draw = function () {};
REN.tiles_dirty = function () {};
DOM_STUB = {
  createElement: function (tag) {
    return {
      tag: tag,
      children: [],
      className: "",
      textContent: "",
      title: "",
      dataset: {},
      innerHTML: "",
      style: {},
      scrollTop: 0,
      scrollHeight: 0,
      addEventListener: function () {},
      removeEventListener: function () {},
      appendChild: function (c) {
        this.children.push(c);
        return c;
      },
      remove: function () {},
      querySelector: function () {
        return null;
      },
      querySelectorAll: function () {
        return [];
      },
      classList: {
        add: function () {},
        remove: function () {},
        contains: function () {
          return false;
        },
      },
    };
  },
  createTextNode: function (txt) {
    return { text: String(txt) };
  },
  getElementById: function () {
    return null;
  },
  addEventListener: function () {},
  removeEventListener: function () {},
  documentElement: {
    style: {
      _props: {},
      setProperty: function (k, v) {
        this._props[k] = v;
      },
      removeProperty: function (k) {
        delete this._props[k];
      },
      getPropertyValue: function (k) {
        return this._props[k] || "";
      },
    },
  },
};
global.document = DOM_STUB;
global.script_src = function (rel) {
  return fs.readFileSync(path.join(root, "scripts", rel), "utf8");
};
global.css_src = function (rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
};
global.script_list = function () {
  var out = [];
  var dirs = ["core", "data", "game", "ui"];
  dirs.forEach(function (d) {
    fs.readdirSync(path.join(root, "scripts", d)).forEach(function (f) {
      if (f.slice(-3) == ".js") out.push(d + "/" + f);
    });
  });
  fs.readdirSync(path.join(root, "assets", "audio")).forEach(function (f) {
    if (f.slice(-3) == ".js") out.push("../assets/audio/" + f);
  });
  return out;
};
vm.runInThisContext(fs.readFileSync(path.join(__dirname, "harness.js"), "utf8"), {
  filename: "tests/harness.js",
});
suite("meta", "runner preflight");
SET.travel_budget = -1;
vm.runInThisContext("if (!POOLS || !POOLS.names || !POOLS.names.fan) { mods_load(); build_pools(); }", {
  filename: "tests/runner.js#bootstrap",
});
PREFLIGHT.forEach(function (name) {
  ok(typeof global[name] != "undefined", "global " + name + " exists");
});
try {
  sys_world("runner-preflight-1");
  ok(!!STATE && !!STATE.hero && WORLD.mobs != null, "preflight world boots with a live hero");
} catch (err) {
  console.error("FULLSTACK " + err.stack);
  fail("preflight world boot crashed — " + err.message);
}
console.log("[runner] suites: " + picked.map(function (s) {
  return s.cat + "/" + s.file;
}).join(", ") + " (" + picked.length + "/" + SUITES.length + ")");
picked.forEach(function (s) {
  section("suite boot " + s.file);
  try {
    vm.runInThisContext(fs.readFileSync(path.join(__dirname, "suites", s.file), "utf8"), {
      filename: "tests/suites/" + s.file,
    });
    if (T.cat !== s.cat) fail("suite " + s.file + " declared category \"" + T.cat + "\" but runner table says \"" + s.cat + "\" — fix one of them");
  } catch (err) {
    console.error("FULLSTACK " + err.stack);
    fail(s.file + " — SUITE CRASHED — " + err.message + " @ " + String(err.stack || "").split("\n")[1]);
  }
});
setTimeout(function () {
  code = report();
  process.exitCode = code ? 1 : 0;
}, 150);
