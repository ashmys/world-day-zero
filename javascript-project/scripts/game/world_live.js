function rough_rad_sec() {
  return clamp(Math.round(+SET.rough_sec_rad || 8), 1, 78);
}

function rough_rad_sync() {
  ROUGH_RAD_SEC = rough_rad_sec();
  if (typeof sec_comp_dirty == "function") sec_comp_dirty();
}

function thash(sx, sy, salt, idx) {
  return cell_hash(sx * 61 + idx * 7, sy * 83 + idx * 13, salt * 31 + idx);
}

function stamp_set(tmp_c, wx, wy, ch) {
  var lx = wx - tmp_c.cx * CS,
    ly = wy - tmp_c.cy * CS;
  if (lx < 0 || ly < 0 || lx >= CS || ly >= CS) return;
  tmp_c.t = tmp_c.t.substring(0, ly * CS + lx) + ch + tmp_c.t.substring(ly * CS + lx + 1);
}

function mob_near(wx, wy, tmp_r) {
  for (var idx = 0; idx < WORLD.mobs.length; idx++) {
    var mob_ent = WORLD.mobs[idx];
    if (mob_ent.hp <= 0) continue;
    if (dist(mob_ent.x, mob_ent.y, wx, wy) <= tmp_r) return true;
  }
  return false;
}

function chunk_mob_count(tmp_c) {
  var x0 = tmp_c.cx * CS,
    y0 = tmp_c.cy * CS;
  var count = 0;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && mob_ent.x >= x0 && mob_ent.x < x0 + CS && mob_ent.y >= y0 && mob_ent.y < y0 + CS)
      count++;
  });
  return count;
}

function chunk_pop(tmp_c) {
  var towns_l = local_towns(tmp_c);
  var mob_cnt = chunk_mob_count(tmp_c);
  for (var ly = 0; ly < CS; ly += 2)
    for (var lx = 0; lx < CS; lx += 2) {
      var jx = (cell_hash(tmp_c.cx * CS + lx, tmp_c.cy * CS + ly, 91) * 2) | 0;
      var jy = (cell_hash(tmp_c.cx * CS + lx, tmp_c.cy * CS + ly, 92) * 2) | 0;
      var wx = tmp_c.cx * CS + lx + jx,
        wy = tmp_c.cy * CS + ly + jy;
      var ch = tmp_c.t[(ly + jy) * CS + (lx + jx)];
      var td = DATA.tile_idx[ch];
      if (!td || !td.pass) continue;
      if ("tRbHUDFuLVEOW".indexOf(ch) >= 0) continue;
      if (towns_l.some((tmp_t) => dist(tmp_t.x, tmp_t.y, wx, wy) < (tmp_t.r || TOWN_R) + 3)) continue;
      if (safe_zone_at(wx, wy)) continue;
      if (mob_at(wx, wy) || npc_at(wx, wy)) continue;
      if (obj_blocks_at(wx, wy)) continue;
      var spawn_mul = region_at(wx, wy).spawn_mul;
      if (
        mob_cnt < 4 &&
        chance(0.024 * eff_mob() * spawn_mul) &&
        !mob_near(wx, wy, 3)
      ) {
        var mb = gen_mob(danger_at(wx, wy), false);
        mb.x = wx;
        mb.y = wy;
        add_mob(mb);
        mob_cnt++;
        continue;
      }
      if (npc_at(wx, wy) || mob_near(wx, wy, 2)) continue;
      if (chance(0.014)) {
        var wrole = pick(WANDER_ROLES);
        if (wrole == "raider" && safe_zone_at(wx, wy)) wrole = "traveler";
        var wn = gen_npc_wander(wrole, wx, wy);
        add_npc(wn);
        continue;
      }
      if ("gfm".indexOf(ch) >= 0) {
        var plant_p = 0.016;
        if (ch == "g") plant_p = 0.024;
        if (ch == "f") plant_p = 0.028;
        if (ch == "m") plant_p = 0.02;
        if (chance(plant_p))
          WORLD.ground.push({
            kind: "plant",
            x: wx,
            y: wy,
            it: gen_food_item(ch),
          });
      }
    }
  animal_pop(tmp_c.cx, tmp_c.cy, ["g", "f", "h", "n"]);
}

function prune_chunk_entities(tmp_c) {
  var x0 = tmp_c.cx * CS,
    y0 = tmp_c.cy * CS;
  WORLD.mobs = WORLD.mobs.filter((mob_ent) => {
    if (mob_ent.x < x0 || mob_ent.x >= x0 + CS || mob_ent.y < y0 || mob_ent.y >= y0 + CS) return true;
    return mob_ent.boss || mob_ent.rival_mob || mob_ent.goal;
  });
  WORLD.npcs = WORLD.npcs.filter((npc_ent) => {
    if (npc_ent.x < x0 || npc_ent.x >= x0 + CS || npc_ent.y < y0 || npc_ent.y >= y0 + CS) return true;
    return !npc_ent.wander || npc_ent.spec || npc_ent.anchor;
  });
  ix_dirty();
}

function chunk_gen_budget() {
  return clamp(SET.gen_budget || 2, 1, 8);
}

function chunk_soft_cap() {
  return clamp(SET.chunk_cap || 240, 120, 600);
}

function chunk_keep_seen() {
  return 400;
}

function cam_chunk() {
  if (typeof REN == "undefined" || !REN.cam || !REN.free) return null;
  if (!STATE || !STATE.hero) return null;
  var hero_ent = hero();
  if (dist(REN.cam.x, REN.cam.y, hero_ent.pos.x, hero_ent.pos.y) <= 40) return null;
  return [chunk_of_x(Math.floor(REN.cam.x)), chunk_of_x(Math.floor(REN.cam.y))];
}

function swap_world_layer(z) {
  if (!WORLD || WORLD.z == z) {
    if (typeof fog_touch == "function") fog_touch();
    if (typeof ren_reset_light == "function") ren_reset_light();
    if (typeof LIGHT_SOURCE_TURN != "undefined") LIGHT_SOURCE_TURN = -1;
    return;
  }
  var old_z = WORLD.z || 0;
  WORLD.layers = WORLD.layers || {};
  stash_layer(old_z);
  layer_stash_trim(z);
  var next = WORLD.layers[z];
  if (!next) next = { chunks: {}, mobs: [], npcs: [], ground: [] };
  WORLD.layers[z] = null;
  WORLD.chunks = next.chunks;
  WORLD.mobs = next.mobs;
  WORLD.npcs = next.npcs;
  WORLD.ground = next.ground;
  WORLD.z = z;
  var hero_ent = hero();
  if (hero_ent) hero_ent.pos.z = z;
  ix_dirty();
  if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
  if (typeof REN != "undefined" && REN.tiles_dirty) REN.tiles_dirty(null);
  if (typeof lod_reset == "function") lod_reset();
  if (typeof fog_touch == "function") fog_touch();
  if (typeof ren_reset_light == "function") ren_reset_light();
  if (typeof LIGHT_SOURCE_TURN != "undefined") LIGHT_SOURCE_TURN = -1;
  if (typeof build_cancel == "function") build_cancel();
  ensure_chunks(true);
  fov();
}

function layer_stash_trim(keep_a, keep_b) {
  var keys = Object.keys(WORLD.layers);
  if (keys.length <= 3) return;
  var save = {};
  if (keep_a != null) save[keep_a] = 1;
  if (keep_b != null) save[keep_b] = 1;
  save[0] = 1;
  var ordered = keys.sort(function (ka, kb) {
    return (+kb || 0) - (+ka || 0);
  });
  var kept_u = 0;
  ordered.forEach(function (k2) {
    if (save[k2]) return;
    if (k2 != "0" && kept_u < 2) {
      kept_u++;
      return;
    }
    if (k2 == "0") return;
    delete WORLD.layers[k2];
  });
}

function stash_layer(z) {
  if (!WORLD.layers) WORLD.layers = {};
  var hero_ent = hero();
  var cx = chunk_of_x(hero_ent.pos.x),
    cy = chunk_of_x(hero_ent.pos.y);
  var keys = Object.keys(WORLD.chunks);
  var keep = {};
  var kept = 0;
  keys.sort(function (ka, kb) {
    var sa = WORLD.chunks[ka].seen_n || 0;
    var sb = WORLD.chunks[kb].seen_n || 0;
    return sb - sa;
  });
  keys.forEach((key) => {
    var tmp_c = WORLD.chunks[key];
    if (kept >= 220 && !(tmp_c.seen_n > 0)) return;
    if (kept >= 260) return;
    keep[key] = tmp_c;
    kept++;
  });
  WORLD.layers[z] = {
    chunks: keep,
    mobs: WORLD.mobs,
    npcs: WORLD.npcs,
    ground: WORLD.ground,
  };
}

function ensure_chunks(force_all) {
  if (!STATE || !STATE.hero) return;
  var hero_ent = hero();
  var cx = chunk_of_x(hero_ent.pos.x),
    cy = chunk_of_x(hero_ent.pos.y);
  var cur = get_chunk(cx, cy);
  cur.visited = 1;
  var cam = cam_chunk();
  var pending = [];
  for (var dy = -2; dy <= 2; dy++)
    for (var dx = -2; dx <= 2; dx++) {
      var chunk = chunk_key(cx + dx, cy + dy);
      if (WORLD.chunks[chunk]) continue;
      if (force_all || Math.max(Math.abs(dx), Math.abs(dy)) <= 1) get_chunk(cx + dx, cy + dy);
      else pending.push([cx + dx, cy + dy]);
    }
  if (cam) {
    var got = WORLD.chunks[chunk_key(cam[0], cam[1])];
    if (!got) get_chunk(cam[0], cam[1]);
    for (var cdy = -1; cdy <= 1; cdy++)
      for (var cdx = -1; cdx <= 1; cdx++) {
        var ckey = chunk_key(cam[0] + cdx, cam[1] + cdy);
        if (WORLD.chunks[ckey]) continue;
        pending.push([cam[0] + cdx, cam[1] + cdy]);
      }
  }
  pending.sort((tmp_a, tmp_b) => gen_priority(tmp_a, cx, cy, cam) - gen_priority(tmp_b, cx, cy, cam));
  var budget = chunk_gen_budget();
  for (var count = 0; count < pending.length && count < budget; count++) get_chunk(pending[count][0], pending[count][1]);
  chunk_cull_radius(cx, cy, cam);
  var keys = Object.keys(WORLD.chunks);
  var soft = chunk_soft_cap();
  if (keys.length <= soft) return;
  var far = keys
    .map((key) => ({ k: key, c: WORLD.chunks[key] }))
    .filter((obj) => dist(obj.c.cx, obj.c.cy, cx, cy) > 5);
  far.sort((tmp_a, tmp_b) => {
    var sa = (tmp_a.c.seen_n || tmp_a.c.seen.some((val) => val)) ? 1 : 0;
    var sb = (tmp_b.c.seen_n || tmp_b.c.seen.some((val) => val)) ? 1 : 0;
    if (sa != sb) return sa - sb;
    return dist(tmp_b.c.cx, tmp_b.c.cy, cx, cy) - dist(tmp_a.c.cx, tmp_a.c.cy, cx, cy);
  });
  var seen_kept = 0;
  for (var idx = 0; idx < far.length; idx++) {
    if (Object.keys(WORLD.chunks).length <= soft) break;
    var tmp_o = far[idx];
    var is_seen = tmp_o.c.seen_n || tmp_o.c.seen.some((val) => val);
    if (is_seen) {
      seen_kept++;
      if (seen_kept <= chunk_keep_seen()) continue;
    }
    prune_chunk_entities(tmp_o.c);
    delete WORLD.chunks[tmp_o.k];
  }
}

function gen_priority(pt, cx, cy, cam) {
  var d0 = dist(pt[0], pt[1], cx, cy);
  if (!cam) return d0;
  var d1 = dist(pt[0], pt[1], cam[0], cam[1]);
  if (d1 < d0) return d1 - 0.5;
  return d0;
}

function chunk_cull_radius(cx, cy, cam) {
  var keep_r = chunk_keep_radius();
  var cam_r = cam ? 3 : -1;
  var dead = null;
  for (var key in WORLD.chunks) {
    var tmp_c = WORLD.chunks[key];
    var dc = Math.max(Math.abs(tmp_c.cx - cx), Math.abs(tmp_c.cy - cy));
    if (dc <= keep_r) continue;
    if (cam_r >= 0 && Math.max(Math.abs(tmp_c.cx - cam[0]), Math.abs(tmp_c.cy - cam[1])) <= cam_r) continue;
    if (!dead) dead = [];
    dead.push(key);
  }
  if (!dead) return;
  for (var idx = 0; idx < dead.length; idx++) {
    var tmp_k = dead[idx];
    var tmp_c2 = WORLD.chunks[tmp_k];
    cache_chunk_store(tmp_c2, cache_chunk_pack(tmp_c2));
    prune_chunk_entities(tmp_c2);
    delete WORLD.chunks[tmp_k];
    if (typeof REN != "undefined" && REN.tile_cv && REN.tile_cv[tmp_k]) {
      ren_recycle_canvas(REN.tile_cv[tmp_k].cv);
      if (REN.tile_cv[tmp_k].deco) ren_recycle_canvas(REN.tile_cv[tmp_k].deco);
      delete REN.tile_cv[tmp_k];
      REN.tile_order = REN.tile_order.filter((wk) => wk != tmp_k);
    }
  }
}

rough_rad_sync();
