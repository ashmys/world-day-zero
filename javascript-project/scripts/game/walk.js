var MAP = { walk: null, timer: null, hit: 0 };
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
function start_walk(tx, ty) {
  if (TRV) {
    travel_cancel("Travel cancelled.");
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
  var path = path_to(STATE.hero.pos.x, STATE.hero.pos.y, tx, ty);
  if ((!path || !path.length) && walkable(tx, ty)) {
    var loose = path_to_clear(STATE.hero.pos.x, STATE.hero.pos.y, tx, ty);
    if (loose && loose.length) path = loose;
  }
  if ((!path || !path.length) && !walkable(tx, ty)) {
    var alt = walkable_near(tx, ty, 4);
    if (alt) {
      if (alt.x == STATE.hero.pos.x && alt.y == STATE.hero.pos.y) {
        log("You are already standing at the closest open tile to there.", "sys");
        refresh();
        return;
      }
      var alt_path = path_to(STATE.hero.pos.x, STATE.hero.pos.y, alt.x, alt.y);
      if (alt_path && alt_path.length) {
        path = alt_path;
        tx = alt.x;
        ty = alt.y;
        log("That tile is blocked — heading to the closest open tile instead.", "sys");
      }
    }
  }
  if (!path || !path.length) {
    log("Auto-walk failed: no path to target tile.", "warn");
    refresh();
    return;
  }
  MAP.walk = { path: path, i: 0, tx: tx, ty: ty, warned: keep ? 1 : 0, fought: 0 };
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
    var tx = MAP.walk.tx,
      ty = MAP.walk.ty;
    stop_walk();
    if (want_pick && ground_at(tx, ty)) player_act("pickup");
    if (want_build && typeof build_arrive == "function") build_arrive(want_build);
    if (want_ent && typeof ent_arrive_act == "function") ent_arrive_act(want_ent.x, want_ent.y);
    if (
      want_work &&
      typeof work_tile == "function" &&
      dist(STATE.hero.pos.x, STATE.hero.pos.y, want_work.x, want_work.y) <= 1
    )
      work_tile(want_work.x, want_work.y);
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
    if (np && np.length) {
      MAP.walk.path = np;
      MAP.walk.i = 0;
    }
    return;
  }
  MAP.walk.blocked = 0;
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
function path_to(sx, sy, tx, ty) {
  var pass = (wx, wy) => {
    if (wx == tx && wy == ty) return walkable(wx, wy);
    if (!walkable(wx, wy)) return false;
    if (mob_at(wx, wy) || npc_at(wx, wy)) return false;
    return true;
  };
  return path_find_cost(sx, sy, tx, ty, pass, tile_cost, 16000);
}
function path_to_clear(sx, sy, tx, ty) {
  var pass = (wx, wy) => walkable(wx, wy);
  return path_find_cost(sx, sy, tx, ty, pass, tile_cost, 16000);
}
