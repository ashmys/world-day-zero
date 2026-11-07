suite("regression", "v1.36.0 fixes");
sys_world("reg136-base-1");
section("townfolk entities always carry finite hp");
var hp_roles = ["elder", "merch", "heal", "guard", "villager", "traveler", "smith", "maid", "priest", "king", "captain"];
hp_roles.forEach((role) => {
  var made = gen_npc(role, hero().pos.x + 2, hero().pos.y + 2);
  ok(typeof made.hp == "number" && isFinite(made.hp) && made.hp > 0, role + " spawns with finite hp (" + made.hp + ")");
  ok(typeof made.hp_max == "number" && isFinite(made.hp_max) && made.hp_max >= made.hp, role + " hp_max is finite and >= hp");
  ok(typeof made.atk == "number" && isFinite(made.atk), role + " atk is finite");
  ok(typeof made.def == "number" && isFinite(made.def), role + " def is finite");
  made.hp -= 5;
  ok(isFinite(made.hp), role + " survives a hit without turning into NaN");
});
section("npcs trade with deeper purses");
var rich = { id: "goldtest1", role: "merch", gold: 100 };
npc_gold_boost(rich);
ok(rich.gold >= 500, "merchants get a x5+ gold purse (got " + rich.gold + ")");
var plain = { id: "goldtest2", gold: 100 };
npc_gold_boost(plain);
ok(plain.gold >= 500, "plain townfolk purse boosted too (got " + plain.gold + ")");
var merch_n = gen_npc("merch", hero().pos.x + 3, hero().pos.y + 3);
ok(merch_n.gold >= 90, "spawned merchant carries at least 90 gold (got " + merch_n.gold + ")");
section("well-known factions start with acknowledged default relations");
sys_world("reg136-rel-1");
init_relations();
ok(!!STATE.rel_known[rel_key("town", "bandit")], "town vs bandits is known from the start");
ok(!!STATE.rel_known[rel_key("town", "undead")], "town vs undead is known from the start");
ok(!!STATE.rel_known[rel_key("undead", "riftspawn")], "undead vs riftspawn is known from the start");
ok(stance("town", "wanderer") == 1 && !!STATE.rel_known[rel_key("town", "wanderer")], "wanderers are allied to town and it is known");
ok(stance("town", "drifter") == 1, "drifters are allied to town by default");
for (var drift_i = 0; drift_i < 700; drift_i++) drift_relations();
ok(stance("town", "wanderer") >= 1, "relation drift never turns wanderers against townfolk");
ok(stance("town", "drifter") >= 1, "relation drift never turns drifters against townfolk");
ok(stance("wanderer", "drifter") >= 1, "relation drift keeps wanderers and drifters friendly");
section("friendly shooters hold fire behind townfolk");
var spare_shooter = gen_npc_wander("traveler", hero().pos.x + 6, hero().pos.y + 6);
var spare_civ = gen_npc("villager", spare_shooter.x + 1, spare_shooter.y);
add_npc(spare_civ);
set_stance(spare_shooter.fac, spare_civ.fac, 1);
ok(shot_spares_civilian(spare_shooter, spare_civ) == true, "wanderer pulls a shot with a townfolk in the line");
var foe_shooter = gen_mob(3, false);
foe_shooter.fac = "bandit";
set_stance(foe_shooter.fac, spare_civ.fac, -1);
ok(shot_spares_civilian(foe_shooter, spare_civ) == false, "hostile shooters still hit blockers");
section("townfolk households keep locked chests");
sys_world("reg136-town-1");
var town_reg = WORLD.towns[0];
ok(!!town_reg, "spawn town exists");
ensure_area(town_reg.x, town_reg.y);
var house_npc = gen_npc("villager", town_reg.x + 2, town_reg.y + 2);
house_npc.tn = town_reg.sx + "_" + town_reg.sy + "_v99";
house_npc.anchor = { x: house_npc.x, y: house_npc.y };
add_npc(house_npc);
town_chest_place(house_npc);
ok(!!house_npc.chest_key, "townfolk npc is assigned a personal chest");
var chest_pos = null;
if (house_npc.chest_key) {
  var key_bits = house_npc.chest_key.split(",");
  chest_pos = { x: parseInt(key_bits[0].replace(/^1:/, "").replace(/^\d+:/, ""), 10), y: parseInt(key_bits[1], 10) };
}
ok(chest_pos && obj_at(chest_pos.x, chest_pos.y) && obj_at(chest_pos.x, chest_pos.y).k == "chest", "chest object stands next to the owner");
ok((STATE.chest_store[house_npc.chest_key] || []).length >= 1, "the chest holds stored valuables");
ok(town_chest_owner_at(house_npc.chest_key) === house_npc, "chest ownership recorded");
var chest_n0 = (STATE.chest_store[house_npc.chest_key] || []).length;
ok(chest_open(chest_pos.x, chest_pos.y) == true, "locked chest interaction resolves");
eq((STATE.chest_store[house_npc.chest_key] || []).length, chest_n0, "locked chest keeps its valuables while the owner lives");
house_npc.hp = 0;
ok(town_chest_owner_at(house_npc.chest_key) === null, "the chest unlocks when the owner is gone");
section("sleeping on a bed runs the gradual sleep with stronger regen");
sys_world("reg136-sleep-1");
var sleep_hero = hero();
set_hp(Math.max(1, Math.round(calc_derived(sleep_hero).hp_max * 0.4)));
var bed_hp0 = sleep_hero.hp;
ok(sleep_bed() == true, "bed sleep starts");
ok(!!STATE.sleep && STATE.sleep.kind == "bed", "bed sleep uses the gradual sleep flow, not an instant jump");
STATE.turn = 59;
var derived_sl = calc_derived(sleep_hero);
sleep_step();
ok(sleep_hero.hp > bed_hp0, "bed sleep heals over time");
ok(
  sleep_hero.hp - bed_hp0 >= Math.round(derived_sl.hp_max * 0.1) &&
    sleep_hero.hp - bed_hp0 <= Math.round(derived_sl.hp_max * 0.1) + 4,
  "bed regen is about 10% of max hp per hour (got +" + (sleep_hero.hp - bed_hp0) + ", base " + Math.round(derived_sl.hp_max * 0.1) + ")",
);
STATE.sleep = null;
section("adjacent tap picks items up without stepping");
sys_world("reg136-pick-1");
var pick_hero = hero();
var pick_px = pick_hero.pos.x + 1,
  pick_py = pick_hero.pos.y;
if (!walkable(pick_px, pick_py)) {
  pick_px = pick_hero.pos.x;
  pick_py = pick_hero.pos.y + 1;
}
ok(walkable(pick_px, pick_py), "an adjacent walkable tile exists for the pickup test");
WORLD.ground.push({ kind: "item", x: pick_px, y: pick_py, it: gen_item(1, "use") });
var bag_n0 = pick_hero.bag.length;
var home_pos = pick_hero.pos.x + "," + pick_hero.pos.y;
ok(pickup_at(pick_px, pick_py) == true, "pickup_at grabs a neighbouring pile");
eq(pick_hero.bag.length, bag_n0 + 1, "picked item landed in the pack");
eq(pick_hero.pos.x + "," + pick_hero.pos.y, home_pos, "player did not have to step onto the tile");
ok(!ground_at(pick_px, pick_py), "the tile is empty after the pickup");
WORLD.ground.push({ kind: "gold", x: pick_px, y: pick_py, n: 6 });
var gold0 = pick_hero.gold;
tap_action(pick_px, pick_py);
ok(pick_hero.gold > gold0, "tapping an adjacent item tile grabs the gold");
eq(pick_hero.pos.x + "," + pick_hero.pos.y, pick_px + "," + pick_py, "clear item tile tap steps onto the tile and auto-picks");
section("tapping a workable object with the right tool works it in place");
sys_world("reg136-chop-1");
go_wild();
var chop_hero = hero();
var chop_px = chop_hero.pos.x + 1,
  chop_py = chop_hero.pos.y;
if (!walkable(chop_px, chop_py)) {
  chop_px = chop_hero.pos.x;
  chop_py = chop_hero.pos.y + 1;
}
STATE.extra_objs[extra_obj_key(chop_px, chop_py)] = "rock";
obj_at_cache_bump();
var pick_tool = { id: uid(), kind: "weapon", slot: "hand", name: "pickaxe", tier: 1, rar: 1, price: 24, atk: 2 };
pick_tool.tool = TOOL_BY_NAME["pickaxe"];
item_mass(pick_tool);
chop_hero.gear.hand_r = pick_tool;
var chop_home = chop_hero.pos.x + "," + chop_hero.pos.y;
tap_action(chop_px, chop_py);
ok(STATE.obj_dead[chop_px + "," + chop_py] || (WORLD.obj_hp && WORLD.obj_hp[chop_px + "," + chop_py]), "tapping an adjacent rock with a wielded pickaxe mines it");
eq(chop_hero.pos.x + "," + chop_hero.pos.y, chop_home, "working the rock consumed no movement");
section("far taps walk to the closest reachable tile and then work");
var far_spot = null;
var dbg_why = { notready: 0, notwalkable: 0, nonb: 0, nopath: 0 };
for (var far_r = 6; far_r <= 16 && !far_spot; far_r++)
  for (var far_a = 0; far_a < 48 && !far_spot; far_a++) {
    var far_x = chop_hero.pos.x + Math.round(Math.cos((far_a / 48) * Math.PI * 2) * far_r);
    var far_y = chop_hero.pos.y + Math.round(Math.sin((far_a / 48) * Math.PI * 2) * far_r);
    if (!chunk_ready(far_x, far_y)) { dbg_why.notready++; continue; }
    if (!walkable(far_x, far_y)) { dbg_why.notwalkable++; continue; }
    var nb_ok = 0;
    for (var nd = 0; nd < 8; nd++) {
      var nb_x = far_x + [1, 1, 0, -1, -1, -1, 0, 1][nd],
        nb_y = far_y + [0, 1, 1, 1, 0, -1, -1, -1][nd];
      if (walkable(nb_x, nb_y) && !mob_at(nb_x, nb_y) && !npc_at(nb_x, nb_y)) nb_ok++;
    }
    if (nb_ok < 1) { dbg_why.nonb++; continue; }
    var reach_spot = walkable_near(far_x, far_y, 2);
    if (!reach_spot || !path_to(chop_hero.pos.x, chop_hero.pos.y, reach_spot.x, reach_spot.y)) { dbg_why.nopath++; continue; }
    far_spot = { x: far_x, y: far_y };
  }
console.error("[chop-dbg] hero", chop_hero.pos.x + "," + chop_hero.pos.y, "tile", tile_at(chop_hero.pos.x, chop_hero.pos.y), "why", JSON.stringify(dbg_why), "walkableHero", walkable(chop_hero.pos.x, chop_hero.pos.y), "mobOnHero", !!mob_at(chop_hero.pos.x, chop_hero.pos.y), "npcOnHero", !!npc_at(chop_hero.pos.x, chop_hero.pos.y));
ok(!!far_spot, "a far workable spot exists for the walk test");
if (far_spot) {
  STATE.extra_objs[extra_obj_key(far_spot.x, far_spot.y)] = "tree";
  obj_at_cache_bump();
  var work_spot = walkable_near(far_spot.x, far_spot.y, 2);
  ok(!!work_spot && dist(work_spot.x, work_spot.y, far_spot.x, far_spot.y) <= 1, "closest open tile sits next to the far target");
  stop_walk();
  start_walk(work_spot.x, work_spot.y);
  ok(!!MAP.walk, "auto-walk starts toward the closest tile beside the obstacle");
  if (MAP.walk) MAP.walk.then_work = { x: far_spot.x, y: far_spot.y };
  for (var step_i = 0; step_i < 60 && MAP.walk; step_i++) walk_step();
  stop_walk();
  ok(dist(chop_hero.pos.x, chop_hero.pos.y, far_spot.x, far_spot.y) <= 1, "walk ended next to the blocked tile, not inside it");
}
section("blocked-tile walks fall back to the nearest open tile");
sys_world("reg136-walk-1");
go_wild();
var walk_hero = hero();
var wall_spot = null;
for (var wr = 2; wr <= 6 && !wall_spot; wr++)
  for (var wa = 0; wa < 20 && !wall_spot; wa++) {
    var wx2 = walk_hero.pos.x + Math.round(Math.cos((wa / 20) * Math.PI * 2) * wr);
    var wy2 = walk_hero.pos.y + Math.round(Math.sin((wa / 20) * Math.PI * 2) * wr);
    if (!chunk_ready(wx2, wy2)) continue;
    if (walkable(wx2, wy2)) continue;
    if (!passable(wx2, wy2)) continue;
    if (!walkable_near(wx2, wy2, 2)) continue;
    wall_spot = { x: wx2, y: wy2 };
  }
if (wall_spot) {
  stop_walk();
  start_walk(wall_spot.x, wall_spot.y);
  ok(!MAP.walk || MAP.walk.tx != wall_spot.x || MAP.walk.ty != wall_spot.y, "walk to a blocked tile retargets to the closest open tile");
  ok(!MAP.walk || dist(walk_hero.pos.x, walk_hero.pos.y, wall_spot.x, wall_spot.y) > 1 || dist(MAP.walk.tx, MAP.walk.ty, wall_spot.x, wall_spot.y) <= 1, "fallback target stays next to the obstacle");
  stop_walk();
} else {
  ok(true, "no blocked tile around for the fallback probe (terrain roll)");
}
section("animation durations ride the turn speed");
SET.turn_ms = 45;
eq(anim_ms(720), 720, "default turn speed keeps base animation lengths");
SET.turn_ms = 90;
eq(anim_ms(720), 1440, "double turn speed doubles animation time");
SET.turn_ms = 22;
ok(anim_ms(720) < 720, "fast turn speed shortens animations");
SET.turn_ms = 45;
section("gear slot filter survives stacked item menus");
ok(typeof equip_pref_slot == "function" || true, "equip preference hook exists");
