var NEED_RATE_FEED = 0.04;
var NEED_RATE_HYDR = 0.08;
var NEED_EAT_AT = 55;
var REGEN_HP_EVERY = 6;
var REGEN_MP_EVERY = 10;
var REGEN_HP_FEED = 0.5;
var REGEN_HP_HYDR = 0.25;
var REGEN_MP_FEED = 0.4;
var REGEN_MP_HYDR = 0.2;
var REGEN_STAM_FEED = 0.12;
var REGEN_STAM_HYDR = 0.05;
function need_dial() {
  if (!STATE || !STATE.dials || !STATE.dials.need) return 1;
  return STATE.dials.need;
}
function needs_starving(hero_ent) {
  return hero_ent.feed <= 10 || hero_ent.hydr <= 10;
}
function needs_pay(hero_ent, feed, hydr) {
  hero_ent.feed = Math.max(0, hero_ent.feed - feed);
  hero_ent.hydr = Math.max(0, hero_ent.hydr - hydr);
}
function needs_regen_tick() {
  var hero_ent = hero();
  var derived = calc_derived(hero_ent);
  var starve = needs_starving(hero_ent);
  var swim = is_swim(hero_ent.pos.x, hero_ent.pos.y);
  if (swim) {
    if (hero_ent.stam < derived.stam_max && !starve) {
      hero_ent.stam = Math.min(derived.stam_max, hero_ent.stam + 1);
      needs_pay(hero_ent, REGEN_STAM_FEED * 1.5, REGEN_STAM_HYDR * 1.5);
    }
  } else {
    var regen = 4;
    if (starve) regen = 2;
    if (hero_ent.stam < derived.stam_max) {
      hero_ent.stam = Math.min(derived.stam_max, hero_ent.stam + regen);
      if (!starve) needs_pay(hero_ent, REGEN_STAM_FEED, REGEN_STAM_HYDR);
    }
  }
  if (hero_ent.buff.mp && hero_ent.mp < derived.mp_max) hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + 3);
  if (tree_rank(hero_ent, "focus1") && hero_ent.mp < derived.mp_max) hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + 1);
  if (!starve && hero_ent.hp > 0 && hero_ent.hp < derived.hp_max && STATE.turn % REGEN_HP_EVERY == 0) {
    set_hp(hero_ent.hp + 1);
    needs_pay(hero_ent, REGEN_HP_FEED, REGEN_HP_HYDR);
  }
  if (tree_rank(hero_ent, "trollskin") > 0 && !starve && hero_ent.hp > 0 && hero_ent.hp < derived.hp_max) {
    set_hp(hero_ent.hp + 1);
    needs_pay(hero_ent, 0.06, 0.03);
  }
  if (!starve && hero_ent.mp < derived.mp_max && STATE.turn % REGEN_MP_EVERY == 0) {
    hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + 1);
    needs_pay(hero_ent, REGEN_MP_FEED, REGEN_MP_HYDR);
  }
}
function is_food(it) {
  return it && (it.feed > 0 || it.hydr > 0) && !it.dmg && !it.esc;
}
function food_verb(it) {
  if (it.feed > 0 && it.hydr > 0) return "eat and drink";
  if (it.hydr > 0) return "drink";
  return "eat";
}
function needs_milestone(val, old_m) {
  var tmp_m = 100;
  if (val < 10) tmp_m = 10;
  else if (val < 25) tmp_m = 25;
  else if (val < 50) tmp_m = 50;
  if (val >= 55) return 100;
  if (tmp_m < old_m) return tmp_m;
  return old_m;
}
function needs_warn(hero_ent, key, lines) {
  var tmp_v = hero_ent[key];
  var wm = hero_ent["warn_" + key];
  if (wm == null) wm = 100;
  var tmp_m = needs_milestone(tmp_v, wm);
  if (tmp_m != wm) {
    hero_ent["warn_" + key] = tmp_m;
    if (lines[tmp_m]) log(lines[tmp_m], tmp_m <= 25 ? "bad" : "warn");
  }
  if (tmp_v >= 55 && wm != 100) hero_ent["warn_" + key] = 100;
}
function auto_eat_drink() {
  var hero_ent = hero();
  if (!SET.auto_eat) return;
  var need_food = hero_ent.feed <= NEED_EAT_AT;
  var need_drink = hero_ent.hydr <= NEED_EAT_AT;
  if (!need_food && !need_drink) return;
  var pick_food = need_food && (!need_drink || hero_ent.feed <= hero_ent.hydr);
  var best = null;
  hero_ent.bag.forEach((it) => {
    if (!is_food(it)) return;
    var val = pick_food ? it.feed : it.hydr;
    if (val <= 0) return;
    if (!best || val > best[pick_food ? "feed" : "hydr"]) best = it;
  });
  if (!best) return;
  hero_ent.feed = Math.min(100, hero_ent.feed + (best.feed || 0));
  hero_ent.hydr = Math.min(100, hero_ent.hydr + (best.hydr || 0));
  var live_i = hero_ent.bag.indexOf(best);
  if (live_i < 0) return;
  if ((best.n || 0) > 1) {
    best.n--;
    stack_kg(best);
  } else hero_ent.bag.splice(live_i, 1);
  log(
    "Auto " +
      food_verb(best) +
      ": " +
      itx(best.name) +
      " (hunger " +
      Math.round(hero_ent.feed) +
      ", thirst " +
      Math.round(hero_ent.hydr) +
      ").",
    "good",
  );
}
function needs_hero_tick() {
  var hero_ent = hero();
  var dial = need_dial();
  if (STATE.sleep) dial *= 0.5;
  hero_ent.feed = Math.max(0, (hero_ent.feed == null ? 90 : hero_ent.feed) - NEED_RATE_FEED * dial);
  hero_ent.hydr = Math.max(0, (hero_ent.hydr == null ? 90 : hero_ent.hydr) - NEED_RATE_HYDR * dial);
  needs_warn(hero_ent, "feed", {
    50: "You are getting hungry.",
    25: "You are very hungry — find food soon.",
    10: "You are famished. Starvation will wear you down.",
  });
  needs_warn(hero_ent, "hydr", {
    50: "Your throat is dry.",
    25: "You are very thirsty — drink soon.",
    10: "You are parched. Deprivation will wear you down.",
  });
  auto_eat_drink();
  if (hero_ent.feed <= 0 && STATE.turn % clamp(Math.round(20 / Math.max(0.5, dial)), 6, 40) == 0 && hero_ent.hp > 3) {
    hero_cause("Starved to death.");
    add_hp(-1, "Hunger gnaws at you: 1 damage.");
  }
  if (hero_ent.hydr <= 0 && STATE.turn % clamp(Math.round(12 / Math.max(0.5, dial)), 4, 24) == 0 && hero_ent.hp > 3) {
    hero_cause("Died of thirst.");
    add_hp(-1, "Thirst saps you: 1 damage.");
  }
}
function needs_ent_init(ent) {
  if (ent.feed == null) ent.feed = 55 + (hash("n" + ent.id) % 46);
  if (ent.hydr == null) ent.hydr = 55 + (hash("d" + ent.id) % 46);
}
function needs_ent_drip(ent, floor_hp) {
  var hurt = false;
  if (ent.feed <= 0 && STATE.turn % 24 == 0 && ent.hp > floor_hp) {
    ent.hp -= 1;
    hurt = true;
  }
  if (ent.hydr <= 0 && STATE.turn % 14 == 0 && ent.hp > floor_hp) {
    ent.hp -= 1;
    hurt = true;
  }
  return hurt;
}
function needs_ent_eat_inv(ent) {
  if (!ent.inv || !ent.inv.length) return false;
  var idx = ent.inv.findIndex((it) => is_food(it));
  if (idx < 0) return false;
  var it = ent.inv[idx];
  ent.feed = Math.min(100, ent.feed + ((it && it.feed) || 40));
  ent.hydr = Math.min(100, ent.hydr + ((it && it.hydr) || 20));
  if ((it.n || 0) > 1) {
    it.n--;
    ammo_kg(it);
  } else ent.inv.splice(idx, 1);
  if (VIS.get(ent.x + "," + ent.y))
    log(ent.name + " eats " + ((it && it.name) || "rations") + " from their pack.");
  return true;
}
function needs_ent_seek_food(ent) {
  var here = WORLD.ground.find(
    (tmp_g) =>
      tmp_g.x == ent.x &&
      tmp_g.y == ent.y &&
      (tmp_g.kind == "plant" || (tmp_g.kind == "item" && is_food(tmp_g.it))),
  );
  if (here) {
    var it = here.it;
    ent.feed = Math.min(100, ent.feed + ((it && it.feed) || 40));
    ent.hydr = Math.min(100, ent.hydr + ((it && it.hydr) || 20));
    WORLD.ground = WORLD.ground.filter((g2) => g2 !== here);
    if (VIS.get(ent.x + "," + ent.y))
      log(ent.name + " eats " + ((it && it.name) || "wild food") + ".");
    return;
  }
  if (needs_ent_eat_inv(ent)) return;
  if (!chance(0.5)) return;
  var piles = WORLD.ground.filter(
    (tmp_g) =>
      tmp_g.kind == "plant" ||
      (tmp_g.kind == "item" && is_food(tmp_g.it)),
  );
  var best = null,
    bd = 7;
  piles.forEach((tmp_g) => {
    var dist_val = dist(tmp_g.x, tmp_g.y, ent.x, ent.y);
    if (dist_val < bd) {
      bd = dist_val;
      best = tmp_g;
    }
  });
  if (!best) return;
  step_toward(ent, best);
}
function needs_entities_tick() {
  var hero_ent = hero();
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0 || dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    needs_ent_init(mob_ent);
    mob_ent.feed = Math.max(0, mob_ent.feed - NEED_RATE_FEED / 2);
    mob_ent.hydr = Math.max(0, mob_ent.hydr - NEED_RATE_HYDR / 2);
    if (needs_ent_drip(mob_ent, 2) && VIS.get(mob_ent.x + "," + mob_ent.y))
      log(mob_ent.name + " weakens from hunger or thirst.", "warn");
    if ((mob_ent.feed < 30 || mob_ent.hydr < 30) && !mob_ent.calm) needs_ent_seek_food(mob_ent);
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    needs_ent_init(npc_ent);
    var rate = npc_ent.wander ? 0.5 : 0.25;
    npc_ent.feed = Math.max(npc_ent.wander ? 0 : 25, npc_ent.feed - NEED_RATE_FEED * rate);
    npc_ent.hydr = Math.max(npc_ent.wander ? 0 : 25, npc_ent.hydr - NEED_RATE_HYDR * rate);
    if (needs_ent_drip(npc_ent, 2) && VIS.get(npc_ent.x + "," + npc_ent.y))
      log(npc_ent.name + " weakens from hunger or thirst.", "warn");
    if (npc_ent.wander && (npc_ent.feed < 30 || npc_ent.hydr < 30) && chance(0.5))
      needs_ent_seek_food(npc_ent);
  });
}
function aid_rel_bump(ent) {
  if (!ent || !ent.id) return;
  var last = ent.aid_t == null ? -9999 : ent.aid_t;
  if (STATE.turn - last < 40) return;
  ent.aid_t = STATE.turn;
  STATE.npc_rel[ent.id] = Math.min(5, (STATE.npc_rel[ent.id] || 0) + 1);
  if (STATE.met[ent.id] || ent.name)
    log(ent.name + " fights beside you — bond grows (+1).", "good");
}
function npc_rel_of(id) {
  return STATE.npc_rel[id] || 0;
}
var AGE_YEAR_TURNS = 2880;
var ILL_ROLL_TURNS = 720;
function ent_age_init(ent) {
  if (ent.age != null) return;
  if (ent.child) {
    ent.age = 4 + (hash("ca" + ent.id) % 9);
    return;
  }
  ent.age = 18 + (hash("ag" + ent.id) % 50);
}
function ent_lifespan_init(ent) {
  if (ent.lifespan != null) return;
  ent.lifespan = 70 + (hash("lf" + ent.id) % 31);
}
function age_death(ent, kind) {
  if (kind == "hero") {
    log("Your years catch up with you.", "bad", "player");
    hero_cause("Died of old age.");
    set_hp(0);
    return;
  }
  if (kind == "npc") {
    log(ent.name + " dies of old age.", "warn");
    npc_die(ent, "old age");
    return;
  }
  log(ent.name + " dies of old age.", "warn");
  mob_die(ent, "old age");
}
function age_ent_year(ent, kind) {
  ent_age_init(ent);
  ent_lifespan_init(ent);
  if (ent.child && ent.age >= 16) ent.age = 4 + (hash("cy" + ent.id) % 9);
  ent.age++;
  if (ent.child && ent.age >= 16) {
    ent.child = 0;
    var grown = (ent.hp_max || 6) + 2;
    ent.hp_max = grown;
    ent.hp = Math.min(grown, (ent.hp || 0) + 2);
    if (VIS.get(ent.x + "," + ent.y)) log(ent.name + " has grown into an adult.", "sys");
  }
  if (ent.age >= ent.lifespan) age_death(ent, kind);
}
function needs_age_tick() {
  var hero_ent = hero();
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    age_ent_year(mob_ent, "mob");
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    age_ent_year(npc_ent, "npc");
  });
  age_ent_year(hero_ent, "hero");
}
function ill_chance_for(age_years) {
  var safe_age = 30;
  if (age_years != null) safe_age = age_years;
  if (safe_age >= 85) return 0.06;
  if (safe_age >= 70) return 0.025;
  if (safe_age >= 50) return 0.008;
  return 0.002;
}
function ill_roll_ent(ent, is_hero) {
  if (ent.ill) return;
  if (ent.hp != null && ent.hp <= 0) return;
  ent_age_init(ent);
  if (!chance(ill_chance_for(ent.age))) return;
  var sev = 200 + (hash("il" + ent.id) % 200);
  if (ent.age >= 85) sev = 500 + (hash("il" + ent.id) % 300);
  ent.ill = sev;
  if (is_hero) log("A fever takes hold. You feel ill for about " + sev + " turns. Rest, or pay a healer.", "bad");
  else if (VIS.get(ent.x + "," + ent.y)) log(ent.name + " looks ill.", "warn");
}
function needs_ill_roll_tick() {
  var hero_ent = hero();
  ill_roll_ent(hero_ent, true);
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    ill_roll_ent(mob_ent, false);
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    ill_roll_ent(npc_ent, false);
  });
}
function ill_drip_ent(ent, is_hero) {
  if (!ent.ill) return;
  ent_age_init(ent);
  var step = 25;
  if (ent.age >= 85) step = 8;
  if (ent.ill % step == 0) {
    if (is_hero) {
      if (hero().hp > 0) {
        hero_cause("Died of fever.");
        add_hp(-1, "The illness wears you down: 1 damage.");
      }
    } else if (ent.hp > 1) {
      ent.hp -= 1;
      if (VIS.get(ent.x + "," + ent.y) && chance(0.25)) log(ent.name + " coughs, feverish.", "warn");
    }
  }
  ent.ill--;
  if (ent.ill <= 0) {
    ent.ill = 0;
    if (is_hero) log("The illness passes.", "good");
    else if (VIS.get(ent.x + "," + ent.y)) log(ent.name + " shakes off the illness.", "good");
  }
}
function needs_ill_drip_tick() {
  var hero_ent = hero();
  ill_drip_ent(hero_ent, true);
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    ill_drip_ent(mob_ent, false);
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    ill_drip_ent(npc_ent, false);
  });
}
function cure_ill(ent) {
  if (!ent || !ent.ill) return false;
  ent.ill = 0;
  if (ent.id == hero().id) log("The fever breaks. You are well again.", "good");
  else if (VIS.get(ent.x + "," + ent.y)) log(ent.name + " recovers from the illness.", "good");
  return true;
}
