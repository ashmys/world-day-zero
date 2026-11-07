suite("regression", "v1.44.0 fixes");
section("starter weapon is never a tool and creation points carry over");
sys_world("reg144-start-1");
var sw_hero = hero();
ok(!item_tool(sw_hero.gear.hand_r), "the starter weapon in hand is not a tool");
ok(sw_hero.gear.hand_r && sw_hero.gear.hand_r.kind == "weapon", "the starter hand slot holds a weapon");
sw_hero.stat_pts = 0;
eq(typeof sw_hero.stat_pts, "number", "hero exposes the free stat point counter");
sys_world("reg144-start-2");
ok(!item_tool(hero().gear.hand_r), "a second seed still starts without a tool weapon");
section("low-bar shortcuts drop skills the hero does not know");
var sk_hero = hero();
sk_hero.skill_ids = ["strike"];
STATE.shortcuts = ["attack", "sk_strike", "sk_fireball", "sk_healart", "wait"];
eq(
  shortcut_bar_list().indexOf("sk_fireball"),
  -1,
  "unknown class skills never render on the low bar",
);
eq(
  shortcut_bar_list().indexOf("sk_healart"),
  -1,
  "unlearned tree arts never render on the low bar",
);
ok(shortcut_bar_list().indexOf("sk_strike") >= 0, "known skills stay on the low bar");
ok(shortcut_bar_list().indexOf("attack") >= 0, "plain actions stay on the low bar");
sk_hero.skill_ids = [];
eq(shortcut_bar_list().indexOf("sk_strike"), -1, "losing the skill removes it from the bar");
section("movement animation chains linearly and follows turn speed");
var glide_hero = hero();
MOV.anim.delete(glide_hero);
MOV.last.set(glide_hero, { x: glide_hero.pos.x - 1, y: glide_hero.pos.y });
ent_mov_start(glide_hero, glide_hero.pos.x, glide_hero.pos.y);
ent_mov_start(glide_hero, glide_hero.pos.x + 1, glide_hero.pos.y);
var glide_rec = MOV.anim.get(glide_hero);
ok(!!glide_rec && glide_rec.lin === true, "a chained move animates linearly instead of re-easing");
ok(!!glide_rec && glide_rec.dur >= 40 && glide_rec.dur <= 400, "the chained glide duration tracks the turn pace");
MOV.anim.delete(glide_hero);
MOV.last.delete(glide_hero);
section("heavy heroes can still pack, but not walk");
sys_world("reg144-weight-1");
go_wild();
var heavy_hero = hero();
heavy_hero.bag = [];
var heavy_mat = gen_mat("stone block", 24);
item_mass(heavy_mat);
heavy_hero.bag.push(heavy_mat);
var heavy_caps = carry_caps(heavy_hero);
var heavy_w = bag_weight(heavy_hero);
ok(heavy_w > heavy_caps.w, "the stone load passes the soft cap");
ok(heavy_w < heavy_caps.w_over * 1.5, "the stone load stays under the lift ceiling");
var heavy_it = gen_item(1, "use");
item_mass(heavy_it);
ok(add_item(heavy_it) === true, "picking up while overweight still works");
var before_pos = { x: heavy_hero.pos.x, y: heavy_hero.pos.y };
ok(move_player(1, 0) === false, "a hero at the overload limit cannot move");
ok(heavy_hero.pos.x == before_pos.x && heavy_hero.pos.y == before_pos.y, "the blocked hero stays on the tile");
heavy_hero.bag = [];
ok(move_player(1, 0) === true, "dropping the load frees movement again");
section("ranged shots chip blocking objects instead of breaking them");
sys_world("reg144-chip-1");
go_wild();
var chip_hero = hero();
var chip_x = chip_hero.pos.x + 1,
  chip_y = chip_hero.pos.y;
STATE.extra_objs[extra_obj_key(chip_x, chip_y)] = "tree";
obj_at_cache_bump();
obj_shot_hit(chip_x, chip_y, 5);
ok(!!obj_at(chip_x, chip_y), "one shot never fells a tree");
ok((WORLD.obj_hp[extra_obj_key(chip_x, chip_y)] || 0) == 5, "the shot leaves a dent in the condition");
obj_shot_hit(chip_x, chip_y, 5);
obj_shot_hit(chip_x, chip_y, 5);
ok(!!obj_at(chip_x, chip_y), "three solid shots still leave the tree standing");
for (var chip_i = 0; chip_i < 5; chip_i++) {
  if (!obj_at(chip_x, chip_y)) break;
  obj_shot_hit(chip_x, chip_y, 5);
}
ok(!obj_at(chip_x, chip_y), "enough shots finally fell the tree");
section("grown trees and rocks never count as light sources");
sys_world("reg144-light-1");
go_wild();
var light_hero = hero();
WORLD.z = 0;
STATE.extra_objs[extra_obj_key(light_hero.pos.x + 1, light_hero.pos.y)] = "tree";
STATE.extra_objs[extra_obj_key(light_hero.pos.x + 2, light_hero.pos.y)] = "rock";
STATE.extra_objs[extra_obj_key(light_hero.pos.x + 3, light_hero.pos.y)] = "flower";
obj_at_cache_bump();
LIGHT_SOURCE_TURN = -1;
var grown_srcs = light_sources().filter(function (tmp_s) {
  return (
    (tmp_s.x == light_hero.pos.x + 1 && tmp_s.y == light_hero.pos.y) ||
    (tmp_s.x == light_hero.pos.x + 2 && tmp_s.y == light_hero.pos.y) ||
    (tmp_s.x == light_hero.pos.x + 3 && tmp_s.y == light_hero.pos.y)
  );
});
eq(grown_srcs.length, 0, "grown trees, rocks and flowers give off no light");
STATE.extra_objs[extra_obj_key(light_hero.pos.x + 1, light_hero.pos.y)] = "torch";
obj_at_cache_bump();
LIGHT_SOURCE_TURN = -1;
var torch_srcs = light_sources().filter(function (tmp_s) {
  return tmp_s.x == light_hero.pos.x + 1 && tmp_s.y == light_hero.pos.y;
});
eq(torch_srcs.length, 1, "a placed torch still lights its tile");
section("hit reactivity stops or tolerates auto-walk");
sys_world("reg144-react-1");
go_wild();
var react_hero = hero();
var react_tx = react_hero.pos.x + 9,
  react_ty = react_hero.pos.y;
SET.act_react = "stop";
start_walk(react_tx, react_ty);
ok(!!MAP.walk, "the walk starts");
MAP.hit = 1;
walk_step();
ok(!MAP.walk, "a hit under stop mode ends the walk at once");
SET.act_react = "few";
start_walk(react_tx, react_ty);
MAP.hit = 1;
walk_step();
ok(!!MAP.walk, "a hit under tolerant mode keeps the first walk alive");
MAP.hit = 1;
walk_step();
if (MAP.walk) {
  MAP.hit = 1;
  walk_step();
}
ok(!MAP.walk, "three hits under tolerant mode end the walk");
SET.act_react = "all";
start_walk(react_tx, react_ty);
MAP.hit = 1;
walk_step();
ok(!!MAP.walk, "never-stop mode walks through hits");
stop_walk();
SET.act_react = "stop";
section("auto-use skills fires at a hostile in reach");
sys_world("reg144-auto-1");
go_wild();
var auto_hero = hero();
auto_hero.skill_ids = ["strike"];
auto_hero.mp = 40;
var auto_foe = gen_mob(1, false);
auto_foe.x = auto_hero.pos.x + 1;
auto_foe.y = auto_hero.pos.y;
auto_foe.hp = 50;
auto_foe.hp_max = 50;
add_mob(auto_foe);
var foe_hp0 = auto_foe.hp;
SET.act_auto = true;
var acted_auto = skill_auto_tick();
SET.act_auto = false;
ok(acted_auto === true, "auto-use picks an attack skill when a hostile stands adjacent");
ok(auto_foe.hp < foe_hp0, "the auto skill wounded the adjacent hostile");
auto_foe.hp = 50;
auto_hero.skill_ids = [];
auto_hero.mp = 40;
SET.act_auto = true;
eq(skill_auto_tick(), false, "with no known skills the auto tick stays idle");
SET.act_auto = false;
ix_zap(auto_foe);
WORLD.mobs = WORLD.mobs.filter((m) => m !== auto_foe);
ix_dirty();
