suite("regression", "v1.46.0 fixes");

section("throttle gate and memory helpers exist and obey SET.throttle");
sys_world("reg146-throttle-1");
ok(typeof frame_gate == "function", "frame_gate is a global helper");
ok(typeof throttle_div == "function", "throttle_div is a global helper");
ok(typeof mem_watch_start == "function", "mem watch starter exists");
ok(typeof mem_heap_mb == "function", "heap reader exists");
SET.throttle = false;
FRAME_TICK.n = 3;
eq(frame_gate(6), true, "gate always passes with the throttle off");
SET.throttle = true;
FRAME_TICK.n = 3;
eq(frame_gate(6), false, "gate holds back non-multiple ticks under throttle");
FRAME_TICK.n = 6;
eq(frame_gate(6), true, "gate passes every Nth tick under throttle");
eq(throttle_div(), 6, "throttle divisor is six frames in sixty");
SET.throttle = true;
FRAME_TICK.n = 0;
ok(typeof GAME_VERSION == "string" && GAME_VERSION == "1.50.0", "version stays at 1.47.0 or newer");
eq(SET.mem_cap_mb, 512, "memory limit defaults to 512 MB");
ok(quality_dpr() <= 1, "throttled render resolution stays at 1x");
SET.throttle = false;
ok(quality_dpr() >= 1, "throttle off keeps the quality profile resolution");
SET.throttle = true;

section("light grid stays bounded instead of scanning the whole viewport");
sys_world("reg146-light-1");
go_wild();
var lg_hero = hero();
var lg_probe = light_grid_at(lg_hero.pos.x, lg_hero.pos.y);
ok(typeof lg_probe == "number", "light_grid_at returns a level");
ok(!!LIGHT_GRID && LIGHT_GRID.size < 60000, "light grid holds bounded entries, not per-viewport lookups");
ok(!!LIGHT_TINT, "tint map builds beside the grid");
light_grid_reset();
eq(LIGHT_GRID, null, "light_grid_reset clears the grid");

section("melee weapon detection drives the close-range choice");
sys_world("reg146-weapon-1");
go_wild();
var mw_hero = hero();
mw_hero.gear.hand_r = null;
mw_hero.gear.hand_l = null;
eq(melee_weapon_of(mw_hero), null, "bare hands are not a melee weapon");
var bow_it = {
  id: uid(),
  kind: "weapon",
  name: "hunting bow",
  atk: 3,
  range: 5,
  ammo: "arrow",
  rar: 1,
  price: 12,
  tier: 1,
};
mw_hero.gear.hand_r = bow_it;
eq(melee_weapon_of(mw_hero), null, "a ranged weapon is not a melee weapon");
var sword_it = {
  id: uid(),
  kind: "weapon",
  name: "iron sword",
  atk: 3,
  rar: 1,
  price: 10,
  tier: 1,
};
mw_hero.gear.hand_l = sword_it;
eq(melee_weapon_of(mw_hero), sword_it, "a hand weapon without range counts as melee");
mw_hero.gear.hand_l = null;

section("bow-only hero shoots a close hostile instead of clubbing it");
sys_world("reg146-close-1");
go_wild();
var cls_hero = hero();
WORLD.mobs = [];
WORLD.npcs = [];
ix_dirty();
var cx_spot = null;
for (var cls_dx = 1; cls_dx <= 6; cls_dx++) {
  var cls_x = cls_hero.pos.x + cls_dx,
    cls_y = cls_hero.pos.y;
  set_tile(cls_x, cls_y, "g");
  if (!cx_spot) cx_spot = { x: cls_x, y: cls_y };
}
cls_hero.gear.hand_r = {
  id: uid(),
  kind: "weapon",
  name: "hunting bow",
  atk: 3,
  range: 5,
  ammo: "arrow",
  rar: 1,
  price: 12,
  tier: 1,
};
cls_hero.bag.push(gen_ammo("arrow", 10));
var cls_mob = gen_mob(1, false);
cls_mob.fac = "bandit";
cls_mob.calm = 0;
cls_mob.x = cx_spot.x;
cls_mob.y = cx_spot.y;
var cls_hp0 = cls_mob.hp;
add_mob(cls_mob);
var cls_log0 = LOG.lines.length;
var cls_turn0 = STATE.turn;
tap_action(cx_spot.x, cx_spot.y);
ok(
  LOG.lines.slice(cls_log0).some((lx) => /shoots/.test(lx.base || lx.m || "")),
  "the bow-only hero shoots at melee range instead of swinging",
);
ok(STATE.turn > cls_turn0, "the shot burns a turn");
ok(cls_mob.hp < cls_hp0, "the close shot deals damage");
eq(MAP.walk, null, "no walk starts for a close shot");

section("bow and sword hero melees a close hostile");
sys_world("reg146-both-1");
go_wild();
var bt_hero = hero();
WORLD.mobs = [];
WORLD.npcs = [];
ix_dirty();
var bt_spot = null;
for (var bt_dx = 1; bt_dx <= 6; bt_dx++) {
  var bt_x = bt_hero.pos.x + bt_dx,
    bt_y = bt_hero.pos.y;
  set_tile(bt_x, bt_y, "g");
  if (!bt_spot) bt_spot = { x: bt_x, y: bt_y };
}
bt_hero.gear.hand_r = {
  id: uid(),
  kind: "weapon",
  name: "hunting bow",
  atk: 3,
  range: 5,
  ammo: "arrow",
  rar: 1,
  price: 12,
  tier: 1,
};
bt_hero.gear.hand_l = {
  id: uid(),
  kind: "weapon",
  name: "iron sword",
  atk: 3,
  rar: 1,
  price: 10,
  tier: 1,
};
bt_hero.bag.push(gen_ammo("arrow", 10));
var bt_mob = gen_mob(1, false);
bt_mob.fac = "bandit";
bt_mob.calm = 0;
bt_mob.x = bt_spot.x;
bt_mob.y = bt_spot.y;
add_mob(bt_mob);
var bt_log0 = LOG.lines.length;
tap_action(bt_spot.x, bt_spot.y);
ok(
  LOG.lines.slice(bt_log0).some((lx) => /Player hits/.test(lx.base || lx.m || "")),
  "a melee weapon in hand swings instead of shooting",
);
ok(
  !LOG.lines.slice(bt_log0).some((lx) => /shoots/.test(lx.base || lx.m || "")),
  "the bow stays quiet when a melee weapon is equipped",
);

section("far hostile with a bow: walk to weapon range, then shoot");
sys_world("reg146-approach-1");
go_wild();
var ap_hero = hero();
WORLD.mobs = [];
WORLD.npcs = [];
ix_dirty();
var ap_mob = null;
for (var ap_dx = 1; ap_dx <= 40; ap_dx++) {
  var ap_x = ap_hero.pos.x + ap_dx,
    ap_y = ap_hero.pos.y;
  set_tile(ap_x, ap_y, "g");
  if (!ap_mob && ap_dx == 8) ap_mob = { x: ap_x, y: ap_y };
}
ap_hero.gear.hand_r = {
  id: uid(),
  kind: "weapon",
  name: "hunting bow",
  atk: 3,
  range: 5,
  ammo: "arrow",
  rar: 1,
  price: 12,
  tier: 1,
};
ap_hero.bag.push(gen_ammo("arrow", 10));
var ap_foe = gen_mob(1, false);
ap_foe.fac = "bandit";
ap_foe.calm = 0;
ap_foe.x = ap_mob.x;
ap_foe.y = ap_mob.y;
add_mob(ap_foe);
var ap_log0 = LOG.lines.length;
tap_action(ap_mob.x, ap_mob.y);
ok(!!MAP.walk, "an out-of-range shot starts an approach walk");
ok(!!MAP.walk && !!MAP.walk.then_shoot, "the approach walk carries a shoot plan");
function ap_shot_logged() {
  return LOG.lines.slice(ap_log0).some((lx) => /shoots/.test(lx.base || lx.m || ""));
}
for (var ap_round = 0; ap_round < 5 && !ap_shot_logged() && ap_foe.hp > 0; ap_round++) {
  var ap_steps = 0;
  while (MAP.walk && ap_steps < 150) {
    walk_step();
    ap_steps++;
  }
  if (MAP.timer) {
    clearInterval(MAP.timer);
    MAP.timer = null;
  }
  if (!MAP.walk && !ap_shot_logged()) tap_action(ap_foe.x, ap_foe.y);
}
ok(!MAP.walk, "the approach walk ends on its own");
ok(ap_shot_logged(), "the hero stops at weapon range and shoots");
ok(ap_foe.hp <= 0 || ap_foe.hp < ap_foe.hp_max, "the ranged shot lands");

section("no ranged weapon still chases to melee");
sys_world("reg146-chase-1");
go_wild();
var ch_hero = hero();
WORLD.mobs = [];
WORLD.npcs = [];
ix_dirty();
var ch_spot = null;
for (var ch_dx = 1; ch_dx <= 12; ch_dx++) {
  var ch_x = ch_hero.pos.x + ch_dx,
    ch_y = ch_hero.pos.y;
  set_tile(ch_x, ch_y, "g");
  if (!ch_spot && ch_dx == 8) ch_spot = { x: ch_x, y: ch_y };
}
var ch_foe = gen_mob(1, false);
ch_foe.fac = "bandit";
ch_foe.calm = 0;
ch_foe.x = ch_spot.x;
ch_foe.y = ch_spot.y;
add_mob(ch_foe);
var ch_log0 = LOG.lines.length;
tap_action(ch_spot.x, ch_spot.y);
ok(!!MAP.walk, "a fist hero walks toward the far hostile");
ok(!!MAP.walk && !!MAP.walk.then_ent, "the chase plan targets the entity");
var ch_steps = 0;
while (MAP.walk && ch_steps < 60) {
  walk_step();
  ch_steps++;
}
if (MAP.timer) {
  clearInterval(MAP.timer);
  MAP.timer = null;
}
ok(
  LOG.lines.slice(ch_log0).some((lx) => /Player hits/.test(lx.base || lx.m || "")),
  "the chase ends in melee",
);

section("walking over ruins never auto-loots them");
sys_world("reg146-ruin-1");
go_wild();
var ru_hero = hero();
WORLD.mobs = [];
WORLD.npcs = [];
ix_dirty();
var ru_x0 = ru_hero.pos.x;
for (var ru_dx = 1; ru_dx <= 4; ru_dx++) set_tile(ru_x0 + ru_dx, ru_hero.pos.y, "X");
var ru_log0 = LOG.lines.length;
for (var ru_mv = 0; ru_mv < 4; ru_mv++) {
  if (!walkable(ru_hero.pos.x + 1, ru_hero.pos.y)) break;
  player_act("move", 1, 0);
}
ok(
  !LOG.lines.slice(ru_log0).some((lx) => /Search result/.test(lx.base || lx.m || "")),
  "no search fires from walking over diggable ruins",
);
eq(Object.keys(STATE.searched || {}).length, 0, "no ruin gets marked searched by walking");

section("clicking a ruin lootable tile searches it once");
sys_world("reg146-click-1");
go_wild();
var ck_hero = hero();
WORLD.mobs = [];
WORLD.npcs = [];
ix_dirty();
var ck_x = ck_hero.pos.x + 1,
  ck_y = ck_hero.pos.y;
set_tile(ck_x, ck_y, "X");
eq(tile_lootable(ck_x, ck_y), true, "X tiles report lootable");
var ck_log0 = LOG.lines.length;
tap_action(ck_x, ck_y);
ok(
  LOG.lines.slice(ck_log0).some((lx) => /Search result/.test(lx.base || lx.m || "")),
  "tapping an adjacent diggable ruin searches it",
);
eq(Object.keys(STATE.searched).length, 1, "the searched marker lands on the ruin tile");
var ck_again = LOG.lines.length;
tap_action(ck_x, ck_y);
ok(
  LOG.lines.slice(ck_again).some((lx) => /already turned this place over/.test(lx.base || lx.m || "")),
  "a second search on the same ruin finds nothing",
);

section("far ruin taps walk there and search on arrival");
sys_world("reg146-farloot-1");
go_wild();
var fl_hero = hero();
WORLD.mobs = [];
WORLD.npcs = [];
ix_dirty();
var fl_x = fl_hero.pos.x + 4,
  fl_y = fl_hero.pos.y;
for (var fl_dx = 1; fl_dx <= 4; fl_dx++) set_tile(fl_hero.pos.x + fl_dx, fl_y, "g");
set_tile(fl_x, fl_y, "X");
tap_action(fl_x, fl_y);
ok(!!MAP.walk, "a far ruin tap starts a walk");
ok(!!MAP.walk && !!MAP.walk.then_loot, "the walk plans the loot on arrival");
var fl_steps = 0;
while (MAP.walk && fl_steps < 40) {
  walk_step();
  fl_steps++;
}
if (MAP.timer) {
  clearInterval(MAP.timer);
  MAP.timer = null;
}
ok(Object.keys(STATE.searched || {}).length >= 1, "the far ruin gets searched after the walk");

section("auto pickup stands down above the safe weight limit");
sys_world("reg146-weight-1");
go_wild();
var wt_hero = hero();
wt_hero.bag = [];
var wt_mat = gen_mat("stone block", 24);
wt_hero.bag.push(wt_mat);
var wt_caps = carry_caps(wt_hero);
ok(bag_weight(wt_hero) > wt_caps.w, "the hero is over the safe weight limit");
var wt_ground = { kind: "item", x: wt_hero.pos.x, y: wt_hero.pos.y, it: gen_item(1, "use") };
item_mass(wt_ground.it);
WORLD.ground.push(wt_ground);
var wt_bag_n = wt_hero.bag.length;
auto_pickup();
eq(wt_hero.bag.length, wt_bag_n, "auto pickup refuses items while over the safe limit");
ok(WORLD.ground.indexOf(wt_ground) >= 0, "the dropped item stays on the ground");
wt_hero.bag = [];
auto_pickup();
eq(wt_hero.bag.length, 1, "under the limit auto pickup takes the item again");
eq(WORLD.ground.indexOf(wt_ground), -1, "the pile clears once taken");
var wt_mat2 = gen_mat("stone block", 24);
wt_hero.bag.push(wt_mat2);
var wt_ground2 = { kind: "item", x: wt_hero.pos.x, y: wt_hero.pos.y, it: gen_item(1, "use") };
item_mass(wt_ground2.it);
WORLD.ground.push(wt_ground2);
ok(pickup() == true, "deliberate pickup still works while over the safe limit");
eq(wt_hero.bag.length, 3, "manual pickup lifts the item despite the weight");

section("inventory rows carry quick use and drop buttons");
sys_world("reg146-quick-1");
var qa_hero = hero();
qa_hero.bag = [];
var qa_use = gen_item(1, "use");
qa_hero.bag.push(qa_use);
var qa_inv_src = script_src("ui/ui_inv.js");
ok(qa_inv_src.indexOf("r2.appendChild(item_quick_acts(row));") >= 0, "inventory rows render the quick action row inline");
ok(qa_inv_src.indexOf('"Drop 1"') >= 0, "quick actions include an instant drop button");
var qa_ground_n = WORLD.ground.length;
drop_item(qa_hero.bag.indexOf(qa_use), 1);
eq(qa_hero.bag.length, 0, "drop_item removes the item from the bag");
eq(WORLD.ground.length, qa_ground_n + 1, "drop_item lays the item on the ground");
var qa_sword = { id: uid(), kind: "weapon", name: "iron sword", atk: 3, rar: 1, price: 10, tier: 1 };
qa_hero.bag.push(qa_sword);
eq(gear_use_verb(qa_sword), null, "plain weapons offer no gear use verb");
