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
var NEED_ACT_AT = 40;
var NEED_SEEK_RAD = 12;
var NEED_MERCH_RAD = 16;
var NEED_TOWN_FLOOR = 20;
var GRAZE_CHARS = "gfhn";
var AGE_YEAR_TURNS = 2880;
var ILL_ROLL_TURNS = 720;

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
    return true;
  }
  if (needs_ent_eat_inv(ent)) return true;
  if (!chance(0.5)) return false;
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
  if (!best) return false;
  step_toward(ent, best);
  return true;
}

function needs_ent_town_id(ent) {
  return !!(ent.tn && ent.fac == "town");
}

function needs_ent_floor(ent) {
  if (needs_ent_town_id(ent)) return NEED_TOWN_FLOOR;
  if (ent.wander) return 0;
  return 25;
}

function water_char_at(wx, wy) {
  if (!chunk_ready(wx, wy)) return "";
  var ch = tile_at(wx, wy);
  if (ch == "W" || ch == "o" || ch == "w" || ch == "v") return ch;
  return "";
}

function needs_ent_drink_gain(ch) {
  if (ch == "W") return 60;
  if (ch == "v") return 40;
  return 35;
}

function needs_ent_drink_here(ent) {
  var best = "",
    best_gain = 0;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      var ch = water_char_at(ent.x + dx, ent.y + dy);
      if (!ch) continue;
      var gain = needs_ent_drink_gain(ch);
      if (gain > best_gain) {
        best_gain = gain;
        best = ch;
      }
    }
  if (!best || ent.hydr >= 95) return false;
  ent.hydr = Math.min(100, ent.hydr + best_gain);
  if (VIS.get(ent.x + "," + ent.y) && STATE.turn % 6 == 0)
    log(ent.name + (best == "W" ? " drinks from the well." : " drinks from the open water."), "sys");
  return true;
}

function needs_ent_scan_tile(ent, chars, rad) {
  var best = null;
  for (var tmp_r = 1; tmp_r <= rad; tmp_r++) {
    for (var dy = -tmp_r; dy <= tmp_r; dy++)
      for (var dx = -tmp_r; dx <= tmp_r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != tmp_r) continue;
        var tx = ent.x + dx,
          ty = ent.y + dy;
        if (!chunk_ready(tx, ty)) continue;
        if (chars.indexOf(tile_at(tx, ty)) < 0) continue;
        if (!best) best = { x: tx, y: ty };
      }
    if (best) break;
  }
  return best;
}

function needs_ent_seek_water(ent) {
  var spot = needs_ent_scan_tile(ent, "Wovw", NEED_SEEK_RAD);
  if (!spot) return false;
  step_toward(ent, spot);
  return true;
}

function needs_ent_graze(ent) {
  if (!chunk_ready(ent.x, ent.y)) return false;
  var here = tile_at(ent.x, ent.y);
  if (GRAZE_CHARS.indexOf(here) >= 0) {
    ent.feed = Math.min(100, ent.feed + 26);
    ent.hydr = Math.min(100, ent.hydr + 8);
    if (VIS.get(ent.x + "," + ent.y) && chance(0.3))
      log(ent.name + " grazes on the " + (DATA.tile_idx[here] ? DATA.tile_idx[here].name : "grass") + ".", "sys");
    return true;
  }
  var spot = needs_ent_scan_tile(ent, GRAZE_CHARS, 6);
  if (!spot) return false;
  step_toward(ent, spot);
  return true;
}

function needs_ent_hunt(mob_ent) {
  if (mob_ent.mark > 0) return false;
  var best = null,
    bd = 99999;
  var rad = Math.max(6, mob_sight(mob_ent));
  WORLD.mobs.forEach((prey_ent) => {
    if (prey_ent === mob_ent || prey_ent.hp <= 0 || !prey_ent.prey) return;
    var dv = dist(prey_ent.x, prey_ent.y, mob_ent.x, mob_ent.y);
    if (dv > rad || dv >= bd) return;
    bd = dv;
    best = prey_ent;
  });
  if (!best) return false;
  if (bd > 1) {
    step_toward(mob_ent, best);
    return true;
  }
  var bite = Math.max(3, Math.round((mob_ent.atk || 2) * 0.7));
  best.hp -= bite;
  if (best.hp <= 0) {
    mob_die(best, mob_ent.name);
    mob_ent.feed = Math.min(100, mob_ent.feed + 65);
    mob_ent.hydr = Math.min(100, mob_ent.hydr + 15);
    if (VIS.get(mob_ent.x + "," + mob_ent.y)) log(mob_ent.name + " eats its fill.", "sys");
  } else if (VIS.get(best.x + "," + best.y))
    log(mob_ent.name + " hunts " + best.name + " (" + best.hp + "/" + best.hp_max + " HP).", "sys");
  return true;
}

function needs_ent_food_merchant(ent) {
  var best = null,
    bd = 99999;
  WORLD.npcs.forEach((shop_ent) => {
    if (shop_ent === ent) return;
    if (shop_ent.hp != null && shop_ent.hp <= 0) return;
    if (shop_ent.role != "grocer") return;
    if (!shop_ent.stock || !shop_ent.stock.length) return;
    var has_food = false;
    shop_ent.stock.forEach((it) => {
      if (!has_food && it && is_food(it) && !it.sold_t && (it.n || 0) > 0) has_food = true;
    });
    if (!has_food) return;
    var dv = dist(shop_ent.x, shop_ent.y, ent.x, ent.y);
    if (dv > NEED_MERCH_RAD || dv >= bd) return;
    bd = dv;
    best = shop_ent;
  });
  return best;
}

function needs_ent_buy_food(ent) {
  if ((ent.gold || 0) < 3) return false;
  var shop_ent = needs_ent_food_merchant(ent);
  if (!shop_ent) return false;
  if (dist(shop_ent.x, shop_ent.y, ent.x, ent.y) > 1) {
    step_toward(ent, shop_ent);
    return true;
  }
  var pick_row = null;
  shop_ent.stock.forEach((it) => {
    if (!it || it.sold_t || (it.n || 0) <= 0 || !is_food(it)) return;
    if (it.feed > 0) {
      if (!pick_row || (pick_row.feed || 0) <= 0 || it.feed > pick_row.feed) pick_row = it;
      return;
    }
    if (!pick_row && (it.hydr || 0) > 0) pick_row = it;
  });
  if (!pick_row) return false;
  var price = Math.max(2, Math.round(pick_row.price || 5));
  if ((ent.gold || 0) < price) return false;
  var unit = clone(pick_row);
  unit.n = 1;
  stack_kg(unit);
  ent.gold -= price;
  shop_ent.gold = (shop_ent.gold || 0) + price;
  if ((pick_row.n || 1) > 1) {
    pick_row.n--;
    stack_kg(pick_row);
  } else pick_row.sold_t = STATE.turn + (pick_row.cd || 180);
  ent.inv.push(unit);
  if (VIS.get(ent.x + "," + ent.y))
    log(ent.name + " buys " + itx(unit.name) + " from " + shop_ent.name + " for " + price + " gold.", "sys");
  return true;
}

function needs_ent_survive(ent, is_mob, is_town) {
  var hungry = ent.feed < NEED_ACT_AT;
  var thirsty = ent.hydr < NEED_ACT_AT;
  if (!hungry && !thirsty) return false;
  if (thirsty && (!hungry || ent.hydr <= ent.feed)) {
    if (needs_ent_drink_here(ent)) return true;
    if (needs_ent_seek_water(ent)) return true;
  }
  if (hungry) {
    if (needs_ent_eat_inv(ent)) return true;
    if (is_town && needs_ent_buy_food(ent)) return true;
    if (is_mob) {
      if (ent.prey) {
        if (needs_ent_graze(ent)) return true;
      } else if (!ent.calm && needs_ent_hunt(ent)) return true;
    }
    if (needs_ent_seek_food(ent)) return true;
  }
  if (thirsty) {
    if (needs_ent_drink_here(ent)) return true;
    if (needs_ent_seek_water(ent)) return true;
  }
  return false;
}

function needs_entities_tick() {
  var hero_ent = hero();
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0 || dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    if (WORLD.mobs.indexOf(mob_ent) < 0) return;
    needs_ent_init(mob_ent);
    mob_ent.feed = Math.max(0, mob_ent.feed - NEED_RATE_FEED / 2);
    mob_ent.hydr = Math.max(0, mob_ent.hydr - NEED_RATE_HYDR / 2);
    if (needs_ent_drip(mob_ent, 2) && VIS.get(mob_ent.x + "," + mob_ent.y))
      log(mob_ent.name + " weakens from hunger or thirst.", "warn");
    if (mob_ent.feed < NEED_ACT_AT || mob_ent.hydr < NEED_ACT_AT)
      needs_ent_survive(mob_ent, true, false);
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
    needs_ent_init(npc_ent);
    var rate = npc_ent.wander ? 0.5 : 0.25;
    npc_ent.feed = Math.max(needs_ent_floor(npc_ent), npc_ent.feed - NEED_RATE_FEED * rate);
    npc_ent.hydr = Math.max(needs_ent_floor(npc_ent), npc_ent.hydr - NEED_RATE_HYDR * rate);
    if (needs_ent_drip(npc_ent, 2) && VIS.get(npc_ent.x + "," + npc_ent.y))
      log(npc_ent.name + " weakens from hunger or thirst.", "warn");
    if (npc_ent.wander && (npc_ent.feed < NEED_ACT_AT || npc_ent.hydr < NEED_ACT_AT) && chance(0.5))
      needs_ent_survive(npc_ent, false, needs_ent_town_id(npc_ent));
    ent_sleep_heal_tick(npc_ent);
  });
}

function ent_hostile_near(npc_ent, rad) {
  var hero_ent = hero();
  var found = false;
  WORLD.mobs.forEach((mob_ent) => {
    if (found || mob_ent.hp <= 0) return;
    if (dist(mob_ent.x, mob_ent.y, npc_ent.x, npc_ent.y) > rad) return;
    if (stance(mob_ent.fac, "player") < 0 || mob_ent.player_aggressor) found = true;
  });
  return found;
}

function ent_sleep_heal_tick(npc_ent) {
  if (!npc_ent.anchor || npc_ent.adv || npc_ent.child) return false;
  if (npc_ent.fac != "town") return false;
  if (npc_ent.hp == null || npc_ent.hp_max == null || npc_ent.hp >= npc_ent.hp_max * 0.4) return false;
  if (ent_hostile_near(npc_ent, 6)) return false;
  var home = npc_ent.anchor;
  if (dist(npc_ent.x, npc_ent.y, home.x, home.y) > 1) {
    if (chance(0.5)) step_toward(npc_ent, home);
    return true;
  }
  var heal = 1 + Math.round(npc_ent.hp_max * 0.04);
  npc_ent.hp = Math.min(npc_ent.hp_max, npc_ent.hp + heal);
  if (VIS.get(npc_ent.x + "," + npc_ent.y) && STATE.turn % 8 == 0)
    log(npc_ent.name + " rests at home to mend wounds.", "sys");
  return true;
}

function ent_chest_stow_tick(npc_ent) {
  if (!npc_ent.chest_key || !STATE.chest_store) return;
  var key_body = npc_ent.chest_key;
  var ci = key_body.indexOf(":");
  if (ci >= 0) {
    if (+key_body.slice(0, ci) != (WORLD.z || 0)) return;
    key_body = key_body.slice(ci + 1);
  }
  var op = key_body.split(",");
  var cx2 = +op[0],
    cy2 = +op[1];
  if (!isFinite(cx2) || !isFinite(cy2)) return;
  if (dist(npc_ent.x, npc_ent.y, cx2, cy2) > 6) return;
  var store = STATE.chest_store[npc_ent.chest_key];
  if (store && npc_ent.inv && npc_ent.inv.length) {
    var stowed = 0;
    var keep = [];
    npc_ent.inv.forEach((it) => {
      if (!it) return;
      if (is_food(it) || store.length >= 14) {
        keep.push(it);
        return;
      }
      store.push(it);
      stowed++;
    });
    if (stowed) {
      npc_ent.inv = keep;
      if (VIS.get(npc_ent.x + "," + npc_ent.y))
        log(npc_ent.name + " stows finds in the chest at home.", "sys");
    }
  }
  var picked = 0;
  WORLD.ground.forEach((tmp_g) => {
    if (!tmp_g || tmp_g.kind != "item" || !tmp_g.it) return;
    if (tmp_g.it.loot_of != npc_ent.id) return;
    if (dist(tmp_g.x, tmp_g.y, npc_ent.x, npc_ent.y) > 3) return;
    if (store && store.length < 14) {
      store.push(tmp_g.it);
      WORLD.ground = WORLD.ground.filter((tmp_g2) => tmp_g2 !== tmp_g);
      picked++;
    }
  });
  if (picked && VIS.get(npc_ent.x + "," + npc_ent.y))
    log(npc_ent.name + " gathers their dropped loot and locks it away.", "sys");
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
