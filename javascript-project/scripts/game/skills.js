var TGT = null;
var THROW = null;
var SHOOT_TGT = null;
var SKILL_ICON = {
  strike: ["sword", "#e05656"],
  soulpalm: ["fang", "#e0a35a"],
  palm: ["shell", "#e0a35a"],
  smite: ["sun", "#d8b45a"],
  drain: ["ghost", "#9a6bd8"],
  venom: ["spider", "#4cc07a"],
  bolt: ["comet", "#5b8cff"],
  aim: ["compass", "#d8b45a"],
  flamewave: ["torch", "#e05656"],
  whirl: ["dice", "#5b8cff"],
  guard: ["cuirass", "#b7bec7"],
  ward: ["orb", "#5b8cff"],
  meditate: ["moon", "#9a6bd8"],
  calm: ["flower", "#4cc07a"],
  mend: ["heal", "#4cc07a"],
  healart: ["heal", "#7fe0a0"],
  echo: ["star", "#9a6bd8"],
  shadow: ["ghost", "#8b93a3"],
  track: ["compass", "#dfa63f"],
  edge1: ["sword", "#e05656"],
  edge2: ["sword", "#b23c3c"],
  wall1: ["cuirass", "#b7bec7"],
  wall2: ["cuirass", "#dfa63f"],
  font1: ["flask", "#5b8cff"],
  font2: ["flask", "#9a6bd8"],
  focus1: ["moon", "#9ecbff"],
  lungs1: ["plant", "#4cc07a"],
  path1: ["road", "#dfa63f"],
  scout1: ["bird", "#9ecbff"],
  haul1: ["pack", "#d8b45a"],
  pack1: ["bag", "#d8b45a"],
  camp1: ["tent", "#4cc07a"],
  app1: ["gold", "#d8b45a"],
  forage1: ["plant", "#4cc07a"],
  trollskin: ["shell", "#7fae74"],
  fireball: ["torch", "#e05656"],
  iceball: ["comet", "#7ad0ff"],
  teleport1: ["rift", "#9a6bd8"],
  firebreath: ["fang", "#ff9d5a"],
  necromancy: ["skull", "#9a6bd8"],
  night_vision: ["moon", "#9ecbff"],
  telepathy: ["star", "#c9a3ff"],
  sickle: ["plant", "#7fae74"],
  hammerblow: ["hammer", "#dfa63f"],
  shieldbash: ["cuirass", "#dfa63f"],
  salve: ["heal", "#7fe0a0"],
  coinshot: ["gold", "#d8b45a"],
  insight: ["comet", "#9ecbff"],
  sweep: ["dice", "#4cc07a"],
  decree: ["star", "#d8b45a"],
  sanctify: ["sun", "#ffe9a3"],
  pounce: ["fang", "#e05656"],
  rampage: ["sword", "#b23c3c"],
  howl: ["bird", "#9ecbff"],
  drill: ["cuirass", "#b7bec7"],
  plunder: ["gold", "#d8b45a"],
  trample: ["cow", "#b7a289"],
  wardtale: ["lantern", "#ffd76b"],
};
var SKILL_SHAPES = {
  strike: { shape: "single", reach: 1 },
  soulpalm: { shape: "single", reach: 1 },
  palm: { shape: "single", reach: 1 },
  smite: { shape: "single", reach: 1 },
  drain: { shape: "single", reach: 1 },
  venom: { shape: "single", reach: 1 },
  bolt: { shape: "single", reach: 4 },
  aim: { shape: "single", reach: 5 },
  flamewave: { shape: "line", reach: 4 },
  whirl: { shape: "adjacent", reach: 0 },
  guard: { shape: "self", reach: 0 },
  ward: { shape: "self", reach: 0 },
  meditate: { shape: "self", reach: 0 },
  calm: { shape: "self", reach: 0 },
  mend: { shape: "self", reach: 0 },
  echo: { shape: "self", reach: 0 },
  shadow: { shape: "self", reach: 0 },
  track: { shape: "self", reach: 0 },
  edge1: { shape: "single", reach: 1 },
  edge2: { shape: "single", reach: 1 },
  wall1: { shape: "self", reach: 0 },
  wall2: { shape: "self", reach: 0 },
  font1: { shape: "self", reach: 0 },
  font2: { shape: "self", reach: 0 },
  focus1: { shape: "self", reach: 0 },
  lungs1: { shape: "self", reach: 0 },
  path1: { shape: "self", reach: 0 },
  scout1: { shape: "self", reach: 0 },
  haul1: { shape: "self", reach: 0 },
  pack1: { shape: "self", reach: 0 },
  camp1: { shape: "self", reach: 0 },
  app1: { shape: "self", reach: 0 },
  forage1: { shape: "self", reach: 0 },
  fireball: { shape: "burst", reach: 5 },
  healart: { shape: "self", reach: 0 },
  iceball: { shape: "single", reach: 5 },
  teleport1: { shape: "teleport", reach: 8 },
  firebreath: { shape: "line", reach: 3 },
  necromancy: { shape: "self", reach: 0 },
  sickle: { shape: "single", reach: 1 },
  hammerblow: { shape: "single", reach: 1 },
  shieldbash: { shape: "single", reach: 1 },
  salve: { shape: "self", reach: 0 },
  coinshot: { shape: "single", reach: 4 },
  insight: { shape: "single", reach: 1 },
  sweep: { shape: "adjacent", reach: 0 },
  decree: { shape: "self", reach: 0 },
  sanctify: { shape: "self", reach: 0 },
  pounce: { shape: "single", reach: 1 },
  rampage: { shape: "single", reach: 1 },
  howl: { shape: "adjacent", reach: 0 },
  drill: { shape: "self", reach: 0 },
  plunder: { shape: "single", reach: 1 },
  trample: { shape: "single", reach: 1 },
  wardtale: { shape: "self", reach: 0 },
};
var PASSIVE_FX = {
  font: { mp: 4 },
  edge: { crit: 5 },
  trance: { mp: 3, dodge: 2 },
  ironframe: { hp: 8 },
  spiritbond: { mp: 3 },
};
var NEG_FX = {
  frail: { hp_mul: 0.88 },
  anemic: { mp_mul: 0.75 },
  clumsy: { dodge: -8 },
  coward: { atk_mul: 0.9 },
  winded: { stam_mul: 0.7 },
  cursed: { crit: -10 },
};
var TREE_ARTS = {
  edge1: {
    name: "Keen Strike",
    mp: 4,
    txt: "A measured blow with +35% crit chance.",
  },
  edge2: {
    name: "Deep Cut",
    mp: 5,
    txt: "A wounding strike that leaves the foe bleeding (3 turns).",
  },
  wall1: { name: "Brace", mp: 4, txt: "Defense +6 for 3 turns." },
  wall2: {
    name: "Last Stand",
    mp: 8,
    txt: "Below half HP: heal 20% and gain Defense +8 for 2 turns. Otherwise Defense +4 for 3 turns.",
  },
  font1: {
    name: "Draw Power",
    mp: 0,
    stam: 6,
    txt: "Trade 6 stamina for 6 MP.",
  },
  font2: {
    name: "Deep Draw",
    mp: 0,
    hp: 8,
    txt: "Pay 8 HP to restore 16 MP.",
  },
  focus1: {
    name: "Clear Mind",
    mp: 3,
    txt: "Cure poison and restore 4 MP.",
  },
  lungs1: {
    name: "Second Wind",
    mp: 4,
    txt: "Restore stamina to full.",
  },
  path1: {
    name: "Wayfare",
    mp: 3,
    txt: "Chart the land within 10 tiles from memory.",
  },
  scout1: {
    name: "Eagle Eye",
    mp: 5,
    txt: "Reveal 14 tiles around you and mark every hostile inside.",
  },
  haul1: {
    name: "Hauler's Focus",
    mp: 3,
    txt: "For 12 turns overload slows you far less.",
  },
  pack1: {
    name: "Vacuum Fold",
    mp: 3,
    txt: "For 12 turns your weight cap grows by 25%.",
  },
  camp1: {
    name: "Field Camp",
    mp: 0,
    stam: 12,
    txt: "Spend 12 stamina to patch wounds: heal 10% of max HP.",
  },
  app1: {
    name: "Appraise",
    mp: 2,
    txt: "Price everything you carry and everything underfoot.",
  },
  forage1: {
    name: "Forage",
    mp: 3,
    txt: "Search wild ground for something edible.",
  },
  fireball: {
    name: "Fireball",
    mp: 8,
    txt: "Scorch one spot and every foe beside it.",
  },
  healart: {
    name: "Healing Light",
    mp: 6,
    txt: "A warm light knits your wounds: heal 14 + INT (more per rank).",
  },
  iceball: {
    name: "Iceball",
    mp: 7,
    txt: "A freezing sphere that chills one foe and holds it in place.",
  },
  teleport1: {
    name: "Teleportation",
    mp: 9,
    txt: "Step through the veil to a tile within 8.",
  },
  firebreath: {
    name: "Fire Breath",
    mp: 8,
    stam: 5,
    txt: "A cone of flame through the three tiles ahead.",
  },
  necromancy: {
    name: "Necromancy",
    mp: 12,
    txt: "Raise a fresh corpse nearby as a skeleton ally.",
  },
};
var AUTO_HEAL_IDS = ["mend", "healart", "salve", "sanctify", "calm", "camp1"];
var AUTO_GUARD_IDS = ["wall1", "guard", "drill", "decree", "ward", "wall2", "wardtale"];
var AUTO_ATTACK_R1 = ["hammerblow", "edge2", "edge1", "pounce", "rampage", "strike", "sickle", "plunder", "trample", "shieldbash", "soulpalm", "smite", "insight", "drain", "venom"];
var AUTO_ATTACK_ADJ = ["sweep", "whirl", "howl"];
var AUTO_ATTACK_FAR = ["fireball", "iceball", "bolt", "flamewave", "firebreath", "coinshot"];

function skill_icon(id) {
  var hit = SKILL_ICON[id];
  if (hit) return hit;
  return ["arts", "#9a6bd8"];
}

function skill_shortcut_id(id) {
  return "sk_" + id;
}

function skill_bar_num(id) {
  var ids = shortcut_bar_list();
  var idx = ids.indexOf(skill_shortcut_id(id));
  if (idx < 0 || idx > 8) return 0;
  return idx + 1;
}

function tree_learn(id) {
  if (!STATE || STATE.phase != "play") return;
  var hero_ent = hero();
  var node = tree_node(id);
  if (!node) return;
  hero_ent.tree = hero_ent.tree || {};
  var cur = hero_ent.tree[id] || 0;
  if (cur >= (node.max || 1)) {
    notify("Already mastered.");
    return;
  }
  if ((hero_ent.skill_pts || 0) <= 0) {
    notify("No skill points left. Level up to earn more.");
    return;
  }
  if (node.req) {
    for (var idx = 0; idx < node.req.length; idx++) {
      if (!hero_ent.tree[node.req[idx]]) {
        var rq = tree_node(node.req[idx]);
        notify("Requires " + (rq ? rq.name : node.req[idx]) + " first.");
        return;
      }
    }
  }
  hero_ent.skill_pts--;
  hero_ent.tree[id] = cur + 1;
  log("Skill learned: " + node.name + " (rank " + hero_ent.tree[id] + ").", "good");
  var derived = calc_derived(hero_ent);
  if (hero_ent.hp > derived.hp_max) set_hp(derived.hp_max);
  if (hero_ent.mp > derived.mp_max) hero_ent.mp = derived.mp_max;
  refresh();
}

function passive_fx_for(hero_ent) {
  var out = { hp: 0, mp: 0, crit: 0, dodge: 0, def: 0, atk: 0, hp_mul: 1, mp_mul: 1, atk_mul: 1, stam_mul: 1 };
  var ids = [];
  var tmp_j = DATA.jobs && hero_ent.job ? DATA.jobs[hero_ent.job] : null;
  if (tmp_j && tmp_j.skill) ids.push(tmp_j.skill.id);
  (hero_ent.extra_passives || []).forEach((pid) => ids.push(pid));
  ids.forEach((pid) => {
    var tmp_f = PASSIVE_FX[pid];
    if (!tmp_f) return;
    for (var key in tmp_f) out[key] += tmp_f[key];
  });
  (hero_ent.neg_skills || []).forEach((nid) => {
    var tmp_n = NEG_FX[nid];
    if (!tmp_n) return;
    for (var key2 in tmp_n) {
      if (key2.indexOf("_mul") >= 0) out[key2] *= tmp_n[key2];
      else out[key2] += tmp_n[key2];
    }
  });
  return out;
}

function tree_art_ok(hero_ent, id) {
  var tmp_a = TREE_ARTS[id];
  if (!tmp_a) return true;
  if (hero_ent.mp < tmp_a.mp) return false;
  if (tmp_a.stam && (hero_ent.stam || 0) < tmp_a.stam) return false;
  if (tmp_a.hp && hero_ent.hp <= tmp_a.hp) return false;
  return true;
}

function skill_def(id) {
  var all = [];
  POOLS.classes.forEach((cc) => cc.skills.forEach((sk) => all.push(sk)));
  var tmp_f = all.find((text) => text.id == id);
  if (tmp_f) return tmp_f;
  var tmp_a = TREE_ARTS[id];
  if (tmp_a) return { id: id, name: tmp_a.name, mp: tmp_a.mp, txt: tmp_a.txt, art: 1 };
  return null;
}

function skill_shape(id) {
  var tmp_s = SKILL_SHAPES[id];
  if (tmp_s) return tmp_s;
  return { shape: "single", reach: 1 };
}

function art_missing(hero_ent, id) {
  var tmp_a = TREE_ARTS[id];
  if (!tmp_a) return "MP";
  if (hero_ent.mp < tmp_a.mp) return "MP";
  if (tmp_a.stam && (hero_ent.stam || 0) < tmp_a.stam) return "stamina";
  if (tmp_a.hp && hero_ent.hp <= tmp_a.hp) return "HP";
  return "MP";
}

function use_skill(id, pick) {
  if (!STATE || STATE.phase != "play") return;
  var hero_ent = hero();
  var sk = skill_def(id);
  if (!sk) return;
  if (TREE_ARTS[id]) {
    if (tree_rank(hero_ent, id) <= 0) {
      log("Art locked: learn " + sk.name + " in the skill tree first.", "warn");
      refresh();
      return;
    }
  } else if (hero_ent.skill_ids.indexOf(id) < 0) return;
  var derived = calc_derived(hero_ent);
  if (!tree_art_ok(hero_ent, id)) {
    log("Skill cast failed: not enough " + art_missing(hero_ent, id) + ".", "warn");
    refresh();
    return;
  }
  if (hero_ent.mp < sk.mp) {
    log("Skill cast failed: MP too low (need " + sk.mp + ").", "warn");
    refresh();
    return;
  }
  var sp = skill_shape(id);
  if (sp.shape == "self" || sp.shape == "adjacent") {
    cast_skill(id, null);
    return;
  }
  if (pick) {
    var tiles = tgt_tiles(id, pick.x, pick.y);
    if (!tiles) {
      notify("No valid target there — pick a highlighted tile, or Cancel.");
      refresh();
      return;
    }
    TGT = null;
    tgt_chip_hide();
    cast_skill(id, tiles);
    return;
  }
  tgt_begin(id);
}

function tgt_begin(id) {
  var sk = skill_def(id);
  if (!sk) return;
  var hero_ent = hero();
  if (!tree_art_ok(hero_ent, id)) {
    log("Skill cast failed: not enough " + art_missing(hero_ent, id) + ".", "warn");
    refresh();
    return;
  }
  if (hero_ent.mp < sk.mp) {
    log("Skill cast failed: MP too low (need " + sk.mp + ").", "warn");
    refresh();
    return;
  }
  var sp = skill_shape(id);
  stop_walk();
  TGT = { id: id, shape: sp.shape, reach: sp.reach };
  if (typeof UI !== "undefined" && UI.panel_open) close_modal();
  tgt_chip_show(id);
  notify(sk.name + ": pick a highlighted tile — Esc or Cancel aborts.");
  refresh();
}

function tgt_cancel() {
  TGT = null;
  tgt_chip_hide();
  notify("Targeting cancelled.");
  refresh();
}

function ranged_spot_block(wx, wy) {
  if (door_closed_at(wx, wy)) return true;
  var tmp_o = obj_at(wx, wy);
  if (tmp_o) {
    var tmp_d = DATA.objs[tmp_o.k];
    if (tmp_d && (tmp_d.block || tmp_d.solid)) return true;
  }
  var tile_ent = DATA.tile_idx[tile_at(wx, wy)];
  if (tile_ent && tile_ent.pass == 0 && !tile_ent.swim) return true;
  return false;
}

function tgt_tiles(id, wx, wy) {
  var hero_ent = hero();
  var sp = skill_shape(id);
  var dist_val = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
  if (dist_val > sp.reach) return null;
  if (sp.shape == "teleport") {
    if (!passable(wx, wy) || mob_at(wx, wy) || npc_at(wx, wy)) return null;
    return [[wx, wy]];
  }
  if (sp.reach <= 1) {
    if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) return null;
    if (sp.shape == "single") {
      if (!ent_any_at(wx, wy)) return null;
      return [[wx, wy]];
    }
  } else if (!attack_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy) && !ranged_spot_block(wx, wy)) return null;
  if (sp.shape == "single") {
    if (!ent_any_at(wx, wy) && !ranged_spot_block(wx, wy)) return null;
    return [[wx, wy]];
  }
  if (sp.shape == "line") {
    var dx = sgn(wx - hero_ent.pos.x),
      dy = sgn(wy - hero_ent.pos.y);
    if (!dx && !dy) return null;
    var out = [];
    for (var idx = 1; idx <= 3; idx++) out.push([hero_ent.pos.x + dx * idx, hero_ent.pos.y + dy * idx]);
    return out;
  }
  if (sp.shape == "burst") {
    var out2 = [];
    for (var oy = -1; oy <= 1; oy++)
      for (var ox = -1; ox <= 1; ox++) out2.push([wx + ox, wy + oy]);
    return out2;
  }
  return null;
}

function tgt_valid_tiles(id) {
  var hero_ent = hero();
  var sp = skill_shape(id);
  var out = [];
  var tmp_r = sp.reach;
  for (var dy = -tmp_r; dy <= tmp_r; dy++)
    for (var dx = -tmp_r; dx <= tmp_r; dx++) {
      if (!dx && !dy) continue;
      var wx = hero_ent.pos.x + dx,
        wy = hero_ent.pos.y + dy;
      if (sp.shape == "teleport") {
        if (passable(wx, wy) && !mob_at(wx, wy) && !npc_at(wx, wy)) out.push([wx, wy]);
        continue;
      }
      if (sp.reach > 1 && !attack_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy) && !ranged_spot_block(wx, wy)) continue;
      if (sp.reach <= 1 && !melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) continue;
      out.push([wx, wy]);
    }
  return out;
}

function tgt_hot_tiles(id) {
  var hero_ent = hero();
  var sp = skill_shape(id);
  var out = [];
  tgt_valid_tiles(id).forEach((tmp_t) => {
    if (ent_any_at(tmp_t[0], tmp_t[1]) || (sp.reach > 1 && ranged_spot_block(tmp_t[0], tmp_t[1]))) out.push(tmp_t);
  });
  return out;
}

function tgt_chip_show(id) {
  if (typeof document === "undefined") return;
  var old = document.getElementById("tgtchip");
  if (old) old.remove();
  var sk = skill_def(id);
  var bar = elv("div", "tgtchip");
  bar.id = "tgtchip";
  bar.appendChild(elv("span", null, (sk ? sk.name : id) + " — tap a highlighted tile"));
  var cx = elv("button", "pbtn", "Cancel");
  cx.onclick = () => tgt_cancel();
  bar.appendChild(cx);
  var elm = document.getElementById("game");
  if (elm) elm.appendChild(bar);
}

function tgt_chip_hide() {
  if (typeof document === "undefined") return;
  var old = document.getElementById("tgtchip");
  if (old) old.remove();
}

function reveal_rays(tmp_r) {
  var hero_ent = hero();
  var nr = 32;
  for (var idx = 0; idx < nr; idx++) {
    var tmp_a = (idx / nr) * Math.PI * 2;
    for (var tmp_t = 0.5; tmp_t <= tmp_r; tmp_t += 0.5)
      mark_vis(
        Math.round(hero_ent.pos.x + Math.cos(tmp_a) * tmp_t),
        Math.round(hero_ent.pos.y + Math.sin(tmp_a) * tmp_t),
      );
  }
}

function art_hit(target, dmg, txt) {
  target.hp -= dmg;
  log(txt + " " + target.name + " takes " + dmg + " damage.", "good");
  taunt_set(target, "player", hero().id);
  if (npc_at(target.x, target.y) === target) npc_player_aggro(target);
  ent_slain(target, "player");
}

function obj_or_tile_art_hit(wx, wy, dmg) {
  var block = shot_first_block(hero().pos.x, hero().pos.y, wx, wy);
  if (block && (block.x != wx || block.y != wy)) {
    if (block.kind == "ent") {
      art_hit(block.ent_at, dmg, "Art strike on " + block.ent_at.name + " in the way:");
      return;
    }
    shot_absorb(block, dmg, "player");
    return;
  }
  if (block && block.kind == "obj") {
    shot_absorb(block, dmg, "player");
    return;
  }
  tile_shot_hit(wx, wy, dmg);
}

function cast_tree_art(id, tiles, target) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  var tmp_a = TREE_ARTS[id];
  if (id == "edge1") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    var crit = chance((crit_chance_of(derived.crit, ent_dodge_rating(target)) + 35) / 100);
    var mul = 1;
    if (crit) mul = 2;
    art_hit(target, Math.max(1, Math.round(derived.atk * 1.4 * mul - target.def * 0.3)), "Art Keen Strike" + (crit ? " (critical)" : "") + ":");
  }
  if (id == "edge2") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    target.pois = { t: 3, d: 2 };
    art_hit(target, Math.max(1, Math.round(derived.atk * 1.1 - target.def * 0.2)), "Art Deep Cut:");
    log(target.name + " is bleeding (3 turns).");
  }
  if (id == "wall1") {
    hero_ent.buff.def = { v: 6, t: 3 };
    log("Art Brace: player DEF +6 for 3 turns.", "good");
  }
  if (id == "wall2") {
    if (hero_ent.hp < derived.hp_max * 0.5) {
      add_hp(Math.round(derived.hp_max * 0.2));
      hero_ent.buff.def = { v: 8, t: 2 };
      log("Art Last Stand: player heals and gains DEF +8 for 2 turns.", "good");
    } else {
      hero_ent.buff.def = { v: 4, t: 3 };
      log("Art Last Stand: player gains DEF +4 for 3 turns.", "good");
    }
  }
  if (id == "font1") {
    hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + 6);
    log("Art Draw Power: player MP +6, stamina -6.", "good");
  }
  if (id == "font2") {
    hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + 16);
    log("Art Deep Draw: player MP +16, HP -8.", "good");
  }
  if (id == "focus1") {
    hero_ent.poison = null;
    hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + 4);
    log("Art Clear Mind: poison cured, MP +4.", "good");
  }
  if (id == "lungs1") {
    hero_ent.stam = derived.stam_max;
    log("Art Second Wind: stamina restored.", "good");
  }
  if (id == "path1") {
    reveal_rays(10);
    log("Art Wayfare: the land within 10 tiles is charted.", "good");
  }
  if (id == "scout1") {
    reveal_rays(14);
    var cnt = 0;
    WORLD.mobs.forEach((mob_ent) => {
      if (mob_ent.hp > 0 && dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 14) {
        mob_ent.mark = 10;
        cnt++;
      }
    });
    log("Art Eagle Eye: area revealed, hostiles marked: " + cnt + ".", "good");
  }
  if (id == "haul1") {
    hero_ent.buff.haul = { t: 12 };
    log("Art Hauler's Focus: overload penalty reduced for 12 turns.", "good");
  }
  if (id == "pack1") {
    hero_ent.buff.pack = { t: 12 };
    log("Art Vacuum Fold: weight cap +25% for 12 turns.", "good");
  }
  if (id == "camp1") {
    add_hp(Math.max(1, Math.round(derived.hp_max * 0.1)));
    log("Art Field Camp: wounds patched, HP restored.", "good");
  }
  if (id == "app1") {
    var total = 0;
    hero_ent.bag.forEach((it) => (total += Math.round((it.price || 0) * eff_price())));
    var tmp_g = ground_at(hero_ent.pos.x, hero_ent.pos.y);
    var gt = "nothing on the ground";
    if (tmp_g && tmp_g.kind == "gold") gt = tmp_g.n + " gold on the ground";
    else if (tmp_g && tmp_g.it) gt = tmp_g.it.name + " on the ground (" + Math.round((tmp_g.it.price || 0) * eff_price()) + "g)";
    log("Art Appraise: pack worth " + total + "g. " + gt + ".");
  }
  if (id == "forage1") {
    var got = false;
    if (is_wild(hero_ent.pos.x, hero_ent.pos.y) && chance(0.45 + 0.15 * tree_rank(hero_ent, "forage1"))) {
      var it = gen_item(1, "use");
      if (add_item(it)) {
        log("Art Forage: found " + it.name + ".", "good");
        got = true;
      }
    }
    if (!got) log("Art Forage: this ground yields nothing.", "warn");
  }
  if (id == "fireball") {
    var burned = 0;
    (tiles || []).forEach((tmp_t) => {
      var tmp_m = ent_any_at(tmp_t[0], tmp_t[1]);
      if (!tmp_m) {
        if (ranged_spot_block(tmp_t[0], tmp_t[1])) {
          obj_or_tile_art_hit(tmp_t[0], tmp_t[1], Math.max(1, Math.round(derived.int * 1.1)));
          burned++;
        }
        return;
      }
      if (ent_civilian(tmp_m)) return;
      fx_attack(hero_ent.pos.x, hero_ent.pos.y, tmp_m.x, tmp_m.y, "shot", "#ff9d5a");
      art_hit(tmp_m, Math.max(1, Math.round(derived.int * 1.3 - tmp_m.def * 0.2)), "Art Fireball:");
      burned++;
    });
    if (!burned) log("Art Fireball: the blast scorches empty ground.", "sys");
  }
  if (id == "healart") {
    var amt = Math.max(1, Math.round(14 + derived.int * 1.1 + (tree_rank(hero_ent, "healart") - 1) * 8));
    add_hp(amt);
    AUD.play("heal");
    log("Art Healing Light: warmth floods your wounds — HP +" + numx(amt) + ".", "good");
  }
  if (id == "iceball") {
    if (target) {
      fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "shot", "#7ad0ff");
      art_hit(target, Math.max(1, Math.round(derived.int * 1.2 - target.def * 0.1)), "Art Iceball:");
      if (target.hp > 0) {
        target.stun = 1;
        log(target.name + " is frozen solid for 1 turn.", "good");
      }
    }
  }
  if (id == "firebreath") {
    var seared = 0;
    (tiles || []).forEach((tmp_t) => {
      var tmp_m2 = ent_any_at(tmp_t[0], tmp_t[1]);
      if (!tmp_m2) {
        if (ranged_spot_block(tmp_t[0], tmp_t[1])) {
          obj_or_tile_art_hit(tmp_t[0], tmp_t[1], Math.max(1, Math.round(derived.int * 0.8)));
          seared++;
        }
        return;
      }
      if (ent_civilian(tmp_m2)) return;
      fx_attack(hero_ent.pos.x, hero_ent.pos.y, tmp_m2.x, tmp_m2.y, "shot", "#ff9d5a");
      art_hit(tmp_m2, Math.max(1, Math.round((derived.atk * 0.6 + derived.int * 0.8) * (1 - 0.15 * seared))), "Art Fire Breath:");
      seared++;
    });
    if (!seared) log("Art Fire Breath: flame washes over bare tiles.", "sys");
  }
  if (id == "teleport1") {
    var spot = tiles && tiles.length ? { x: tiles[0][0], y: tiles[0][1] } : null;
    if (spot && passable(spot.x, spot.y) && !mob_at(spot.x, spot.y) && !npc_at(spot.x, spot.y)) {
      fx_hit_mark(hero_ent.pos.x, hero_ent.pos.y);
      hero_ent.pos = { x: spot.x, y: spot.y, z: hero_ent.pos.z || 0 };
      fov();
      fx_hit_mark(spot.x, spot.y);
      log("Art Teleportation: the world folds and you step through.", "good");
    } else log("Art Teleportation failed: the landing spot vanished.", "warn");
  }
  if (id == "necromancy") {
    var raised = necro_raise();
    if (raised) log("Art Necromancy: " + raised.name + " claws out of the corpse to serve you.", "good");
    else log("Art Necromancy failed: no corpse within 6 tiles to raise.", "warn");
  }
  return tmp_a;
}

function necro_raise() {
  var hero_ent = hero();
  var spot = null;
  for (var dy = -6; dy <= 6 && !spot; dy++)
    for (var dx = -6; dx <= 6 && !spot; dx++) {
      var tmp_g = ground_at(hero_ent.pos.x + dx, hero_ent.pos.y + dy);
      if (tmp_g && tmp_g.kind == "item" && tmp_g.it && /corpse/i.test(tmp_g.it.name || "")) spot = { x: hero_ent.pos.x + dx, y: hero_ent.pos.y + dy, g: tmp_g };
    }
  if (!spot) return null;
  var side = necro_free_tile(spot.x, spot.y);
  if (!side) return null;
  var gi = WORLD.ground.indexOf(spot.g);
  if (gi >= 0) WORLD.ground.splice(gi, 1);
  var skel = gen_mob(1, false);
  skel.name = "Skeleton";
  skel.fac = "player";
  skel.ally = 1;
  skel.atk = Math.max(3, Math.round(4 + danger_now() * 0.8));
  skel.def = 1;
  skel.x = side.x;
  skel.y = side.y;
  add_mob(skel);
  return skel;
}

function necro_free_tile(cx, cy) {
  var cand = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [-2, 0], [0, 2], [0, -2]];
  for (var idx = 0; idx < cand.length; idx++) {
    var nx = cx + cand[idx][0],
      ny = cy + cand[idx][1];
    if (passable(nx, ny) && !mob_at(nx, ny) && !npc_at(nx, ny)) return { x: nx, y: ny };
  }
  return null;
}

function allies_tick() {
  var hero_ent = hero();
  WORLD.mobs.forEach((ally) => {
    if (!ally.ally || ally.hp <= 0) return;
    var prey = null,
      pd = 9;
    WORLD.mobs.forEach((tmp_m) => {
      if (tmp_m == ally || tmp_m.hp <= 0 || tmp_m.ally) return;
      if (stance(tmp_m.fac, "player") >= 0) return;
      var prey_d = dist(ally.x, ally.y, tmp_m.x, tmp_m.y);
      if (prey_d < pd) {
        pd = prey_d;
        prey = tmp_m;
      }
    });
    if (!prey) return;
    if (pd <= 1) {
      var dmg = Math.max(1, Math.round((ally.atk || 3) * (0.8 + rnd() * 0.4) - prey.def * 0.3));
      fx_attack(ally.x, ally.y, prey.x, prey.y, "melee");
      prey.hp -= dmg;
      fx_dmg(prey.x, prey.y, dmg, "#c9a3ff");
      log("Skeleton ally strikes " + entx(prey.name) + " for " + numx(dmg) + ".", "sys");
      if (prey.hp <= 0) mob_die(prey, "your skeleton ally");
    } else if (pd <= 8) {
      step_toward(ally, prey);
    }
  });
  WORLD.mobs = WORLD.mobs.filter((tmp_m) => tmp_m.hp > 0 || tmp_m.ally != 1);
}

function cast_skill(id, tiles) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  var sk = skill_def(id);
  var sp = skill_shape(id);
  var target = null;
  AUD.play("cast", 0.5, 1);
  if (tiles && tiles.length) target = ent_any_at(tiles[0][0], tiles[0][1]);
  if (target && ent_civilian(target) && sp.reach <= 1) {
    log("You hold the " + sk.name + " — " + entx(target.name) + " is not hostile.", "sys");
    hero_ent.mp -= sk.mp;
    end_turn();
    refresh();
    return;
  }
  if (!target && tiles && tiles.length && sp.shape == "single" && sp.reach > 1) {
    var spot0 = { x: tiles[0][0], y: tiles[0][1] };
    var block0 = shot_first_block(hero_ent.pos.x, hero_ent.pos.y, spot0.x, spot0.y);
    var dm0 = Math.max(1, Math.round(derived.int * 1.1 + derived.atk * 0.5));
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, block0 ? block0.x : spot0.x, block0 ? block0.y : spot0.y, "shot", "#ffd76b");
    if (block0 && block0.kind == "ent") target = block0.ent_at;
    else {
      if (block0) shot_absorb(block0, dm0, "player");
      else log("Your " + sk.name + " flies past and breaks on nothing.", "sys");
      hero_ent.mp -= sk.mp;
      end_turn();
      if (typeof UI !== "undefined" && UI.panel_open) close_modal();
      refresh();
      return;
    }
  }
  var dmg;
  if (TREE_ARTS[id]) {
    cast_tree_art(id, tiles, target);
    hero_ent.mp -= sk.mp;
    if (sk.stam) hero_ent.stam = Math.max(0, hero_ent.stam - sk.stam);
    if (sk.hp) add_hp(-sk.hp);
    end_turn();
    if (typeof UI !== "undefined" && UI.panel_open) close_modal();
    refresh();
    return;
  }
  if (id == "strike") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.8 - target.def * 0.4));
    target.hp -= dmg;
    log("Skill Power Strike: " + entx(target.name) + " takes " + numx(dmg) + " damage.", "good");
  }
  if (id == "soulpalm") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.2));
    target.hp -= dmg;
    log("Skill Soul Palm (armor ignored): " + entx(target.name) + " takes " + numx(dmg) + " damage.", "good");
  }
  if (id == "palm") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.1 - target.def * 0.4));
    target.hp -= dmg;
    var tail = ".";
    if (chance(0.25)) {
      target.stun = 1;
      tail = ". Target stunned 1 turn.";
    }
    log("Skill Iron Palm: " + entx(target.name) + " takes " + numx(dmg) + " damage" + tail, "good");
  }
  if (id == "smite") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.int * 1.2 + derived.str * 0.5));
    target.hp -= dmg;
    log("Skill Smite: " + entx(target.name) + " takes " + numx(dmg) + " damage.", "good");
  }
  if (id == "venom") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 0.9));
    target.hp -= dmg;
    target.pois = { t: 4, d: 3 };
    log("Skill Venom Edge: " + entx(target.name) + " takes " + numx(dmg) + " damage and is poisoned (4 turns).", "good");
  }
  if (id == "drain") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.int * 1.1));
    target.hp -= dmg;
    add_hp(Math.round(dmg / 2));
    log("Skill Siphon: drained " + numx(dmg) + " damage from " + entx(target.name) + ". Player HP restored: " + Math.round(dmg / 2) + ".", "good");
  }
  if (id == "bolt") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "shot", "#7aa7ff");
    dmg = Math.max(1, Math.round(derived.int * 1.5));
    target.hp -= dmg;
    log("Skill Astral Bolt: " + entx(target.name) + " takes " + numx(dmg) + " damage.", "good");
  }
  if (id == "aim") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "shot", "#ffd76b");
    var crit = chance((crit_chance_of(derived.crit, ent_dodge_rating(target)) + 30) / 100);
    var mul = 1;
    if (crit) mul = 2;
    dmg = Math.max(1, Math.round(derived.atk * 1.3 * mul - target.def * 0.2));
    target.hp -= dmg;
    var tail2 = ".";
    if (crit) tail2 = " (critical hit).";
    log("Skill Precise Shot: " + entx(target.name) + " takes " + numx(dmg) + " damage" + tail2, "good");
  }
  if (id == "whirl") {
    var hits = 0;
    adj_hostile_ents().forEach((foe_ent) => {
      fx_attack(hero_ent.pos.x, hero_ent.pos.y, foe_ent.x, foe_ent.y, "melee");
      var wd = Math.max(1, Math.round(derived.atk * 1.15 - foe_ent.def * 0.3));
      foe_ent.hp -= wd;
      hits++;
      log("Skill Whirl: " + entx(foe_ent.name) + " takes " + numx(wd) + " damage.", "good");
      ent_slain(foe_ent, "player");
    });
    if (!hits) log("Skill Whirl: no hostile adjacent. Turn spent.", "warn");
  }
  if (id == "flamewave") {
    var hit2 = 0;
    tiles.forEach((tmp_t) => {
      var m2 = ent_any_at(tmp_t[0], tmp_t[1]);
      if (!m2) {
        if (ranged_spot_block(tmp_t[0], tmp_t[1])) {
          obj_or_tile_art_hit(tmp_t[0], tmp_t[1], Math.max(1, Math.round(derived.int * 0.9)));
          hit2++;
        }
        return;
      }
      if (ent_civilian(m2)) return;
      fx_attack(hero_ent.pos.x, hero_ent.pos.y, m2.x, m2.y, "shot", "#ff9d5a");
      var fd = Math.max(1, Math.round(derived.int * 1.2 - m2.def * 0.2));
      m2.hp -= fd;
      hit2++;
      log("Skill Flame Wave: " + entx(m2.name) + " takes " + numx(fd) + " damage.", "good");
      ent_slain(m2, "player");
    });
    if (!hit2) log("Skill Flame Wave: the wave hits nothing. Turn spent.", "warn");
  }
  if (id == "guard") {
    hero_ent.buff.def = { v: 4, t: 5 };
    log("Skill Guard Stance: player DEF +4 for 5 turns.", "good");
  }
  if (id == "ward") {
    hero_ent.buff.shield = { v: 12, t: 6 };
    log("Skill Mana Ward: player shield 12 damage for 6 turns.", "good");
  }
  if (id == "meditate") {
    hero_ent.buff.mp = { t: 5 };
    log("Skill Meditate: player MP +3 per turn for 5 turns.", "good");
  }
  if (id == "calm") {
    var hl = 10 + derived.int;
    add_hp(hl);
    log("Skill Inner Calm: player HP restored +" + hl + ".", "good");
  }
  if (id == "mend") {
    var hl2 = 18 + Math.round(derived.int * 1.5);
    add_hp(hl2);
    log("Skill Mend: player HP restored +" + hl2 + ".", "good");
  }
  if (id == "echo") {
    hero_ent.buff.echo = { t: 4 };
    log("Skill Echo Blade: spirit strikes adjacent hostile each turn for 4 turns.", "good");
  }
  if (id == "shadow") {
    for (var count = 0; count < 30; count++) {
      var nx = hero_ent.pos.x + roll(-3, 3),
        ny = hero_ent.pos.y + roll(-3, 3);
      if (walkable(nx, ny) && !mob_at(nx, ny)) {
        hero_ent.pos = { x: nx, y: ny, z: hero_ent.pos.z || 0 };
        fov();
        ensure_chunks();
        break;
      }
    }
    log("Skill Shadow Step: player moved to random nearby walkable tile.", "good");
  }
  if (id == "track") {
    var cnt = 0;
    WORLD.mobs.forEach((mob_ent) => {
      if (mob_ent.hp > 0 && dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 8) {
        mob_ent.mark = 10;
        cnt++;
      }
    });
    log("Skill Track Prey: hostiles marked in 8 tile range: " + cnt + ".");
  }
  if (id == "sickle") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.3 - target.def * 0.3));
    target.hp -= dmg;
    add_hp(2);
    log("Skill Sickle Sweep: " + entx(target.name) + " takes " + numx(dmg) + " damage, +2 HP harvested back.", "good");
  }
  if (id == "hammerblow") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.7 - target.def * 0.2));
    target.hp -= dmg;
    log("Skill Hammer Blow: " + entx(target.name) + " takes " + numx(dmg) + " damage. Armor meant little.", "good");
  }
  if (id == "shieldbash") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 0.8 + derived.def * 1.2));
    target.hp -= dmg;
    var tail3 = ".";
    if (chance(0.5)) {
      target.stun = 1;
      tail3 = " and is stunned 1 turn.";
    }
    log("Skill Shield Bash: " + entx(target.name) + " takes " + numx(dmg) + " damage" + tail3, "good");
  }
  if (id == "salve") {
    var salve_amt = 10 + Math.round(derived.int * 0.8);
    add_hp(salve_amt);
    log("Skill Field Salve: poultice applied, HP +" + salve_amt + ".", "good");
  }
  if (id == "coinshot") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "shot", "#d8b45a");
    dmg = Math.max(1, Math.round(derived.atk * 0.9 + hero_ent.stats.luk * 0.5));
    target.hp -= dmg;
    hero_ent.gold = Math.max(0, hero_ent.gold - 3);
    log("Skill Coin Fling: " + entx(target.name) + " takes " + numx(dmg) + " damage. 3 gold spent.", "good");
  }
  if (id == "insight") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.int * 1.4));
    target.hp -= dmg;
    log("Skill Insight (weakness read): " + entx(target.name) + " takes " + numx(dmg) + " damage.", "good");
  }
  if (id == "sweep") {
    var swept = 0;
    adj_hostile_ents().forEach((foe_ent2) => {
      fx_attack(hero_ent.pos.x, hero_ent.pos.y, foe_ent2.x, foe_ent2.y, "melee");
      var sd = Math.max(1, Math.round(derived.atk * 0.9 - foe_ent2.def * 0.3));
      foe_ent2.hp -= sd;
      swept++;
      log("Skill Quick Sweep: " + entx(foe_ent2.name) + " takes " + numx(sd) + " damage.", "good");
      ent_slain(foe_ent2, "player");
    });
    if (!swept) log("Skill Quick Sweep: no hostile adjacent. Turn spent.", "warn");
  }
  if (id == "decree") {
    hero_ent.buff.def = { v: 6, t: 4 };
    log("Skill Royal Decree: the crown word steadies you. DEF +6 for 4 turns.", "good");
  }
  if (id == "sanctify") {
    var hl3 = 12 + Math.round(derived.int * 1.2);
    add_hp(hl3);
    hero_ent.poison = null;
    log("Skill Sanctify: holy light mends " + numx(hl3) + " HP and burns out poison.", "good");
  }
  if (id == "pounce") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.5 - target.def * 0.3));
    target.hp -= dmg;
    var tail4 = ".";
    if (chance(0.3)) {
      target.stun = 1;
      tail4 = " and is stunned 1 turn.";
    }
    log("Skill Pounce: " + entx(target.name) + " takes " + numx(dmg) + " damage" + tail4, "good");
  }
  if (id == "rampage") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.6 - target.def * 0.2));
    target.hp -= dmg;
    hero_ent.hp = Math.max(1, hero_ent.hp - 2);
    log("Skill Rampage: " + entx(target.name) + " takes " + numx(dmg) + " damage. The wild swing costs 2 HP.", "good");
  }
  if (id == "howl") {
    var howled = 0;
    adj_hostile_ents().forEach((foe_ent3) => {
      fx_attack(hero_ent.pos.x, hero_ent.pos.y, foe_ent3.x, foe_ent3.y, "melee");
      var hd = Math.max(1, Math.round(derived.atk * 0.8 - foe_ent3.def * 0.3));
      foe_ent3.hp -= hd;
      foe_ent3.mark = 10;
      howled++;
      log("Skill Pack Howl: " + entx(foe_ent3.name) + " takes " + numx(hd) + " damage and is marked.", "good");
      ent_slain(foe_ent3, "player");
    });
    if (!howled) log("Skill Pack Howl: no hostile adjacent. Turn spent.", "warn");
  }
  if (id == "drill") {
    hero_ent.buff.def = { v: 5, t: 3 };
    log("Skill Formation Drill: the ranks hold. DEF +5 for 3 turns.", "good");
  }
  if (id == "plunder") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.2 - target.def * 0.3));
    target.hp -= dmg;
    var loot_g = roll(2, 6);
    hero_ent.gold += loot_g;
    log("Skill Plunder Strike: " + entx(target.name) + " takes " + numx(dmg) + " damage and drops " + loot_g + " gold.", "good");
  }
  if (id == "trample") {
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y, "melee");
    dmg = Math.max(1, Math.round(derived.atk * 1.1 - target.def * 0.3));
    target.hp -= dmg;
    var tail5 = ".";
    if (chance(0.2)) {
      target.stun = 1;
      tail5 = " and is stunned 1 turn.";
    }
    log("Skill Trample: " + entx(target.name) + " takes " + numx(dmg) + " damage" + tail5, "good");
  }
  if (id == "wardtale") {
    add_hp(8);
    hero_ent.buff.shield = { v: 6, t: 3 };
    log("Skill Warding Tale: the old story shields you. Shield 6 for 3 turns, HP +8.", "good");
  }
  hero_ent.mp -= sk.mp;
  if (target && target.hp > 0 && npc_at(target.x, target.y) === target) npc_player_aggro(target);
  if (target && target.hp <= 0) ent_slain(target, "player");
  end_turn();
  if (typeof UI !== "undefined" && UI.panel_open) close_modal();
  refresh();
}

function skill_auto_known(hero_ent, id) {
  if (hero_ent.skill_ids.indexOf(id) >= 0) return true;
  if (typeof TREE_ARTS != "undefined" && TREE_ARTS[id]) return tree_rank(hero_ent, id) > 0;
  return false;
}

function skill_auto_ready(hero_ent, id) {
  var sk = skill_def(id);
  if (!sk) return false;
  if (!skill_auto_known(hero_ent, id)) return false;
  if (!tree_art_ok(hero_ent, id)) return false;
  if (hero_ent.mp < (sk.mp || 0)) return false;
  return true;
}

function skill_auto_cast(id, tiles) {
  log("Auto-skill: " + (skill_def(id) ? skill_def(id).name : id) + ".", "sys");
  cast_skill(id, tiles);
  return true;
}

function skill_auto_tick() {
  if (!SET.act_auto || !STATE || STATE.phase != "play" || STATE.dying) return false;
  if (STATE.sleep) return false;
  if (typeof UI != "undefined" && UI.panel_open) return false;
  if (typeof TGT != "undefined" && TGT) return false;
  if (typeof SHOOT_TGT != "undefined" && SHOOT_TGT) return false;
  if (typeof THROW != "undefined" && THROW) return false;
  if (typeof BLD != "undefined" && BLD) return false;
  var hero_ent = hero();
  var derived = calc_derived(hero_ent);
  var foes = adj_hostile_ents().filter((auto_foe) => ent_hostile(auto_foe));
  if (hero_ent.hp < derived.hp_max * 0.45) {
    for (var hi = 0; hi < AUTO_HEAL_IDS.length; hi++) {
      if (!skill_auto_ready(hero_ent, AUTO_HEAL_IDS[hi])) continue;
      return skill_auto_cast(AUTO_HEAL_IDS[hi], null);
    }
  }
  if (foes.length) {
    var foe = foes[0];
    for (var ai = 0; ai < AUTO_ATTACK_R1.length; ai++) {
      var aid = AUTO_ATTACK_R1[ai];
      if (!skill_auto_ready(hero_ent, aid)) continue;
      if (skill_shape(aid).reach <= 1 && !melee_line(hero_ent.pos.x, hero_ent.pos.y, foe.x, foe.y)) continue;
      return skill_auto_cast(aid, [[foe.x, foe.y]]);
    }
    for (var aj = 0; aj < AUTO_ATTACK_ADJ.length; aj++) {
      if (!skill_auto_ready(hero_ent, AUTO_ATTACK_ADJ[aj])) continue;
      return skill_auto_cast(AUTO_ATTACK_ADJ[aj], null);
    }
    for (var fi = 0; fi < AUTO_ATTACK_FAR.length; fi++) {
      var fid = AUTO_ATTACK_FAR[fi];
      if (!skill_auto_ready(hero_ent, fid)) continue;
      var sp = skill_shape(fid);
      if (dist(foe.x, foe.y, hero_ent.pos.x, hero_ent.pos.y) > sp.reach) continue;
      var tiles_f = tgt_tiles(fid, foe.x, foe.y);
      if (!tiles_f) continue;
      return skill_auto_cast(fid, tiles_f);
    }
  }
  if (foes.length && !hero_ent.buff.def) {
    for (var gi = 0; gi < AUTO_GUARD_IDS.length; gi++) {
      var gid = AUTO_GUARD_IDS[gi];
      if (!skill_auto_ready(hero_ent, gid)) continue;
      var spg = TREE_ARTS[gid] || skill_def(gid);
      if (spg && spg.mp && hero_ent.mp < spg.mp * 3) continue;
      return skill_auto_cast(gid, null);
    }
  }
  return false;
}
