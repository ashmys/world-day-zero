suite("regression", "v1.43.0 fixes");
section("counter-attack spends the next turn");
sys_world("reg143-counter-1");
go_wild();
var cnt_hero = hero();
var cnt_mob = gen_mob(1, false);
cnt_mob.x = cnt_hero.pos.x + 1;
cnt_mob.y = cnt_hero.pos.y;
cnt_mob.hp = 50;
cnt_mob.hp_max = 50;
add_mob(cnt_mob);
SET.act_counter = true;
SET.act_beast = "shoo";
STATE.counter_debt = 0;
var cnt_hp0 = cnt_mob.hp;
var cnt_turn0 = STATE.turn;
hero_counter(cnt_mob);
ok(cnt_mob.hp < cnt_hp0, "the counter lands on the attacker");
eq(STATE.counter_debt, 1, "the counter sets a one-turn debt");
SET.act_counter = false;
var waits_before = LOG.lines.filter(function (tmp_l) {
  return tmp_l.m.indexOf("Player waits") >= 0;
}).length;
player_act("wait");
eq(STATE.counter_debt, 0, "the next player action clears the debt");
eq(STATE.turn, cnt_turn0 + 1, "the recovery consumed exactly one turn");
var waits_after = LOG.lines.filter(function (tmp_l) {
  return tmp_l.m.indexOf("Player waits") >= 0;
}).length;
eq(waits_after, waits_before, "the buffered action itself did not run");
player_act("wait");
eq(STATE.turn, cnt_turn0 + 2, "with the debt cleared the action runs normally again");
ok(
  LOG.lines.some(function (tmp_l) {
    return tmp_l.m.indexOf("recovering from the counterattack") >= 0;
  }),
  "the recovery turn tells the player what happened",
);
section("one search debt default survives migration");
var mig_st = {};
state_migrate(mig_st);
eq(mig_st.counter_debt, 0, "state_migrate gives old saves a zero counter debt");
section("clicking a beast defaults to hunt");
sys_world("reg143-hunt-1");
go_wild();
var hunt_hero = hero();
SET.act_counter = false;
stop_walk();
var prey = gen_mob(1, false);
prey.fac = "beast";
prey.prey = 1;
prey.calm = 0;
prey.hp = 24;
prey.hp_max = 24;
prey.x = hunt_hero.pos.x + 1;
prey.y = hunt_hero.pos.y;
add_mob(prey);
var prey_hp0 = prey.hp;
hunt_step(prey.id);
ok(prey.hp < prey_hp0, "hunt_step swings at the adjacent beast");
ok(
  prey.hp <= 0 || (MAP.walk && MAP.walk.then_hunt == prey.id),
  "the hunt keeps chasing a living beast or stops on a kill",
);
if (MAP.walk) stop_walk();
section("hunt repaths toward a fleeing beast");
sys_world("reg143-hunt-2");
go_wild();
var chase_hero = hero();
var runner = gen_mob(1, false);
runner.fac = "beast";
runner.prey = 1;
runner.hp = 30;
runner.hp_max = 30;
runner.x = chase_hero.pos.x + 6;
runner.y = chase_hero.pos.y;
add_mob(runner);
stop_walk();
ensure_chunks();
hunt_repath(runner);
ok(!!MAP.walk, "hunt_repath starts a chase walk");
ok(MAP.walk && MAP.walk.then_hunt == runner.id, "the chase walk carries the hunt target id");
if (MAP.walk) stop_walk();
section("a dead or gone beast ends the hunt");
sys_world("reg143-hunt-3");
go_wild();
var gone_hero = hero();
var gone = gen_mob(1, false);
gone.fac = "beast";
gone.hp = 4;
gone.hp_max = 4;
gone.x = gone_hero.pos.x + 1;
gone.y = gone_hero.pos.y;
add_mob(gone);
gone.hp = 0;
stop_walk();
hunt_step(gone.id);
eq(MAP.walk, null, "a dead target stops the hunt without swinging");
section("an act-goal stage shows exactly one main goal row");
sys_world("reg143-qmap-1");
PROBE_SKIP_CAMP = true;
var qm_hero = hero();
STATE.act_goals[0] = { t: "tribute", txt: "Pay the elder's toll at {lair} so the wardens let you pass." };
WORLD.pois.push({ k: "lair", act: 1, x: qm_hero.pos.x + 80, y: qm_hero.pos.y + 60, name: "Thorn Lair" });
STATE.camp_stages = { list: [camp_stage_act_def(1)], idx: 0 };
var qm_targets = qmap_targets();
eq(qm_targets.quests.length, 1, "an act stage with a lair on the map still lists a single main goal row");
var toll_town = nearest_town();
ok(!!toll_town, "a town exists to point at");
if (qm_targets.quests.length && toll_town) {
  eq(qm_targets.quests[0].x, toll_town.x, "the act row points at the goal site town, not the lair");
  ok(qm_targets.quests[0].label.indexOf("Main goal") == 0, "the single row is labelled as the main goal");
}
eq(camp_stage_target(camp_stage_cur()).x, toll_town.x, "camp_stage_target follows the goal site");
PROBE_SKIP_CAMP = false;
section("prep stages keep the main goal pointer row");
sys_world("reg143-qmap-2");
PROBE_SKIP_CAMP = true;
STATE.act_goals[0] = { t: "tribute", txt: "Pay the toll at {lair}." };
STATE.camp_stages = {
  list: [{ id: "a1p0", act: 1, kind: "explore", done: 0, x: hero().pos.x + 4, y: hero().pos.y, name: "Scout", txt: "scout" }],
  idx: 0,
};
var prep_targets = qmap_targets();
ok(
  prep_targets.quests.some(function (qt) {
    return qt.label.indexOf("Main goal") == 0;
  }),
  "during a prep stage the act goal site still shows as the main goal row",
);
PROBE_SKIP_CAMP = false;
section("weapon kinds drive the aftereffects");
sys_world("reg143-wkind-1");
var wk_hero = hero();
wk_hero.gear.hand_r = null;
wk_hero.gear.hand_l = null;
eq(weapon_kind_of(wk_hero), "fist", "bare hands count as fists");
wk_hero.gear.hand_r = { kind: "weapon", slot: "hand", name: "iron sword", tier: 1 };
eq(weapon_kind_of(wk_hero), "sword", "a sword is detected by name");
wk_hero.gear.hand_r = { kind: "weapon", slot: "hand", name: "pickaxe", tier: 1 };
eq(weapon_kind_of(wk_hero), "pickaxe", "a pickaxe wins over its axe substring");
wk_hero.gear.hand_r = { kind: "use", name: "torch", torch: 1 };
eq(weapon_kind_of(wk_hero), "torch", "a lit torch is its own kind");
wk_hero.gear.hand_r = { kind: "weapon", slot: "hand", name: "war hammer", tier: 1 };
eq(weapon_kind_of(wk_hero), "hammer", "a hammer maps to the slam family");
eq(fx_after_kind("sword"), "arc", "swords slash arcs");
eq(fx_after_kind("axe"), "chop", "axes draw chops");
eq(fx_after_kind("hammer"), "slam", "hammers draw slams");
eq(fx_after_kind("spear"), "thrust", "spears draw thrusts");
eq(fx_after_kind("staff"), "spark", "staves draw sparks");
eq(fx_after_kind("bonewand"), null, "unknown kinds keep the plain impact");
section("juice toggles and popup helpers");
sys_world("reg143-fx-1");
eq(SET.fx_move, true, "smooth movement defaults on");
eq(SET.fx_fx, true, "attack effects default on");
eq(SET.perf_overlay, false, "the performance overlay defaults off");
ok(typeof perf_overlay_sync == "function", "the perf overlay module is loaded");
ok(typeof PERF == "object" && PERF.hooked === false, "the perf overlay stays unhooked until enabled");
var fx_len0 = FX.list.length;
fx_gain(hero().pos.x, hero().pos.y, "pack", "#ffd76b");
eq(FX.list.length, fx_len0, "fx_gain is headless-safe without a canvas");
var fxm_hero = hero();
SET.fx_move = true;
ent_mov_start(fxm_hero, fxm_hero.pos.x, fxm_hero.pos.y);
var fxm_old = fxm_hero.pos.x;
fxm_hero.pos.x = fxm_old + 1;
ent_mov_start(fxm_hero, fxm_hero.pos.x, fxm_hero.pos.y);
var mov_off = ent_mov_off(fxm_hero, fxm_hero.pos.x, fxm_hero.pos.y);
ok(mov_off && Math.abs(mov_off.x) > 0.05, "a moved entity reports a glide offset toward the new tile");
SET.fx_move = false;
eq(ent_mov_off(fxm_hero, fxm_hero.pos.x, fxm_hero.pos.y), null, "smooth movement off reports no offset");
ent_mov_start(fxm_hero, fxm_hero.pos.x, fxm_hero.pos.y);
fxm_hero.pos.x = fxm_old;
SET.fx_move = true;
section("settings persist the juice toggles");
set_save();
var saved_raw = ls_get("settings");
var saved_set = typeof saved_raw == "string" ? JSON.parse(saved_raw) : saved_raw;
eq(saved_set.fx_fx, true, "fx_fx reaches the settings store");
eq(saved_set.fx_move, true, "fx_move reaches the settings store");
eq(saved_set.perf_overlay, false, "perf_overlay reaches the settings store");
