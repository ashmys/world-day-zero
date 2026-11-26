function chunk_keep_radius() {
  return clamp(Math.round(+SET.cull_rad || 7), 3, 14);
}

function ensure_area(wx, wy) {
  var cx = chunk_of_x(wx),
    cy = chunk_of_x(wy);
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) get_chunk(cx + dx, cy + dy);
}

function ensure_line(x0, y0, x1, y1) {
  var tmp_d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  var steps = Math.ceil(tmp_d / 14);
  for (var idx = 0; idx <= steps; idx++) {
    var tmp_t = steps ? idx / steps : 0;
    ensure_area(Math.round(x0 + (x1 - x0) * tmp_t), Math.round(y0 + (y1 - y0) * tmp_t));
  }
}

function view_range() {
  if (STATE && STATE.sleep) return 1;
  var base = clamp(Math.round(+SET.view_rad || 36), 8, 72);
  if (STATE && STATE.hero) base += tree_rank(STATE.hero, "scout1") * 4;
  if (STATE && STATE.hero && (WORLD.z >= 1 || night_dark() > 0.25)) base += tree_rank(STATE.hero, "night_vision") * 4;
  if (WORLD.z >= 1) {
    base = clamp(base * 0.4, 8, 16);
    return Math.max(2, Math.round(base));
  }
  return Math.max(2, Math.min(Math.round(base), 72));
}

function fog_unexplored_alpha() {
  if (WORLD.z >= 1) return 255;
  var pct = clamp(Math.round(+SET.fog_shade || 0), 0, 100);
  return clamp(Math.round((pct / 100) * 255), 0, 255);
}

function fog_rough_alpha() {
  return clamp(fog_unexplored_alpha() - 18, 0, 255);
}

function fog_shadow_alpha() {
  var pct = clamp(Math.round(+SET.fog_shadow || 0), 0, 100);
  return clamp(Math.round((pct / 100) * 255), 0, 255);
}

function fov() {
  if (!STATE || !STATE.hero) return;
  VIS.clear();
  var hero_ent = hero(),
    tmp_r = view_range();
  mark_vis(hero_ent.pos.x, hero_ent.pos.y);
  var nr = 72 + tmp_r * 6;
  var step = 0.5;
  if (tmp_r > 20) step = 1;
  for (var idx = 0; idx < nr; idx++) {
    var tmp_a = (idx / nr) * Math.PI * 2,
      dx = Math.cos(tmp_a),
      dy = Math.sin(tmp_a);
    for (var tmp_t = 0.4; tmp_t <= tmp_r; tmp_t += step) {
      var tx = Math.round(hero_ent.pos.x + dx * tmp_t),
        ty = Math.round(hero_ent.pos.y + dy * tmp_t);
      mark_vis(tx, ty);
      if (opq(tx, ty)) break;
    }
  }
  if (STATE.spot) {
    WORLD.npcs.forEach((npc_ent) => {
      if (npc_ent.hp != null && npc_ent.hp <= 0) return;
      if (!VIS.get(npc_ent.x + "," + npc_ent.y)) return;
      if (!lit_here(npc_ent.x, npc_ent.y)) return;
      if (STATE.met[npc_ent.id]) return;
      STATE.spot[npc_ent.id] = { fac: npc_ent.fac, role: npc_ent.role };
    });
  }
}

function reveal() {
  fov();
}

function reveal_all() {
  WORLD.all_seen = 1;
  if (typeof fog_touch == "function") fog_touch();
}

function sec_of(wx) {
  return Math.floor(wx / TSEC);
}

function place_where(wx, wy) {
  var hero_ent = hero();
  var dx = wx - hero_ent.pos.x,
    dy = wy - hero_ent.pos.y;
  var dist_val = Math.round(dist(hero_ent.pos.x, hero_ent.pos.y, wx, wy));
  return (
    "direction " +
    compass(dx, dy) +
    ", " +
    dist_val +
    " tiles away (x " +
    wx +
    ", y " +
    wy +
    ")"
  );
}

function coords_text(wx, wy) {
  return "(" + wx + ", " + wy + ")";
}
