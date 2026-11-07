suite("regression", "v1.48.0 fixes");

section("light falloff reaches zero at the source radius");
eq(light_falloff(0.9, 6, 0), 0.9, "full strength at the center");
eq(light_falloff(0.9, 6, 6), 0, "zero exactly at the radius");
eq(light_falloff(0.9, 6, 6.5), 0, "zero beyond the radius");
ok(Math.abs(light_falloff(0.9, 6, 3) - 0.45) < 1e-9, "half radius keeps half strength");
ok(light_falloff(0.9, 6, 5.9) < 0.05, "the outermost ring is nearly dark instead of a rim step");
eq(TORCH_R, 12, "hero torch radius grew to keep the lit reach with linear falloff");

section("torch lit reach keeps its gameplay radius");
sys_world("reg148-light-1");
go_wild();
var lt_hero = hero();
STATE.day = 5;
STATE.time.clock = 0;
lt_hero.torch_on = 0;
light_grid_reset();
var lt_pos = lt_hero.pos;
ok(moon_light() < 0.1, "day 5 is a new moon night");
ok(!lit_here(lt_pos.x + 6, lt_pos.y), "six tiles away without a torch is dark at midnight");
lt_hero.bag.push({ id: uid(), kind: "use", name: "torch", tier: 1, torch: 1, price: 4 });
lt_hero.torch_on = 1;
light_grid_reset();
ok(lit_here(lt_pos.x, lt_pos.y), "the hero tile is lit by the torch");
ok(lit_here(lt_pos.x + 8, lt_pos.y), "eight tiles east stays lit inside the torch radius");
ok(!lit_here(lt_pos.x + 10, lt_pos.y), "ten tiles east is beyond the torch reach");

section("light grid values fade smoothly into the dark");
light_grid_reset();
light_grid_at(lt_pos.x, lt_pos.y);
var grid_max_d = 0;
var grid_edge_v = 0;
for (var gi = 0; gi < LIGHT_N; gi++) {
  var gd = dist(LIGHT_IX[gi], LIGHT_IY[gi], lt_pos.x, lt_pos.y);
  if (gd > grid_max_d) {
    grid_max_d = gd;
    grid_edge_v = LIGHT_LV[gi];
  }
}
ok(grid_edge_v < 0.1, "the farthest grid tile is nearly dark, no hard disc rim");

section("draw_light gates the carve by fog and clears stale buffer rows");
sys_world("reg148-fog-1");
go_wild();
var fg_hero = hero();
STATE.time.clock = 0;
fg_hero.torch_on = 1;
fov();
fog_touch();
light_grid_reset();
function fake_light_image(w, h) {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
}
function fake_light_ctx() {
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
function light_buffers_reset() {
  REN.light_ctx = null;
  REN.light_on = false;
  REN.light_cam = null;
  REN.light_scr = null;
  REN.light_sctx = null;
  REN.light_img = null;
  REN.light_warm_img = null;
  REN.light_rift_img = null;
  REN.light_cap_w = 0;
  REN.light_cap_h = 0;
}
REN.light_ctx = fake_light_ctx();
REN.vw = 640;
REN.vh = 400;
REN.zoom = 26;
REN.cam = { x: fg_hero.pos.x + 0.5, y: fg_hero.pos.y + 0.5 };
REN.light_scr = {};
REN.light_sctx = { putImageData: function () {} };
var GARBAGE = 173;
function garbage_light_buffers() {
  REN.light_img = fake_light_image(72, 56);
  REN.light_warm_img = fake_light_image(72, 56);
  REN.light_rift_img = fake_light_image(72, 56);
  for (var fi = 3; fi < REN.light_img.data.length; fi += 4) REN.light_img.data[fi] = GARBAGE;
  for (var fw = 3; fw < REN.light_warm_img.data.length; fw += 4) REN.light_warm_img.data[fw] = GARBAGE;
  for (var fr = 3; fr < REN.light_rift_img.data.length; fr += 4) REN.light_rift_img.data[fr] = GARBAGE;
}
garbage_light_buffers();
REN.light_cap_w = 72;
REN.light_cap_h = 56;
REN.draw_light(night_dark(), 5000);
var tx0 = Math.floor(REN.cam.x - REN.vw / (2 * REN.zoom)) - 2;
var ty0 = Math.floor(REN.cam.y - REN.vh / (2 * REN.zoom)) - 2;
var tw = Math.ceil(REN.cam.x + REN.vw / (2 * REN.zoom)) + 2 - tx0 + 1;
var th = Math.ceil(REN.cam.y + REN.vh / (2 * REN.zoom)) + 2 - ty0 + 1;
var stale_found = 0;
var unexplored_lit = 0;
var visible_lit = 0;
for (var fy = 0; fy < th; fy++)
  for (var fx = 0; fx < tw; fx++) {
    var fpx = (fy * REN.light_cap_w + fx) * 4 + 3;
    var fval = REN.light_img.data[fpx];
    if (fval == GARBAGE) stale_found++;
    var fwx = tx0 + fx,
      fwy = ty0 + fy;
    var fchunk = WORLD.chunks[chunk_key(chunk_of_x(fwx), chunk_of_x(fwy))];
    var fseen = WORLD.all_seen || (fchunk && fchunk.seen[(fwy - fchunk.cy * CS) * CS + (fwx - fchunk.cx * CS)]);
    if (!fseen) {
      if (fval > 0) unexplored_lit++;
    } else if (VIS.get(fwx + "," + fwy) && fval > 0) visible_lit++;
  }
eq(stale_found, 0, "no stale alpha survives in the blitted window");
eq(unexplored_lit, 0, "unexplored fog tiles never get carved light");
ok(visible_lit > 0, "visible tiles around the hero keep their light");

section("the carve pass is steady while only the warm tint flickers");
var steady_a = null;
var steady_b = null;
garbage_light_buffers();
REN.draw_light(night_dark(), 1000);
steady_a = Array.prototype.slice.call(REN.light_img.data);
garbage_light_buffers();
REN.draw_light(night_dark(), 5000);
steady_b = Array.prototype.slice.call(REN.light_img.data);
eq(steady_a, steady_b, "the carve alpha ignores the flicker clock");
light_buffers_reset();

section("path_find prefers straight runs over diagonal zigzags");
var open_all = function (wx, wy) {
  return Math.abs(wx) <= 60 && Math.abs(wy) <= 60;
};
var straight_path = path_find(0, 0, 3, 0, open_all, 400);
ok(!!straight_path, "a plain east walk finds a path");
eq(
  straight_path.map(function (p) {
    return p[0] + "," + p[1];
  }),
  ["1,0", "2,0", "3,0"],
  "an east target walks straight east, no diagonal zigzag",
);
var diag_path = path_find(0, 0, 4, 4, open_all, 400);
eq(diag_path.length, 4, "a pure diagonal target still uses diagonal steps");
var wall_col = function (wx, wy) {
  if (Math.abs(wx) > 60 || Math.abs(wy) > 60) return false;
  if (wx == 5 && wy >= -4 && wy <= 4) return false;
  return true;
};
var around_path = path_find(0, 0, 9, 0, wall_col, 900);
ok(!!around_path, "a path exists around the wall");
eq(around_path.length, 10, "the around-wall path takes the optimal 10 tiles");
var last_around = around_path[around_path.length - 1];
eq([last_around[0], last_around[1]], [9, 0], "the path ends on the target");

section("path_find_cost stays optimal with the steeper diagonal price");
var cost_path = path_find_cost(0, 0, 3, 0, open_all, function () {
  return 1;
}, 800);
eq(
  cost_path.map(function (p) {
    return p[0] + "," + p[1];
  }),
  ["1,0", "2,0", "3,0"],
  "cost search also walks straight east on ties",
);

section("far chase falls back to pathing when greedy stops making progress");
sys_world("reg148-chase-1");
go_wild();
var ch_hero = hero();
var ch_mob = null;
STATE.extra_objs = STATE.extra_objs || {};
for (var mfi = 0; mfi < WORLD.mobs.length && !ch_mob; mfi++) {
  var mcand = WORLD.mobs[mfi];
  if (mcand.hp > 0 && !mcand.prey && mcand.fac != "town") ch_mob = mcand;
}
ok(!!ch_mob, "the probe world holds a chaser mob");
if (ch_mob) {
  ch_mob.calm = 0;
  ch_mob.asleep = 0;
  ch_mob.stun = 0;
  ch_mob.chase_cc = null;
  var mob_spot = null;
  for (var msr = 13; msr <= 22 && !mob_spot; msr++)
    for (var msdy = -msr; msdy <= msr && !mob_spot; msdy++)
      for (var msdx = -msr; msdx <= msr && !mob_spot; msdx++) {
        if (Math.max(Math.abs(msdx), Math.abs(msdy)) != msr) continue;
        if (mob_pass(ch_hero.pos.x + msdx, ch_hero.pos.y + msdy))
          mob_spot = { x: ch_hero.pos.x + msdx, y: ch_hero.pos.y + msdy };
      }
  ok(!!mob_spot, "the probe found a walkable chase spot away from the hero");
  if (mob_spot) {
    ch_mob.x = mob_spot.x;
    ch_mob.y = mob_spot.y;
  }
  ix_dirty();
  if (mob_spot) {
    chase_stuck_track(ch_mob, ch_hero.pos, 1);
    eq(ch_mob.chase_stuck, 0, "a first sight of the target resets the counter");
    chase_stuck_track(ch_mob, ch_hero.pos, dist(ch_mob.x, ch_mob.y, ch_hero.pos.x, ch_hero.pos.y) - 2);
    eq(ch_mob.chase_stuck, 1, "no-progress steps bump the stuck counter");
    ch_mob.chase_stuck = 0;
    chase_stuck_track(ch_mob, { x: ch_hero.pos.x + 9, y: ch_hero.pos.y }, 0);
    eq(ch_mob.chase_stuck, 0, "a new target resets the stuck counter");
    ch_mob.chase_stuck = 3;
    var mob_d0 = dist(ch_mob.x, ch_mob.y, ch_hero.pos.x, ch_hero.pos.y);
    step_toward(ch_mob, ch_hero.pos);
    var mob_d1 = dist(ch_mob.x, ch_mob.y, ch_hero.pos.x, ch_hero.pos.y);
    ok(mob_d1 < mob_d0, "a stuck chaser still closes distance through pathing");
    ok(ch_mob.chase_stuck < 3, "pathed progress resets the stuck counter");
  }
}

section("entity sight radius multiplier feeds every check");
sys_world("reg148-sight-1");
go_wild();
eq(ent_sight_mul(), 1.4, "the default sight multiplier is 1.4x");
var sg_mob = { sight: 5 };
eq(mob_sight(sg_mob), 7, "a base sight of 5 sees 7 tiles by default");
SET.ent_sight_mul = 2;
eq(mob_sight(sg_mob), 10, "the advanced dial scales mob sight");
eq(npc_sight({ sight: 6 }), 12, "npc sight scales with the same dial");
SET.ent_sight_mul = 5;
eq(ent_sight_mul(), 3, "the multiplier clamps at 3x");
SET.ent_sight_mul = 1;
eq(mob_sight(sg_mob), 5, "1x restores the base sight");
SET.ent_sight_mul = 1.4;
var adv_src = script_src("ui/ui_modals.js");
ok(adv_src.indexOf("Entity sight radius") >= 0, "the advanced tab has the sight dial");
ok(adv_src.indexOf("ent_sight_mul") >= 0, "the dial writes ent_sight_mul");
ok(adv_src.indexOf('"0.1"') >= 0, "the dial steps in 0.1 increments");
var core_src = script_src("core/core.js");
ok(core_src.indexOf("ent_sight_mul: 1.4") >= 0, "the default lives in the settings defaults");

section("work lunges stay snappy and settle after the kill blow");
var fx_src = script_src("game/fx.js");
ok(fx_src.indexOf("if (ms > 260) ms = 260;") >= 0, "the lunge duration caps at 260 ms");
ok(fx_src.indexOf("reach = 0.42") >= 0, "the lunge reach shrank below half a tile");
ok(fx_src.indexOf("function ent_lunge_cancel") >= 0, "lunges can be cancelled");
ok(fx_src.indexOf("if (LUNGE.anim.get(e)) LUNGE.anim.delete(e);") >= 0, "a real move cancels the stale lunge");
var tw_src = script_src("game/tilework.js");
eq(tw_src.split("ent_lunge_cancel(hero_ent)").length - 1, 2, "the kill blow and the douse both settle the hero");
