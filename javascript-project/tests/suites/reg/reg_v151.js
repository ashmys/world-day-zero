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

suite("regression", "v1.51.0 fixes");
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
