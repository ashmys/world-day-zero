var HURT_VOICE = { next: null };
var WATER_SLOW_SPD = 11;

function hero_cause(txt) {
  if (!STATE || !txt) return;
  STATE.death_cause = txt;
}

function hurt_scale_of(ent, dm) {
  var mx = ent && ent.hp_max ? ent.hp_max : 0;
  if (mx <= 0) return 0.5;
  return clamp(dm / mx, 0.12, 1);
}

function shot_block_kind(wx, wy) {
  var tmp_e = ent_any_at(wx, wy);
  if (tmp_e) return "ent";
  if (door_closed_at(wx, wy)) return "tile";
  var tmp_o = obj_at(wx, wy);
  if (tmp_o) {
    var tmp_d = DATA.objs[tmp_o.k];
    if (tmp_d && (tmp_d.block || tmp_d.solid)) return "obj";
  }
  var ch = tile_at(wx, wy);
  var tile_ent = DATA.tile_idx[ch];
  if (tile_ent && tile_ent.pass == 0 && !tile_ent.swim) return "tile";
  return null;
}

function shot_first_block(sx, sy, tx, ty) {
  var dx = Math.abs(tx - sx),
    dy = Math.abs(ty - sy);
  var step_x = sgn(tx - sx),
    step_y = sgn(ty - sy);
  var err = dx - dy,
    wx = sx,
    wy = sy;
  var guard = 0;
  while ((wx != tx || wy != ty) && guard < 200) {
    guard++;
    var e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      wx += step_x;
    }
    if (e2 < dx) {
      err += dx;
      wy += step_y;
    }
    if (wx == sx && wy == sy) continue;
    var kind = shot_block_kind(wx, wy);
    if (kind) {
      var out = { x: wx, y: wy, kind: kind };
      if (kind == "ent") out.ent_at = ent_any_at(wx, wy);
      return out;
    }
  }
  return null;
}

function shot_absorb(block, dm, who) {
  if (!block) return false;
  if (block.kind == "ent") return false;
  if (block.kind == "obj") return obj_shot_hit(block.x, block.y, dm);
  return tile_shot_hit(block.x, block.y, dm);
}

function set_hp(val) {
  var hero_ent = hero();
  var mx = calc_derived(hero_ent).hp_max;
  if (!isFinite(val)) val = 0;
  if (STATE.god) val = Math.max(val, 1);
  var hp_before = hero_ent.hp;
  hero_ent.hp = clamp(val, 0, mx);
  if (STATE.sleep && hero_ent.hp < hp_before) STATE.sleep.wound = 1;
  if (hero_ent.hp <= 0) on_death();
}

function add_hp(npc_ent, msg) {
  if (msg) log(msg);
  var val = hero().hp + npc_ent;
  if (!isFinite(val)) val = 0;
  set_hp(val);
}

function swing(mob_ent) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  var wkind = weapon_kind_of(hero_ent);
  fx_attack(hero_ent.pos.x, hero_ent.pos.y, mob_ent.x, mob_ent.y, "melee", null, wkind);
  AUD.play(weapon_sfx_name(wkind), 0.45, wkind == "axe" || wkind == "hammer" ? 0.85 : 1.1);
  var crit_p = crit_chance_of(derived.crit, ent_dodge_rating(mob_ent)) + (job_skill_id(hero_ent) == "studied" ? 12 : 0);
  var crit = chance(crit_p / 100);
  var mul = 1;
  if (crit) mul = 2;
  if (job_skill_id(hero_ent) == "firstshot") mul *= job_open_bonus(hero_ent);
  var dm = Math.max(
    1,
    Math.round((derived.atk + job_flat(hero_ent, "atk")) * (0.85 + rnd() * 0.3) * mul - (mob_ent.def + job_flat(mob_ent, "def")) * 0.4),
  );
  hero_ent.job_hit_t = STATE.turn;
  mob_ent.hp -= dm;
  mob_ent.mark = 8;
  taunt_set(mob_ent, "player", hero_ent.id);
  if (mob_ent.fac == "beast") {
    if (mob_ent.prey) {
      mob_ent.panic = roll(3, 6);
      mob_ent.fear = { x: hero_ent.pos.x, y: hero_ent.pos.y };
    } else {
      mob_ent.enrage_t = STATE.turn;
    }
  } else if (stance(mob_ent.fac, "player") >= 0) {
    if (mob_ent.player_aggressor) {
      log(
        "Self-defense: " +
          entx(mob_ent.name) +
          " attacked first, so " +
          fac_label(mob_ent.fac) +
          " relations hold.",
        "sys",
      );
    } else {
      set_stance("player", mob_ent.fac, -1);
      log("Relation change: " + fac_label(mob_ent.fac) + " are now hostile to player.", "warn");
    }
  }
  fx_hit_mark(mob_ent.x, mob_ent.y);
  var hit_scale = hurt_scale_of(mob_ent, dm);
  fx_dmg(mob_ent.x, mob_ent.y, dm, crit ? "#ffe9a8" : "#ffd76b", hit_scale);
  AUD.play(crit ? "crit" : "hit", 0.55 + 0.7 * hit_scale, 1.15 - 0.3 * hit_scale);
  var tag = "Player hits";
  var log_cls = "";
  if (crit) tag = "Player crits";
  if (crit) log_cls = "good";
  log(
    tag +
      " " +
      entx(mob_ent.name) +
      " for " +
      numx(dm) +
      " (" +
      Math.max(0, mob_ent.hp) +
      "/" +
      mob_ent.hp_max +
      " HP).",
    log_cls,
  );
  if (mob_ent.hp <= 0) mob_die(mob_ent);
}

function swing_npc(npc_ent) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  var wkind_npc = weapon_kind_of(hero_ent);
  fx_attack(hero_ent.pos.x, hero_ent.pos.y, npc_ent.x, npc_ent.y, "melee", null, wkind_npc);
  AUD.play(weapon_sfx_name(wkind_npc), 0.45, 1.1);
  var dm = Math.max(
    1,
    Math.round((derived.atk + job_flat(hero_ent, "atk")) * (0.85 + rnd() * 0.3) - (npc_ent.def + job_flat(npc_ent, "def")) * 0.4),
  );
  hero_ent.job_hit_t = STATE.turn;
  npc_ent.hp -= dm;
  taunt_set(npc_ent, "player", hero_ent.id);
  fx_hit_mark(npc_ent.x, npc_ent.y);
  var npc_scale = hurt_scale_of(npc_ent, dm);
  fx_dmg(npc_ent.x, npc_ent.y, dm, "#ffd76b", npc_scale);
  AUD.play("hit", 0.55 + 0.7 * npc_scale, 1.15 - 0.3 * npc_scale);
  log(
    "Player hits " +
      entx(fac_label(npc_ent.fac) + " " + npc_ent.name) +
      " for " +
      numx(dm) +
      " (" +
      numx(Math.max(0, npc_ent.hp)) +
      "/" +
      numx(npc_ent.hp_max) +
      " HP).",
  );
  if (npc_ent.fac == "town" || npc_ent.fac == "wanderer") {
    if (npc_ent.player_aggressor) {
      log(
        "Self-defense: " +
          fac_label(npc_ent.fac) +
          " " +
          entx(npc_ent.name) +
          " attacked first, so " +
          fac_label(npc_ent.fac) +
          " relations hold.",
        "sys",
      );
    } else {
      set_stance("player", npc_ent.fac, -1);
      log("Relation change: " + fac_label(npc_ent.fac) + " are now hostile to player.", "warn");
    }
  }
  if (npc_ent.hp <= 0) npc_die(npc_ent, "player");
}

function hurt_hero(npc_ent, src, by) {
  var hero_ent = hero();
  if (npc_ent > 0 && hero_ent.buff.shield) {
    var ab = Math.min(hero_ent.buff.shield.v, npc_ent);
    hero_ent.buff.shield.v -= ab;
    npc_ent -= ab;
    if (hero_ent.buff.shield.v <= 0) delete hero_ent.buff.shield;
    if (ab > 0) log("Shield absorbs " + ab + " damage.");
  }
  if (npc_ent > 0) {
    MAP.hit = 1;
    var hurt_scale = hurt_scale_of(hero_ent, npc_ent);
    fx_hit_mark(hero_ent.pos.x, hero_ent.pos.y);
    fx_dmg(hero_ent.pos.x, hero_ent.pos.y, npc_ent, "#e05656", hurt_scale);
    fx_shake(2.5, 150);
    AUD.play(HURT_VOICE.next || "thud", 0.6 + 0.6 * hurt_scale, 1.2 - 0.4 * hurt_scale);
    HURT_VOICE.next = null;
    if (by) hero_cause("Slain by " + by + ".");
    add_hp(-npc_ent);
  }
  if (src) log(src, "bad");
  if (STATE.phase != "play") return;
  if (STATE.hero.hp <= 0) on_death();
}

function ent_sight_mul() {
  if (typeof SET == "undefined" || !SET || !SET.ent_sight_mul) return 1.4;
  return clamp(+SET.ent_sight_mul, 1, 3);
}

function mob_sight(mob_ent) {
  return Math.max(1, Math.round((mob_ent.sight || 1) * ent_sight_mul()));
}

function npc_sight(npc_ent) {
  return Math.max(1, Math.round((npc_ent.sight || 1) * ent_sight_mul()));
}

function can_see_foe(tmp_d, wx, wy) {
  if (tmp_d > 2 && !lit_here(wx, wy)) return false;
  return true;
}

function taunt_set(ent, kind, id) {
  if (!ent) return;
  ent.grudge_kind = kind;
  ent.grudge_id = id;
  ent.grudge_t = STATE.turn;
  if (ent.asleep) {
    ent.asleep = 0;
    if (VIS.get(ent.x + "," + ent.y)) log(ent.name + " jolts awake.", "sys");
  }
}

function ent_any_at(wx, wy) {
  var mob_ent = mob_at(wx, wy);
  if (mob_ent && mob_ent.hp > 0) return mob_ent;
  var npc_ent = npc_at(wx, wy);
  if (npc_ent && npc_ent.hp != null && npc_ent.hp > 0) return npc_ent;
  return null;
}

function ent_hostile(ent) {
  if (!ent || (ent.hp != null && ent.hp <= 0)) return false;
  return stance(ent.fac, "player") < 0 || ent.player_aggressor || fac_aggro(ent.fac);
}

function ent_civilian(ent) {
  if (!ent) return false;
  return npc_at(ent.x, ent.y) === ent && !ent_hostile(ent);
}

function ent_slain(ent, killer) {
  if (!ent || ent.hp > 0) return;
  if (npc_at(ent.x, ent.y) === ent) npc_die(ent, killer);
  else mob_die(ent, killer);
}

function npc_player_aggro(npc_ent) {
  if (!npc_ent || npc_ent.player_aggressor) return;
  if (npc_ent.fac != "town" && npc_ent.fac != "wanderer") return;
  set_stance("player", npc_ent.fac, -1);
  log("Relation change: " + fac_label(npc_ent.fac) + " are now hostile to player.", "warn");
}

function adj_hostile_ents() {
  var hero_ent = hero();
  var out = [];
  for (var wy = hero_ent.pos.y - 1; wy <= hero_ent.pos.y + 1; wy++)
    for (var wx = hero_ent.pos.x - 1; wx <= hero_ent.pos.x + 1; wx++) {
      if (wx == hero_ent.pos.x && wy == hero_ent.pos.y) continue;
      var ent = ent_any_at(wx, wy);
      if (ent && !ent_civilian(ent) && melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) out.push(ent);
    }
  return out;
}

function grudge_foe(mob_ent) {
  if (!mob_ent.grudge_id || STATE.turn - (mob_ent.grudge_t || 0) > 40) return null;
  var tmp_t = null;
  var kind = mob_ent.grudge_kind;
  if (kind == "mob")
    tmp_t = WORLD.mobs.find((wx) => wx.id == mob_ent.grudge_id && wx.hp > 0);
  else if (kind == "npc")
    tmp_t = WORLD.npcs.find(
      (wx) => wx.id == mob_ent.grudge_id && (wx.hp == null || wx.hp > 0),
    );
  else if (kind == "player") {
    var hero_ent = hero();
    if (hero_ent.hp > 0) tmp_t = hero_ent;
  }
  if (!tmp_t) return null;
  var pos = ent_pos(tmp_t);
  var dist_val = dist(mob_ent.x, mob_ent.y, pos.x, pos.y);
  if (dist_val > mob_sight(mob_ent) * 2 + 2) return null;
  return { kind: kind, ent: tmp_t, pos: pos };
}

function ent_pos(ev) {
  if (ev.pos) return { x: ev.pos.x, y: ev.pos.y };
  return { x: ev.x, y: ev.y };
}

function weak_foe(mob_ent) {
  var best = null;
  var check = (kind, ent) => {
    if (!ent || ent.hp == null || ent.hp_max == null) return;
    if (ent.hp <= 0 || ent.hp >= ent.hp_max * 0.35) return;
    var pos = ent_pos(ent);
    var dist_val = dist(mob_ent.x, mob_ent.y, pos.x, pos.y);
    if (dist_val > mob_sight(mob_ent)) return;
    if (!can_see_foe(dist_val, pos.x, pos.y)) return;
    if (!best || ent.hp / ent.hp_max < best.ent.hp / best.ent.hp_max)
      best = { kind: kind, ent: ent, pos: pos };
  };
  check("mob", WORLD.mobs.find((wx) => wx != mob_ent && wx.hp > 0 && stance(mob_ent.fac, wx.fac) < 0));
  check("npc", WORLD.npcs.find((wx) => wx.hp != null && wx.hp > 0 && stance(mob_ent.fac, wx.fac) < 0));
  var hero_ent = hero();
  if (stance(mob_ent.fac, "player") < 0) check("player", hero_ent);
  return best;
}

function ent_sleep_tick(ent) {
  ent.asleep--;
  if (ent.hp != null && ent.hp_max && ent.hp > 0 && ent.hp < ent.hp_max && STATE.turn % 4 == 0)
    ent.hp = Math.min(ent.hp_max, ent.hp + 1);
  if (ent.asleep <= 0) {
    ent.asleep = 0;
    if (VIS.get(ent.x + "," + ent.y)) log(ent.name + " wakes up rested.", "sys");
  }
}

function ent_try_sleep(ent) {
  if (!is_night() || ent.asleep) return;
  if (ent.calm > 0 || ent.stun > 0) return;
  if (ent.spec) return;
  if (ent.patrol && guard_on_duty(ent)) return;
  if (ent.adv && ent.adv_state != "camp" && ent.adv_state != "return") return;
  if (!chance(0.3)) return;
  ent.asleep = roll(30, 90);
  if (VIS.get(ent.x + "," + ent.y)) log(ent.name + " settles down to sleep.", "sys");
}

function mobs_act() {
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0) job_turn_heal(mob_ent);
  });
  var h0 = hero();
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (mob_ent.stun > 0) {
      mob_ent.stun--;
      return;
    }
    if (mob_ent.calm > 0) {
      mob_ent.calm--;
      return;
    }
    if (mob_ent.wet_slow > 0) {
      mob_ent.wet_slow--;
      return;
    }
    if (mob_ent.asleep > 0) {
      ent_sleep_tick(mob_ent);
      return;
    }
    if (mob_ent.prey) {
      if (mob_ent.panic > 0) {
        mob_ent.panic--;
        fauna_flee(mob_ent);
        return;
      }
      var shy = fauna_threat(mob_ent);
      if (shy && dist(mob_ent.x, mob_ent.y, shy.pos.x, shy.pos.y) <= 2) {
        fauna_flee(mob_ent);
        return;
      }
      if (chance(0.25)) wander_mob(mob_ent);
      return;
    }
    if (mob_ent.fac == "beast" && !mob_ent.boss && !mob_ent.rival_mob) {
      var beast_foe = grudge_foe(mob_ent);
      if (!beast_foe && mob_ent.hp < mob_ent.hp_max * 0.3) {
        fauna_flee(mob_ent);
        return;
      }
      if (!beast_foe) {
        ent_try_sleep(mob_ent);
        if (chance(0.3)) wander_mob(mob_ent);
        return;
      }
      var beast_d = dist(mob_ent.x, mob_ent.y, beast_foe.pos.x, beast_foe.pos.y);
      if (beast_d <= 1) {
        if (beast_foe.kind == "npc") mob_hit_npc(mob_ent, beast_foe.ent);
        else if (beast_foe.kind == "mob") mob_hit_mob(mob_ent, beast_foe.ent);
        else mob_swing(mob_ent);
        return;
      }
      if (beast_d <= mob_sight(mob_ent) + 2) {
        step_toward(mob_ent, beast_foe.pos);
        return;
      }
      if (chance(0.3)) wander_mob(mob_ent);
      return;
    }
    var ad = dist(mob_ent.x, mob_ent.y, h0.pos.x, h0.pos.y);
    if (ad > 40 && !mob_ent.boss && !mob_ent.rival_mob && !mob_ent.goal) return;
    var foe = grudge_foe(mob_ent);
    if (!foe) foe = weak_foe(mob_ent);
    if (!foe) foe = nearest_foe(mob_ent);
    if (!foe && stance(mob_ent.fac, "player") > 0) foe = mob_foe_of_player_ally(mob_ent);
    if (!foe) {
      ent_try_sleep(mob_ent);
      if (chance(0.25)) wander_mob(mob_ent);
      return;
    }
    var dist_val = dist(mob_ent.x, mob_ent.y, foe.pos.x, foe.pos.y);
    if (dist_val > 60) return;
    if (dist_val <= mob_sight(mob_ent) && can_see_foe(dist_val, foe.pos.x, foe.pos.y)) {
      if (dist_val <= 1) {
        if (foe.kind == "npc") mob_hit_npc(mob_ent, foe.ent);
        else if (foe.kind == "mob") mob_hit_mob(mob_ent, foe.ent);
        else mob_swing(mob_ent);
        return;
      }
      if (
        mob_ent.range > 0 &&
        mob_ent.ammo > 0 &&
        dist_val <= mob_ent.range + 2 &&
        chance(0.55)
      ) {
        if (foe.kind == "npc") mob_shoot_npc(mob_ent, foe.ent);
        else if (foe.kind == "mob") mob_shoot_mob(mob_ent, foe.ent);
        else mob_shoot(mob_ent);
        return;
      }
      step_toward(mob_ent, foe.pos);
    } else {
      ent_try_sleep(mob_ent);
      if (chance(0.25)) wander_mob(mob_ent);
    }
  });
  WORLD.mobs = WORLD.mobs.filter((mob_ent) => mob_ent.hp > 0);
  ix_dirty();
}

function nearest_foe(mob_ent) {
  var hero_ent = hero();
  var best = null,
    bd = 99999;
  if (stance(mob_ent.fac, "player") < 0) {
    best = { kind: "player", ent: hero_ent, pos: hero_ent.pos };
    bd = dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y);
  }
  WORLD.npcs.forEach((npc_ent) => {
    if (!npc_ent.wander || npc_ent.hp <= 0) return;
    if (stance(mob_ent.fac, npc_ent.fac) >= 0) return;
    var dist_val = dist(mob_ent.x, mob_ent.y, npc_ent.x, npc_ent.y);
    if (dist_val < bd) {
      bd = dist_val;
      best = { kind: "npc", ent: npc_ent, pos: { x: npc_ent.x, y: npc_ent.y } };
    }
  });
  return best;
}

function player_foe_near(npc_ent) {
  var hero_ent = hero();
  var best = null,
    bd = 99999;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (stance(mob_ent.fac, "player") >= 0) return;
    if (dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 10) return;
    var dist_val = dist(npc_ent.x, npc_ent.y, mob_ent.x, mob_ent.y);
    if (dist_val > npc_sight(npc_ent)) return;
    if (!can_see_foe(dist_val, mob_ent.x, mob_ent.y)) return;
    if (dist_val < bd) {
      bd = dist_val;
      best = mob_ent;
    }
  });
  if (!best) return null;
  return { kind: "mob", ent: best, pos: { x: best.x, y: best.y } };
}

function npc_help_chance(npc_ent, foe) {
  var hero_ent = hero();
  var tmp_c = 0.22;
  if (hero_ent.karma > 0) tmp_c += 0.12;
  if (hero_ent.karma < 0) tmp_c -= 0.18;
  tmp_c += ((npc_ent.mood || 50) - 50) / 160;
  if (npc_ent.hp != null && npc_ent.hp_max && npc_ent.hp < npc_ent.hp_max * 0.4) tmp_c -= 0.2;
  if (foe && foe.atk != null && npc_ent.atk != null)
    tmp_c += clamp((npc_ent.atk - foe.atk) * 0.04, -0.15, 0.2);
  if (stance(npc_ent.fac, "player") > 0) tmp_c += 0.5;
  return clamp(tmp_c, 0.02, 0.95);
}

function mob_foe_of_player_ally(mob_ent) {
  var hero_ent = hero();
  var best = null,
    bd = 99999;
  WORLD.mobs.forEach((m2) => {
    if (m2 == mob_ent || m2.hp <= 0) return;
    if (stance(m2.fac, "player") >= 0) return;
    var dist_val = dist(mob_ent.x, mob_ent.y, m2.x, m2.y);
    if (dist_val > mob_sight(mob_ent)) return;
    if (dist_val < bd) {
      bd = dist_val;
      best = m2;
    }
  });
  if (!best) return null;
  return { kind: "mob", ent: best, pos: { x: best.x, y: best.y } };
}

function npcs_act() {
  respawn_check_specials();
  var h0 = hero();
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.spec) {
      spec_gear_ring(npc_ent);
      if (npc_ent.hp == null || !isFinite(npc_ent.hp)) spec_state_reset(npc_ent);
    }
    if (npc_ent.hp != null && npc_ent.hp > 0) job_turn_heal(npc_ent);
    if (!npc_ent.wander || npc_ent.hp <= 0) return;
    if (npc_ent.stun > 0) {
      npc_ent.stun--;
      return;
    }
    if (npc_ent.calm > 0) {
      npc_ent.calm--;
      return;
    }
    if (npc_ent.wet_slow > 0) {
      npc_ent.wet_slow--;
      return;
    }
    if (npc_ent.asleep > 0) {
      ent_sleep_tick(npc_ent);
      return;
    }
    if (dist(npc_ent.x, npc_ent.y, h0.pos.x, h0.pos.y) > 40) return;
    var foe = npc_nearest_foe(npc_ent);
    if (!foe) {
      var pf = player_foe_near(npc_ent);
      if (pf) {
        if (stance(npc_ent.fac, "player") > 0) {
          foe = pf;
        } else if (npc_ent.aid_cd > 0) {
          npc_ent.aid_cd--;
        } else if (npc_ent.aid == null) {
          npc_ent.aid = chance(npc_help_chance(npc_ent, pf.ent)) ? 1 : 0;
          if (npc_ent.aid)
            log(
              fac_label(npc_ent.fac) +
                " " +
                npc_ent.name +
                " decides to help you.",
              "good",
            );
          else npc_ent.aid_cd = 30;
        } else if (npc_ent.aid == 1) {
          foe = pf;
        }
      }
    } else if (npc_ent.aid == 1 && !player_foe_near(npc_ent)) {
      npc_ent.aid = null;
      npc_ent.aid_cd = 0;
    }
    if (!foe) {
      ent_try_sleep(npc_ent);
      npc_idle_move(npc_ent);
      return;
    }
    var dist_val = dist(npc_ent.x, npc_ent.y, foe.pos.x, foe.pos.y);
    if (dist_val <= npc_sight(npc_ent) && can_see_foe(dist_val, foe.pos.x, foe.pos.y)) {
      if (dist_val <= 1) {
        if (foe.kind == "mob") npc_hit_mob(npc_ent, foe.ent);
        else npc_hit_player(npc_ent);
        return;
      }
      if (
        npc_ent.range > 0 &&
        npc_ent.ammo > 0 &&
        dist_val <= npc_ent.range + 1 &&
        chance(0.5)
      ) {
        if (foe.kind == "mob") npc_shoot_mob(npc_ent, foe.ent);
        else npc_shoot_player(npc_ent);
        return;
      }
      step_toward(npc_ent, foe.pos);
    } else {
      npc_idle_move(npc_ent);
    }
  });
  WORLD.npcs = WORLD.npcs.filter((npc_ent) => npc_ent.hp == null || npc_ent.hp > 0);
  ix_dirty();
}

function npc_idle_move(npc_ent) {
  if (npc_ent.move_tgt) {
    if (dist(npc_ent.x, npc_ent.y, npc_ent.move_tgt.x, npc_ent.move_tgt.y) <= 1) {
      npc_ent.move_tgt = null;
      return;
    }
    step_toward(npc_ent, npc_ent.move_tgt);
    return;
  }
  if (npc_ent.adv) {
    adv_act(npc_ent);
    return;
  }
  if (npc_ent.anchor) town_wander(npc_ent);
  else npc_wander(npc_ent);
}

function shot_spares_civilian(shooter, blocker) {
  if (!shooter || !blocker) return false;
  if (npc_at(blocker.x, blocker.y) !== blocker) return false;
  return stance(shooter.fac, blocker.fac) >= 0;
}

function npc_shoot_mob(npc_ent, mob_ent) {
  if (!los_clear(npc_ent.x, npc_ent.y, mob_ent.x, mob_ent.y)) {
    step_toward(npc_ent, mob_ent);
    return;
  }
  var block = shot_first_block(npc_ent.x, npc_ent.y, mob_ent.x, mob_ent.y);
  if (npc_ent.ammo > 0) npc_ent.ammo--;
  fx_attack(npc_ent.x, npc_ent.y, block ? block.x : mob_ent.x, block ? block.y : mob_ent.y, "shot", "#ffd76b");
  var dm = Math.max(1, Math.round(npc_ent.atk * 0.8 * (0.85 + rnd() * 0.3) - mob_ent.def * 0.3));
  if (block && block.kind != "ent") {
    shot_absorb(block, dm, npc_ent.name);
    return;
  }
  if (block && block.kind == "ent") {
    var blocker = block.ent_at;
    if (blocker && blocker !== mob_ent) {
      if (shot_spares_civilian(npc_ent, blocker)) {
        if (VIS.get(npc_ent.x + "," + npc_ent.y) && chance(0.4))
          log(npc_ent.name + " holds the shot — " + blocker.name + " stands in the way.");
        return;
      }
      blocker.hp -= dm;
      blocker.mark = 8;
      taunt_set(blocker, "npc", npc_ent.id);
      fx_dmg(blocker.x, blocker.y, dm, "#ffd76b", hurt_scale_of(blocker, dm));
      log(npc_ent.name + " shoots, but " + entx(blocker.name) + " in the way takes the hit (" + Math.max(0, blocker.hp) + "/" + blocker.hp_max + " HP).");
      if (npc_at(blocker.x, blocker.y) === blocker) npc_die(blocker, npc_ent.name);
      else if (blocker.hp <= 0) mob_die(blocker, npc_ent.name);
      return;
    }
  }
  mob_ent.hp -= dm;
  mob_ent.mark = 8;
  taunt_set(mob_ent, "npc", npc_ent.id);
  if (npc_ent.aid == 1 && stance(mob_ent.fac, "player") < 0) aid_rel_bump(npc_ent);
  log(
    fac_label(npc_ent.fac) +
      " " +
      npc_ent.name +
      " shoots " +
      mob_ent.name +
      " for " +
      dm +
      " (" +
      Math.max(0, mob_ent.hp) +
      "/" +
      mob_ent.hp_max +
      " HP).",
  );
  if (mob_ent.hp <= 0) mob_die(mob_ent, npc_ent.name);
}

function npc_shoot_player(npc_ent) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  if (!los_clear(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y)) {
    step_toward(npc_ent, hero_ent.pos);
    return;
  }
  var block2 = shot_first_block(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y);
  if (npc_ent.ammo > 0) npc_ent.ammo--;
  fx_attack(npc_ent.x, npc_ent.y, block2 ? block2.x : hero_ent.pos.x, block2 ? block2.y : hero_ent.pos.y, "shot", "#ff8f7a");
  npc_ent.player_aggressor = 1;
  fac_aggro_set(npc_ent.fac);
  var dm0 = Math.max(1, Math.round(npc_ent.atk * 0.8 * (0.85 + rnd() * 0.3) - derived.def * 0.3));
  if (block2 && block2.kind == "ent" && shot_spares_civilian(npc_ent, block2.ent_at)) {
    if (VIS.get(npc_ent.x + "," + npc_ent.y) && chance(0.4))
      log(npc_ent.name + " holds the shot — " + block2.ent_at.name + " stands in the way.");
    return;
  }
  if (block2 && block2.kind != "ent") {
    shot_absorb(block2, dm0, npc_ent.name);
    log(fac_label(npc_ent.fac) + " " + entx(npc_ent.name) + " shoots, but something in the way takes the hit.");
    return;
  }
  if (chance(dodge_chance_of(derived.dodge, ent_crit_rating(npc_ent)) / 100)) {
    log("Player dodged ranged shot from " + fac_label(npc_ent.fac) + " " + entx(npc_ent.name) + ".", "good");
    return;
  }
  var dm = dm0;
  log(fac_label(npc_ent.fac) + " " + entx(npc_ent.name) + " shoots player for " + numx(dm) + " damage.", "bad");
  hurt_hero(dm, null, "a shot from " + fac_label(npc_ent.fac) + " " + npc_ent.name);
}

function guard_on_duty(npc_ent) {
  var ph = day_phase();
  if (npc_ent.shift == "night") return ph == "night" || ph == "dusk";
  return ph == "day" || ph == "dawn";
}

function town_wander(npc_ent) {
  if (npc_ent.patrol && npc_ent.patrol.length && npc_ent.anchor) {
    if (guard_on_duty(npc_ent)) {
      var pi = npc_ent.pat_i || 0;
      var tgt = npc_ent.patrol[pi % npc_ent.patrol.length];
      if (dist(npc_ent.x, npc_ent.y, tgt.x, tgt.y) <= 1) {
        npc_ent.pat_i = (pi + 1) % npc_ent.patrol.length;
        tgt = npc_ent.patrol[npc_ent.pat_i];
      }
      if (dist(npc_ent.x, npc_ent.y, tgt.x, tgt.y) > 1) step_toward(npc_ent, tgt);
      return;
    }
    var post = npc_ent.patrol[0];
    if (dist(npc_ent.x, npc_ent.y, post.x, post.y) > 2) {
      step_toward(npc_ent, post);
      return;
    }
  }
  var lim = npc_ent.anchor_r || 7;
  var dx = roll(-1, 1),
    dy = roll(-1, 1);
  var nx = npc_ent.x + dx,
    ny = npc_ent.y + dy;
  if (!npc_pass(nx, ny)) return;
  if (dist(nx, ny, npc_ent.anchor.x, npc_ent.anchor.y) > lim) return;
  var ox = npc_ent.x,
    oy = npc_ent.y;
  npc_ent.x = nx;
  npc_ent.y = ny;
  ix_move(npc_ent, ox, oy);
}

function npc_nearest_foe(npc_ent) {
  var hero_ent = hero();
  var best = null,
    bd = 99999;
  if (stance(npc_ent.fac, "player") < 0) {
    best = { kind: "player", ent: hero_ent, pos: hero_ent.pos };
    bd = dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y);
  }
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (stance(npc_ent.fac, mob_ent.fac) >= 0) return;
    var dist_val = dist(npc_ent.x, npc_ent.y, mob_ent.x, mob_ent.y);
    if (dist_val < bd) {
      bd = dist_val;
      best = { kind: "mob", ent: mob_ent, pos: { x: mob_ent.x, y: mob_ent.y } };
    }
  });
  return best;
}

function npc_wander(npc_ent) {
  var dx = roll(-1, 1),
    dy = roll(-1, 1);
  if (npc_pass(npc_ent.x + dx, npc_ent.y + dy)) {
    var ox = npc_ent.x,
      oy = npc_ent.y;
    npc_ent.x += dx;
    npc_ent.y += dy;
    ix_move(npc_ent, ox, oy);
  }
}

function npc_pass(wx, wy) {
  if (!passable(wx, wy)) return false;
  if (mob_at(wx, wy)) return false;
  if (npc_at(wx, wy)) return false;
  var hero_ent = hero();
  if (hero_ent.pos.x == wx && hero_ent.pos.y == wy) return false;
  return true;
}

function npc_hit_mob(npc_ent, mob_ent) {
  if (!melee_line(npc_ent.x, npc_ent.y, mob_ent.x, mob_ent.y)) {
    step_toward(npc_ent, mob_ent);
    return;
  }
  fx_attack(npc_ent.x, npc_ent.y, mob_ent.x, mob_ent.y, "melee");
  var atk_v = npc_ent.atk + job_flat(npc_ent, "atk") + job_pack_bonus(npc_ent);
  if (job_skill_id(npc_ent) == "ambush" || job_skill_id(npc_ent) == "firstshot") atk_v = Math.round(atk_v * job_open_bonus(npc_ent));
  var dm = Math.max(1, Math.round(atk_v * (0.85 + rnd() * 0.3) - (mob_ent.def + job_flat(mob_ent, "def")) * 0.4));
  npc_ent.job_hit_t = STATE.turn;
  mob_ent.hp -= dm;
  mob_ent.mark = 8;
  taunt_set(mob_ent, "npc", npc_ent.id);
  if (npc_ent.aid == 1 && stance(mob_ent.fac, "player") < 0) aid_rel_bump(npc_ent);
  log(
    fac_label(npc_ent.fac) +
      " " +
      npc_ent.name +
      " hits " +
      mob_ent.name +
      " for " +
      dm +
      " (" +
      Math.max(0, mob_ent.hp) +
      "/" +
      mob_ent.hp_max +
      " HP).",
  );
  if (mob_ent.hp <= 0) mob_die(mob_ent, npc_ent.name);
}

function mob_hit_npc(mob_ent, npc_ent) {
  if (!melee_line(mob_ent.x, mob_ent.y, npc_ent.x, npc_ent.y)) {
    step_toward(mob_ent, npc_ent);
    return;
  }
  fx_attack(mob_ent.x, mob_ent.y, npc_ent.x, npc_ent.y, "melee");
  var atk_v = mob_ent.atk + job_flat(mob_ent, "atk") + job_pack_bonus(mob_ent);
  if (job_skill_id(mob_ent) == "ambush") atk_v = Math.round(atk_v * job_open_bonus(mob_ent));
  var dm = Math.max(1, Math.round(atk_v * (0.85 + rnd() * 0.3) - (npc_ent.def + job_flat(npc_ent, "def")) * 0.5));
  mob_ent.job_hit_t = STATE.turn;
  npc_ent.hp -= dm;
  taunt_set(npc_ent, "mob", mob_ent.id);
  log(
    mob_ent.name +
      " hits " +
      fac_label(npc_ent.fac) +
      " " +
      npc_ent.name +
      " for " +
      dm +
      " (" +
      Math.max(0, npc_ent.hp) +
      "/" +
      npc_ent.hp_max +
      " HP).",
    "bad",
  );
  if (npc_ent.hp <= 0) npc_die(npc_ent, mob_ent.name);
}

function mob_shoot_npc(mob_ent, npc_ent) {
  if (!los_clear(mob_ent.x, mob_ent.y, npc_ent.x, npc_ent.y)) {
    step_toward(mob_ent, npc_ent);
    return;
  }
  var block = shot_first_block(mob_ent.x, mob_ent.y, npc_ent.x, npc_ent.y);
  if (mob_ent.ammo > 0) mob_ent.ammo--;
  fx_attack(mob_ent.x, mob_ent.y, block ? block.x : npc_ent.x, block ? block.y : npc_ent.y, "shot", "#ff8f7a");
  var dm = Math.max(1, Math.round(mob_ent.atk * 0.8 * (0.85 + rnd() * 0.3) - npc_ent.def * 0.3));
  if (block && block.kind != "ent") {
    shot_absorb(block, dm, mob_ent.name);
    return;
  }
  if (block && block.kind == "ent") {
    var blocker = block.ent_at;
    if (blocker && blocker !== npc_ent) {
      blocker.hp -= dm;
      blocker.mark = 8;
      taunt_set(blocker, "mob", mob_ent.id);
      fx_dmg(blocker.x, blocker.y, dm, "#ff8f7a", hurt_scale_of(blocker, dm));
      log(mob_ent.name + " shoots, but " + entx(blocker.name) + " in the way takes the hit.", "bad");
      if (npc_at(blocker.x, blocker.y) === blocker) npc_die(blocker, mob_ent.name);
      else if (blocker.hp <= 0) mob_die(blocker, mob_ent.name);
      return;
    }
  }
  npc_ent.hp -= dm;
  taunt_set(npc_ent, "mob", mob_ent.id);
  log(
    mob_ent.name +
      " shoots " +
      fac_label(npc_ent.fac) +
      " " +
      npc_ent.name +
      " for " +
      dm +
      " (" +
      Math.max(0, npc_ent.hp) +
      "/" +
      npc_ent.hp_max +
      " HP).",
    "bad",
  );
  if (npc_ent.hp <= 0) npc_die(npc_ent, mob_ent.name);
}

function npc_hit_player(npc_ent) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  if (!melee_line(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y)) {
    step_toward(npc_ent, hero_ent.pos);
    return;
  }
  fx_attack(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y, "melee");
  npc_ent.player_aggressor = 1;
  fac_aggro_set(npc_ent.fac);
  var dodge_p = derived.dodge + (job_skill_id(hero_ent) == "swift" ? 10 : 0);
  if (chance(dodge_p / 100)) {
    log("Player dodged attack from " + fac_label(npc_ent.fac) + " " + entx(npc_ent.name) + ".", "good");
    return;
  }
  var dm = Math.max(
    1,
    Math.round((npc_ent.atk + job_flat(npc_ent, "atk")) * (0.85 + rnd() * 0.3) - (derived.def + guard_val(hero_ent) + job_flat(hero_ent, "def")) * 0.5),
  );
  npc_ent.job_hit_t = STATE.turn;
  log(fac_label(npc_ent.fac) + " " + entx(npc_ent.name) + " hits player for " + numx(dm) + " damage.", "bad");
  hurt_hero(dm, null, fac_label(npc_ent.fac) + " " + npc_ent.name);
}

function spec_death_record(npc_ent, killer) {
  if (!STATE.dead_specials) STATE.dead_specials = {};
  var home = npc_ent.anchor || { x: npc_ent.x, y: npc_ent.y };
  var key = npc_ent.tn || String(gkey(home.x, home.y));
  STATE.dead_specials[key] = {
    tn: npc_ent.tn || "",
    role: npc_ent.role || "traveler",
    fac: npc_ent.fac || "town",
    name: npc_ent.name || "folk",
    sex: npc_ent.sex || "male",
    job: npc_ent.job || null,
    anchor_r: npc_ent.anchor_r || 0,
    home: { x: home.x, y: home.y, z: WORLD.z || 0 },
    day: STATE.day,
    killer: killer || "unknown",
  };
  return key;
}

function spec_gear_ring(npc_ent) {
  if (!npc_ent.gear) npc_ent.gear = {};
  if (npc_ent.gear.acc) return;
  var spec = DATA.items.special.reborn_ring;
  var it = {
    id: uid(),
    kind: spec.kind,
    slot: spec.slot,
    name: spec.name,
    tier: 1,
    rar: spec.rar,
    price: spec.price,
    text: spec.text,
  };
  item_mass(it);
  npc_ent.gear.acc = it;
}

function spec_state_reset(ent) {
  ent.chase_cc = null;
  ent.grudge_kind = null;
  ent.grudge_id = null;
  ent.grudge_t = 0;
  ent.mark = 0;
  ent.stun = 0;
  ent.calm = 0;
  ent.wet_slow = 0;
  ent.panic = 0;
  ent.fear = null;
  ent.enrage_t = 0;
  ent.player_aggressor = 0;
  ent.aid = null;
  ent.aid_cd = 0;
  if (ent.hp == null || !isFinite(ent.hp) || ent.hp <= 0) ent.hp = 24;
  if (ent.hp_max == null || !isFinite(ent.hp_max) || ent.hp_max < ent.hp) ent.hp_max = ent.hp;
  if (ent.atk == null || !isFinite(ent.atk) || ent.atk < 1) ent.atk = 4;
  if (ent.def == null || !isFinite(ent.def) || ent.def < 0) ent.def = 1;
  if (ent.sight == null || !isFinite(ent.sight) || ent.sight < 1) ent.sight = 6;
}

function spec_reborn_make(rec) {
  var ent = gen_npc(rec.role, rec.home.x, rec.home.y);
  ent.name = rec.name;
  if (rec.sex) ent.sex = rec.sex;
  ent.spec = 1;
  ent.wander = 1;
  ent.anchor = { x: rec.home.x, y: rec.home.y };
  if (rec.anchor_r) ent.anchor_r = rec.anchor_r;
  if (rec.tn) {
    ent.tn = rec.tn;
    STATE.town_chests = STATE.town_chests || {};
    Object.keys(STATE.town_chests).forEach((key) => {
      if (STATE.town_chests[key].tn != rec.tn) return;
      STATE.town_chests[key].owner = ent.id;
      ent.chest_key = key;
    });
  }
  spec_state_reset(ent);
  ent.hp = ent.hp_max;
  spec_gear_ring(ent);
  return ent;
}

function respawn_spot_near(hx, hy) {
  if (passable(hx, hy) && !mob_at(hx, hy) && !npc_at(hx, hy)) return { x: hx, y: hy };
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      var nx = hx + dx,
        ny = hy + dy;
      if (passable(nx, ny) && !mob_at(nx, ny) && !npc_at(nx, ny)) return { x: nx, y: ny };
    }
  return null;
}

function respawn_check_specials() {
  if (!STATE.dead_specials) return;
  var keys = Object.keys(STATE.dead_specials);
  for (var idx = 0; idx < keys.length; idx++) {
    var rec = STATE.dead_specials[keys[idx]];
    if (!rec || !rec.home) {
      delete STATE.dead_specials[keys[idx]];
      continue;
    }
    if (STATE.day <= rec.day) continue;
    if ((rec.home.z || 0) != (WORLD.z || 0)) continue;
    if (rec.tn && npc_by_tn(rec.tn)) {
      delete STATE.dead_specials[keys[idx]];
      continue;
    }
    var spot = respawn_spot_near(rec.home.x, rec.home.y);
    if (!spot) continue;
    var reborn = spec_reborn_make(rec);
    reborn.x = spot.x;
    reborn.y = spot.y;
    add_npc(reborn);
    delete STATE.dead_specials[keys[idx]];
    log(
      "The reborn ring of " +
        entx(reborn.name) +
        " flares at dawn — they rise again at home.",
      "good",
    );
  }
}

function npc_die(npc_ent, killer) {
  if (npc_ent.spec) {
    spec_death_record(npc_ent, killer);
    if (npc_ent.tn) {
      STATE.dead_tn = STATE.dead_tn || [];
      if (STATE.dead_tn.indexOf(npc_ent.tn) < 0) STATE.dead_tn.push(npc_ent.tn);
    }
    log(
      "The reborn ring on " +
        entx(npc_ent.name) +
        " flares — the body fades, bound for home to rise at dawn.",
      "sys",
    );
    WORLD.npcs = WORLD.npcs.filter((wx) => wx !== npc_ent);
    ix_zap(npc_ent);
    ach_count();
    return;
  }
  log(
    "NPC died: " + fac_label(npc_ent.fac) + " " + npc_ent.name + ". Killer: " + killer + ".",
    "warn",
  );
  if (npc_ent.tn) {
    STATE.dead_tn = STATE.dead_tn || [];
    if (STATE.dead_tn.indexOf(npc_ent.tn) < 0) STATE.dead_tn.push(npc_ent.tn);
  }
  ent_drop_inv(npc_ent.x, npc_ent.y, npc_ent.inv);
  if (npc_ent.stock && npc_ent.stock.length) {
    WORLD.ground.push({ kind: "item", x: npc_ent.x, y: npc_ent.y, it: pick(npc_ent.stock) });
  }
  WORLD.ground.push({ kind: "item", x: npc_ent.x, y: npc_ent.y, it: gen_corpse("humanoid corpse") });
  WORLD.npcs = WORLD.npcs.filter((wx) => wx !== npc_ent);
  ix_zap(npc_ent);
}

function step_mob(mob_ent, hero_ent) {
  step_toward(mob_ent, hero_ent.pos);
}

function chase_step(fx, fy, tx, ty, pass, terrain, budget) {
  if (typeof terrain != "function") terrain = pass;
  var wrap = (wx, wy) => {
    if (wx == fx && wy == fy) return true;
    if (Math.max(Math.abs(wx - fx), Math.abs(wy - fy)) > 26) return false;
    if (wx == tx && wy == ty) return terrain(wx, wy);
    return pass(wx, wy);
  };
  var path = path_find(fx, fy, tx, ty, wrap, budget || 700);
  if (!path || !path.length) return null;
  var st = path[0];
  if (st[0] == tx && st[1] == ty) return null;
  return [st[0] - fx, st[1] - fy];
}

function chase_safe_blocked(ent, nx, ny) {
  if (!safe_zone_at(nx, ny)) return false;
  if (stance(ent.fac, "player") < 0) return true;
  return !!ent.player_aggressor;
}

function water_slow_apply(ent) {
  if (!is_swim(ent.x, ent.y)) return;
  var spd_v = ent.spd == null ? 10 : ent.spd;
  if (spd_v >= WATER_SLOW_SPD) return;
  if (spd_v < 9) ent.wet_slow = 2;
  else ent.wet_slow = 1;
}

function step_greedy_pick(ent, pos) {
  var dx = sgn(pos.x - ent.x),
    dy = sgn(pos.y - ent.y);
  var opts = [
    [dx, dy],
    [dx, 0],
    [0, dy],
  ];
  if (Math.abs(pos.x - ent.x) < Math.abs(pos.y - ent.y))
    opts = [
      [dx, dy],
      [0, dy],
      [dx, 0],
    ];
  var best_i = -1,
    best_c = 1e9;
  for (var idx = 0; idx < opts.length; idx++) {
    var nx = ent.x + opts[idx][0],
      ny = ent.y + opts[idx][1];
    if (!mob_pass(nx, ny)) continue;
    if (chase_safe_blocked(ent, nx, ny)) continue;
    var dist_val = tile_cost(nx, ny) + dist(nx, ny, pos.x, pos.y) * 0.1;
    if (dist_val < best_c) {
      best_c = dist_val;
      best_i = idx;
    }
  }
  if (best_i < 0) return null;
  return opts[best_i];
}

function step_move_ent(ent, move_d) {
  var ox2 = ent.x,
    oy2 = ent.y;
  ent.x += move_d[0];
  ent.y += move_d[1];
  ix_move(ent, ox2, oy2);
  water_slow_apply(ent);
}

function chase_stuck_track(ent, pos, d0) {
  if (ent.chase_tk_x != pos.x || ent.chase_tk_y != pos.y) {
    ent.chase_tk_x = pos.x;
    ent.chase_tk_y = pos.y;
    ent.chase_stuck = 0;
    return;
  }
  var d1 = dist(ent.x, ent.y, pos.x, pos.y);
  if (d1 >= d0 - 0.25) ent.chase_stuck = (ent.chase_stuck || 0) + 1;
  else ent.chase_stuck = 0;
}

function step_toward(ent, pos) {
  var far_step = dist(ent.x, ent.y, pos.x, pos.y) > 12;
  var cc = ent.chase_cc;
  if (cc && far_step == cc.far && cc.tx == pos.x && cc.ty == pos.y && cc.left > 0 && cc.dx != null) {
    if (mob_pass(ent.x + cc.dx, ent.y + cc.dy) && !chase_safe_blocked(ent, ent.x + cc.dx, ent.y + cc.dy)) {
      cc.left--;
      step_move_ent(ent, [cc.dx, cc.dy]);
      return;
    }
    ent.chase_cc = null;
  }
  if (far_step) {
    var d0 = dist(ent.x, ent.y, pos.x, pos.y);
    if ((ent.chase_stuck || 0) < 3) {
      var greedy = step_greedy_pick(ent, pos);
      if (greedy) {
        step_move_ent(ent, greedy);
        chase_stuck_track(ent, pos, d0);
        return;
      }
    }
    var stuck_step = chase_step(ent.x, ent.y, pos.x, pos.y, mob_pass, mob_terrain, 220);
    if (stuck_step && !chase_safe_blocked(ent, ent.x + stuck_step[0], ent.y + stuck_step[1])) {
      ent.chase_cc = { tx: pos.x, ty: pos.y, dx: stuck_step[0], dy: stuck_step[1], left: 2, far: 1 };
      step_move_ent(ent, stuck_step);
    } else ent.chase_cc = null;
    chase_stuck_track(ent, pos, d0);
    return;
  }
  var step = chase_step(ent.x, ent.y, pos.x, pos.y, mob_pass, mob_terrain, 260);
  if (step && chase_safe_blocked(ent, ent.x + step[0], ent.y + step[1])) step = null;
  if (step) {
    ent.chase_cc = { tx: pos.x, ty: pos.y, dx: step[0], dy: step[1], left: 2, far: 0 };
    step_move_ent(ent, step);
    return;
  }
  ent.chase_cc = null;
  var greedy_near = step_greedy_pick(ent, pos);
  if (greedy_near) step_move_ent(ent, greedy_near);
}

function wander_mob(mob_ent) {
  var dx = roll(-1, 1),
    dy = roll(-1, 1);
  if (mob_pass(mob_ent.x + dx, mob_ent.y + dy)) {
    if (mob_ent.fac != "beast" && safe_zone_at(mob_ent.x + dx, mob_ent.y + dy)) return;
    var omx = mob_ent.x,
      omy = mob_ent.y;
    mob_ent.x += dx;
    mob_ent.y += dy;
    ix_move(mob_ent, omx, omy);
    water_slow_apply(mob_ent);
  }
}

function mob_pass(wx, wy) {
  if (!mob_terrain(wx, wy)) return false;
  if (mob_at(wx, wy)) return false;
  if (npc_at(wx, wy)) return false;
  var hero_ent = hero();
  if (hero_ent.pos.x == wx && hero_ent.pos.y == wy) return false;
  return true;
}

function mob_terrain(wx, wy) {
  if (!chunk_ready(wx, wy)) return false;
  if (!passable(wx, wy) && tile_at(wx, wy) != "w" && tile_at(wx, wy) != "v") return false;
  if ("tbHUDFu".indexOf(tile_at(wx, wy)) >= 0) return false;
  if (tile_at(wx, wy) == "o") return false;
  return true;
}

function guard_val(hero_ent) {
  var gv = 0;
  if (hero_ent.buff.def) gv = hero_ent.buff.def.v;
  return gv;
}

function mob_swing(mob_ent) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  if (!melee_line(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y)) {
    step_toward(mob_ent, hero_ent.pos);
    return;
  }
  fx_attack(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y, "melee");
  mob_ent.mark = 8;
  mob_ent.player_aggressor = 1;
  fac_aggro_set(mob_ent.fac);
  if (chance(dodge_chance_of(derived.dodge, ent_crit_rating(mob_ent)) / 100)) {
    log("Player dodged attack from " + entx(mob_ent.name) + ".", "good");
    hero_counter(mob_ent);
    return;
  }
  var dm = Math.max(
    1,
    Math.round(mob_ent.atk * (0.85 + rnd() * 0.3) - (derived.def + guard_val(hero_ent)) * 0.5),
  );
  log(entx(mob_ent.name) + " hits player for " + numx(dm) + " damage.", "bad");
  HURT_VOICE.next = mob_hit_sfx_name(mob_ent);
  hurt_hero(dm, null, mob_ent.name);
  hero_counter(mob_ent);
}

function hero_counter(mob_ent) {
  if (!SET.act_counter) return;
  if (!mob_ent || mob_ent.hp <= 0) return;
  var hero_ent = hero();
  if (dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 1) return;
  if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, mob_ent.x, mob_ent.y)) return;
  var dm = Math.max(1, Math.round(calc_derived(hero_ent).atk * 0.5 - mob_ent.def * 0.3));
  mob_ent.hp -= dm;
  mob_ent.mark = 8;
  taunt_set(mob_ent, "player", hero_ent.id);
  fx_dmg(mob_ent.x, mob_ent.y, dm, "#ffd76b", hurt_scale_of(mob_ent, dm));
  AUD.play("counter", 0.5, 1);
  STATE.counter_debt = 1;
  log("You counterattack " + entx(mob_ent.name) + " for " + numx(dm) + " — the effort costs your next turn.", "good");
  if (mob_ent.hp <= 0) mob_die(mob_ent);
}

function mob_hit_mob(mob_ent, m2) {
  if (!melee_line(mob_ent.x, mob_ent.y, m2.x, m2.y)) {
    step_toward(mob_ent, m2);
    return;
  }
  fx_attack(mob_ent.x, mob_ent.y, m2.x, m2.y, "melee");
  var dm = Math.max(1, Math.round(mob_ent.atk * (0.85 + rnd() * 0.3) - m2.def * 0.4));
  m2.hp -= dm;
  m2.mark = 8;
  taunt_set(m2, "mob", mob_ent.id);
  if (stance(mob_ent.fac, "player") > 0 && stance(m2.fac, "player") < 0) aid_rel_bump(mob_ent);
  log(
    mob_ent.name +
      " hits " +
      m2.name +
      " for " +
      dm +
      " (" +
      Math.max(0, m2.hp) +
      "/" +
      m2.hp_max +
      " HP).",
  );
  if (m2.hp <= 0) mob_die(m2, mob_ent.name);
}

function mob_shoot_mob(mob_ent, m2) {
  if (!los_clear(mob_ent.x, mob_ent.y, m2.x, m2.y)) {
    step_toward(mob_ent, m2);
    return;
  }
  if (mob_ent.ammo > 0) mob_ent.ammo--;
  fx_attack(mob_ent.x, mob_ent.y, m2.x, m2.y, "shot", "#ff8f7a");
  var dm = Math.max(1, Math.round(mob_ent.atk * 0.8 * (0.85 + rnd() * 0.3) - m2.def * 0.3));
  m2.hp -= dm;
  m2.mark = 8;
  taunt_set(m2, "mob", mob_ent.id);
  if (stance(mob_ent.fac, "player") > 0 && stance(m2.fac, "player") < 0) aid_rel_bump(mob_ent);
  log(mob_ent.name + " shoots " + entx(m2.name) + " for " + numx(dm) + " damage.");
  if (m2.hp <= 0) mob_die(m2, mob_ent.name);
}

function mob_shoot(mob_ent) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  if (!los_clear(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y)) {
    step_toward(mob_ent, hero_ent.pos);
    return;
  }
  var block = shot_first_block(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y);
  if (mob_ent.ammo > 0) mob_ent.ammo--;
  fx_attack(mob_ent.x, mob_ent.y, block ? block.x : hero_ent.pos.x, block ? block.y : hero_ent.pos.y, "shot", "#ff8f7a");
  mob_ent.mark = 8;
  mob_ent.player_aggressor = 1;
  fac_aggro_set(mob_ent.fac);
  var dm0 = Math.max(
    1,
    Math.round(mob_ent.atk * 0.8 * (0.85 + rnd() * 0.3) - derived.def * 0.3),
  );
  if (block && block.kind != "ent") {
    shot_absorb(block, dm0, mob_ent.name);
    log(entx(mob_ent.name) + " shoots, but something in the way takes the hit.");
    return;
  }
  if (block && block.kind == "ent") {
    var blocker = block.ent_at;
    if (blocker) {
      blocker.hp -= dm0;
      blocker.mark = 8;
      taunt_set(blocker, "mob", mob_ent.id);
      fx_dmg(blocker.x, blocker.y, dm0, "#ff8f7a", hurt_scale_of(blocker, dm0));
      log(mob_ent.name + " shoots, but " + entx(blocker.name) + " in the way takes the hit.", "bad");
      if (npc_at(blocker.x, blocker.y) === blocker) npc_die(blocker, mob_ent.name);
      else if (blocker.hp <= 0) mob_die(blocker, mob_ent.name);
      return;
    }
  }
  if (chance(dodge_chance_of(derived.dodge, ent_crit_rating(mob_ent)) / 100)) {
    log("Player dodged ranged shot from " + entx(mob_ent.name) + ".", "good");
    return;
  }
  var dm = dm0;
  log(entx(mob_ent.name) + " shoots player for " + numx(dm) + " damage.", "bad");
  HURT_VOICE.next = "wbow";
  hurt_hero(dm, null, "a shot from " + mob_ent.name);
}

function ent_drop_inv(wx, wy, inv) {
  if (!inv || !inv.length) return;
  inv.forEach((it) => {
    if (it.kind == "ammo" && (it.n || 0) <= 0) return;
    WORLD.ground.push({ kind: "item", x: wx, y: wy, it: it });
  });
}

function drop_held_gear(mob_ent) {
  var held = mob_ent.gear && mob_ent.gear.hand_r;
  if (!held || !held.kind) return;
  var out = rnd();
  if (out < 0.2) {
    if (VIS.get(mob_ent.x + "," + mob_ent.y))
      log("The " + entx(held.name) + " its bearer carried shatters on the ground — nothing left.", "sys");
    return;
  }
  if (out < 0.45) held.cond = roll(10, 45);
  else if (out < 0.6) held.cond = roll(46, 75);
  if (held.cond != null && held.cond <= 0) {
    if (VIS.get(mob_ent.x + "," + mob_ent.y))
      log("The " + entx(held.name) + " breaks beyond field repair.", "sys");
    return;
  }
  WORLD.ground.push({ kind: "item", x: mob_ent.x, y: mob_ent.y, it: held });
  if (held.cond != null && held.cond < 100 && VIS.get(mob_ent.x + "," + mob_ent.y))
    log("The " + entx(held.name) + " clatters down, worn to " + held.cond + "% condition.", "sys");
}

function mob_die(mob_ent, killer) {
  var hero_ent = hero();
  var by = killer || "player";
  log("Hostile died: " + entx(mob_ent.name) + ". Killer: " + by + ".", "good");
  if (typeof fauna_witness_death == "function")
    fauna_witness_death(mob_ent.x, mob_ent.y, by == "player");
  if (!killer) {
    ACH.counters.kills++;
    gain_xp(mob_ent.xp);
  }
  var animal = mob_ent.fac == "beast" || mob_ent.prey;
  if (mob_ent.gold > 0) WORLD.ground.push({ kind: "gold", x: mob_ent.x, y: mob_ent.y, n: mob_ent.gold });
  ent_drop_inv(mob_ent.x, mob_ent.y, mob_ent.inv);
  if (mob_ent.gear && mob_ent.gear.hand_r) drop_held_gear(mob_ent);
  var corpse_name = mob_corpse_name(mob_ent);
  if (corpse_name) {
    if (mob_ent.prey || chance(0.5)) {
      var corpse = gen_corpse(corpse_name);
      WORLD.ground.push({ kind: "item", x: mob_ent.x, y: mob_ent.y, it: corpse });
      if (VIS.get(mob_ent.x + "," + mob_ent.y)) log("The body falls — a whole corpse, still warm.", "good");
    } else if ((mob_ent.fac == "beast" || mob_ent.fac == "bandit") && chance(0.5)) {
      var meat = gen_raw_meat();
      WORLD.ground.push({ kind: "item", x: mob_ent.x, y: mob_ent.y, it: meat });
      if (VIS.get(mob_ent.x + "," + mob_ent.y)) log("The carcass yields raw meat. Cook it before eating.", "good");
    }
  }
  var loot_p = 0.18 + hero_ent.stats.luk * 0.008 + STATE.dials.loot * 0.08 + tree_rank(hero_ent, "forage1") * 0.05;
  if (!animal && chance(loot_p)) {
    var it = gen_item(Math.max(1, Math.round(mob_ent.danger * 0.7)));
    WORLD.ground.push({ kind: "item", x: mob_ent.x, y: mob_ent.y, it: it });
  }
  if (mob_ent.boss) {
    ACH.counters.bosses++;
    fame(2);
    log("Boss died: " + entx(mob_ent.name) + ".", "sys");
    var goal = goal_for();
    if (mob_ent.goal == STATE.act && goal.t == "slay") goal_done();
    if (mob_ent.final) open_resolution();
  }
  WORLD.mobs = WORLD.mobs.filter((wx) => wx !== mob_ent);
  ix_zap(mob_ent);
  ach_count();
}
