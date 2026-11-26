suite("regression", "v0.1.1 fixes");

section("respawn restores the surface without stale cave canvases");
sys_world("reg011-unpack-1");
var saved_tile_cv = REN.tile_cv;
var saved_bake_queue = REN.bake_queue;
var saved_dirty = REN.tiles_dirty;
var saved_comp_reset = sec_comp_reset;
var dirty_calls = 0;
var reset_calls = 0;
REN.tiles_dirty = function (arg) {
  if (arg == null) dirty_calls++;
};
sec_comp_reset = function () {
  reset_calls++;
};
unpack_world({ pois: [], towns: [], chunks: [], mobs: [], ground: [], npcs: [], z: 0 });
ok(dirty_calls >= 1, "unpack_world clears the baked chunk canvas cache");
ok(reset_calls >= 1, "unpack_world resets the sector composite");
REN.tiles_dirty = saved_dirty;
sec_comp_reset = saved_comp_reset;
REN.tile_cv = saved_tile_cv;
REN.bake_queue = saved_bake_queue;

section("classes grant exactly one active skill and a named passive");
sys_world("reg011-kit-1");
var hero_classes = POOLS.classes.filter((cc) => cc.hero != 0);
var kit_bad = [];
hero_classes.forEach((cc) => {
  if ((cc.skills || []).length != 1) kit_bad.push(cc.id);
  if (!cc.passive) kit_bad.push(cc.id + ":passive");
});
eq(kit_bad.length, 0, "every hero class carries exactly 1 active skill + 1 passive");
var sword_c = POOLS.classes.find((cc) => cc.id == "sword");
eq(sword_c.skills[0].id, "strike", "Blade Adept keeps Power Strike as its active skill");

section("gender naming replaces sex and male sits on the left");
var cre_src = script_src("ui/ui_create.js");
ok(cre_src.indexOf('"sh", "Gender"') >= 0, "the identity step labels the field Gender");
ok(cre_src.indexOf('"sh", "Sex"') < 0, "no Sex heading remains in the creator");
ok(cre_src.indexOf('["male", "female"]') >= 0, "the Gender option order starts with Male");
ok(cre_src.indexOf('"Gender: " + sex_label(CRE.sex)') >= 0, "the review line reads Gender");

section("steps bar sits under the title and stays flat");
ok(cre_src.indexOf('h1.innerHTML = "CREATE <span>YOUR CHARACTER</span>";') < cre_src.indexOf("var steps_bar = elv"), "the title renders before the step bar");
ok(cre_src.indexOf("chip.onclick = () => {") >= 0, "step chips are clickable");
ok(cre_src.indexOf("CRE.max_step") >= 0, "forward jumps are gated by the furthest visited step");

section("cave tiles stop reading as black rectangles");
ok(DATA.tile_idx.A.col != "#151317", "the cave entrance keeps a visible base color");
var cave_floor_lum = parseInt(DATA.tile_idx.C.col.slice(1, 3), 16);
ok(cave_floor_lum >= 0x40, "cave floor stays readable instead of pitch black");
eq(DATA.tile_icon.Z, "stairdown", "passage down paints the stair-down icon");

section("region labels pin to the region seed");
var sec_src_011 = script_src("ui/render_sec.js");
ok(sec_src_011.indexOf("acc.x / acc.n") < 0, "labels no longer average explored chunks");
ok(sec_src_011.indexOf("var lx = sd.x,\n        ly = sd.y;") >= 0, "labels draw at the region seed point");

section("skills sheet trims the utility rows and gold gains a drop button");
var panels_src_011 = script_src("ui/ui_panels.js");
ok(panels_src_011.indexOf("var BASIC_ACT_SKIP = { Use: 1, Pickup: 1, Throw: 1, Talk: 1 };") >= 0, "Use, Pickup, Throw and Talk are skipped in the basic actions list");
var inv_src_011 = script_src("ui/ui_inv.js");
ok(inv_src_011.indexOf("drop_gold_menu();") >= 0, "the gold row wires the drop menu");
ok(inv_src_011.indexOf('qa_btn("Drop", () => {\n      stop_walk();\n      drop_gold_menu();\n    }),') >= 0, "the gold row keeps an inline Drop quick action");

section("the character chooser selects cards and waits for Next");
ok(cre_src.indexOf('if (sel != "new" && !tpls.some((row) => row.id == sel))') >= 0, "the character chooser falls back sanely when templates vanish");
ok(cre_src.indexOf('new_card.onclick = () => set_sel("new");') >= 0, "the New character card only selects");
ok(cre_src.indexOf('"Begin: New character"') >= 0, "the Begin button defaults to the new character path");
ok(cre_src.indexOf("if (sel_tpl) template_begin(mode, sel_tpl);\n    else create_screen(mode);") >= 0, "Next carries the begin action for both paths");
ok(cre_src.indexOf('"Edit in creator"') >= 0, "the edit affordance stays reachable");

section("entering the game recenters the camera on the hero");
var ui_src_011 = script_src("ui/ui.js");
ok(ui_src_011.indexOf("if (typeof REN.recenter == \"function\") REN.recenter();") >= 0, "UI.enter forces a recenter");

section("icon arrival re-bakes the world canvases");
var glyph_src_011 = script_src("data/data_glyph.js");
ok(glyph_src_011.indexOf("bake_stale()") >= 0, "completed art invalidates the baked chunk canvases");
ok(glyph_src_011.indexOf("REN.tiles_dirty(null);") >= 0, "the invalidation clears the tile canvas cache");
