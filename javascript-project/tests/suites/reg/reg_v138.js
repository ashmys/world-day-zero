suite("regression", "v1.38.0 fixes");
sys_world("reg138-walk-1");
section("direct auto-walk lands exactly on a clicked walkable tile");
go_wild();
var walk_hero = hero();
var wcx = walk_hero.pos.x,
  wcy = walk_hero.pos.y;
for (var clear_dy = -9; clear_dy <= 9; clear_dy++)
  for (var clear_dx = -9; clear_dx <= 9; clear_dx++) {
    set_tile(wcx + clear_dx, wcy + clear_dy, "g");
    var clear_key = extra_obj_key(wcx + clear_dx, wcy + clear_dy);
    STATE.obj_dead[clear_key] = 1;
  }
obj_at_cache_bump();
WORLD.mobs = WORLD.mobs.filter((mob_ent) => dist(mob_ent.x, mob_ent.y, wcx, wcy) > 12);
WORLD.mobs.forEach((mob_ent) => {
  mob_ent.calm = 99999;
});
ix_dirty();
var wall_x = wcx + 6;
for (var wall_dy = -6; wall_dy <= 6; wall_dy++) set_tile(wall_x, wcy + wall_dy, "b");
set_tile(wall_x, wcy, "F");
set_tile(wall_x, wcy + 1, "F");
var direct_t = { x: wcx + 9, y: wcy + 1 };
ok(walkable(direct_t.x, direct_t.y), "target tile behind the wall gap is walkable");
stop_walk();
start_walk(direct_t.x, direct_t.y);
ok(!!MAP.walk, "auto-walk started toward the walkable target");
for (var steps1 = 0; steps1 < 80 && MAP.walk; steps1++) walk_step();
ok(!MAP.walk, "auto-walk finished");
eq([walk_hero.pos.x, walk_hero.pos.y], [direct_t.x, direct_t.y], "hero landed exactly on the clicked tile");
section("obstacle auto-walk stops on a reachable tile beside it");
var tree_x = wcx + 5,
  tree_y = wcy - 5;
delete STATE.obj_dead[extra_obj_key(tree_x, tree_y)];
STATE.extra_objs[extra_obj_key(tree_x, tree_y)] = "tree";
obj_at_cache_bump();
ok(!walkable(tree_x, tree_y), "tree tile is blocked");
ok(walkable_near(tree_x, tree_y, 4) != null, "open tiles exist around the tree");
var near_cand = walkable_near_path(tree_x, tree_y, 4);
ok(!!near_cand && walkable(near_cand.x, near_cand.y), "reachability-aware spot search returns an open tile");
ok(dist(near_cand.x, near_cand.y, tree_x, tree_y) <= 4, "spot is close to the obstacle");
stop_walk();
start_walk(tree_x, tree_y);
for (var steps2 = 0; steps2 < 80 && MAP.walk; steps2++) walk_step();
ok(!MAP.walk, "obstacle auto-walk finished");
eq(dist(walk_hero.pos.x, walk_hero.pos.y, tree_x, tree_y), 1, "hero stands beside the tree");
ok(walk_hero.pos.x != tree_x || walk_hero.pos.y != tree_y, "hero never lands on the blocked tile");
section("sealed walkable target routes around it instead of failing");
var sealed_x = wcx - 5,
  sealed_y = wcy - 5;
delete STATE.obj_dead[extra_obj_key(sealed_x, sealed_y)];
for (var seal_dy = -1; seal_dy <= 1; seal_dy++)
  for (var seal_dx = -1; seal_dx <= 1; seal_dx++) {
    if (seal_dx == 0 && seal_dy == 0) set_tile(sealed_x, sealed_y + seal_dy, "F");
    else set_tile(sealed_x + seal_dx, sealed_y + seal_dy, "b");
  }
obj_at_cache_bump();
WORLD.mobs.forEach((mob_ent) => {
  mob_ent.calm = 99999;
});
ok(walkable(sealed_x, sealed_y), "sealed pocket center is a walkable floor tile");
var sealed_spot = walkable_near_path(sealed_x, sealed_y, 4);
ok(!!sealed_spot, "walkable but walled target still finds an approach spot");
ok(walkable(sealed_spot.x, sealed_spot.y) && !mob_at(sealed_spot.x, sealed_spot.y), "approach spot is open");
stop_walk();
start_walk(sealed_x, sealed_y);
if (MAP.walk) for (var steps3 = 0; steps3 < 80 && MAP.walk; steps3++) walk_step();
ok(!MAP.walk, "sealed target walk ended on a tile beside it, not with a failure");
ok(dist(walk_hero.pos.x, walk_hero.pos.y, sealed_x, sealed_y) <= 4, "hero ended near the sealed target");
section("continue guard: slot readability");
sys_world("reg138-slot-1");
var slot_a = "reg138test";
del_slot(slot_a);
ok(slot_readable(slot_a) == false, "empty slot is not readable");
save_to(slot_a, true);
ok(slot_readable(slot_a) == true, "slot becomes readable after save_to");
ok(slot_info(slot_a) != null, "slot_info sees the fresh save");
del_slot(slot_a);
ok(slot_readable(slot_a) == false, "deleted slot is not readable again");
section("per-run action bar shortcuts");
sys_world("reg138-short-1");
var set_default = (SET.shortcuts || []).slice();
STATE.shortcuts = ["wait", "get", "inv"];
var bar = shortcut_bar_list();
eq(bar, ["wait", "get", "inv"], "run bar overrides the default while a run is active");
shortcut_bar_move("inv", -1);
eq(shortcut_bar_list(), ["wait", "inv", "get"], "reorder moves a button inside the run bar");
ok(shortcut_bar_is_run() == true, "editor targets the run while phase is play");
shortcut_bar_save_default();
eq(SET.shortcuts, ["wait", "inv", "get"], "run bar can be kept as the default for new runs");
SET.shortcuts = set_default;
shortcut_bar_reset();
ok(!STATE.shortcuts, "reset clears the run bar back to the default");
eq(shortcut_bar_list().join(","), set_default.join(","), "bar falls back to the default after reset");
section("mods panel lists custom mods only");
var starter_data = {
  name: "Starter Structures",
  structures: [
    { name: "Probe Tower", rows: ["bF"], pal: { b: "b", F: "F" }, spawn: { where: "wild", chance: 0.02, loot: 1 } },
  ],
};
var mod_n0 = mods_user_list().length;
ok(mod_register("starter", starter_data, true) == true, "starter pack registers as built-in");
var starter_entry = MODLIST.find((wx) => wx.id == "file_starter");
ok(!!starter_entry && starter_entry.builtin == true, "starter entry carries the builtin flag");
ok(mods_user_list().length == mod_n0, "built-in pack stays out of the mods panel list");
var custom_data = {
  name: "Probe Pack",
  structures: [
    { name: "Probe Hut", rows: ["FF"], pal: { F: "F" }, spawn: { where: "wild", chance: 0.02, loot: 1 } },
  ],
};
ok(mod_register("probe_hut", custom_data, false) == true, "custom folder mod registers");
ok(mods_user_list().some((wx) => wx.id == "file_probe_hut"), "custom mod shows in the panel list");
mod_remove("file_probe_hut");
ok(!MODLIST.some((wx) => wx.id == "file_probe_hut"), "custom mod can be removed again");
section("every flavor generates all of its biomes with own chances");
var FLAVORS = {
  fan: { fan: 5, grim: 0, sys: 0 },
  grim: { fan: 0, grim: 5, sys: 0 },
  sys: { fan: 0, grim: 0, sys: 5 },
};
var WILD = "gfhsmnsar";
Object.keys(FLAVORS).forEach((fk) => {
  for (var s = 0; s < 4; s++) {
    var seed = "reg138-biome-" + fk + "-" + s;
    sys_world(seed);
    STATE.flavor = clone(FLAVORS[fk]);
    STATE.flavor_key = flavor_key();
    BIOME_TABLE_CACHE = {};
    REGION_TILE_CACHE = {};
    BIO_CELL_CACHE = {};
    BIO_CELL_N = 0;
    var hx = hero().pos.x,
      hy = hero().pos.y;
    var tally = {};
    var wild_n = 0;
    var near = {};
    for (var dy = -360; dy <= 360; dy += 4)
      for (var dx = -360; dx <= 360; dx += 4) {
        var ch = terrain_char_at(hx + dx, hy + dy, biome_table_at(hx + dx, hy + dy));
        if (WILD.indexOf(ch) < 0) continue;
        tally[ch] = (tally[ch] || 0) + 1;
        wild_n++;
        if (Math.abs(dx) <= 80 && Math.abs(dy) <= 80) near[ch] = 1;
      }
    var expect = POOLS.biomes[STATE.flavor_key].map((b) => b[0]);
    var missing = expect.filter((c) => !tally[c]);
    var starved = expect.filter((c) => tally[c] && tally[c] / Math.max(1, wild_n) < 0.015);
    var max_share = 0;
    Object.keys(tally).forEach((k) => {
      var share = tally[k] / Math.max(1, wild_n);
      if (share > max_share) max_share = share;
    });
    ok(missing.length == 0, fk + " world " + seed + " generates every biome (missing: " + missing.join(",") + ")");
    ok(starved.length == 0, fk + " world " + seed + " keeps every biome above 1.5% (starved: " + starved.join(",") + ")");
    ok(max_share <= 0.62, fk + " world " + seed + " has no biome monoculture (max share " + Math.round(max_share * 100) + "%)");
    ok(Object.keys(near).length >= 3, fk + " world " + seed + " keeps spawn area varied (" + Object.keys(near).length + " biomes within 80 tiles)");
  }
});
