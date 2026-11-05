suite("regression", "v1.34.0 fixes");
section("menu stops gameplay");
sys_world("reg134-menu-1");
var hero_menu = hero();
hero_menu.pos.z = 0;
var turn_before_menu = STATE.turn;
run_to_menu();
eq(STATE.phase, "menu", "run_to_menu sets phase to menu");
eq(MAP.walk, null, "run_to_menu clears auto-walk");
player_act("wait");
eq(STATE.turn, turn_before_menu, "player actions are gated in menu phase");
eq(THROW, null, "throw aiming cleared");
eq(SHOOT_TGT, null, "shoot aiming cleared");
eq(TGT, null, "skill targeting cleared");
section("menu continue restores play");
eq(typeof auto_save, "function", "autosave available before continue");
chk("load_from auto restores play", function () {
  var ok_load = load_from("auto");
  if (!ok_load) throw new Error("load failed");
});
eq(STATE.phase, "play", "continue sets phase back to play");
section("doors open, close and block sight");
sys_world("reg134-door-1");
go_wild();
var door_hero = hero();
var dx0 = door_hero.pos.x + 1,
  dy0 = door_hero.pos.y;
set_tile(dx0, dy0, "D");
set_tile(door_hero.pos.x + 2, dy0, "g");
set_tile(door_hero.pos.x + 3, dy0, "g");
fov();
ok(door_state_closed(dx0, dy0), "doors default closed");
ok(opq(dx0, dy0), "closed door blocks sight");
var los_block_check = !los_clear(door_hero.pos.x, dy0, door_hero.pos.x + 3, dy0);
ok(los_block_check, "shot line blocked by closed door");
ok(walkable(dx0, dy0), "closed door stays walkable so auto-walk can pass");
fov();
door_toggle(dx0, dy0);
ok(!door_state_closed(dx0, dy0), "door toggles open");
ok(!opq(dx0, dy0), "open door does not block sight");
fov();
door_toggle(dx0, dy0);
ok(door_state_closed(dx0, dy0), "door toggles closed again");
section("auto-walk passes through an open door and it shuts behind");
sys_world("reg134-doorwalk-1");
go_wild();
var walk_hero = hero();
var wdx = walk_hero.pos.x + 2,
  wdy = walk_hero.pos.y;
set_tile(walk_hero.pos.x + 1, wdy, "F");
set_tile(wdx, wdy, "D");
set_tile(wdx + 1, wdy, "F");
set_tile(wdx + 2, wdy, "F");
ok(door_state_closed(wdx, wdy), "path door starts closed by default");
door_set(wdx, wdy, false);
ok(!door_state_closed(wdx, wdy), "door opened on purpose");
walk_hero.pos = { x: walk_hero.pos.x, y: wdy, z: walk_hero.pos.z || 0 };
fov();
start_walk(wdx + 2, wdy);
for (var walk_i = 0; walk_i < 40 && MAP.walk; walk_i++) walk_step();
eq(walk_hero.pos.x, wdx + 2, "auto-walk crossed the open door");
eq(walk_hero.pos.y, wdy, "auto-walk stayed on the row");
ok(door_state_closed(wdx, wdy), "door shut itself again behind the walker even though it was opened before");
ok(!MAP.walk, "auto-walk finished");
section("door auto-opens while an entity stands in it");
var occ_door_x = walk_hero.pos.x + 1,
  occ_door_y = walk_hero.pos.y + 1;
set_tile(occ_door_x, occ_door_y, "D");
ok(door_state_closed(occ_door_x, occ_door_y), "door closed for occupancy test");
var door_blocker = gen_mob(2, false);
door_blocker.x = occ_door_x;
door_blocker.y = occ_door_y;
add_mob(door_blocker);
ok(!door_closed_at(occ_door_x, occ_door_y), "closed door counts open while an entity stands in it");
ok(!opq(occ_door_x, occ_door_y), "occupied door does not block sight");
ix_zap(door_blocker);
WORLD.mobs = WORLD.mobs.filter((w) => w !== door_blocker);
ix_dirty();
ok(door_closed_at(occ_door_x, occ_door_y), "door closes again once the tile is empty");
section("adjacent interact reaches walls, doors and campfires");
sys_world("reg134-act-1");
go_wild();
var act_hero = hero();
var well_x = act_hero.pos.x + 1,
  well_y = act_hero.pos.y;
set_tile(well_x, well_y, "W");
act_hero.hydr = 40;
var act_turn0 = STATE.turn;
chk("interact_at drinks from an adjacent well", function () {
  var done = interact_at(well_x, well_y);
  if (!done) throw new Error("interact failed");
  end_turn();
});
gt(act_hero.hydr, 40, "well drink raises thirst");
eq(STATE.turn, act_turn0 + 1, "interact costs a turn");
var door_x2 = act_hero.pos.x - 1,
  door_y2 = act_hero.pos.y;
set_tile(door_x2, door_y2, "D");
chk("interact_at toggles an adjacent door", function () {
  var done = interact_at(door_x2, door_y2);
  if (!done) throw new Error("interact failed");
});
ok(!door_state_closed(door_x2, door_y2), "adjacent door interact opens the closed door");
var camp_x = act_hero.pos.y + 1 > 0 ? act_hero.pos.x : act_hero.pos.x;
set_tile(act_hero.pos.x, act_hero.pos.y + 1, "c");
act_hero.bag.push({
  id: uid(),
  kind: "use",
  name: "raw meat",
  tier: 1,
  rar: 1,
  raw: 1,
  cook_n: 2,
  feed: 6,
  price: 5,
});
var cooked_before = act_hero.bag.reduce((sum, it) => sum + (it.name == "cooked meat" ? it.n || 1 : 0), 0);
chk("interact_at cooks on an adjacent campfire", function () {
  var done = interact_at(act_hero.pos.x, act_hero.pos.y + 1);
  if (!done) throw new Error("interact failed");
  end_turn();
});
var cooked_after = act_hero.bag.reduce((sum, it) => sum + (it.name == "cooked meat" ? it.n || 1 : 0), 0);
var raw_left = act_hero.bag.filter((it) => it.raw).length;
eq(cooked_after, cooked_before + 2, "campfire cook yields cooked meat");
eq(raw_left, 0, "raw meat consumed by cooking");
section("ranged skills and shots reach NPC entities");
sys_world("reg134-range-1");
go_wild();
var range_hero = hero();
range_hero.skill_ids.push("bolt");
range_hero.mp = 60;
var foe_npc = gen_npc_wander("raider", range_hero.pos.x + 3, range_hero.pos.y);
add_npc(foe_npc);
set_stance(foe_npc.fac, "player", -1);
fov();
var bolt_tile = tgt_tiles("bolt", foe_npc.x, foe_npc.y);
ok(!!bolt_tile, "single-target skill accepts an NPC tile");
var hot_tiles = tgt_hot_tiles("bolt");
ok(
  hot_tiles.some((t) => t[0] == foe_npc.x && t[1] == foe_npc.y),
  "hot tiles highlight the NPC tile",
);
var npc_hp0 = foe_npc.hp;
var bolt_mp0 = range_hero.mp;
use_skill("bolt", { x: foe_npc.x, y: foe_npc.y });
ok(foe_npc.hp < npc_hp0 || foe_npc.hp <= 0, "bolt cast damages the hostile NPC");
var bolt_cost = bolt_mp0 - range_hero.mp;
gt(bolt_cost, 0, "bolt cast costs mana");
var civ_npc = gen_npc_wander("traveler", range_hero.pos.x - 2, range_hero.pos.y);
add_npc(civ_npc);
fov();
var civ_mp0 = range_hero.mp;
use_skill("bolt", { x: civ_npc.x, y: civ_npc.y });
eq(range_hero.mp, civ_mp0 - bolt_cost, "casting at a civilian still costs the turn");
ok(civ_npc.hp < civ_npc.hp_max || civ_npc.hp <= 0, "deliberate ranged cast can hit a civilian");
section("shoot and throw hit hostile NPCs");
var range_hero2 = hero();
range_hero2.gear.hand_r = {
  id: uid(),
  kind: "weapon",
  name: "hunting bow",
  slot: "hand",
  range: 5,
  ammo: "arrow",
  atk: 3,
  price: 10,
  rar: 1,
  tier: 1,
  cond: 100,
};
range_hero2.bag.push({ id: uid(), kind: "ammo", name: "arrow", n: 10, price: 1, rar: 1, tier: 1 });
var foe_npc2 = gen_npc_wander("raider", range_hero2.pos.x + 2, range_hero2.pos.y);
add_npc(foe_npc2);
set_stance(foe_npc2.fac, "player", -1);
fov();
var shot_y = range_hero2.pos.y;
for (var shot_dy = -3; shot_dy <= 3; shot_dy++) {
  var mid_x = range_hero2.pos.x + 1;
  var mid_o = obj_at(mid_x, range_hero2.pos.y + shot_dy);
  var mid_solid = mid_o && (DATA.objs[mid_o.k].block || DATA.objs[mid_o.k].solid);
  if (!mid_solid) {
    shot_y = range_hero2.pos.y + shot_dy;
    if (shot_dy != 0 || !mid_solid) break;
  }
}
if (shot_y != foe_npc2.y) {
  WORLD.npcs = WORLD.npcs.filter((w) => w !== foe_npc2);
  ix_dirty();
  foe_npc2.y = shot_y;
  add_npc(foe_npc2);
}
var foe2_hp0 = foe_npc2.hp;
chk("shoot_tile damages a hostile NPC", function () {
  var done = shoot_tile(foe_npc2.x, foe_npc2.y);
  if (!done) throw new Error("shot failed");
});
ok(foe_npc2.hp < foe2_hp0 || foe_npc2.hp <= 0, "hostile NPC takes the shot");
var throw_hero = hero();
throw_hero.bag.push({ id: uid(), kind: "weapon", name: "throwing knife", slot: "hand", atk: 2, dmg: 3, price: 4, rar: 1, tier: 1 });
var foe_npc3 = gen_npc_wander("raider", throw_hero.pos.x + 1, throw_hero.pos.y + 1);
add_npc(foe_npc3);
set_stance(foe_npc3.fac, "player", -1);
fov();
var foe3_hp0 = foe_npc3.hp;
var knife_i = throw_hero.bag.findIndex((it) => it.name == "throwing knife");
chk("throw_at damages a hostile NPC", function () {
  throw_at(knife_i, foe_npc3.x, foe_npc3.y);
});
ok(foe_npc3.hp < foe3_hp0 || foe_npc3.hp <= 0, "thrown item hits the hostile NPC");
section("adventurer schedule and dives");
sys_world("reg134-adv-1");
go_wild();
var adv_hero = hero();
var adv_a = gen_npc_wander("adventurer", adv_hero.pos.x + 6, adv_hero.pos.y);
adv_a.adv = 1;
adv_a.adv_gid = "g1";
adv_a.adv_state = "to_site";
adv_a.adv_site = { x: adv_hero.pos.x + 8, y: adv_hero.pos.y };
adv_a.adv_home = { x: adv_hero.pos.x + 6, y: adv_hero.pos.y };
add_npc(adv_a);
fov();
var adv_x0 = adv_a.x;
adv_act(adv_a);
ok(adv_a.adv_state == "to_site", "adventurer stays in to_site by day");
var adv_b = gen_npc_wander("adventurer", adv_hero.pos.x + 7, adv_hero.pos.y + 1);
adv_b.adv = 1;
adv_b.adv_gid = "g1";
adv_b.adv_state = "to_site";
adv_b.adv_site = { x: adv_a.x, y: adv_a.y };
adv_b.adv_home = adv_a.adv_home;
add_npc(adv_b);
adv_a.x = adv_b.x + 5;
ix_move(adv_a, adv_a.x - 5, adv_a.y);
var adv_bx0 = adv_b.x;
adv_act(adv_b);
ok(adv_b.adv_state == "to_site", "second member keeps the plan");
STATE.time.clock = 1200;
adv_act(adv_a);
ok(adv_a.adv_state != "to_site", "night shifts the adventurer off expedition duty");
STATE.time.clock = 600;
adv_a.adv_site = { x: adv_a.x + 1, y: adv_a.y };
adv_a.adv_state = "to_site";
adv_act(adv_a);
eq(adv_a.adv_z, 1, "adventurer at the cave mouth dives to depth 1");
var lay1 = WORLD.layers[1];
ok(!!lay1 && lay1.npcs.indexOf(adv_a) >= 0, "diving adventurer moves into the depth layer stash");
ok(WORLD.npcs.indexOf(adv_a) < 0, "diving adventurer leaves the surface list");
STATE.turn = adv_a.dive_due + 1;
adv_stash_tick();
ok(WORLD.npcs.indexOf(adv_a) >= 0, "dive due pulls the adventurer back to the surface");
eq(adv_a.adv_z, 0, "emerged adventurer is back on the surface");
eq(adv_a.adv_state, "return", "emerged adventurer heads home");
section("foreigners claim empty beds instead of births");
sys_world("reg134-town-1");
var town_reg = WORLD.towns[0];
ok(!!town_reg, "spawn town exists");
ensure_area(town_reg.x, town_reg.y);
var foreigner = gen_npc_wander("traveler", town_reg.x + 8, town_reg.y + 8);
add_npc(foreigner);
WORLD.ground.push({ kind: "item", x: town_reg.x + 2, y: town_reg.y + 2, it: gen_food_item("g") });
WORLD.ground.push({ kind: "item", x: town_reg.x - 2, y: town_reg.y + 2, it: gen_food_item("g") });
WORLD.ground.push({ kind: "item", x: town_reg.x + 2, y: town_reg.y - 2, it: gen_food_item("g") });
for (var food_i = 0; food_i < 24; food_i++) {
  var food_x = town_reg.x + (food_i % 5) - 2,
    food_y = town_reg.y + Math.floor(food_i / 5) - 2;
  if (!chunk_ready(food_x, food_y)) continue;
  WORLD.ground.push({ kind: "item", x: food_x, y: food_y, it: gen_food_item("g") });
}
STATE.bed_claims = {};
var arrived = false;
for (var tick_i = 0; tick_i < 400 && !arrived; tick_i++) {
  STATE.turn++;
  town_arrival_tick(town_reg);
  if (foreigner.tn) arrived = true;
}
ok(arrived, "foreigner claims a bed in town");
ok(String(foreigner.tn).indexOf(town_reg.sx + "_" + town_reg.sy + "_m") == 0, "claimed town slot registered");
eq(foreigner.fac, "town", "settled foreigner joins the townfolk");
ok(Object.keys(STATE.bed_claims).length >= 1, "bed claim stored");
var bed_key = null;
Object.keys(STATE.bed_claims).forEach((k2) => {
  if (!bed_key && STATE.bed_claims[k2] == foreigner.id) bed_key = k2;
});
ok(!!bed_key, "bed claim points at the foreigner");
ok(!!foreigner.anchor && (!!foreigner.move_tgt || dist(foreigner.x, foreigner.y, foreigner.anchor.x, foreigner.anchor.y) <= 7), "settler heads to or lives at the claimed bed");
var free_after = town_free_beds(town_reg);
ok(free_after.length >= 1, "spare beds remain for the next arrival");
ok(!free_after.some((b) => b.key == bed_key), "claimed bed is no longer free");
section("fps governor helpers");
ok(typeof frame_sched == "function", "frame scheduler exists");
ok(typeof fps_low == "function", "fps governor check exists");
eq(fps_low(), false, "headless node counts as focused");
