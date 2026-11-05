suite("bot", "v1.25.0 skills trade quests");
section("new learnable arts");
sys_world("feat-arts-1");
ok(TREE_ARTS.fireball && TREE_ARTS.iceball && TREE_ARTS.teleport1 && TREE_ARTS.firebreath && TREE_ARTS.necromancy, "five new active arts defined");
ok(tree_node("fireball") && tree_node("iceball") && tree_node("teleport1") && tree_node("firebreath") && tree_node("necromancy"), "new arts have learn tree nodes");
ok(tree_node("night_vision") && tree_node("telepathy"), "new passive nodes exist");
eq(skill_shape("fireball").shape, "burst", "fireball is a burst shape");
eq(skill_shape("iceball").shape, "single", "iceball is single target");
eq(skill_shape("teleport1").shape, "teleport", "teleport has its own aiming shape");
eq(skill_shape("firebreath").shape, "line", "fire breath is a line");
eq(skill_shape("necromancy").shape, "self", "necromancy is self-cast");

section("cast fireball and iceball");
sys_world("feat-cast-1");
var cast_hero = hero();
cast_hero.skill_pts = 12;
cast_hero.mp = 40;
tree_learn("font1");
tree_learn("font2");
tree_learn("fireball");
tree_learn("iceball");
eq(tree_rank(cast_hero, "fireball"), 1, "fireball learned");
eq(tree_rank(cast_hero, "iceball"), 1, "iceball learned");
var fb_proto = gen_mob(1, false);
fb_proto.x = cast_hero.pos.x + 2;
fb_proto.y = cast_hero.pos.y;
set_tile(cast_hero.pos.x + 1, cast_hero.pos.y, "g");
set_tile(fb_proto.x, fb_proto.y, "g");
fb_proto.hp = 40;
fb_proto.hp_max = 40;
fb_proto.calm = 50;
var fb_mob = add_mob(fb_proto);
var fb_hp0 = fb_mob.hp;
var fb_mp0 = cast_hero.mp;
use_skill("fireball", { x: fb_mob.x, y: fb_mob.y });
ok(fb_mob.hp < fb_hp0 || fb_mob.hp <= 0, "fireball burns the target mob");
ok(cast_hero.mp < fb_mp0, "fireball costs MP");
var ib_proto = gen_mob(1, false);
ib_proto.x = cast_hero.pos.x + 1;
ib_proto.y = cast_hero.pos.y + 1;
set_tile(ib_proto.x, ib_proto.y, "g");
ib_proto.hp = 40;
ib_proto.hp_max = 40;
ib_proto.stun = 0;
ib_proto.calm = 50;
var ib_mob = add_mob(ib_proto);
var ib_log0 = LOG.lines.length;
use_skill("iceball", { x: ib_mob.x, y: ib_mob.y });
var ib_txt = LOG.lines.slice(ib_log0).map((lx) => lx.base || lx.m).join(" ");
ok(ib_mob.hp <= 0 || /frozen solid/.test(ib_txt), "iceball chills and stuns the target");

section("teleportation blink");
var tp_hero = hero();
tp_hero.skill_pts = 8;
tp_hero.mp = 40;
tree_learn("font1");
tree_learn("focus1");
tree_learn("teleport1");
var tp_spot = null;
for (var tty = -6; tty <= 6 && !tp_spot; tty++)
  for (var ttx = -6; ttx <= 6 && !tp_spot; ttx++) {
    if (!ttx && !tty) continue;
    var cwx = tp_hero.pos.x + ttx,
      cwy = tp_hero.pos.y + tty;
    if (passable(cwx, cwy) && !mob_at(cwx, cwy) && !npc_at(cwx, cwy)) tp_spot = { x: cwx, y: cwy };
  }
ok(tp_spot, "found a teleport landing spot");
if (tp_spot) {
  var tp_x0 = tp_hero.pos.x,
    tp_y0 = tp_hero.pos.y;
  use_skill("teleport1", { x: tp_spot.x, y: tp_spot.y });
  eq([tp_hero.pos.x, tp_hero.pos.y], [tp_spot.x, tp_spot.y], "teleport moves the hero to the picked tile");
  ok(tp_hero.pos.x != tp_x0 || tp_hero.pos.y != tp_y0, "teleport actually moved the hero");
}

section("necromancy raises an ally");
var nc_hero = hero();
nc_hero.skill_pts = 8;
nc_hero.mp = 40;
tree_learn("font1");
tree_learn("font2");
tree_learn("necromancy");
var corpse_it = gen_corpse("beast corpse");
WORLD.ground.push({ kind: "item", x: nc_hero.pos.x + 2, y: nc_hero.pos.y, it: corpse_it, id: 99001 });
var allies0 = WORLD.mobs.filter((tmp_m) => tmp_m.ally).length;
use_skill("necromancy");
var allies1 = WORLD.mobs.filter((tmp_m) => tmp_m.ally);
eq(allies1.length, allies0 + 1, "necromancy spawns a skeleton ally");
if (allies1.length > allies0) {
  var skel = allies1[allies1.length - 1];
  eq(skel.fac, "player", "skeleton ally fights for the player faction");
  var prey_proto = gen_mob(1, false);
  prey_proto.x = skel.x + 1;
  prey_proto.y = skel.y;
  prey_proto.hp = 30;
  prey_proto.hp_max = 30;
  prey_proto.fac = "bandit";
  prey_proto.calm = 50;
  var prey2 = add_mob(prey_proto);
  set_stance("bandit", "player", -1);
  var prey_hp0 = prey2.hp;
  var strike_ally = gen_mob(1, false);
  strike_ally.x = prey2.x - 1;
  strike_ally.y = prey2.y;
  strike_ally.ally = 1;
  strike_ally.fac = "player";
  strike_ally.hp = 99;
  strike_ally.atk = 6;
  add_mob(strike_ally);
  var mobs_saved = WORLD.mobs;
  WORLD.mobs = [prey2, strike_ally];
  allies_tick();
  WORLD.mobs = mobs_saved;
  ok(prey2.hp < prey_hp0 || prey2.hp <= 0, "skeleton ally strikes adjacent hostiles");
}

section("defend and basic action wiring");
sys_world("feat-acts-1");
var def_hero = hero();
var def_turn0 = STATE.turn;
player_act("defend");
ok(def_hero.buff.def && def_hero.buff.def.t >= 1, "defend braces the hero (defense buff)");
ok(STATE.turn > def_turn0, "defend ends the turn");
ok(
  DATA.tree.basic.filter((tmp_b) => ["Attack", "Defend", "Wait", "Sleep", "Use", "Pickup", "Throw", "Talk"].indexOf(tmp_b[0]) >= 0).length == 8,
  "all eight basic actions stay documented",
);

section("telepathy reaches far npcs");
sys_world("feat-tele-1");
go_wild();
var tp2_hero = hero();
tp2_hero.skill_pts = 8;
tp2_hero.mp = 40;
tree_learn("focus1");
tree_learn("telepathy");
var far_npc = null;
for (var fny = -9; fny <= 9 && !far_npc; fny++)
  for (var fnx = -9; fnx <= 9 && !far_npc; fnx++) {
    if (Math.abs(fnx) < 5 || Math.abs(fny) < 5) continue;
    var fnx_w = tp2_hero.pos.x + fnx,
      fny_w = tp2_hero.pos.y + fny;
    if (passable(fnx_w, fny_w) && !mob_at(fnx_w, fny_w)) {
      far_npc = gen_npc("traveler", fnx_w, fny_w);
      WORLD.npcs.push(far_npc);
    }
  }
ok(far_npc, "placed a far npc for telepathy");
if (far_npc) {
  ok(dist(far_npc.x, far_npc.y, tp2_hero.pos.x, tp2_hero.pos.y) > 4, "npc stands beyond arm's reach");
  var tele_log0 = LOG.lines.length;
  player_act("talk");
  var tele_txt = LOG.lines.slice(tele_log0).map((lx) => lx.base || lx.m).join(" ");
  ok(/Telepathy/.test(tele_txt), "talk with telepathy reaches a visible npc at distance");
}

section("night vision widens dark sight");
sys_world("feat-night-1");
var nv_hero = hero();
nv_hero.skill_pts = 8;
tree_learn("scout1");
tree_learn("night_vision");
eq(tree_rank(nv_hero, "night_vision"), 1, "night vision learned");
STATE.time.clock = 1200;
var nv_base = view_range();
nv_hero.tree.night_vision = 0;
var nv_without = view_range();
nv_hero.tree.night_vision = 1;
STATE.time.clock = 500;
ok(nv_base >= nv_without, "night vision never shrinks sight at night");

section("trade with money limits");
sys_world("feat-trade-1");
var trad_npc = gen_npc("traveler", hero().pos.x + 1, hero().pos.y);
WORLD.npcs.push(trad_npc);
ok(trad_npc.gold != null && trad_npc.gold >= 0, "npc spawns with a purse");
trad_npc.gold = 40;
var sell_it = gen_item(2, "weapon");
sell_it.price = 50;
sell_it.n = 1;
hero().bag.push(sell_it);
var my_gold0 = hero().gold;
var npc_gold0 = trad_npc.gold;
var sell_idx = hero().bag.indexOf(sell_it);
ok(trade_sell(trad_npc, sell_idx), "selling works when the npc can afford it");
eq(hero().gold, my_gold0 + 25, "sell price is half value for a 50g item");
eq(trad_npc.gold, npc_gold0 - 25, "npc purse pays for the purchase");
ok((trad_npc.inv || []).some((wx) => wx.id == sell_it.id), "sold item lands in the npc pack");
var buy_it = gen_item(2, "weapon");
buy_it.price = 30;
buy_it.n = 1;
trad_npc.inv = trad_npc.inv || [];
trad_npc.inv.push(buy_it);
hero().gold = 10;
var bag0 = hero().bag.length;
ok(!trade_buy(trad_npc, buy_it), "buy fails when player gold is too low");
eq(hero().bag.length, bag0, "failed buy adds nothing to the pack");
hero().gold = 100;
ok(trade_buy(trad_npc, buy_it), "buy works when both sides can pay");
ok(hero().bag.some((wx) => wx.id == buy_it.id), "bought item lands in the hero pack");
ok(!trad_npc.inv.some((wx) => wx.id == buy_it.id), "bought item leaves the npc pack");
var rich_it = gen_item(3, "weapon");
rich_it.price = 200;
rich_it.n = 1;
hero().bag.push(rich_it);
trad_npc.gold = 5;
var rich_idx = hero().bag.indexOf(rich_it);
ok(!trade_sell(trad_npc, rich_idx), "sell fails when the npc purse is too thin");
eq(hero().bag.indexOf(rich_it), rich_idx, "failed sell keeps the item");

section("quest targets resolve to map points");
sys_world("feat-quest-1");
var tq_town = null;
for (var qy = -3; qy <= 3 && !tq_town; qy++)
  for (var qx = -3; qx <= 3 && !tq_town; qx++) {
    if (!has_town(qx, qy)) continue;
    var qpos = town_pos(qx, qy);
    sec_mask_mark(qpos.x, qpos.y);
    pack_sec_masks();
    tq_town = qpos;
  }
ok(tq_town, "marked a town sector as seen");
var towns_q = { id: "towns3", goal: 3, base: 0, done: 0 };
var towns_t = quest_target_pos(towns_q);
ok(towns_t && typeof towns_t.x == "number", "wayfarer quest resolves to a map target");
var lair_q = { id: "slay8", goal: 8, base: 0, done: 0 };
quest_target_pos(lair_q);
ok(true, "kill quest target lookup runs without errors");

section("partial stack drops");
sys_world("feat-drop-1");
var stack_it = gen_ammo("arrow", 5);
hero().bag.push(stack_it);
var stack_idx = hero().bag.indexOf(stack_it);
var ground0 = WORLD.ground.length;
drop_item(stack_idx, 2);
var stack_live = hero().bag.find((wx) => wx.id == stack_it.id);
eq(stack_live && stack_live.n, 3, "dropping 2 of 5 leaves 3 in the pack");
eq(WORLD.ground.length, ground0 + 1, "dropped stack appears on the ground");
var dropped_g = WORLD.ground[WORLD.ground.length - 1];
eq(dropped_g.it && dropped_g.it.n, 2, "ground stack holds exactly the dropped count");

section("wild or town spawn for real runs");
var wild_opts = clone(SOPTS);
delete wild_opts.spawn;
wild_opts.seed = "feat-wild-1";
start_run(wild_opts);
var w_hero = hero();
ok(STATE.phase == "play", "wild-spawn run starts");
ok(passable(w_hero.pos.x, w_hero.pos.y), "spawn lands on a passable tile");
eq(STATE.wild_spawn, cell_hash(0, 0, 917) < 0.45 ? 1 : undefined, "wild flag matches the spawn roll");
if (STATE.wild_spawn) {
  ok(town_edge_dist(w_hero.pos.x, w_hero.pos.y) >= 5, "wild spawn keeps distance from towns");
  ok(LOG.lines.some((lx) => /wake in the wilds/.test(lx.base || lx.m || "")), "wild spawn tells the player");
} else {
  ok(STATE.seen_towns.length >= 1, "town spawn marks the town seen");
}

section("backup hand slots");
sys_world("feat-backup-1");
var b_hero = hero();
["hand_r", "hand_l"].forEach((sl) => {
  if (b_hero.gear[sl]) unequip(sl);
});
var b_wpn = { id: 900001, kind: "weapon", name: "test blade", tier: 1, rar: 1, atk: 3, price: 10, kg: 1 };
item_mass(b_wpn);
var atk_plain = calc_derived(b_hero).atk;
b_hero.bag.push(b_wpn);
ok(stow_backup(b_hero, b_wpn), "weapon stows into backup carry");
eq(b_hero.gear.hand_b1, b_wpn, "backup slot holds the weapon");
eq(calc_derived(b_hero).atk, atk_plain, "backup carry grants no attack bonus");
ok(swap_hand_backup("hand_r", "hand_b1"), "backup weapon swaps to right hand");
eq(b_hero.gear.hand_r, b_wpn, "drawn weapon sits in right hand");
ok(!b_hero.gear.hand_b1, "backup slot empty after draw");
eq(swap_hand_backup("hand_r", "hand_b1"), false, "empty backup refuses swap");
ok(gear_move_slot("hand_r", "hand_l"), "weapon moves between same-type hand slots");
eq(b_hero.gear.hand_l, b_wpn, "moved weapon now in left hand");
eq(gear_move_slot("hand_l", "upper"), false, "hand weapon refused by body slot");
var b_wpn2 = { id: 900005, kind: "weapon", name: "side blade", tier: 1, rar: 1, atk: 2, price: 9, kg: 1 };
item_mass(b_wpn2);
b_hero.bag.push(b_wpn2);
ok(stow_backup(b_hero, b_wpn2, "hand_b2"), "second weapon stows to side carry");
ok(swap_hand_backup("hand_l", "hand_b2"), "side weapon swaps with left hand");
eq(b_hero.gear.hand_b2, b_wpn, "left blade rides the side carry");
eq(b_hero.gear.hand_l, b_wpn2, "side blade now in left hand");
section("npc crafting");
var craft_npc = {
  id: 900002,
  x: 0,
  y: 0,
  stock: [
    { id: 900003, kind: "use", name: "raw meat", raw: 1, cook_n: 2, n: 1, price: 3, kg: 0.5 },
    { id: 900004, kind: "weapon", name: "stock blade", tier: 1, rar: 1, price: 8, n: 1, kg: 1 },
  ],
};
eq(npc_craft(craft_npc), 2, "npc crafts cooked meat from raw stock");
eq(craft_npc.stock.filter((it) => it.name == "cooked meat").length, 2, "cooked portions added");
eq(craft_npc.stock.some((it) => it.name == "raw meat"), false, "raw meat consumed by crafting");
