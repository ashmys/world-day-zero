function adj_npc() {
  var hero_ent = hero();
  for (var wy = hero_ent.pos.y - 1; wy <= hero_ent.pos.y + 1; wy++)
    for (var wx = hero_ent.pos.x - 1; wx <= hero_ent.pos.x + 1; wx++) {
      var npc_ent = npc_at(wx, wy);
      if (npc_ent) return npc_ent;
    }
  return null;
}

function tile_fx(wx, wy) {
  var tile_ent = DATA.tile_idx[tile_at(wx, wy)],
    hz = 1;
  STATE.twists.forEach((tw) => {
    if (tw.fx && tw.fx.hazard) hz += tw.fx.hazard;
  });
  if (tile_ent.fx == "marsh" && chance(0.1 * hz)) {
    hero().poison = { t: 3, d: 2 };
    log("Hazard marsh: player poisoned (3 turns, 2 dmg/turn).", "bad");
  } else if (tile_ent.fx == "ash" && chance(0.12 * hz))
    hurt_hero(roll(1, 3), "Hazard ashland: player takes burn damage.", "the burning ashland");
  else if (tile_ent.fx == "cold" && chance(0.08))
    hurt_hero(1, "Hazard snow: player takes 1 cold damage.", "the killing cold");
  else if (tile_ent.fx == "rift" && chance(0.1))
    hurt_hero(roll(1, 2), "Hazard rift: player takes space damage.", "a rift anomaly");
  else if (tile_ent.name == "town" && STATE.seen_towns.indexOf(town_at(wx, wy)) < 0) {
    var tn = town_at(wx, wy);
    STATE.seen_towns.push(tn);
    ACH.counters.towns = STATE.seen_towns.length;
    log("Player entered town: " + tn + ".", "good");
    hint("town", "Towns are safe: trade with merchants, ask the smith to repair gear, sleep at an inn to set your checkpoint.");
  }
}

function interact_target() {
  var hero_ent = hero();
  var tx = hero_ent.pos.x,
    ty = hero_ent.pos.y;
  var here = tile_at(tx, ty);
  var here_ok = here && INTERACT_CHARS.indexOf(here) >= 0;
  var here_ground = ground_at(tx, ty);
  if (here_ok || here_ground) return { x: tx, y: ty };
  var best = null,
    bd = 99;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      var nx = tx + dx,
        ny = ty + dy;
      var nch = tile_at(nx, ny);
      var n_ok = nch && INTERACT_CHARS.indexOf(nch) >= 0;
      var n_ground = ground_at(nx, ny);
      if (!n_ok && !n_ground) continue;
      if (!melee_line(tx, ty, nx, ny)) continue;
      var d2 = dist(nx, ny, tx, ty);
      if (d2 < bd) {
        bd = d2;
        best = { x: nx, y: ny };
      }
    }
  return best;
}

function interact() {
  var spot = interact_target();
  if (!spot) {
    log("Interact failed: nothing interactive on tile.");
    return false;
  }
  return interact_at(spot.x, spot.y);
}

function tile_lootable(wx, wy) {
  var ch = tile_at(wx, wy);
  return ch == "X" || ch == "d";
}

function interact_at(tx, ty) {
  var hero_ent = hero();
  if (tx != hero_ent.pos.x || ty != hero_ent.pos.y)
    log("You reach out to the " + (DATA.tile_idx[tile_at(tx, ty)] ? DATA.tile_idx[tile_at(tx, ty)].name : "thing") + " beside you.", "sys");
  var ch = tile_at(tx, ty);
  if (ch == "A" || ch == "Y" || ch == "Z") {
    if (tx != hero_ent.pos.x || ty != hero_ent.pos.y) {
      log("Step onto the passage first.", "warn");
      return false;
    }
  }
  if (ch == "p") {
    sleep(false);
    return true;
  }
  if (ch == "E") {
    sleep_bed();
    return true;
  }
  if (ch == "c") {
    if (typeof container_open == "function" && !hero_ent.bag.some((wx) => wx && wx.raw)) {
      container_open(tx, ty, "campfire");
      return true;
    }
    var raw_it = hero_ent.bag.find((wx) => wx && wx.raw);
    if (raw_it) {
      var count = raw_it.cook_n || 1;
      var made = [];
      for (var ck_i = 0; ck_i < count; ck_i++) made.push(gen_cooked_meat());
      bag_take_one(hero_ent, raw_it);
      made.forEach((ck) => {
        bag_add(hero_ent, ck);
      });
      log(
        "You cook the " +
          itx(raw_it.name) +
          " over the campfire. Got " +
          numx(count) +
          " " +
          itx("cooked meat") + ".",
        "good",
      );
      AUD.play("cook");
      return true;
    }
    hero_ent.stam = Math.min(calc_derived(hero_ent).stam_max, hero_ent.stam + 8);
    add_hp(4);
    log("You warm your hands over the campfire. HP +4, stamina +8.", "good");
    if (typeof AUD !== "undefined" && AUD.play) AUD.play("heal");
    return true;
  }
  if (ch == "D") {
    var was_closed = door_state_closed(tx, ty);
    door_toggle(tx, ty);
    var blocked = mob_at(tx, ty) || npc_at(tx, ty);
    if (was_closed) {
      log(blocked ? "You push the door open — someone is standing in it." : "You push the door open. It swings wide.", "sys");
      AUD.play("door");
    } else {
      log(blocked ? "You pull the door to — it will shut once the way is clear." : "You pull the door shut. The way is barred.", "sys");
      AUD.play("door");
    }
    fov();
    return true;
  }
  if (ch == "W") {
    if (hero_ent.hydr < 95) {
      hero_ent.hydr = Math.min(100, hero_ent.hydr + 60);
      log("You haul up the well bucket and drink deep. Thirst +60.", "good");
      AUD.play("drink");
    } else log("The well can wait — you are not thirsty.");
    return true;
  }
  if (ch == "o" || ch == "w") {
    if (hero_ent.hydr < 95) {
      hero_ent.hydr = Math.min(100, hero_ent.hydr + 35);
      log("You drink from the open water. Thirst +35.", "good");
    } else log("You are not thirsty right now.");
    return true;
  }
  if (ch == "v") {
    if (hero_ent.hydr < 95) {
      hero_ent.hydr = Math.min(100, hero_ent.hydr + 40);
      log("You cup fresh river water and drink. Thirst +40.", "good");
      if (typeof AUD != "undefined" && AUD.play) AUD.play("drink");
    } else log("The river keeps running — you are not thirsty.");
    return true;
  }
  if (ch == "A") return descend_cave();
  if (ch == "Y") return ascend_cave();
  if (ch == "Z") return descend_cave();
  var tmp_g0 = ground_at(tx, ty);
  if (tmp_g0 && tmp_g0.kind == "chest") {
    WORLD.ground = WORLD.ground.filter((wx) => wx !== tmp_g0);
    if (add_item(tmp_g0.it))
      log("Player opened chest. Item stored: " + itx(tmp_g0.it.name) + ".", "good");
    if (tmp_g0.goal) goal_done();
    ach_count();
    return true;
  }
  if (tmp_g0) {
    pickup_at(tx, ty);
    return true;
  }
  if (ch == "P") {
    var rp = WORLD.pois.find(
      (tmp_p) => tmp_p.k == "rift" && dist(tmp_p.x, tmp_p.y, hero_ent.pos.x, hero_ent.pos.y) <= 2,
    );
    if (STATE.endless_on) {
      enter_rift();
      return true;
    }
    if (rp && rp.sealed) {
      log("The rift lies sealed — a smooth scar of fused stone. Nothing crawls out of it anymore.", "sys");
      return true;
    }
    if (goal_for().t == "seal" && rp && rp.act == STATE.act) {
      if (typeof UI != "undefined" && UI.seal_modal) UI.seal_modal(rp);
      else seal_rift(hero_ent.gold >= 20 ? "gold" : "free");
      return true;
    }
    log("Rift interaction skipped: no active seal goal for this rift.");
    return true;
  }
  if (ch == "X" || ch == "d") {
    do_find(tx, ty, ch == "d" ? "lair" : "ruin");
    return true;
  }
  if (ch == "r") {
    log("Broken stones and old mortar — nothing worth digging here. Some ruins run deeper.");
    return true;
  }
  log("Interact failed: nothing interactive on tile.");
  return false;
}

function descend_cave() {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  var hero_ent = hero();
  var here_ch = tile_at(hero_ent.pos.x, hero_ent.pos.y);
  if (here_ch != "A" && here_ch != "Z") {
    log("Step onto the passage first.", "warn");
    return false;
  }
  var target_z = (hero_ent.pos.z || 0) + 1;
  var down_line = "You take the passage down. Depth " + target_z + " — the air grows colder and older.";
  if (target_z == 1) down_line = "You climb down into the dark. The weight of the world closes overhead.";
  log(down_line, "sys");
  AUD.play("step");
  hero_ent.pos.z = target_z;
  swap_world_layer(target_z);
  if (typeof REN != "undefined") {
    REN.free = false;
    REN.follow();
  }
  var down_note = "Depth " + target_z + " — deeper, darker, richer";
  if (target_z == 1) down_note = "The Underworld — dark, cold, unmapped";
  notify(down_note);
  return true;
}

function ascend_cave() {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  var hero_ent = hero();
  if (tile_at(hero_ent.pos.x, hero_ent.pos.y) != "Y") {
    log("Step onto the passage first.", "warn");
    return false;
  }
  var target_z = Math.max(0, (hero_ent.pos.z || 0) - 1);
  if (target_z == hero_ent.pos.z) {
    log("There is no way up from here.");
    return false;
  }
  var up_line = "You climb the passage up to depth " + target_z + ".";
  if (target_z == 0) up_line = "You climb back up into open air.";
  log(up_line, "sys");
  AUD.play("step");
  hero_ent.pos.z = target_z;
  swap_world_layer(target_z);
  if (typeof REN != "undefined") {
    REN.free = false;
    REN.follow();
  }
  var up_note = "Back at depth " + target_z;
  if (target_z == 0) up_note = "Back on the surface";
  notify(up_note);
  return true;
}

function spawn_near(mob_ent) {
  var hero_ent = hero();
  for (var count = 0; count < 60; count++) {
    var roll_val = hero_ent.pos.x + roll(-9, 9),
      roll_val_2 = hero_ent.pos.y + roll(-9, 9);
    var dv = dist(roll_val, roll_val_2, hero_ent.pos.x, hero_ent.pos.y);
    if (dv < 6 || dv > 11) continue;
    if (!passable(roll_val, roll_val_2) || mob_at(roll_val, roll_val_2) || npc_at(roll_val, roll_val_2)) continue;
    if (safe_zone_at(roll_val, roll_val_2)) continue;
    mob_ent.x = roll_val;
    mob_ent.y = roll_val_2;
    add_mob(mob_ent);
    return;
  }
  for (var far = 0; far < 60; far++) {
    var fx2 = hero_ent.pos.x + roll(-16, 16),
      fy2 = hero_ent.pos.y + roll(-16, 16);
    if (!chunk_ready(fx2, fy2)) continue;
    var dv2 = dist(fx2, fy2, hero_ent.pos.x, hero_ent.pos.y);
    if (dv2 < 4 || dv2 > 20) continue;
    if (!passable(fx2, fy2) || mob_at(fx2, fy2) || npc_at(fx2, fy2)) continue;
    if (safe_zone_at(fx2, fy2)) continue;
    mob_ent.x = fx2;
    mob_ent.y = fy2;
    add_mob(mob_ent);
    return;
  }
}

function reborn_revive() {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  set_hp(Math.round(derived.hp_max * 0.5));
  hero_ent.stam = derived.stam_max;
  hero_ent.poison = null;
  hero_ent.buff = {};
  WORLD.mobs.forEach((mob_ent) => {
    if (
      mob_ent.hp > 0 &&
      dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 7 &&
      stance(mob_ent.fac, "player") < 0
    )
      mob_ent.calm = Math.max(mob_ent.calm || 0, 4);
  });
  log(
    "Player died and was reborn on the spot. World, tiles and items stay as they were.",
    "bad",
    "player",
  );
  notify("Reborn at half health");
  fov();
  auto_save();
  refresh();
}

function easy_revive() {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  set_hp(Math.round(derived.hp_max * 0.6));
  hero_ent.stam = derived.stam_max;
  hero_ent.poison = null;
  hero_ent.buff = {};
  var where = "the nearest town";
  var cp = STATE.checkpoint;
  if (cp && cp.S && cp.S.hero && cp.S.hero.pos) {
    hero_ent.pos = clone(cp.S.hero.pos);
    where = cp.S.hero.pos.z == 1 ? "the last checkpoint, deep below" : "the last checkpoint";
  } else {
    var tmp_t = nearest_town();
    if (tmp_t) hero_ent.pos = { x: tmp_t.x, y: tmp_t.y, z: 0 };
  }
  swap_world_layer(hero_ent.pos.z || 0);
  WORLD.mobs.forEach((mob_ent) => {
    if (
      mob_ent.hp > 0 &&
      dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 8 &&
      stance(mob_ent.fac, "player") < 0
    )
      mob_ent.calm = Math.max(mob_ent.calm || 0, 5);
  });
  ensure_chunks();
  log(
    "Player died on Easy and wakes at " +
      where +
      ". Gear, stats and explored map are all kept.",
    "bad",
    "player",
  );
  notify("Easy revive at checkpoint");
  fov();
  auto_save();
  refresh();
}

function end_turn() {
  if (STATE.dying) return;
  var hero_ent = hero();
  STATE.turn++;
  tick_buffs();
  advance_time();
  if (STATE.phase == "play") needs_hero_tick();
  if (STATE.phase == "play") needs_entities_tick();
  if (hero_ent.poison) {
    var pd = hero_ent.poison.d;
    hero_cause("Died of poison.");
    add_hp(-pd, "Poison deals " + pd + " damage to player.");
    hero_ent.poison.t--;
    if (hero_ent.poison.t <= 0) {
      hero_ent.poison = null;
      log("Poison expired on player.", "good");
    }
    if (STATE.phase != "play") return;
    hero_ent = hero();
  }
  if (STATE.phase == "play") needs_regen_tick();
  if (STATE.phase == "play") {
    var hjob = job_skill_id(hero_ent);
    if (hjob == "mend" || hjob == "bless") {
      var hder = calc_derived(hero_ent);
      if (hero_ent.hp < hder.hp_max) hero_ent.hp = Math.min(hder.hp_max, hero_ent.hp + 1);
    }
  }
  var travel_now = typeof TRV != "undefined" && TRV;
  if (hero_ent.buff.echo) {
    var tmp_m = adj_mob();
    if (tmp_m && melee_line(hero_ent.pos.x, hero_ent.pos.y, tmp_m.x, tmp_m.y)) {
      var dm = Math.max(1, Math.round(calc_derived(hero_ent).atk * 0.5));
      tmp_m.hp -= dm;
      log("Echo spirit hits " + entx(tmp_m.name) + " for " + numx(dm) + ".");
      if (tmp_m.hp <= 0) mob_die(tmp_m);
    }
  }
  if (travel_now) {
    quest_tick();
    if (STATE.turn % 60 == 0) npc_stock_tick();
    if (STATE.turn % 120 == 0) drift_relations();
    return;
  }
  mobs_act();
  npcs_act();
  if (STATE.phase == "play") allies_tick();
  quest_tick();
  if (STATE.turn % 40 == 0 && STATE.npcs.comps.length && chance(0.5)) {
    var tmp_c = pick(STATE.npcs.comps);
    tmp_c.bond++;
    if (tmp_c.bond >= 5) ach_earn("bond5");
  }
  if (WORLD.z < 1) {
    adv_stash_tick();
    if (STATE.turn % 10 == 0) town_npc_tick();
    if (STATE.turn % 40 == 0) rift_spawn_tick();
    if (STATE.turn % 20 == 0) town_bury_tick();
    if (STATE.turn % 60 == 0) npc_stock_tick();
    if (STATE.turn % 120 == 0) fauna_spawn_tick();
    if (STATE.turn % 180 == 0) adv_spawn_tick();
  }
  if (STATE.turn % 720 == 0) needs_ill_roll_tick();
  needs_ill_drip_tick();
  if (STATE.turn % 2880 == 0) needs_age_tick();
  if (STATE.turn % 120 == 0) drift_relations();
  if (STATE.turn % 250 == 0) prune_world();
  if (STATE.turn % 5 == 0 && typeof lair_boss_tick == "function") lair_boss_tick();
  if (typeof obj_regrow_tick == "function") obj_regrow_tick();
  if (STATE.turn % 40 == 0 && typeof terrain_growth_tick == "function") terrain_growth_tick();
  ground_clean();
  ach_count();
}

function prune_world() {
  var hero_ent = hero();
  WORLD.mobs = WORLD.mobs.filter(
    (mob_ent) =>
      mob_ent.boss || mob_ent.rival_mob || mob_ent.goal || dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) < 70,
  );
  WORLD.ground = WORLD.ground.filter(
    (tmp_g) => tmp_g.goal || dist(tmp_g.x, tmp_g.y, hero_ent.pos.x, hero_ent.pos.y) < 70,
  );
  WORLD.npcs = WORLD.npcs.filter(
    (npc_ent) =>
      !npc_ent.wander ||
      dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) < 70,
  );
  ix_dirty();
}

function npc_stock_tick() {
  var hero_ent = hero();
  var daily = STATE.turn % 1440 == 0;
  WORLD.npcs.forEach((npc_ent) => {
    if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 70) return;
    if (daily) town_economy_ent(npc_ent);
    if (!npc_ent.stock || !npc_ent.stock.length) return;
    npc_ent.stock.forEach((it) => {
      if (!it.sold_t || STATE.turn < it.sold_t) return;
      it.sold_t = 0;
      it.n = it.n0 || 1;
      stack_kg(it);
    });
    npc_sold_to_gold(npc_ent);
    if (STATE.turn % 720 == 0 && typeof npc_craft == "function") npc_craft(npc_ent);
  });
}

function npc_sold_to_gold(npc_ent) {
  if (!npc_ent.inv || !npc_ent.inv.length) return 0;
  var total = 0;
  npc_ent.inv.forEach((it) => {
    if (!it) return;
    total += Math.max(1, Math.round((it.price || 2) * 0.4 * (it.n || 1)));
  });
  npc_ent.inv = [];
  npc_ent.gold = Math.max(0, (npc_ent.gold || 0) + total);
  if (VIS.get(npc_ent.x + "," + npc_ent.y))
    log(entx(npc_ent.name) + " turns the goods you sold into " + total + " gold as their stock restocks.", "sys");
  return total;
}

function tick_buffs() {
  var hero_ent = hero();
  for (var key in hero_ent.buff) {
    hero_ent.buff[key].t--;
    if (hero_ent.buff[key].t <= 0) {
      if (key == "def") log("Guard stance fades.");
      delete hero_ent.buff[key];
    }
  }
}

function adj_mob() {
  var hero_ent = hero();
  for (var wy = hero_ent.pos.y - 1; wy <= hero_ent.pos.y + 1; wy++)
    for (var wx = hero_ent.pos.x - 1; wx <= hero_ent.pos.x + 1; wx++) {
      var mob_ent = mob_at(wx, wy);
      if (mob_ent) return mob_ent;
    }
  return null;
}
