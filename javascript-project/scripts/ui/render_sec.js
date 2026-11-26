var SEC_PREVIEW = {};
var SEC_PREVIEW_ORDER = [];
var SEC_PX = 64;
var SEC_ROUGH_ALPHA = 0.85;
var SEC_STRUCT = "bHVLWODEuFdcPRt";
var LOD_PX = { 1: 64, 2: 32 };
var LOD_CANVAS = {};
var LOD_ORDER = [];
var LOD_QUEUE = [];
var LOD_QUEUED = new Map();
var LOD_DIRTY = false;
var LOD_BUILT = 0;
var LOD_SORT_POS = null;
var LOD_PUMPING = false;
var PREVIEW_BUILT = 0;
var MAP_COMP = null;
var SEC_STRUCT_LAYER = {};
var SEC_STRUCT_ORDER = [];
var LOD_SAMPLE_OFF = { 2: [0], 4: [0, 2] };
var FAR_TILE_RUN = "";
var FAR_TILE_MAP = new Map();
var SEC_TOWN_DATA = {};
var SEC_TOWN_DATA_ORDER = [];
var SEC_TOWN_DATA_RUN = "";
var SEC_SYNC_ROUGH = { n: 3 };

function lod_rad(lod) {
  if (lod == 1) return 24;
  return rough_rad_sec();
}

function lod_key(sx, sy, lod) {
  return STATE.seed_text + "|" + STATE.flavor_key + "|" + (WORLD.z || 0) + "|" + lod + "|" + sx + "," + sy;
}

function lod_center() {
  if (typeof MAP_TAB != "undefined" && MAP_TAB.cv && MAP_TAB.cv.isConnected && !REN.mapv.follow)
    return REN.mapv;
  if (STATE && STATE.hero && !REN.free) return STATE.hero.pos;
  return REN.cam;
}

function lod_dist(sx, sy, cx, cy) {
  var dx = sx * TSEC + TSEC / 2 - cx,
    dy = sy * TSEC + TSEC / 2 - cy;
  return Math.sqrt(dx * dx + dy * dy);
}

function lod_queued(sx, sy, lod) {
  return LOD_QUEUED.get(lod + "|" + sx + "," + sy) == 1;
}

function lod_request(sx, sy, lod) {
  var c0 = lod_center();
  var dx = sx * TSEC + TSEC / 2 - c0.x,
    dy = sy * TSEC + TSEC / 2 - c0.y;
  var rad = lod_rad(lod) * TSEC;
  var dist_val = Math.sqrt(dx * dx + dy * dy);
  if (dist_val > rad) {
    var extra_ok = lod == 2 && WORLD.z < 1 && typeof rough_known_extra == "function" && rough_known_extra(sx, sy);
    if (!extra_ok) return;
  }
  var qkey = lod + "|" + sx + "," + sy;
  if (LOD_QUEUED.get(qkey) == 1) return;
  if (LOD_CANVAS[lod_key(sx, sy, lod)]) return;
  LOD_QUEUED.set(qkey, 1);
  LOD_QUEUE.push({ sx: sx, sy: sy, lod: lod, d: dist_val });
  LOD_DIRTY = true;
  lod_pump_start();
}

function lod_pump_start() {
  if (LOD_PUMPING) return;
  if (typeof requestAnimationFrame != "function") return;
  LOD_PUMPING = true;
  requestAnimationFrame(lod_pump);
}

function lod_pump() {
  if (!LOD_QUEUE.length) {
    LOD_PUMPING = false;
    return;
  }
  if (frame_gate(6)) {
    lod_process(3);
    if (typeof REN != "undefined" && REN.request) REN.request();
  }
  requestAnimationFrame(lod_pump);
}

function lod_canvas(sx, sy, lod) {
  var hit = LOD_CANVAS[lod_key(sx, sy, lod)];
  if (hit) return hit;
  lod_request(sx, sy, lod);
  return null;
}

function hex_rgb(col) {
  var pa = parseInt(col.slice(1), 16);
  return [(pa >> 16) & 255, (pa >> 8) & 255, pa & 255];
}

function struct_layer_trim(count) {
  while (count-- > 0 && SEC_STRUCT_ORDER.length) {
    var old_k = SEC_STRUCT_ORDER.shift();
    delete SEC_STRUCT_LAYER[old_k];
  }
}

function struct_layer_reset() {
  SEC_STRUCT_LAYER = {};
  SEC_STRUCT_ORDER = [];
}

function poi_struct_char(tmp_p, wx, wy) {
  if (tmp_p.k == "lair") {
    if (dist(tmp_p.x, tmp_p.y, wx, wy) <= 3) return "d";
    return null;
  }
  if (tmp_p.k == "camp") {
    if (dist(tmp_p.x, tmp_p.y, wx, wy) <= 2) return "p";
    return null;
  }
  if (tmp_p.k == "rift") {
    if (dist(tmp_p.x, tmp_p.y, wx, wy) <= 1) return "P";
    return null;
  }
  if (tmp_p.k == "dungeon") {
    var dd = dist(tmp_p.x, tmp_p.y, wx, wy);
    if (dd == 0) return "A";
    if (dd <= 1) return "k";
    return null;
  }
  if (tmp_p.k == "ruin") {
    var rd = Math.max(Math.abs(wx - tmp_p.x), Math.abs(wy - tmp_p.y));
    if (rd > 2) return null;
    return rd == 2 ? "b" : "r";
  }
  if (tmp_p.k == "mega") return mega_char_at(wx, wy, tmp_p);
  if (tmp_p.k == "modstruct") {
    var sd = mod_structure_def(tmp_p.sid);
    if (!sd) return null;
    var rx = wx - tmp_p.x,
      ry = wy - tmp_p.y;
    if (ry < 0 || ry >= (sd.rows || []).length) return null;
    var sym = sd.rows[ry][rx];
    if (sym == null) return null;
    if (sym == "$") return "F";
    var ch = (sd.pal || {})[sym];
    if (ch && DATA.tile_idx[ch]) return ch;
    return null;
  }
  return null;
}

function struct_char_at(wx, wy) {
  var sx = sec_of(wx),
    sy = sec_of(wy);
  var cands = sec_struct_cands(sx, sy);
  return struct_char_cands(wx, wy, cands, sx, sy);
}

function sec_struct_cands(sx, sy) {
  var tmp_t = null;
  var find_t = WORLD.towns.find((tmp_r) => tmp_r.sx == sx && tmp_r.sy == sy);
  if (find_t) tmp_t = find_t;
  if (!tmp_t && has_town(sx, sy)) {
    var tp = town_pos(sx, sy);
    tmp_t = { x: tp.x, y: tp.y, sx: sx, sy: sy };
  }
  var pois = [];
  var wx0 = sx * TSEC - 16,
    wx1 = (sx + 1) * TSEC + 16,
    wy0 = sy * TSEC - 16,
    wy1 = (sy + 1) * TSEC + 16;
  for (var idx = 0; idx < WORLD.pois.length; idx++) {
    var tmp_p = WORLD.pois[idx];
    if (tmp_p.x < wx0 || tmp_p.x > wx1 || tmp_p.y < wy0 || tmp_p.y > wy1) continue;
    pois.push(tmp_p);
  }
  return { t: tmp_t, pois: pois };
}

function struct_char_cands(wx, wy, cands, sx, sy) {
  if (cands.t) {
    var td = sector_town_data(sx, sy);
    if (td) {
      var ch = sector_town_char(td, wx, wy);
      if (ch) return ch;
    }
  }
  for (var idx = 0; idx < cands.pois.length; idx++) {
    var tmp_p = cands.pois[idx];
    var ch2 = poi_struct_char(tmp_p, wx, wy);
    if (ch2) return ch2;
  }
  return null;
}

function struct_layer_canvas(sx, sy) {
  var key = (WORLD.z || 0) + "|" + STATE.seed_text + "|" + STATE.flavor_key + "|" + sx + "," + sy;
  var hit = SEC_STRUCT_LAYER[key];
  if (hit) return hit;
  var cv = document.createElement("canvas");
  cv.width = SEC_PX;
  cv.height = SEC_PX;
  var c2 = cv.getContext("2d");
  var img = c2.createImageData(SEC_PX, SEC_PX);
  var tmp_d = img.data;
  var cands = sec_struct_cands(sx, sy);
  for (var iy = 0; iy < SEC_PX; iy++)
    for (var ix = 0; ix < SEC_PX; ix++) {
      var wx = sx * TSEC + ix * 2,
        wy = sy * TSEC + iy * 2;
      var ch = struct_char_cands(wx, wy, cands, sx, sy);
      if (!ch) continue;
      var tile_ent = DATA.tile_idx[ch];
      if (!tile_ent || !tile_ent.col) continue;
      var rgb = hex_rgb(sec_dim_col(tile_ent.col));
      var px_i = (iy * SEC_PX + ix) * 4;
      tmp_d[px_i] = rgb[0];
      tmp_d[px_i + 1] = rgb[1];
      tmp_d[px_i + 2] = rgb[2];
      tmp_d[px_i + 3] = 255;
    }
  c2.putImageData(img, 0, 0);
  if (SEC_STRUCT_ORDER.length > 240) struct_layer_trim(60);
  SEC_STRUCT_LAYER[key] = cv;
  SEC_STRUCT_ORDER.push(key);
  return cv;
}

function far_tile_run_id() {
  return STATE.seed_text + "|" + STATE.flavor_key + "|" + (WORLD.z || 0);
}

function far_tile_char(wx, wy) {
  var run_id = far_tile_run_id();
  if (run_id != FAR_TILE_RUN) {
    FAR_TILE_MAP.clear();
    FAR_TILE_RUN = run_id;
  }
  var key = (wx + 1048576) * 4194304 + (wy + 1048576);
  var hit = FAR_TILE_MAP.get(key);
  if (hit !== undefined) return hit;
  var ch = lod_tile_char(wx, wy);
  if (FAR_TILE_MAP.size > 120000) {
    var drop = FAR_TILE_MAP.keys();
    for (var drop_i = 0; drop_i < 40000; drop_i++) FAR_TILE_MAP.delete(drop.next().value);
  }
  FAR_TILE_MAP.set(key, ch);
  return ch;
}

function lod_tile_char(wx, wy) {
  var ch;
  if (WORLD.z >= 1) {
    ch = ucave_char_at(wx, wy);
  } else {
    ch = terrain_char_at(wx, wy, biome_table_at(wx, wy));
    var rv = river_char(wx, wy, ch);
    if (rv) ch = rv;
  }
  return ch;
}

function tile_is_water(ch) {
  return ch == "o" || ch == "w" || ch == "v";
}

function sec_dim_col(col) {
  return tex_shade(col, 0.8);
}

function lod_block_col(wx0, wy0, step) {
  var offs = LOD_SAMPLE_OFF[step] || [0];
  var tally = {};
  var best_ch = null,
    best_n = -1;
  for (var oy = 0; oy < offs.length; oy++)
    for (var ox = 0; ox < offs.length; ox++) {
      var ch = far_tile_char(wx0 + offs[ox], wy0 + offs[oy]);
      var wgt = tile_is_water(ch) ? 2 : 1;
      var cur = tally[ch] || 0;
      cur += wgt;
      tally[ch] = cur;
      if (cur > best_n) {
        best_n = cur;
        best_ch = ch;
      }
    }
  var tile_ent = best_ch != null ? DATA.tile_idx[best_ch] : null;
  if (!tile_ent || !tile_ent.col) return null;
  return sec_dim_col(tile_ent.col);
}

function lod_build(sx, sy, lod) {
  var key = lod_key(sx, sy, lod);
  var hit = LOD_CANVAS[key];
  if (hit) return hit;
  var tmp_N = LOD_PX[lod];
  var step = TSEC / tmp_N;
  var cv = document.createElement("canvas");
  cv.width = tmp_N;
  cv.height = tmp_N;
  var c2 = cv.getContext("2d");
  c2.fillStyle = "#07080b";
  c2.fillRect(0, 0, tmp_N, tmp_N);
  for (var iy = 0; iy < tmp_N; iy++)
    for (var ix = 0; ix < tmp_N; ix++) {
      var col = lod_block_col(sx * TSEC + ix * step, sy * TSEC + iy * step, step);
      if (!col) continue;
      c2.fillStyle = col;
      c2.fillRect(ix, iy, 1, 1);
    }
  if (lod == 2 && tex_smooth(true)) {
    var half_n = Math.max(1, tmp_N >> 1);
    var half_cv = document.createElement("canvas");
    half_cv.width = half_n;
    half_cv.height = half_n;
    var hc = half_cv.getContext("2d");
    hc.imageSmoothingEnabled = true;
    hc.drawImage(cv, 0, 0, half_n, half_n);
    c2.imageSmoothingEnabled = true;
    c2.drawImage(half_cv, 0, 0, tmp_N, tmp_N);
  }
  if (WORLD.z < 1) {
    c2.imageSmoothingEnabled = false;
    c2.drawImage(struct_layer_canvas(sx, sy), 0, 0, tmp_N, tmp_N);
  }
  if (LOD_ORDER.length > 1400) lod_cache_trim(600);
  LOD_CANVAS[key] = cv;
  LOD_ORDER.push(key);
  LOD_BUILT++;
  return cv;
}

function lod_cache_trim(count) {
  while (count-- > 0 && LOD_ORDER.length) {
    var old_k = LOD_ORDER.shift();
    delete LOD_CANVAS[old_k];
  }
}

function sec_previews_reset() {
  SEC_PREVIEW = {};
  SEC_PREVIEW_ORDER = [];
  SEC_TOWN_DATA = {};
  SEC_TOWN_DATA_ORDER = [];
  struct_layer_reset();
  MAP_COMP = null;
  PREVIEW_BUILT = 0;
  if (typeof sec_comp_reset == "function") sec_comp_reset();
}

function sec_preview_trim(count) {
  while (count-- > 0 && SEC_PREVIEW_ORDER.length) {
    var old_k = SEC_PREVIEW_ORDER.shift();
    delete SEC_PREVIEW[old_k];
  }
}

function lod_process(budget_ms) {
  if (!LOD_QUEUE.length) return;
  var c0 = lod_center();
  var moved = LOD_SORT_POS == null || dist(LOD_SORT_POS.x, LOD_SORT_POS.y, c0.x, c0.y) > TSEC * 8;
  if (LOD_DIRTY || moved) {
    LOD_QUEUE = LOD_QUEUE.filter((tmp_q) => {
      tmp_q.d = lod_dist(tmp_q.sx, tmp_q.sy, c0.x, c0.y);
      if (tmp_q.d <= lod_rad(tmp_q.lod) * TSEC) return true;
      if (tmp_q.lod == 2 && WORLD.z < 1 && typeof rough_known_extra == "function" && rough_known_extra(tmp_q.sx, tmp_q.sy)) return true;
      LOD_QUEUED.delete(tmp_q.lod + "|" + tmp_q.sx + "," + tmp_q.sy);
      return false;
    });
    LOD_QUEUE.sort((tmp_a, tmp_b) => {
      var pa = tmp_a.lod == 0 ? 0 : 1,
        pb = tmp_b.lod == 0 ? 0 : 1;
      if (pa != pb) return pa - pb;
      return tmp_a.d - tmp_b.d;
    });
    LOD_DIRTY = false;
    LOD_SORT_POS = { x: c0.x, y: c0.y };
  }
  var t0 = performance.now();
  while (LOD_QUEUE.length) {
    if (performance.now() - t0 >= budget_ms) break;
    var tmp_q = LOD_QUEUE.shift();
    LOD_QUEUED.delete(tmp_q.lod + "|" + tmp_q.sx + "," + tmp_q.sy);
    if (tmp_q.lod == 0) {
      var known = WORLD.z < 1 && rough_sector_known(tmp_q.sx, tmp_q.sy);
      if (known) lod_build(tmp_q.sx, tmp_q.sy, 2);
      LOD_BUILT++;
    } else lod_build(tmp_q.sx, tmp_q.sy, tmp_q.lod);
    sec_comp_patch(tmp_q.sx, tmp_q.sy);
    if (typeof MAP_COMP != "undefined" && MAP_COMP) sec_view_patch(MAP_COMP, tmp_q.sx, tmp_q.sy);
    if (performance.now() - t0 > budget_ms * 4) break;
  }
}

function lod_reset() {
  LOD_CANVAS = {};
  LOD_ORDER = [];
  LOD_QUEUE = [];
  LOD_QUEUED.clear();
  LOD_DIRTY = false;
  LOD_SORT_POS = null;
  LOD_PUMPING = false;
  MAP_COMP = null;
  PREVIEW_BUILT = 0;
  FAR_TILE_RUN = "";
  FAR_TILE_MAP.clear();
}

function sector_chunk_char(wx, wy) {
  var chunk = WORLD.chunks[chunk_key(chunk_of_x(wx), chunk_of_x(wy))];
  if (!chunk) return null;
  var lx = wx - chunk.cx * CS,
    ly = wy - chunk.cy * CS;
  if (lx < 0 || ly < 0 || lx >= CS || ly >= CS) return null;
  var idx = ly * CS + lx;
  if (!WORLD.all_seen && !chunk.seen[idx]) return null;
  return chunk.t[idx];
}

function sector_pick_char(wx, wy) {
  var best = null,
    best_s = -2;
  for (var dy = 0; dy < 2; dy++)
    for (var dx = 0; dx < 2; dx++) {
      var ch = sector_chunk_char(wx + dx, wy + dy);
      if (ch == null) continue;
      var tmp_s = SEC_STRUCT.indexOf(ch);
      if (tmp_s > best_s) {
        best_s = tmp_s;
        best = ch;
      }
    }
  return best;
}

function sector_town_data(sx, sy) {
  var run_id = STATE.seed_text + "|" + STATE.flavor_key;
  if (run_id != SEC_TOWN_DATA_RUN) {
    SEC_TOWN_DATA = {};
    SEC_TOWN_DATA_ORDER = [];
    SEC_TOWN_DATA_RUN = run_id;
  }
  var key = zkey(sx, sy);
  var hit = SEC_TOWN_DATA[key];
  if (hit !== undefined) return hit;
  var tmp_t = WORLD.towns.find((tmp_r) => tmp_r.sx == sx && tmp_r.sy == sy);
  if (!tmp_t && has_town(sx, sy)) {
    var tmp_p = town_pos(sx, sy);
    tmp_t = { x: tmp_p.x, y: tmp_p.y };
  }
  var out = null;
  if (tmp_t) {
    var sh = town_shape(sx, sy);
    var spots = town_building_spots(sx, sy, tmp_t.x, tmp_t.y);
    out = { x: tmp_t.x, y: tmp_t.y, sh: sh, spots: spots };
  }
  if (SEC_TOWN_DATA_ORDER.length >= 64) {
    var old_k = SEC_TOWN_DATA_ORDER.shift();
    delete SEC_TOWN_DATA[old_k];
  }
  SEC_TOWN_DATA[key] = out;
  SEC_TOWN_DATA_ORDER.push(key);
  return out;
}

function town_spot_wall(sl) {
  if (!sl.kind) return "H";
  if (sl.kind == "stall") return "L";
  if (sl.kind == "magic_tower") return "b";
  if (sl.kind == "prison") return "b";
  if (sl.kind == "hall" || sl.kind == "inn" || sl.kind == "smith" || sl.kind == "shop" || sl.kind == "school" || sl.kind == "barracks") return "H";
  return "b";
}

function sector_town_char(td, wx, wy) {
  var dx = wx - td.x,
    dy = wy - td.y;
  if (!td.sh.inside(dx, dy)) return null;
  if (td.sh.roads[dx + "," + dy]) return "R";
  var n_in = 0;
  if (td.sh.inside(dx - 1, dy)) n_in++;
  if (td.sh.inside(dx + 1, dy)) n_in++;
  if (td.sh.inside(dx, dy - 1)) n_in++;
  if (td.sh.inside(dx, dy + 1)) n_in++;
  if (n_in < 4) {
    var near_road =
      td.sh.roads[dx - 1 + "," + dy] ||
      td.sh.roads[dx + 1 + "," + dy] ||
      td.sh.roads[dx + "," + (dy - 1)] ||
      td.sh.roads[dx + "," + (dy + 1)];
    if (n_in <= 2 || near_road) return "b";
    return "H";
  }
  for (var idx = 0; idx < td.spots.length; idx++) {
    var sl = td.spots[idx];
    if (Math.abs(wx - sl.x) > sl.hw || Math.abs(wy - sl.y) > sl.hh) continue;
    var wall = Math.abs(wx - sl.x) == sl.hw || Math.abs(wy - sl.y) == sl.hh;
    if (wall) return town_spot_wall(sl);
    return "F";
  }
  return "t";
}

function sector_rough_known(sx, sy) {
  if (!WORLD || WORLD.z >= 1) return false;
  if (WORLD.all_seen) return true;
  if (!STATE || !STATE.hero) return false;
  var known = rough_sector_known(sx, sy);
  if (!known) lod_request(sx, sy, 0);
  return known;
}

function sec_preview_key(sx, sy) {
  return STATE.seed_text + "|" + STATE.flavor_key + "|" + (WORLD.z || 0) + "|" + sx + "," + sy;
}

function sec_dirty_hit(sx, sy) {
  return !!(WORLD.sec_dirty && WORLD.sec_dirty[zkey(sx, sy)]);
}

function sec_preview_cached(sx, sy) {
  var key = sec_preview_key(sx, sy);
  var dirty = sec_dirty_hit(sx, sy);
  var hit = !dirty && SEC_PREVIEW[key];
  return hit ? hit.cv : null;
}

function sec_preview_stale_ok(sx, sy) {
  var key = sec_preview_key(sx, sy);
  var hit = SEC_PREVIEW[key];
  return hit ? hit.cv : null;
}

function sec_block_local(wx, wy, crefs, ccx0, ccy0, cnc) {
  var best = null,
    best_s = -2;
  var tally = {};
  var best_ch = null,
    best_n = -1;
  for (var dy = 0; dy < 2; dy++)
    for (var dx = 0; dx < 2; dx++) {
      var tx = wx + dx,
        ty = wy + dy;
      var cref = crefs[chunk_of_x(tx) - ccx0 + (chunk_of_x(ty) - ccy0) * cnc];
      if (!cref) continue;
      var lx = tx - cref.cx * CS,
        ly = ty - cref.cy * CS;
      if (lx < 0 || ly < 0 || lx >= CS || ly >= CS) continue;
      var idx = ly * CS + lx;
      if (!WORLD.all_seen && !cref.seen[idx]) continue;
      var ch_t = cref.t[idx];
      var tmp_s = SEC_STRUCT.indexOf(ch_t);
      if (tmp_s >= 0) {
        if (tmp_s > best_s) {
          best_s = tmp_s;
          best = ch_t;
        }
        continue;
      }
      var wgt = tile_is_water(ch_t) ? 2 : 1;
      var cur = (tally[ch_t] || 0) + wgt;
      tally[ch_t] = cur;
      if (cur > best_n) {
        best_n = cur;
        best_ch = ch_t;
      }
    }
  if (best) return { ch: best };
  var tile_ent = best_ch != null ? DATA.tile_idx[best_ch] : null;
  if (tile_ent && tile_ent.col) return { ch: best_ch };
  return null;
}

function sector_preview(sx, sy) {
  var key = sec_preview_key(sx, sy);
  var dirty = sec_dirty_hit(sx, sy);
  var tmp_e = SEC_PREVIEW[key];
  if (tmp_e && !dirty) return tmp_e.cv;
  var tmp_N = SEC_PX;
  var cv = document.createElement("canvas");
  cv.width = tmp_N;
  cv.height = tmp_N;
  var c2 = cv.getContext("2d");
  var td = WORLD.z ? null : sector_town_data(sx, sy);
  var mask = sec_mask_arr(sx, sy);
  var rough_known = WORLD.z < 1 && sector_rough_known(sx, sy);
  var base = lod_build(sx, sy, 1);
  c2.imageSmoothingEnabled = false;
  c2.fillStyle = "#07080b";
  c2.fillRect(0, 0, tmp_N, tmp_N);
  if (rough_known) {
    c2.globalAlpha = SEC_ROUGH_ALPHA;
    c2.drawImage(lod_build(sx, sy, 2), 0, 0, tmp_N, tmp_N);
    c2.globalAlpha = 1;
    var layer = document.createElement("canvas");
    layer.width = tmp_N;
    layer.height = tmp_N;
    var lc = layer.getContext("2d");
    lc.drawImage(base, 0, 0);
    lc.globalCompositeOperation = "destination-in";
    lc.drawImage(sec_mask_canvas(sx, sy, mask, tmp_N), 0, 0);
    c2.drawImage(layer, 0, 0);
  } else c2.drawImage(base, 0, 0);
  var ccx0 = chunk_of_x(sx * TSEC),
    ccy0 = chunk_of_x(sy * TSEC),
    ccx1 = chunk_of_x(sx * TSEC + TSEC + 1),
    ccy1 = chunk_of_x(sy * TSEC + TSEC + 1),
    cnc = ccx1 - ccx0 + 1;
  var crefs = [];
  for (var ccy = ccy0; ccy <= ccy1; ccy++)
    for (var ccx = ccx0; ccx <= ccx1; ccx++) crefs.push(WORLD.chunks[chunk_key(ccx, ccy)]);
  for (var iy = 0; iy < tmp_N; iy++)
    for (var ix = 0; ix < tmp_N; ix++) {
      if (mask) {
        var mx = Math.floor((((ix + 0.5) * TSEC) / tmp_N) / 3),
          my = Math.floor((((iy + 0.5) * TSEC) / tmp_N) / 3);
        if (!mask[my * SEC_MASK_N + mx]) {
          if (!rough_known) {
            c2.fillStyle = "#07080b";
            c2.fillRect(ix, iy, 1, 1);
          }
          continue;
        }
      }
      var wx = sx * TSEC + ix * 2,
        wy = sy * TSEC + iy * 2;
      var blk = sec_block_local(wx, wy, crefs, ccx0, ccy0, cnc);
      var col = null;
      if (blk && blk.ch != null) {
        var pick_ent = DATA.tile_idx[blk.ch];
        if (pick_ent && pick_ent.col) col = sec_dim_col(pick_ent.col);
      } else if (blk) {
        col = sec_dim_col(blk.col);
      } else if (td) {
        var tch = sector_town_char(td, wx, wy);
        if (tch) {
          var tent = DATA.tile_idx[tch];
          if (tent && tent.col) col = sec_dim_col(tent.col);
        }
      }
      if (col) {
        c2.fillStyle = col;
        c2.fillRect(ix, iy, 1, 1);
        continue;
      }
      var chunk_a = crefs[chunk_of_x(wx) - ccx0 + (chunk_of_x(wy) - ccy0) * cnc];
      var chunk_b = crefs[chunk_of_x(wx + 1) - ccx0 + (chunk_of_x(wy + 1) - ccy0) * cnc];
      if (chunk_a || chunk_b) {
        c2.fillStyle = "#07080b";
        c2.fillRect(ix, iy, 1, 1);
      }
    }
  if (SEC_PREVIEW_ORDER.length > 300) sec_preview_trim(60);
  if (WORLD.sec_dirty) delete WORLD.sec_dirty[zkey(sx, sy)];
  SEC_PREVIEW[key] = { cv: cv };
  SEC_PREVIEW_ORDER.push(key);
  PREVIEW_BUILT++;
  sec_comp_patch(sx, sy);
  if (typeof MAP_COMP != "undefined" && MAP_COMP) sec_view_patch(MAP_COMP, sx, sy);
  return cv;
}

function sec_mask_canvas(sx, sy, mask, tmp_N) {
  var cv = document.createElement("canvas");
  cv.width = tmp_N;
  cv.height = tmp_N;
  var c2 = cv.getContext("2d");
  var img = c2.createImageData(tmp_N, tmp_N);
  var tmp_d = img.data;
  for (var iy = 0; iy < tmp_N; iy++)
    for (var ix = 0; ix < tmp_N; ix++) {
      var on = 255;
      if (mask) {
        var mx = Math.floor((((ix + 0.5) * TSEC) / tmp_N) / 3),
          my = Math.floor((((iy + 0.5) * TSEC) / tmp_N) / 3);
        if (!mask[my * SEC_MASK_N + mx]) on = 0;
      }
      var idx = (iy * tmp_N + ix) * 4;
      tmp_d[idx] = 255;
      tmp_d[idx + 1] = 255;
      tmp_d[idx + 2] = 255;
      tmp_d[idx + 3] = on;
    }
  c2.putImageData(img, 0, 0);
  return cv;
}

function sector_seen_blit(ctx, sx, sy, px, py, ts, budget) {
  var cached = sec_preview_cached(sx, sy);
  if (cached) {
    sector_blit(ctx, cached, px, py, ts);
    return;
  }
  var rcv = WORLD.z >= 1 ? null : LOD_CANVAS[lod_key(sx, sy, 2)];
  if (!rcv && SEC_SYNC_ROUGH.n > 0 && WORLD.z < 1) {
    SEC_SYNC_ROUGH.n--;
    rcv = lod_build(sx, sy, 2);
  }
  if (!rcv && WORLD.z < 1) lod_request(sx, sy, 2);
  if (!budget || budget.n <= 0) {
    if (rcv) {
      ctx.globalAlpha = SEC_ROUGH_ALPHA;
      sector_blit(ctx, rcv, px, py, ts);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = "#0d1016";
      ctx.fillRect(Math.round(px), Math.round(py), sec_ts_px(ts) + 1, sec_ts_px(ts) + 1);
    }
    return;
  }
  budget.n--;
  sector_blit(ctx, sector_preview(sx, sy), px, py, ts);
}

function sec_ts_px(ts) {
  return Math.max(1, Math.round(ts));
}

function sector_blit(ctx, cv, px, py, ts) {
  ctx.imageSmoothingEnabled = tex_smooth(ts != cv.width);
  var ts_i = sec_ts_px(ts);
  ctx.drawImage(cv, Math.round(px), Math.round(py), ts_i + 1, ts_i + 1);
  ctx.imageSmoothingEnabled = tex_smooth(true);
}

function ren_region_labels(ctx, zoom, vw, vh, label_px, font_px, seen_regs, avoid, cam_x, cam_y) {
  if (cam_x == null) cam_x = REN.cam.x;
  if (cam_y == null) cam_y = REN.cam.y;
  var wx0 = cam_x - vw / 2 / zoom - REGION_GRID,
    wx1 = cam_x + vw / 2 / zoom + REGION_GRID;
  var wy0 = cam_y - vh / 2 / zoom - REGION_GRID,
    wy1 = cam_y + vh / 2 / zoom + REGION_GRID;
  var gx0 = Math.floor(wx0 / REGION_GRID),
    gx1 = Math.floor(wx1 / REGION_GRID);
  var gy0 = Math.floor(wy0 / REGION_GRID),
    gy1 = Math.floor(wy1 / REGION_GRID);
  var drawn = {};
  ctx.textAlign = "center";
  for (var gy = gy0; gy <= gy1; gy++)
    for (var gx = gx0; gx <= gx1; gx++) {
      var sd = region_seed(gx, gy);
      if (!sd) continue;
      var reg = region_at(sd.x, sd.y);
      if (drawn[reg.id]) continue;
      var acc = seen_regs ? seen_regs[reg.id] : null;
      if (!acc) continue;
      drawn[reg.id] = 1;
      var lx = sd.x,
        ly = sd.y;
      var px = (lx - cam_x) * zoom + vw / 2,
        py = (ly - cam_y) * zoom + vh / 2;
      var pad_x = label_px / 2 + 8;
      var pad_y = font_px + 6;
      if (px < pad_x) px = pad_x;
      if (px > vw - pad_x) px = vw - pad_x;
      if (py < pad_y + 18) py = pad_y + 18;
      if (py > vh - 14) py = vh - 14;
      var bump = 0;
      if (avoid) {
        avoid.forEach((tmp_a) => {
          if (Math.abs(tmp_a.x - px) < 70 && Math.abs(tmp_a.y - py) < 26)
            bump = 22;
        });
      }
      ctx.fillStyle = "rgba(242,240,234,0.62)";
      ctx.font = "600 " + font_px + "px " + UI_FONT;
      ctx.fillText(reg.name.toUpperCase(), px, py + bump);
      ctx.fillStyle = "rgba(242,240,234,0.3)";
      ctx.fillRect(px - label_px / 2, py + bump + 5, label_px, 1);
    }
}

function region_id_at(sx, sy) {
  return region_id_sec(sx, sy);
}

function border_cell_seen(sx, sy, from_comp) {
  if (from_comp) return sec_flag_of(sx, sy) == SEC_FLAG_SEEN;
  return sector_seen(sx, sy);
}

function ren_region_borders(ctx, x0, x1, y0, y1, ts, px_of, py_of, from_comp) {
  if (ts < 10) return;
  ctx.strokeStyle = "rgba(122,167,255,0.42)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  var prev_row = [];
  var cur_row = [];
  for (var sy = y0; sy <= y1; sy++) {
    cur_row = [];
    for (var sx = x0; sx <= x1; sx++) {
      var id = region_id_sec(sx, sy);
      cur_row[sx - x0] = id;
      if (id == null) continue;
      var px = px_of(sx),
        py = py_of(sy);
      var west = sx > x0 ? cur_row[sx - 1 - x0] : region_id_sec(sx - 1, sy);
      if (west != null && west != id && (border_cell_seen(sx, sy, from_comp) || border_cell_seen(sx - 1, sy, from_comp))) {
        ctx.moveTo(px + 0.5, py);
        ctx.lineTo(px + 0.5, py + ts);
      }
      var north = sy > y0 ? prev_row[sx - x0] : region_id_sec(sx, sy - 1);
      if (north != null && north != id && (border_cell_seen(sx, sy, from_comp) || border_cell_seen(sx, sy - 1, from_comp))) {
        ctx.moveTo(px, py + 0.5);
        ctx.lineTo(px + ts, py + 0.5);
      }
    }
    var east_id = region_id_sec(x1 + 1, sy);
    var last_id = cur_row[x1 - x0];
    if (east_id != null && last_id != null && east_id != last_id && (border_cell_seen(x1, sy, from_comp) || border_cell_seen(x1 + 1, sy, from_comp))) {
      var epx = px_of(x1),
        epy = py_of(sy);
      ctx.moveTo(epx + ts + 0.5, epy);
      ctx.lineTo(epx + ts + 0.5, epy + ts);
    }
    prev_row = cur_row;
  }
  for (var bx = x0; bx <= x1; bx++) {
    var south_id = region_id_sec(bx, y1 + 1);
    var bot_id = prev_row[bx - x0];
    if (south_id != null && bot_id != null && south_id != bot_id && (border_cell_seen(bx, y1, from_comp) || border_cell_seen(bx, y1 + 1, from_comp))) {
      var bpx = px_of(bx),
        bpy = py_of(y1);
      ctx.moveTo(bpx, bpy + ts + 0.5);
      ctx.lineTo(bpx + ts, bpy + ts + 0.5);
    }
  }
  ctx.stroke();
}

function ren_map_pick_marker(ctx, sc, size_w, size_h, tmp_v) {
  if (typeof UI == "undefined" || !UI.qmap_pick || !STATE || !STATE.hero) return;
  var pk = UI.qmap_pick;
  var hero_ent = STATE.hero;
  var px = (pk.x + 0.5 - tmp_v.x) * sc + size_w / 2,
    py = (pk.y + 0.5 - tmp_v.y) * sc + size_h / 2;
  var hx = (hero_ent.pos.x + 0.5 - tmp_v.x) * sc + size_w / 2,
    hy = (hero_ent.pos.y + 0.5 - tmp_v.y) * sc + size_h / 2;
  var off_map = px < -40 || py < -40 || px > size_w + 40 || py > size_h + 40;
  if (off_map) {
    px = clamp(px, 14, size_w - 14);
    py = clamp(py, 14, size_h - 14);
  }
  ctx.save();
  ctx.strokeStyle = "#ffd76b";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd76b";
  ctx.fill();
  var dist_val = Math.round(dist(hero_ent.pos.x, hero_ent.pos.y, pk.x, pk.y));
  ctx.font = "11px " + UI_FONT;
  var txt = (pk.label || "objective") + " · " + dist_val + " m";
  var tw = ctx.measureText(txt).width;
  var tx = clamp(px - tw / 2, 4, size_w - tw - 8);
  var ty = clamp(py - 16, 12, size_h - 6);
  ctx.fillStyle = "rgba(7,9,14,0.78)";
  ctx.fillRect(tx - 3, ty - 11, tw + 6, 14);
  ctx.fillStyle = "#ffd76b";
  ctx.textAlign = "left";
  ctx.fillText(txt, tx, ty);
  ctx.restore();
}

REN.draw_map_sectors = function (ctx, size_w, size_h, sc) {
  var hero_ent = STATE.hero;
  var tmp_v = REN.mapv;
  var zoom_px = sc;
  SEC_SYNC_ROUGH.n = 1;
  if (!MAP_COMP) MAP_COMP = sec_view_new();
  if (tmp_v.follow) {
    tmp_v.x = hero_ent.pos.x;
    tmp_v.y = hero_ent.pos.y;
  }
  tmp_v.sc = clamp(tmp_v.sc, 0.4, 2.4);
  var qcam = sec_view_qcam(zoom_px, tmp_v.x, tmp_v.y);
  var comp = sec_view_get(MAP_COMP, zoom_px, size_w, size_h, REN.map_dpr || 1, qcam);
  if (comp && comp.cv) {
    ctx.imageSmoothingEnabled = tex_smooth(true);
    ctx.drawImage(comp.cv, 0, 0, comp.cv.width, comp.cv.height, 0, 0, size_w, size_h);
  } else {
    sec_comp_paint(MAP_COMP, ctx, zoom_px, size_w, size_h, tmp_v.x, tmp_v.y, 0, 0, size_w, size_h, true);
  }
  ren_region_labels(ctx, sc, size_w, size_h, 26, 10, MAP_COMP.seen_regs, MAP_COMP.town_px, tmp_v.x, tmp_v.y);
  var hx = (hero_ent.pos.x + 0.5 - tmp_v.x) * sc + size_w / 2,
    hy = (hero_ent.pos.y + 0.5 - tmp_v.y) * sc + size_h / 2;
  draw_icon(ctx, hero_ent.icon || "comp", hx - 8, hy - 8, 16, "#f2f0ea");
  ren_map_pick_marker(ctx, sc, size_w, size_h, tmp_v);
  draw_icon(ctx, "arrow_n", 4, 4, 14, "#8b93a3");
  ctx.fillStyle = "#8b93a3";
  ctx.font = "10px " + UI_FONT;
  ctx.textAlign = "left";
  ctx.fillText("N · sector view — 1 sector = 128 m", 20, 16);
};
REN.draw_map = function (cv) {
  if (!STATE || !WORLD) return;
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  var size_w = cv.clientWidth || 440;
  var size_h = cv.clientHeight || 440;
  if (cv.width != Math.round(size_w * dpr) || cv.height != Math.round(size_h * dpr)) {
    cv.width = Math.round(size_w * dpr);
    cv.height = Math.round(size_h * dpr);
  }
  var ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0a0c10";
  ctx.fillRect(0, 0, size_w, size_h);
  REN.map_dpr = dpr;
  REN.draw_map_sectors(ctx, size_w, size_h, REN.mapv.sc);
};
