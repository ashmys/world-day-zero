function sector_terrain(sx, sy) {
  var key = (WORLD && WORLD.z ? WORLD.z : 0) + "|" + STATE.flavor_key + "|" + sx + "," + sy;
  if (SEC_TERRAIN_CACHE[key]) return SEC_TERRAIN_CACHE[key];
  if (Object.keys(SEC_TERRAIN_CACHE).length > 4000) SEC_TERRAIN_CACHE = {};
  var tally = {},
    water = 0;
  for (var idx = 0; idx < 25; idx++) {
    var wx = sx * TSEC + ((idx % 5) * TSEC) / 5 + TSEC / 10,
      wy = sy * TSEC + (Math.floor(idx / 5) * TSEC) / 5 + TSEC / 10;
    var ch = terrain_char_at(wx, wy, biome_table_at(wx, wy));
    tally[ch] = (tally[ch] || 0) + 1;
    if (ch == "o" || ch == "w" || ch == "v") water++;
  }
  var best = "g",
    best_n = -1;
  for (var k2 in tally) {
    if (tally[k2] > best_n) {
      best_n = tally[k2];
      best = k2;
    }
  }
  var out = { ch: best, water: water };
  SEC_TERRAIN_CACHE[key] = out;
  return out;
}

function region_bias(gx, gy) {
  var out = {};
  for (var idx = 0; idx < REGION_BIAS_CHARS.length; idx++) {
    out[REGION_BIAS_CHARS[idx]] = 0.75 + cell_hash(gx, gy, 164 + idx) * 0.5;
  }
  return out;
}

function region_theme_at(wx, wy) {
  var key = Math.floor(wx / 32) + "," + Math.floor(wy / 32);
  var hit = REGION_TILE_CACHE[key];
  if (hit) return hit;
  if (Object.keys(REGION_TILE_CACHE).length > 4000) REGION_TILE_CACHE = {};
  var reg = region_at(wx, wy);
  REGION_TILE_CACHE[key] = reg;
  return reg;
}

function region_seed(gx, gy) {
  if (cell_hash(gx, gy, 150) >= REGION_CHANCE) return null;
  var pad = Math.floor(REGION_GRID / 8);
  var roll_val = gx * REGION_GRID + pad + Math.floor(cell_hash(gx, gy, 151) * (REGION_GRID - pad * 2));
  var roll_val_2 = gy * REGION_GRID + pad + Math.floor(cell_hash(gx, gy, 152) * (REGION_GRID - pad * 2));
  return { gx: gx, gy: gy, x: roll_val, y: roll_val_2 };
}

function region_seed_at(wx, wy) {
  var gx0 = Math.floor(wx / REGION_GRID),
    gy0 = Math.floor(wy / REGION_GRID);
  var best = null,
    best_d = 1e9;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      var sd = region_seed(gx0 + dx, gy0 + dy);
      if (!sd) continue;
      var salt = 155 + ((sd.gx * 7 + sd.gy * 13) % 512);
      var wob = (v_noise(wx, wy, 61, salt) - 0.5) * REGION_WOBBLE;
      var dist_val = dist(sd.x, sd.y, wx, wy) + wob;
      if (dist_val < best_d) {
        best_d = dist_val;
        best = sd;
      }
    }
  if (!best) best = { gx: gx0, gy: gy0, x: gx0 * REGION_GRID, y: gy0 * REGION_GRID };
  return best;
}

function region_danger_mul(gx, gy) {
  var hash_danger = cell_hash(gx, gy, 173);
  if (hash_danger < 0.3) return 0.45 + hash_danger * 0.8;
  return 0.85 + hash_danger * 0.4;
}

function region_spawn_mul(gx, gy) {
  var hash_spawn = cell_hash(gx, gy, 174);
  if (hash_spawn < 0.28) return 0.3;
  if (hash_spawn < 0.6) return 0.75;
  return 1.1;
}

function region_at(wx, wy) {
  var sd = region_seed_at(wx, wy);
  var key = sd.gx + "," + sd.gy;
  var tmp_e = REGION_CACHE[key];
  if (tmp_e) return tmp_e;
  if (REGION_CACHE_N > 2000) {
    REGION_CACHE = {};
    REGION_CACHE_N = 0;
  }
  var roll_val = REGION_NAME_A[Math.floor(cell_hash(sd.gx, sd.gy, 160) * REGION_NAME_A.length)];
  var roll_val_2 = REGION_NAME_B[Math.floor(cell_hash(sd.gx, sd.gy, 161) * REGION_NAME_B.length)];
  tmp_e = {
    id: key,
    name: roll_val + roll_val_2,
    x: sd.x,
    y: sd.y,
    temp_off: (cell_hash(sd.gx, sd.gy, 162) - 0.5) * 0.14,
    wet_off: (cell_hash(sd.gx, sd.gy, 163) - 0.5) * 0.12,
    bias: region_bias(sd.gx, sd.gy),
    danger_mul: region_danger_mul(sd.gx, sd.gy),
    spawn_mul: region_spawn_mul(sd.gx, sd.gy),
  };
  REGION_CACHE[key] = tmp_e;
  REGION_CACHE_N++;
  return tmp_e;
}

function sec_mask_cell(wx, wy) {
  var lx = wx - sec_of(wx) * TSEC,
    ly = wy - sec_of(wy) * TSEC;
  return Math.floor(ly / 3) * SEC_MASK_N + Math.floor(lx / 3);
}

function sec_mask_arr(sx, sy) {
  var key = zkey(sx, sy);
  var tmp_a = SEC_MASK[key];
  if (tmp_a) return tmp_a;
  var packed = STATE.sec_seen && STATE.sec_seen[key];
  if (packed) {
    tmp_a = rle_unpack(packed, SEC_MASK_N * SEC_MASK_N);
    SEC_MASK[key] = tmp_a;
    return tmp_a;
  }
  if (STATE.seen_sec && STATE.seen_sec[key]) {
    tmp_a = new Uint8Array(SEC_MASK_N * SEC_MASK_N).fill(1);
    SEC_MASK[key] = tmp_a;
    STATE.sec_seen[key] = rle_pack(tmp_a);
    return tmp_a;
  }
  return null;
}

function sec_cell_seen(wx, wy) {
  if (WORLD.all_seen) return true;
  var sec_val = sec_mask_arr(sec_of(wx), sec_of(wy));
  if (!sec_val) return false;
  return !!sec_val[sec_mask_cell(wx, wy)];
}

function sec_mask_mark(wx, wy) {
  var sx = sec_of(wx),
    sy = sec_of(wy);
  var key = zkey(sx, sy);
  var tmp_a = SEC_MASK[key];
  if (!tmp_a) {
    tmp_a = new Uint8Array(SEC_MASK_N * SEC_MASK_N).fill(0);
    SEC_MASK[key] = tmp_a;
  }
  var idx = sec_mask_cell(wx, wy);
  if (tmp_a[idx]) return;
  tmp_a[idx] = 1;
  if (typeof WORLD != "undefined" && WORLD) {
    WORLD.sec_dirty = WORLD.sec_dirty || {};
    WORLD.sec_dirty[key] = 1;
  }
  if (typeof sec_comp_dirty == "function") sec_comp_dirty();
}

function pack_sec_masks() {
  if (!STATE) return;
  STATE.sec_seen = STATE.sec_seen || {};
  for (var key in SEC_MASK) STATE.sec_seen[key] = rle_pack(SEC_MASK[key]);
}

function sector_seen(sx, sy) {
  if (WORLD.all_seen) return true;
  var key = zkey(sx, sy);
  if (SEC_MASK[key]) return true;
  if (STATE.sec_seen && STATE.sec_seen[key]) return true;
  if (!WORLD.z) return !!(STATE.seen_sec && STATE.seen_sec[sx + "," + sy]);
  return false;
}

function danger_at(wx, wy) {
  var d0 = Math.sqrt(wx * wx + wy * wy);
  var dg =
    0.5 +
    town_dist(wx, wy) / 22 +
    d0 / 100 +
    (STATE.act - 1) * 0.4 +
    STATE.dials.danger * 1.2;
  if (WORLD && WORLD.z >= 1) dg += 0.8 + (WORLD.z - 1) * 0.7;
  WORLD.pois.forEach((tmp_p) => {
    if (tmp_p.k == "lair" && dist(tmp_p.x, tmp_p.y, wx, wy) < 8) dg += 1.4;
  });
  dg *= region_theme_at(wx, wy).danger_mul;
  return clamp(Math.round(dg), 1, 13);
}
