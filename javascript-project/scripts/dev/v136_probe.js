var fs = require("fs"),
  path = require("path"),
  vm = require("vm");
var root = path.join(__dirname, "..", "..");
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
  "game/tilework.js",
  "game/container.js",
  "game/terrain_live.js",
  "core/audio.js",
  "core/bgm.js",
  "ui/render.js",
  "ui/bbcode.js",
  "ui/input_keys.js",
  "ui/ui.js",
  "ui/ui_log.js",
  "ui/ui_quests.js",
];
function load(f) {
  vm.runInThisContext(fs.readFileSync(path.join(root, "scripts", f), "utf8"), { filename: f });
}
files.forEach(load);
global.toast = function () {};
UI.enter = function () {};
UI.refresh = function () {};
UI.log_line = function () {};
set_theme = function () {};
REN.request = function () {};
REN.draw = function () {};
REN.tiles_dirty = function () {};
SET.travel_budget = -1;
vm.runInThisContext("if (!POOLS || !POOLS.names || !POOLS.names.fan) { mods_load(); build_pools(); }");
var sys_world = function (seed, pd) {
  var opts = {
    mode: "normal",
    size: 5,
    permadeath: !!pd,
    endless: false,
    npcs_on: true,
    origin: "reborn",
    cls: "sword",
    race: "human",
    seed: seed || "probe-seed",
    dials: { mob: 1, loot: 1, danger: 1 },
    flavor: null,
    ex: null,
  };
  start_run(opts);
};
console.log("== PROBE 1: npc hp on generation ==");
sys_world("probe-seed-1");
["elder", "merch", "heal", "guard", "villager", "traveler", "smith", "maid", "priest"].forEach((role) => {
  var npc_ent = gen_npc(role, STATE.hero.pos.x + 2, STATE.hero.pos.y + 2);
  console.log(
    role.padEnd(10),
    "hp=" + String(npc_ent.hp),
    "hp_max=" + String(npc_ent.hp_max),
    "atk=" + String(npc_ent.atk),
    "def=" + String(npc_ent.def),
    "gold=" + String(npc_ent.gold),
  );
});
console.log("== PROBE 2: villager (wander gen) hit by mob ==");
var vill = gen_npc_wander("traveler", STATE.hero.pos.x + 3, STATE.hero.pos.y + 3);
console.log("wander traveler hp=" + vill.hp + " hp_max=" + vill.hp_max);
var brute = gen_mob(6, false);
brute.x = vill.x + 1;
brute.y = vill.y;
brute.atk = 8;
console.log("before hit: hp=" + vill.hp);
melee_line = function () {
  return true;
};
mob_hit_npc(brute, vill);
console.log("after hit: hp=" + vill.hp + " (NaN means bug)");
console.log("== PROBE 3: spec npc (elder) hp after npcs_act absent -> direct damage ==");
var eld = gen_npc("elder", STATE.hero.pos.x + 4, STATE.hero.pos.y + 4);
eld.hp -= 5;
console.log("elder hp after -5: " + eld.hp + " (NaN means bug)");
console.log("== PROBE 4: gold of trade npcs ==");
var merch2 = gen_npc("merch", STATE.hero.pos.x + 5, STATE.hero.pos.y + 5);
console.log("merch gold=" + merch2.gold);
var tra = gen_npc_wander("traveler", STATE.hero.pos.x + 6, STATE.hero.pos.y + 6);
console.log("traveler gold=" + tra.gold);
console.log("== PROBE 5: bed sleep behavior ==");
console.log("typeof sleep_bed (should be gradual if fixed): " + sleep_bed.name);
var hp0 = STATE.hero.hp;
sleep_bed();
console.log("after bed sleep: hp " + hp0 + " -> " + STATE.hero.hp + ", STATE.sleep=" + String(STATE.sleep));
console.log("== PROBE 6: chest on townfolk ==");
console.log("elder chest key: " + String(eld.chest_key));
console.log("done");
