var st_hero = hero();
var GARBAGE_149 = 173;
var st_tx0 = Math.floor(REN.cam.x - REN.vw / (2 * REN.zoom)) - 2;
var st_ty0 = Math.floor(REN.cam.y - REN.vh / (2 * REN.zoom)) - 2;
var st_tw = Math.ceil(REN.cam.x + REN.vw / (2 * REN.zoom)) + 2 - st_tx0 + 1;
var st_th = Math.ceil(REN.cam.y + REN.vh / (2 * REN.zoom)) + 2 - st_ty0 + 1;
var stride_lit = 0;
var sheared_lit = 0;
var stale_149 = 0;
var fx_src_149 = script_src("game/fx.js");
var tw_src_149 = script_src("game/tilework.js");
var saved_zoom_149 = REN.zoom;
var saved_vw_149 = REN.vw;
var saved_vh_149 = REN.vh;
var dial_149 = Math.min(72, Math.max(8, Math.round(+SET.view_rad || 36)));
var ren_src_149 = script_src("ui/render.js");
var view_src_149 = script_src("game/world_view.js");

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

suite("regression", "v1.49.0 fixes");
section("light scratch keeps tile rows aligned when the cap outgrew the window");
sys_world("reg149-stride-1");
go_wild();
STATE.time.clock = 0;
st_hero = hero();
st_hero.torch_on = 1;
fov();
fog_touch();
light_grid_reset();
REN.light_ctx = fake_light_ctx();
REN.vw = 640;
REN.vh = 400;
REN.zoom = 26;
REN.cam = { x: st_hero.pos.x + 0.5, y: st_hero.pos.y + 0.5 };
st_tx0 = Math.floor(REN.cam.x - REN.vw / (2 * REN.zoom)) - 2;
st_ty0 = Math.floor(REN.cam.y - REN.vh / (2 * REN.zoom)) - 2;
st_tw = Math.ceil(REN.cam.x + REN.vw / (2 * REN.zoom)) + 2 - st_tx0 + 1;
st_th = Math.ceil(REN.cam.y + REN.vh / (2 * REN.zoom)) + 2 - st_ty0 + 1;
REN.light_scr = {};
REN.light_sctx = { putImageData: function () {} };
REN.light_img = fake_light_image(72, 56);
REN.light_warm_img = fake_light_image(72, 56);
REN.light_rift_img = fake_light_image(72, 56);
for (var gi149 = 3; gi149 < REN.light_img.data.length; gi149 += 4) REN.light_img.data[gi149] = GARBAGE_149;
REN.light_cap_w = 72;
REN.light_cap_h = 56;
REN.draw_light(night_dark(), 5000);
for (var li149 = 0; li149 < LIGHT_N; li149++) {
  var lx149 = LIGHT_IX[li149];
  if (lx149 < st_tx0 || lx149 > st_tx0 + st_tw - 1) continue;
  var ly149 = LIGHT_IY[li149];
  if (ly149 < st_ty0 || ly149 > st_ty0 + st_th - 1) continue;
  if (LIGHT_LV[li149] <= 0.2) continue;
  var real_pix = (ly149 - st_ty0) * REN.light_cap_w + (lx149 - st_tx0);
  if (REN.light_img.data[real_pix * 4 + 3] > 0) stride_lit++;
  if (ly149 - st_ty0 >= 2) {
    var old_pix = (ly149 - st_ty0) * st_tw + (lx149 - st_tx0);
    if (old_pix != real_pix && REN.light_img.data[old_pix * 4 + 3] > 0 && LIGHT_LV[li149] > 0.5) sheared_lit++;
  }
}
ok(stride_lit > 20, "lit tiles land on the real ImageData stride (" + stride_lit + " sampled)");
eq(sheared_lit, 0, "no lit tile value survives at the old stride-tw offset");
for (var si149 = 3; si149 < REN.light_cap_w * st_th * 4; si149 += 4) {
  if (REN.light_img.data[si149] == GARBAGE_149) stale_149++;
}
eq(stale_149, 0, "the whole blitted window across the cap width is cleared first");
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
section("work swings keep the hero on their own tile");
ok(fx_src_149.indexOf("var rr = 0.42;") >= 0, "the default lunge reach stays under half a tile");
ok(fx_src_149.indexOf("if (reach != null) rr = reach;") >= 0, "lunges take an optional reach");
ok(fx_src_149.indexOf("var reach = rec.reach;") >= 0, "the swing offset reads the stored reach");
ok(tw_src_149.indexOf("ent_lunge_start(hero_ent, hero_ent.pos.x, hero_ent.pos.y, wx, wy, swing_ms + 80, 0.1)") >= 0, "work swings nudge a tenth of a tile instead of half");
section("view range is fixed and dial-driven");
REN.zoom = 10;
REN.vw = 800;
REN.vh = 600;
eq(view_range(), dial_149, "zoomed out to 10 px tiles the reveal radius stays at the dial");
REN.zoom = 3;
REN.vw = 1200;
REN.vh = 900;
eq(view_range(), dial_149, "extreme zoom out no longer grows the radius");
REN.zoom = 26;
REN.vw = 640;
REN.vh = 400;
eq(view_range(), dial_149, "normal zoom keeps the same fixed radius");
REN.zoom = 0;
eq(view_range(), dial_149, "without a live zoom the dial rules alone");
REN.zoom = saved_zoom_149;
REN.vw = saved_vw_149;
REN.vh = saved_vh_149;
ok(ren_src_149.indexOf("vr_now != REN.last_vr") >= 0, "a radius change re-runs fov in the draw loop");
ok(ren_src_149.indexOf("REN.last_vr = vr_now;") >= 0, "the draw loop caches the radius it fogged for");
ok(view_src_149.indexOf("vp_r") < 0, "no zoom-driven viewport radius growth remains in view_range");
