suite("regression", "v1.40.0 fixes");
section("far tap on a walkable work tile lands on it, not beside it");
sys_world("reg140-tap-1");
go_wild();
var tap_hero = hero();
var tcx = tap_hero.pos.x,
  tcy = tap_hero.pos.y;
for (var cl_dy = -10; cl_dy <= 10; cl_dy++)
  for (var cl_dx = -10; cl_dx <= 10; cl_dx++) {
    set_tile(tcx + cl_dx, tcy + cl_dy, "g");
    STATE.obj_dead[extra_obj_key(tcx + cl_dx, tcy + cl_dy)] = 1;
    delete STATE.extra_objs[extra_obj_key(tcx + cl_dx, tcy + cl_dy)];
  }
obj_at_cache_bump();
WORLD.mobs = WORLD.mobs.filter((mob_ent) => dist(mob_ent.x, mob_ent.y, tcx, tcy) > 12);
ix_dirty();
ok(work_site(tcx + 7, tcy + 3) != null, "grass tile is a diggable work site");
ok(walkable(tcx + 7, tcy + 3), "grass work tile is walkable");
stop_walk();
start_walk(tcx + 7, tcy + 3);
for (var st1 = 0; st1 < 60 && MAP.walk; st1++) walk_step();
eq([tap_hero.pos.x, tap_hero.pos.y], [tcx + 7, tcy + 3], "far tap on a walkable work tile ends ON the tile");
section("blocked sites keep the adjacent approach");
var tree_x = tcx + 5,
  tree_y = tcy - 4;
delete STATE.obj_dead[extra_obj_key(tree_x, tree_y)];
STATE.extra_objs[extra_obj_key(tree_x, tree_y)] = "tree";
obj_at_cache_bump();
ok(!walkable(tree_x, tree_y), "tree tile is blocked");
var blocked_spot = walkable_near_path(tree_x, tree_y, 2);
ok(!!blocked_spot && dist(blocked_spot.x, blocked_spot.y, tree_x, tree_y) == 1, "blocked site still offers an adjacent approach");
delete STATE.extra_objs[extra_obj_key(tree_x, tree_y)];
obj_at_cache_bump();
section("biome borders blend in a dithered band");
REGION_TILE_CACHE = {};
BIO_CELL_CACHE = {};
BIO_CELL_N = 0;
var edge_hx = tap_hero.pos.x + 400,
  edge_hy = tap_hero.pos.y;
var mixed_edges = 0;
var sampled_edges = 0;
for (var probe_i = 0; probe_i < 40; probe_i++) {
  var px0 = edge_hx + probe_i * 13,
    py0 = edge_hy + ((probe_i * 29) % 211) - 105;
  var prev_ch = terrain_char_at(px0, py0, biome_table_at(px0, py0));
  for (var stp = 1; stp <= 40; stp++) {
    var cur_ch = terrain_char_at(px0 + stp, py0, biome_table_at(px0 + stp, py0));
    if (cur_ch != prev_ch) {
      sampled_edges++;
      var band = 0;
      for (var back = 1; back <= 8; back++) {
        var back_a = terrain_char_at(px0 + stp - back, py0, biome_table_at(px0 + stp - back, py0));
        var back_b = terrain_char_at(px0 + stp - back + 1, py0, biome_table_at(px0 + stp - back + 1, py0));
        if (back_a != cur_ch || back_b != prev_ch) band++;
      }
      if (band >= 2) mixed_edges++;
      prev_ch = cur_ch;
    }
  }
}
ok(sampled_edges > 10, "sampled enough biome edges (" + sampled_edges + ")");
ok(mixed_edges / Math.max(1, sampled_edges) >= 0.5, "most biome edges dither over several tiles (" + mixed_edges + "/" + sampled_edges + ")");
section("day entity sight radius math");
var day_hero = hero();
ok(view_range() * 3 >= 60, "day sight radius is 3x the base range (" + view_range() * 3 + ")");
ok(view_range() >= 8, "view radius stays inside the clamp");
section("chunk probe samples whole tiles and routes passable chunks");
var probe_cx = chunk_of_x(day_hero.pos.x),
  probe_cy = chunk_of_x(day_hero.pos.y);
ensure_area(probe_cx * CS + 1, probe_cy * CS + 1);
var probe_res = chunk_probe(probe_cx, probe_cy);
ok(DATA.tile_idx[probe_res.ch] != null, "chunk probe returns a real tile char, not undefined");
ok(probe_res.natural + probe_res.water > 0, "chunk probe tallies sampled tiles");
ok(!chunk_impassable(probe_cx, probe_cy), "the hero's own chunk is routable");
section("old 24-grid saves migrate into the 32 grid");
var old_chunks = [];
for (var oy = 0; oy < 2; oy++)
  for (var ox = 0; ox < 2; ox++) {
    var ot = "";
    for (var oi = 0; oi < 576; oi++) ot += String.fromCharCode(103 + ox + oy * 2);
    var os = new Uint8Array(576);
    for (var oj = 0; oj < 576; oj++) os[oj] = oj % 9 == 0 ? 1 : 0;
    old_chunks.push({ k: ox + "," + oy, v: 1, s: rle_pack(os), t: ot });
  }
var migrated = chunk_grid_migrate(old_chunks);
ok(migrated.length == 1 && migrated[0].k == "0,0", "2x2 old chunks re-slice into one new chunk");
ok(migrated[0].t.length == CS * CS, "migrated chunk matches the new CS");
eq(migrated[0].t[31], "h", "migrated tiles land at their absolute slots");
var partial = chunk_grid_migrate([{ k: "5,5", s: rle_pack(new Uint8Array(576)), t: old_chunks[0].t }]);
ok(partial.length == 0, "a lone old chunk regenerates instead of corrupting the grid");
unpack_world({ pois: [], towns: [], mobs: [], ground: [], npcs: [], z: 0, chunks: old_chunks });
ok(Object.keys(WORLD.chunks).length == 1, "unpack_world migrates old payloads without crashing");
sys_world("reg140-tap-1");
go_wild();
section("power of two chunk and sector sizes");
eq(CS, 32, "chunk size is 32");
eq(TSEC, 128, "sector size is 128");
eq(TSEC / CS, 4, "a sector is exactly 4x4 chunks");
ok((CS & (CS - 1)) == 0 && (TSEC & (TSEC - 1)) == 0, "both are powers of two");
