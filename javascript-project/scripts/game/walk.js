var MAP = { walk: null, timer: null, hit: 0 };
var HUNT_MAX_CHASE = 14;
var SHOOT_CHASE_MAX = 20;

function walk_hostile_near() {
  var hero_ent = STATE.hero;
  var found = false;
  WORLD.mobs.forEach((mob_ent) => {
    if (
      mob_ent.hp > 0 &&
      dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 6 &&
      !mob_ent.calm &&
      (stance(mob_ent.fac, "player") < 0 || mob_ent.player_aggressor || fac_aggro(mob_ent.fac)) &&
      !(mob_ent.x == MAP.walk.tx && mob_ent.y == MAP.walk.ty)
    )
      found = true;
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (
      npc_ent.hp != null &&
      npc_ent.hp > 0 &&
      dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 6 &&
      (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor || fac_aggro(npc_ent.fac))
    )
      found = true;
  });
  return found;
}

function walk_timer_start() {
  if (MAP.timer) clearInterval(MAP.timer);
  MAP.timer = setInterval(walk_step, walk_turn_ms());
}

function walk_turn_ms() {
  var ms = turn_ms_swim();
  if (STATE && STATE.hero && tree_rank(STATE.hero, "path1")) ms = Math.round(ms * 0.88);
  return Math.max(20, ms);
}

function walkable_near(tx, ty, max_r) {
  var hero_ent = STATE.hero;
  var best = null,
    best_d = 1e9;
  for (var ring = 1; ring <= max_r; ring++)
    for (var dy = -ring; dy <= ring; dy++)
      for (var dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != ring) continue;
        var nx = tx + dx,
          ny = ty + dy;
        if (!walkable(nx, ny) || mob_at(nx, ny) || npc_at(nx, ny)) continue;
        var spot_d = dist(hero_ent.pos.x, hero_ent.pos.y, nx, ny);
        var score = ring * 1000 + spot_d;
        if (score < best_d) {
          best_d = score;
          best = { x: nx, y: ny };
        }
      }
  return best;
}

function walk_pass_basic(wx, wy) {
  if (!walkable(wx, wy)) return false;
  if (mob_at(wx, wy) || npc_at(wx, wy)) return false;
  return true;
}

function walkable_near_path(tx, ty, max_r) {
  var hero_ent = STATE.hero;
  var cands = [];
  for (var ring = 1; ring <= max_r; ring++)
    for (var dy = -ring; dy <= ring; dy++)
      for (var dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != ring) continue;
        var nx = tx + dx,
          ny = ty + dy;
        if (!walkable(nx, ny) || mob_at(nx, ny) || npc_at(nx, ny)) continue;
        var score = ring * 1000 + dist(hero_ent.pos.x, hero_ent.pos.y, nx, ny);
        cands.push({ x: nx, y: ny, score: score });
      }
  cands.sort((tmp_a, tmp_b) => tmp_a.score - tmp_b.score);
  for (var idx = 0; idx < cands.length; idx++) {
    var tmp_c = cands[idx];
    if (tmp_c.x == hero_ent.pos.x && tmp_c.y == hero_ent.pos.y) return tmp_c;
    var tmp_p = path_find_cost(hero_ent.pos.x, hero_ent.pos.y, tmp_c.x, tmp_c.y, walk_pass_basic, tile_cost, 2600);
    if (tmp_p && tmp_p.length) return tmp_c;
  }
  return walkable_near(tx, ty, max_r);
}

function start_walk(tx, ty) {
  if (TRV) {
    travel_cancel("Travel cancelled.");
    return;
  }
  if (typeof carry_locked == "function" && carry_locked()) {
    log("You are too weighed down to move — drop something from your pack first.", "warn");
    refresh();
    return;
  }
  if (STATE.sleep && typeof sleep_move_break == "function") sleep_move_break();
  var keep = MAP.keep && MAP.keep.tx == tx && MAP.keep.ty == ty;
  MAP.keep = null;
  if (MAP.walk && MAP.walk.tx == tx && MAP.walk.ty == ty) {
    MAP.walk.warned = 1;
    walk_timer_start();
    walk_step();
    return;
  }
  stop_walk();
  ensure_area(tx, ty);
  ensure_line(STATE.hero.pos.x, STATE.hero.pos.y, tx, ty);
  var open_tgt = walkable(tx, ty);
  var path = null;
  if (open_tgt) {
    path = path_to(STATE.hero.pos.x, STATE.hero.pos.y, tx, ty);
    if (!path || !path.length) {
      var loose = path_to_clear(STATE.hero.pos.x, STATE.hero.pos.y, tx, ty);
      if (loose && loose.length) path = loose;
    }
  }
  if ((!path || !path.length) && open_tgt) {
    var near = walkable_near_path(tx, ty, 4);
    if (near && near.x == STATE.hero.pos.x && near.y == STATE.hero.pos.y) {
      log("No way onto that tile — you are on the closest open tile to it.", "sys");
      refresh();
      return;
    }
    if (near) {
      var near_path = path_to(STATE.hero.pos.x, STATE.hero.pos.y, near.x, near.y);
      if (near_path && near_path.length) {
        path = near_path;
        tx = near.x;
        ty = near.y;
        log("That tile is out of reach — heading to the closest open tile to it.", "sys");
      }
    }
  }
  if ((!path || !path.length) && !open_tgt) {
    var alt = walkable_near_path(tx, ty, 4);
    if (alt) {
      if (alt.x == STATE.hero.pos.x && alt.y == STATE.hero.pos.y) {
        log("You are already standing at the closest open tile to there.", "sys");
        refresh();
        return;
      }
      var alt_path = path_to(STATE.hero.pos.x, STATE.hero.pos.y, alt.x, alt.y);
      if ((!alt_path || !alt_path.length) && walkable(alt.x, alt.y)) {
        var alt_loose = path_to_clear(STATE.hero.pos.x, STATE.hero.pos.y, alt.x, alt.y);
        if (alt_loose && alt_loose.length) alt_path = alt_loose;
      }
      if (alt_path && alt_path.length) {
        path = alt_path;
        tx = alt.x;
        ty = alt.y;
        log("That tile is blocked — heading to the closest open tile to it.", "sys");
      }
    }
  }
  if (!path || !path.length) {
    log("Auto-walk failed: no path to target tile.", "warn");
    refresh();
    return;
  }
  MAP.walk = { path: path, i: 0, tx: tx, ty: ty, warned: keep ? 1 : 0, fought: 0, hits: 0 };
  if (typeof REN != "undefined" && REN) {
    REN.free = false;
    if (typeof REN.follow == "function") REN.follow();
  }
  walk_timer_start();
  walk_step();
}

function walk_step() {
  if (!MAP.walk || !STATE || STATE.phase != "play") {
    stop_walk();
    return;
  }
  if (MAP.hit) {
    MAP.hit = 0;
    MAP.walk.hits = (MAP.walk.hits || 0) + 1;
    var react = SET.act_react || "stop";
    if (react == "stop") {
      stop_walk();
      log("Player was hit — auto-walk stopped. Tap the tile again to push on.", "warn");
      refresh();
      return;
    }
    if (react == "few" && MAP.walk.hits >= 3) {
      stop_walk();
      log("Player took several hits — auto-walk stopped. Tap the tile again to push on.", "warn");
      refresh();
      return;
    }
    if (!MAP.walk.fought) {
      MAP.walk.fought = 1;
      log("Player was hit but keeps auto-walking. Tap elsewhere or Esc to stop.", "warn");
    }
  }
  if (!MAP.walk.warned && !MAP.walk.then_ent && walk_hostile_near()) {
    MAP.walk.warned = 1;
    pause_walk();
    log("Auto-walk halted: hostile nearby. Tap the same tile again to push through.", "warn");
    refresh();
    return;
  }
  if (MAP.walk.i >= MAP.walk.path.length) {
    var want_pick = MAP.walk.then_pick;
    var want_build = MAP.walk.then_build;
    var want_ent = MAP.walk.then_ent;
    var want_work = MAP.walk.then_work;
    var want_hunt = MAP.walk.then_hunt;
    var want_shoot = MAP.walk.then_shoot;
    var want_loot = MAP.walk.then_loot;
    var tx = MAP.walk.tx,
      ty = MAP.walk.ty;
    stop_walk();
    if (want_hunt && typeof hunt_step == "function") {
      hunt_step(want_hunt);
      return;
    }
    if (want_shoot && typeof shoot_approach_resume == "function") {
      shoot_approach_resume(want_shoot.id);
      return;
    }
    if (want_pick && ground_at(tx, ty)) player_act("pickup");
    if (want_build && typeof build_arrive == "function") build_arrive(want_build);
    if (want_ent && typeof ent_arrive_act == "function") ent_arrive_act(want_ent.x, want_ent.y);
    if (
      want_work &&
      typeof work_tile == "function" &&
      dist(STATE.hero.pos.x, STATE.hero.pos.y, want_work.x, want_work.y) <= 1
    )
      work_tile(want_work.x, want_work.y);
    if (want_loot && typeof interact_at == "function") {
      stop_walk();
      if (interact_at(want_loot.x, want_loot.y)) end_turn();
      refresh();
    }
    return;
  }
  var hero_ent = STATE.hero;
  var st = MAP.walk.path[MAP.walk.i];
  var dx = st[0] - hero_ent.pos.x,
    dy = st[1] - hero_ent.pos.y;
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
    stop_walk();
    return;
  }
  var px0 = hero_ent.pos.x,
    py0 = hero_ent.pos.y;
  MAP.walk.i++;
  player_act("move", dx, dy);
  if (!MAP.walk) return;
  if (hero_ent.pos.x == px0 && hero_ent.pos.y == py0) {
    if (mob_at(st[0], st[1])) return;
    MAP.walk.blocked = (MAP.walk.blocked || 0) + 1;
    if (MAP.walk.blocked >= 3) {
      log("Auto-walk stopped: the way is blocked.", "warn");
      stop_walk();
      refresh();
      return;
    }
    var np = path_to(hero_ent.pos.x, hero_ent.pos.y, MAP.walk.tx, MAP.walk.ty);
    if ((!np || !np.length) && walkable(MAP.walk.tx, MAP.walk.ty)) {
      var np_loose = path_to_clear(hero_ent.pos.x, hero_ent.pos.y, MAP.walk.tx, MAP.walk.ty);
      if (np_loose && np_loose.length) np = np_loose;
    }
    if ((!np || !np.length) && !walkable(MAP.walk.tx, MAP.walk.ty)) {
      var np_alt = walkable_near_path(MAP.walk.tx, MAP.walk.ty, 4);
      if (np_alt && (np_alt.x != MAP.walk.tx || np_alt.y != MAP.walk.ty)) {
        var np_alt_path = path_to(hero_ent.pos.x, hero_ent.pos.y, np_alt.x, np_alt.y);
        if (np_alt_path && np_alt_path.length) {
          MAP.walk.tx = np_alt.x;
          MAP.walk.ty = np_alt.y;
          np = np_alt_path;
        }
      }
    }
    if (np && np.length) {
      MAP.walk.path = np;
      MAP.walk.i = 0;
    }
    return;
  }
  MAP.walk.blocked = 0;
  if (MAP.walk.then_shoot) {
    var s_ent = shoot_ent_by_id(MAP.walk.then_shoot.id);
    if (!s_ent) {
      stop_walk();
      return;
    }
    var s_w = ranged_weapon_of(hero_ent);
    var s_reach = s_w ? s_w.range : 0;
    if (
      s_reach &&
      dist(hero_ent.pos.x, hero_ent.pos.y, s_ent.x, s_ent.y) <= s_reach &&
      los_clear(hero_ent.pos.x, hero_ent.pos.y, s_ent.x, s_ent.y)
    ) {
      var s_x = s_ent.x,
        s_y = s_ent.y;
      stop_walk();
      ranged_click_shot(s_x, s_y);
      refresh();
      return;
    }
  }
  if (MAP.walk.then_hunt && typeof hunt_mob_by_id == "function") {
    var hm = hunt_mob_by_id(MAP.walk.then_hunt);
    if (!hm) {
      stop_walk();
      return;
    }
    if (
      dist(hero_ent.pos.x, hero_ent.pos.y, hm.x, hm.y) <= 1 &&
      melee_line(hero_ent.pos.x, hero_ent.pos.y, hm.x, hm.y)
    ) {
      var hid = hm.id;
      stop_walk();
      hunt_step(hid);
      return;
    }
  }
  if (MAP.walk.then_ent && dist(hero_ent.pos.x, hero_ent.pos.y, MAP.walk.then_ent.x, MAP.walk.then_ent.y) <= 1) {
    var fin = MAP.walk.then_ent;
    stop_walk();
    if (typeof ent_arrive_act == "function") ent_arrive_act(fin.x, fin.y);
    return;
  }
  if (
    mob_at(MAP.walk.tx, MAP.walk.ty) &&
    dist(hero_ent.pos.x, hero_ent.pos.y, MAP.walk.tx, MAP.walk.ty) <= 1
  )
    stop_walk();
}

function pause_walk() {
  if (MAP.timer) {
    clearInterval(MAP.timer);
    MAP.timer = null;
  }
}

function walk_resume() {
  if (!MAP.walk || !STATE || STATE.phase != "play") {
    stop_walk();
    return;
  }
  walk_timer_start();
  log("Auto-walk resumed.", "sys");
  refresh();
}

function stop_walk() {
  if (typeof MAP !== "undefined" && MAP.timer) {
    clearInterval(MAP.timer);
    MAP.timer = null;
  }
  if (typeof MAP !== "undefined") MAP.walk = null;
}

function hunt_mob_by_id(mob_id) {
  if (typeof WORLD == "undefined" || !WORLD || !WORLD.mobs) return null;
  return WORLD.mobs.find((mob_ent) => mob_ent.id == mob_id && mob_ent.hp > 0);
}

function hunt_give_up(mob_ent, why) {
  stop_walk();
  log("The " + fauna_kind_of(mob_ent) + " " + why + ".", "sys");
  refresh();
}

function hunt_step(mob_id) {
  if (!STATE || STATE.phase != "play" || STATE.dying) {
    stop_walk();
    return;
  }
  var hero_ent = STATE.hero;
  var mob_ent = hunt_mob_by_id(mob_id);
  if (!mob_ent) {
    stop_walk();
    return;
  }
  var hdist = dist(hero_ent.pos.x, hero_ent.pos.y, mob_ent.x, mob_ent.y);
  if (hdist > HUNT_MAX_CHASE) {
    hunt_give_up(mob_ent, "gets clean away");
    return;
  }
  if (hdist <= 1 && melee_line(hero_ent.pos.x, hero_ent.pos.y, mob_ent.x, mob_ent.y)) {
    swing(mob_ent);
    end_turn();
    refresh();
    if (mob_ent.hp > 0) hunt_repath(mob_ent);
    return;
  }
  hunt_repath(mob_ent);
}

function hunt_path_to(mob_ent) {
  var hero_ent = STATE.hero;
  var path = null;
  var spot = walkable_near_path(mob_ent.x, mob_ent.y, 3);
  if (spot && !(spot.x == hero_ent.pos.x && spot.y == hero_ent.pos.y)) {
    path = path_to(hero_ent.pos.x, hero_ent.pos.y, spot.x, spot.y);
    if ((!path || !path.length) && walkable(spot.x, spot.y))
      path = path_to_clear(hero_ent.pos.x, hero_ent.pos.y, spot.x, spot.y);
  }
  if (!path || !path.length) {
    path = path_to_clear(hero_ent.pos.x, hero_ent.pos.y, mob_ent.x, mob_ent.y);
    if (path && path.length > 1) path.pop();
    else path = null;
  }
  return path;
}

function hunt_repath(mob_ent) {
  var hero_ent = STATE.hero;
  if (!mob_ent || mob_ent.hp <= 0) {
    stop_walk();
    return;
  }
  var hdist = dist(hero_ent.pos.x, hero_ent.pos.y, mob_ent.x, mob_ent.y);
  if (hdist > HUNT_MAX_CHASE) {
    hunt_give_up(mob_ent, "gets clean away");
    return;
  }
  var path = hunt_path_to(mob_ent);
  if (!path || !path.length) {
    if (hdist <= 1) hunt_give_up(mob_ent, "got away");
    else hunt_give_up(mob_ent, "slips away — no way to close in");
    return;
  }
  var last = path[path.length - 1];
  stop_walk();
  MAP.walk = { path: path, i: 0, tx: last[0], ty: last[1], warned: 1, then_hunt: mob_ent.id };
  walk_timer_start();
}

function shoot_ent_by_id(ent_id) {
  if (typeof WORLD == "undefined" || !WORLD) return null;
  var mob_ent = WORLD.mobs.find((tmp_m) => tmp_m.id == ent_id && tmp_m.hp > 0);
  if (mob_ent) return mob_ent;
  var npc_ent = WORLD.npcs.find((tmp_n) => tmp_n.id == ent_id && (tmp_n.hp == null || tmp_n.hp > 0));
  return npc_ent || null;
}

function shoot_path_to(tgt) {
  var hero_ent = hero();
  var path = null;
  var spot = walkable_near_path(tgt.x, tgt.y, 3);
  if (spot && !(spot.x == hero_ent.pos.x && spot.y == hero_ent.pos.y)) {
    path = path_to(hero_ent.pos.x, hero_ent.pos.y, spot.x, spot.y);
    if ((!path || !path.length) && walkable(spot.x, spot.y))
      path = path_to_clear(hero_ent.pos.x, hero_ent.pos.y, spot.x, spot.y);
  }
  if (!path || !path.length) {
    path = path_to_clear(hero_ent.pos.x, hero_ent.pos.y, tgt.x, tgt.y);
    if (path && path.length > 1) path.pop();
    else path = null;
  }
  return path;
}

function start_shoot_approach(tgt) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return;
  stop_walk();
  var path = shoot_path_to(tgt);
  if (!path || !path.length) {
    log("No way into shooting range of " + entx(tgt.name) + ".", "warn");
    refresh();
    return;
  }
  var last = path[path.length - 1];
  MAP.walk = { path: path, i: 0, tx: last[0], ty: last[1], warned: 1, then_shoot: { id: tgt.id } };
  walk_timer_start();
  walk_step();
}

function shoot_approach_resume(ent_id) {
  var tgt = shoot_ent_by_id(ent_id);
  if (!tgt) return;
  var hero_ent = hero();
  var tmp_w = ranged_weapon_of(hero_ent);
  var reach = tmp_w ? tmp_w.range : 0;
  var d2 = dist(hero_ent.pos.x, hero_ent.pos.y, tgt.x, tgt.y);
  if (reach && d2 <= reach && los_clear(hero_ent.pos.x, hero_ent.pos.y, tgt.x, tgt.y)) {
    ranged_click_shot(tgt.x, tgt.y);
    refresh();
    return;
  }
  if (d2 > SHOOT_CHASE_MAX) {
    log(entx(tgt.name) + " slips out of shooting range — the approach is called off.", "sys");
    refresh();
    return;
  }
  start_shoot_approach(tgt);
}

function path_to(sx, sy, tx, ty) {
  var pass = (wx, wy) => {
    if (wx == sx && wy == sy) return true;
    if (wx == tx && wy == ty) return walkable(wx, wy);
    if (!walkable(wx, wy)) return false;
    if (mob_at(wx, wy) || npc_at(wx, wy)) return false;
    return true;
  };
  return path_find_cost(sx, sy, tx, ty, pass, tile_cost, 16000);
}

function path_to_clear(sx, sy, tx, ty) {
  var pass = (wx, wy) => {
    if (wx == sx && wy == sy) return true;
    return walkable(wx, wy);
  };
  return path_find_cost(sx, sy, tx, ty, pass, tile_cost, 16000);
}
