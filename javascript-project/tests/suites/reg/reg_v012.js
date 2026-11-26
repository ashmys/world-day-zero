suite("regression", "v0.1.2 fixes");

section("terrain renders without the speck experiment");
var tex_src_012 = script_src("ui/render_tex.js");
ok(tex_src_012.indexOf("TEX_SPECK") < 0 && tex_src_012.indexOf("tex_paint_speck") < 0, "the speck tile painter is gone");
ok(tex_src_012.indexOf("tile_dark_f") < 0, "the tile darkness shade helper is gone");
ok(script_src("ui/render.js").indexOf("TEX_SPECK") < 0, "the chunk bake paints tiles with their own colors");
ok(script_src("ui/render.js").indexOf("tile_dark_col(col);") < 0, "the chunk bake no longer darkens fills");
ok(script_src("ui/render_sec.js").indexOf("function sec_dim_col") >= 0, "sector previews dim with their own helper");
ok(script_src("ui/render_draw.js").indexOf("ren_tile_dot") < 0, "the old random deco dot painter is gone");
ok(SET.tile_dark === undefined, "the tile darkness dial no longer exists in settings");
eq(DATA.tile_idx.C.col, "#4a4438", "cave floors keep their lightened color");
ok(DATA.tile_idx.A.ink == "#e8d9b0", "the cave mouth paints a bright icon");
eq(DATA.tile_icon.Z, "stairdown", "passage down still paints the stair-down icon");

section("entity outlines are white, red or green");
sys_world("reg012-ring-1");
set_stance("beast", "player", -1);
set_stance("town", "player", 1);
eq(stance_ring("beast").col, "#ff5a4a", "a hostile faction outlines red");
eq(stance_ring("wanderer").col, "#e8ecf2", "a neutral faction outlines white");
eq(stance_ring("town").col, "#7fd89a", "a friendly faction outlines green");
ok(stance_ring_ent({ fac: "wanderer", hp: 3, player_aggressor: 1 }).col == "#ff5a4a", "an entity that marked the player outlines red");
ok(stance_ring_ent({ fac: "wanderer", hp: 0, player_aggressor: 1 }).col != "#ff5a4a", "a dead aggressor does not keep the red hunt ring");

section("solid obstacle icons are filled silhouettes");
ok(script_src("../assets/icons/tiles/rock.svg").indexOf('fill="currentColor"') >= 0, "the rock icon is filled");
ok(script_src("../assets/icons/tiles/rock.svg").indexOf('fill="none"') < 0, "the rock icon is not a hollow stroke");
ok(script_src("../assets/icons/tiles/mountain.svg").indexOf('fill="currentColor"') >= 0, "the mountain icon is filled");
ok(script_src("../assets/icons/tiles/mountain.svg").indexOf('fill="none"') < 0, "the mountain icon is not a hollow stroke");
ok(script_src("../assets/icons/tiles/tree.svg").indexOf('fill="currentColor"') >= 0, "the tree icon stays filled");

section("race and origin cards carry icons");
var race_bad_012 = [];
DATA.races.forEach((rc) => {
  if (!rc.icon || ICON_LIST.indexOf(rc.icon) < 0) race_bad_012.push(rc.id);
});
eq(race_bad_012.length, 0, "every race has a real icon");
var org_bad_012 = [];
DATA.origins.forEach((oc) => {
  if (!oc.icon || ICON_LIST.indexOf(oc.icon) < 0) org_bad_012.push(oc.id);
});
eq(org_bad_012.length, 0, "every origin has a real icon");
var cre_src_012 = script_src("ui/ui_create.js");
ok(cre_src_012.indexOf('icon_el(tmp_r.icon || "figure", 22)') >= 0, "race cards render their icon");
ok(cre_src_012.indexOf('icon_el(obj.icon || "comp", 22)') >= 0, "origin cards render their icon");

section("starting skills match the main skills panel icons and grid");
ok(cre_src_012.indexOf('if (sd.kind != "negative") ic = skill_icon(sd.id);') >= 0, "skill rows use the shared skill_icon map");
ok(cre_src_012.indexOf('var grid = elv("div", "treegrid");') >= 0, "skill groups render inside the 3 column treegrid");
var sk_hit_012 = SKILL_ICON[DATA.start_skills[0].id];
ok(!!sk_hit_012 && sk_hit_012[0] == skill_icon(DATA.start_skills[0].id)[0], "the first start skill icon matches the main panel");

section("learn tree and skills sheet categories collapse");
var panels_src_012 = script_src("ui/ui_panels.js");
ok(panels_src_012.indexOf('collapse_box(cat.name, UI.folks_c[ckey] !== false, ckey)') >= 0, "learn tree categories use collapse boxes");
ok(panels_src_012.indexOf('collapse_box("Active skills", UI.folks_c.sk_active !== false, "sk_active")') >= 0, "the active skills group collapses");
ok(panels_src_012.indexOf('collapse_box("Passive skills", UI.folks_c.sk_passive !== false, "sk_passive")') >= 0, "the passive skills group collapses");
sys_world("reg012-collapse-1");
UI.folks_c.tree_warfare = false;
tree_panel(tmp_p_012_probe());
eq(UI.folks_c.tree_warfare, false, "a collapsed tree category stays collapsed until reopened");
UI.folks_c.tree_warfare = true;
tree_panel(tmp_p_012_probe());
eq(UI.folks_c.tree_warfare, true, "an open tree category stays open");

section("the main menu simulates the world behind the title");
ok(script_src("core/core.js").indexOf("menu_sim: true") >= 0, "menu simulation defaults on");
ok(script_src("ui/ui_menu.js").indexOf("function menu_sim_start") >= 0, "the menu sim engine exists");
ok(script_src("ui/ui_menu.js").indexOf("function menu_sim_tick") >= 0, "the menu sim ticks like turns");
ok(script_src("ui/ui_menu.js").indexOf("menu_sim_populate(MENU_SIM.ox, MENU_SIM.oy);") >= 0, "the sim spawns a cast of entities");
ok(script_src("ui/ui.js").indexOf('if (typeof menu_sim_stop == "function") menu_sim_stop();') >= 0, "entering the game stops the menu sim");
ok(script_src("ui/ui_menu.js").indexOf("1000") >= 0, "the sim runs one turn per second");
ok(css_src("index.html").indexOf("ui/ui_menu.js") >= 0, "the browser manifest loads the menu module");
ok(script_list().indexOf("ui/ui_menu.js") >= 0, "the test manifest loads the menu module");
ok(script_src("ui/ui_menu.js").indexOf(DISCORD_URL) >= 0, "the discord invite ships in the menu module");
ok(ICON_LIST.indexOf("discord") >= 0, "the discord icon exists in the icon list");
ok(css_src("css/main.css").indexOf(".discordbtn") >= 0, "the discord button has styles");
ok(VERSION_NOTE.indexOf("minor bumps") >= 0, "the version note documents the minor bump policy");

section("creation flow uses the whole screen and unboxed nav");
var ui_css_012 = css_src("css/ui.css");
ok(ui_css_012.indexOf("height: 100dvh;") >= 0, "the creation screens stretch to the full viewport");
ok(ui_css_012.indexOf(".create2 .crenav {") >= 0 && ui_css_012.indexOf("background: transparent;") >= 0, "the nav row stays unboxed");
ok(script_src("ui/ui_create.js").indexOf("pick_mode(md, first_card);") >= 0, "the mode picker preselects a journey card");
ok(script_src("ui/ui_create.js").indexOf("set_sel(sel);") >= 0, "the character chooser restores its selection without navigating");

section("the ui style overhaul squares everything and accents corners");
var main_css_012 = css_src("css/main.css");
ok(main_css_012.indexOf("border-radius: 0 !important;") >= 0, "every surface squares its corners");
ok(main_css_012.indexOf("--acc: #3f6fb5;") >= 0, "the default accent is dark blue");
ok(main_css_012.indexOf(".li::before") >= 0, "panels get corner accents");
ok(main_css_012.indexOf("color-mix(in srgb, var(--acc) 16%, transparent)") >= 0, "primary buttons tint with the accent while the border carries it");

function tmp_p_012_probe() {
  return { appendChild: function () {} };
}
