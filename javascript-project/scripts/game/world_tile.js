var OBJ_AT_EPOCH = 0;
var OBJ_AT_CACHE = { state: null, epoch: -1, map: {} };

function local_towns(tmp_c) {
  var out = [],
    s0 = Math.floor((tmp_c.cx * CS) / TSEC) - 1,
    s1 = Math.floor((tmp_c.cx * CS + CS - 1) / TSEC) + 1;
  var t0 = Math.floor((tmp_c.cy * CS) / TSEC) - 1,
    t1 = Math.floor((tmp_c.cy * CS + CS - 1) / TSEC) + 1;
  for (var sy = t0; sy <= t1; sy++)
    for (var sx = s0; sx <= s1; sx++) {
      if (!has_town(sx, sy)) continue;
      var sh2 = town_shape(sx, sy);
      var tp2 = town_pos(sx, sy);
      out.push({ x: tp2.x, y: tp2.y, r: sh2.r_max });
    }
  return out;
}

function tile_at(wx, wy) {
  var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy));
  return chunk.t[(wy - chunk.cy * CS) * CS + (wx - chunk.cx * CS)];
}

function set_tile(wx, wy, ch) {
  var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy));
  chunk.t =
    chunk.t.substring(0, (wy - chunk.cy * CS) * CS + (wx - chunk.cx * CS)) +
    ch +
    chunk.t.substring((wy - chunk.cy * CS) * CS + (wx - chunk.cx * CS) + 1);
  if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
  sec_dirty_mark(wx, wy);
  cache_chunk_store(chunk, cache_chunk_pack(chunk));
}

function passable(wx, wy) {
  var ch = tile_at(wx, wy);
  if (!ch) return false;
  if (DATA.tile_idx[ch].pass != 1) return false;
  return !obj_blocks_at(wx, wy);
}

function obj_blocks_at(wx, wy) {
  var tmp_o = obj_at(wx, wy);
  if (!tmp_o) return false;
  var tmp_d = DATA.objs[tmp_o.k];
  if (!tmp_d) return false;
  return !!tmp_d.block;
}

function chunk_ready(wx, wy) {
  return !!WORLD.chunks[chunk_key(chunk_of_x(wx), chunk_of_x(wy))];
}

function walkable(wx, wy) {
  var tile_ent = DATA.tile_idx[tile_at(wx, wy)];
  if (!tile_ent) return false;
  if (tile_ent.pass != 1 && tile_ent.swim != 1) return false;
  return !obj_blocks_at(wx, wy);
}

function is_swim(wx, wy) {
  var tile_ent = DATA.tile_idx[tile_at(wx, wy)];
  return !!tile_ent && tile_ent.swim == 1;
}

function opq(wx, wy) {
  var ch = tile_at(wx, wy);
  var tile_ent = DATA.tile_idx[ch];
  if (!tile_ent) return false;
  if (tile_ent.opq == 1) return true;
  if (ch == "D" && door_closed_at(wx, wy)) return true;
  return false;
}

function is_wild(wx, wy) {
  var ch = tile_at(wx, wy);
  return "tRbHUDFuLVEOW".indexOf(ch) < 0;
}

function tile_tags(wx, wy) {
  var tile_ent = DATA.tile_idx[tile_at(wx, wy)];
  if (!tile_ent) return {};
  return tile_ent.tags || {};
}

function danger_zones() {
  if (!STATE) return [];
  if (DANGER_ZONE_TURN == STATE.turn) return DANGER_ZONES;
  DANGER_ZONES = [];
  WORLD.pois.forEach((tmp_p) => {
    if (tmp_p.k == "lair" || tmp_p.k == "rift")
      DANGER_ZONES.push({ x: tmp_p.x, y: tmp_p.y, r: 7, add: 1.4 });
  });
  DANGER_ZONE_TURN = STATE.turn;
  return DANGER_ZONES;
}

function tile_cost(wx, wy) {
  var tile_ent = DATA.tile_idx[tile_at(wx, wy)];
  if (!tile_ent) return 99;
  var tmp_c = tile_ent.cost || 1;
  var tags = tile_ent.tags || {};
  if (tags.danger) tmp_c += 1.2;
  if (!tags.safe && !tags.road && night_dark() > 0.2) tmp_c += 0.25;
  var zones = danger_zones();
  for (var idx = 0; idx < zones.length; idx++) {
    if (dist(zones[idx].x, zones[idx].y, wx, wy) <= zones[idx].r) tmp_c += zones[idx].add;
  }
  return tmp_c;
}

function seen_at(wx, wy) {
  if (WORLD.all_seen) return 1;
  var chunk = WORLD.chunks[chunk_key(chunk_of_x(wx), chunk_of_x(wy))];
  if (!chunk) return 0;
  return chunk.seen[(wy - chunk.cy * CS) * CS + (wx - chunk.cx * CS)] || 0;
}

function extra_obj_key(wx, wy) {
  if (!WORLD.z) return wx + "," + wy;
  if (WORLD.z == 1) return "1:" + wx + "," + wy;
  return WORLD.z + ":" + wx + "," + wy;
}

function extra_obj_get(wx, wy) {
  if (!STATE.extra_objs) return null;
  return STATE.extra_objs[extra_obj_key(wx, wy)] || null;
}

function door_key(wx, wy) {
  return extra_obj_key(wx, wy);
}

function door_state_closed(wx, wy) {
  if (tile_at(wx, wy) != "D") return false;
  var val = STATE.doors ? STATE.doors[door_key(wx, wy)] : null;
  if (val == 0) return false;
  if (mob_at(wx, wy) || npc_at(wx, wy)) return false;
  if (STATE.hero && STATE.hero.pos.x == wx && STATE.hero.pos.y == wy) return false;
  return true;
}

function door_open_now(wx, wy) {
  if (tile_at(wx, wy) != "D") return false;
  var val = STATE.doors ? STATE.doors[door_key(wx, wy)] : null;
  return val == 0;
}

function door_closed_at(wx, wy) {
  if (!STATE || !STATE.doors) return false;
  return door_state_closed(wx, wy);
}

function door_set(wx, wy, closed) {
  if (!STATE) return false;
  if (tile_at(wx, wy) != "D") return false;
  if (!STATE.doors) STATE.doors = {};
  STATE.doors[door_key(wx, wy)] = closed ? 1 : 0;
  door_tile_touch(wx, wy);
  if (typeof light_grid_reset == "function") light_grid_reset();
  return true;
}

function door_tile_touch(wx, wy) {
  if (typeof fog_touch == "function") fog_touch();
  if (typeof sec_dirty_mark == "function") sec_dirty_mark(wx, wy);
  if (typeof REN != "undefined" && REN && REN.tile_cv) {
    var ck = chunk_key(chunk_of_x(wx), chunk_of_x(wy));
    if (REN.tile_cv[ck]) {
      delete REN.tile_cv[ck];
      REN.tile_order = (REN.tile_order || []).filter((wk) => wk != ck);
    }
  }
  if (typeof REN != "undefined" && REN && typeof REN.request == "function") REN.request();
}

function door_toggle(wx, wy) {
  if (tile_at(wx, wy) != "D") return false;
  return door_set(wx, wy, !door_state_closed(wx, wy));
}

function door_close_behind(wx, wy) {
  if (tile_at(wx, wy) != "D") return;
  if (mob_at(wx, wy) || npc_at(wx, wy)) return;
  if (STATE.hero && STATE.hero.pos.x == wx && STATE.hero.pos.y == wy) return;
  if (!STATE.doors || STATE.doors[door_key(wx, wy)] != 0) return;
  door_set(wx, wy, true);
}

function obj_at_cache_bump() {
  OBJ_AT_EPOCH++;
}

function obj_at(wx, wy) {
  if (OBJ_AT_CACHE.state !== STATE || OBJ_AT_CACHE.epoch !== OBJ_AT_EPOCH) {
    OBJ_AT_CACHE.state = STATE;
    OBJ_AT_CACHE.epoch = OBJ_AT_EPOCH;
    OBJ_AT_CACHE.map = {};
  }
  var key = extra_obj_key(wx, wy);
  var hit = OBJ_AT_CACHE.map[key];
  if (hit !== undefined) return hit;
  var tmp_o = obj_at_calc(wx, wy, key);
  OBJ_AT_CACHE.map[key] = tmp_o;
  return tmp_o;
}

function obj_at_calc(wx, wy, key) {
  if (STATE.obj_dead && STATE.obj_dead[key]) return null;
  var ex = extra_obj_get(wx, wy);
  if (ex && DATA.objs[ex]) return { k: ex, hp: DATA.objs[ex].hp };
  var ch = tile_at(wx, wy);
  var def = null;
  var oc = DATA.tile_obj_chance[ch];
  if (oc && cell_hash(wx, wy, 77) < oc) {
    if (ch == "g") {
      if (cell_hash(wx, wy, 88) < 0.14) def = "tree";
      else if (cell_hash(wx, wy, 78) < 0.18) def = "flower";
      else def = "grass";
    } else if (ch == "f") {
      if (cell_hash(wx, wy, 79) < 0.14) def = "flower";
      else if (cell_hash(wx, wy, 88) < 0.42) def = "tree";
    } else if (ch == "m") {
      if (cell_hash(wx, wy, 80) < 0.3) def = "rock";
      else def = "flower";
    } else if (ch == "n") def = "flower";
    else if (ch == "t") def = "torch";
    else if (ch == "s") def = "shell";
    else if (ch == "C") {
      if (cell_hash(wx, wy, 89) < 0.55) def = "torch";
      else def = "rock";
    } else if (ch == "J") {
      if (cell_hash(wx, wy, 89) < 0.4) def = "torch";
      else if (cell_hash(wx, wy, 78) < 0.5) def = "grass";
      else def = "rock";
    } else if (ch == "j") {
      if (cell_hash(wx, wy, 89) < 0.45) def = "torch";
      else if (cell_hash(wx, wy, 90) < 0.4) def = "skull";
      else def = "rock";
    } else if (ch == "r") {
      if (cell_hash(wx, wy, 90) < 0.35) def = "skull";
      else def = "rock";
    } else if (ch == "M") def = "rock";
    else def = "rock";
  }
  if (!def && ch == "u") def = "chest";
  if (!def && ch == "g" && orchard_tree_at(wx, wy)) def = "tree";
  if (!def) return null;
  return { k: def, hp: DATA.objs[def].hp };
}

function obj_hp_left(wx, wy) {
  var tmp_o = obj_at(wx, wy);
  if (!tmp_o) return 0;
  var dmg = (WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(wx, wy)]) || 0;
  return Math.max(0, DATA.objs[tmp_o.k].hp - dmg);
}

function mark_vis(wx, wy) {
  var key = wx + "," + wy;
  if (VIS.get(key)) return;
  VIS.set(key, 1);
  if (typeof fog_touch == "function") fog_touch();
  var chunk = WORLD.chunks[chunk_key(chunk_of_x(wx), chunk_of_x(wy))];
  if (chunk) {
    var idx = (wy - chunk.cy * CS) * CS + (wx - chunk.cx * CS);
    if (!chunk.seen[idx] && typeof REN != "undefined" && REN.tile_cv) {
      var ck = chunk_key(chunk.cx, chunk.cy);
      if (REN.tile_cv[ck]) {
        delete REN.tile_cv[ck];
        REN.tile_order = REN.tile_order.filter((key) => key != ck);
      }
    }
    if (!chunk.seen[idx]) chunk.seen_n = (chunk.seen_n || 0) + 1;
    chunk.seen[idx] = 1;
  }
  sec_mask_mark(wx, wy);
}
