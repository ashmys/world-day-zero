var fs = require("fs"),
  path = require("path"),
  vm = require("vm");
var root = path.join(__dirname, "..", "..");
var game_files = [
  "core/rng.js",
  "core/core.js",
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
  "game/gen.js",
  "game/world.js",
  "game/town.js",
  "game/path.js",
  "core/store.js",
  "game/mods.js",
  "game/fx.js",
  "game/combat.js",
  "game/fauna.js",
  "game/campaign.js",
  "game/items.js",
  "game/skills.js",
  "game/walk.js",
  "game/travel.js",
  "game/talk.js",
  "game/dialog.js",
  "game/quests.js",
  "game/needs.js",
  "game/game.js",
  "game/chat.js",
  "ui/bbcode.js",
];
var RESULTS = [];
var hero_ent = hero();
var prof_gen_i = 0;
var total = RESULTS.reduce((text, tmp_r) => text + tmp_r.total_ms, 0);
var top = RESULTS[0];
var share = ((top.total_ms / total) * 100).toFixed(1);
var ctx = [];

function timeit(name, iters, fn) {
  for (var count = 0; count < 2; count++) fn();
  var t0 = process.hrtime.bigint();
  for (var idx = 0; idx < iters; idx++) fn();
  var t1 = process.hrtime.bigint();
  var ms = Number(t1 - t0) / 1e6;
  RESULTS.push({
    name: name,
    iters: iters,
    total_ms: ms,
    per_call_ms: ms / iters,
  });
}

function sys_world_perf(seed) {
  var tmp_o = {
    mode: "normal",
    size: 5,
    permadeath: false,
    endless: false,
    npcs_on: true,
    origin: "reborn",
    cls: "sword",
    race: "human",
    seed: seed || "prof-seed-1",
    dials: { mob: 1, loot: 1, danger: 1 },
    flavor: { fan: 2, grim: 2, sys: 2 },
  };
  start_run(tmp_o);
}

global.window = global;
global.localStorage = {
  _m: {},
  getItem(key) {
    return key in this._m ? this._m[key] : null;
  },
  setItem(key, val) {
    this._m[key] = String(val);
  },
  removeItem(key) {
    delete this._m[key];
  },
  clear() {
    this._m = {};
  },
};
global.toast = function () {};
global.alert = function (mob_ent) {
  throw new Error("alert: " + mob_ent);
};
global.btoa = (text) => Buffer.from(text, "binary").toString("base64");
global.atob = (text) => Buffer.from(text, "base64").toString("binary");
global.document = {
  createElement() {
    return {
      width: 0,
      height: 0,
      style: {},
      getContext() {
        return null;
      },
      appendChild() {},
      remove() {},
    };
  },
  getElementById() {
    return null;
  },
  body: { appendChild() {} },
  createTextNode() {
    return {};
  },
};
game_files.forEach((tmp_f) => {
  vm.runInThisContext(fs.readFileSync(path.join(root, "scripts", tmp_f), "utf8"), {
    filename: "scripts/" + tmp_f,
  });
});
mods_load();
build_pools();
console.log("=== Unknown World performance profile ===");
sys_world_perf("prof-seed-1");
hero_ent.pos = { x: 60, y: 60 };
ensure_chunks(true);
fov();
timeit("end_turn (full turn: AI + needs + time)", 200, () => {
  end_turn();
});
timeit("fov() (sight recompute)", 50, () => {
  fov();
});
timeit("needs_hero_tick + needs_entities_tick", 400, () => {
  needs_hero_tick();
  needs_entities_tick();
});
timeit("path_find_cost (weighted A*, 30 tiles)", 30, () => {
  var tmp_t = { x: hero_ent.pos.x + 21, y: hero_ent.pos.y + 17 };
  path_to(hero_ent.pos.x, hero_ent.pos.y, tmp_t.x, tmp_t.y);
});
timeit("path_find (JPS, 30 tiles)", 30, () => {
  var tmp_t = { x: hero_ent.pos.x + 21, y: hero_ent.pos.y + 17 };
  path_find(
    hero_ent.pos.x,
    hero_ent.pos.y,
    tmp_t.x,
    tmp_t.y,
    (wx, wy) => {
      return walkable(wx, wy) && !mob_at(wx, wy);
    },
    16000,
  );
});
timeit("chunk generation (24x24 tiles)", 24, () => {
  prof_gen_i++;
  get_chunk(Math.floor(hero_ent.pos.x / CS) + 20 + prof_gen_i, Math.floor(hero_ent.pos.y / CS) - 12);
});
timeit("region_at (voronoi + noise)", 2000, () => {
  region_at(hero_ent.pos.x + (RESULTS.length % 97), hero_ent.pos.y + (RESULTS.length % 89));
});
timeit("sector_terrain (25 samples)", 400, () => {
  sector_terrain(Math.floor(hero_ent.pos.x / TSEC) + (RESULTS.length % 31), Math.floor(hero_ent.pos.y / TSEC));
});
timeit("log() x500 (dedup window scan)", 20, () => {
  for (var idx = 0; idx < 500; idx++) log("Profile probe line " + (idx % 7) + ".");
});
timeit("tile_cost x2000", 20, () => {
  for (var idx = 0; idx < 2000; idx++) tile_cost(hero_ent.pos.x + (idx % 9), hero_ent.pos.y + ((idx * 3) % 9));
});
RESULTS.sort((tmp_a, tmp_b) => tmp_b.total_ms - tmp_a.total_ms);
console.log("");
console.log("subsystem                       iters   total ms   per call");
console.log("----------------------------------------------------------");
RESULTS.forEach((tmp_r) => {
  var nm = tmp_r.name.padEnd(30).slice(0, 30);
  var it = String(tmp_r.iters).padStart(6);
  var tot = tmp_r.total_ms.toFixed(2).padStart(9);
  var per = tmp_r.per_call_ms.toFixed(3).padStart(9);
  console.log(nm + " " + it + " " + tot + " " + per);
});
console.log("----------------------------------------------------------");
console.log("measured total: " + total.toFixed(1) + " ms");
console.log("");
console.log("bottleneck: " + top.name + " (" + share + "% of profiled time, " + top.per_call_ms.toFixed(3) + " ms/call)");
console.log("");
ctx.push("chunks loaded: " + Object.keys(WORLD.chunks).length);
ctx.push("mobs: " + WORLD.mobs.length);
ctx.push("npcs: " + WORLD.npcs.length);
ctx.push("ground piles: " + WORLD.ground.length);
ctx.push("towns: " + WORLD.towns.length + "  pois: " + WORLD.pois.length);
ctx.push("turn: " + STATE.turn);
ctx.forEach((tmp_c) => console.log(tmp_c));
console.log("");
console.log("profile ok");
