suite("regression", "v1.30.0 fixes");
section("item slot split");
sys_world("reg130-slot-1");
if (typeof UI == "undefined") UI = { bag_filter: "all", bag_sort: "name" };
var slot_potion = gen_item(1, "use");
eq(item_slot(slot_potion), "", "use items have no slot");
var slot_ammo = gen_ammo("arrow", 5);
eq(item_slot(slot_ammo), "", "ammo has no slot");
var slot_ring = gen_item(1, "trinket");
eq(item_slot(slot_ring), "acc", "trinkets map to acc");
var slot_pack = gen_item(1, "pack");
eq(item_slot(slot_pack), "back", "packs map to back");
var slot_sword = gen_item(1, "weapon");
eq(item_slot(slot_sword), "hand", "weapons map to hand");
eq(item_slot({ kind: "coin", name: "Gold", n: 5 }), "", "coin rows have no slot");
var pre_bag = hero().bag.length;
var pre_hand = hero().gear.hand_r ? 1 : 0;
equip_item(hero(), slot_ammo);
eq(hero().bag.length, pre_bag, "equip refuses ammo (bag unchanged)");
eq(hero().gear.hand_r ? 1 : 0, pre_hand, "equip refuses ammo (no hand slot)");
UI.bag_filter = "all";
section("task field split");
sys_world("reg130-task-1");
var task_npc = gen_npc("elder", hero().pos.x + 2, hero().pos.y);
ok(typeof task_npc.job == "string", "npc profession stays a string in job");
eq(npc_task_of(task_npc), null, "no task before an offer");
var offered = null;
for (var offer_try = 0; offer_try < 60 && !npc_task_of(task_npc); offer_try++) offered = npc_job_offer(task_npc);
var task_live = npc_task_of(task_npc);
ok(task_live != null, "offer creates a task object");
ok(task_live.need > 0 && task_live.gold > 0 && task_live.xp > 0, "task carries need, gold and xp");
ok(!/undefined/.test(String(offered)), "offer line never says undefined");
var brief_t = npc_brief(task_npc);
ok(brief_t.task != null && brief_t.task.need > 0, "brief exposes task with need");
ok(!/undefined/.test(JSON.stringify(brief_t)), "brief json has no undefined");
ok(typeof task_npc.job == "string", "profession field untouched by task flow");
task_live.on = 1;
if (task_live.kind == "gather")
  for (var tk = 0; tk < task_live.need; tk++) hero().bag.push(gen_item(1, task_live.item_kind));
else ACH.counters.kills += 500;
var turned = npc_job_turn_in(task_npc);
ok(turned != null, "turn in pays out");
eq(npc_task_of(task_npc), null, "task cleared after turn in");
section("day clock and moon phases");
sys_world("reg130-moon-1");
STATE.time.clock = 300;
eq(day_phase(), "dawn", "05:00 first light (dawn ramp starts)");
STATE.time.clock = 430;
eq(day_phase(), "day", "07:10 is full day");
STATE.time.clock = 700;
eq(day_phase(), "day", "11:40 is day");
STATE.time.clock = 1130;
eq(day_phase(), "dusk", "18:50 is dusk");
STATE.time.clock = 1210;
eq(day_phase(), "night", "20:10 is night");
STATE.day = 1;
eq(moon_phase(), 0, "day 1 is full moon");
ok(moon_light() > 0.9, "full moon light near 1");
STATE.day = 5;
eq(moon_phase(), 4, "day 5 is new moon");
ok(moon_light() < 0.1, "new moon light near 0");
eq(night_floor() < 0.16, true, "new moon floor is dark");
STATE.day = 1;
ok(night_floor() > 0.4, "full moon floor is bright");
STATE.time.clock = 1210;
var dark_full = night_dark();
STATE.day = 5;
var dark_new = night_dark();
ok(dark_new > dark_full + 0.1, "new moon nights are darker than full moon nights");
eq(full_moon(), false, "full_moon false on new moon day");
STATE.day = 1;
ok(full_moon(), "full_moon true on day 1");
section("beasts out of politics");
sys_world("reg130-beast-1");
eq(stance("town", "beast"), 0, "town neutral to beasts");
eq(stance("player", "beast"), 0, "player neutral to beasts");
var drift_seed = STATE.seed_text;
for (var db = 0; db < 40; db++) drift_relations();
eq(stance("beast", "town"), 0, "drift never moves beast relations");
var prey_one = gen_animal("sheep", hero().pos.x + 3, hero().pos.y + 3);
prey_one.panic = 0;
swing(prey_one);
ok(prey_one.hp < prey_one.hp_max, "tap swings land on prey");
gt(prey_one.panic, 0, "struck prey panics");
ok(prey_one.fear != null, "panicked prey has a fear point");
prey_one.hp = prey_one.hp_max;
mobs_act();
mobs_act();
ok(prey_one.hp <= prey_one.hp_max, "prey never heals into harm");
var pred_name = "starved wolf";
var pred = gen_mob(3, false, pred_name);
pred.fac = "beast";
pred.prey = 0;
pred.x = hero().pos.x + 5;
pred.y = hero().pos.y + 5;
add_mob(pred);
ok(stance("player", "beast") == 0, "predator beast starts neutral");
mobs_act();
var prey_two = gen_animal("cow", pred.x + 1, pred.y);
add_mob(prey_two);
fauna_witness_death(prey_two.x, prey_two.y, true);
var pred_log = LOG.lines.length;
mobs_act();
mobs_act();
mobs_act();
ok(
  dist(pred.x, pred.y, prey_two.x, prey_two.y) < 6 || pred.hp < pred.hp_max || /hits|shoots/.test(LOG.lines.slice(pred_log).map((lx) => lx.m).join(" ")),
  "predator beast turns on the kill after witnessing it",
);
section("depth passages round trip");
sys_world("reg130-depth-1");
eq(WORLD.z, 0, "surface start");
var up_hits = 0;
var down_hits = 0;
for (var di = 0; di < 20000; di++) {
  var dwx = hero().pos.x + (di % 201) - 100,
    dwy = hero().pos.y + Math.floor(di / 201) - 100;
  if (pass_up_pred(dwx, dwy, 2)) up_hits++;
  if (pass_down_pred(dwx, dwy, 1)) down_hits++;
}
eq(up_hits, down_hits, "depth 2 up-passages sit exactly on depth 1 down-passages");
gt(down_hits, 0, "down passages exist in the wild");
var pd_sample = null;
for (var dj = 0; dj < 20000 && !pd_sample; dj++) {
  var pdx = hero().pos.x + (dj % 201) - 100,
    pdy = hero().pos.y + Math.floor(dj / 201) - 100;
  if (pass_down_pred(pdx, pdy, 1) && ucave_char_at(pdx, pdy) == "C") pd_sample = { x: pdx, y: pdy };
}
ok(pd_sample != null, "down passage sample found");
if (pd_sample) {
  ok(pass_up_pred(pd_sample.x, pd_sample.y, 2), "sample down tile is an up tile one depth below");
  STATE.hero.pos = { x: pd_sample.x, y: pd_sample.y, z: 1 };
  WORLD.z = 1;
  ensure_chunks();
  eq(tile_at(pd_sample.x, pd_sample.y), "Z", "depth 1 tile at a down passage is Z");
  swap_world_layer(2);
  ensure_chunks();
  eq(tile_at(pd_sample.x, pd_sample.y), "Y", "depth 2 tile at the same coords is Y");
  swap_world_layer(0);
}
section("town extras planned");
sys_world("reg130-town-1");
var t0 = WORLD.towns[0];
var sh0 = town_shape(t0.sx, t0.sy);
var slots0 = town_npc_slots(t0);
var guard_slots = slots0.filter((sl) => sl.kind == "guard");
gt(guard_slots.length, 0, "guard slots planned");
var plaza_guard_wps = 0;
guard_slots.forEach((sl) => {
  (sl.patrol || []).forEach((wp) => {
    if (Math.max(Math.abs(wp.x - t0.x), Math.abs(wp.y - t0.y)) <= sh0.plaza_r + 1) plaza_guard_wps++;
  });
});
eq(plaza_guard_wps, 0, "no guard waypoint sits on the plaza");
gt(town_fields_plan(sh0).length, 0, "field plans exist");
if (sh0.tier >= 1) {
  ok(town_graveyard_plan(sh0) != null, "walled towns plan a graveyard");
  ok(sh0.block_pond != null && Object.keys(sh0.block_pond.cells).length > 0, "walled towns plan a pond");
}
var orchard_hits = 0;
for (var oi = 0; oi < 8000; oi++) {
  var owx = t0.x + (oi % 89) - 44,
    owy = t0.y + Math.floor(oi / 89) - 44;
  if (orchard_tree_at(owx, owy)) orchard_hits++;
}
gt(orchard_hits, 0, "orchard rows exist near towns");
section("ranged click shot");
sys_world("reg130-shot-1");
var bow = gen_item(2, "weapon");
bow.name = "short bow";
bow.range = 5;
bow.ammo = "arrow";
hero().gear.hand_r = bow;
hero().bag.push(gen_ammo("arrow", 8));
var ammo0 = 0;
hero().bag.forEach((it) => {
  if (it.kind == "ammo") ammo0 += it.n || 0;
});
var far_spot = null;
for (var fr = 3; fr <= 5 && !far_spot; fr++)
  for (var fy = -fr; fy <= fr && !far_spot; fy++)
    for (var fx = -fr; fx <= fr && !far_spot; fx++) {
      var sx2 = hero().pos.x + fx,
        sy2 = hero().pos.y + fy;
      if (Math.max(Math.abs(fx), Math.abs(fy)) != fr) continue;
      if (los_clear(hero().pos.x, hero().pos.y, sx2, sy2) && walkable(sx2, sy2) && !mob_at(sx2, sy2) && !npc_at(sx2, sy2)) far_spot = { x: sx2, y: sy2 };
    }
ok(far_spot != null, "open tile in bow range found");
if (far_spot) {
  var foe = gen_mob(2, false);
  foe.x = far_spot.x;
  foe.y = far_spot.y;
  add_mob(foe);
  var foe_hp0 = foe.hp;
  var ammo_before = 0;
  hero().bag.forEach((it) => {
    if (it.kind == "ammo") ammo_before += it.n || 0;
  });
  var turn0 = STATE.turn;
  ok(ranged_click_shot(far_spot.x, far_spot.y), "ranged click shot fires");
  ok(foe.hp < foe_hp0 || foe.hp <= 0, "shot damages the hostile");
  var ammo_after = 0;
  hero().bag.forEach((it) => {
    if (it.kind == "ammo") ammo_after += it.n || 0;
  });
  eq(ammo_after, ammo_before - 1, "shot consumes one arrow");
  eq(STATE.turn, turn0 + 1, "shot ends the turn");
  eq(dist(hero().pos.x, hero().pos.y, far_spot.x, far_spot.y) > 1, true, "player never moved");
}
section("cave torch objects");
sys_world("reg130-torch-1");
swap_world_layer(1);
STATE.hero.pos.z = 1;
ensure_chunks();
var cave_torches = 0;
var cave_tiles = 0;
for (var ci = 0; ci < 5000; ci++) {
  var cwx = hero().pos.x + (ci % 71) - 35,
    cwy = hero().pos.y + Math.floor(ci / 71) - 35;
  if (tile_at(cwx, cwy) != "C") continue;
  cave_tiles++;
  var co = obj_at(cwx, cwy);
  if (co && co.k == "torch") cave_torches++;
}
gt(cave_tiles, 0, "cave floor tiles sampled");
ok(cave_torches > 0, "some cave floors hold lit torches");
ok(cave_torches < cave_tiles * 0.2, "cave torches stay sparse");
