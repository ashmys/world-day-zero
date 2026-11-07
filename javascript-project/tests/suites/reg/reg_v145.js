suite("regression", "v1.45.0 fixes");

section("audio manager split from 8-bit voice data");
sys_world("reg145-audio-1");
ok(typeof AUD.play == "function", "audio manager keeps the play entry point");
ok(typeof AUD.tone == "function" && typeof AUD.noise == "function", "manager owns the synth primitives");
ok(AUD.FX && typeof AUD.FX.chop == "function" && typeof AUD.FX.wdagger == "function", "8-bit voices live in their own script");
ok(AUD.FX.attack && AUD.FX.break && AUD.FX.quest && AUD.FX.seal, "effect voices all present");
ok(AUD.NAME_MAP && AUD.NAME_MAP.hit == "attack", "name map lives in the data script");
ok(AUD.RATE_MAP && AUD.RATE_MAP.mine == 0.8, "rate map lives in the data script");
eq(weapon_sfx_name("sword"), "wsword", "weapon voice map resolves");
eq(mob_hit_sfx_name({ fac: "beast" }), "vclaw", "mob voice map resolves");

section("smiths always stock arrows");
sys_world("reg145-smith-1");
var smith_ent = { role: "smith", id: uid(), x: 1, y: 1 };
smith_stock_guarantee(smith_ent);
var smith_arrows = null;
smith_ent.stock.forEach((it) => {
  if (it && it.kind == "ammo" && it.name == "arrow") smith_arrows = it;
});
ok(smith_arrows, "smith stock gains an arrow stack");
ok((smith_arrows.n || 0) >= 15, "arrow stack is a real bundle");
eq(smith_arrows.n0, smith_arrows.n, "arrows restock to their bundle size");
smith_stock_guarantee(smith_ent);
var arrow_stacks = 0;
smith_ent.stock.forEach((it) => {
  if (it && it.kind == "ammo" && it.name == "arrow") arrow_stacks++;
});
eq(arrow_stacks, 1, "re-guarantee never stacks a second arrow bundle");

section("materials never offer an equip path");
sys_world("reg145-mat-1");
var mat_hero = hero();
var mat_it = gen_mat("stone block", 3);
mat_hero.bag.push(mat_it);
var mat_bag_n = mat_hero.bag.length;
var mat_log0 = LOG.lines.length;
use_item(mat_hero.bag.indexOf(mat_it));
eq(mat_hero.bag.length, mat_bag_n, "using a material keeps it in the bag");
ok(
  LOG.lines.slice(mat_log0).some((lx) => /crafting material/.test(lx.base || lx.m || "")),
  "using a material logs info instead of equipping",
);
var mat_turn0 = STATE.turn;
use_item(mat_hero.bag.indexOf(mat_it));
eq(STATE.turn, mat_turn0, "the info branch burns no turn");
equip_item(mat_hero, mat_it, "hand_r");
eq(mat_hero.bag.length, mat_bag_n, "equip_item refuses materials");
ok(!mat_hero.gear.hand_r || mat_hero.gear.hand_r.kind != "mat", "no material lands in a hand slot");
mat_hero.bag = mat_hero.bag.filter((wx) => wx !== mat_it);

section("equipped gear gains use and drop verbs");
sys_world("reg145-gear-1");
var gear_hero = hero();
eq(gear_use_verb({ name: "sword", kind: "weapon", atk: 3 }), null, "plain weapons offer no use verb");
var torch_it = { name: "torch", kind: "use", torch: 6, price: 4 };
gear_hero.gear.hand_r = torch_it;
eq(gear_use_verb(torch_it), "Light", "an unlit torch offers Light");
gear_hero.torch_on = 1;
eq(gear_use_verb(torch_it), "Douse", "a lit torch offers Douse");
gear_hero.torch_on = 0;
gear_hero.gear.hand_r = null;
var drop_it = { name: "old shield", kind: "armor", slot: "hand", def: 1, price: 8, id: uid() };
gear_hero.gear.hand_l = drop_it;
var ground_n0 = WORLD.ground.length;
drop_gear("hand_l");
eq(WORLD.ground.length, ground_n0 + 1, "drop_gear puts the item on the ground");
ok(!gear_hero.gear.hand_l, "the slot empties after dropping");

section("ranged weapons shoot from either hand");
sys_world("reg145-bow-1");
go_wild();
var bow_hero = hero();
SET.act_counter = false;
stop_walk();
bow_hero.gear.hand_r = { name: "plain sword", kind: "weapon", atk: 4, slot: "hand", id: uid() };
bow_hero.gear.hand_l = { name: "short bow", kind: "weapon", atk: 2, range: 5, ammo: "arrow", id: uid() };
bow_hero.bag.push(gen_ammo("arrow", 6));
ok(ranged_weapon_of(bow_hero) && ranged_weapon_of(bow_hero).name == "short bow", "the off-hand bow answers as the ranged weapon");
var bow_foe = gen_mob(1, false);
bow_foe.fac = "bandit";
bow_foe.calm = 0;
bow_foe.hp = 40;
bow_foe.hp_max = 40;
bow_foe.x = bow_hero.pos.x + 3;
bow_foe.y = bow_hero.pos.y;
add_mob(bow_foe);
var bow_hp0 = bow_foe.hp;
ok(player_shoot(), "player_shoot fires with the bow in the off hand");
ok(bow_foe.hp < bow_hp0 || bow_foe.hp <= 0, "the shot lands on the hostile");
var arrows_left = 0;
bow_hero.bag.forEach((wx) => {
  if (wx.kind == "ammo" && wx.name == "arrow") arrows_left += wx.n || 0;
});
eq(arrows_left, 5, "one arrow left the quiver");
bow_hero.gear.hand_l = null;
bow_hero.gear.hand_r = null;

section("enemy trade inventory stacks identical wares");
sys_world("reg145-stack-1");
var stack_npc = { id: uid(), name: "hoarder", role: "traveler", gold: 50 };
stack_npc.inv = [
  { id: uid(), name: "sword", kind: "weapon", tier: 1, rar: 1, atk: 3, def: 0, n: 1, price: 10 },
  { id: uid(), name: "sword", kind: "weapon", tier: 1, rar: 1, atk: 3, def: 0, n: 1, price: 10 },
  { id: uid(), name: "sword", kind: "weapon", tier: 1, rar: 1, atk: 5, def: 0, n: 1, price: 10 },
];
npc_inv_stack(stack_npc);
eq(stack_npc.inv.length, 2, "identical swords merge into one stack");
ok(stack_npc.inv.some((wx) => (wx.n || 0) == 2), "the merged stack counts both swords");
stack_npc.inv.push({ id: uid(), name: "sword", kind: "weapon", tier: 1, rar: 1, atk: 9, def: 0, n: 1, price: 10 });
npc_inv_stack(stack_npc);
eq(stack_npc.inv.length, 3, "a differently rolled sword stays apart");
stack_npc.stock = [
  { id: uid(), name: "arrow", kind: "ammo", n: 8, n0: 8, price: 1, rar: 1 },
  { id: uid(), name: "arrow", kind: "ammo", n: 6, n0: 6, price: 1, rar: 1 },
];
npc_stock_stack(stack_npc);
eq(stack_npc.stock.length, 1, "stock arrow bundles merge");
eq(stack_npc.stock[0].n, 14, "merged stock carries both bundles");
eq(stack_npc.stock[0].n0, 14, "merged restock target sums");
section("bulk buy drains real stock only");
var rich_hero = hero();
rich_hero.gold = 40;
rich_hero.bag = [];
var bulk_it = stack_npc.stock[0];
var bought = trade_buy_many(stack_npc, bulk_it, 20);
eq(bought, 14, "bulk buy takes the whole bundle");
ok(stack_npc.stock.indexOf(bulk_it) < 0, "the empty bundle leaves the shelf");
var bag_arrows = 0;
rich_hero.bag.forEach((wx) => {
  if (wx.kind == "ammo" && wx.name == "arrow") bag_arrows += wx.n || 0;
});
eq(bag_arrows, 14, "bought arrows land in the bag");
var sold_out = { id: uid(), name: "potion", kind: "use", hp: 10, n: 1, price: 5, cd: 900, sold_t: STATE.turn + 500 };
stack_npc.stock = [sold_out];
eq(trade_buy_many(stack_npc, sold_out, 3), 0, "restocking sold-out wares refuse bulk buys");

section("entity carry cap drops loot for later chest stow");
sys_world("reg145-carry-1");
var carry_npc = { id: uid(), name: "porter", x: 3, y: 3, inv: [] };
carry_npc.inv.push(gen_mat("stone block", 20));
carry_npc.inv.push(gen_mat("wood", 20));
ok(ent_carry_kg(carry_npc) > ENT_CARRY_KG, "the porter is over the entity carry cap");
var carry_ground0 = WORLD.ground.length;
var dropped_n = ent_overweight_drop(carry_npc);
ok(dropped_n > 0, "overweight entities drop their least valuable goods");
ok(WORLD.ground.length > carry_ground0, "dropped loot lands on the ground");
ok(ent_carry_kg(carry_npc) <= ENT_CARRY_KG || dropped_n >= 3, "dropping relieves the cap or hits the per-tick bound");
var drop_pile = null;
WORLD.ground.forEach((tmp_g) => {
  if (tmp_g.kind == "item" && tmp_g.it && tmp_g.it.loot_of == carry_npc.id) drop_pile = tmp_g;
});
ok(drop_pile, "dropped loot is marked for its owner to re-collect");

section("hurt residents go home to bed and heal");
sys_world("reg145-sleep-1");
go_wild();
var sleepy = gen_npc("villager", 0, 0);
sleepy.fac = "town";
sleepy.tn = "1_1_v9";
sleepy.hp = 4;
sleepy.hp_max = 30;
sleepy.anchor = { x: hero().pos.x + 2, y: hero().pos.y };
sleepy.x = hero().pos.x;
sleepy.y = hero().pos.y;
add_npc(sleepy);
ok(ent_sleep_heal_tick(sleepy), "a hurt resident heads home");
sleepy.x = sleepy.anchor.x;
sleepy.y = sleepy.anchor.y;
var sleepy_hp0 = sleepy.hp;
ok(ent_sleep_heal_tick(sleepy), "at home the resident rests");
ok(sleepy.hp > sleepy_hp0, "resting at home mends wounds");
sleepy.hp = sleepy.hp_max;
eq(ent_sleep_heal_tick(sleepy), false, "a healthy resident does not sleep");

section("residents claim houses and chests land inside");
sys_world("reg145-house-1");
var house_reg = null;
WORLD.towns.forEach((tmp_t) => {
  if (!house_reg && chunk_ready(tmp_t.x, tmp_t.y)) house_reg = tmp_t;
});
ok(house_reg, "a loaded town exists for the house check");
if (house_reg) {
  var house_slots = town_building_spots(house_reg.sx, house_reg.sy, house_reg.x, house_reg.y).filter((sl) => !sl.kind);
  ok(house_slots.length > 0, "the town plan has plain houses for residents");
  var house_npc = { id: uid(), tn: house_reg.sx + "_" + house_reg.sy + "_v77", role: "traveler", fac: "town", x: house_reg.x, y: house_reg.y };
  var claimed = town_house_claim(house_reg, house_npc);
  ok(claimed, "a permanent resident claims a house");
  ok(!claimed.kind, "the claimed house is a plain residence, not a workshop");
  house_npc.house = { x: claimed.x, y: claimed.y, hw: claimed.hw, hh: claimed.hh };
  ok(house_npc.house.x == claimed.x, "the claim sticks to the resident");
  var twin = { id: uid(), tn: house_npc.tn, role: "traveler", fac: "town" };
  var reclamed = town_house_claim(house_reg, twin);
  ok(reclamed && reclamed.x == claimed.x && reclamed.y == claimed.y, "a respawned resident reclaims the same house");
  var spot_in = town_chest_spot(house_npc);
  ok(spot_in, "the resident chest finds a spot");
  var inside = false;
  house_slots.forEach((sl) => {
    if (Math.abs(spot_in.x - sl.x) <= sl.hw && Math.abs(spot_in.y - sl.y) <= sl.hh) inside = true;
  });
  ok(inside, "the chest spot sits inside the claimed house");
  var smith_npc = { id: uid(), tn: house_reg.sx + "_" + house_reg.sy + "_s0", role: "smith", fac: "town", anchor: { x: house_reg.x, y: house_reg.y } };
  var smith_house = town_resident_house(smith_npc);
  ok(smith_house && smith_house.kind == "smith", "the smith resolves to the smithy building");
}

section("los light grid casts shadows behind walls");
sys_world("reg145-light-1");
go_wild();
var light_hero = hero();
var saved_moon = typeof moon_light == "function" ? moon_light : null;
moon_light = function () {
  return 0;
};
var wall_x = light_hero.pos.x + 12;
var wall_y = light_hero.pos.y;
set_tile(wall_x, wall_y - 2, "H");
set_tile(wall_x, wall_y - 1, "H");
set_tile(wall_x, wall_y, "H");
set_tile(wall_x, wall_y + 1, "H");
set_tile(wall_x, wall_y + 2, "H");
set_tile(wall_x + 2, wall_y + 1, "g");
set_tile(wall_x + 2, wall_y + 2, "g");
set_tile(wall_x + 2, wall_y + 3, "g");
set_tile(wall_x + 2, wall_y + 4, "g");
set_tile(wall_x + 2, wall_y + 5, "g");
set_tile(wall_x + 1, wall_y + 5, "g");
STATE.extra_objs = STATE.extra_objs || {};
STATE.extra_objs[extra_obj_key(wall_x + 2, wall_y)] = "torch";
STATE.turn++;
light_grid_reset();
ok(light_grid_at(light_hero.pos.x + 1, light_hero.pos.y) > 0.03, "tiles beside the hero stay lit");
ok(light_grid_at(wall_x + 2, wall_y) > 0.03, "the torch lights its own tile");
ok(light_grid_at(wall_x + 2, wall_y + 5) > 0.03, "light reaches around the wall along a clear line");
ok(light_grid_at(wall_x - 1, wall_y) <= 0.03, "the wall casts a hard shadow on the far side");
var warm_hit = light_tint_at(wall_x + 2, wall_y);
ok(warm_hit && warm_hit.warm > 0, "torch tiles carry the warm tint");
delete STATE.extra_objs[extra_obj_key(wall_x + 2, wall_y)];
light_grid_reset();
if (saved_moon) moon_light = saved_moon;

section("quest map paints towns, buildings and mega icons");
ok(typeof town_shape == "function", "town shapes stay available to the map renderer");
var map_reg = WORLD.towns.length ? WORLD.towns[0] : null;
ok(map_reg, "a town exists for the map check");
if (map_reg) {
  var shape_spots = town_shape(map_reg.sx, map_reg.sy).spots;
  ok(shape_spots && shape_spots.length > 0, "the map can read building footprints without chunk gen");
}

section("debug build excludes the agent notes");
var sh_build = script_src("../build/build.sh");
ok(sh_build.indexOf("AGENT_NOTES.md") >= 0, "build.sh keeps agent notes out of the debug tree");
ok(sh_build.indexOf("AGENTS_NOTES.md") >= 0, "build.sh also guards the plural spelling");
ok(sh_build.indexOf("agent notes present") >= 0, "build.sh verifies the exclusion before zipping");
var bat_build = script_src("../build/build.bat");
ok(bat_build.indexOf("AGENT_NOTES.md") >= 0, "build.bat keeps agent notes out of the debug tree");
ok(bat_build.indexOf("agent notes present") >= 0, "build.bat verifies the exclusion before zipping");
