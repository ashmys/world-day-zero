var OBJ_REGROW_MIN = 480;
var OBJ_REGROW_MAX = 1440;
var GROW_CAP_PER_CHUNK = 12;
var GROW_TICK_TURNS = 40;

function obj_regrow_schedule(wx, wy, kind) {
  if (!STATE) return;
  var def = kind ? DATA.objs[kind] : null;
  if (!def || !def.grow) return;
  STATE.obj_regrow = STATE.obj_regrow || {};
  STATE.obj_regrow[extra_obj_key(wx, wy)] = {
    t: STATE.turn + roll(OBJ_REGROW_MIN, OBJ_REGROW_MAX),
    k: kind,
    z: WORLD.z || 0,
  };
}

function regrow_key_z(key, row) {
  var zpos = key.indexOf(":");
  if (zpos >= 0) return +key.slice(0, zpos);
  return (row && row.z) || 0;
}

function regrow_key_xy(key) {
  var zpos = key.indexOf(":");
  var xy = zpos >= 0 ? key.slice(zpos + 1) : key;
  var bits = xy.split(",");
  return { x: +bits[0], y: +bits[1] };
}

function obj_regrow_tick() {
  if (!STATE || !STATE.obj_regrow) return 0;
  var made = 0;
  Object.keys(STATE.obj_regrow).forEach((key) => {
    var row = STATE.obj_regrow[key];
    if (!row || STATE.turn < row.t) return;
    delete STATE.obj_regrow[key];
    if (regrow_key_z(key, row) != (WORLD.z || 0)) return;
    var spot = regrow_key_xy(key);
    var wx = spot.x,
      wy = spot.y;
    if (!chunk_ready(wx, wy)) return;
    if (mob_at(wx, wy) || npc_at(wx, wy)) return;
    if (STATE.hero && STATE.hero.pos.x == wx && STATE.hero.pos.y == wy) return;
    if (ground_at(wx, wy)) return;
    if (STATE.obj_dead) delete STATE.obj_dead[extra_obj_key(wx, wy)];
    if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
    if (typeof REN != "undefined" && REN && REN.tiles_dirty) REN.tiles_dirty(wx, wy);
    if (VIS.get(wx + "," + wy)) log("A " + (DATA.objs[row.k] ? DATA.objs[row.k].name : row.k) + " grows back on ground you can see.", "sys");
    made++;
  });
  if (made && typeof fov == "function") fov();
  return made;
}

function grow_kind_for(ch) {
  if (ch == "g" || ch == "f") return "tree";
  if (ch == "k" || ch == "M" || ch == "h") return "rock";
  if (ch == "m") return "flower";
  return null;
}

function grow_count_bump(cx, cy, val) {
  STATE.grow_count = STATE.grow_count || {};
  var key = cx + "," + cy;
  STATE.grow_count[key] = (STATE.grow_count[key] || 0) + val;
  return STATE.grow_count[key];
}

function grow_count_of(cx, cy) {
  STATE.grow_count = STATE.grow_count || {};
  return STATE.grow_count[cx + "," + cy] || 0;
}

function terrain_growth_tick() {
  if (!STATE || STATE.phase != "play" || WORLD.z >= 1) return;
  var hero_ent = hero();
  var cx0 = chunk_of_x(hero_ent.pos.x),
    cy0 = chunk_of_x(hero_ent.pos.y);
  for (var attempt = 0; attempt < 6; attempt++) {
    var cx = cx0 + roll(-1, 1),
      cy = cy0 + roll(-1, 1);
    if (!chunk_ready(cx * CS + 1, cy * CS + 1)) continue;
    if (grow_count_of(cx, cy) >= GROW_CAP_PER_CHUNK) continue;
    var wx = cx * CS + roll(0, CS - 1),
      wy = cy * CS + roll(0, CS - 1);
    var key = extra_obj_key(wx, wy);
    if (STATE.extra_objs[key]) continue;
    if (STATE.obj_dead && STATE.obj_dead[key]) continue;
    var ch = tile_at(wx, wy);
    var kind = grow_kind_for(ch);
    if (!kind) continue;
    if (!is_wild(wx, wy)) continue;
    if (mob_at(wx, wy) || npc_at(wx, wy)) continue;
    if (STATE.hero.pos.x == wx && STATE.hero.pos.y == wy) continue;
    if (ground_at(wx, wy)) continue;
    if (cell_hash(wx, wy, 313) < 0.55) continue;
    STATE.extra_objs[key] = kind;
    if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
    grow_count_bump(cx, cy, 1);
    if (typeof REN != "undefined" && REN && REN.tiles_dirty) REN.tiles_dirty(wx, wy);
    if (VIS.get(wx + "," + wy))
      log("Fresh " + DATA.objs[kind].name + " sprouts on ground you can see.", "sys");
    return;
  }
}
