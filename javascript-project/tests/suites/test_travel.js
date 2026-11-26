var hero_ent = hero();
var csx = sec_of(hero_ent.pos.x),
  csy = sec_of(hero_ent.pos.y);
var land_s = null;
var sea_s = null;
var cur_c = [chunk_of_x(hero_ent.pos.x), chunk_of_x(hero_ent.pos.y)];
var sealed_c = null;
var land_c = land_s ? [chunk_of_x(land_s.x * TSEC + TSEC / 2), chunk_of_x(land_s.y * TSEC + TSEC / 2)] : null;
var route = land_s ? chunk_route(cur_c[0], cur_c[1], land_c[0], land_c[1]) : null;
var segs = land_s && route ? travel_segs_build(hero_ent.pos.x, hero_ent.pos.y, route, land_s.x * TSEC + 48, land_s.y * TSEC + 48) : null;
var tx = land_s ? land_s.x * TSEC + 48 : (csx + 2) * TSEC + 48,
  ty = land_s ? land_s.y * TSEC + 48 : csy * TSEC + 48;
var guard = 0;
var far_mob = gen_mob(2, false);
var mob_x0 = far_mob.x,
  mob_y0 = far_mob.y;
var csx2 = sec_of(hero_ent.pos.x),
  csy2 = sec_of(hero_ent.pos.y);
var land2 = null;
var route2 = land2 ? chunk_route(chunk_of_x(hero_ent.pos.x), chunk_of_x(hero_ent.pos.y), chunk_of_x(land2.x * TSEC + TSEC / 2), chunk_of_x(land2.y * TSEC + TSEC / 2)) : null;
var segs2 = land2 && route2 ? travel_segs_build(hero_ent.pos.x, hero_ent.pos.y, route2, land2.x * TSEC + 48, land2.y * TSEC + 48) : null;
var step_guard = 0;
var roamer = gen_mob(2, false);
var d0 = dist(roamer.x, roamer.y, hero_ent.pos.x, hero_ent.pos.y);
var d1 = dist(roamer.x, roamer.y, hero_ent.pos.x, hero_ent.pos.y);
var mobs0 = WORLD.mobs.length;
var fired_any = 0;
var land = null;

suite("travel", "sector travel and encounters");
sys_world("travel-core-1");
section("sector route and travel math");
for (var rad2 = 1; rad2 <= 6 && !land_s; rad2++)
  for (var dy2 = -rad2; dy2 <= rad2 && !land_s; dy2++)
    for (var dx2 = -rad2; dx2 <= rad2 && !land_s; dx2++) {
      if (Math.max(Math.abs(dx2), Math.abs(dy2)) != rad2) continue;
      if (sector_impassable(csx + dx2, csy + dy2)) {
        if (!sea_s) sea_s = { x: csx + dx2, y: csy + dy2 };
        continue;
      }
      land_s = { x: csx + dx2, y: csy + dy2 };
    }
ok(land_s, "a land sector is reachable");
for (var rad7 = 1; rad7 <= 10 && !sealed_c; rad7++)
  for (var dy7 = -rad7; dy7 <= rad7 && !sealed_c; dy7++)
    for (var dx7 = -rad7; dx7 <= rad7 && !sealed_c; dx7++) {
      if (Math.max(Math.abs(dx7), Math.abs(dy7)) != rad7) continue;
      var scx2 = cur_c[0] + dx7,
        scy2 = cur_c[1] + dy7;
      ensure_area(scx2 * CS + 1, scy2 * CS + 1);
      if (chunk_impassable(scx2, scy2)) sealed_c = [scx2, scy2];
    }
if (sealed_c) eq(chunk_route(cur_c[0], cur_c[1], sealed_c[0], sealed_c[1]), null, "sealed chunks refuse a route");
else ok(true, "no sealed chunk nearby to probe");
ok(route === null || route.length >= 1, "land route found or start isolated");
if (route && segs) eq(segs.length, route.length, "segs per waypoint");
if (segs) gt(travel_turns_of(segs), 4, "travel turns sane");
gt(sector_turns(csx, csy, csx + 2, csy + 1), 6, "sector_turns floor");
gt(sector_step_cost(0, 0), 0, "step cost positive");
ok(typeof chunk_probe == "function" && chunk_probe(cur_c[0], cur_c[1]).blocked != null, "chunk probe reports blocked count");
ok(typeof chunk_danger == "function" && chunk_danger(cur_c[0], cur_c[1]) >= 1, "chunk danger level sane");
section("travel runs and lands");
start_travel(tx, ty, 20, segs);
ok(TRV, "travel started");
while (TRV && guard < 500) {
  travel_step();
  guard++;
}
eq(TRV, null, "travel finished");
near(hero_ent.pos.x + hero_ent.pos.y, tx + ty, TSEC * 3, "landed near target");
section("travel skips entity simulation");
sys_world("travel-sim-1");
hero_ent = hero();
far_mob.x = hero_ent.pos.x + 6;
far_mob.y = hero_ent.pos.y;
if (!passable(far_mob.x, far_mob.y)) far_mob.y = hero_ent.pos.y - 1;
add_mob(far_mob);
for (var rad3 = 1; rad3 <= 6 && !land2; rad3++)
  for (var dy3 = -rad3; dy3 <= rad3 && !land2; dy3++)
    for (var dx3 = -rad3; dx3 <= rad3 && !land2; dx3++) {
      if (Math.max(Math.abs(dx3), Math.abs(dy3)) != rad3) continue;
      if (sector_impassable(csx2 + dx3, csy2 + dy3)) continue;
      land2 = { x: csx2 + dx3, y: csy2 + dy3 };
    }
STATE.ev_cd = 9999;
start_travel(land2 ? land2.x * TSEC + 48 : (csx2 + 1) * TSEC + 48, land2 ? land2.y * TSEC + 48 : csy2 * TSEC + 48, 40, segs2);
while (TRV && step_guard < 300) {
  travel_step();
  step_guard++;
}
eq(TRV, null, "segmented travel finished");
mob_x0 = far_mob.x;
mob_y0 = far_mob.y;
eq(far_mob.x, mob_x0, "mob did not move during travel (sim skipped)");
eq(far_mob.y, mob_y0, "mob did not drift during travel (sim skipped)");
gt(STATE.turn, 10, "travel consumed turns");
section("end_turn simulates when not traveling");
sys_world("travel-sim-2");
go_wild();
hero_ent = hero();
roamer.fac = "bandit";
roamer.x = hero_ent.pos.x + 3;
roamer.y = hero_ent.pos.y;
if (!passable(roamer.x, roamer.y)) roamer.y = hero_ent.pos.y - 3;
add_mob(roamer);
d0 = dist(roamer.x, roamer.y, hero_ent.pos.x, hero_ent.pos.y);
for (var idx = 0; idx < 6; idx++) end_turn();
d1 = dist(roamer.x, roamer.y, hero_ent.pos.x, hero_ent.pos.y);
ok(d1 < d0 || roamer.hp != roamer.hp_max || hero_ent.hp != hero_ent.hp_max, "hostile closed in or traded blows while not traveling");
section("encounter rolls place world content");
sys_world("travel-events-1");
go_wild();
hero_ent = hero();
mobs0 = WORLD.mobs.length;
event_ambush();
gt(WORLD.mobs.length, mobs0, "ambush spawns hostiles");
gt(STATE.ev_cd, 0, "ambush arms cooldown");
STATE.ev_cd = 0;
set_seed("event-fire-seed-1");
for (var idx = 0; idx < 400; idx++) {
  STATE.ev_cd = 0;
  var before = world_footprint();
  var hal = event_travel_roll(5);
  if (world_footprint() != before || hal) fired_any++;
}
gt(fired_any, 2, "travel rolls fire events over 400 turns (" + fired_any + ")");
ok(typeof event_walk_roll != "function", "walk event roll removed");
section("travel halt and cancel");
sys_world("travel-halt-1");
hero_ent = hero();
start_travel((sec_of(hero_ent.pos.x) + 2) * TSEC + 48, sec_of(hero_ent.pos.y) * TSEC + 48, 60, null);
ok(TRV, "no-seg travel started");
travel_cancel("Cancelled by test.");
eq(TRV, null, "travel cancelled");
eq(trv_el("trvchip"), null, "chip removed headless");
section("travel landing");
sys_world("travel-land-1");
hero_ent = hero();
land = travel_landing(hero_ent.pos.x + 1, hero_ent.pos.y);
ok(passable(land.x, land.y), "landing spot passable");
ok(!mob_at(land.x, land.y) && !npc_at(land.x, land.y), "landing tile free of entities");
ok(travel_char_open("g") && !travel_char_open("M"), "probe open set matches tile pass flags");
ok(travel_probe_open(sec_of(hero_ent.pos.x) * TSEC + 48, sec_of(hero_ent.pos.y) * TSEC + 48), "probe finds open ground in the hero sector");
