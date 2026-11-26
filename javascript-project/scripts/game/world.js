var CS = 32,
  TSEC = 128;
var WORLD = null;
var VIS = new Map();
var TOWN_OK_CACHE = {};
var CONTINENT_CELL_CACHE = {};
var CONTINENT_ID_CACHE = {};
var ROUGH_KNOWN_CACHE = {};
var ROUGH_KNOWN_N = 0;
var CHUNK_CACHE = {
  prefix: null,
  chunks: {},
  dirty: false,
  timer: null,
  loaded_seed: null,
  on: false,
};
var BIOME_TABLE_CACHE = {};
var BIO_CELL = 48;
var BIO_CELL_CACHE = {};
var BIO_CELL_N = 0;
var BIO_WARP = { x: 0, y: 0 };
var BIO_EDGE = 0.34;
var CAVE_MOUTH_CACHE = {};
var ROUGH_RAD_SEC = 8;
var TOWN_R = 13;
var DL_TOWN_STEP = 8;
var DL_TOWN_CAP = 24;
var DL_BIOME = { g: -1, f: 0, m: 1, h: 0, n: 1, s: 0, a: 1, o: 0, w: 0, r: 1, k: 1 };
var DL_CACHE = {};
var MEGA_GUARDS = ["undead warlock", "undead mage", "knightmage", "undead mage", "knightmage", "undead warlock"];
var DANGER_ZONE_TURN = -1;
var DANGER_ZONES = [];
var SEC_TERRAIN_CACHE = {};
var REGION_NAME_A = [
  "Vael", "Korr", "Ash", "Bryn", "Hal", "Mor", "Thal", "Dun",
  "Eld", "Rav", "Ost", "Fen", "Gal", "Wyn", "Sar", "Umb",
];
var REGION_NAME_B = [
  "moor", "wick", "reach", "fell", "mere", "gard", "holm", "vale",
  "crest", "mark", "wood", "stead", "cliff", "run", "shade", "march",
];
var REGION_GRID = 1536;
var REGION_CHANCE = 0.82;
var REGION_WOBBLE = 320;
var REGION_CACHE = {};
var REGION_CACHE_N = 0;
var REGION_TILE_CACHE = {};
var REGION_BIAS_CHARS = "gfhsmnkar";
var SEC_MASK_N = Math.ceil(TSEC / 3);
var SEC_MASK = {};
var MEGA_NAMES = [
  "Ruins of the Silver Concord",
  "The Sunken Arcanum",
  "Spire of the Pale Kings",
  "Vault of the First Flame",
  "Halls of the Glyph Lords",
];

function zkey(sx, sy) {
  if (!WORLD || !WORLD.z) return sx + "," + sy;
  if (WORLD.z == 1) return "u:" + sx + "," + sy;
  return "d" + WORLD.z + ":" + sx + "," + sy;
}

function cell_hash(wx, wy, salt) {
  var tmp_n = (wx * 374761393 + wy * 668265263 + (salt | 0) * 144269 + BASE) | 0;
  tmp_n = Math.imul(tmp_n ^ (tmp_n >>> 13), 1274126177);
  return ((tmp_n ^ (tmp_n >>> 16)) >>> 0) / 4294967296;
}

function v_noise(wx, wy, sc, salt) {
  var fx = wx / sc,
    fy = wy / sc,
    x0 = Math.floor(fx),
    y0 = Math.floor(fy),
    tx = fx - x0,
    ty = fy - y0;
  var sx = tx * tx * (3 - 2 * tx),
    sy = ty * ty * (3 - 2 * ty);
  var roll_val = cell_hash(x0, y0, salt),
    roll_val_2 = cell_hash(x0 + 1, y0, salt),
    roll_val_3 = cell_hash(x0, y0 + 1, salt),
    roll_val_4 = cell_hash(x0 + 1, y0 + 1, salt);
  return roll_val + (roll_val_2 - roll_val) * sx + (roll_val_3 - roll_val) * sy + (roll_val - roll_val_2 - roll_val_3 + roll_val_4) * sx * sy;
}

function w_pick(weights, tmp_r, tmp_t) {
  var tot = 0;
  var facs = [];
  for (var idx = 0; idx < weights.length; idx++) {
    var tmp_f = 1;
    if (tmp_t != null) tmp_f = temp_mul(weights[idx][0], tmp_t);
    facs.push(tmp_f);
    tot += weights[idx][1] * tmp_f;
  }
  var tmp_v = tmp_r * tot,
    acc = 0;
  for (var jdx = 0; jdx < weights.length; jdx++) {
    acc += weights[jdx][1] * facs[jdx];
    if (tmp_v < acc) return weights[jdx][0];
  }
  return weights[0][0];
}

function sstep(val, lo, hi) {
  var clamped = clamp((val - lo) / (hi - lo), 0, 1);
  return clamped * clamped * (3 - 2 * clamped);
}

function ramp_up(val, lo, hi) {
  return sstep(val, lo, hi);
}

function ramp_dn(val, lo, hi) {
  return 1 - sstep(val, lo, hi);
}

function temp_at(wx, wy) {
  return v_noise(wx, wy, 84, 73) * 0.46 + v_noise(wx, wy, 42, 74) * 0.3 + v_noise(wx, wy, 168, 75) * 0.24;
}

function temp_mul(ch, tmp_t) {
  var dt = Math.abs(tmp_t - 0.5);
  if (ch == "n") return 0.35 + 1.9 * ramp_dn(tmp_t, 0.3, 0.52);
  if (ch == "s") return 0.35 + 1.7 * ramp_up(tmp_t, 0.48, 0.84);
  if (ch == "a") return 0.35 + 1.0 * ramp_up(tmp_t, 0.56, 0.88);
  if (ch == "m") return 0.35 + 0.5 * (1 - ramp_up(dt, 0.14, 0.46));
  if (ch == "f") return 0.55 + 0.6 * (1 - ramp_up(Math.abs(tmp_t - 0.4), 0.05, 0.35));
  if (ch == "g") return 1 - 0.45 * ramp_up(tmp_t, 0.66, 0.92) - 0.4 * ramp_dn(tmp_t, 0.2, 0.42);
  return 1;
}

function cont_mask(wx, wy) {
  var wide = v_noise(wx, wy, 640, 4);
  var mid = v_noise(wx, wy, 180, 5);
  var blend = wide * 0.72 + mid * 0.28;
  return sstep(blend, 0.36, 0.64);
}

function elev(wx, wy) {
  var hill = cont_mask(wx, wy);
  var d0 = Math.sqrt(wx * wx + wy * wy);
  var home_c = 1 - ramp_up(d0, 40, 120);
  var hill_c = hill + (1 - hill) * home_c * 0.85;
  var tmp_e = v_noise(wx, wy, 18, 1) * 0.78 + v_noise(wx, wy, 9, 2) * 0.22;
  tmp_e = tmp_e * (0.6 + 0.38 * hill_c) + (hill_c - 0.5) * 0.24;
  tmp_e = 0.5 + (tmp_e - 0.5) * 0.85;
  var home = (1 - ramp_up(d0, 10, 56)) * 0.5;
  return tmp_e * (1 - home) + 0.5 * home;
}

function land_at(wx, wy) {
  var tmp_e = elev(wx, wy);
  return tmp_e > 0.36 && tmp_e < 0.74;
}

function town_raw(sx, sy) {
  if (sx == 0 && sy == 0) return true;
  if (cell_hash(sx, sy, 70) >= 0.56) return false;
  var tmp_p = town_pos(sx, sy);
  if (!land_at(tmp_p.x, tmp_p.y)) return false;
  var probe = Math.max(6, Math.round(town_tier_info(sx, sy).mul * TOWN_R * 0.62));
  var pts = [
    [probe, 0],
    [-probe, 0],
    [0, probe],
    [0, -probe],
  ];
  for (var idx = 0; idx < pts.length; idx++) {
    if (!land_at(tmp_p.x + pts[idx][0], tmp_p.y + pts[idx][1])) return false;
  }
  return true;
}

function has_town(sx, sy) {
  var key = sx + "," + sy;
  var hit = TOWN_OK_CACHE[key];
  if (hit != null) return hit == 1;
  var keep = town_raw(sx, sy);
  if (keep && !(sx == 0 && sy == 0)) {
    var tier = town_tier(sx, sy);
    for (var dy = -1; dy <= 1 && keep; dy++)
      for (var dx = -1; dx <= 1 && keep; dx++) {
        if (!dx && !dy) continue;
        if (!town_raw(sx + dx, sy + dy)) continue;
        if (town_tier(sx + dx, sy + dy) > tier) keep = false;
      }
  }
  var flag = 0;
  if (keep) flag = 1;
  TOWN_OK_CACHE[key] = flag;
  return keep;
}

function sector_land_frac(sx, sy) {
  var key = sx + "," + sy;
  var hit = CONTINENT_CELL_CACHE[key];
  if (hit != null) return hit;
  var land_n = 0;
  for (var fy = 0; fy < 5; fy++)
    for (var fx = 0; fx < 5; fx++) {
      var wx = sx * TSEC + 12 + fx * 26,
        wy = sy * TSEC + 12 + fy * 26;
      if (elev(wx, wy) > 0.36) land_n++;
    }
  if (Object.keys(CONTINENT_CELL_CACHE).length > 50000) CONTINENT_CELL_CACHE = {};
  CONTINENT_CELL_CACHE[key] = land_n;
  return land_n;
}

function sector_is_land(sx, sy) {
  return sector_land_frac(sx, sy) >= 9;
}

function continent_anchor_sector(wx, wy) {
  if (elev(wx, wy) > 0.36) return [sec_of(wx), sec_of(wy)];
  for (var ring = 1; ring <= 2; ring++)
    for (var dy = -ring; dy <= ring; dy++)
      for (var dx = -ring; dx <= ring; dx++) {
        if (dx == 0 && dy == 0) continue;
        var ax = wx + dx * 48,
          ay = wy + dy * 48;
        if (elev(ax, ay) > 0.36) return [sec_of(ax), sec_of(ay)];
      }
  return null;
}

function cont_sector_rank(sx, sy) {
  return (sx + 1048576) * 2097152 + (sy + 1048576);
}

function continent_id_of_sector(sx, sy) {
  var key = sx + "," + sy;
  if (CONTINENT_ID_CACHE[key] != null) return CONTINENT_ID_CACHE[key];
  if (Object.keys(CONTINENT_ID_CACHE).length > 20000) {
    CONTINENT_ID_CACHE = {};
    CONTINENT_CELL_CACHE = {};
  }
  var seed_sx = sx,
    seed_sy = sy;
  if (!sector_is_land(sx, sy)) {
    var near = cont_nearest_land_sector(sx, sy);
    if (near) {
      seed_sx = near[0];
      seed_sy = near[1];
    }
  }
  var skey = seed_sx + "," + seed_sy;
  if (CONTINENT_ID_CACHE[skey] != null) {
    CONTINENT_ID_CACHE[key] = CONTINENT_ID_CACHE[skey];
    return CONTINENT_ID_CACHE[skey];
  }
  var best_rank = null;
  if (sector_is_land(seed_sx, seed_sy)) best_rank = cont_sector_rank(seed_sx, seed_sy);
  for (var ring = 1; ring <= 24; ring++) {
    for (var dy = -ring; dy <= ring; dy++) {
      for (var dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != ring) continue;
        var nx = seed_sx + dx,
          ny = seed_sy + dy;
        if (!sector_is_land(nx, ny)) continue;
        var rank = cont_sector_rank(nx, ny);
        if (best_rank == null || rank < best_rank) best_rank = rank;
      }
    }
  }
  var cont_id = best_rank == null ? cont_sector_rank(seed_sx, seed_sy) : best_rank;
  CONTINENT_ID_CACHE[skey] = cont_id;
  CONTINENT_ID_CACHE[key] = cont_id;
  return cont_id;
}

function cont_nearest_land_sector(sx, sy) {
  for (var rad = 1; rad <= 3; rad++)
    for (var dy = -rad; dy <= rad; dy++)
      for (var dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != rad) continue;
        if (sector_is_land(sx + dx, sy + dy)) return [sx + dx, sy + dy];
      }
  return null;
}

function continent_at(wx, wy) {
  var anchor = continent_anchor_sector(wx, wy);
  if (!anchor) return -1;
  return continent_id_of_sector(anchor[0], anchor[1]);
}

function rough_sector_known(sx, sy) {
  if (!STATE || !STATE.hero) return false;
  var hsx = sec_of(hero().pos.x),
    hsy = sec_of(hero().pos.y);
  var span = Math.max(Math.abs(sx - hsx), Math.abs(sy - hsy));
  if (span <= ROUGH_RAD_SEC) {
    var in_key = hsx + "," + hsy + ">" + sx + "," + sy;
    if (ROUGH_KNOWN_CACHE[in_key] != 1) {
      if (ROUGH_KNOWN_N > 3000) {
        ROUGH_KNOWN_CACHE = {};
        ROUGH_KNOWN_N = 0;
      }
      ROUGH_KNOWN_CACHE[in_key] = 1;
      ROUGH_KNOWN_N++;
    }
    return true;
  }
  return rough_known_extra(sx, sy);
}

function rough_known_extra(sx, sy) {
  if (!STATE || !STATE.rough_known) return false;
  return !!STATE.rough_known[sx + "," + sy];
}

function rough_reveal_sector(sx, sy) {
  if (!STATE) return false;
  STATE.rough_known = STATE.rough_known || {};
  var key = sx + "," + sy;
  if (STATE.rough_known[key]) return false;
  STATE.rough_known[key] = 1;
  if (typeof sec_comp_dirty == "function") sec_comp_dirty();
  if (typeof fog_touch == "function") fog_touch();
  if (typeof REN != "undefined" && REN && REN.request) REN.request();
  return true;
}

function rough_reveal(wx, wy) {
  return rough_reveal_sector(sec_of(wx), sec_of(wy));
}

function rough_reveal_area(wx, wy, rad) {
  var out = 0;
  var tmp_r = clamp(Math.round(rad || 0), 0, 4);
  var sx = sec_of(wx),
    sy = sec_of(wy);
  for (var dy = -tmp_r; dy <= tmp_r; dy++)
    for (var dx = -tmp_r; dx <= tmp_r; dx++) {
      if (rough_reveal_sector(sx + dx, sy + dy)) out++;
    }
  return out;
}

function town_pos(sx, sy) {
  var jit = town_tier_info(sx, sy).jitter;
  var span = jit * 2;
  return {
    x: sx * TSEC + 48 + ((cell_hash(sx, sy, 71) * span) | 0) - jit,
    y: sy * TSEC + 48 + ((cell_hash(sx, sy, 73) * span) | 0) - jit,
  };
}

function town_dist(wx, wy) {
  var sx = Math.round((wx - 48) / TSEC),
    sy = Math.round((wy - 48) / TSEC),
    best = 99999;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!has_town(sx + dx, sy + dy)) continue;
      var tmp_p = town_pos(sx + dx, sy + dy);
      var tmp_d = Math.sqrt((tmp_p.x - wx) * (tmp_p.x - wx) + (tmp_p.y - wy) * (tmp_p.y - wy));
      if (tmp_d < best) best = tmp_d;
    }
  return best;
}

function town_edge_dist(wx, wy) {
  var sx = Math.round((wx - 48) / TSEC),
    sy = Math.round((wy - 48) / TSEC),
    best = 99999;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!has_town(sx + dx, sy + dy)) continue;
      var sh = town_shape(sx + dx, sy + dy);
      var tmp_p = town_pos(sx + dx, sy + dy);
      var tmp_d = Math.sqrt((tmp_p.x - wx) * (tmp_p.x - wx) + (tmp_p.y - wy) * (tmp_p.y - wy));
      var edge = tmp_d - sh.r_max;
      if (edge < best) best = edge;
    }
  return best;
}

function safe_zone_at(wx, wy) {
  if (WORLD && WORLD.z) return false;
  return town_edge_dist(wx, wy) < 2.5;
}

function chunk_key(cx, cy) {
  return cx + "," + cy;
}

function cache_fp() {
  var mods = MODLIST.filter((mob_ent) => mob_ent.on)
    .map((mob_ent) => mob_ent.id)
    .join(",");
  return hash(STATE.seed_text + "|" + STATE.flavor_key + "|" + mods + "|" + GAME_VERSION).toString(36);
}

function cache_key(cx, cy) {
  var fp = STATE ? cache_fp() : "x";
  var base = chunk_key(cx, cy);
  if (WORLD && WORLD.z) {
    if (WORLD.z == 1) base = "u:" + base;
    else base = "d" + WORLD.z + ":" + base;
  }
  return fp + ":" + base;
}

function cache_file() {
  var slot = CHUNK_CACHE.slot || (STATE && STATE.slot) || "auto";
  if (typeof run_cache_file == "function") return run_cache_file(slot);
  return "cache/chunks_" + CHUNK_CACHE.prefix + ".json";
}

function cache_file_legacy() {
  return "cache/chunks_" + CHUNK_CACHE.prefix + ".json";
}

function cache_cap() {
  return clamp(SET.cache_cap || 900, 320, 4000);
}

function cache_load() {
  if (!SET.world_cache || !STATE) return Promise.resolve(false);
  var fp = cache_fp();
  CHUNK_CACHE.prefix = fp;
  CHUNK_CACHE.slot = STATE.slot || "auto";
  CHUNK_CACHE.on = true;
  if (CHUNK_CACHE.loaded_seed == fp) return Promise.resolve(true);
  CHUNK_CACHE.chunks = {};
  CHUNK_CACHE.loaded_seed = fp;
  return vfs_read(cache_file()).then((tmp_d) => {
    var got = tmp_d && tmp_d.chunks ? tmp_d : null;
    if (!got) {
      return vfs_read(cache_file_legacy()).then((old_d) => {
        if (old_d && old_d.chunks) {
          CHUNK_CACHE.chunks = old_d.chunks;
          CHUNK_CACHE.dirty = true;
          cache_flush_soon();
          dbg("chunk cache migrated from legacy file", "cache");
        }
        return true;
      });
    }
    CHUNK_CACHE.chunks = got.chunks;
    dbg("chunk cache load " + Object.keys(got.chunks).length + " chunks", "cache");
    return true;
  });
}

function cache_flush() {
  if (!CHUNK_CACHE.dirty || !CHUNK_CACHE.on || !SET.world_cache) return;
  CHUNK_CACHE.dirty = false;
  var keys = Object.keys(CHUNK_CACHE.chunks);
  var cap = cache_cap();
  if (keys.length > cap) {
    keys.slice(0, keys.length - cap).forEach((key) => delete CHUNK_CACHE.chunks[key]);
  }
  var payload = { v: 1, when: Date.now(), chunks: CHUNK_CACHE.chunks };
  vfs_write(cache_file(), payload);
  dbg("chunk cache flush " + keys.length + " chunks", "cache");
}

function cache_flush_soon() {
  if (CHUNK_CACHE.timer) return;
  CHUNK_CACHE.timer = setTimeout(() => {
    CHUNK_CACHE.timer = null;
    cache_flush();
  }, 1500);
}

function cache_chunk_pack(tmp_c) {
  var mobs = [],
    npcs = [],
    ground = [];
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && chunk_of_x(mob_ent.x) == tmp_c.cx && chunk_of_x(mob_ent.y) == tmp_c.cy) mobs.push(mob_ent);
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (chunk_of_x(npc_ent.x) == tmp_c.cx && chunk_of_x(npc_ent.y) == tmp_c.cy) npcs.push(npc_ent);
  });
  WORLD.ground.forEach((tmp_g) => {
    if (chunk_of_x(tmp_g.x) == tmp_c.cx && chunk_of_x(tmp_g.y) == tmp_c.cy) ground.push(tmp_g);
  });
  return {
    t: tmp_c.t,
    towns: tmp_c.towns || [],
    mobs: mobs,
    npcs: npcs,
    ground: ground,
  };
}

function cache_chunk_store(tmp_c, rec) {
  if (!SET.world_cache || !CHUNK_CACHE.on) return;
  CHUNK_CACHE.chunks[cache_key(tmp_c.cx, tmp_c.cy)] = rec;
  CHUNK_CACHE.dirty = true;
  cache_flush_soon();
}

function cache_bump_ids(list) {
  list.forEach((ev) => {
    if (ev && ev.id && ev.id >= UID) UID = ev.id + 1;
  });
}

function gkey(wx, wy) {
  return (wx + 32768) + (wy + 32768) * 65536;
}

function ix_init() {
  if (!WORLD.ix) WORLD.ix = { m: new Map(), n: new Map(), nm: 0, nn: 0 };
  return WORLD.ix;
}

function ix_bucket(ix, key) {
  var tmp_b = ix.get(key);
  if (!tmp_b) {
    tmp_b = [];
    ix.set(key, tmp_b);
  }
  return tmp_b;
}

function ix_add(ev, npc) {
  if (!WORLD || !ev) return;
  var ix = ix_init();
  ix_bucket(npc ? ix.n : ix.m, gkey(ev.x, ev.y)).push(ev);
  ev.ixk = npc ? 2 : 1;
  if (npc) ix.nn++;
  else ix.nm++;
}

function ix_zap(ev) {
  if (!WORLD || !WORLD.ix || !ev || !ev.ixk) return;
  var tmp_b = (ev.ixk == 2 ? WORLD.ix.n : WORLD.ix.m).get(gkey(ev.x, ev.y));
  if (!tmp_b) return;
  var idx = tmp_b.indexOf(ev);
  if (idx >= 0) {
    tmp_b.splice(idx, 1);
    if (ev.ixk == 2) WORLD.ix.nn--;
    else WORLD.ix.nm--;
  }
}

function ix_move(ev, ox, oy) {
  if (typeof door_close_behind == "function") door_close_behind(ox, oy);
  if (!WORLD || !WORLD.ix || !ev || !ev.ixk) {
    ix_dirty();
    return;
  }
  var table = ev.ixk == 2 ? WORLD.ix.n : WORLD.ix.m;
  var tmp_b = table.get(gkey(ox, oy));
  if (tmp_b) {
    var idx = tmp_b.indexOf(ev);
    if (idx >= 0) tmp_b.splice(idx, 1);
  }
  ix_bucket(table, gkey(ev.x, ev.y)).push(ev);
}

function ix_rebuild() {
  if (!WORLD) return;
  WORLD.ix = null;
  ix_init();
  WORLD.mobs.forEach((mob_ent) => ix_add(mob_ent, false));
  WORLD.npcs.forEach((npc_ent) => ix_add(npc_ent, true));
}

function ix_dirty() {
  if (WORLD) WORLD.ix = null;
}

function ix_ready() {
  if (!WORLD.ix || WORLD.ix.nm != WORLD.mobs.length || WORLD.ix.nn != WORLD.npcs.length) ix_rebuild();
}

function add_mob(mob_ent) {
  WORLD.mobs.push(mob_ent);
  ix_add(mob_ent, false);
  return mob_ent;
}

function add_npc(npc_ent) {
  WORLD.npcs.push(npc_ent);
  ix_add(npc_ent, true);
  return npc_ent;
}

function chunk_restore(tmp_c, rec) {
  tmp_c.t = rec.t;
  tmp_c.towns = rec.towns || [];
  tmp_c.mobs = rec.mobs || [];
  tmp_c.npcs = rec.npcs || [];
  tmp_c.ground = rec.ground || [];
  cache_bump_ids(tmp_c.mobs);
  cache_bump_ids(tmp_c.npcs);
  WORLD.chunks[chunk_key(tmp_c.cx, tmp_c.cy)] = tmp_c;
  chunk_restore_seen(tmp_c);
  tmp_c.towns.forEach((tmp_t) => {
    if (!WORLD.towns.some((wx) => wx.sx == tmp_t.sx && wx.sy == tmp_t.sy)) WORLD.towns.push(tmp_t);
  });
  sec_dirty_mark(tmp_c.cx * CS, tmp_c.cy * CS);
  tmp_c.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && !WORLD.mobs.some((wx) => wx.id == mob_ent.id)) add_mob(mob_ent);
  });
  tmp_c.npcs.forEach((npc_ent) => {
    if (!WORLD.npcs.some((wx) => wx.id == npc_ent.id)) add_npc(npc_ent);
  });
  tmp_c.ground.forEach((tmp_g) => {
    if (!WORLD.ground.some((wx) => wx.x == tmp_g.x && wx.y == tmp_g.y && wx.it === tmp_g.it)) WORLD.ground.push(tmp_g);
  });
  tmp_c.pop = 1;
  return tmp_c;
}

function chunk_restore_seen(tmp_c) {
  if (WORLD.all_seen) {
    tmp_c.seen = new Uint8Array(CS * CS).fill(1);
    tmp_c.seen_n = CS * CS;
    return;
  }
  if (typeof sec_cell_seen != "function") return;
  for (var ly = 0; ly < CS; ly++)
    for (var lx = 0; lx < CS; lx++) {
      var idx = ly * CS + lx;
      if (tmp_c.seen[idx]) continue;
      if (!sec_cell_seen(tmp_c.cx * CS + lx, tmp_c.cy * CS + ly)) continue;
      tmp_c.seen[idx] = 1;
      tmp_c.seen_n = (tmp_c.seen_n || 0) + 1;
    }
}

function chunk_of_x(val) {
  return Math.floor(val / CS);
}

function get_chunk(cx, cy) {
  var chunk = chunk_key(cx, cy);
  if (WORLD.chunks[chunk]) return WORLD.chunks[chunk];
  return gen_chunk(cx, cy);
}

function sec_dirty_mark(wx, wy) {
  if (typeof WORLD == "undefined" || !WORLD) return;
  WORLD.sec_dirty = WORLD.sec_dirty || {};
  WORLD.sec_dirty[zkey(sec_of(wx), sec_of(wy))] = 1;
}

function gen_chunk(cx, cy) {
  if (WORLD.z >= 1) return gen_uchunk(cx, cy);
  var chunk = chunk_key(cx, cy);
  var tmp_c = {
    cx: cx,
    cy: cy,
    t: "",
    seen: new Uint8Array(CS * CS),
    visited: 0,
    pop: 0,
    towns: [],
    mobs: [],
    npcs: [],
    ground: [],
  };
  var hit = CHUNK_CACHE.on && SET.world_cache ? CHUNK_CACHE.chunks[cache_key(cx, cy)] : null;
  if (hit && hit.t && hit.t.length == CS * CS) {
    tmp_c.t = hit.t;
    return chunk_restore(tmp_c, hit);
  }
  var m0 = WORLD.mobs.length,
    n0 = WORLD.npcs.length,
    g0 = WORLD.ground.length,
    t0 = WORLD.towns.length;
  with_rng(STATE.seed_text + "c" + cx + "_" + cy, function () {
    tmp_c.t = gen_tiles(cx, cy);
    WORLD.chunks[chunk] = tmp_c;
    chunk_towns(tmp_c);
    chunk_roads(tmp_c);
    chunk_pois(tmp_c);
    chunk_struct_stamp(tmp_c);
    chunk_pop(tmp_c);
  });
  if (typeof REN != "undefined" && REN.tiles_dirty) {
    REN.tiles_dirty(cx * CS - 1, cy * CS);
    REN.tiles_dirty(cx * CS + CS, cy * CS);
    REN.tiles_dirty(cx * CS, cy * CS - 1);
    REN.tiles_dirty(cx * CS, cy * CS + CS);
  }
  sec_dirty_mark(cx * CS, cy * CS);
  sec_dirty_mark(cx * CS + CS - 1, cy * CS + CS - 1);
  tmp_c.pop = 1;
  chunk_restore_seen(tmp_c);
  tmp_c.towns = WORLD.towns.slice(t0);
  tmp_c.mobs = WORLD.mobs.slice(m0);
  tmp_c.npcs = WORLD.npcs.slice(n0);
  tmp_c.ground = WORLD.ground.slice(g0);
  cache_chunk_store(tmp_c, cache_chunk_pack(tmp_c));
  return tmp_c;
}

function biome_table_at(wx, wy) {
  var reg = region_theme_at(wx, wy);
  var key = STATE.flavor_key + "|" + reg.id;
  var hit = BIOME_TABLE_CACHE[key];
  if (hit) return hit;
  var bi = POOLS.biomes[STATE.flavor_key] || POOLS.biomes.fan;
  (POOLS.custom_biomes[STATE.flavor_key] || []).forEach((tmp_b) => {
    if (tmp_b.tiles) bi = bi.concat(tmp_b.tiles);
  });
  var out = [];
  for (var idx = 0; idx < bi.length; idx++) {
    var tmp_w = bi[idx][1];
    var bmul = reg.bias[bi[idx][0]];
    if (bmul != null) tmp_w = tmp_w * bmul;
    out.push([bi[idx][0], tmp_w]);
  }
  if (Object.keys(BIOME_TABLE_CACHE).length > 3000) BIOME_TABLE_CACHE = {};
  BIOME_TABLE_CACHE[key] = out;
  return out;
}

function biome_temp_at(wx, wy) {
  var reg = region_theme_at(wx, wy);
  var tmp_t = temp_at(wx, wy);
  tmp_t = 0.5 + (tmp_t - 0.5) * 0.78;
  return tmp_t + reg.temp_off;
}

function bio_seed(gx, gy) {
  var key = gx + "," + gy;
  var hit = BIO_CELL_CACHE[key];
  if (hit) return hit;
  var sd_x = gx * BIO_CELL + Math.floor(cell_hash(gx, gy, 314) * BIO_CELL),
    sd_y = gy * BIO_CELL + Math.floor(cell_hash(gx, gy, 315) * BIO_CELL);
  var bio_r = cell_hash(gx, gy, 302) + gx * 0.618034 + gy * 0.7548777;
  bio_r = bio_r - Math.floor(bio_r);
  var wild = w_pick(biome_table_at(sd_x, sd_y), bio_r, biome_temp_at(sd_x, sd_y));
  var size_f = 0.84 + cell_hash(gx, gy, 316) * 0.32;
  hit = { x: sd_x, y: sd_y, ch: wild, sq: 1 / (size_f * size_f) };
  BIO_CELL_CACHE[key] = hit;
  BIO_CELL_N++;
  return hit;
}

function bio_warp(wx, wy) {
  BIO_WARP.x =
    wx + (v_noise(wx, wy, 96, 305) - 0.5) * 30 + (v_noise(wx, wy, 24, 307) - 0.5) * 10 +
    (v_noise(wx, wy, 11, 309) - 0.5) * 12;
  BIO_WARP.y =
    wy + (v_noise(wx, wy, 96, 306) - 0.5) * 30 + (v_noise(wx, wy, 24, 308) - 0.5) * 10 +
    (v_noise(wx, wy, 11, 310) - 0.5) * 12;
}

function bio_cell_at(wx, wy) {
  bio_warp(wx, wy);
  var tmp_t = biome_temp_at(wx, wy);
  var gx = Math.floor(BIO_WARP.x / BIO_CELL),
    gy = Math.floor(BIO_WARP.y / BIO_CELL);
  var best = null,
    best_d = 0,
    second = null,
    second_d = 0;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      var sd = bio_seed(gx + dx, gy + dy);
      var ddx = sd.x - BIO_WARP.x,
        ddy = sd.y - BIO_WARP.y;
      var fit = clamp(1.35 - 0.45 * temp_mul(sd.ch, tmp_t), 0.68, 1.7);
      var dval = (ddx * ddx + ddy * ddy) * sd.sq * fit * fit;
      if (best == null || dval < best_d) {
        second = best;
        second_d = best_d;
        best = sd;
        best_d = dval;
      } else if (second == null || dval < second_d) {
        second = sd;
        second_d = dval;
      }
    }
  if (second && second.ch != best.ch) {
    var span = best_d + second_d;
    if (span > 0) {
      var edge_t = (second_d - best_d) / span / BIO_EDGE;
      if (edge_t < 1) {
        var dith = v_noise(wx, wy, 9, 319) * 0.55 + cell_hash(wx, wy, 320) * 0.45;
        var p2 = 0.5 * (1 - clamp(edge_t, 0, 1));
        if (dith < p2) return second.ch;
      }
    }
  }
  return best.ch;
}

function terrain_char_at(wx, wy, bi) {
  var tmp_e = elev(wx, wy);
  if (tmp_e < 0.3) return "o";
  if (tmp_e < 0.36) return "w";
  if (tmp_e > 0.8) {
    if (v_noise(wx, wy, 9, 17) < 0.42) return "k";
    return "M";
  }
  if (tmp_e > 0.74) return "h";
  var wild = bio_cell_at(wx, wy);
  if (wild == "f" && cell_hash(wx, wy, 207) < 0.14) return "g";
  return wild;
}

function river_char(wx, wy, ch) {
  if ("ofwMk".indexOf(ch) >= 0) return null;
  if (town_dist(wx, wy) < TOWN_R + 3) return null;
  var rv = v_noise(wx, wy, 38, 60) - 0.5;
  if (Math.abs(rv) < 0.011) return "v";
  var rv2 = v_noise(wx, wy, 23, 61) - 0.5;
  if (Math.abs(rv2) < 0.007) return "v";
  return null;
}

function gen_tiles(cx, cy) {
  var out = "";
  for (var ly = 0; ly < CS; ly++)
    for (var lx = 0; lx < CS; lx++) {
      var wx = cx * CS + lx,
        wy = cy * CS + ly;
      var ch = terrain_char_at(wx, wy, biome_table_at(wx, wy));
      var rv = river_char(wx, wy, ch);
      if (rv) ch = rv;
      var dg = dungeon_poi_near(wx, wy);
      if (dg) {
        ch = wx == dg.x && wy == dg.y ? "A" : "k";
      } else if ((ch == "h" || ch == "k") && cave_mouth_at(wx, wy)) ch = "A";
      out += ch;
    }
  return out;
}

function surface_open_rock(wx, wy) {
  var tmp_e = elev(wx, wy);
  if (tmp_e > 0.74 && tmp_e < 0.8) return true;
  if (tmp_e > 0.8) return v_noise(wx, wy, 9, 17) < 0.42;
  return false;
}

function dungeon_poi_near(wx, wy) {
  for (var idx = 0; idx < WORLD.pois.length; idx++) {
    var tmp_p = WORLD.pois[idx];
    if (tmp_p.k != "dungeon") continue;
    if (dist(tmp_p.x, tmp_p.y, wx, wy) <= 1) return tmp_p;
  }
  return null;
}

function cave_mouth_at(wx, wy) {
  var dpoi = dungeon_poi_near(wx, wy);
  if (dpoi) return wx == dpoi.x && wy == dpoi.y;
  if (town_dist(wx, wy) < TOWN_R + 2) return false;
  if (!surface_open_rock(wx, wy)) return false;
  return cell_hash(wx, wy, 201) < 0.004;
}

function cave_mouth_base_col(wx, wy) {
  var base_ch = terrain_char_at(wx, wy, biome_table_at(wx, wy));
  var rv = river_char(wx, wy, base_ch);
  if (rv) base_ch = rv;
  var bt = DATA.tile_idx[base_ch];
  if (bt && bt.col) return bt.col;
  return "#333";
}

function cave_band(depth) {
  var band = (Math.max(1, depth) - 1) % 3;
  if (band == 0) return { floor: "C", wall: "K" };
  if (band == 1) return { floor: "J", wall: "Q" };
  return { floor: "j", wall: "q" };
}

function ucave_char_at(wx, wy, depth) {
  var dep = depth;
  if (dep == null) dep = Math.max(1, WORLD ? WORLD.z || 1 : 1);
  var band = cave_band(dep);
  var n1 = v_noise(wx, wy, 11 + (dep % 4) * 3, 310 + dep * 17);
  var n2 = v_noise(wx, wy, 6 + (dep % 3), 311 + dep * 23);
  var cv = n1 * 0.62 + n2 * 0.38;
  var th = 0.545 - 0.012 * (dep % 5);
  if (dep % 4 == 3) th += 0.06;
  if (cv > th) return band.floor;
  var per = 12 + ((dep * 5) % 9);
  var tx = ((wx % per) + per) % per;
  var ty = ((wy % per) + per) % per;
  if (ty < 2 || tx < 2) return band.floor;
  return band.wall;
}

function pass_up_pred(wx, wy, depth) {
  if (depth <= 1) return cave_mouth_at(wx, wy);
  return pass_down_pred(wx, wy, depth - 1);
}

function pass_down_pred(wx, wy, depth) {
  if (depth < 1) return false;
  if (ucave_char_at(wx, wy, depth) != cave_band(depth).floor) return false;
  if (pass_up_pred(wx, wy, depth)) return false;
  return cell_hash(wx, wy, 250 + ((depth % 23) * 13)) < 0.0012;
}

function pass_clear_near(wx, wy, depth) {
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (pass_up_pred(wx + dx, wy + dy, depth)) return true;
      if (pass_down_pred(wx + dx, wy + dy, depth)) return true;
    }
  return false;
}

function gen_utiles(cx, cy) {
  var depth = Math.max(1, WORLD.z || 1);
  var band = cave_band(depth);
  var out = "";
  for (var ly = 0; ly < CS; ly++)
    for (var lx = 0; lx < CS; lx++) {
      var wx = cx * CS + lx,
        wy = cy * CS + ly;
      var ch = ucave_char_at(wx, wy, depth);
      if (pass_up_pred(wx, wy, depth)) {
        ch = "Y";
      } else if (pass_down_pred(wx, wy, depth)) {
        ch = "Z";
      } else if (pass_clear_near(wx, wy, depth)) {
        ch = band.floor;
      } else if (ch == band.floor && depth % 3 == 2) {
        var wv = v_noise(wx, wy, 5, 402 + depth * 31);
        if (wv > 0.74) ch = "v";
      }
      out += ch;
    }
  return out;
}

function cave_mouth_near(wx, wy) {
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      if (cave_mouth_at(wx + dx, wy + dy)) return true;
    }
  return false;
}

function gen_uchunk(cx, cy) {
  var chunk = chunk_key(cx, cy);
  var tmp_c = {
    cx: cx,
    cy: cy,
    t: "",
    seen: new Uint8Array(CS * CS),
    visited: 0,
    pop: 0,
    towns: [],
    mobs: [],
    npcs: [],
    ground: [],
  };
  var hit = CHUNK_CACHE.on && SET.world_cache ? CHUNK_CACHE.chunks[cache_key(cx, cy)] : null;
  if (hit && hit.t && hit.t.length == CS * CS) {
    tmp_c.t = hit.t;
    return chunk_restore(tmp_c, hit);
  }
  var m0 = WORLD.mobs.length,
    g0 = WORLD.ground.length;
  with_rng(STATE.seed_text + "uc" + cx + "_" + cy, function () {
    tmp_c.t = gen_utiles(cx, cy);
    WORLD.chunks[chunk] = tmp_c;
    uchunk_pois(tmp_c);
    uchunk_passages(tmp_c, cx, cy);
    uchunk_pop(tmp_c);
  });
  if (typeof REN != "undefined" && REN.tiles_dirty) {
    REN.tiles_dirty(cx * CS - 1, cy * CS);
    REN.tiles_dirty(cx * CS + CS, cy * CS);
    REN.tiles_dirty(cx * CS, cy * CS - 1);
    REN.tiles_dirty(cx * CS, cy * CS + CS);
  }
  sec_dirty_mark(cx * CS, cy * CS);
  sec_dirty_mark(cx * CS + CS - 1, cy * CS + CS - 1);
  tmp_c.pop = 1;
  chunk_restore_seen(tmp_c);
  tmp_c.mobs = WORLD.mobs.slice(m0);
  tmp_c.ground = WORLD.ground.slice(g0);
  cache_chunk_store(tmp_c, cache_chunk_pack(tmp_c));
  return tmp_c;
}

function uchunk_passages(tmp_c, cx, cy) {
  var depth = Math.max(1, WORLD.z || 1);
  for (var ly = 0; ly < CS; ly++)
    for (var lx = 0; lx < CS; lx++) {
      var wx = cx * CS + lx,
        wy = cy * CS + ly;
      var cur = tmp_c.t[ly * CS + lx];
      if (cur == "Y" || cur == "Z") continue;
      if (pass_up_pred(wx, wy, depth)) set_chunk_tile(tmp_c, wx, wy, "Y");
      else if (pass_down_pred(wx, wy, depth)) set_chunk_tile(tmp_c, wx, wy, "Z");
    }
}

function uchunk_pois(tmp_c) {
  WORLD.pois.forEach((tmp_p) => {
    if (tmp_p.k != "dungeon") return;
    if (chunk_of_x(tmp_p.x) != tmp_c.cx || chunk_of_x(tmp_p.y) != tmp_c.cy) return;
    carve_dungeon(tmp_c, tmp_p);
  });
}

function carve_dungeon(tmp_c, tmp_p) {
  with_rng(STATE.seed_text + "dg" + tmp_p.x + "_" + tmp_p.y, function () {
    var depth = Math.max(1, WORLD.z || 1);
    var rooms = 3 + roll(0, 2) + Math.min(5, depth - 1);
    var placed = [[tmp_p.x, tmp_p.y]];
    for (var idx = 0; idx < rooms * 8 && placed.length < rooms; idx++) {
      var ang = rnd() * Math.PI * 2;
      var rad = 5 + rnd() * 9;
      var rx = tmp_p.x + Math.round(Math.cos(ang) * rad);
      var ry = tmp_p.y + Math.round(Math.sin(ang) * rad);
      var dup = false;
      placed.forEach((tmp_q) => {
        if (dist(rx, ry, tmp_q[0], tmp_q[1]) < 6) dup = true;
      });
      if (dup) continue;
      placed.push([rx, ry]);
      carve_ucave_room(tmp_c, rx, ry, 1 + roll(0, 1));
      carve_ucorridor(tmp_c, tmp_p.x, tmp_p.y, rx, ry);
    }
    placed.forEach((tmp_q, qi) => {
      if (qi == 0) return;
      if (chunk_of_x(tmp_q[0]) != tmp_c.cx || chunk_of_x(tmp_q[1]) != tmp_c.cy) return;
      if (WORLD.ground.some((tmp_g) => tmp_g.x == tmp_q[0] && tmp_g.y == tmp_q[1])) return;
      if (cell_hash(tmp_q[0], tmp_q[1], 49) < 0.55) {
        WORLD.ground.push({
          kind: "chest",
          x: tmp_q[0],
          y: tmp_q[1],
          it: gen_item(clamp(Math.max(1, STATE.act) + Math.floor((depth - 1) / 2), 1, 8)),
        });
      }
    });
  });
}

function carve_ucave_room(tmp_c, cx0, cy0, rad) {
  var band = cave_band(Math.max(1, WORLD.z || 1));
  for (var dy = -rad; dy <= rad; dy++)
    for (var dx = -rad; dx <= rad; dx++) {
      if (dist(0, 0, dx, dy) > rad) continue;
      set_chunk_tile(tmp_c, cx0 + dx, cy0 + dy, band.floor);
    }
}

function carve_ucorridor(tmp_c, x1, y1, x2, y2) {
  var band = cave_band(Math.max(1, WORLD.z || 1));
  var wx = x1,
    wy = y1;
  var guard = 0;
  while ((wx != x2 || wy != y2) && guard < 80) {
    guard++;
    if (wx != x2 && (wy == y2 || cell_hash(wx, wy, 68) < 0.5)) wx += sgn(x2 - wx);
    else if (wy != y2) wy += sgn(y2 - wy);
    else wx += sgn(x2 - wx);
    set_chunk_tile(tmp_c, wx, wy, band.floor);
    if (cell_hash(wx, wy, 69) < 0.5) set_chunk_tile(tmp_c, wx + 1, wy, band.floor);
  }
}

function uchunk_pop(tmp_c) {
  var depth = Math.max(1, WORLD.z || 1);
  var band = cave_band(depth);
  var danger = clamp(danger_level(tmp_c.cx * CS + 12, tmp_c.cy * CS + 12, depth), 1, 19);
  var cap = 1 + roll(0, 2) + Math.min(3, depth - 1);
  for (var attempt = 0; attempt < 10 && cap > 0; attempt++) {
    var lx = roll(0, CS - 1),
      ly = roll(0, CS - 1);
    var wx = tmp_c.cx * CS + lx,
      wy = tmp_c.cy * CS + ly;
    if (tile_at(wx, wy) != band.floor) continue;
    if (mob_at(wx, wy) || mob_near(wx, wy, 3)) continue;
    var gm = gen_mob(danger, false);
    gm.x = wx;
    gm.y = wy;
    add_mob(gm);
    cap--;
  }
}

function set_chunk_tile(tmp_c, wx, wy, ch) {
  var lx = wx - tmp_c.cx * CS,
    ly = wy - tmp_c.cy * CS;
  if (lx < 0 || ly < 0 || lx >= CS || ly >= CS) return;
  tmp_c.t = tmp_c.t.substring(0, ly * CS + lx) + ch + tmp_c.t.substring(ly * CS + lx + 1);
}

function carve_patch(tmp_c, cx, cy, tmp_r, ch) {
  for (var wy = cy - tmp_r; wy <= cy + tmp_r; wy++)
    for (var wx = cx - tmp_r; wx <= cx + tmp_r; wx++) {
      if (dist(cx, cy, wx, wy) <= tmp_r) set_chunk_tile(tmp_c, wx, wy, ch);
    }
}

function danger_town_sec(wx, wy) {
  var sx = Math.round((wx - 48) / TSEC),
    sy = Math.round((wy - 48) / TSEC);
  var key = sx + "," + sy;
  var hit = DL_CACHE[key];
  if (hit != null) return hit;
  var best = DL_TOWN_CAP;
  for (var ring = 0; ring <= DL_TOWN_CAP && best == DL_TOWN_CAP; ring++) {
    for (var dy = -ring; dy <= ring && best == DL_TOWN_CAP; dy++) {
      for (var dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != ring) continue;
        if (!has_town(sx + dx, sy + dy)) continue;
        best = ring;
        break;
      }
    }
  }
  if (Object.keys(DL_CACHE).length > 4096) DL_CACHE = {};
  DL_CACHE[key] = best;
  return best;
}

function danger_level(wx, wy, wz) {
  var depth = wz == null ? (WORLD ? WORLD.z || 0 : 0) : Math.max(0, wz || 0);
  var base = 2 + Math.floor(danger_town_sec(wx, wy) / DL_TOWN_STEP);
  var dl = base;
  if (depth <= 0) {
    var bmod = DL_BIOME[sector_terrain(sec_of(wx), sec_of(wy)).ch];
    if (bmod != null) dl += bmod;
  }
  var rgx = Math.floor(wx / REGION_GRID),
    rgy = Math.floor(wy / REGION_GRID);
  dl += Math.round((cell_hash(rgx, rgy, 178) - 0.5) * 4);
  dl += depth * 2;
  var act_v = STATE ? STATE.act || 1 : 1;
  var dial_v = STATE && STATE.dials ? STATE.dials.danger || 0 : 0;
  dl += (act_v - 1) * 0.5 + dial_v;
  if (depth <= 0) dl *= region_theme_at(wx, wy).danger_mul;
  return clamp(Math.round(dl), 1, 19);
}
