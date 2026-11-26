function fauna_step_away(mob_ent, threat_pos) {
  var best = null;
  var bd = dist(mob_ent.x, mob_ent.y, threat_pos.x, threat_pos.y);
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      var nx = mob_ent.x + dx,
        ny = mob_ent.y + dy;
      if (!mob_pass(nx, ny)) continue;
      var dv = dist(nx, ny, threat_pos.x, threat_pos.y);
      if (dv > bd) {
        bd = dv;
        best = { x: nx, y: ny };
      }
    }
  if (!best) return false;
  var ox = mob_ent.x,
    oy = mob_ent.y;
  mob_ent.x = best.x;
  mob_ent.y = best.y;
  ix_move(mob_ent, ox, oy);
  return true;
}

function fauna_threat(mob_ent) {
  var hero_ent = hero();
  var best = null,
    bd = 99999;
  if (stance(mob_ent.fac, "player") < 0) {
    bd = dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y);
    best = { kind: "player", ent: hero_ent, pos: hero_ent.pos };
  }
  WORLD.mobs.forEach((m2) => {
    if (m2 == mob_ent || m2.hp <= 0) return;
    var fears = stance(mob_ent.fac, m2.fac) < 0 || (m2.fac == "beast" && !m2.prey);
    if (!fears) return;
    var dv = dist(mob_ent.x, mob_ent.y, m2.x, m2.y);
    if (dv < bd) {
      bd = dv;
      best = { kind: "mob", ent: m2, pos: { x: m2.x, y: m2.y } };
    }
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (stance(mob_ent.fac, npc_ent.fac) >= 0) return;
    var dv = dist(mob_ent.x, mob_ent.y, npc_ent.x, npc_ent.y);
    if (dv < bd) {
      bd = dv;
      best = { kind: "npc", ent: npc_ent, pos: { x: npc_ent.x, y: npc_ent.y } };
    }
  });
  if (!best) return null;
  if (bd > mob_sight(mob_ent) + 2) return null;
  return best;
}

function fauna_flee(mob_ent) {
  var threat = fauna_threat(mob_ent);
  if (!threat && mob_ent.fear) threat = { kind: "fear", ent: null, pos: mob_ent.fear };
  if (!threat) {
    if (chance(0.2)) wander_mob(mob_ent);
    return;
  }
  var near = dist(mob_ent.x, mob_ent.y, threat.pos.x, threat.pos.y) <= 3;
  if (near || mob_ent.hp < mob_ent.hp_max || chance(0.6)) fauna_step_away(mob_ent, threat.pos);
  if (mob_ent.fear && dist(mob_ent.x, mob_ent.y, mob_ent.fear.x, mob_ent.fear.y) > 10) mob_ent.fear = null;
}

function fauna_witness_death(wx, wy, by_player) {
  WORLD.mobs.forEach((w2) => {
    if (w2.hp <= 0 || w2.fac != "beast") return;
    if (dist(w2.x, w2.y, wx, wy) > 9) return;
    if (w2.prey) {
      w2.panic = roll(4, 8);
      w2.fear = { x: wx, y: wy };
      return;
    }
    if (by_player) {
      w2.enrage_t = STATE.turn;
      taunt_set(w2, "player", hero().id);
    }
  });
}

function fauna_kind_of(mob_ent) {
  if (mob_ent.kind) return String(mob_ent.kind);
  return String(mob_ent.name || "beast");
}

function shoo_mob(mob_ent) {
  var hero_ent = hero();
  var moved = fauna_step_away(mob_ent, hero_ent.pos);
  if (moved) {
    if (typeof fx_say == "function") fx_say(mob_ent.x, mob_ent.y, beast_line(mob_ent));
    log("The " + fauna_kind_of(mob_ent) + " shuffles aside.");
    return;
  }
  beast_say(mob_ent);
  log(entx(mob_ent.name) + " blocks the way.");
}

function mob_corpse_name(mob_ent) {
  if (mob_ent.fac == "undead" || mob_ent.fac == "riftspawn") return null;
  if (mob_ent.fac == "beast") return "beast corpse";
  return "humanoid corpse";
}

function healer_cure_ills() {
  var hero_ent = hero();
  cure_ill(hero_ent);
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 6) return;
    cure_ill(npc_ent);
  });
}

function corpse_pile_near(wx, wy, tmp_r) {
  var found = null,
    bd = 99999;
  WORLD.ground.forEach((tmp_g) => {
    if (!tmp_g || tmp_g.kind != "item" || !tmp_g.it) return;
    if (!tmp_g.it.raw || !tmp_g.it.cook_n || !/corpse/i.test(tmp_g.it.name)) return;
    var dv = dist(tmp_g.x, tmp_g.y, wx, wy);
    if (dv > tmp_r) return;
    if (dv < bd) {
      bd = dv;
      found = tmp_g;
    }
  });
  return found;
}

function bury_npc_for(reg, pile) {
  var best = null,
    bd = 99999;
  WORLD.npcs.forEach((npc_ent) => {
    if (!npc_ent.anchor) return;
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (dist(npc_ent.x, npc_ent.y, reg.x, reg.y) > (reg.r || TOWN_R) + 2) return;
    var dv = dist(npc_ent.x, npc_ent.y, pile.x, pile.y);
    if (dv < bd) {
      bd = dv;
      best = npc_ent;
    }
  });
  return best;
}

function bury_pick() {
  var hero_ent = hero();
  for (var idx = 0; idx < WORLD.towns.length; idx++) {
    var reg = WORLD.towns[idx];
    if (dist(reg.x, reg.y, hero_ent.pos.x, hero_ent.pos.y) > (reg.r || TOWN_R) + 8) continue;
    var tmp_p = corpse_pile_near(reg.x, reg.y, reg.r || TOWN_R);
    if (!tmp_p) continue;
    var npc_ent = bury_npc_for(reg, tmp_p);
    if (!npc_ent) continue;
    return { reg: reg, pile: tmp_p, npc: npc_ent };
  }
  return null;
}

function bury_step(npc_ent, pile) {
  var dx = sgn(pile.x - npc_ent.x),
    dy = sgn(pile.y - npc_ent.y);
  var opts = [
    [dx, dy],
    [dx, 0],
    [0, dy],
  ];
  for (var idx = 0; idx < opts.length; idx++) {
    var nx = npc_ent.x + opts[idx][0],
      ny = npc_ent.y + opts[idx][1];
    if (!npc_pass(nx, ny)) continue;
    var ox = npc_ent.x,
      oy = npc_ent.y;
    npc_ent.x = nx;
    npc_ent.y = ny;
    ix_move(npc_ent, ox, oy);
    return;
  }
}

function town_bury_tick() {
  if (!WORLD.towns.length || !WORLD.ground.length) return;
  var found = bury_pick();
  if (!found) return;
  var dv = dist(found.npc.x, found.npc.y, found.pile.x, found.pile.y);
  if (dv > 1) {
    bury_step(found.npc, found.pile);
    return;
  }
  WORLD.ground = WORLD.ground.filter((tmp_g) => tmp_g !== found.pile);
  log("The folk of " + found.reg.name + " bury their dead.", "sys");
}
