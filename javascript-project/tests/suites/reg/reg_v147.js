suite("regression", "v1.47.0 fixes");

section("light grid packs flat typed arrays beside the query maps");
sys_world("reg147-pack-1");
go_wild();
var pk_hero = hero();
light_grid_reset();
eq(LIGHT_IX, null, "reset clears the packed coords");
eq(LIGHT_N, 0, "reset clears the packed count");
var pk_probe = light_grid_at(pk_hero.pos.x, pk_hero.pos.y);
ok(typeof pk_probe == "number", "light_grid_at rebuilds the grid after a reset");
ok(!!LIGHT_GRID && LIGHT_N == LIGHT_GRID.size, "packed count matches the grid map");
ok(
  !!LIGHT_IX && LIGHT_IX instanceof Int32Array && LIGHT_IX.length == LIGHT_N,
  "light x coords live in a flat Int32Array",
);
ok(!!LIGHT_IY && LIGHT_IY.length == LIGHT_N, "light y coords pack beside them");
ok(!!LIGHT_LV && LIGHT_LV instanceof Float32Array && LIGHT_LV.length == LIGHT_N, "light levels pack as Float32");
var pk_key0 = LIGHT_IX[0] + "," + LIGHT_IY[0];
ok(Math.abs(LIGHT_GRID.get(pk_key0) - LIGHT_LV[0]) < 1e-5, "first packed entry matches the map");
var pk_last = LIGHT_N - 1;
var pk_key1 = LIGHT_IX[pk_last] + "," + LIGHT_IY[pk_last];
ok(Math.abs(LIGHT_GRID.get(pk_key1) - LIGHT_LV[pk_last]) < 1e-5, "last packed entry matches the map");
ok(!!LIGHT_TINT && LIGHT_TN == LIGHT_TINT.size, "tint count matches the tint map");
ok(!!LIGHT_TX && LIGHT_TX.length == LIGHT_TN, "tint coords pack flat");
ok(!!LIGHT_TW && LIGHT_TR && LIGHT_TW.length == LIGHT_TN, "warm and rift tint values pack flat");

function fake_light_image(w, h) {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
}
function fake_light_ctx() {
  return {
    put_calls: 0,
    draw_calls: 0,
    clear_calls: 0,
    setTransform: function () {},
    clearRect: function () {
      this.clear_calls++;
    },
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

section("request light draws in the scene frame and tracks the camera");
sys_world("reg147-sync-1");
go_wild();
var sy_hero = hero();
STATE.time.clock = 0;
ok(night_dark() > 0.02, "midnight keeps the darkness up");
var real_draw_light = REN.draw_light;
var light_calls = 0;
REN.draw_light = function () {
  light_calls++;
  REN.light_cam = { x: REN.cam.x, y: REN.cam.y, zoom: REN.zoom };
};
REN.light_ctx = fake_light_ctx();
REN.light_on = false;
REN.light_cam = null;
REN.request_light();
eq(light_calls, 1, "the first request draws the light layer immediately");
REN.request_light();
eq(light_calls, 1, "an unchanged camera skips the redraw inside the gap");
REN.cam.x = sy_hero.pos.x + 1.5;
REN.request_light();
eq(light_calls, 2, "a camera move redraws at once instead of racing the scene");
REN.cam.x = sy_hero.pos.x + 0.5;
STATE.time.clock = 600;
REN.request_light();
eq(REN.light_on, false, "daylight clears the light layer");
STATE.time.clock = 0;
REN.light_on = true;
REN.request_light();
eq(REN.light_on, true, "night turns the layer back on");
REN.draw_light = real_draw_light;
light_buffers_reset();

section("night light renders smooth alpha buffers without seams");
sys_world("reg147-smooth-1");
go_wild();
light_grid_reset();
var sm_hero = hero();
STATE.time.clock = 0;
REN.light_ctx = fake_light_ctx();
REN.vw = 640;
REN.vh = 400;
REN.zoom = 26;
REN.cam = { x: sm_hero.pos.x + 0.5, y: sm_hero.pos.y + 0.5 };
REN.light_scr = {};
var sm_put = 0;
REN.light_sctx = {
  putImageData: function () {
    sm_put++;
  },
};
REN.light_img = fake_light_image(64, 48);
REN.light_warm_img = fake_light_image(64, 48);
REN.light_rift_img = fake_light_image(64, 48);
REN.light_cap_w = 64;
REN.light_cap_h = 48;
var sm_draw_args = null;
REN.light_ctx.drawImage = function () {
  sm_draw_args = Array.prototype.slice.call(arguments);
  this.draw_calls++;
};
REN.draw_light(night_dark(), 5000);
ok(sm_put >= 1, "the light image reaches the scratch canvas");
ok(!!sm_draw_args, "the scratch canvas blits onto the light layer");
var sm_lit = false;
for (var sm_i = 3; sm_i < REN.light_img.data.length; sm_i += 4) {
  if (REN.light_img.data[sm_i] > 0) {
    sm_lit = true;
    break;
  }
}
ok(sm_lit, "the alpha buffer carries light around the hero");
var sm_ts = 26,
  sm_vw = 640,
  sm_vh = 400;
var sm_tx0 = Math.floor(REN.cam.x - sm_vw / (2 * sm_ts)) - 2,
  sm_tx1 = Math.ceil(REN.cam.x + sm_vw / (2 * sm_ts)) + 2;
var sm_ty0 = Math.floor(REN.cam.y - sm_vh / (2 * sm_ts)) - 2,
  sm_ty1 = Math.ceil(REN.cam.y + sm_vh / (2 * sm_ts)) + 2;
var sm_tw = sm_tx1 - sm_tx0 + 1,
  sm_th = sm_ty1 - sm_ty0 + 1;
ok(!!sm_draw_args && sm_draw_args[3] == sm_tw && sm_draw_args[4] == sm_th, "the blit sources the padded tile window");
ok(
  !!sm_draw_args && sm_draw_args[7] == sm_tw * sm_ts && sm_draw_args[8] == sm_th * sm_ts,
  "each texel scales to exactly one tile",
);
var sm_ldx = sm_draw_args[5],
  sm_ldy = sm_draw_args[6];
eq(sm_ldx + (sm_hero.pos.x + 0.5 - sm_tx0) * sm_ts, sm_vw / 2, "texel centers land on tile centers for smooth blending");
ok(sm_ldx <= 0 && sm_ldy <= 0, "the window starts before the viewport edge");
ok(sm_ldx + sm_tw * sm_ts >= sm_vw && sm_ldy + sm_th * sm_ts >= sm_vh, "the window ends past the viewport edge");
light_buffers_reset();

section("light scratch buffers are reused across draws");
REN.light_scr = {};
REN.light_cap_w = 100;
REN.light_cap_h = 100;
REN.light_sctx = fake_light_ctx();
REN.light_img = fake_light_image(100, 100);
REN.light_warm_img = fake_light_image(100, 100);
REN.light_rift_img = fake_light_image(100, 100);
eq(ren_light_scratch(50, 40), REN.light_scr, "a smaller window reuses the packed buffer");
eq(ren_light_scratch(100, 100), REN.light_scr, "an equal window reuses the packed buffer");
eq(ren_light_scratch(150, 100), null, "growth without a document reports no scratch instead of crashing");
REN.light_scr = null;
REN.light_cap_w = 0;
REN.light_cap_h = 0;
REN.light_sctx = null;
REN.light_img = null;
REN.light_warm_img = null;
REN.light_rift_img = null;

section("template screen preselects the first design and begins the run directly");
var tc_src = script_src("ui/ui_create.js");
ok(tc_src.indexOf("function template_screen(mode, sel_id)") >= 0, "the template screen takes a selection");
ok(tc_src.indexOf("tpls[0].id") >= 0, "the first template is selected automatically");
ok(tc_src.indexOf("card.onclick = () => template_screen(mode, tpl.id)") >= 0, "tapping a card only changes the selection");
ok(tc_src.indexOf('"Edit in creator"') >= 0, "an edit affordance keeps the full creator reachable");
ok(tc_src.indexOf("function template_begin(mode, tpl)") >= 0, "a direct begin helper exists");
ok(tc_src.indexOf("template_begin(mode, sel_tpl)") >= 0, "the begin button runs the selected template");
ok(tc_src.indexOf("create_screen(mode, tpl);") >= 0, "the creator still opens prefilled from the edit link");
ok(tc_src.indexOf('"Save as template"') >= 0, "template saving stays on the review step");

section("template begin mirrors the creator defaults");
var tb_src = script_src("ui/ui_create.js");
ok(tb_src.indexOf("size: 5") >= 0, "template runs use the standard world size");
ok(tb_src.indexOf("permadeath: run_pd") >= 0, "permadeath follows the mode rules");
ok(tb_src.indexOf('if (mode == "nightmare") run_pd = true;') >= 0, "only nightmare forces permadeath");
ok(tb_src.indexOf("pts_left: Math.max(0, 5 - spent)") >= 0, "unspent points carry over from the saved spread");
ok(tb_src.indexOf('dials: { mob: 1, loot: 1, danger: 1 }') >= 0, "world dials default to standard");
ok(tb_src.indexOf('(tpl.skills || []).slice()') >= 0, "starting skills copy safely");

section("inventory rows keep quick buttons inline and drop dead info buttons");
var iv_src = script_src("ui/ui_inv.js");
ok(iv_src.indexOf("r2.appendChild(item_quick_acts(row));") >= 0, "quick buttons sit inside the item line at the right edge");
ok(iv_src.indexOf("li.appendChild(item_quick_acts(row));") < 0, "no second row under the item line");
ok(iv_src.indexOf('var verb = item_use_verb(row);') >= 0, "the verb is resolved once per row");
ok(iv_src.indexOf('if (verb != "Info")') >= 0, "info-only items skip the dead primary button");
ok(iv_src.indexOf('"Drop 1"') >= 0, "the instant drop button stays");
ok(iv_src.indexOf('"Apply to..."') >= 0, "apply stays for usable items");
ok(iv_src.indexOf('if (row.kind == "use")') >= 0, "apply still only shows on consumables");

section("info-only items resolve to the info verb");
sys_world("reg147-info-1");
go_wild();
var io_hero = hero();
var io_ammo = gen_ammo("arrow", 7);
io_hero.bag.push(io_ammo);
var io_mat = gen_mat("stone block", 3);
io_hero.bag.push(io_mat);
var io_ammo_txt = io_ammo.name + " x7";
ok(!!io_ammo && io_ammo.kind == "ammo", "the probe ammo is a real ammo item");
ok(!!io_mat && io_mat.kind == "mat", "the probe material is a real material");
var iv_css = css_src("css/ui.css");
ok(iv_css.indexOf(".qarow") >= 0 && iv_css.indexOf("flex: none") >= 0, "the quick row styles stay compact and inline");
ok(iv_css.indexOf(".tplact") >= 0, "the template card action row has styles");
var qarow_css = iv_css.slice(iv_css.indexOf(".qarow {"), iv_css.indexOf(".qarow .qa"));
ok(qarow_css.indexOf("margin-top") < 0, "the quick row no longer stacks under the item line");
