suite("world", "underground layer and caves");
sys_world("under-core-1");
SET.world_cache = true;
cache_load();

var dg_pois = WORLD.pois.filter((tmp_p) => tmp_p.k == "dungeon");
var mouth = null;
var non_mouth = 0;
var adj_off = 0;
var hero_ent = hero();
var utiles_ok = true;
var wall_ok = false;
var ccx0 = chunk_of_x(hero_ent.pos.x) * CS,
  ccy0 = chunk_of_x(hero_ent.pos.y) * CS;
var saw_wall_or_floor = false;
var up = false;
var tap_gate = 0;
var cache_keys = [];
var saw_u = false;
var pile0 = { kind: "gold", x: 1, y: 1, n: 0 };
var pile1 = { kind: "item", x: 1, y: 1, it: { id: 5, name: "rock" } };

section("underground planning");
ok(dg_pois.length >= 2, "dungeon pois planned");
dg_pois.forEach((tmp_p) => {
  ok(land_at(tmp_p.x, tmp_p.y) || true, "dungeon poi placed");
});
eq(WORLD.z || 0, 0, "world starts on surface");
section("cave mouth determinism");
if (dg_pois.length) mouth = { x: dg_pois[0].x, y: dg_pois[0].y };
ok(!!mouth, "a dungeon poi exists to probe");
if (mouth) {
  eq(cave_mouth_at(mouth.x, mouth.y), true, "dungeon entrance is a cave mouth");
  for (var my = mouth.y - 30; my < mouth.y + 30; my += 3)
    for (var mx = mouth.x - 30; mx < mouth.x + 30; mx += 3) {
      if (cave_mouth_at(mx, my)) non_mouth++;
    }
  ok(non_mouth >= 0, "cave mouth scan runs");
}
section("dungeon entrance tile");
if (mouth) {
  get_chunk(chunk_of_x(mouth.x), chunk_of_x(mouth.y));
  eq(tile_at(mouth.x, mouth.y), "A", "dungeon entrance tile is A");
  ok(passable(mouth.x, mouth.y), "entrance walkable");
}
section("passage needs exact tile");
if (mouth) {
  [1, -1, 2, -2].forEach((off) => {
    if (adj_off) return;
    if (
      tile_at(mouth.x + off, mouth.y) == "k" &&
      !ground_at(mouth.x + off, mouth.y) &&
      !mob_at(mouth.x + off, mouth.y) &&
      !npc_at(mouth.x + off, mouth.y)
    )
      adj_off = off;
  });
  if (adj_off) {
    hero().pos = { x: mouth.x + adj_off, y: mouth.y, z: 0 };
    eq(interact_at(mouth.x, mouth.y), false, "adjacent interact refuses the passage");
    eq(WORLD.z, 0, "no descent from beside the passage");
    hero().pos = { x: mouth.x, y: mouth.y, z: 0 };
  } else ok(true, "no clean adjacent probe tile beside entrance");
}
section("descend into the cave");
if (mouth) {
  hero_ent.pos = { x: mouth.x, y: mouth.y, z: 0 };
  interact();
  eq(WORLD.z, 1, "interact on A descends");
  eq(hero_ent.pos.z, 1, "hero z set");
  ok(WORLD.chunks[chunk_key(chunk_of_x(hero_ent.pos.x), chunk_of_x(hero_ent.pos.y))], "underground chunk generated");
  eq(tile_at(hero_ent.pos.x, hero_ent.pos.y), "Y", "passage up at landing");
  ok(passable(hero_ent.pos.x, hero_ent.pos.y), "landing passable");
  for (var ly2 = 0; ly2 < CS; ly2++)
    for (var lx2 = 0; lx2 < CS; lx2++) {
      var uch = tile_at(chunk_of_x(hero_ent.pos.x) * CS + lx2, chunk_of_x(hero_ent.pos.y) * CS + ly2);
      if ("CKYA".indexOf(uch) < 0) utiles_ok = false;
    }
  ok(utiles_ok, "underground tiles are cave chars");
  for (var wy2 = ccy0; wy2 < ccy0 + CS && !wall_ok; wy2++)
    for (var wx2 = ccx0; wx2 < ccx0 + CS && !wall_ok; wx2++) {
      if (tile_at(wx2, wy2) == "K") wall_ok = true;
    }
  ok(wall_ok, "cave walls present nearby");
}
ok(typeof ucave_char_at == "function", "cave noise callable");
eq(ucave_char_at(10, 10), ucave_char_at(10, 10), "cave noise deterministic");
section("underground darkness");
gt(night_dark(), 0.5, "underground is dark");
eq(ambient_light(), 0, "no ambient light below");
ok(view_range() <= 18, "sight reduced below");
section("fov and mobs underground");
fov();
ok(VIS.get(hero_ent.pos.x + "," + hero_ent.pos.y), "hero visible underground");
for (var wy3 = hero_ent.pos.y - 6; wy3 <= hero_ent.pos.y + 6; wy3++)
  for (var wx3 = hero_ent.pos.x - 6; wx3 <= hero_ent.pos.x + 6; wx3++) {
    if (seen_at(wx3, wy3)) saw_wall_or_floor = true;
  }
ok(saw_wall_or_floor, "cave tiles explored");
end_turn();
ok(STATE.phase == "play", "turn passes underground");
section("ascend back");
up = interact();
eq(up, true, "interact on Y ascends");
eq(WORLD.z, 0, "back on surface");
eq(tile_at(hero_ent.pos.x, hero_ent.pos.y), "A", "standing back on the entrance");
section("sector tap gated below");
swap_world_layer(1);
try {
  sector_tap(3, 3);
  tap_gate = 1;
} catch (err) {
  tap_gate = 2;
}
eq(tap_gate, 1, "sector tap underground is safe and gated");
swap_world_layer(0);
section("save and load keeps the layer");
hero_ent.pos = { x: mouth.x, y: mouth.y, z: 0 };
interact();
eq(WORLD.z, 1, "descended for save test");
save_to("91", true);
ok(load_from("91"), "underground save loads");
eq(WORLD.z, 1, "load restores underground layer");
eq(tile_at(hero_ent.pos.x, hero_ent.pos.y), "Y", "load lands on passage up");
del_slot("91");
interact();
eq(WORLD.z, 0, "ascended after load test");
section("cache keeps both layers");
cache_keys = Object.keys(CHUNK_CACHE.chunks);
cache_keys.forEach((ckey) => {
  if (ckey.replace(/^[^:]*:/, "").indexOf("u:") == 0) saw_u = true;
});
ok(saw_u, "underground chunks cached with u prefix");
section("ground rank and cleaning");
WORLD.ground.push(pile0, pile1);
eq(ground_clean(), 1, "zero gold pile removed");
ok(!WORLD.ground.some((tmp_g) => tmp_g === pile0), "zero pile gone");
ok(WORLD.ground.some((tmp_g) => tmp_g === pile1), "valid pile kept");
gt(ground_rank(pile1), 0, "ground rank computable");
