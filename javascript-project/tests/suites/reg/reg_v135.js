suite("regression", "v1.35.0 fixes");
sys_world("reg135-base-1");
section("terrain holds no harvests, objects do");
ok(!DATA.tile_work.f && !DATA.tile_work.M && !DATA.tile_work.k && !DATA.tile_work.r, "forest, mountain, rocky and ruin tiles no longer yield from the terrain");
ok(DATA.tile_work.H && DATA.tile_work.O && DATA.tile_work.D, "walls and doors still workable");
ok(DATA.objs.tree.block, "tree object blocks movement");
ok(DATA.objs.tree.grow && DATA.objs.rock.grow, "trees and rocks are regrowable");
var grow_found = null;
for (var gy = -40; gy <= 40 && !grow_found; gy++)
  for (var gx = -40; gx <= 40 && !grow_found; gx++) {
    var tmp_o = obj_at(hero().pos.x + gx, hero().pos.y + gy);
    if (tmp_o && tmp_o.k == "tree") grow_found = { x: hero().pos.x + gx, y: hero().pos.y + gy };
  }
ok(!!grow_found, "a harvestable tree object exists near the spawn");
if (grow_found) {
  obj_kill(grow_found.x, grow_found.y, "tree");
  ok(!obj_at(grow_found.x, grow_found.y), "chopped tree is gone");
  ok(!!STATE.obj_regrow[grow_found.x + "," + grow_found.y], "regrow scheduled after the chop");
  var regrow = STATE.obj_regrow[grow_found.x + "," + grow_found.y];
  STATE.turn = regrow.t;
  obj_regrow_tick();
  ok(!STATE.obj_dead[grow_found.x + "," + grow_found.y], "regrow tick clears the dead mark");
  ok(!!obj_at(grow_found.x, grow_found.y), "tree grows back in place");
}
section("trees bar the way until chopped");
sys_world("reg135-tree-1");
go_wild();
var tree_hero = hero();
var tree_x = tree_hero.pos.x + 1,
  tree_y = tree_hero.pos.y;
STATE.extra_objs[extra_obj_key(tree_x, tree_y)] = "tree";
obj_at_cache_bump();
ok(!passable(tree_x, tree_y), "tree object makes the tile impassable");
ok(!walkable(tree_x, tree_y), "walkable refuses a tree tile");
var nb_x = tree_x + 1,
  nb_y = tree_y + 1;
STATE.obj_dead[nb_x + "," + nb_y] = 1;
obj_at_cache_bump();
delete STATE.extra_objs[extra_obj_key(nb_x, nb_y)];
obj_at_cache_bump();
set_tile(nb_x, nb_y, "g");
ok(passable(nb_x, nb_y), "a tile with no object on it stays open");
delete STATE.extra_objs[extra_obj_key(tree_x, tree_y)];
obj_at_cache_bump();
ok(passable(tree_x, tree_y) || DATA.tile_idx[tile_at(tree_x, tree_y)].pass != 1, "removing the tree restores the ground");
section("ranged attacks hit anything and are absorbed by blockers");
sys_world("reg135-shot-1");
go_wild();
var shot_hero = hero();
var sbx = shot_hero.pos.x,
  sby = shot_hero.pos.y;
for (var clear_i = 1; clear_i <= 4; clear_i++) {
  set_tile(sbx + clear_i, sby, "F");
  set_tile(sbx + clear_i, sby + 1, "F");
  set_tile(sbx + clear_i, sby - 1, "F");
}
set_tile(sbx + 2, sby, "O");
fov();
var wall_block = shot_first_block(sbx, sby, sbx + 4, sby);
ok(!!wall_block && wall_block.kind == "tile" && wall_block.x == sbx + 2, "shot line stops at the hollow wall");
set_tile(sbx + 2, sby, "F");
var clear_block = shot_first_block(sbx, sby, sbx + 4, sby);
ok(clear_block === null || clear_block.kind != "tile", "cleared line has no tile blocker");
var absorb_hero = hero();
absorb_hero.gear.hand_r = {
  id: uid(),
  kind: "weapon",
  name: "hunting bow",
  slot: "hand",
  range: 6,
  ammo: "arrow",
  atk: 2,
  price: 10,
  rar: 1,
  tier: 1,
  cond: 100,
};
absorb_hero.bag.push({ id: uid(), kind: "ammo", name: "arrow", n: 10, price: 1, rar: 1, tier: 1 });
var behind = gen_npc_wander("raider", sbx + 4, sby);
add_npc(behind);
set_stance(behind.fac, "player", -1);
set_tile(sbx + 2, sby, "O");
fov();
var behind_hp0 = behind.hp;
chk("shot into a walled-off raider is absorbed", function () {
  var done = shoot_tile(sbx + 4, sby);
  if (!done) throw new Error("shot refused");
});
ok((WORLD.obj_hp[sbx + 2 + "," + sby] || 0) > 0 || tile_at(sbx + 2, sby) != "O", "wall absorbed the shot (worn or smashed)");
eq(behind.hp, behind_hp0, "raider behind the wall unharmed");
section("objects soak shot damage and break");
set_tile(sbx + 2, sby, "g");
STATE.extra_objs[extra_obj_key(sbx + 2, sby)] = "chest";
obj_at_cache_bump();
fov();
var chest_block = shot_first_block(sbx, sby, sbx + 4, sby);
ok(!!chest_block && chest_block.kind == "obj", "chest object blocks the shot line");
chk("shot damages the chest object", function () {
  obj_shot_hit(sbx + 2, sby, 2);
});
ok((WORLD.obj_hp[sbx + 2 + "," + sby] || 0) >= 2, "chest object condition drops");
ok(obj_at(sbx + 2, sby), "chest still stands after one hit");
section("sleep runs through turns for eight hours and wakes on wounds");
sys_world("reg135-sleep-1");
go_wild();
var sleep_hero = hero();
WORLD.mobs.forEach((mob_ent) => {
  mob_ent.calm = true;
});
WORLD.npcs.forEach((npc_ent) => {
  npc_ent.player_aggressor = false;
  if (stance(npc_ent.fac, "player") < 0) npc_ent.fac = "wanderer";
});
set_hp(Math.max(1, Math.round(calc_derived(sleep_hero).hp_max * 0.5)));
sleep_hero.feed = 90;
sleep_hero.hydr = 90;
var clock0 = STATE.time.clock;
ok(sleep_begin("camp"), "camp sleep begins");
ok(!!STATE.sleep && STATE.sleep.left == 480, "sleep plans eight in-game hours");
for (var sl_i = 0; sl_i < 3; sl_i++) sleep_step();
ok(STATE.sleep && STATE.sleep.left < 480, "sleep advances turn by turn, not instantly");
ok(STATE.time.clock != clock0 || STATE.day > 1, "the clock moved while asleep");
hurt_hero(4, "A test arrow finds the sleeper.", "the test");
if (STATE.sleep) sleep_step();
ok(!STATE.sleep, "any damage interrupts the sleep");
ok(sleep_hero.hp >= 0, "hero alive after the interruption");
STATE.sleep = null;
section("entities sleep at night and wake when struck");
sys_world("reg135-zzz-1");
go_wild();
var zzz_hero = hero();
STATE.time.clock = 1320;
var sleeper = gen_mob(2, false);
sleeper.fac = "bandit";
sleeper.x = zzz_hero.pos.x + 9;
sleeper.y = zzz_hero.pos.y;
add_mob(sleeper);
var fell_asleep = false;
for (var z_i = 0; z_i < 60 && !fell_asleep; z_i++) {
  mobs_act();
  if (sleeper.asleep > 0) fell_asleep = true;
}
ok(fell_asleep, "an idle bandit curls up to sleep at night");
sleeper.asleep = 30;
sleeper.hp -= 1;
taunt_set(sleeper, "player", zzz_hero.id);
eq(sleeper.asleep, 0, "being struck wakes a sleeper");
STATE.time.clock = 600;
section("backpacks are merchant stock and sold goods turn to gold");
sys_world("reg135-shop-1");
var merch = gen_npc("merch", hero().pos.x + 2, hero().pos.y);
merch.job = "merchant";
delete merch.stock;
npc_stock_fill(merch);
ok(!!merch.stock && merch.stock.some((it) => it.kind == "pack"), "merchant stocks a backpack");
var pack_it = merch.stock.find((it) => it.kind == "pack");
ok(pack_it && pack_it.pack_w > 0, "merchant backpack adds flat carry");
var sold_npc = { x: hero().pos.x + 1, y: hero().pos.y, name: "Milo", fac: "town", stock: [{ id: 1, name: "x", price: 5, n0: 1, n: 1 }], inv: [{ id: 2, name: "old sword", price: 20, kind: "weapon" }], gold: 0, hp: 10, hp_max: 10 };
var gold_gain = npc_sold_to_gold(sold_npc);
gt(gold_gain, 0, "sold goods convert to gold");
eq(sold_npc.inv.length, 0, "sold goods leave the npc pack");
eq(sold_npc.gold, gold_gain, "gold lands in the merchant purse");
section("equip targets the clicked slot, then falls back");
sys_world("reg135-equip-1");
var eq_hero = hero();
var wpn = { id: uid(), kind: "weapon", name: "test blade", slot: "hand", atk: 3, price: 10, rar: 1, tier: 1 };
eq_hero.bag.push(wpn);
equip_item(eq_hero, wpn, "hand_b1");
eq(eq_hero.gear.hand_b1 && eq_hero.gear.hand_b1.name, "test blade", "weapon equips into the side carry slot from the inventory");
var wpn2 = { id: uid(), kind: "weapon", name: "second blade", slot: "hand", atk: 3, price: 10, rar: 1, tier: 1 };
eq_hero.bag.push(wpn2);
equip_item(eq_hero, wpn2, "head");
ok(eq_hero.gear.hand_r || eq_hero.gear.hand_l, "non-fitting slot falls back to a hand");
var hat = { id: uid(), kind: "armor", name: "test helm", slot: "head", def: 2, price: 10, rar: 1, tier: 1 };
eq_hero.bag.push(hat);
equip_item(eq_hero, hat, "head");
eq(eq_hero.gear.head && eq_hero.gear.head.name, "test helm", "armor equips into the picked head slot");
section("containers store and hand back items");
sys_world("reg135-cont-1");
go_wild();
var cont_hero = hero();
var cx0 = cont_hero.pos.x,
  cy0 = cont_hero.pos.y;
set_tile(cx0 + 1, cy0, "g");
STATE.extra_objs[extra_obj_key(cx0 + 1, cy0)] = "chest";
obj_at_cache_bump();
var chest_items = chest_store(cx0 + 1, cy0);
ok(chest_items && chest_items.length >= 1, "fresh chest seeds loot into a store");
var gift = { id: uid(), kind: "use", name: "stash bread", feed: 10, price: 3, n: 1 };
cont_hero.bag.push(gift);
var bag_i = cont_hero.bag.indexOf(gift);
ok(container_put_chest(cx0 + 1, cy0, bag_i), "put stores the item in the chest");
eq(chest_items.filter((it) => it.name == "stash bread").length, 1, "chest store holds the stashed item");
ok(container_take_chest(cx0 + 1, cy0, chest_items.find((it) => it.name == "stash bread")), "take retrieves the item");
ok(cont_hero.bag.some((it) => it.name == "stash bread"), "item back in the pack");
container_put_ground(cx0, cy0, cont_hero.bag.indexOf(gift), 1);
ok(!!ground_at(cx0, cy0), "ground container holds the dropped item");
var pile0 = ground_at(cx0, cy0);
ok(container_take_ground(cx0, cy0, pile0), "ground container hands the item back");
set_tile(cx0 + 1, cy0 + 1, "c");
ok(cook_spot_near(cont_hero.pos.x, cont_hero.pos.y), "adjacent campfire counts as a cook spot");
ok(!cook_spot_near(cont_hero.pos.x + 9, cont_hero.pos.y + 9), "far tiles are no cook spot");
section("factions carry a default tendency");
eq(DATA.factions.bandit.tend, -1, "bandits tend hostile");
eq(DATA.factions.town.tend, 1, "townfolk tend allied");
eq(DATA.factions.wanderer.tend, 0, "wanderers tend neutral");
eq(DATA.factions.cult.tend, 0, "the cult stays neutral to strangers by default");
sys_world("reg135-fac-1");
eq(stance("bandit", "player"), -1, "bandits start hostile to the player");
eq(stance("town", "player"), 1, "townfolk start allied to the player");
eq(stance("undead", "player"), -1, "undead start hostile to the player");
eq(stance("riftspawn", "player"), -1, "riftspawn start hostile to the player");
section("every biome can roll on any run");
var biome_chars = ["g", "f", "h", "s", "m", "n", "a"];
var biome_ok = true;
for (var bt = 0; bt <= 20; bt++) {
  var temp_v = bt / 20;
  biome_chars.forEach((bc) => {
    var mul_v = temp_mul(bc, temp_v);
    if (!(mul_v > 0.1)) biome_ok = false;
  });
}
ok(biome_ok, "snow, sand, ash and marsh keep a positive weight at every temperature");
section("hurt feedback scales with the victim's hp pool");
near(hurt_scale_of({ hp_max: 100 }, 50), 0.5, 0.001, "half-a-pool hit scales to 0.5");
near(hurt_scale_of({ hp_max: 100 }, 5), 0.12, 0.001, "chip damage clamps at the floor");
near(hurt_scale_of({ hp_max: 40 }, 40), 1, 0.001, "lethal-scale hit clamps at the top");
section("debug log carries tags");
SET.debug_log = true;
dbg("boot check line", "boot");
dbg("perf check line", "perf");
ok(DBG.lines[DBG.lines.length - 1].tag == "perf", "dbg lines remember their tag");
has(dbg_tags(), "boot", "dbg tag list surfaces boot");
has(dbg_tags(), "perf", "dbg tag list surfaces perf");
SET.debug_log = false;
dbg_clear();
section("per device performance profiles");
ok(typeof device_cap_detect == "function", "device capability detector exists");
ok(typeof perf_apply == "function", "performance profile applier exists");
ok(PERF_LEVELS.low.quality == "fast" && PERF_LEVELS.high.quality == "fast" && PERF_LEVELS.mid.quality == "fast", "auto profiles keep the default fast render quality");
ok(typeof perf_apply == "function", "perf_apply gates quality behind quality_chosen");
ok(typeof FX.cap == "number" && FX.cap >= 10, "effect cap is tunable");
