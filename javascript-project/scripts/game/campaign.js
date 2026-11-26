var FAC_BOND = [
  ["town", "wanderer"],
  ["town", "drifter"],
  ["wanderer", "drifter"],
];
var CAMP_KINDS = ["explore", "talk", "fetch", "descend"];
var CAMP_TALK_R = 42;
var CAMP_ROLE_LABELS = {
  elder: "elder",
  king: "king",
  queen: "queen",
  captain: "captain",
  priest: "priest",
  librarian: "librarian",
  teacher: "teacher",
  heal: "healer",
  merch: "merchant",
};

function rel_key(tmp_a, tmp_b) {
  if (tmp_a <= tmp_b) return tmp_a + "|" + tmp_b;
  return tmp_b + "|" + tmp_a;
}

function stance(tmp_a, tmp_b) {
  if (tmp_a == tmp_b) return 1;
  var tmp_v = STATE.rel[rel_key(tmp_a, tmp_b)];
  if (tmp_v == null) return 0;
  return tmp_v;
}

function set_stance(tmp_a, tmp_b, val) {
  STATE.rel[rel_key(tmp_a, tmp_b)] = clamp(val, -1, 1);
}

function fac_aggro(fac) {
  if (!STATE || !STATE.fac_aggro || !fac || fac == "beast") return 0;
  var tmp_t = STATE.fac_aggro[fac];
  if (tmp_t == null) return 0;
  if (STATE.turn - tmp_t > 400) return 0;
  return 1;
}

function fac_aggro_set(fac) {
  if (!STATE || !STATE.fac_aggro || !fac || fac == "beast" || fac == "player") return;
  if (stance(fac, "player") < 0) return;
  STATE.fac_aggro[fac] = STATE.turn;
  rel_known_set(fac, "player");
}

function stance_desc(val) {
  return DATA.stance_names[String(val)] || "neutral";
}

function fac_bonded(tmp_a, tmp_b) {
  for (var idx = 0; idx < FAC_BOND.length; idx++) {
    var pr = FAC_BOND[idx];
    if ((pr[0] == tmp_a && pr[1] == tmp_b) || (pr[0] == tmp_b && pr[1] == tmp_a)) return true;
  }
  return false;
}

function init_relations() {
  STATE.rel = {};
  STATE.rel_known = {};
  for (var fac in DATA.factions) {
    var starts = DATA.factions[fac].starts;
    for (var other in starts) {
      set_stance(fac, other, starts[other]);
      if (starts[other] != 0) rel_known_set(fac, other);
    }
    var def = DATA.factions[fac];
    var pv = def && def.tend != null ? def.tend : 0;
    if (STATE.roleplay && pv < 0) pv = 0;
    set_stance("player", fac, pv);
    rel_known_set("player", fac);
  }
  FAC_BOND.forEach((pr) => {
    rel_known_set(pr[0], pr[1]);
  });
}

function rel_known_set(tmp_a, tmp_b) {
  STATE.rel_known[rel_key(tmp_a, tmp_b)] = 1;
}

function rel_reveal(fac) {
  var facs = Object.keys(DATA.factions).concat(["player"]);
  facs.forEach((f2) => {
    if (f2 == fac) return;
    rel_known_set(fac, f2);
  });
}

function met_record(npc_ent) {
  if (!npc_ent) return;
  if (!STATE.met[npc_ent.id]) STATE.met[npc_ent.id] = { name: npc_ent.name, fac: npc_ent.fac, role: npc_ent.role };
  if (STATE.spot) delete STATE.spot[npc_ent.id];
  rel_reveal(npc_ent.fac);
}

function fac_label(tmp_f) {
  return DATA.fac_names[tmp_f] || tmp_f;
}

function drift_relations() {
  var facs = Object.keys(DATA.factions)
    .concat(["player"])
    .filter((tmp_f) => tmp_f != "beast");
  var tmp_a = pick(facs),
    tmp_b = pick(facs);
  if (tmp_a == tmp_b) return;
  if (STATE.roleplay && (tmp_a == "player" || tmp_b == "player")) return;
  var tmp_v = stance(tmp_a, tmp_b);
  var step = -1;
  if (chance(0.5)) step = 1;
  if (fac_bonded(tmp_a, tmp_b)) {
    if (tmp_v <= 0) step = 1;
    else return;
  }
  var nv = clamp(tmp_v + step, -1, 1);
  if (nv == tmp_v) return;
  set_stance(tmp_a, tmp_b, nv);
  rel_known_set(tmp_a, tmp_b);
  log(
    "Relation change: " +
      fac_label(tmp_a) +
      " and " +
      fac_label(tmp_b) +
      " are now " +
      stance_desc(nv) +
      ".",
    "warn",
  );
}

function rift_spawn_tick() {
  var hero_ent = hero();
  WORLD.pois.forEach((tmp_p) => {
    if (tmp_p.k != "rift" || tmp_p.sealed) return;
    if (dist(tmp_p.x, tmp_p.y, hero_ent.pos.x, hero_ent.pos.y) > 50) return;
    if (!chance(0.3)) return;
    var roll_val = roll(1, 2);
    for (var idx = 0; idx < roll_val; idx++) {
      var ang = rnd() * Math.PI * 2;
      var rad = roll(1, 3);
      var wx = tmp_p.x + Math.round(Math.cos(ang) * rad);
      var wy = tmp_p.y + Math.round(Math.sin(ang) * rad);
      if (!passable(wx, wy) || mob_at(wx, wy) || npc_at(wx, wy)) continue;
      if (dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y) < 10) continue;
      if (safe_zone_at(wx, wy)) continue;
      var mob_ent = gen_mob(danger_at(wx, wy), false);
      mob_ent.x = wx;
      mob_ent.y = wy;
      add_mob(mob_ent);
      if (VIS.get(wx + "," + wy)) log("Something crawls out of " + objx("the rift") + ".", "warn");
    }
  });
}

function rift_poi_near(wx, wy, tmp_r) {
  var best = null;
  var bd = 1e9;
  WORLD.pois.forEach((tmp_p) => {
    if (tmp_p.k != "rift" || tmp_p.sealed) return;
    var dv = dist(tmp_p.x, tmp_p.y, wx, wy);
    if (dv > tmp_r || dv >= bd) return;
    bd = dv;
    best = tmp_p;
  });
  return best;
}

function rift_seal_tiles(poi) {
  if (!poi) return;
  poi.sealed = 1;
  for (var dy = -2; dy <= 2; dy++)
    for (var dx = -2; dx <= 2; dx++) {
      var wx = poi.x + dx,
        wy = poi.y + dy;
      if (!chunk_ready(wx, wy)) continue;
      if (tile_at(wx, wy) != "P") continue;
      set_tile(wx, wy, "k");
      if (typeof REN != "undefined" && REN.tiles_dirty) REN.tiles_dirty(wx, wy);
    }
  if (typeof fog_touch == "function") fog_touch();
  if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
}

function rift_seal_credit(wx, wy) {
  var poi = rift_poi_near(wx, wy, 3);
  if (!poi) return;
  poi.sealed = 1;
  rift_seal_tiles(poi);
  fame(1);
  AUD.play("seal", 0.7, 1);
  log("The rift collapses into fused stone. Sealed for good.", "good");
  if (poi.act == STATE.act && goal_for().t == "seal" && !STATE.flags["done" + STATE.act]) goal_done();
}

function seal_rift(how) {
  var hero_ent = hero();
  if (how == "gold" && hero_ent.gold >= 20) {
    hero_ent.gold -= 20;
    log("Rift sealed. Cost: 20 gold.", "good");
  } else if (how == "hp") {
    hurt_hero(10, "Rift seal cost: 10 HP.");
    log("Rift sealed. Cost: 10 HP.", "good");
  } else if (how == "free") {
    log("Rift sealed. Cost: closing words (INT check passed).", "good");
  } else {
    log("Seal failed: need 20 gold.");
    return;
  }
  rift_seal_tiles(rift_poi_near(hero_ent.pos.x, hero_ent.pos.y, 3));
  fame(1);
  goal_done();
}

function enter_rift() {
  STATE.floors++;
  ACH.counters.floors = STATE.floors;
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  add_hp(Math.round(derived.hp_max * 0.3));
  hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + Math.round(derived.mp_max * 0.3));
  var tmp_n = 3 + Math.min(6, Math.floor(STATE.floors / 2));
  for (var idx = 0; idx < tmp_n; idx++) spawn_near(gen_mob(4 + STATE.floors * 0.8, false));
  log("Rift entered. Floor " + STATE.floors + ". Hostiles spawned: " + tmp_n + ".", "warn");
  ach_count();
}

function open_resolution() {
  STATE.phase = "end";
  log("Threat defeated. Final resolution choice open.", "sys");
  if (typeof UI !== "undefined" && UI.resolution) UI.resolution();
}

function finish_run(res) {
  STATE.phase = "done";
  STATE.res = res;
  var tmp_e = gen_end(res);
  STATE.ending = tmp_e;
  ach_earn("win1");
  var sign = "b";
  if (hero().karma > 0) sign = "g";
  ach_see_end(res + "_" + sign);
  if (STATE.mode == "hard") ach_earn("hard1");
  if (STATE.mode == "random") ach_earn("chaos1");
  if (STATE.endless) STATE.endless_on = true;
  if (!ach_blocked()) {
    ACH.endings = ACH.endings || {};
    ACH.endings[STATE.mode] = (ACH.endings[STATE.mode] || 0) + 1;
    ach_save();
  }
  auto_save();
  if (typeof UI !== "undefined" && UI.ending) UI.ending(tmp_e);
  refresh();
  return true;
}

function gen_end(res) {
  var hero_ent = hero();
  var title =
    pick(["The End of ", "Last Light of ", "Requiem of ", "The Ballad of "]) +
    STATE.world.name;
  var paras = [];
  paras.push(
    pick(DATA.end_open)
      .replace("{threat}", STATE.threat.name)
      .replace("{lair}", STATE.threat.lair_txt),
  );
  var res_line = "You ruled what was left, and the world learned your new title the hard way.";
  if (res == "slay")
    res_line =
      "You struck " +
      STATE.threat.name +
      " down, and the age turned over like a page.";
  if (res == "ally")
    res_line =
      "Bound by every hand that ever fought beside you, " +
      STATE.threat.name +
      " came apart gently, like a knot untied.";
  if (res == "seal")
    res_line =
      "You sealed the wound in the world. Travelers still point at the smooth scar and lower their voices.";
  if (res == "absorb")
    res_line =
      "You took the heart of " +
      STATE.threat.name +
      " into yourself. Some nights it whispers plots. You are patient with it.";
  paras.push(res_line);
  var life_key = "bad";
  if (hero_ent.karma > 0) life_key = "good";
  paras.push(pick(DATA.end_life[life_key]));
  var world_key = "low";
  if (hero_ent.fame >= 8) world_key = "high";
  paras.push(pick(DATA.end_world[world_key]));
  if (STATE.npcs.love)
    paras.push(pick(DATA.end_rom).replace("{love}", STATE.npcs.love.name));
  if (STATE.npcs.comps.length) paras.push(pick(DATA.end_comp));
  if (STATE.permadeath)
    paras.push("This life is over. Permadeath claims even heroes.");
  else if (STATE.endless_on)
    paras.push("The rifts still breathe. Deeper floors wait for the restless.");
  return { title: title, paras: paras, res: res };
}

function goal_done() {
  var tmp_a = STATE.act;
  fame(2);
  AUD.play("quest", 0.7, 1);
  log("Goal complete: " + goal_text() + ". Fame +2.", "sys", "player");
  STATE.flags["done" + tmp_a] = 1;
  camp_goal_hook(tmp_a);
  STATE.flags["done" + tmp_a] = 1;
  if (tmp_a < STATE.size) {
    STATE.act++;
    log("Act " + STATE.act + "/" + STATE.size + " begins. Goal: " + goal_text(), "sys", "player");
    twist_fire();
    drift_relations();
    set_checkpoint();
    auto_save();
  } else {
    STATE.phase = "end";
    log("Final act goal complete. Resolution choice open.", "sys", "player");
    if (typeof UI !== "undefined" && UI.resolution) UI.resolution();
  }
  ach_count();
}

function twist_fire() {
  var tmp_t = STATE.twist_queue.shift();
  if (!tmp_t) return;
  STATE.twists.push(tmp_t);
  log("Twist activated: " + tmp_t.name + ". Effect: " + tmp_t.txt, "warn");
  if (tmp_t.fx.reveal) {
    var site = site_for();
    var revealed = 0;
    if (site) revealed = rough_reveal_area(site.x, site.y, 3);
    if (!revealed) revealed = rough_reveal_area(hero().pos.x, hero().pos.y, 2);
    log("Twist effect: the shape of the lands around your goal surfaces in your mind.", "sys");
  }
}

function open_dilemma() {
  var ev = pick(POOLS.dilemma);
  if (typeof UI !== "undefined" && UI.dilemma) {
    UI.dilemma(ev);
    return;
  }
  apply_dilemma(ev, 0);
}

function apply_dilemma(ev, idx) {
  var tmp_o = ev.opts[idx];
  if (!tmp_o) return;
  var hero_ent = hero();
  if (tmp_o.cost) {
    if (tmp_o.cost.gold && hero_ent.gold < tmp_o.cost.gold) {
      log("Dilemma option failed: gold too low (need " + tmp_o.cost.gold + ").", "warn");
      return;
    }
    if (tmp_o.cost.gold) hero_ent.gold -= tmp_o.cost.gold;
    if (tmp_o.cost.item) {
      var ui2 = hero_ent.bag.findIndex((wx) => wx.kind == "use");
      if (ui2 >= 0) hero_ent.bag.splice(ui2, 1);
    }
  }
  if (tmp_o.risk) {
    var derived = calc_derived(hero_ent);
    var tmp_v = derived[tmp_o.risk.stat] || 10;
    var known_bonus = 0;
    if (STATE.known) known_bonus = 1;
    var sc = roll(1, 10) + Math.floor((tmp_v - 8) / 2) + known_bonus;
    if (sc < tmp_o.risk.dc) {
      log("Dilemma risk failed (" + tmp_o.risk.stat.toUpperCase() + " check).", "bad");
      hurt_hero(roll(3, 8));
    } else log("Dilemma risk passed (" + tmp_o.risk.stat.toUpperCase() + " check).", "good");
  }
  if (tmp_o.fx) {
    if (tmp_o.fx.karma) hero_ent.karma += tmp_o.fx.karma;
    if (tmp_o.fx.gold) hero_ent.gold = Math.max(0, hero_ent.gold + tmp_o.fx.gold);
    if (tmp_o.fx.xp) gain_xp(tmp_o.fx.xp);
    if (tmp_o.fx.fame) fame(tmp_o.fx.fame);
    if (tmp_o.fx.luk) hero_ent.stats.luk += tmp_o.fx.luk;
    if (tmp_o.fx.item == "stone") {
      var st = {
        id: uid(),
        kind: "trinket",
        name: "Cursed Stone",
        rar: 2,
        tier: 1,
        def: 0,
        mods: { luk: 1 },
        price: 20,
        icon: "warn",
        text: "It hums when you are watched.",
      };
      add_item(st);
    }
  }
  log("Dilemma resolved.", "sys");
  ach_count();
  refresh();
}

function lair_spawn_spot(lair, min_d) {
  for (var idx = 0; idx < 24; idx++) {
    var ang = cell_hash(lair.x + idx * 3, lair.y - idx * 5, 701 + idx) * Math.PI * 2;
    var rad = min_d + ((cell_hash(lair.x - idx * 5, lair.y + idx * 3, 731 + idx) * 3) | 0);
    var wx = lair.x + Math.round(Math.cos(ang) * rad);
    var wy = lair.y + Math.round(Math.sin(ang) * rad);
    if (!chunk_ready(wx, wy) || !passable(wx, wy) || mob_at(wx, wy) || npc_at(wx, wy)) continue;
    if (dist(wx, wy, STATE.hero.pos.x, STATE.hero.pos.y) < 5) continue;
    return { x: wx, y: wy };
  }
  return null;
}

function lair_boss_tick() {
  if (!STATE || STATE.phase != "play" || STATE.dying) return;
  if (WORLD.z >= 1) return;
  var lair = lair_for(STATE.act);
  if (!lair || !lair.boss) return;
  if (STATE.flags["done" + lair.act]) return;
  var hero_ent = hero();
  if (!hero_ent || !hero_ent.pos) return;
  if (dist(hero_ent.pos.x, hero_ent.pos.y, lair.x, lair.y) > 18) return;
  var boss_ent = WORLD.mobs.find((mob_ent) => mob_ent.boss && dist(mob_ent.x, mob_ent.y, lair.x, lair.y) <= 12);
  if (!boss_ent) {
    var spot = lair_spawn_spot(lair, 0);
    if (spot) {
      var tmp_b = clone(lair.boss);
      tmp_b.x = spot.x;
      tmp_b.y = spot.y;
      tmp_b.goal = lair.act;
      tmp_b.final = lair.final;
      tmp_b.asleep = 0;
      tmp_b.calm = 0;
      tmp_b.player_aggressor = 1;
      add_mob(tmp_b);
      if (VIS.get(spot.x + "," + spot.y))
        log(tmp_b.name + " strides back into " + (lair.name || "its lair") + " — the keeper will not let you linger.", "warn");
    }
  } else if (boss_ent.asleep) {
    boss_ent.asleep = 0;
    if (VIS.get(boss_ent.x + "," + boss_ent.y)) log(boss_ent.name + " snaps awake — an intruder stirs the lair.", "warn");
  }
  var guards = WORLD.mobs.filter((mob_ent) => !mob_ent.boss && !mob_ent.prey && dist(mob_ent.x, mob_ent.y, lair.x, lair.y) <= 10).length;
  for (var idx = guards; idx < 2; idx++) {
    var gs = lair_spawn_spot(lair, 3);
    if (!gs) break;
    var gm = gen_mob(danger_for(lair.act) + 1, false);
    gm.x = gs.x;
    gm.y = gs.y;
    gm.asleep = 0;
    add_mob(gm);
  }
}

function camp_stage_total() {
  return clamp(STATE.size + 3, 6, 9);
}

function camp_stage_ensure() {
  if (STATE.camp_stages && STATE.camp_stages.list && STATE.camp_stages.list.length) return STATE.camp_stages;
  if (!WORLD || !WORLD.pois || !STATE.act_goals || !STATE.act_goals.length) return null;
  var list = [];
  var extras = camp_stage_total() - STATE.size;
  if (extras < 0) extras = 0;
  for (var act_n = 1; act_n <= STATE.size; act_n++) {
    if (act_n <= extras) list.push(camp_stage_def(act_n, 0));
    list.push(camp_stage_act_def(act_n));
  }
  list.forEach((st) => {
    if (STATE.flags["done" + st.act]) st.done = 1;
  });
  STATE.camp_stages = { list: list, idx: 0 };
  camp_idx_sync();
  return STATE.camp_stages;
}

function camp_stage_anchor(act_n) {
  var lair = lair_for(act_n);
  if (lair) return { x: lair.x, y: lair.y, name: lair.name };
  var act_goal = STATE.act_goals[act_n - 1];
  var kind = act_goal ? act_goal.t : "";
  var poi = null;
  if (kind == "find") poi = WORLD.pois.find((tmp_p) => tmp_p.k == "ruin" && tmp_p.act == act_n);
  if (kind == "seal") poi = WORLD.pois.find((tmp_p) => tmp_p.k == "rift" && tmp_p.act == act_n);
  if (poi) return { x: poi.x, y: poi.y, name: poi.name };
  return { x: act_n * 60 + 20, y: -act_n * 40, name: "the far wilds" };
}

function camp_stage_spot(bx, by, salt) {
  var out = { x: bx, y: by };
  for (var idx = 0; idx < 14; idx++) {
    var ang = cell_hash(bx + idx * 3, by - idx * 5, salt) * Math.PI * 2;
    var rad = 12 + cell_hash(bx - idx * 5, by + idx * 3, salt + 1) * 28;
    var cx = Math.round(bx + Math.cos(ang) * rad);
    var cy = Math.round(by + Math.sin(ang) * rad);
    if (!find_wild_open(cx, cy)) continue;
    if (WORLD.towns.length && town_edge_dist(cx, cy) < 5) continue;
    if (river_char(cx, cy, "g")) continue;
    out = { x: cx, y: cy };
    return out;
  }
  return out;
}

function camp_poi_near(kind, wx, wy, skip_act) {
  var best = null;
  var bd = 1e9;
  WORLD.pois.forEach((tmp_p) => {
    if (tmp_p.k != kind) return;
    if (skip_act && tmp_p.act) return;
    var dv = dist(tmp_p.x, tmp_p.y, wx, wy);
    if (dv < bd) {
      bd = dv;
      best = tmp_p;
    }
  });
  return best;
}

function camp_town_near(wx, wy) {
  var best = null;
  var bd = 1e9;
  WORLD.towns.forEach((tmp_t) => {
    var dv = dist(tmp_t.x, tmp_t.y, wx, wy);
    if (dv < bd) {
      bd = dv;
      best = tmp_t;
    }
  });
  return best;
}

function camp_stage_role(town) {
  var tier = town && town.sx != null ? town_tier(town.sx, town.sy) : 0;
  var role = "elder";
  var role_alt = "heal";
  if (tier >= 2) {
    role = "king";
    role_alt = "queen";
  }
  return { role: role, role_alt: role_alt, label: CAMP_ROLE_LABELS[role] || "elder" };
}

function camp_token_def(tid) {
  return (DATA.quest_tokens || []).find((tmp_t) => tmp_t.tid == tid) || null;
}

function camp_stage_def(act_n, pi) {
  var anchor = camp_stage_anchor(act_n);
  var kind_i = (hash(STATE.seed_text + "stagekind" + act_n) + pi) % CAMP_KINDS.length;
  var kind = CAMP_KINDS[kind_i];
  var st = { id: "a" + act_n + "p" + pi, act: act_n, kind: kind, done: 0, x: anchor.x, y: anchor.y };
  var poi = null;
  if (kind == "explore") {
    var spot = camp_stage_spot(anchor.x, anchor.y, 601 + act_n * 7);
    st.x = spot.x;
    st.y = spot.y;
    poi = camp_poi_near("ruin", spot.x, spot.y, true) || camp_poi_near("camp", spot.x, spot.y, true);
    var place_n = poi ? poi.name : "the far wilds";
    st.name = "Scout the Approach";
    st.txt = String(DATA.stage_txt.explore).split("{place}").join(place_n);
  }
  if (kind == "talk") {
    var town = camp_town_near(anchor.x, anchor.y);
    var roles = camp_stage_role(town);
    st.x = town ? town.x : anchor.x;
    st.y = town ? town.y : anchor.y;
    st.tname = town ? town.name : "the nearest town";
    st.role = roles.role;
    st.role_alt = roles.role_alt;
    st.name = "Word from the " + roles.label;
    st.txt = String(DATA.stage_txt.talk).split("{role}").join(roles.label).split("{place}").join(st.tname);
  }
  if (kind == "fetch") {
    poi =
      camp_poi_near("dungeon", anchor.x, anchor.y, true) ||
      camp_poi_near("ruin", anchor.x, anchor.y, true) ||
      camp_poi_near("rift", anchor.x, anchor.y, true) ||
      null;
    st.x = poi ? poi.x : anchor.x;
    st.y = poi ? poi.y : anchor.y;
    st.pname = poi ? poi.name : "the far wilds";
    st.token = DATA.quest_tokens[(act_n - 1) % DATA.quest_tokens.length].tid;
    var tdef = camp_token_def(st.token);
    st.name = "Recover the " + tdef.name;
    st.txt = String(DATA.stage_txt.fetch).split("{item}").join(tdef.name).split("{place}").join(st.pname);
  }
  if (kind == "descend") {
    poi = camp_poi_near("dungeon", anchor.x, anchor.y, true) || camp_poi_near("rift", anchor.x, anchor.y, true) || null;
    st.x = poi ? poi.x : anchor.x;
    st.y = poi ? poi.y : anchor.y;
    st.pname = poi ? poi.name : "the deep";
    st.name = "Below " + st.pname;
    st.txt = String(DATA.stage_txt.descend).split("{place}").join(st.pname);
  }
  return st;
}

function camp_stage_act_def(act_n) {
  return { id: "a" + act_n + "g", act: act_n, kind: "act", done: 0, name: "Act " + act_n + " goal", x: null, y: null };
}

function camp_idx_sync() {
  var cs = STATE.camp_stages;
  if (!cs || !cs.list) return;
  var idx = 0;
  while (idx < cs.list.length && cs.list[idx].done) idx++;
  cs.idx = idx;
}

function camp_stage_cur() {
  if (!STATE || !WORLD) return null;
  var cs = camp_stage_ensure();
  if (!cs) return null;
  return cs.list[cs.idx] || null;
}

function camp_stage_title(st) {
  if (st.kind == "act") return "Act " + st.act + " goal";
  return st.name;
}

function camp_stage_text(st) {
  if (st.kind == "act") return goal_text(st.act);
  return st.txt || "";
}

function camp_stage_target(st) {
  if (!st) return null;
  var wx = st.x;
  var wy = st.y;
  if (st.kind == "act") {
    var site = site_for(st.act);
    if (!site) return null;
    wx = site.x;
    wy = site.y;
  }
  if (!isFinite(wx) || !isFinite(wy)) return null;
  return { x: wx, y: wy };
}

function camp_stage_complete(st) {
  if (st.done) return;
  st.done = 1;
  fame(1);
  AUD.play("quest", 0.6, 1.2);
  log("Main quest stage complete: " + camp_stage_title(st) + ".", "good", "player");
  notify("Stage complete: " + camp_stage_title(st));
  camp_idx_sync();
  var cs = STATE.camp_stages;
  var next_st = cs.list[cs.idx];
  if (next_st) {
    log("New main quest stage: " + camp_stage_title(next_st) + " — " + camp_stage_text(next_st), "sys", "player");
    notify("New stage: " + camp_stage_title(next_st));
  }
  ach_count();
  refresh();
}

function camp_stage_tick() {
  if (!STATE || STATE.phase != "play") return;
  var st = camp_stage_cur();
  if (!st || st.done) return;
  var hero_ent = hero();
  if (!hero_ent || !hero_ent.pos) return;
  if (!isFinite(hero_ent.pos.x) || !isFinite(hero_ent.pos.y)) return;
  if (st.kind == "explore") {
    if (WORLD.z) return;
    if (isFinite(st.x) && isFinite(st.y) && dist(hero_ent.pos.x, hero_ent.pos.y, st.x, st.y) <= 6) camp_stage_complete(st);
    return;
  }
  if (st.kind == "descend") {
    if (!WORLD.z) return;
    if (isFinite(st.x) && isFinite(st.y) && dist(hero_ent.pos.x, hero_ent.pos.y, st.x, st.y) <= 14) camp_stage_complete(st);
    return;
  }
  if (st.kind == "fetch") {
    var tid = st.token;
    if (!camp_token_def(tid)) return;
    if (!camp_token_in_bag(tid)) {
      if (!camp_token_ground(tid)) st.placed = 0;
      if (!st.placed) camp_token_place(st);
      return;
    }
    camp_token_consume(tid);
    camp_stage_complete(st);
  }
}

function camp_token_in_bag(tid) {
  var hero_ent = hero();
  if (!hero_ent || !hero_ent.bag) return false;
  return hero_ent.bag.some((it) => it && it.qst == tid);
}

function camp_token_ground(tid) {
  if (!WORLD || !WORLD.ground) return false;
  return WORLD.ground.some((tmp_g) => tmp_g && tmp_g.it && tmp_g.it.qst == tid);
}

function camp_token_item(tdef) {
  return {
    id: uid(),
    kind: "trinket",
    name: tdef.name,
    rar: tdef.rar || 3,
    tier: 1,
    def: 0,
    mods: {},
    price: tdef.price || 120,
    icon: tdef.icon || "star",
    text: tdef.txt,
    qst: tdef.tid,
  };
}

function camp_token_place(st) {
  if (WORLD.z) return;
  var pos = camp_stage_target(st);
  var tdef = camp_token_def(st.token);
  if (!pos || !tdef) return;
  WORLD.ground.push({ kind: "item", x: pos.x, y: pos.y, it: camp_token_item(tdef) });
  st.placed = 1;
  st.x = pos.x;
  st.y = pos.y;
  ground_cache_bump(pos.x, pos.y);
}

function camp_token_consume(tid) {
  var hero_ent = hero();
  var idx = hero_ent.bag.findIndex((it) => it && it.qst == tid);
  if (idx >= 0) hero_ent.bag.splice(idx, 1);
}

function campaign_stage_talk(npc_ent) {
  if (!STATE || STATE.phase != "play" || !npc_ent) return;
  var cs = camp_stage_ensure();
  if (!cs) return;
  var st = cs.list[cs.idx];
  if (!st || st.done || st.kind != "talk") return;
  if (!isFinite(st.x) || !isFinite(st.y)) return;
  if (npc_ent.hp != null && npc_ent.hp <= 0) return;
  if (npc_ent.x == null || npc_ent.y == null) return;
  if (dist(npc_ent.x, npc_ent.y, st.x, st.y) > CAMP_TALK_R) return;
  var role_ok = npc_ent.role == st.role || npc_ent.role == st.role_alt || !!npc_ent.spec;
  if (!role_ok) return;
  camp_stage_complete(st);
}

function camp_goal_hook(act_n) {
  if (!STATE.camp_stages) {
    if (!camp_stage_ensure()) return;
  }
  var cs = STATE.camp_stages;
  if (!cs || !cs.list) return;
  cs.list.forEach((st) => {
    if (st.act == act_n) st.done = 1;
  });
  camp_idx_sync();
}
