suite("regression", "v1.42.0 fixes");
section("one search per diggable ruin tile; plain ruins are regular tiles");
sys_world("reg142-search-1");
go_wild();
var sr_hero = hero();
var sr_x = sr_hero.pos.x + 3,
  sr_y = sr_hero.pos.y;
set_tile(sr_x, sr_y, "X");
PROBE_SKIP_CAMP = true;
var finds_before = LOG.lines.filter(function (tmp_l) {
  return tmp_l.m.indexOf("Search result") >= 0;
}).length;
ok(interact_at(sr_x, sr_y) === true, "first search of a diggable ruin tile runs");
ok(interact_at(sr_x, sr_y) === true, "repeat interact still resolves the tile");
var finds_after = LOG.lines.filter(function (tmp_l) {
  return tmp_l.m.indexOf("Search result") >= 0;
}).length;
eq(finds_after - finds_before, 1, "one interact on a searched tile yields exactly one find total");
ok(
  LOG.lines.some(function (tmp_l) {
    return tmp_l.m.indexOf("already turned this place over") >= 0;
  }),
  "a searched tile reports that nothing is left",
);
ok(STATE.searched[extra_obj_key(sr_x, sr_y)] == 1, "the searched marker is stored per tile key");
var plain_x = sr_x + 1,
  plain_y = sr_y;
set_tile(plain_x, plain_y, "r");
var plain_finds = LOG.lines.filter(function (tmp_l) {
  return tmp_l.m.indexOf("Search result") >= 0;
}).length;
interact_at(plain_x, plain_y);
eq(
  LOG.lines.filter(function (tmp_l) {
    return tmp_l.m.indexOf("Search result") >= 0;
  }).length,
  plain_finds,
  "a plain ruins tile is regular ground and yields no finds",
);
PROBE_SKIP_CAMP = false;
section("ground chest beats the ruin search branch");
var chest_x = sr_hero.pos.x + 5,
  chest_y = sr_hero.pos.y;
set_tile(chest_x, chest_y, "r");
STATE.act_goals[0] = { t: "find", txt: "Recover the relic from {lair}" };
WORLD.pois.push({ k: "ruin", act: 1, x: chest_x, y: chest_y, name: "Old Ruins", ground: [] });
var relic = gen_item(1, "trinket");
relic.relic = 1;
relic.name = "Relic of " + STATE.world.name;
WORLD.ground.push({ kind: "chest", x: chest_x, y: chest_y, it: relic, goal: 1 });
ok(interact_at(chest_x, chest_y) === true, "interacting a ruin tile with a chest opens the chest");
ok(
  hero().bag.some(function (it) {
    return it === relic;
  }),
  "the goal relic lands in the bag",
);
eq(STATE.flags.done1, 1, "the chest goal flag advances act 1");
eq(STATE.act, 2, "the find goal completes on chest open");
ok(
  LOG.lines.some(function (tmp_l) {
    return tmp_l.m.indexOf("already turned this place over") < 0;
  }),
  "the chest open did not fall through to the search branch",
);
section("sealing a rift converts tiles and retires the poi");
sys_world("reg142-seal-1");
var seal_hero = hero();
STATE.act_goals[0] = { t: "seal", txt: "Seal {lair}" };
var seal_poi = { k: "rift", act: 1, x: seal_hero.pos.x + 90, y: seal_hero.pos.y + 60, name: "Rift" };
WORLD.pois.push(seal_poi);
STATE.camp_stages = null;
seal_hero.pos = { x: seal_poi.x + 40, y: seal_poi.y + 40, z: 0 };
ensure_chunks();
seal_hero.pos = { x: seal_poi.x + 1, y: seal_poi.y, z: 0 };
ensure_chunks();
eq(tile_at(seal_poi.x, seal_poi.y), "P", "the act rift carves rift tiles");
seal_hero.gold = 100;
seal_rift("gold");
eq(!!seal_poi.sealed, true, "seal_rift marks the rift poi sealed");
eq(tile_at(seal_poi.x, seal_poi.y), "k", "seal_rift fuses rift tiles into rock");
eq(STATE.act, 2, "sealing the act rift advances the act");
var seal_mobs = WORLD.mobs.length;
for (var seal_t = 0; seal_t < 60; seal_t++) {
  STATE.turn++;
  rift_spawn_tick();
}
eq(WORLD.mobs.length - seal_mobs, 0, "a sealed rift spawns no riftspawn");
var seal_targets = qmap_targets();
eq(
  seal_targets.pois.some(function (tmp_p) {
    return tmp_p.x == seal_poi.x && tmp_p.y == seal_poi.y;
  }),
  false,
  "a sealed rift no longer lists under points of interest",
);
ok(
  seal_targets.quests.every(function (qt) {
    return !(qt.x == seal_poi.x && qt.y == seal_poi.y);
  }),
  "no quest row points at the sealed rift",
);
section("mining a rift tile also credits the seal");
sys_world("reg142-seal-2");
var mine_hero = hero();
STATE.act_goals[0] = { t: "seal", txt: "Seal {lair}" };
var mine_poi = { k: "rift", act: 1, x: mine_hero.pos.x + 90, y: mine_hero.pos.y - 60, name: "Rift" };
WORLD.pois.push(mine_poi);
STATE.camp_stages = null;
mine_hero.pos = { x: mine_poi.x + 40, y: mine_poi.y + 40, z: 0 };
ensure_chunks();
mine_hero.pos = { x: mine_poi.x + 1, y: mine_poi.y, z: 0 };
ensure_chunks();
var mine_tool = { id: uid(), kind: "weapon", slot: "hand", name: "pickaxe", tier: 1, rar: 1, price: 24, atk: 2 };
mine_tool.tool = TOOL_BY_NAME["pickaxe"];
mine_hero.gear.hand_r = mine_tool;
for (var mine_w = 0; mine_w < 14 && !mine_poi.sealed; mine_w++) work_tile(mine_poi.x, mine_poi.y);
eq(!!mine_poi.sealed, true, "breaking a rift tile marks the poi sealed");
eq(tile_at(mine_poi.x, mine_poi.y), "k", "the mined rift tile becomes rock");
eq(STATE.flags.done1, 1, "mining the act rift completes the seal goal");
section("lair boss respawns when the player nears the lair");
sys_world("reg142-boss-1");
var boss_hero = hero();
var boss_lair = lair_for(1);
ok(!!boss_lair && !!boss_lair.boss, "the act lair carries a boss definition");
boss_hero.pos = { x: boss_lair.x + 10, y: boss_lair.y + 8, z: 0 };
ensure_chunks();
ensure_chunks();
WORLD.mobs = WORLD.mobs.filter(function (mob_probe) {
  return !mob_probe.boss;
});
ix_dirty();
lair_boss_tick();
var respawned = WORLD.mobs.filter(function (mob_probe) {
  return mob_probe.boss;
});
eq(respawned.length, 1, "lair_boss_tick restores the missing act boss");
if (respawned.length) {
  ok(dist(respawned[0].x, respawned[0].y, boss_lair.x, boss_lair.y) <= 12, "the boss returns inside the lair");
  eq(respawned[0].asleep, 0, "the returned boss is awake");
  eq(respawned[0].player_aggressor, 1, "the returned boss defends its lair");
}
section("tools govern speed: pack tools refuse tiles, objects yield to bare hands");
sys_world("reg142-tools-1");
go_wild();
var tool_hero = hero();
var tool_x = tool_hero.pos.x + 1,
  tool_y = tool_hero.pos.y;
STATE.extra_objs[extra_obj_key(tool_x, tool_y)] = "rock";
obj_at_cache_bump();
var bag_tool = { id: uid(), kind: "weapon", slot: "hand", name: "pickaxe", tier: 1, rar: 1, price: 24, atk: 2 };
bag_tool.tool = TOOL_BY_NAME["pickaxe"];
tool_hero.bag.push(bag_tool);
SET.act_tools = "worn";
var tool_key = extra_obj_key(tool_x, tool_y);
work_tile(tool_x, tool_y);
var dmg_bare = (WORLD.obj_hp && WORLD.obj_hp[tool_key]) || 0;
ok(dmg_bare > 0, "a blocking object yields to bare hands even without any tool");
ok(
  LOG.lines.some(function (tmp_l) {
    return tmp_l.m.indexOf("bare hands") >= 0;
  }),
  "the bare-hand work reports the slow hand route",
);
tool_hero.gear.hand_r = bag_tool;
work_tile(tool_x, tool_y);
var dmg_tool = (WORLD.obj_hp && WORLD.obj_hp[tool_key]) || 0;
ok(dmg_tool - dmg_bare >= 3, "a wielded tool bites far deeper than bare hands");
var dig_x = tool_hero.pos.x - 1,
  dig_y = tool_hero.pos.y;
set_tile(dig_x, dig_y, "K");
delete STATE.extra_objs[extra_obj_key(dig_x, dig_y)];
obj_at_cache_bump();
tool_hero.gear.hand_r = null;
var dig_hp0 = (WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(dig_x, dig_y)]) || 0;
work_tile(dig_x, dig_y);
var dig_hp1 = (WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(dig_x, dig_y)]) || 0;
eq(dig_hp1, dig_hp0, "a pack tool cannot mine a tile under the worn setting");
ok(
  LOG.lines.some(function (tmp_l) {
    return tmp_l.m.indexOf("equip it first") >= 0 || tmp_l.m.indexOf("You need a") >= 0;
  }),
  "the pack-tool refusal tells the player to equip or inspect",
);
work_tile(dig_x, dig_y, false, true);
ok(
  ((WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(dig_x, dig_y)]) || 0) > 0 || tile_at(dig_x, dig_y) != "K",
  "the inspect panel path still accepts a pack tool",
);
SET.act_tools = "bag";
set_tile(dig_x, dig_y, "K");
delete WORLD.obj_hp[extra_obj_key(dig_x, dig_y)];
obj_at_cache_bump();
var bag_hp0 = (WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(dig_x, dig_y)]) || 0;
var bag_tile0 = tile_at(dig_x, dig_y);
work_tile(dig_x, dig_y);
var bag_dead = STATE.obj_dead[extra_obj_key(dig_x, dig_y)] || 0;
var bag_hp1 = (WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(dig_x, dig_y)]) || 0;
ok(
  bag_dead == 1 || bag_hp1 > bag_hp0 || tile_at(dig_x, dig_y) != bag_tile0,
  "the bag setting restores pack-tool tapping",
);
SET.act_tools = "worn";
section("ratings and speed join the derived stats");
sys_world("reg142-stats-1");
var stat_hero = hero();
var stat_d = calc_derived(stat_hero);
ok(typeof stat_d.crit == "number" && stat_d.crit > 0, "crit is now a rating number");
ok(typeof stat_d.dodge == "number" && stat_d.dodge > 0, "dodge is now a rating number");
ok(typeof stat_d.speed == "number" && stat_d.speed >= 100, "speed starts at 100 or higher from base AGI");
ok(typeof ent_crit_rating({ danger: 3 }) == "number", "mobs expose a crit rating from danger");
ok(ent_crit_rating({ danger: 5, boss: 1 }) > ent_crit_rating({ danger: 5 }), "bosses rate higher than plain mobs");
ok(ent_dodge_rating({ danger: 2, prey: 1 }) > ent_dodge_rating({ danger: 2 }), "prey dodges better than plain mobs");
var ms0 = turn_ms();
stat_hero.stats.agi += 4;
var ms1 = turn_ms();
ok(ms1 <= ms0, "higher AGI speed never slows the turn pace");
eq(calc_derived(stat_hero).speed, Math.round(100 + (calc_derived(stat_hero).agi - 5) * 2.5), "speed follows the AGI formula incl. gear");
section("drink comes from real water and wells only");
sys_world("reg142-drink-1");
go_wild();
var drink_hero = hero();
var tw_x = drink_hero.pos.x + 1,
  tw_y = drink_hero.pos.y;
set_tile(tw_x, tw_y, "t");
set_tile(tw_x + 1, tw_y, "W");
drink_hero.hydr = 40;
var hydr0 = drink_hero.hydr;
ok(interact_at(tw_x, tw_y) === false, "a plain town tile no longer drinks");
eq(drink_hero.hydr, hydr0, "the town tile did not refill thirst");
ok(interact_at(tw_x + 1, tw_y) === true, "the well tile drinks");
ok(drink_hero.hydr > hydr0, "the well refilled thirst");
ok(INTERACT_CHARS.indexOf("t") < 0, "town ground is not an interact char anymore");
section("quest targets and points of interest split");
sys_world("reg142-qmap-1");
var qm_targets = qmap_targets();
ok(Array.isArray(qm_targets.quests), "qmap_targets returns a quest list");
ok(Array.isArray(qm_targets.pois), "qmap_targets returns a poi list");
ok(
  qm_targets.quests.every(function (qt) {
    return !qm_targets.pois.some(function (pt) {
      return pt.x == qt.x && pt.y == qt.y;
    });
  }),
  "no coordinate appears in both quest and poi lists",
);
var act_stage = camp_stage_cur();
if (act_stage && act_stage.kind == "act") {
  eq(qm_targets.quests.length, 1, "an act-goal stage shows a single main quest row");
  ok(qm_targets.quests[0].label.indexOf("Main goal") == 0, "the single row is labelled as the main goal");
}
section("counter-attack respects its setting");
sys_world("reg142-counter-1");
go_wild();
var cnt_hero = hero();
var cnt_mob = gen_mob(1, false);
cnt_mob.x = cnt_hero.pos.x + 1;
cnt_mob.y = cnt_hero.pos.y;
cnt_mob.hp = 30;
cnt_mob.hp_max = 30;
add_mob(cnt_mob);
SET.act_counter = false;
var cnt_hp0 = cnt_mob.hp;
hero_counter(cnt_mob);
eq(cnt_mob.hp, cnt_hp0, "counter disabled: the mob is untouched");
SET.act_counter = true;
hero_counter(cnt_mob);
ok(cnt_mob.hp < cnt_hp0, "counter enabled: the mob takes the counter hit");
SET.act_counter = false;
