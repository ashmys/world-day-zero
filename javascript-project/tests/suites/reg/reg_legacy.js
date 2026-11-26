var legacy_vis_hero = null;
var legacy_far_mob = null;
var legacy_shared_fns = [
  "ren_ent_draw",
  "draw_ent_icon",
  "ren_draw_npc",
  "ren_draw_mob",
  "ren_draw_hero",
  "ren_draw_drop",
  "ent_is_visible",
  "ent_vis_at",
];
var legacy_srcs = {};
var legacy_leak_files = 0;
var legacy_render_src = null;
var legacy_inv_src = null;
var legacy_create_src = null;
var legacy_css_src = null;
var legacy_py_build = null;
var legacy_bat_build = null;
var legacy_sh_build = null;

function legacy_fn_defs(fname) {
  var hits = [];
  Object.keys(legacy_srcs).forEach(function (def_rel) {
    var def_m = legacy_srcs[def_rel].match(new RegExp("function " + fname + "\\(([^)]*)\\)"));
    if (def_m)
      hits.push({
        file: def_rel,
        arity: def_m[1].split(",").filter(function (def_arg) { return def_arg.trim().length > 0; }).length,
      });
  });
  return hits;
}

function legacy_call_arities(fname) {
  var call_out = [];
  Object.keys(legacy_srcs).forEach(function (call_rel) {
    var call_code = legacy_srcs[call_rel];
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

suite("regression", "legacy guards melted from retired suites");
section("entity visibility gate reads hero pos and ent x/y shapes");
sys_world("reg-legacy-vis-1");
go_wild();
STATE.time.clock = 720;
legacy_vis_hero = hero();
fov();
ok(typeof ent_is_visible == "function", "ent_is_visible exists as the shared render gate");
eq(ent_is_visible(legacy_vis_hero), true, "hero entity with pos shape is always visible to the render gate");
eq(ent_is_visible({ x: legacy_vis_hero.pos.x, y: legacy_vis_hero.pos.y }), true, "ent shape at the hero tile is visible");
ok(ent_is_visible(null) === false, "a null entity is reported invisible instead of throwing");
ok(ent_is_visible({}) === false, "an entity with no coordinates is reported invisible instead of throwing");
legacy_far_mob = null;
for (var lg_i = 0; lg_i < WORLD.mobs.length && !legacy_far_mob; lg_i++) {
  if (WORLD.mobs[lg_i].hp > 0) legacy_far_mob = WORLD.mobs[lg_i];
}
ok(!!legacy_far_mob, "an alive mob exists to probe");
if (legacy_far_mob) {
  legacy_far_mob.mark = 0;
  var legacy_far_x = legacy_vis_hero.pos.x + 90,
    legacy_far_y = legacy_vis_hero.pos.y;
  set_tile(legacy_far_x, legacy_far_y, "g");
  ensure_area(legacy_far_x, legacy_far_y);
  legacy_far_mob.x = legacy_far_x;
  legacy_far_mob.y = legacy_far_y;
  fov();
  eq(ent_is_visible(legacy_far_mob), false, "mob 90 tiles out on a sighted surface day is not visible");
  legacy_far_mob.x = legacy_vis_hero.pos.x + 2;
  legacy_far_mob.y = legacy_vis_hero.pos.y;
  fov();
  eq(ent_is_visible(legacy_far_mob), true, "mob within the 2 tile adjacency ring is visible");
  legacy_far_mob.x = legacy_far_x;
  legacy_far_mob.y = legacy_far_y;
  fov();
  eq(ent_is_visible(legacy_far_mob), false, "a seen-but-unseen-this-turn far tile shows no entity even after daytime wandering");
  WORLD.all_seen = 1;
  eq(ent_is_visible(legacy_far_mob), true, "developer reveal-all shows every entity");
  WORLD.all_seen = 0;
  fov();
}
section("renderer signatures stay in sync with their call sites");
script_list().forEach(function (lg_rel) {
  legacy_srcs[lg_rel] = script_src(lg_rel);
});
legacy_render_src = legacy_srcs["ui/render.js"];
legacy_inv_src = legacy_srcs["ui/ui_inv.js"];
legacy_create_src = legacy_srcs["ui/ui_create.js"];
legacy_css_src = css_src("css/ui.css");
legacy_py_build = script_src("../build/build.py");
legacy_bat_build = script_src("../build/build.bat");
legacy_sh_build = script_src("../build/build.sh");
legacy_shared_fns.forEach(function (lg_fn) {
  var lg_defs = legacy_fn_defs(lg_fn);
  eq(lg_defs.length, 1, lg_fn + " is defined exactly once in scripts");
  if (lg_defs.length != 1) return;
  var lg_want = lg_defs[0].arity;
  var lg_sites = legacy_call_arities(lg_fn);
  ok(lg_sites.length >= 1, lg_fn + " has call sites (" + lg_sites.length + ")");
  var lg_big = lg_sites.filter(function (lg_site) { return lg_site.args > lg_want; });
  eq(lg_big.length, 0, lg_fn + " call sites never pass more than its " + lg_want + " params" + (lg_big.length ? " — extra at " + JSON.stringify(lg_big) : ""));
});
eq(ren_ent_draw.length, 7, "ren_ent_draw declares 7 params so hero, npc and mob calls all fit");
section("remembered ground never leaks sight, render dispatch stays gated");
Object.keys(legacy_srcs).forEach(function (lg_rel) {
  if (legacy_srcs[lg_rel].indexOf("ent_day_vis") >= 0) legacy_leak_files++;
});
eq(legacy_leak_files, 0, "no ent_day_vis remembered-ground sight remains in scripts");
ok(legacy_render_src.indexOf("if (!ent_is_visible(npc_ent)) return;") >= 0, "npc dispatch is gated on ent_is_visible");
ok(legacy_render_src.indexOf("if (mob_ent.mark <= 0 && !ent_is_visible(mob_ent)) return;") >= 0, "mob dispatch keeps the combat mark grace on ent_is_visible");
ok(legacy_render_src.indexOf('kind: "hero"') >= 0, "hero draw entry is unconditional in the dispatch list");
section("inventory rows keep quick use and drop inline");
ok(legacy_inv_src.indexOf("r2.appendChild(item_quick_acts(row));") >= 0, "inventory rows render the quick action row inline");
ok(legacy_inv_src.indexOf('"Drop 1"') >= 0, "quick actions include an instant drop button");
ok(legacy_css_src.indexOf(".qarow {") >= 0, "the quick action row keeps its stylesheet block");
sys_world("reg-legacy-quick-1");

var legacy_use_it = gen_item(1, "use");
var legacy_hero_q = hero();
var legacy_ground0 = WORLD.ground.length;

legacy_hero_q.bag = [];
legacy_hero_q.bag.push(legacy_use_it);
drop_item(legacy_hero_q.bag.indexOf(legacy_use_it), 1);
eq(legacy_hero_q.bag.length, 0, "drop_item removes the item from the bag");
eq(WORLD.ground.length, legacy_ground0 + 1, "drop_item lays the item on the ground");
section("template screen hooks stay reachable");
ok(legacy_create_src.indexOf("function template_screen(mode, sel_id)") >= 0, "the template screen takes a selection");
ok(legacy_create_src.indexOf("tpls[0].id") >= 0, "the first template is selected automatically");
ok(legacy_create_src.indexOf('"Edit in creator"') >= 0, "an edit affordance keeps the full creator reachable");
ok(legacy_create_src.indexOf("function template_begin(mode, tpl)") >= 0, "a direct begin helper exists");
ok(legacy_create_src.indexOf('"Save as template"') >= 0, "template saving stays on the review step");
ok(legacy_create_src.indexOf("permadeath: run_pd") >= 0, "permadeath follows the mode rules");
ok(legacy_create_src.indexOf('if (mode == "nightmare") run_pd = true;') >= 0, "only nightmare forces permadeath");
ok(legacy_create_src.indexOf("pts_left: Math.max(0, 5 - spent)") >= 0, "unspent points carry over from the saved spread");
section("build wrappers still launch build.py");
ok(legacy_py_build.indexOf("AGENT_NOTES.md") >= 0, "build.py keeps agent notes out of the debug tree");
ok(legacy_py_build.indexOf("agent notes present") >= 0, "build.py verifies the exclusion before zipping");
ok(legacy_bat_build.indexOf("build.py") >= 0, "build.bat just launches build.py with no logic of its own");
ok(legacy_sh_build.indexOf("build.py") >= 0, "build.sh just launches build.py with no logic of its own");
section("v1.48 guards: light falloff reaches zero at the source radius");
eq(light_falloff(0.9, 6, 0), 0.9, "full strength at the center");
eq(light_falloff(0.9, 6, 6), 0, "zero exactly at the radius");
eq(light_falloff(0.9, 6, 6.5), 0, "zero beyond the radius");
ok(Math.abs(light_falloff(0.9, 6, 3) - 0.45) < 1e-9, "half radius keeps half strength");
ok(light_falloff(0.9, 6, 5.9) < 0.05, "the outermost ring is nearly dark instead of a rim step");
eq(TORCH_R, 12, "hero torch radius keeps the lit reach with linear falloff");
section("v1.48 guards: torch lit reach keeps its gameplay radius");
sys_world("reg-legacy-light-1");
go_wild();
var lg_lt_hero = hero();
lg_lt_hero.torch_on = 0;
STATE.day = 5;
STATE.time.clock = 0;
light_grid_reset();
ok(moon_light() < 0.1, "day 5 is a new moon night");
ok(!lit_here(lg_lt_hero.pos.x + 6, lg_lt_hero.pos.y), "six tiles away without a torch is dark at midnight");
lg_lt_hero.bag.push({ id: uid(), kind: "use", name: "torch", tier: 1, torch: 1, price: 4 });
lg_lt_hero.torch_on = 1;
light_grid_reset();
ok(lit_here(lg_lt_hero.pos.x, lg_lt_hero.pos.y), "the hero tile is lit by the torch");
ok(lit_here(lg_lt_hero.pos.x + 8, lg_lt_hero.pos.y), "eight tiles east stays lit inside the torch radius");
ok(!lit_here(lg_lt_hero.pos.x + 10, lg_lt_hero.pos.y), "ten tiles east is beyond the torch reach");
section("v1.48 guards: light grid values fade smoothly into the dark");
light_grid_reset();
light_grid_at(lg_lt_hero.pos.x, lg_lt_hero.pos.y);
var lg_grid_max_d = 0;
var lg_grid_edge_v = 0;
for (var lg_gi = 0; lg_gi < LIGHT_N; lg_gi++) {
  var lg_gd = dist(LIGHT_IX[lg_gi], LIGHT_IY[lg_gi], lg_lt_hero.pos.x, lg_lt_hero.pos.y);
  if (lg_gd > lg_grid_max_d) {
    lg_grid_max_d = lg_gd;
    lg_grid_edge_v = LIGHT_LV[lg_gi];
  }
}
ok(lg_grid_edge_v < 0.1, "the farthest grid tile is nearly dark, no hard disc rim");
section("v1.48 guards: draw_light gates the carve by fog and clears stale rows");
sys_world("reg-legacy-fog-1");
go_wild();
STATE.time.clock = 0;
var lg_fg_hero = hero();
lg_fg_hero.torch_on = 1;
fov();
fog_touch();
light_grid_reset();
REN.light_ctx = legacy_fake_light_ctx();
REN.vw = 640;
REN.vh = 400;
REN.zoom = 26;
REN.cam = { x: lg_fg_hero.pos.x + 0.5, y: lg_fg_hero.pos.y + 0.5 };
var lg_tx0 = Math.floor(REN.cam.x - REN.vw / (2 * REN.zoom)) - 2;
var lg_ty0 = Math.floor(REN.cam.y - REN.vh / (2 * REN.zoom)) - 2;
var lg_tw = Math.ceil(REN.cam.x + REN.vw / (2 * REN.zoom)) + 2 - lg_tx0 + 1;
var lg_th = Math.ceil(REN.cam.y + REN.vh / (2 * REN.zoom)) + 2 - lg_ty0 + 1;
REN.light_scr = {};
REN.light_sctx = { putImageData: function () {} };
legacy_garbage_light_buffers();
REN.light_cap_w = 72;
REN.light_cap_h = 56;
REN.draw_light(night_dark(), 5000);
var lg_stale = 0;
var lg_unlit = 0;
var lg_vislit = 0;
for (var lg_fy = 0; lg_fy < lg_th; lg_fy++)
  for (var lg_fx = 0; lg_fx < lg_tw; lg_fx++) {
    var lg_fpx = (lg_fy * REN.light_cap_w + lg_fx) * 4 + 3;
    var lg_fval = REN.light_img.data[lg_fpx];
    if (lg_fval == 173) lg_stale++;
    var lg_fwx = lg_tx0 + lg_fx,
      lg_fwy = lg_ty0 + lg_fy;
    var lg_fchunk = WORLD.chunks[chunk_key(chunk_of_x(lg_fwx), chunk_of_x(lg_fwy))];
    var lg_fseen = WORLD.all_seen || (lg_fchunk && lg_fchunk.seen[(lg_fwy - lg_fchunk.cy * CS) * CS + (lg_fwx - lg_fchunk.cx * CS)]);
    if (!lg_fseen) {
      if (lg_fval > 0) lg_unlit++;
    } else if (VIS.get(lg_fwx + "," + lg_fwy) && lg_fval > 0) lg_vislit++;
  }
eq(lg_stale, 0, "no stale alpha survives in the blitted window");
eq(lg_unlit, 0, "unexplored fog tiles never get carved light");
ok(lg_vislit > 0, "visible tiles around the hero keep their light");
legacy_garbage_light_buffers();
REN.draw_light(night_dark(), 1000);
var lg_steady_a = Array.prototype.slice.call(REN.light_img.data);
legacy_garbage_light_buffers();
REN.draw_light(night_dark(), 5000);
var lg_steady_b = Array.prototype.slice.call(REN.light_img.data);
eq(lg_steady_a, lg_steady_b, "the carve alpha ignores the flicker clock");
REN.light_ctx = null;
REN.light_on = false;
REN.light_scr = null;
REN.light_sctx = null;
REN.light_img = null;
REN.light_warm_img = null;
REN.light_rift_img = null;
REN.light_cap_w = 0;
REN.light_cap_h = 0;
section("v1.48 guards: path_find prefers straight runs and prices diagonals");
var lg_open_all = function (wx, wy) {
  return Math.abs(wx) <= 60 && Math.abs(wy) <= 60;
};
var lg_straight = path_find(0, 0, 3, 0, lg_open_all, 400);
var lg_diag = path_find(0, 0, 4, 4, lg_open_all, 400);
var lg_wall_col = function (wx, wy) {
  if (Math.abs(wx) > 60 || Math.abs(wy) > 60) return false;
  if (wx == 5 && wy >= -4 && wy <= 4) return false;
  return true;
};
var lg_around = path_find(0, 0, 9, 0, lg_wall_col, 900);
ok(!!lg_straight, "a plain east walk finds a path");
eq(
  lg_straight.map(function (p) {
    return p[0] + "," + p[1];
  }),
  ["1,0", "2,0", "3,0"],
  "an east target walks straight east, no diagonal zigzag",
);
eq(lg_diag.length, 4, "a pure diagonal target still uses diagonal steps");
ok(!!lg_around, "a path exists around the wall");
eq(lg_around.length, 10, "the around-wall path takes the optimal 10 tiles");
eq([lg_around[lg_around.length - 1][0], lg_around[lg_around.length - 1][1]], [9, 0], "the path ends on the target");
section("v1.48 guards: chase stuck counter resets on sight, stall and new targets");
sys_world("reg-legacy-chase-unit-1");
go_wild();
var lg_ch_hero = hero();
var lg_ch_mob = null;
STATE.extra_objs = STATE.extra_objs || {};
for (var lg_mi = 0; lg_mi < WORLD.mobs.length && !lg_ch_mob; lg_mi++) {
  var lg_mcand = WORLD.mobs[lg_mi];
  if (lg_mcand.hp > 0 && !lg_mcand.prey && lg_mcand.fac != "town") lg_ch_mob = lg_mcand;
}
ok(!!lg_ch_mob, "the probe world holds a chaser mob");
if (lg_ch_mob) {
  lg_ch_mob.calm = 0;
  lg_ch_mob.asleep = 0;
  lg_ch_mob.stun = 0;
  lg_ch_mob.chase_cc = null;
  chase_stuck_track(lg_ch_mob, lg_ch_hero.pos, 1);
  eq(lg_ch_mob.chase_stuck, 0, "a first sight of the target resets the counter");
  chase_stuck_track(lg_ch_mob, lg_ch_hero.pos, dist(lg_ch_mob.x, lg_ch_mob.y, lg_ch_hero.pos.x, lg_ch_hero.pos.y) - 2);
  eq(lg_ch_mob.chase_stuck, 1, "no-progress steps bump the stuck counter");
  lg_ch_mob.chase_stuck = 0;
  chase_stuck_track(lg_ch_mob, { x: lg_ch_hero.pos.x + 9, y: lg_ch_hero.pos.y }, 0);
  eq(lg_ch_mob.chase_stuck, 0, "a new target resets the stuck counter");
}
section("v1.48 guards: a stuck chaser still closes distance through pathing");
var lg_chase_ok = false;
var lg_chase_stuck_left = -1;
for (var lg_cw = 0; lg_cw < 5 && !lg_chase_ok; lg_cw++) {
  sys_world("reg-legacy-chase-run-" + (lg_cw + 1));
  go_wild();
  var lg_run_hero = hero();
  var lg_run_mob = null;
  STATE.extra_objs = STATE.extra_objs || {};
  for (var lg_ri = 0; lg_ri < WORLD.mobs.length && !lg_run_mob; lg_ri++) {
    var lg_rcand = WORLD.mobs[lg_ri];
    if (lg_rcand.hp > 0 && !lg_rcand.prey && lg_rcand.fac != "town") lg_run_mob = lg_rcand;
  }
  if (!lg_run_mob) continue;
  lg_run_mob.calm = 0;
  lg_run_mob.asleep = 0;
  lg_run_mob.stun = 0;
  lg_run_mob.chase_cc = null;
  var lg_run_spot = null;
  for (var lg_r = 13; lg_r <= 22 && !lg_run_spot; lg_r++)
    for (var lg_rdy = -lg_r; lg_rdy <= lg_r && !lg_run_spot; lg_rdy++)
      for (var lg_rdx = -lg_r; lg_rdx <= lg_r && !lg_run_spot; lg_rdx++) {
        if (Math.max(Math.abs(lg_rdx), Math.abs(lg_rdy)) != lg_r) continue;
        if (mob_pass(lg_run_hero.pos.x + lg_rdx, lg_run_hero.pos.y + lg_rdy))
          lg_run_spot = { x: lg_run_hero.pos.x + lg_rdx, y: lg_run_hero.pos.y + lg_rdy };
      }
  if (!lg_run_spot) continue;
  lg_run_mob.x = lg_run_spot.x;
  lg_run_mob.y = lg_run_spot.y;
  ix_dirty();
  lg_run_mob.chase_stuck = 3;
  var lg_d0 = dist(lg_run_mob.x, lg_run_mob.y, lg_run_hero.pos.x, lg_run_hero.pos.y);
  step_toward(lg_run_mob, lg_run_hero.pos);
  var lg_d1 = dist(lg_run_mob.x, lg_run_mob.y, lg_run_hero.pos.x, lg_run_hero.pos.y);
  if (lg_d1 < lg_d0) {
    lg_chase_ok = true;
    lg_chase_stuck_left = lg_run_mob.chase_stuck;
  }
}
ok(lg_chase_ok, "a stuck chaser still closes distance through pathing");
if (lg_chase_ok) ok(lg_chase_stuck_left < 3, "pathed progress resets the stuck counter");
section("v1.48 guards: entity sight radius multiplier feeds every check");
sys_world("reg-legacy-sight-1");
go_wild();
eq(ent_sight_mul(), 1.4, "the default sight multiplier is 1.4x");
eq(mob_sight({ sight: 5 }), 7, "a base sight of 5 sees 7 tiles by default");
SET.ent_sight_mul = 2;
eq(mob_sight({ sight: 5 }), 10, "the advanced dial scales mob sight");
eq(npc_sight({ sight: 6 }), 12, "npc sight scales with the same dial");
SET.ent_sight_mul = 5;
eq(ent_sight_mul(), 3, "the multiplier clamps at 3x");
SET.ent_sight_mul = 1;
eq(mob_sight({ sight: 5 }), 5, "1x restores the base sight");
SET.ent_sight_mul = 1.4;
var lg_adv_src = script_src("ui/ui_modals.js");
ok(lg_adv_src.indexOf("Entity sight radius") >= 0, "the advanced tab has the sight dial");
ok(lg_adv_src.indexOf("ent_sight_mul") >= 0, "the dial writes ent_sight_mul");
ok(lg_adv_src.indexOf('"0.1"') >= 0, "the dial steps in 0.1 increments");
ok(script_src("core/core.js").indexOf("ent_sight_mul: 1.4") >= 0, "the default lives in the settings defaults");
section("v1.48 guards: work lunges stay snappy and settle after the kill blow");
var lg_fx_src = script_src("game/fx.js");
var lg_tw_src = script_src("game/tilework.js");
ok(lg_fx_src.indexOf("if (ms > 260) ms = 260;") >= 0, "the lunge duration caps at 260 ms");
ok(lg_fx_src.indexOf("reach = 0.42") >= 0, "the lunge reach shrank below half a tile");
ok(lg_fx_src.indexOf("function ent_lunge_cancel") >= 0, "lunges can be cancelled");
ok(lg_fx_src.indexOf("if (LUNGE.anim.get(e)) LUNGE.anim.delete(e);") >= 0, "a real move cancels the stale lunge");
eq(lg_tw_src.split("ent_lunge_cancel(hero_ent)").length - 1, 2, "the kill blow and the douse both settle the hero");

function legacy_fake_light_image(w, h) {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
}

function legacy_fake_light_ctx() {
  return {
    put_calls: 0,
    draw_calls: 0,
    setTransform: function () {},
    clearRect: function () {},
    fillRect: function () {},
    drawImage: function () {
      this.draw_calls++;
    },
    putImageData: function () {
      this.put_calls++;
    },
    globalCompositeOperation: "source-over",
    imageSmoothingEnabled: false,
    fillStyle: "",
  };
}

function legacy_garbage_light_buffers() {
  REN.light_img = legacy_fake_light_image(72, 56);
  REN.light_warm_img = legacy_fake_light_image(72, 56);
  REN.light_rift_img = legacy_fake_light_image(72, 56);
  var lg_idx;
  for (lg_idx = 3; lg_idx < REN.light_img.data.length; lg_idx += 4) REN.light_img.data[lg_idx] = 173;
  for (lg_idx = 3; lg_idx < REN.light_warm_img.data.length; lg_idx += 4) REN.light_warm_img.data[lg_idx] = 173;
  for (lg_idx = 3; lg_idx < REN.light_rift_img.data.length; lg_idx += 4) REN.light_rift_img.data[lg_idx] = 173;
}
