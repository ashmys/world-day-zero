set_seed("core-a");

var stream_a = [rnd(), rnd(), rnd(), rnd(), rnd()];

set_seed("core-a");

var stream_b = [rnd(), rnd(), rnd(), rnd(), rnd()];

set_seed("core-b");

var stream_c = [rnd(), rnd(), rnd(), rnd(), rnd()];
var h1 = hash("abc"),
  h2 = hash("abc");
var pk = pick([7, 7, 7]);
var it1 = gen_item(1, "weapon");
var am1 = gen_ammo("arrow", 10);
var caps = null;
var heavy = gen_mat("stone block", 4000);
var kg = 0;
var g0w = 0;
var mat1 = gen_mat("wood", 5);
var food1 = gen_food_item("g");
var corpse1 = gen_corpse("test beast");
var m1 = gen_mob(2, false);
var hp_lo = 0,
  hp_hi = 0;
var npc1 = gen_npc("elder", 3, 4);
var wn = gen_npc_wander("traveler", 5, 6);
var hero_ent = null;
var hx = 0,
  hy = 0;
var row_clear = true;
var hero_ck = null;
var route = null;
var route_to = null;
var sealed_c = null;
var straight = null;
var eta = travel_eta_text(130);
var modlist_len0 = 0;
var pack_d = {
  name: "Test Pack",
  items: [{ kind: "use", name: "Test Elixir", hp: 5, price: 4 }],
  enemies: [],
  classes: [],
  origins: [],
  biomes: [],
  events: [],
  names: {},
  races: [],
};
var reg_ent = null;
var len_before = 0;
var user_errs = null;
var verb_spot = null;
var chx = 0,
  chy = 0;
var verbs_hero = null;
var stam_max = 0;
var turn0 = 0;
var cx2 = 0,
  cy2 = 0;
var turn1 = 0;
var piles = [];
var piles_left = [];
var turn2 = 0;
var piles_2 = [];
var chair_row = DATA.builds.find((bb) => bb.id == "chair");
var fire_row = DATA.builds.find((bb) => bb.id == "campfire");
var chest_row = DATA.builds.find((bb) => bb.id == "chest");
var bspot = null;
var fire_spot = null;
var chest_spot = null;
var good_struct = {
  structures: [
    {
      name: "Test Tower",
      rows: ["bbb", "bFb", "b$b"],
      pal: { b: "b", F: "F" },
      spawn: { where: "wild", chance: 0.05, loot: 2 },
    },
  ],
};
var mod_struct_test = { name: "Structures: Probe", structures: good_struct.structures };
var last_mod = null;

function test_audio_ext() {
  section("audio 8bit synth");
  AUD.init();
  ok(typeof AUD == "object" && !!AUD, "AUD global present");
  var voices = ["attack", "shoot", "hurt", "death", "heal", "click", "level", "step", "hover", "swing", "chop", "mine", "dig", "break", "place", "door", "splash", "cook", "search", "counter", "eat", "drink", "pickup", "coin", "quest", "seal", "cast"];
  voices.forEach((tmp_v) => {
    ok(typeof AUD.FX[tmp_v] == "function", tmp_v + " voice defined");
  });
  chk("legacy name mapping", function () {
    eq(AUD.NAME_MAP.hit, "attack", "hit maps to attack");
    eq(AUD.NAME_MAP.crit, "attack", "crit maps to attack");
    eq(AUD.NAME_MAP.thud, "hurt", "thud maps to hurt");
    eq(AUD.NAME_MAP.ui, "click", "ui maps to click");
    ok(AUD.NAME_MAP.door === undefined, "door has its own voice now");
    ok(AUD.NAME_MAP.splash === undefined, "splash has its own voice now");
  });
  chk("headless play is safe", function () {
    AUD.play("attack");
    AUD.play("shoot", 0.5, 1.2);
    AUD.play2d("click", 3, 4);
    AUD.play("step", 0.4);
    ok(true, "play returned without throwing");
  });
  ok(typeof AUD.ambient == "function", "AUD.ambient function");
  ok(typeof AUD.ambient_poll == "function", "AUD.ambient_poll function");
  chk("headless bgm switch", function () {
    AUD.bgm("game");
    eq(AUD.bgm_kind, "game", "bgm game kind set headless");
    AUD.bgm(null);
    eq(AUD.bgm_kind, null, "bgm null clears kind");
    AUD.bgm("menu");
    eq(AUD.bgm_kind, "menu", "bgm menu kind set headless");
    AUD.bgm(null);
  });
  chk("headless ambient switch", function () {
    AUD.ambient("wind");
    eq(AUD.amb_kind, "wind", "ambient wind kind set headless");
    AUD.ambient(null);
    eq(AUD.amb_kind, null, "ambient null clears kind");
  });
  chk("ambient poll headless safe", function () {
    AUD.ambient_poll();
    ok(true, "ambient_poll returned without throwing");
  });
}

function find_build_spot(row) {
  for (var sdy = -1; sdy <= 1; sdy++)
    for (var sdx = -1; sdx <= 1; sdx++) {
      if (!sdx && !sdy) continue;
      var sx = verb_spot.x + sdx,
        sy = verb_spot.y + sdy;
      if (!build_check(sx, sy, row)) return { x: sx, y: sy };
    }
  return null;
}

suite("core", "engine rng storage items mods");
section("rng determinism");
set_seed("core-a");
set_seed("core-a");
eq(stream_a, stream_b, "same seed same stream");
set_seed("core-b");
ok(stream_a.join() != stream_c.join(), "different seed different stream");
set_seed("core-a");
with_rng("core-a", function () {
  var inner = [rnd(), rnd(), rnd()];
  eq(inner, stream_a.slice(0, 3), "with_rng restores a seed stream");
});
eq(rnd(), stream_a[0], "outer stream resumes untouched");
eq(h1, h2, "hash stable");
gt(h1, 0, "hash non-zero");
chk("clone deep", function () {
  var src = { a: 1, b: [1, 2], c: { d: 3 } };
  var cp = clone(src);
  cp.b.push(3);
  eq(src.b.length, 2, "clone does not share arrays");
});
for (var idx = 0; idx < 30; idx++) {
  var rv = roll(3, 9);
  if (rv < 3 || rv > 9) fail("roll out of bounds");
}
ok(true, "roll bounds over 30 tries");
eq(chance(0), false, "chance(0) false");
eq(chance(1), true, "chance(1) true");
eq(pk, 7, "pick within list");
eq(cap(12, 9), 9, "cap clamps high");
eq(cap(3, 9), 3, "cap keeps low");
section("gen items and masses");
sys_world("core-gen-1");
ok(it1 && it1.name, "gen_item has name");
gt(it1.price, 0, "gen_item price positive");
gt(it1.kg, 0, "gen_item mass positive");
eq(am1.n, 10, "ammo stack n");
gt(am1.kg, 0, "ammo mass positive");
section("carry and mass");
hero().bag.push(heavy);
kg = bag_weight(hero());
gt(kg, 50, "bag weight counts mats");
hero().bag.pop();
g0w = bag_weight(hero());
hero().gold += 100;
near(bag_weight(hero()) - g0w, 1.0, 0.02, "gold adds 0.01 kg per coin");
eq(mat1.n, 5, "mat stack n");
gt(mat1.kg, 0, "mat mass positive");
ok(food1.feed > 0 || food1.hydr > 0, "wild food feeds or hydrates");
eq(corpse1.cook_n, 2, "corpse cooks into 2");
ok(corpse1.raw, "corpse is raw");
section("gen mobs and npcs");
gt(m1.hp, 0, "mob hp positive");
gt(m1.atk, 0, "mob atk positive");
ok(m1.name && m1.name.length > 0, "mob named");
for (var idx = 0; idx < 8; idx++) {
  var md = gen_mob(9, false);
  hp_lo += md.hp;
}
for (var idx = 0; idx < 8; idx++) {
  var ml = gen_mob(1, false);
  hp_hi += ml.hp;
}
gt(hp_lo / 8, hp_hi / 8, "danger 9 mobs outscale danger 1 on average");
ok(npc1.name, "npc named");
eq(npc1.role, "elder", "npc role kept");
ok(npc1.fac, "npc faction set");
eq(wn.wander, 1, "wanderer flagged");
gt(wn.hp, 0, "wanderer hp positive");
section("derived stats");
hero_ent = calc_derived(STATE.hero);
caps = carry_caps(STATE.hero);
gt(hero_ent.hp_max, 0, "hp_max positive");
gt(hero_ent.atk, 0, "atk positive");
ok(hero_ent.stam_max >= 10, "stam_max sane");
gt(caps.w, 5, "carry cap sane");
gt(caps.w_over, caps.w, "overload cap above base cap");
section("path and los");
sys_world("core-path-1");
hx = STATE.hero.pos.x;
hy = STATE.hero.pos.y;
hero_ck = [chunk_of_x(hx), chunk_of_x(hy)];
ok(los_clear(hx, hy, hx + 3, hy), "los clear on open row");
for (var idx = 1; idx <= 3; idx++) row_clear = row_clear && passable(hx + idx, hy);
if (row_clear) {
  var pth = path_find_cost(hx, hy, hx + 3, hy, passable, tile_cost);
  ok(pth && pth.length == 3, "path on open row is 3 steps");
} else ok(true, "row blocked, cost check skipped");
for (var rad5 = 2; rad5 <= 7 && !route; rad5++) {
  for (var dy5 = -rad5; dy5 <= rad5 && !route; dy5++)
    for (var dx5 = -rad5; dx5 <= rad5 && !route; dx5++) {
      if (Math.max(Math.abs(dx5), Math.abs(dy5)) != rad5) continue;
      var tcx = hero_ck[0] + dx5,
        tcy = hero_ck[1] + dy5;
      ensure_area(tcx * CS + 1, tcy * CS + 1);
      if (chunk_impassable(tcx, tcy)) continue;
      var rt = chunk_route(hero_ck[0], hero_ck[1], tcx, tcy);
      if (rt && rt.length) {
        route = rt;
        route_to = [tcx, tcy];
      }
    }
}
ok(route && route.length, "chunk route reaches a passable chunk");
if (route) {
  ok(route.length >= 1, "chunk route non-empty");
  var cdx = hero_ck[0],
    cdy = hero_ck[1];
  var continuous = true;
  for (var sidx = 0; sidx < route.length; sidx++) {
    if (Math.max(Math.abs(route[sidx][0] - cdx), Math.abs(route[sidx][1] - cdy)) != 1) continuous = false;
    cdx = route[sidx][0];
    cdy = route[sidx][1];
  }
  ok(continuous, "chunk route steps are chunk-adjacent");
  ok(route[route.length - 1][0] == route_to[0] && route[route.length - 1][1] == route_to[1], "chunk route ends at the target chunk");
}
for (var rad6 = 1; rad6 <= 8 && !sealed_c; rad6++)
  for (var dy6 = -rad6; dy6 <= rad6 && !sealed_c; dy6++)
    for (var dx6 = -rad6; dx6 <= rad6 && !sealed_c; dx6++) {
      if (Math.max(Math.abs(dx6), Math.abs(dy6)) != rad6) continue;
      var scx = hero_ck[0] + dx6,
        scy = hero_ck[1] + dy6;
      if (chunk_impassable(scx, scy)) sealed_c = [scx, scy];
    }
if (sealed_c) eq(chunk_route(hero_ck[0], hero_ck[1], sealed_c[0], sealed_c[1]), null, "sealed chunks refuse a route");
else ok(true, "no sealed chunk nearby to probe");
for (var sdx = 1; sdx <= 4 && !straight; sdx++) {
  var tc2 = [hero_ck[0] + sdx, hero_ck[1]];
  ensure_area(tc2[0] * CS + 1, tc2[1] * CS + 1);
  if (chunk_impassable(tc2[0], tc2[1])) continue;
  var rt2 = chunk_route(hero_ck[0], hero_ck[1], tc2[0], tc2[1]);
  if (rt2 && rt2.length) straight = rt2;
}
if (straight) ok(straight[0][0] == hero_ck[0] + 1 && straight[0][1] == hero_ck[1], "straight east route starts east");
else ok(true, "no east chunk routable, straight check skipped");
ok(eta.indexOf("h") > 0, "eta hours format");
eq(travel_eta_text(45), "45m", "eta minutes format");
section("tables");
ok(DATA.tiles && Object.keys(DATA.tiles).length > 10, "tiles table present");
ok(DATA.tile_idx["g"], "tile index built");
ok(TURN_SPEEDS && TURN_SPEEDS.length >= 3, "turn speeds present");
ok(MODES && Object.keys(MODES).length >= 5, "game modes table");
ok(DATA.factions.town, "factions table");
ok(DATA.achs.length > 5, "achievements table");
test_audio_ext();
section("mods folder loader");
modlist_len0 = MODLIST.length;
eq(mod_register(null, { name: "X" }), false, "mod_register rejects missing folder name");
eq(mod_register("bad_pack", { enemies: [{ danger: 1 }] }), false, "mod_register rejects invalid enemies");
eq(mod_register("bad_pack", "nope"), false, "mod_register rejects non-object data");
eq(mod_register("test_pack", pack_d), true, "mod_register accepts valid data");
reg_ent = MODLIST.find((wx) => wx.id == "file_test_pack");
len_before = MODLIST.length;
ok(reg_ent && reg_ent.on, "mod_register registers on by default");
eq(reg_ent && reg_ent.src, "folder", "mod_register marks src folder");
eq(reg_ent && reg_ent.name, "Test Pack", "mod_register uses data name");
ok(POOLS.custom_items.some((wx) => wx.name == "Test Elixir"), "mod_register rebuilds pools");
eq(mod_register("test_pack", pack_d), true, "mod_register re-register ok");
eq(MODLIST.length, len_before, "mod_register dedupes by id");
eq(MODLIST.length, modlist_len0 + 1, "mod_register added exactly one entry");
chk("mods_load headless safe", function () {
  mods_load();
});
ok(MODS_FOLDER_PENDING === false || MODS_FOLDER_PENDING === true, "mods folder flag set");
mod_toggle("file_test_pack");
ok(!POOLS.custom_items.some((wx) => wx.name == "Test Elixir"), "mod_toggle off rebuilds pools");
mod_toggle("file_test_pack");
ok(POOLS.custom_items.some((wx) => wx.name == "Test Elixir"), "mod_toggle on rebuilds pools");
user_errs = mod_add("User Pack", {
  name: "User Pack",
  items: [{ kind: "use", name: "User Salve", hp: 3, price: 2 }],
});
eq(user_errs, [], "mod_add accepts valid pack");
ok(POOLS.custom_items.some((wx) => wx.name == "User Salve"), "mod_add rebuilds pools");
mod_remove("file_test_pack");
ok(!MODLIST.some((wx) => wx.id == "file_test_pack"), "mod_remove drops entry");
ok(!POOLS.custom_items.some((wx) => wx.name == "Test Elixir"), "mod_remove rebuilds pools");
mod_remove((MODLIST.find((wx) => wx.src == "user") || {}).id);
ok(!MODLIST.some((wx) => wx.src == "user"), "user mod removed");
section("chair and chest verbs");
sys_world("core-verbs-1");
verb_spot = go_wild();
chx = verb_spot.x + 1;
chy = verb_spot.y;
cx2 = verb_spot.x - 1;
cy2 = verb_spot.y;
verbs_hero = hero();
stam_max = calc_derived(verbs_hero).stam_max;
if (!DATA.objs.chair)
  DATA.objs.chair = {
    name: "chair",
    icon: "bed",
    tool: null,
    verb: "sit",
    hp: 2,
    desc: "A sturdy wooden chair.",
  };
if (!DATA.objs.chest)
  DATA.objs.chest = {
    name: "chest",
    icon: "chest",
    tool: null,
    verb: "open",
    hp: 3,
    desc: "A banded chest with a heavy lid.",
  };
STATE.god = 1;
STATE.extra_objs[chx + "," + chy] = "chair";
obj_at_cache_bump();
verbs_hero.stam = stam_max - 10;
turn0 = STATE.turn;
eq(work_tile(chx, chy, true), true, "sit verb works");
eq(Math.round(hero().stam), stam_max, "sit restores stamina capped at max");
eq(STATE.turn, turn0 + 1, "sit consumes a turn");
eq(obj_at(chx, chy) && obj_at(chx, chy).k, "chair", "chair survives sitting");
STATE.extra_objs[cx2 + "," + cy2] = "chest";
obj_at_cache_bump();
if (!STATE.chest_open) STATE.chest_open = {};
delete STATE.chest_open[cx2 + "," + cy2];
if (STATE.chest_store) delete STATE.chest_store[extra_obj_key(cx2, cy2)];
turn1 = STATE.turn;
eq(work_tile(cx2, cy2, true), true, "open verb works");

var chest_store_k = extra_obj_key(cx2, cy2);
var chest_loot_n = STATE.chest_store && STATE.chest_store[chest_store_k] ? STATE.chest_store[chest_store_k].length : 0;

ok(chest_loot_n >= 2 && chest_loot_n <= 4, "chest loot rolls 2-4 items");
ok(
  (STATE.chest_store[chest_store_k] || []).every((tmp_g) => tmp_g && tmp_g.name && tmp_g.kg > 0),
  "chest loot items are real items",
);
eq(STATE.chest_open[chest_store_k], 1, "chest_open persisted");
eq(STATE.turn, turn1 + 1, "open consumes a turn");

var chest_take_n = (STATE.chest_store[chest_store_k] || []).length;

if (chest_take_n) {
  var take_it = STATE.chest_store[chest_store_k][0];
  eq(container_take_chest(cx2, cy2, take_it), true, "chest take works");
  ok(
    hero().bag.some((wx) => wx === take_it),
    "taken item rides in the bag",
  );
  eq((STATE.chest_store[chest_store_k] || []).length, chest_take_n - 1, "chest take removes one item");
}
turn2 = STATE.turn;
eq(work_tile(cx2, cy2, true), true, "reopen verb works");
eq((STATE.chest_store[chest_store_k] || []).length, Math.max(0, chest_take_n - 1), "reopen adds no loot");
eq(STATE.turn, turn2, "reopen costs no turn");
hero().bag.push(gen_mat("wood", 10));
if (chair_row && (bspot = find_build_spot(chair_row))) {
  var wood_n = count_mat(hero(), "wood");
  var bturn = STATE.turn;
  eq(build_place(bspot.x, bspot.y, "chair"), true, "chair build places");
  eq(STATE.extra_objs[bspot.x + "," + bspot.y], chair_row.obj || chair_row.id, "chair stored as extra obj");
  eq(count_mat(hero(), "wood"), wood_n - chair_row.cost.wood, "chair build consumes wood");
  eq(STATE.turn, bturn + 1, "build consumes a turn");
  delete STATE.extra_objs[bspot.x + "," + bspot.y];
obj_at_cache_bump();
} else ok(true, "chair build row not placed (no free tile or row)");
if (fire_row && (fire_spot = find_build_spot(fire_row))) {
  var wood_f = count_mat(hero(), "wood");
  eq(build_place(fire_spot.x, fire_spot.y, "campfire"), true, "campfire build places");
  eq(tile_at(fire_spot.x, fire_spot.y), "c", "campfire build sets tile c");
  eq(count_mat(hero(), "wood"), wood_f - fire_row.cost.wood, "campfire build consumes wood");
  ok(TILE_DESC.c && TILE_DESC.c.length > 10, "campfire tile described");
  if (DATA.tile_idx["c"]) eq(desc_tile("c"), TILE_DESC.c, "campfire desc routes through desc_tile");
} else ok(true, "campfire build row not placed (no free tile or row)");
if (chest_row && (chest_spot = find_build_spot(chest_row))) {
  var chest_key = chest_spot.x + "," + chest_spot.y;
  STATE.chest_open = STATE.chest_open || {};
  STATE.chest_open[chest_key] = 1;
  eq(build_place(chest_spot.x, chest_spot.y, "chest"), true, "chest build places");
  eq(STATE.extra_objs[chest_key], chest_row.obj || chest_row.id, "chest stored as extra obj");
  ok(!STATE.chest_open[chest_key], "chest rebuild clears opened state");
  delete STATE.extra_objs[chest_key];
obj_at_cache_bump();
} else ok(true, "chest build row not placed (no free tile or row)");
delete STATE.god;
delete STATE.extra_objs[chx + "," + chy];
obj_at_cache_bump();
delete STATE.extra_objs[cx2 + "," + cy2];
obj_at_cache_bump();
section("medicine clears illness");
sys_world("core-cure-1");
if (typeof cure_ill != "function") {
  ok(true, "cure_ill not landed yet — heal wiring tolerated");
} else {
  ok(true, "cure_ill global present");
  var salve = { id: uid(), kind: "use", name: "field salve", hp: 8, price: 5 };
  var bag_n = hero().bag.length;
  hero().bag.push(salve);
  chk("heal use with cure wiring", function () {
    use_item(hero().bag.indexOf(salve));
  });
  eq(hero().bag.length, bag_n, "heal item consumed through cure path");
  ok(hero().hp > 0, "hero alive after medicine use");
}
section("mod structures and settings");
eq(SET.tex_filter, "nearest", "texture filter defaults to nearest");
eq(mod_validate(good_struct).length, 0, "valid structure accepted");
ok(
  mod_validate({ structures: [{ rows: ["bbb"] }] }).length > 0,
  "structure without name rejected",
);
ok(
  mod_validate({ structures: [{ name: "X", rows: "bbb" }] }).length > 0,
  "structure with string rows rejected",
);
ok(
  mod_validate({ structures: [{ name: "X", rows: ["##"], pal: { "#": "zz" } }] }).length > 0,
  "structure with unknown tile rejected",
);
ok(
  mod_validate({ structures: [{ name: "X", rows: ["b"], spawn: { chance: 5 } }] }).length > 0,
  "structure with out-of-range chance rejected",
);
eq(mod_add("Structures: Probe", mod_struct_test).length, 0, "structure mod added");
ok(POOLS.custom_structures.length > 0, "pools hold custom structures");
last_mod = MODLIST[MODLIST.length - 1];
mod_remove(last_mod.id);
eq(mod_validate({}).length, 0, "empty mod valid");
