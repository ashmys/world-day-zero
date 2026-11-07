suite("regression", "v1.41.0 fixes");
section("entity visibility gate reads hero pos and ent x/y shapes");
sys_world("reg141-vis-1");
go_wild();
STATE.time.clock = 720;
fov();
var vis_hero = hero();
ok(typeof ent_is_visible == "function", "ent_is_visible exists as the shared render gate");
eq(ent_is_visible(vis_hero), true, "hero entity with pos shape is always visible to the render gate");
var shape_probe = { x: vis_hero.pos.x, y: vis_hero.pos.y };
eq(ent_is_visible(shape_probe), true, "ent shape at the hero tile is visible");
ok(ent_is_visible(null) === false, "a null entity is reported invisible instead of throwing");
ok(ent_is_visible({}) === false, "an entity with no coordinates is reported invisible instead of throwing");
section("mobs outside current LOS stay hidden in full daylight");
var alive_mobs = WORLD.mobs.filter(function (mob_probe) { return mob_probe.hp > 0; });
var far_mob = alive_mobs[0];
ok(!!far_mob, "an alive mob exists to probe");
far_mob.mark = 0;
var far_x = vis_hero.pos.x + 90,
  far_y = vis_hero.pos.y;
set_tile(far_x, far_y, "g");
ensure_area(far_x, far_y);
far_mob.x = far_x;
far_mob.y = far_y;
fov();
eq(ent_is_visible(far_mob), false, "mob 90 tiles out on a sighted surface day is not visible");
eq(far_mob.mark <= 0 && !ent_is_visible(far_mob), true, "render gate drops an unmarked far mob");
section("adjacent and line-of-sight mobs stay visible");
far_mob.x = vis_hero.pos.x + 2;
far_mob.y = vis_hero.pos.y;
fov();
eq(ent_is_visible(far_mob), true, "mob within the 2 tile adjacency ring is visible");
var vis_tiles = [];
VIS.forEach(function (vis_val, vis_key) {
  var vis_parts = vis_key.split(",");
  var tile_x = +vis_parts[0],
    tile_y = +vis_parts[1];
  var tile_dd = dist(tile_x, tile_y, vis_hero.pos.x, vis_hero.pos.y);
  if (tile_dd >= 4 && tile_dd <= 10 && walkable(tile_x, tile_y) && !obj_at(tile_x, tile_y)) vis_tiles.push({ x: tile_x, y: tile_y });
});
ok(vis_tiles.length > 0, "open LOS tiles exist around the hero (" + vis_tiles.length + ")");
var los_spot = null;
for (var los_i = 0; los_i < vis_tiles.length && !los_spot; los_i++)
  if (VIS.get(vis_tiles[los_i].x + "," + vis_tiles[los_i].y)) los_spot = vis_tiles[los_i];
ok(!!los_spot && VIS.get(los_spot.x + "," + los_spot.y), "picked a currently visible LOS tile");
far_mob.x = los_spot.x;
far_mob.y = los_spot.y;
fov();
eq(ent_is_visible(far_mob), true, "mob on a daylight LOS tile is visible");
section("remembered ground never leaks sight, dev reveal still works");
var night_dark_now = night_dark();
ok(night_dark_now == 0, "the probe runs at night_dark zero so the day gate is the one under test");
far_mob.x = far_x;
far_mob.y = far_y;
fov();
eq(ent_is_visible(far_mob), false, "a seen-but-unseen-this-turn far tile shows no entity even after daytime wandering");
WORLD.all_seen = 1;
eq(ent_is_visible(far_mob), true, "developer reveal-all shows every entity");
WORLD.all_seen = 0;
fov();
section("renderer signatures stay in sync with their call sites");
var shared_fns = ["ren_ent_draw", "draw_ent_icon", "ren_draw_npc", "ren_draw_mob", "ren_draw_hero", "ren_draw_drop", "ent_is_visible", "ent_vis_at"];
var srcs = {};
script_list().forEach(function (src_rel) {
  srcs[src_rel] = script_src(src_rel);
});
function fn_defs(fname) {
  var hits = [];
  Object.keys(srcs).forEach(function (def_rel) {
    var def_m = srcs[def_rel].match(new RegExp("function " + fname + "\\(([^)]*)\\)"));
    if (def_m)
      hits.push({
        file: def_rel,
        arity: def_m[1].split(",").filter(function (def_arg) { return def_arg.trim().length > 0; }).length,
      });
  });
  return hits;
}
function call_arities(fname) {
  var call_out = [];
  Object.keys(srcs).forEach(function (call_rel) {
    var call_code = srcs[call_rel];
    for (var seek = call_code.indexOf(fname + "("); seek >= 0; seek = call_code.indexOf(fname + "(", seek + 1)) {
      if (/function\s*$/.test(call_code.slice(Math.max(0, seek - 9), seek))) continue;
      var nest = 0,
        arg_n = 1,
        saw = 0,
        quote = null;
      for (var walk = seek + fname.length + 1; walk < call_code.length; walk++) {
        var walk_ch = call_code[walk];
        if (quote) {
          if (walk_ch == "\\") walk++;
          else if (walk_ch == quote) quote = null;
          continue;
        }
        if (walk_ch == '"' || walk_ch == "'") quote = walk_ch;
        else if (walk_ch == "(" || walk_ch == "{" || walk_ch == "[") nest++;
        else if (walk_ch == ")" && nest === 0) {
          call_out.push({ file: call_rel, args: arg_n, used: saw > 0 || arg_n > 1 });
          break;
        } else if (walk_ch == ")" || walk_ch == "}" || walk_ch == "]") nest--;
        else if (walk_ch == "," && nest === 0) {
          arg_n++;
          saw = 0;
        } else if (walk_ch != " " && walk_ch != "\n" && walk_ch != "\r" && walk_ch != "\t") saw++;
      }
    }
  });
  return call_out;
}
shared_fns.forEach(function (gate_fn) {
  var gate_defs = fn_defs(gate_fn);
  eq(gate_defs.length, 1, gate_fn + " is defined exactly once in scripts");
  if (gate_defs.length != 1) return;
  var gate_want = gate_defs[0].arity;
  var gate_sites = call_arities(gate_fn);
  ok(gate_sites.length >= 1, gate_fn + " has call sites (" + gate_sites.length + ")");
  var gate_big = gate_sites.filter(function (gate_site) { return gate_site.args > gate_want; });
  eq(gate_big.length, 0, gate_fn + " call sites never pass more than its " + gate_want + " params" + (gate_big.length ? " — extra at " + JSON.stringify(gate_big) : ""));
});
eq(ren_ent_draw.length, 7, "ren_ent_draw declares 7 params so hero, npc and mob calls all fit");
section("the day-sight loophole stays closed");
var leak_files = 0;
Object.keys(srcs).forEach(function (leak_rel) {
  if (srcs[leak_rel].indexOf("ent_day_vis") >= 0) leak_files++;
});
eq(leak_files, 0, "no ent_day_vis remembered-ground sight remains in scripts");
var render_src = srcs["ui/render.js"];
ok(render_src.indexOf("if (!ent_is_visible(npc_ent)) return;") >= 0, "npc dispatch is gated on ent_is_visible");
ok(render_src.indexOf("if (mob_ent.mark <= 0 && !ent_is_visible(mob_ent)) return;") >= 0, "mob dispatch keeps the combat mark grace on ent_is_visible");
ok(render_src.indexOf('kind: "hero"') >= 0, "hero draw entry is unconditional in the dispatch list");
ok(srcs["ui/render_draw.js"].indexOf("e.pos ? e.pos.x : e.x") >= 0, "the gate reads both hero pos and ent x/y shapes");
section("drop rendering keeps its strict current-LOS gate");
ok(render_src.indexOf('!VIS.get(drop.x + "," + drop.y)') >= 0, "ground drops still require current VIS");
ok(render_src.indexOf("!ent_vis_at(drop.x, drop.y)") >= 0, "ground drops still require light or adjacency");
