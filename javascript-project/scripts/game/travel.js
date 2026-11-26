var TRV = null;
var TRV_HALTED = null;
var CHUNK_TERRAIN_CACHE = {};
var SECTOR_DIRS = [
  [1, 0],
  [0, 1],
  [0, -1],
  [-1, 0],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function trv_el(id) {
  if (typeof document == "undefined") return null;
  return document.getElementById(id);
}

function chunk_town_near(cx, cy) {
  var s0 = Math.floor((cx * CS) / TSEC) - 1,
    s1 = Math.floor((cx * CS + CS - 1) / TSEC) + 1;
  var t0 = Math.floor((cy * CS) / TSEC) - 1,
    t1 = Math.floor((cy * CS + CS - 1) / TSEC) + 1;
  for (var sy = t0; sy <= t1; sy++)
    for (var sx = s0; sx <= s1; sx++) {
      if (!has_town(sx, sy)) continue;
      var tp = town_pos(sx, sy);
      var sh = town_shape(sx, sy);
      var marg = Math.ceil(sh.r_max) + 4;
      if (
        tp.x + marg < cx * CS ||
        tp.x - marg >= cx * CS + CS ||
        tp.y + marg < cy * CS ||
        tp.y - marg >= cy * CS + CS
      )
        continue;
      return true;
    }
  return false;
}

function chunk_probe(cx, cy) {
  var key = (WORLD && WORLD.z ? WORLD.z : 0) + "|" + STATE.flavor_key + "|" + cx + "," + cy;
  var hit = CHUNK_TERRAIN_CACHE[key];
  if (hit) return hit;
  if (Object.keys(CHUNK_TERRAIN_CACHE).length > 4000) CHUNK_TERRAIN_CACHE = {};
  var tally = {},
    water = 0,
    blocked = 0,
    natural = 0;
  for (var idx = 0; idx < 25; idx++) {
    var wx = cx * CS + Math.floor(((idx % 5) * CS) / 5 + CS / 10),
      wy = cy * CS + Math.floor((Math.floor(idx / 5) * CS) / 5 + CS / 10);
    var ch = chunk_ready(wx, wy) ? tile_at(wx, wy) : terrain_char_at(wx, wy, biome_table_at(wx, wy));
    tally[ch] = (tally[ch] || 0) + 1;
    if (ch == "o" || ch == "w" || ch == "v") water++;
    if ("tRbHUDFuLVEOWcdpP".indexOf(ch) >= 0) continue;
    natural++;
    if (!travel_char_open(ch)) blocked++;
  }
  var best = "g",
    best_n = -1;
  for (var k2 in tally) {
    if (tally[k2] > best_n) {
      best_n = tally[k2];
      best = k2;
    }
  }
  var shut = 0;
  for (var side = 0; side < 4; side++) {
    var sealed = true;
    var side_natural = 0;
    for (var step = 0; step < 12; step++) {
      var lx = side < 2 ? step * 2 : side == 2 ? 0 : CS - 1;
      var ly = side < 2 ? (side == 0 ? 0 : CS - 1) : step * 2;
      var sx2 = cx * CS + lx,
        sy2 = cy * CS + ly;
      var ech = chunk_ready(sx2, sy2) ? tile_at(sx2, sy2) : terrain_char_at(sx2, sy2, biome_table_at(sx2, sy2));
      if (travel_char_open(ech)) sealed = false;
      if ("tRbHUDFuLVEOWcdpP".indexOf(ech) < 0) side_natural++;
    }
    if (sealed && side_natural >= 6) shut++;
  }
  var out = { ch: best, water: water, blocked: blocked, natural: natural, sides_closed: shut };
  if (chunk_ready(cx * CS + CS / 2, cy * CS + CS / 2)) CHUNK_TERRAIN_CACHE[key] = out;
  return out;
}

function chunk_danger(cx, cy) {
  return danger_at(cx * CS + CS / 2, cy * CS + CS / 2);
}

function chunk_impassable(cx, cy) {
  if (WORLD.z < 1 && chunk_town_near(cx, cy)) return false;
  var pr = chunk_probe(cx, cy);
  if (pr.water >= 16) return true;
  if (pr.blocked >= 14 && pr.blocked * 2 >= pr.natural) return true;
  if (pr.sides_closed >= 4) return true;
  return false;
}

function chunk_step_cost(cx, cy) {
  var pr = chunk_probe(cx, cy);
  var cost = 0.75;
  if (pr.ch == "M") cost = 1.05;
  else if (pr.ch == "h" || pr.ch == "m") cost = 0.9;
  if (pr.water >= 10) cost = 1.35;
  else if (pr.ch == "w") cost = 1.25;
  cost += chunk_danger(cx, cy) * 0.03;
  return cost;
}

function chunk_route(cx0, cy0, cx1, cy1) {
  var open = [{ x: cx0, y: cy0, g: 0, f: dist(cx0, cy0, cx1, cy1), e: 0 }];
  var came = {};
  var best_g = {};
  best_g[cx0 + "," + cy0] = 0;
  var guard = 0;
  while (open.length && guard < 6000) {
    guard++;
    var best_i = 0;
    for (var idx = 1; idx < open.length; idx++) {
      if (open[idx].f < open[best_i].f) best_i = idx;
      else if (open[idx].f == open[best_i].f && open[idx].e < open[best_i].e) best_i = idx;
    }
    var cur = open.splice(best_i, 1)[0];
    var cur_k = cur.x + "," + cur.y;
    if (cur.g > best_g[cur_k]) continue;
    if (cur.x == cx1 && cur.y == cy1) {
      var out = [];
      var walk_k = cur_k;
      while (walk_k) {
        var parts = walk_k.split(",");
        out.unshift([+parts[0], +parts[1]]);
        walk_k = came[walk_k];
      }
      out.shift();
      return out;
    }
    for (var didx = 0; didx < SECTOR_DIRS.length; didx++) {
      var nx = cur.x + SECTOR_DIRS[didx][0],
        ny = cur.y + SECTOR_DIRS[didx][1];
      var is_dst = nx == cx1 && ny == cy1;
      if (!is_dst && chunk_impassable(nx, ny)) continue;
      if (is_dst && chunk_impassable(nx, ny)) return null;
      var n_k = nx + "," + ny;
      var next_g = cur.g + chunk_step_cost(nx, ny);
      if (best_g[n_k] != null && best_g[n_k] <= next_g) continue;
      best_g[n_k] = next_g;
      came[n_k] = cur_k;
      var nh = dist(nx, ny, cx1, cy1);
      var ne = Math.sqrt((nx - cx1) * (nx - cx1) + (ny - cy1) * (ny - cy1));
      open.push({ x: nx, y: ny, g: next_g, f: next_g + nh, e: ne });
    }
  }
  return null;
}

function sector_turns(sx0, sy0, sx1, sy1) {
  var hero_ent = hero();
  var cx0 = chunk_of_x(sx0 * TSEC + TSEC / 2),
    cy0 = chunk_of_x(sy0 * TSEC + TSEC / 2);
  var cx1 = chunk_of_x(sx1 * TSEC + TSEC / 2),
    cy1 = chunk_of_x(sy1 * TSEC + TSEC / 2);
  var dx = Math.abs(cx1 - cx0),
    dy = Math.abs(cy1 - cy0);
  var mul = 1;
  var tt = sector_terrain(sx1, sy1);
  if (tt.ch == "M") mul = 1.35;
  else if (tt.water >= 13) mul = 1.6;
  else if (tt.ch == "h" || tt.ch == "m") mul = 1.15;
  return Math.max(6, Math.round(Math.sqrt(dx * dx + dy * dy) * CS * 0.75 * mul));
}

function travel_eta_text(turns) {
  turns = Math.max(0, Math.round(turns));
  var hh = Math.floor(turns / 60),
    mm = turns % 60;
  if (hh >= 24) return Math.floor(hh / 24) + "d " + (hh % 24) + "h";
  if (hh <= 0) return mm + "m";
  return hh + "h " + (mm < 10 ? "0" : "") + mm + "m";
}

function sector_tap_screen(px, py) {
  var wx = REN.cam.x + (px - REN.vw / 2) / REN.zoom,
    wy = REN.cam.y + (py - REN.vh / 2) / REN.zoom;
  sector_tap(sec_of(wx), sec_of(wy));
}

function sector_terrain_label(tt) {
  return DATA.tile_idx[tt.ch] ? DATA.tile_idx[tt.ch].name : tt.ch;
}

function sector_step_cost(sx, sy) {
  var tt = sector_terrain(sx, sy);
  var cost = 0.75;
  if (tt.ch == "M") cost = 1.05;
  else if (tt.ch == "h" || tt.ch == "m") cost = 0.9;
  if (tt.water >= 13) cost = 1.35;
  else if (tt.ch == "o") cost = 1.6;
  else if (tt.ch == "w") cost = 1.25;
  return cost;
}

function sector_route_cost(sx, sy) {
  return sector_step_cost(sx, sy) * 1.3334;
}

function sector_impassable(sx, sy) {
  var tt = sector_terrain(sx, sy);
  if (tt.ch == "o") return true;
  if (tt.water >= 13) return true;
  return false;
}

function travel_segs_build(from_x, from_y, route, tx, ty) {
  var pts = [[from_x, from_y]];
  route.forEach((wp, idx) => {
    if (idx == route.length - 1) pts.push([tx, ty]);
    else pts.push([wp[0] * CS + CS / 2, wp[1] * CS + CS / 2]);
  });
  var out = [];
  for (var idx = 1; idx < pts.length; idx++) {
    var ax = pts[idx - 1][0],
      ay = pts[idx - 1][1];
    var bx = pts[idx][0],
      by = pts[idx][1];
    var mul = chunk_step_cost(chunk_of_x(bx), chunk_of_x(by));
    var seg_turns = Math.max(2, Math.round(dist(ax, ay, bx, by) * mul));
    out.push({ x0: ax, y0: ay, x1: bx, y1: by, turns: seg_turns });
  }
  return out;
}

function travel_turns_of(segs) {
  var total = 0;
  segs.forEach((seg) => {
    total += seg.turns;
  });
  return Math.max(4, total);
}

function travel_char_open(ch) {
  var tile_ent = DATA.tile_idx[ch];
  if (!tile_ent) return false;
  return tile_ent.pass == 1 || tile_ent.swim == 1;
}

function travel_probe_open(tx, ty) {
  for (var ring = 0; ring <= 3; ring++)
    for (var dy = -ring; dy <= ring; dy++)
      for (var dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != ring) continue;
        var wx = tx + dx,
          wy = ty + dy;
        if (travel_char_open(terrain_char_at(wx, wy, biome_table_at(wx, wy)))) return true;
      }
  return false;
}

function sector_tap(sx, sy) {
  if (WORLD.z >= 1) {
    notify("No roads down here — climb out first.");
    return;
  }
  var hero_ent = hero();
  var csx = sec_of(hero_ent.pos.x),
    csy = sec_of(hero_ent.pos.y);
  if (sx == csx && sy == csy) {
    notify("You are here — the " + region_at(hero_ent.pos.x, hero_ent.pos.y).name + " region " + coords_text(hero_ent.pos.x, hero_ent.pos.y));
    return;
  }
  if (sector_impassable(sx, sy)) {
    var tt0 = sector_terrain(sx, sy);
    notify("No road crosses that " + sector_terrain_label(tt0) + " — travel hugs the land. Pick a landing on solid ground.");
    return;
  }
  var probe_x = sx * TSEC + TSEC / 2,
    probe_y = sy * TSEC + TSEC / 2;
  if (!travel_probe_open(probe_x, probe_y)) {
    log("Cannot travel there — no walkable ground near that landing.", "warn");
    notify("Cannot travel there.");
    return;
  }
  var dst_cx = chunk_of_x(probe_x),
    dst_cy = chunk_of_x(probe_y);
  var cur_cx = chunk_of_x(hero_ent.pos.x),
    cur_cy = chunk_of_x(hero_ent.pos.y);
  var route = chunk_route(cur_cx, cur_cy, dst_cx, dst_cy);
  var segs = null;
  var turns = 0;
  if (route) {
    segs = travel_segs_build(hero_ent.pos.x, hero_ent.pos.y, route, sx * TSEC + TSEC / 2, sy * TSEC + TSEC / 2);
    turns = travel_turns_of(segs);
  } else turns = sector_turns(csx, csy, sx, sy);
  var tt = sector_terrain(sx, sy);
  var body = elv("div");
  var cx = sx * TSEC + TSEC / 2,
    cy = sy * TSEC + TSEC / 2;
  var elm = elv("div", null);
  bb_fill(elm, "Set out toward " + regx(region_at(cx, cy).name) + " — sector " + sx + ", " + sy + " at " + coords_text(cx, cy) + "?");
  body.appendChild(elm);
  var pr = chunk_probe(dst_cx, dst_cy);
  var seal_note = pr.sides_closed >= 4 ? " The chunk ahead reads as sealed off on all four sides." : "";
  body.appendChild(
    elv(
      "div",
      "mini",
      "Road time about " +
        travel_eta_text(turns) +
        " (" +
        turns +
        " turns), routed chunk by chunk. Terrain reads as " +
        sector_terrain_label(tt) +
        ", danger level " +
        chunk_danger(dst_cx, dst_cy) +
        "." +
        seal_note +
        " Hunger and thirst keep ticking, and wild land can ambush you on the way.",
    ),
  );
  modal("Sector travel", body, [
    {
      t: "Travel",
      pri: 1,
      fn: () => {
        start_travel(sx * TSEC + TSEC / 2, sy * TSEC + TSEC / 2, turns, segs);
      },
    },
    { t: "Not now" },
  ]);
}

function sector_inspect_screen(px, py) {
  var wx = REN.cam.x + (px - REN.vw / 2) / REN.zoom,
    wy = REN.cam.y + (py - REN.vh / 2) / REN.zoom;
  var sx = sec_of(wx),
    sy = sec_of(wy);
  if (WORLD.z >= 1) {
    var band = cave_band(WORLD.z);
    var cave_tile = DATA.tile_idx[band.floor];
    modal(
      "Sector " + sx + ", " + sy + " — underground, depth " + WORLD.z,
      [
        "Stretch of " + (cave_tile ? cave_tile.name : "cave") + " beneath the " + region_at(sx * TSEC + TSEC / 2, sy * TSEC + TSEC / 2).name + " (4 x 4 chunks, 96 x 96 tiles). Center at " + coords_text(sx * TSEC + TSEC / 2, sy * TSEC + TSEC / 2) + ".",
        "No roads run this deep. Sector travel and surface surveys wait until you climb out.",
      ],
      [{ t: "Close" }],
    );
    return;
  }
  var tt = sector_terrain(sx, sy);
  var hero_ent = hero();
  var turns = sector_turns(sec_of(hero_ent.pos.x), sec_of(hero_ent.pos.y), sx, sy);
  modal(
    "Sector " + sx + ", " + sy + " — " + region_at(sx * TSEC + TSEC / 2, sy * TSEC + TSEC / 2).name,
    [
      "Stretch of the " + sector_terrain_label(tt) + " lands (4 x 4 chunks, 96 x 96 tiles). Center at " + coords_text(sx * TSEC + TSEC / 2, sy * TSEC + TSEC / 2) + ".",
      (sector_seen(sx, sy) ? "Surveyed." : "Unseen — you have no survey of it yet.") +
        " About " +
        travel_eta_text(turns) +
        " away by road.",
    ],
    [{ t: "Close" }],
  );
}

function travel_chip_show(nm) {
  if (typeof document == "undefined") return;
  travel_chip_hide();
  var bar = elv("div", "tgtchip");
  bar.id = "trvchip";
  var sp = elv("span");
  bar.appendChild(sp);
  var cx = elv("button", "pbtn", "Cancel");
  cx.onclick = () => {
    travel_cancel("Travel cancelled.");
  };
  bar.appendChild(cx);
  bar._span = sp;
  var tmp_g = trv_el("game");
  if (tmp_g) tmp_g.appendChild(bar);
}

function travel_chip_hide() {
  var tmp_b = trv_el("trvchip");
  if (tmp_b) tmp_b.remove();
}

function travel_chip_update() {
  var tmp_b = trv_el("trvchip");
  if (!tmp_b || !TRV || !tmp_b._span) return;
  var txt =
    "Traveling toward " +
    regx(region_at(TRV.tx, TRV.ty).name) +
    " — " +
    travel_eta_text(TRV.turns - TRV.done) +
    " left";
  tmp_b._span.innerHTML = "";
  bb_fill(tmp_b._span, txt);
}

function start_travel(tx, ty, turns, segs) {
  stop_walk();
  if (typeof carry_locked == "function" && carry_locked()) {
    log("You are too weighed down to set out — drop something first.", "warn");
    refresh();
    return;
  }
  if (typeof build_cancel == "function") build_cancel("Build cancelled.");
  TRV_HALTED = null;
  var hero_ent = hero();
  TRV = {
    tx: tx,
    ty: ty,
    x0: hero_ent.pos.x,
    y0: hero_ent.pos.y,
    turns: Math.max(4, turns || 6),
    done: 0,
    hp0: hero_ent.hp,
    sec: sec_of(hero_ent.pos.x) + "," + sec_of(hero_ent.pos.y),
    raf: null,
    segs: segs || null,
    seg_i: 0,
    seg_t: 0,
    ignore: 0,
  };
  travel_chip_show(region_at(tx, ty).name);
  travel_chip_update();
  log(
    "Player sets out toward " +
      regx(region_at(tx, ty).name) +
      " — " +
      place_where(tx, ty) +
      ", about " +
      travel_eta_text(TRV.turns) +
      " on the road.",
    "sys",
  );
  travel_schedule();
  refresh();
}

function travel_schedule() {
  if (!TRV || TRV.raf) return;
  if (typeof requestAnimationFrame != "function") return;
  TRV.raf = requestAnimationFrame(() => {
    if (TRV) TRV.raf = null;
    travel_step();
  });
}

function travel_step() {
  if (!TRV) return;
  var hero_ent = hero();
  var budget_ms = 5;
  if (SET.travel_budget != null) budget_ms = SET.travel_budget;
  var t0 = performance.now();
  var batch = clamp(Math.ceil(TRV.turns / 60), 1, 24);
  if (TRV.segs && TRV.segs.length) {
    var ahead = TRV.segs[TRV.seg_i];
    if (ahead) ensure_line(hero_ent.pos.x, hero_ent.pos.y, ahead.x1, ahead.y1);
  }
  for (var idx = 0; idx < batch || idx < 1; idx++) {
    if (idx > 0 && budget_ms >= 0 && performance.now() - t0 > budget_ms) break;
    if (!TRV) return;
    TRV.done++;
    if (TRV.segs && TRV.segs.length) travel_advance(hero_ent);
    else {
      var tmp_p = TRV.done / TRV.turns;
      hero_ent.pos.x = Math.round(TRV.x0 + (TRV.tx - TRV.x0) * tmp_p);
      hero_ent.pos.y = Math.round(TRV.y0 + (TRV.ty - TRV.y0) * tmp_p);
    }
    ensure_chunks();
    fov();
    end_turn();
    var sec_now = sec_of(hero_ent.pos.x) + "," + sec_of(hero_ent.pos.y);
    if (sec_now != TRV.sec) {
      TRV.sec = sec_now;
      log(
        "You cross into " +
          regx(region_at(hero_ent.pos.x, hero_ent.pos.y).name) +
          " " +
          coords_text(hero_ent.pos.x, hero_ent.pos.y) +
          ".",
        "sys",
      );
    }
    if (typeof event_travel_roll == "function" && event_travel_roll(danger_now())) {
      travel_halt();
      return;
    }
    if (hero_ent.hp < TRV.hp0) {
      if (TRV.ignore) {
        log("You ignore the wounds and keep moving.", "warn");
        TRV.hp0 = hero_ent.hp;
      } else {
        travel_halt();
        return;
      }
    }
    if (STATE.phase != "play") {
      TRV = null;
      travel_chip_hide();
      return;
    }
    TRV.hp0 = Math.min(TRV.hp0, hero_ent.hp);
  }
  if (!TRV) return;
  if (TRV.done >= TRV.turns) {
    travel_finish();
    return;
  }
  travel_chip_update();
  if (typeof REN != "undefined" && REN.request) REN.request();
  travel_schedule();
}

function travel_advance(hero_ent) {
  var seg = TRV.segs[TRV.seg_i];
  if (!seg) return;
  var tmp_p = seg.turns ? TRV.seg_t / seg.turns : 1;
  hero_ent.pos.x = Math.round(seg.x0 + (seg.x1 - seg.x0) * tmp_p);
  hero_ent.pos.y = Math.round(seg.y0 + (seg.y1 - seg.y0) * tmp_p);
  TRV.seg_t++;
  if (TRV.seg_t > seg.turns) {
    TRV.seg_i++;
    TRV.seg_t = 0;
  }
}

function travel_segs_left() {
  var out = [];
  var hero_ent = hero();
  for (var idx = TRV.seg_i; idx < TRV.segs.length; idx++) {
    var seg = TRV.segs[idx];
    if (idx == TRV.seg_i)
      out.push({
        x0: hero_ent.pos.x,
        y0: hero_ent.pos.y,
        x1: seg.x1,
        y1: seg.y1,
        turns: Math.max(1, seg.turns - TRV.seg_t),
      });
    else out.push({ x0: seg.x0, y0: seg.y0, x1: seg.x1, y1: seg.y1, turns: seg.turns });
  }
  return out;
}

function travel_reland() {
  var hero_ent = hero();
  if (!hero_ent || passable(hero_ent.pos.x, hero_ent.pos.y)) return;
  var spot = travel_landing(hero_ent.pos.x, hero_ent.pos.y);
  hero_ent.pos.x = spot.x;
  hero_ent.pos.y = spot.y;
  ensure_chunks();
  fov();
}

function travel_halt() {
  var left_turns = Math.max(1, TRV.turns - TRV.done);
  var tx = TRV.tx,
    ty = TRV.ty;
  var left_segs = TRV.segs ? travel_segs_left() : null;
  TRV = null;
  travel_chip_hide();
  travel_reland();
  log("A fight on the road halts the column — travel stopped.", "warn");
  notify("Travel halted — double tap the focus button to zoom in.");
  TRV_HALTED = { tx: tx, ty: ty, turns: left_turns, segs: left_segs };
  travel_halted_chip();
}

function travel_halted_chip() {
  if (!TRV_HALTED || typeof document == "undefined") return;
  travel_chip_hide();
  var bar = elv("div", "tgtchip");
  bar.id = "trvchip";
  var sp = elv("span");
  bb_fill(sp, "Travel halted — " + travel_eta_text(TRV_HALTED.turns) + " to go");
  bar.appendChild(sp);
  var go = elv("button", "pbtn", "Continue");
  go.title = "Keep traveling and ignore attacks on the road";
  go.onclick = () => {
    var halted = TRV_HALTED;
    TRV_HALTED = null;
    start_travel(halted.tx, halted.ty, halted.turns, halted.segs);
    if (TRV) TRV.ignore = 1;
    log("You push on, ignoring attacks on the road.", "warn");
  };
  bar.appendChild(go);
  var cx = elv("button", "pbtn", "Dismiss");
  cx.onclick = () => {
    TRV_HALTED = null;
    travel_chip_hide();
  };
  bar.appendChild(cx);
  var tmp_g = trv_el("game");
  if (tmp_g) tmp_g.appendChild(bar);
}

function travel_landing(tx, ty) {
  ensure_area(tx, ty);
  for (var count = 0; count <= 20; count++)
    for (var dy = -count; dy <= count; dy++)
      for (var dx = -count; dx <= count; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != count) continue;
        var wx = tx + dx,
          wy = ty + dy;
        if (passable(wx, wy) && !mob_at(wx, wy) && !npc_at(wx, wy))
          return { x: wx, y: wy };
      }
  var alt = walkable_near(tx, ty, 6);
  if (alt) return { x: alt.x, y: alt.y };
  return { x: tx, y: ty };
}

function travel_finish() {
  var nm = region_at(TRV.tx, TRV.ty).name;
  var total = TRV.turns;
  var spot = travel_landing(TRV.tx, TRV.ty);
  if (!passable(spot.x, spot.y) || mob_at(spot.x, spot.y) || npc_at(spot.x, spot.y)) {
    var safer = walkable_near(spot.x, spot.y, 8);
    if (safer) spot = { x: safer.x, y: safer.y };
  }
  var hero_ent = hero();
  hero_ent.pos = { x: spot.x, y: spot.y, z: hero_ent.pos.z || 0 };
  TRV = null;
  travel_chip_hide();
  ensure_chunks(true);
  fov();
  if (typeof REN != "undefined") {
    REN.free = false;
    REN.follow();
  }
  log("You reach " + regx(nm) + " " + coords_text(hero_ent.pos.x, hero_ent.pos.y) + " after " + travel_eta_text(total) + " on the road.", "good");
  notify("Arrived: " + nm);
  refresh();
}

function travel_cancel(msg) {
  if (!TRV) return;
  TRV = null;
  travel_chip_hide();
  travel_reland();
  if (msg) {
    log(msg, "warn");
    notify(msg);
  }
  refresh();
}
