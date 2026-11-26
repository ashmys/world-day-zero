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

suite("regression", "v1.49.0 guards melted from reg_v149");
section("v1.49 guards: light scratch keeps tile rows aligned when the cap outgrew the window");
sys_world("reg149-stride-legacy");
go_wild();
var lg_hero_149 = hero();
lg_hero_149.torch_on = 1;
fov();
fog_touch();
light_grid_reset();
REN.light_ctx = legacy_fake_light_ctx();
var lg_vw_149 = REN.vw;
var lg_vh_149 = REN.vh;
var lg_zoom_149 = REN.zoom;
REN.vw = 640;
REN.vh = 400;
REN.zoom = 26;
REN.cam = { x: lg_hero_149.pos.x + 0.5, y: lg_hero_149.pos.y + 0.5 };
var lg_tx0_149 = Math.floor(REN.cam.x - REN.vw / (2 * REN.zoom)) - 2;
var lg_ty0_149 = Math.floor(REN.cam.y - REN.vh / (2 * REN.zoom)) - 2;
var lg_tw_149 = Math.ceil(REN.cam.x + REN.vw / (2 * REN.zoom)) + 2 - lg_tx0_149 + 1;
var lg_th_149 = Math.ceil(REN.cam.y + REN.vh / (2 * REN.zoom)) + 2 - lg_ty0_149 + 1;
REN.light_scr = {};
REN.light_sctx = { putImageData: function () {} };
legacy_garbage_light_buffers();
REN.light_cap_w = 72;
REN.light_cap_h = 56;
REN.draw_light(night_dark(), 5000);
var lg_stride_lit = 0;
var lg_sheared = 0;
var lg_stale = 0;
for (var lg_li = 0; lg_li < LIGHT_N; lg_li++) {
  var lg_lx = LIGHT_IX[lg_li];
  if (lg_lx < lg_tx0_149 || lg_lx > lg_tx0_149 + lg_tw_149 - 1) continue;
  var lg_ly = LIGHT_IY[lg_li];
  if (lg_ly < lg_ty0_149 || lg_ly > lg_ty0_149 + lg_th_149 - 1) continue;
  if (LIGHT_LV[lg_li] <= 0.2) continue;
  var lg_real = (lg_ly - lg_ty0_149) * REN.light_cap_w + (lg_lx - lg_tx0_149);
  if (REN.light_img.data[lg_real * 4 + 3] > 0) lg_stride_lit++;
  if (lg_ly - lg_ty0_149 >= 2) {
    var lg_old = (lg_ly - lg_ty0_149) * lg_tw_149 + (lg_lx - lg_tx0_149);
    if (lg_old != lg_real && REN.light_img.data[lg_old * 4 + 3] > 0 && LIGHT_LV[lg_li] > 0.5) lg_sheared++;
  }
}
ok(lg_stride_lit > 20, "lit tiles land on the real ImageData stride (" + lg_stride_lit + " sampled)");
eq(lg_sheared, 0, "no lit tile value survives at the old stride-tw offset");
for (var lg_si = 3; lg_si < REN.light_cap_w * lg_th_149 * 4; lg_si += 4) {
  if (REN.light_img.data[lg_si] == 173) lg_stale++;
}
eq(lg_stale, 0, "the whole blitted window across the cap width is cleared first");
REN.light_ctx = null;
REN.light_img = null;
REN.light_warm_img = null;
REN.light_rift_img = null;
REN.light_scr = null;
REN.light_sctx = null;
REN.light_cap_w = 0;
REN.light_cap_h = 0;
REN.light_on = false;
REN.light_cam = null;
REN.vw = lg_vw_149;
REN.vh = lg_vh_149;
REN.zoom = lg_zoom_149;
section("v1.49 guards: work swings nudge a tenth of a tile");
var lg_tw_src = script_src("game/tilework.js");
ok(lg_tw_src.indexOf("ent_lunge_start(hero_ent, hero_ent.pos.x, hero_ent.pos.y, wx, wy, swing_ms + 80, 0.1)") >= 0, "work swings nudge a tenth of a tile instead of half");
ok(script_src("game/fx.js").indexOf("var rr = 0.42;") >= 0, "the default lunge reach stays under half a tile");

suite("regression", "v1.50.0 guards melted from reg_v150");
section("v1.50 guards: view radius is fixed and only the settings dial moves it");
var lg_rad_saved_150 = SET.view_rad;
sys_world("reg-legacy-view-1");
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
SET.view_rad = lg_rad_saved_150;
ok(script_src("game/world_view.js").indexOf("SET.view_rad") >= 0, "the reveal radius reads the settings dial");
ok(script_src("ui/ui_mods.js").indexOf("view_rad", script_src("ui/ui_mods.js").indexOf("Render distance")) >= 0, "the Render distance dial stays in settings");

var view_src_151 = script_src("game/world_view.js");
var render_src_151 = script_src("ui/render.js");
var input_src_151 = script_src("ui/input_keys.js");
var core_src_151 = script_src("core/core.js");
var ui_src_151 = script_src("ui/ui.js");
var css_main_151 = css_src("css/main.css");
var glyph_src_151 = script_src("data/data_glyph.js");
var saved_rad_151 = SET.view_rad;
var saved_dps_151 = SET.dyn_fps;
var saved_font_151 = SET.font_size;
var saved_short_151 = (SET.shortcuts || []).slice();
var probe_hl_foe = null;
var probe_hl_item = null;

suite("regression", "v1.51.0 guards melted from reg_v151");
section("dynamic fps saver defaults off and gates the low-fps path");
eq(SET.dyn_fps, false, "dynamic fps saver is off by default");
eq(fps_low(), false, "fps_low stays false while the saver is off");
SET.dyn_fps = true;
eq(fps_low(), false, "fps_low stays false while the tab is visible and focused");
FPS.vis = false;
eq(fps_low(), true, "a hidden page drops to the saver path while the saver is on");
FPS.vis = true;
SET.dyn_fps = false;
eq(fps_low(), false, "turning the saver off restores full-rate scheduling");
ok(core_src_151.indexOf("dyn_fps: false") >= 0, "the off default lives in the settings defaults");
ok(core_src_151.indexOf("if (!SET.dyn_fps) return false;") >= 0, "fps_low gates on the saver dial first");
ok(css_main_151.indexOf("logtoggle") >= 0 && css_main_151.indexOf("var(--lbh, 88px)") >= 0, "the log strip keeps its layout vars");
section("font size dial scales the interface text");
eq(SET.font_size, 1, "font size defaults to 100 percent");
SET.font_size = 1.3;
font_size_sync();
eq(document.documentElement.style.getPropertyValue("--fs"), "1.3", "font_size_sync writes the --fs var");
SET.font_size = 4;
font_size_sync();
near(parseFloat(document.documentElement.style.getPropertyValue("--fs")), 1.6, 0.001, "font size clamps at 160 percent");
SET.font_size = 1;
font_size_sync();
eq(document.documentElement.style.getPropertyValue("--fs"), "", "the --fs var clears at 100 percent");
ok(css_main_151.indexOf("font-size: calc(") >= 0, "stylesheet font sizes scale with --fs");
ok(core_src_151.indexOf("function font_size_sync") >= 0, "font_size_sync exists");
section("shortcut keys stop at the title screen");
sys_world("reg151-keys-1");
STATE.phase = "menu";
UI.started = false;

var acts_151 = 0;

var orig_act_151 = global.player_act;

global.player_act = function () {
  acts_151++;
};
KEYS.on_key({ key: "m", preventDefault: function () {} });
KEYS.on_key({ key: "w", preventDefault: function () {} });
eq(acts_151, 0, "game keys no-op while phase is menu");
STATE.phase = "play";
UI.started = true;
KEYS.on_key({ key: "w", preventDefault: function () {} });
ok(acts_151 > 0, "game keys act again once the run is live");
global.player_act = orig_act_151;
ok(input_src_151.indexOf('STATE.phase != "play" || UI.started === false') >= 0, "the key gate checks the play phase");
ok(input_src_151.indexOf('ev.key == "Alt"') >= 0, "Alt toggles the sight marks from the keyboard");
section("sight marks toggle and classify tiles");
eq(HIGHLIGHT.on, false, "sight marks start off");
inspect_toggle();
eq(HIGHLIGHT.on, true, "inspect_toggle turns marks on");
inspect_toggle();
eq(HIGHLIGHT.on, false, "inspect_toggle turns marks off");
go_wild();
probe_hl_foe = null;
for (var hl_i = 0; hl_i < WORLD.mobs.length && !probe_hl_foe; hl_i++) {
  var hl_m = WORLD.mobs[hl_i];
  if (hl_m.hp > 0 && (stance(hl_m.fac, "player") < 0 || hl_m.player_aggressor)) probe_hl_foe = hl_m;
}
ok(!!probe_hl_foe, "a hostile exists to classify");
probe_hl_foe.mark = 0;
probe_hl_foe.x = hero().pos.x + 1;
probe_hl_foe.y = hero().pos.y;
fov();
eq(mark_tile_kind(probe_hl_foe.x, probe_hl_foe.y, mark_foe_set(probe_hl_foe.x - 2, probe_hl_foe.y - 2, probe_hl_foe.x + 2, probe_hl_foe.y + 2)), "foe", "a hostile tile marks as foe");
WORLD.ground.push({ kind: "item", x: probe_hl_foe.x + 1, y: probe_hl_foe.y + 1, it: gen_item(1, "use") });
eq(mark_tile_kind(probe_hl_foe.x + 1, probe_hl_foe.y + 1, null), "item", "a ground pile marks as item");

var hl_well = null;

for (var hl_wy = -30; hl_wy <= 30 && !hl_well; hl_wy++)
  for (var hl_wx = -30; hl_wx <= 30 && !hl_well; hl_wx++) {
    if (tile_at(probe_hl_foe.x + hl_wx, probe_hl_foe.y + hl_wy) == "W") hl_well = { x: probe_hl_foe.x + hl_wx, y: probe_hl_foe.y + hl_wy };
  }
if (hl_well) eq(mark_tile_kind(hl_well.x, hl_well.y, null), "act", "a well marks as interactable");
ok(render_src_151.indexOf("function ren_draw_marks") >= 0, "the renderer owns the marks pass");
ok(render_src_151.indexOf("ren_draw_marks(ctx, ts, vw, vh, x0, y0, x1, y1);") >= 0, "draw_tiles calls the marks pass");
ok(ui_src_151.indexOf('["mark", "mark", "Inspect"]') >= 0 || core_src_151.indexOf('["mark", "mark", "Inspect"]') >= 0, "the Inspect shortcut exists in the bar defs");
ok(glyph_src_151.indexOf('"mark"') >= 0, "the marks icon is registered");
section("shortcut panel: select to top, drag to reorder");
SET.shortcuts = ["wait", "act", "skills", "inv"];

var cur_bar_151 = shortcut_bar_get().slice();
var at_151 = cur_bar_151.indexOf("map");

if (at_151 >= 0) cur_bar_151.splice(at_151, 1);
else cur_bar_151.unshift("map");
shortcut_bar_set(cur_bar_151);
eq(shortcut_bar_get()[0], "map", "selecting a shortcut moves it to the top of the bar");

var dom_grid_151 = { querySelectorAll: function () { return []; } };

shortcut_bar_apply_dom(dom_grid_151);
eq(shortcut_bar_get()[0], "map", "an empty grid keeps the bar untouched");
ok(ui_src_151.indexOf("shortcut_bar_move") < 0, "the arrow reorder helper is gone");
ok(ui_src_151.indexOf('elv("button", null, "<")') < 0, "no arrow buttons render in the panel");
ok(ui_src_151.indexOf("function shortcut_drag_start") >= 0, "rows drag to reorder");
ok(ui_src_151.indexOf("function shortcut_bar_apply_dom") >= 0, "dropping a row writes the bar order from the grid");
SET.shortcuts = saved_short_151;
section("food merchant and general merchant are separate townsfolk");
sys_world("reg151-shop-1");
ok(BP.has("npc", "grocer"), "the grocer blueprint exists");
eq(DATA.role_jobs.grocer.join(","), "merchant", "the grocer job maps to merchant");
eq(DATA.npc_icon.grocer, "merch", "the grocer reuses the merchant icon");

var g151 = gen_npc("grocer", hero().pos.x + 2, hero().pos.y);

ok(g151.role == "grocer", "gen_npc spawns the grocer role");

var gfood_151 = g151.stock.filter((it) => it && (it.feed > 0 || it.hydr > 0));

ok(gfood_151.length >= 2, "the grocer opens with food and drink rows");

var gtools_151 = g151.stock.filter((it) => it && it.tool);

eq(gtools_151.length, 0, "the grocer does not stock tools");

var m151 = gen_npc("merch", hero().pos.x + 4, hero().pos.y);

m151.tn = "0_0_s98";
m151.stock = [];
add_npc(m151);
STATE.turn = 1440;
npc_stock_tick();
eq(m151.stock.filter((it) => it && it.name == "ration").length, 0, "the general merchant does not restock the food market");
food_market_restock(g151);
ok(g151.stock.filter((it) => it && it.name == "ration").length >= 1, "the food market restock targets the grocer");

var town_grocers_151 = [];

town_npc_slots({ sx: 0, sy: 0, x: WORLD.towns[0].x, y: WORLD.towns[0].y, tier: town_tier(0, 0) }).forEach((slot) => {
  if (slot.role == "grocer") town_grocers_151.push(slot);
});
eq(town_grocers_151.length, 1, "every town plans exactly one grocer slot");
ok(script_src("game/needs.js").indexOf('shop_ent.role != "grocer"') >= 0, "hungry townfolk buy from the grocer");
ok(script_src("game/desc.js").indexOf("general merchant") >= 0, "the general merchant gets its own description");
section("sleeping closes the hero's eyes");
sys_world("reg151-sleep-1");
go_wild();
SET.view_rad = saved_rad_151;
eq(view_range(), saved_rad_151, "awake view range reads the dial");
STATE.sleep = { kind: "camp", left: 100, hp0: hero().hp, done: 0 };
eq(view_range(), 1, "sleeping drops the reveal radius to one tile");
ok(view_src_151.indexOf("if (STATE && STATE.sleep) return 1;") >= 0, "view_range gates on the sleep chip");
ok(render_src_151.indexOf("var asleep = !!(STATE && STATE.sleep);") >= 0, "the light carve skips while asleep");
STATE.sleep = null;
eq(view_range(), saved_rad_151, "waking restores the dial radius");
SET.dyn_fps = saved_dps_151;
SET.font_size = saved_font_151;
SET.view_rad = saved_rad_151;

suite("regression", "v1.52.0 guards melted from reg_v152");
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
