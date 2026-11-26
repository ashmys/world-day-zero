var fs = require("fs"),
  path = require("path"),
  vm = require("vm");
var root = path.join(__dirname, "..", "..");
var files = [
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
  "game/desc.js",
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
  "game/tilework.js",
  "game/skills.js",
  "game/walk.js",
  "game/travel.js",
  "game/events.js",
  "game/talk.js",
  "game/dialog.js",
  "game/quests.js",
  "game/needs.js",
  "game/game.js",
  "game/chat.js",
  "core/audio.js",
  "core/bgm.js",
  "ui/bbcode.js",
];
var found = null;

global.window = global;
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
global.btoa = (s) => Buffer.from(s, "binary").toString("base64");
global.atob = (s) => Buffer.from(s, "base64").toString("binary");
files.forEach((f) => {
  vm.runInThisContext(fs.readFileSync(path.join(root, "scripts", f), "utf8"), { filename: f });
});
mods_load();
build_pools();
start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "depth-probe-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 5, grim: 0, sys: 0 } });
for (var rad = 4; rad < 90 && !found; rad++)
  for (var dy = -rad; dy <= rad && !found; dy++)
    for (var dx = -rad; dx <= rad && !found; dx++) {
      var wx = hero().pos.x + dx,
        wy = hero().pos.y + dy;
      if (tile_at(wx, wy) == "A") found = { x: wx, y: wy };
    }
console.log("cave mouth at", found, "hero at", hero().pos.x, hero().pos.y);
if (!found) process.exit(1);
STATE.hero.pos = { x: found.x, y: found.y, z: 0 };
interact();
console.log("after descend: z =", hero().pos.z, "tile under:", tile_at(hero().pos.x, hero().pos.y));
for (var depth = 2; depth <= 6; depth++) {
  var zt = null;
  ensure_chunks(true);
  for (var rad2 = 1; rad2 < 60 && !zt; rad2++)
    for (var dy2 = -rad2; dy2 <= rad2 && !zt; dy2++)
      for (var dx2 = -rad2; dx2 <= rad2 && !zt; dx2++) {
        var qx = hero().pos.x + dx2,
          qy = hero().pos.y + dy2;
        if (tile_at(qx, qy) == "Z") zt = { x: qx, y: qy };
      }
  console.log("depth", WORLD.z, "Z passage at", zt);
  if (!zt) process.exit(1);
  STATE.hero.pos = { x: zt.x, y: zt.y, z: hero().pos.z };
  interact();
  console.log("  -> now z =", hero().pos.z, "tile:", tile_at(hero().pos.x, hero().pos.y), "(expect Y)");
  if (tile_at(hero().pos.x, hero().pos.y) != "Y") {
    console.log("ROUND TRIP BROKEN at depth", WORLD.z);
    process.exit(1);
  }
  var mobs = WORLD.mobs.length;
  var dgr = WORLD.mobs.length ? Math.max.apply(null, WORLD.mobs.map((m) => m.danger)) : 0;
  console.log("  mobs here:", mobs, "max danger:", dgr);
}
for (var up = 0; up < 6; up++) {
  var yt = null;
  ensure_chunks(true);
  for (var rad3 = 1; rad3 < 80 && !yt; rad3++)
    for (var dy3 = -rad3; dy3 <= rad3 && !yt; dy3++)
      for (var dx3 = -rad3; dx3 <= rad3 && !yt; dx3++) {
        var nx3 = hero().pos.x + dx3,
          ny3 = hero().pos.y + dy3;
        if (tile_at(nx3, ny3) == "Y") yt = { x: nx3, y: ny3 };
      }
  if (!yt) {
    console.log("no Y tile found on depth", WORLD.z, "fail");
    process.exit(1);
  }
  STATE.hero.pos = { x: yt.x, y: yt.y, z: hero().pos.z };
  interact();
}
console.log("climbed back to z =", hero().pos.z, "(expect 0)");
console.log("stash keys:", Object.keys(WORLD.layers || {}));
console.log("DEPTH PROBE OK");
