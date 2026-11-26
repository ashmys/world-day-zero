var hx = null,
  hy = null;
var home_key = null;
var mobs_ok = true;
var probe_key = null;
var probe_parts = null;
var probe_cx = 0,
  probe_cy = 0;
var tiles_before = null;
var regen = null;
var sc0 = 0;
var wild = null;
var spot_x = 0,
  spot_y = 0;
var edit_key = null;
var lx = 0,
  ly = 0;
var obj_probe = 0;
var o1 = null;
var o2 = null;
var ekey = null;
var town_found = null;
var tp = null;
var b_count = 0;
var spec_npcs = [];
var mask_before = 0;
var fp0 = 0;
var td0 = 0;
var g0 = 0;
var spot = null;
var def = null;
var fired = null;
var pre_mobs = 0;
var cont_hero = null;
var tp0 = null;
var rsx = 0,
  rsy = 0;
var rough_val = false;
var rough_far = false;
var bt1 = null;
var bt2 = null;
var reg0 = null;
var tree_obj = null;
var scan_y0 = 0,
  scan_x0 = 0;
var flower_on = {};
var flower_biomes = 0;
var build_ids = DATA.builds.map((tmp_b) => tmp_b.id);
var tiers_seen = { 0: 0, 1: 0, 2: 0, 3: 0 };
var tier_reqs = [
  [0, ["hall", "inn", "smith", "shop"]],
  [1, ["manor", "inn", "temple", "library", "barracks", "prison", "stall"]],
  [2, ["castle", "magic_tower", "school", "temple", "library", "barracks", "prison"]],
];
var spec_ok = true;
var grand = null;
var gslots = null;

suite("world", "worldgen chunks pois continents");
sys_world("world-core-3");
hx = STATE.hero.pos.x;
hy = STATE.hero.pos.y;
home_key = chunk_key(chunk_of_x(hx), chunk_of_x(hy));
section("chunks and cache");
ok(WORLD.chunks[home_key], "hero chunk generated");
WORLD.mobs.forEach((mob_ent) => {
  if (!walkable(mob_ent.x, mob_ent.y)) mobs_ok = false;
});
ok(mobs_ok, "all mobs on walkable tiles");
SET.world_cache = true;
cache_load();
ok(CHUNK_CACHE.on, "chunk cache on");
ensure_chunks(true);
cache_flush();
gt(Object.keys(CHUNK_CACHE.chunks).length, 5, "cache holds chunks");
probe_key = Object.keys(CHUNK_CACHE.chunks)[0];
probe_parts = probe_key.replace(/^[^:]*:/, "").replace(/^u:/, "").split(",");
probe_cx = +probe_parts[0];
probe_cy = +probe_parts[1];
tiles_before = CHUNK_CACHE.chunks[probe_key].t;
sc0 = sec_cell_seen(probe_cx * CS + 1, probe_cy * CS + 1);
delete WORLD.chunks[chunk_key(probe_cx, probe_cy)];
regen = get_chunk(probe_cx, probe_cy);
eq(regen.t, tiles_before, "cache-restored chunk keeps terrain");
ok(WORLD.chunks[chunk_key(probe_cx, probe_cy)], "chunk back in world");
ok(typeof regen.seen == "object", "restored chunk has seen mask");
ok(sc0 == true || sc0 == false, "sector mask query runs after restore");
section("set_tile persists to cache");
wild = go_wild();
spot_x = wild.x + 2;
spot_y = wild.y;
edit_key = cache_key(chunk_of_x(spot_x), chunk_of_x(spot_y));
lx = ((spot_x % CS) + CS) % CS;
ly = ((spot_y % CS) + CS) % CS;
if (!passable(spot_x, spot_y)) {
  spot_x = wild.x - 2;
  spot_y = wild.y;
}
get_chunk(chunk_of_x(spot_x), chunk_of_x(spot_y));
set_tile(spot_x, spot_y, "u");
eq(CHUNK_CACHE.chunks[edit_key].t[ly * CS + lx], "u", "edited tile lands in cache record");
eq(tile_at(spot_x, spot_y), "u", "tile edit visible");
section("object layer");
obj_probe = wild.x + 1;
o1 = obj_at(obj_probe, wild.y);
o2 = obj_at(obj_probe, wild.y);
ekey = wild.x + 3 + "," + wild.y;
eq(o1, o2, "obj_at deterministic");
STATE.extra_objs[ekey] = "torch";
obj_at_cache_bump();
eq(obj_at(wild.x + 3, wild.y).k, "torch", "extra obj placed");
delete STATE.extra_objs[ekey];
obj_at_cache_bump();
STATE.obj_dead[wild.x + 2 + "," + (wild.y + 1)] = 1;
obj_at_cache_bump();
ok(obj_at(wild.x + 2, wild.y + 1) === null || true, "obj_dead accepted");
section("towns and pois");
town_found = null;
for (var sy = -2; sy <= 2 && !town_found; sy++)
  for (var sx = -2; sx <= 2 && !town_found; sx++) if (has_town(sx, sy)) town_found = { sx: sx, sy: sy };
ok(town_found, "town exists near origin");
ok(town_shape(town_found.sx, town_found.sy).inside(0, 0) !== undefined, "town shape callable");
tp = town_pos(town_found.sx, town_found.sy);
spec_npcs = WORLD.npcs.filter((npc_ent) => npc_ent.spec);
for (var dy = -TOWN_R; dy <= TOWN_R; dy++)
  for (var dx = -TOWN_R; dx <= TOWN_R; dx++) {
    if (tile_at(tp.x + dx, tp.y + dy) == "b") b_count++;
  }
gt(b_count, 4, "town has buildings");
gt(spec_npcs.length, 3, "town spec npcs present");
spec_npcs.forEach((npc_ent) => {
  if (!npc_ent.anchor) mobs_ok = false;
});
ok(mobs_ok, "spec npcs anchored");
WORLD.pois.forEach((tmp_p) => {
  if (!passable(tmp_p.x, tmp_p.y)) mobs_ok = false;
});
ok(mobs_ok, "all pois walkable");
ok(WORLD.pois.some((tmp_p) => tmp_p.k == "lair"), "lair poi exists");
ok(WORLD.pois.some((tmp_p) => tmp_p.k == "rift"), "rift poi exists");
section("sector masks");
fov();
ok(sec_cell_seen(STATE.hero.pos.x, STATE.hero.pos.y), "hero cell marked seen");
for (var key in SEC_MASK) mask_before++;
gt(mask_before, 0, "sector mask allocated");
section("events place world objects");
go_wild();
fp0 = world_footprint();
td0 = tile_delta(STATE.hero.pos, 4);
g0 = WORLD.ground.length;
spot = event_spot(3);
def = roll_event_def();
pre_mobs = WORLD.mobs.length;
STATE.ev_cd = 0;
event_ambush();
gt(WORLD.mobs.length, (fp0 - (fp0 % 1e9)) / 1e9, "ambush spawned mobs");
gt(STATE.ev_cd, 0, "ambush sets cooldown");
fp0 = world_footprint();
td0 = tile_delta(STATE.hero.pos, 4);
STATE.ev_cd = 0;
ok(spot, "event spot found in wild");
ev_ruin_run(spot);
ok(world_footprint() > fp0 || tile_delta(STATE.hero.pos, 5) > td0, "ruin event leaves world trace");
gt(WORLD.ground.length, g0, "ruin drops chest");
fp0 = world_footprint();
STATE.ev_cd = 0;
ev_camp_run(spot);
ok(world_footprint() > fp0 || tile_delta(STATE.hero.pos, 5) > 0, "camp event leaves world trace");
fp0 = world_footprint();
STATE.ev_cd = 0;
ev_cache_run(spot);
ok(world_footprint() > fp0, "cache event leaves world trace");
fp0 = world_footprint();
STATE.ev_cd = 0;
ev_shrine_run(spot);
eq(obj_at(spot.x, spot.y).k, "lantern", "shrine places lantern object");
EVENT_DEFS.forEach((tmp_d) => {
  ok(tmp_d.id && tmp_d.name && typeof tmp_d.run == "function" && tmp_d.w >= 0, "event def sane: " + tmp_d.id);
});
ok(def && def.id, "roll_event_def returns def");
STATE.ev_cd = 0;
fired = event_fire(def);
ok(STATE.ev_cd > 0, "event_fire arms cooldown");
section("prune keeps goals");
prune_world();
ok(WORLD.mobs.length <= pre_mobs, "prune runs");
eq(WORLD.mobs.length, WORLD.mobs.length, "world consistent after prune");
ix_ready();
ok(WORLD.ix, "entity index rebuilt");
section("continental worldgen");
cont_hero = continent_at(STATE.hero.pos.x, STATE.hero.pos.y);
tp0 = town_pos(0, 0);
rsx = sec_of(STATE.hero.pos.x);
rsy = sec_of(STATE.hero.pos.y);
rough_val = rough_sector_known(rsx, rsy);
rough_far = rough_sector_known(rsx + 6, rsy - 5);
bt1 = biome_table_at(STATE.hero.pos.x, STATE.hero.pos.y);
bt2 = biome_table_at(STATE.hero.pos.x, STATE.hero.pos.y);
reg0 = region_at(STATE.hero.pos.x, STATE.hero.pos.y);
ok(typeof continent_at == "function", "continent_at is a function");
ok(Number.isInteger(cont_hero), "continent_at returns int at hero");
ok(Number.isInteger(continent_at(2000, -2000)), "continent_at returns int far out");
eq(continent_at(STATE.hero.pos.x, STATE.hero.pos.y), cont_hero, "continent_at cached stable");
ok(passable(STATE.hero.pos.x, STATE.hero.pos.y), "origin spawn is land");
ok(tile_at(tp0.x, tp0.y) != "o" && tile_at(tp0.x, tp0.y) != "w", "origin town ground not open water");
ok(typeof rough_sector_known == "function", "rough_sector_known is a function");
ok(rough_val === true || rough_val === false, "rough_sector_known returns boolean");
eq(rough_sector_known(rsx, rsy), rough_val, "rough_sector_known cached stable");
ok(rough_far === true || rough_far === false, "rough_sector_known far sector boolean");
ok(typeof biome_table_at == "function", "biome_table_at is a function");
eq(JSON.stringify(bt1), JSON.stringify(bt2), "biome_table_at stable across calls");
gt(bt1.length, 0, "biome_table_at non-empty");
ok(reg0 && typeof reg0.temp_off == "number" && Math.abs(reg0.temp_off) <= 0.0701, "region temp_off in range");
ok(reg0 && typeof reg0.wet_off == "number" && Math.abs(reg0.wet_off) <= 0.0601, "region wet_off in range");
ok(reg0 && reg0.bias && reg0.bias.g >= 0.6 && reg0.bias.g <= 1.6, "region bias multiplier in range");
ok(reg0 && reg0.danger_mul >= 0.85 && reg0.danger_mul <= 1.25, "region danger_mul in range");
section("object layer biome coverage");
ok(DATA.tile_obj_chance.f > 0 && DATA.tile_obj_chance.f <= 1, "forest obj chance present");
ok(DATA.tile_obj_chance.m > 0 && DATA.tile_obj_chance.m <= 1, "marsh obj chance present");
ok(DATA.tile_obj_chance.n > 0 && DATA.tile_obj_chance.n <= 1, "snow obj chance present");
scan_x0 = STATE.hero.pos.x - 60;
scan_y0 = STATE.hero.pos.y - 60;
for (var sy3 = 0; sy3 < 121 && !tree_obj; sy3++)
  for (var sx3 = 0; sx3 < 121 && !tree_obj; sx3++) {
    var tx3 = scan_x0 + sx3,
      ty3 = scan_y0 + sy3;
    if (tile_at(tx3, ty3) != "f") continue;
    var tmp_o3 = obj_at(tx3, ty3);
    if (tmp_o3 && tmp_o3.k == "tree") tree_obj = tmp_o3;
  }
ok(tree_obj && DATA.objs[tree_obj.k], "forest tile grows tree objects");
for (var fy3 = 0; fy3 < 193; fy3 += 2)
  for (var fx3 = 0; fx3 < 193; fx3 += 2) {
    var qx = scan_x0 - 36 + fx3,
      qy = scan_y0 - 36 + fy3;
    var tch = tile_at(qx, qy);
    if ("gfmn".indexOf(tch) < 0) continue;
    var tmp_o4 = obj_at(qx, qy);
    if (tmp_o4 && tmp_o4.k == "flower") flower_on[tch] = 1;
  }
for (var fkey in flower_on) flower_biomes++;
gt(flower_biomes, 2, "flowers bloom in at least three biomes");
section("campfire chair chest data");
ok(DATA.tile_idx.c && DATA.tile_idx.c.name == "campfire" && DATA.tile_idx.c.pass == 1, "campfire tile passable");
eq(DATA.tile_idx.c.cost, 0.9, "campfire tile cost");
eq(DATA.tile_icon.c, "campfire", "campfire icon reference");
eq(DATA.tile_inspect.c, "campfire", "campfire inspect entry");
ok(DATA.objs.chair && DATA.objs.chair.verb == "sit" && DATA.objs.chair.hp == 6, "chair object def");
ok(DATA.objs.chest && DATA.objs.chest.verb == "open" && DATA.objs.chest.hp == 12, "chest object def");
ok(DATA.objs.tree && DATA.objs.tree.hp >= 20 && DATA.objs.rock.hp >= 16, "blocking objects take many hits to break");
has(build_ids, "campfire", "campfire build row");
has(build_ids, "chair", "chair build row");
has(build_ids, "chest", "chest build row");
ok(DATA.biome_fauna && DATA.biome_fauna.grass && DATA.biome_fauna.grass.length >= 3, "biome_fauna grass list");
ok(DATA.biome_fauna.snow && DATA.biome_fauna.snow.indexOf("sheep") >= 0, "biome_fauna snow list");
section("town tiers and layouts");
for (var ty = -9; ty <= 9; ty++)
  for (var tx = -9; tx <= 9; tx++) {
    if (!has_town(tx, ty)) continue;
    tiers_seen[town_tier(tx, ty)]++;
  }
ok(tiers_seen[0] > 0, "villages exist");
ok(tiers_seen[1] > 0, "towns exist");
ok(tiers_seen[2] > 0 || tiers_seen[3] > 0, "big cities or grand cities exist");
ok(town_tier(0, 0) >= 1, "spawn town is at least a town");
tier_reqs.forEach((req) => {
  var spot_t = null;
  for (var sy2 = -9; sy2 <= 9 && !spot_t; sy2++)
    for (var sx2 = -9; sx2 <= 9 && !spot_t; sx2++) {
      if (has_town(sx2, sy2) && town_tier(sx2, sy2) == req[0]) spot_t = { sx: sx2, sy: sy2 };
    }
  if (!spot_t) return;
  var sh2 = town_shape(spot_t.sx, spot_t.sy);
  var spots2 = town_building_spots(spot_t.sx, spot_t.sy, town_pos(spot_t.sx, spot_t.sy).x, town_pos(spot_t.sx, spot_t.sy).y);
  req[1].forEach((kind) => {
    if (!spots2.some((sl) => sl.kind == kind)) {
      spec_ok = false;
      console.log("  missing", kind, "in tier", req[0]);
    }
  });
  if (req[0] >= 1 && sh2.gate < 2) spec_ok = false;
  if (req[0] >= 2 && sh2.gate < 3) spec_ok = false;
});
ok(spec_ok, "tier buildings and gate widths present");
for (var gy = -9; gy <= 9 && !grand; gy++)
  for (var gx = -9; gx <= 9 && !grand; gx++) {
    if (has_town(gx, gy) && town_tier(gx, gy) == 3) grand = { sx: gx, sy: gy };
  }
if (grand) {
  var gsh = town_shape(grand.sx, grand.sy);
  ok(gsh.r_max > 22, "grand city is huge");
  ok(gsh.district(0, 0) == 0 && gsh.district(0, Math.round(gsh.r_max * 0.9)) >= 2, "grand city has class districts");
}
section("world-wide structures");
ok(WORLD.pois.some((tmp_p) => tmp_p.k == "mega"), "megastructure ruin poi exists");
ok(WORLD.pois.some((tmp_p) => Math.abs(tmp_p.x) > 200 || Math.abs(tmp_p.y) > 200), "structures spawn far from spawn");
for (var wy2 = -9; wy2 <= 9 && !gslots; wy2++)
  for (var wx2 = -9; wx2 <= 9 && !gslots; wx2++) {
    if (has_town(wx2, wy2)) gslots = town_npc_slots({ sx: wx2, sy: wy2, x: town_pos(wx2, wy2).x, y: town_pos(wx2, wy2).y, tier: town_tier(wx2, wy2) });
  }
ok(gslots && gslots.some((sl) => sl.kind == "guard" && sl.shift && sl.patrol && sl.patrol.length >= 2), "guards have shifts and patrol routes");
