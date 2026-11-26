var saved_rad_150 = SET.view_rad;
var view_src_150 = script_src("game/world_view.js");
var mods_src_150 = script_src("ui/ui_mods.js");
var well_reg_150 = null;
var well_spot_150 = null;
var well_side_150 = null;
var buy_reg_150 = null;
var shop_npcs = [];
var merch_spot_150 = null;
var mkt_reg_150 = null;
var mkt_merch_150 = null;
var mkt_npcs = [];
var fauna_hero_150 = null;
var grass_spot_150 = null;
var hunt_hero_150 = null;
var hunt_grass_150 = null;
var guard_reg_150 = null;
var guard_spot_150 = null;
var guard_150 = null;
var guard_hp0_150 = 0;
var mended_150 = false;
var wander_hero_150 = null;
var wander_spot_150 = null;

function scan_town_tile(chars, reg) {
  var rr = Math.ceil(reg.r || TOWN_R);
  for (var tmp_r = 0; tmp_r <= rr + 2; tmp_r++) {
    for (var dy = -tmp_r; dy <= tmp_r; dy++)
      for (var dx = -tmp_r; dx <= tmp_r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != tmp_r) continue;
        var tx = reg.x + dx,
          ty = reg.y + dy;
        if (!chunk_ready(tx, ty)) continue;
        if (chars.indexOf(tile_at(tx, ty)) >= 0) return { x: tx, y: ty };
      }
  }
  return null;
}

function free_adjacent(spot) {
  if (!spot) return null;
  var offs = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, -1],
    [1, -1],
    [-1, 1],
  ];
  for (var idx = 0; idx < offs.length; idx++) {
    var nx = spot.x + offs[idx][0],
      ny = spot.y + offs[idx][1];
    if (!walkable(nx, ny) || mob_at(nx, ny) || npc_at(nx, ny)) continue;
    if (nx == hero().pos.x && ny == hero().pos.y) continue;
    return { x: nx, y: ny };
  }
  return null;
}

function market_ration_n(shop_ent) {
  var row = shop_ent.stock.filter((it) => it && it.name == "ration")[0];
  return row ? row.n || 0 : 0;
}

function drain_rations(shop_ent) {
  var row = shop_ent.stock.filter((it) => it && it.name == "ration")[0];
  if (row) {
    row.n = 0;
    row.sold_t = STATE.turn + 400;
  }
}

function scan_loaded_tile(chars, from_x, from_y, max_r) {
  for (var tmp_r = 1; tmp_r <= max_r; tmp_r++) {
    for (var dy = -tmp_r; dy <= tmp_r; dy++)
      for (var dx = -tmp_r; dx <= tmp_r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != tmp_r) continue;
        var tx = from_x + dx,
          ty = from_y + dy;
        if (!chunk_ready(tx, ty)) continue;
        if (chars.indexOf(tile_at(tx, ty)) >= 0 && walkable(tx, ty) && !mob_at(tx, ty) && !npc_at(tx, ty)) return { x: tx, y: ty };
      }
  }
  return null;
}

suite("regression", "v1.50.0 fixes");
section("view radius is fixed and only the settings dial moves it");
sys_world("reg150-view-1");
SET.view_rad = 20;
eq(view_range(), 20, "dial 20 gives a 20 tile reveal radius");
SET.view_rad = 56;
eq(view_range(), 56, "dial 56 gives a 56 tile reveal radius");
REN.zoom = 3;
REN.vw = 1400;
REN.vh = 900;
eq(view_range(), 56, "zooming out never grows the fixed radius");
REN.zoom = 40;
REN.vw = 320;
REN.vh = 240;
eq(view_range(), 56, "zooming in never shrinks the fixed radius");
REN.zoom = 26;
REN.vw = 640;
REN.vh = 400;
SET.view_rad = saved_rad_150;
ok(view_src_150.indexOf("SET.view_rad") >= 0, "the reveal radius reads the settings dial");
ok(mods_src_150.indexOf("view_rad", mods_src_150.indexOf("Render distance")) >= 0, "the Render distance dial stays in settings");
section("townfolk drink free at the town well");
sys_world("reg150-well-1");
well_reg_150 = WORLD.towns[0];
well_spot_150 = scan_town_tile("W", well_reg_150);
well_side_150 = free_adjacent(well_spot_150);
ok(!!well_reg_150, "spawn town exists");
ensure_area(well_reg_150.x, well_reg_150.y);
if (well_spot_150 && well_side_150) {
  hero().pos = { x: well_side_150.x + 1, y: well_side_150.y, z: 0 };
  ensure_area(hero().pos.x, hero().pos.y);
  var well_npc_150 = gen_npc("villager", well_side_150.x, well_side_150.y);
  well_npc_150.wander = 1;
  well_npc_150.fac = "town";
  well_npc_150.tn = well_reg_150.sx + "_" + well_reg_150.sy + "_t1";
  well_npc_150.feed = 90;
  well_npc_150.hydr = 20;
  add_npc(well_npc_150);
  var drank_150 = false;
  for (var wd_i = 0; wd_i < 40 && !drank_150; wd_i++) {
    needs_entities_tick();
    if (well_npc_150.hydr > 20) drank_150 = true;
  }
  ok(drank_150, "a thirsty townfolk drinks from the well water (hydr " + Math.round(well_npc_150.hydr) + ")");
  ok(well_npc_150.hydr >= 55, "the well refill is a deep drink");
} else {
  ok(true, "no well with a free side tile in the spawn town (terrain roll)");
}

section("hungry townfolk buy food from the food merchant");
sys_world("reg150-buy-1");
buy_reg_150 = WORLD.towns[0];
WORLD.npcs.filter((tmp_n) => tmp_n.role == "grocer").forEach((tmp_n) => ix_zap(tmp_n));
ix_dirty();
shop_npcs = [];
ensure_area(buy_reg_150.x, buy_reg_150.y);
if (shop_npcs.length) merch_spot_150 = { x: shop_npcs[0].x, y: shop_npcs[0].y };
if (!merch_spot_150) {
  var plaza_side = free_adjacent({ x: buy_reg_150.x, y: buy_reg_150.y });
  if (plaza_side) merch_spot_150 = plaza_side;
}
if (merch_spot_150) {
  hero().pos = { x: merch_spot_150.x + 2, y: merch_spot_150.y + 2, z: 0 };
  ensure_area(hero().pos.x, hero().pos.y);
  var merch_150 = gen_npc("grocer", merch_spot_150.x, merch_spot_150.y);
  add_npc(merch_150);
  food_market_restock(merch_150);
  var ration_row_150 = merch_150.stock.filter((it) => it && it.name == "ration")[0];
  ok(!!ration_row_150 && ration_row_150.n >= 6, "the food merchant opens with a ration stall (n " + (ration_row_150 ? ration_row_150.n : 0) + ")");
  var near_merch = free_adjacent(merch_spot_150);
  if (!near_merch) near_merch = { x: merch_spot_150.x, y: merch_spot_150.y + 1 };
  var buyer_150 = gen_npc("villager", near_merch.x, near_merch.y);
  buyer_150.wander = 1;
  buyer_150.fac = "town";
  buyer_150.tn = buy_reg_150.sx + "_" + buy_reg_150.sy + "_t2";
  buyer_150.inv = [];
  buyer_150.gold = 50;
  buyer_150.feed = 20;
  buyer_150.hydr = 90;
  buyer_150.anchor = { x: near_merch.x, y: near_merch.y };
  add_npc(buyer_150);
  var bought_150 = false;
  var merch_gold0_150 = merch_150.gold || 0;
  for (var bb_i = 0; bb_i < 40 && !bought_150; bb_i++) {
    needs_entities_tick();
    if (buyer_150.inv.some((it) => it && it.feed > 0)) bought_150 = true;
  }
  ok(bought_150, "the hungry townfolk buys food from the merchant");
  ok(merch_150.gold > merch_gold0_150 && buyer_150.gold < 50, "gold moved from buyer to merchant purse");
  var ate_150 = false;
  for (var ba_i = 0; ba_i < 40 && !ate_150; ba_i++) {
    needs_entities_tick();
    if (buyer_150.feed > 20) ate_150 = true;
  }
  ok(ate_150, "the bought ration is eaten from the pack (feed " + Math.round(buyer_150.feed) + ")");
} else {
  ok(true, "no merchant or plaza spot for the buy test (terrain roll)");
}

section("the food market restocks to feed the town every day and pays wages");
sys_world("reg150-market-1");
mkt_reg_150 = WORLD.towns[0];
mkt_npcs = WORLD.npcs.filter((tmp_n) => tmp_n.role == "grocer");
ensure_area(mkt_reg_150.x, mkt_reg_150.y);
if (mkt_npcs.length) mkt_merch_150 = mkt_npcs[0];
if (!mkt_merch_150) {
  var mkt_side = free_adjacent({ x: mkt_reg_150.x, y: mkt_reg_150.y });
  if (mkt_side) {
    mkt_merch_150 = gen_npc("grocer", mkt_side.x, mkt_side.y);
    mkt_merch_150.tn = mkt_reg_150.sx + "_" + mkt_reg_150.sy + "_s9";
    add_npc(mkt_merch_150);
  }
}
if (mkt_merch_150) {
  var wage_npc_150 = gen_npc("villager", mkt_merch_150.x + 1, mkt_merch_150.y);
  wage_npc_150.fac = "town";
  wage_npc_150.tn = mkt_reg_150.sx + "_" + mkt_reg_150.sy + "_t3";
  wage_npc_150.gold = 10;
  add_npc(wage_npc_150);
  if (ration_row_exists(mkt_merch_150)) drain_rations(mkt_merch_150);
  var wage_gold0_150 = wage_npc_150.gold;
  var ration_n0_150 = market_ration_n(mkt_merch_150);
  STATE.turn = 1440;
  npc_stock_tick();
  var wage_paid_150 = wage_npc_150.gold > wage_gold0_150;
  ok(wage_paid_150, "townfolk stock up gold from the daily wage (+" + (wage_npc_150.gold - wage_gold0_150) + ")");
  var ration_n1_150 = market_ration_n(mkt_merch_150);
  ok(ration_n1_150 > ration_n0_150 || (!ration_row_exists(mkt_merch_150) && ration_n1_150 >= 6), "the merchant restocks rations for the day (n " + ration_n1_150 + ")");
  var pop_150 = food_market_pop(mkt_merch_150);
  var target_150 = Math.min(48, 6 + Math.ceil(pop_150 * 1.2));
  ok(ration_n1_150 >= target_150, "the stall holds enough rations for the whole town (target " + target_150 + ")");
  STATE.turn = 1441;
} else {
  ok(true, "no merchant for the market restock test (terrain roll)");
}
function ration_row_exists(shop_ent) {
  return !!shop_ent.stock.filter((it) => it && it.name == "ration")[0];
}
section("animals graze and drink from their surroundings");
sys_world("reg150-fauna-1");
go_wild();
fauna_hero_150 = hero();
grass_spot_150 = scan_loaded_tile("ghn", fauna_hero_150.pos.x, fauna_hero_150.pos.y, 24);
if (grass_spot_150) {
  fauna_hero_150.pos = { x: grass_spot_150.x + 1, y: grass_spot_150.y, z: 0 };
  ensure_area(fauna_hero_150.pos.x, fauna_hero_150.pos.y);
  if (!walkable(fauna_hero_150.pos.x, fauna_hero_150.pos.y) || mob_at(fauna_hero_150.pos.x, fauna_hero_150.pos.y))
    fauna_hero_150.pos = { x: grass_spot_150.x, y: grass_spot_150.y + 1, z: 0 };
  var sheep_150 = gen_animal("sheep", grass_spot_150.x, grass_spot_150.y);
  add_mob(sheep_150);
  sheep_150.feed = 20;
  sheep_150.hydr = 80;
  var grazed_150 = false;
  for (var gz_i = 0; gz_i < 40 && !grazed_150; gz_i++) {
    needs_entities_tick();
    if (sheep_150.feed > 20) grazed_150 = true;
  }
  ok(grazed_150, "a hungry sheep grazes the grass it stands on (feed " + Math.round(sheep_150.feed) + ")");
} else {
  ok(true, "no grass tile near the wild spot (terrain roll)");
}
var river_spot_150 = scan_loaded_tile("vwo", fauna_hero_150.pos.x, fauna_hero_150.pos.y, 24);
if (river_spot_150) {
  var river_side_150 = free_adjacent(river_spot_150);
  if (river_side_150) {
    var deer_150 = gen_animal("sheep", river_side_150.x, river_side_150.y);
    add_mob(deer_150);
    deer_150.feed = 80;
    deer_150.hydr = 20;
    fauna_hero_150.pos = { x: river_side_150.x + 1, y: river_side_150.y, z: 0 };
    ensure_area(fauna_hero_150.pos.x, fauna_hero_150.pos.y);
    var sipped_150 = false;
    for (var rs_i = 0; rs_i < 40 && !sipped_150; rs_i++) {
      needs_entities_tick();
      if (deer_150.hydr > 20) sipped_150 = true;
    }
    ok(sipped_150, "a thirsty animal drinks from the river beside it (hydr " + Math.round(deer_150.hydr) + ")");
  } else ok(true, "river found but no free side tile (terrain roll)");
} else {
  ok(true, "no open water near the wild spot (terrain roll)");
}

section("hostile predators hunt prey when starving");
sys_world("reg150-hunt-1");
go_wild();
hunt_hero_150 = hero();
hunt_grass_150 = scan_loaded_tile("gfh", hunt_hero_150.pos.x, hunt_hero_150.pos.y, 24);
if (hunt_grass_150) {
  hunt_hero_150.pos = { x: hunt_grass_150.x + 2, y: hunt_grass_150.y + 2, z: 0 };
  ensure_area(hunt_hero_150.pos.x, hunt_hero_150.pos.y);
  if (!walkable(hunt_hero_150.pos.x, hunt_hero_150.pos.y) || mob_at(hunt_hero_150.pos.x, hunt_hero_150.pos.y) || npc_at(hunt_hero_150.pos.x, hunt_hero_150.pos.y))
    hunt_hero_150.pos = { x: hunt_grass_150.x + 1, y: hunt_grass_150.y + 2, z: 0 };
  var prey_150 = gen_animal("sheep", hunt_grass_150.x, hunt_grass_150.y);
  add_mob(prey_150);
  prey_150.feed = 80;
  prey_150.hydr = 80;
  var wolf_150 = gen_mob(2, false);
  wolf_150.x = hunt_grass_150.x + 1;
  wolf_150.y = hunt_grass_150.y;
  if (!walkable(wolf_150.x, wolf_150.y) || mob_at(wolf_150.x, wolf_150.y)) {
    var wolf_side = free_adjacent(hunt_grass_150);
    if (wolf_side) {
      wolf_150.x = wolf_side.x;
      wolf_150.y = wolf_side.y;
    }
  }
  add_mob(wolf_150);
  wolf_150.feed = 20;
  wolf_150.hydr = 90;
  wolf_150.calm = 0;
  var prey_hp0_150 = prey_150.hp;
  var hunted_150 = false;
  for (var ht_i = 0; ht_i < 40 && !hunted_150; ht_i++) {
    needs_entities_tick();
    if (WORLD.mobs.indexOf(prey_150) < 0 || prey_150.hp < prey_hp0_150 || wolf_150.feed > 20) hunted_150 = true;
  }
  ok(hunted_150, "a starving predator hunts the nearest prey animal");
} else {
  ok(true, "no open tile for the hunt test (terrain roll)");
}

section("guards mend their wounds at their post");
sys_world("reg150-guard-1");
guard_reg_150 = WORLD.towns[0];
ensure_area(guard_reg_150.x, guard_reg_150.y);
guard_spot_150 = free_adjacent({ x: guard_reg_150.x, y: guard_reg_150.y }) || { x: guard_reg_150.x + 1, y: guard_reg_150.y };
guard_150 = gen_npc("guard", guard_spot_150.x, guard_spot_150.y);
guard_150.fac = "town";
guard_150.tn = guard_reg_150.sx + "_" + guard_reg_150.sy + "_g9";
guard_150.anchor = { x: guard_150.x, y: guard_150.y };
guard_150.hp = Math.max(1, Math.round(guard_150.hp_max * 0.3));
guard_hp0_150 = guard_150.hp;
add_npc(guard_150);
mended_150 = ent_sleep_heal_tick(guard_150);
ok(mended_150 && guard_150.hp > guard_hp0_150, "a wounded guard rests and heals at their anchor");
section("wanderers forage for food piles in the wilds");
sys_world("reg150-wander-1");
go_wild();
wander_hero_150 = hero();
wander_spot_150 = scan_loaded_tile("gRtF", wander_hero_150.pos.x, wander_hero_150.pos.y, 24);
if (wander_spot_150) {
  wander_hero_150.pos = { x: wander_spot_150.x + 4, y: wander_spot_150.y, z: 0 };
  ensure_area(wander_hero_150.pos.x, wander_hero_150.pos.y);
  if (!walkable(wander_hero_150.pos.x, wander_hero_150.pos.y))
    wander_hero_150.pos = { x: wander_spot_150.x, y: wander_spot_150.y + 4, z: 0 };
  var pile_150 = { kind: "item", x: wander_spot_150.x, y: wander_spot_150.y, it: stock_use("ration", 1) };
  WORLD.ground.push(pile_150);
  var drifter_150 = gen_npc_wander("traveler", wander_hero_150.pos.x, wander_hero_150.pos.y);
  drifter_150.inv = [];
  drifter_150.feed = 20;
  drifter_150.hydr = 90;
  add_npc(drifter_150);
  var foraged_150 = false;
  for (var wf_i = 0; wf_i < 60 && !foraged_150; wf_i++) {
    needs_entities_tick();
    if (drifter_150.feed > 20 || WORLD.ground.indexOf(pile_150) < 0) foraged_150 = true;
  }
  ok(foraged_150, "a starving wanderer seeks out and eats a wild food pile");
} else {
  ok(true, "no open tile for the wanderer forage test (terrain roll)");
}
SET.view_rad = saved_rad_150;
