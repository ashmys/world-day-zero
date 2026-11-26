suite("regression", "v0.1.3 fixes");

section("the version bumped to 0.1.3");
eq(GAME_VERSION, "0.1.3", "the game version reports 0.1.3");
ok(VERSION_NOTE.indexOf("minor bumps") >= 0, "the version note documents the minor bump policy");

section("the main menu stacks its buttons vertically with no tagline");
var menu_src_013 = script_src("ui/ui_menu.js");
ok(menu_src_013.indexOf('elv("div", "sub"') < 0, "the menu module renders no description line");
ok(menu_src_013.indexOf("Open-world turn-based roguelike") < 0, "the old tagline is gone from the menu");
ok(menu_src_013.indexOf('elv("div", "saveinfo"') >= 0, "the save status line stays under the title");
ok(menu_src_013.indexOf('elv("div", "stack")') >= 0, "the menu buttons still render in one stack");

function menu_css_rule(css_src_full, rule_head) {
  var at = css_src_full.indexOf(rule_head);
  if (at < 0) return "";
  return css_src_full.slice(at, css_src_full.indexOf("}", at));
}

var main_css_013 = css_src("css/main.css");
var stack_rule_013 = menu_css_rule(main_css_013, ".menu .stack {");
ok(stack_rule_013.indexOf("flex-flow: column nowrap;") >= 0, "the menu stack flows as a vertical column");
ok(stack_rule_013.indexOf("width: min(340px, 84vw);") >= 0, "the menu stack keeps a fixed column width");
ok(main_css_013.indexOf(".menu .sub") < 0, "the tagline styles are gone from the stylesheet");
var ui_css_013 = css_src("css/ui.css");
ok(ui_css_013.indexOf(".menu .sub") < 0, "the tagline styles are gone from the responsive sheet");
var lstack_rule_013 = menu_css_rule(ui_css_013, ".menu .stack {");
ok(lstack_rule_013.indexOf("flex-direction: column;") >= 0, "the landscape menu stack stays vertical");
ok(lstack_rule_013.indexOf("width: min(300px, 84vw);") >= 0, "the landscape menu stack narrows to fit short screens");

section("tiles paint their full colors again");
var tex_src_013 = script_src("ui/render_tex.js");
ok(tex_src_013.indexOf("TEX_SPECK") < 0, "the speck whitelist is gone from the texture module");
ok(tex_src_013.indexOf("tex_paint_speck") < 0, "the speck painter is gone from the texture module");
ok(tex_src_013.indexOf("tex_speckle(c2, px, py, ts, tex_shade(base, 1.16), 2, 750, 0.07)") >= 0, "grass keeps its own faint texture speckles");
ok(script_src("ui/render.js").indexOf("TEX_SPECK") < 0 && script_src("ui/render.js").indexOf("cave_mouth_base_col(cx * CS + lx, cy * CS + ly)") >= 0, "the chunk bake fills tile colors and keeps the cave mouth base");
ok(script_src("ui/ui_menu.js").indexOf("tex_paint_speck") < 0, "the menu sim paints plain tile colors");
ok(script_src("ui/ui_menu.js").indexOf("c2.fillStyle = tile_ent.col;") >= 0, "the menu sim fills its backdrop tiles directly");

section("suite housekeeping follows the changelog policy");
ok(script_list().indexOf("ui/ui_menu.js") >= 0, "the test manifest still loads the menu module");
ok(script_src("ui/ui_menu.js").indexOf(DISCORD_URL) >= 0, "the discord invite still ships in the menu module");
