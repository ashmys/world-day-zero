suite("regression", "v1.52.0 fixes");
section("the marks toggle is called inspect and stays silent");
var ui_src_152 = script_src("ui/ui.js");
var input_src_152 = script_src("ui/input_keys.js");
var core_src_152 = script_src("core/core.js");
var render_src_152 = script_src("ui/render.js");
var inspect_src_152 = script_src("ui/ui_inspect.js");
var walk_src_152 = script_src("game/walk.js");
var inputjs_src_152 = script_src("ui/input.js");
var rdraw_src_152 = script_src("ui/render_draw.js");
var rtex_src_152 = script_src("ui/render_tex.js");
var wtown_src_152 = script_src("game/world_town.js");
var toggle_body_152 = ui_src_152.slice(ui_src_152.indexOf("function inspect_toggle"));
toggle_body_152 = toggle_body_152.slice(0, toggle_body_152.indexOf("\nfunction ", 1));
ok(toggle_body_152.indexOf("notify(") < 0 && toggle_body_152.indexOf("log(") < 0, "toggling inspect pops no toast and writes no log line");
ok(toggle_body_152.indexOf("HIGHLIGHT.on = !HIGHLIGHT.on") >= 0, "inspect_toggle flips the shared inspect flag");
ok(input_src_152.indexOf('ev.key == "Alt"') >= 0 && input_src_152.indexOf("inspect_toggle();") >= 0, "Alt still toggles inspect from the keyboard");
ok(core_src_152.indexOf('["mark", "mark", "Inspect"]') >= 0, "the bar shortcut is labelled Inspect");
ok(core_src_152.indexOf('"Marks"') < 0 && ui_src_152.indexOf('"Marks"') < 0, "no Marks label remains in the shipped scripts");
eq(HIGHLIGHT.on, false, "inspect starts off");
sys_world("reg152-inspect-1");
STATE.phase = "play";
inspect_toggle();
eq(HIGHLIGHT.on, true, "inspect_toggle turns the overlay on");
inspect_toggle();
eq(HIGHLIGHT.on, false, "inspect_toggle turns the overlay off");
section("inspect classifies only functional tiles");
sys_world("reg152-marks-1");
go_wild();
var mk_hero = hero();
var mk_x = mk_hero.pos.x + 4,
  mk_y = mk_hero.pos.y + 4;
set_tile(mk_x, mk_y, "v");
eq(mark_tile_kind(mk_x, mk_y, null), null, "natural water is never highlighted");
set_tile(mk_x, mk_y, "w");
eq(mark_tile_kind(mk_x, mk_y, null), null, "shallows are never highlighted");
set_tile(mk_x, mk_y, "o");
eq(mark_tile_kind(mk_x, mk_y, null), null, "ocean is never highlighted");
set_tile(mk_x, mk_y, "r");
eq(mark_tile_kind(mk_x, mk_y, null), null, "plain ruins are never highlighted");
set_tile(mk_x, mk_y, "d");
eq(mark_tile_kind(mk_x, mk_y, null), null, "lair floor with its skull deco is never highlighted");
STATE.extra_objs = STATE.extra_objs || {};
STATE.extra_objs[extra_obj_key(mk_x, mk_y)] = "skull";
obj_at_cache_bump();
eq(mark_tile_kind(mk_x, mk_y, null), null, "a skull object is never highlighted");
STATE.extra_objs[extra_obj_key(mk_x, mk_y)] = "tree";
obj_at_cache_bump();
eq(mark_tile_kind(mk_x, mk_y, null), "obs", "a blocking tree still marks as an obstacle");
STATE.extra_objs[extra_obj_key(mk_x, mk_y)] = "chest";
obj_at_cache_bump();
eq(mark_tile_kind(mk_x, mk_y, null), "act", "a chest object marks as interactable");
set_tile(mk_x, mk_y, "W");
eq(mark_tile_kind(mk_x, mk_y, null), "act", "a well marks as interactable");
set_tile(mk_x, mk_y, "X");
eq(mark_tile_kind(mk_x, mk_y, null), "act", "diggable ruins mark as lootable");
set_tile(mk_x, mk_y, "D");
eq(mark_tile_kind(mk_x, mk_y, null), "act", "a door marks as interactable");
WORLD.ground.push({ kind: "item", x: mk_x, y: mk_y + 1, it: gen_item(1, "use") });
eq(mark_tile_kind(mk_x, mk_y + 1, null), "item", "ground loot marks as an item");
ok(render_src_152.indexOf("var MARK_ACT_CHARS = { A: 1, Y: 1, Z: 1, D: 1, E: 1, W: 1, c: 1, p: 1, P: 1, X: 1 };") >= 0, "the act tile set excludes water, ruins and lairs");
ok(render_src_152.indexOf('UI.panel_open && UI.tab == "quests"') >= 0, "the quest map panel skips the marks pass");
var marks_body_152 = render_src_152.slice(render_src_152.indexOf("function mark_batch_frame"));
marks_body_152 = marks_body_152.slice(0, marks_body_152.indexOf("REN.init"));
ok(marks_body_152.indexOf("beginPath") >= 0 && marks_body_152.indexOf("strokeRect") < 0, "marks draw as batched paths, not per-tile stroke calls");
ok(marks_body_152.indexOf("VIS.get(wx + \",\" + wy)") >= 0 && marks_body_152.indexOf("lit_here(wx, wy)") >= 0, "the marks loop gates every tile on line of sight and light");
section("town furniture opens as chests");
sys_world("reg152-town-1");
var t152 = WORLD.towns[0];
ok(!!t152, "the probe world streams a town");
ensure_area(t152.x, t152.y);
var u152 = null;
for (var uy152 = -40; uy152 <= 40 && !u152; uy152++)
  for (var ux152 = -40; ux152 <= 40 && !u152; ux152++) {
    var cx152 = t152.x + ux152,
      cy152 = t152.y + uy152;
    if (tile_at(cx152, cy152) != "u") continue;
    if (ground_at(cx152, cy152) || mob_at(cx152, cy152) || npc_at(cx152, cy152)) continue;
    if (STATE.town_chests && STATE.town_chests[extra_obj_key(cx152, cy152)]) continue;
    u152 = { x: cx152, y: cy152 };
  }
ok(!!u152, "the town holds free furniture tiles");
ok(obj_at(u152.x, u152.y) && obj_at(u152.x, u152.y).k == "chest", "a furniture tile holds a real chest object");
var loot_a_152 = chest_store(u152.x, u152.y)
  .map((it) => it.name)
  .join("|");
var loot_b_152 = chest_store(u152.x, u152.y)
  .map((it) => it.name)
  .join("|");
eq(loot_a_152, loot_b_152, "the furniture chest caches its seed-deterministic loot");
ok(loot_a_152.length > 0, "the furniture chest opens with loot rows");
var chest_npc_152 = gen_npc("merch", u152.x + 2, u152.y);
chest_npc_152.house = { x: u152.x + 1, y: u152.y, hw: 2, hh: 2 };
chest_npc_152.tn = "0_0_s98";
add_npc(chest_npc_152);
var spot152 = town_chest_spot(chest_npc_152);
ok(!!spot152 && tile_at(spot152.x, spot152.y) == "u", "the owner's chest claims house furniture first");
town_chest_place(chest_npc_152);
ok(!!chest_npc_152.chest_key && !!STATE.town_chests[chest_npc_152.chest_key], "the claimed furniture registers as a town chest");
eq(town_chest_owner_at(chest_npc_152.chest_key), chest_npc_152, "the chest stays locked while its owner lives");
var orig_log_152 = log;
var locked_seen_152 = "";
global.log = function (txt) {
  if (String(txt).indexOf("locked") >= 0) locked_seen_152 = String(txt);
};
eq(chest_open(spot152.x, spot152.y), true, "picking a locked chest resolves without a crash");
global.log = orig_log_152;
ok(locked_seen_152.indexOf("locked") >= 0, "opening an owned chest reports the lock instead of loot");
ok(inspect_src_152.indexOf('t: "Locked"') >= 0, "the inspect panel shows a Locked button for owned chests");
ok(wtown_src_152.indexOf("u_spots.push") >= 0 && wtown_src_152.indexOf("if (u_spots.length) return u_spots") >= 0, "town chest placement prefers house furniture");
section("entities behind walls stay hidden");
sys_world("reg152-los-1");
go_wild();
var los_hero_152 = hero();
var los_mob_152 = null;
for (var los_i = 0; los_i < WORLD.mobs.length && !los_mob_152; los_i++) {
  if (WORLD.mobs[los_i].hp > 0) los_mob_152 = WORLD.mobs[los_i];
}
ok(!!los_mob_152, "the probe world holds a mob for the sight check");
if (los_mob_152) {
  los_mob_152.mark = 0;
  los_mob_152.x = los_hero_152.pos.x + 2;
  los_mob_152.y = los_hero_152.pos.y;
  set_tile(los_hero_152.pos.x + 1, los_hero_152.pos.y, "b");
  set_tile(los_mob_152.x, los_mob_152.y, "g");
  obj_at_cache_bump();
  fov();
  eq(ent_is_visible(los_mob_152), false, "a mob two tiles away behind a wall is invisible");
  eq(ent_vis_at(los_mob_152.x, los_mob_152.y), false, "the walled tile fails the ground visibility gate too");
  set_tile(los_hero_152.pos.x + 1, los_hero_152.pos.y, "g");
  obj_at_cache_bump();
  fov();
  eq(ent_is_visible(los_mob_152), true, "clearing the wall reveals the adjacent mob again");
  los_mob_152.x = los_hero_152.pos.x + 1;
  los_mob_152.y = los_hero_152.pos.y + 1;
  set_tile(los_hero_152.pos.x + 1, los_hero_152.pos.y, "b");
  set_tile(los_hero_152.pos.x, los_hero_152.pos.y + 1, "b");
  obj_at_cache_bump();
  fov();
  eq(
    ent_is_visible(los_mob_152),
    !!VIS.get(los_mob_152.x + "," + los_mob_152.y),
    "a diagonal neighbour behind a wall corner matches the sight verdict exactly",
  );
  set_tile(los_hero_152.pos.x + 1, los_hero_152.pos.y, "g");
  set_tile(los_hero_152.pos.x, los_hero_152.pos.y + 1, "g");
  obj_at_cache_bump();
  fov();
  eq(ent_is_visible(los_mob_152), true, "an open diagonal neighbour is visible");
}
section("camera drag keeps the auto-walk alive");
ok(inputjs_src_152.indexOf("IN.walk_gest") >= 0, "the input layer tracks walk gestures");
ok(inputjs_src_152.indexOf("if (IN.order.length == 1) IN.walk_gest = true;") >= 0, "a single-pointer press during a walk lets it keep going");
ok(inputjs_src_152.indexOf("IN.walk_gest = false;\n        stop_walk();") >= 0, "only a real tap on lift stops the walk");
ok(walk_src_152.indexOf("REN.free = false;") >= 0, "starting the next auto-walk re-locks the camera to the hero");
section("wild grass reads as an object, not the floor");
ok(rtex_src_152.indexOf("tex_shade(base, 1.16), 2, 750, 0.07") >= 0, "the plain grass floor keeps only faint speckles");
ok(rdraw_src_152.indexOf('obj.k == "grass"') >= 0 && rdraw_src_152.indexOf('"#bfe8b0"') >= 0, "the tall grass tuft draws bigger, bottom-anchored and brighter than the floor");
