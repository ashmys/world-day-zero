var TOWN_TIERS = [
  { key: "village", label: "Village", mul: 0.72, gate: 1, guards: 5, folks: 4, jitter: 18 },
  { key: "town", label: "Town", mul: 1.08, gate: 2, guards: 9, folks: 7, jitter: 14 },
  { key: "city", label: "City", mul: 1.46, gate: 3, guards: 14, folks: 11, jitter: 8 },
  { key: "grand", label: "Grand City", mul: 2.05, gate: 3, guards: 22, folks: 16, jitter: 6 },
];
var TOWN_SPEC_ROLES = [
  ["elder", "merch", "grocer", "heal", "smith"],
  ["elder", "merch", "grocer", "heal", "priest", "smith", "librarian"],
  ["merch", "grocer", "heal", "priest", "smith", "librarian", "teacher", "king", "queen", "maid"],
  ["merch", "grocer", "heal", "priest", "smith", "librarian", "teacher", "captain", "king", "queen", "maid"],
];
var TOWN_DIST_GROUND = ["F", "R", "t", "t"];
var TOWN_DIST_WIN = [0.5, 0.4, 0.22, 0.08];
var TOWN_SHAPE_CACHE = {};
var TOWN_SPOTS_CACHE = {};
var TOWN_BUILD_CACHE = {};

function town_tier(sx, sy) {
  if (sx == 0 && sy == 0) return 1 + Math.floor(thash(sx, sy, 95, 9) * 2.4);
  var tmp_r = thash(sx, sy, 95, 0);
  if (tmp_r < 0.52) return 0;
  if (tmp_r < 0.79) return 1;
  if (tmp_r < 0.94) return 2;
  return 3;
}

function town_tier_info(sx, sy) {
  return TOWN_TIERS[town_tier(sx, sy)];
}

function town_cache_trim() {
  var sk = Object.keys(TOWN_SHAPE_CACHE);
  while (sk.length > 96) delete TOWN_SHAPE_CACHE[sk.shift()];
  var pk = Object.keys(TOWN_SPOTS_CACHE);
  while (pk.length > 96) delete TOWN_SPOTS_CACHE[pk.shift()];
}

function town_caches_reset() {
  TOWN_SHAPE_CACHE = {};
  TOWN_SPOTS_CACHE = {};
  TOWN_BUILD_CACHE = {};
}

function town_size_mul(sx, sy) {
  var nv = v_noise(sx * TSEC + 64, sy * TSEC + 64, 96, 191);
  return 0.82 + 0.5 * nv;
}

function town_radii(sx, sy) {
  var base = town_tier_info(sx, sy).mul * town_size_mul(sx, sy);
  if (base < 0.6) base = 0.6;
  var out = [];
  for (var idx = 0; idx < 8; idx++) {
    var ang = (idx * Math.PI) / 4;
    var probe = 44;
    var px = sx * TSEC + 64 + Math.round(Math.cos(ang) * probe),
      py = sy * TSEC + 64 + Math.round(Math.sin(ang) * probe);
    var nv = v_noise(px, py, 22, 193) * 0.62 + v_noise(px, py, 9, 197) * 0.38;
    out.push(base * (0.78 + 0.44 * nv));
  }
  return out;
}

function town_radius_at(rads, dx, dy) {
  if (dx == 0 && dy == 0) return TOWN_R * rads[0];
  var ang = Math.atan2(dy, dx);
  var tmp_t = (ang / (Math.PI / 4) + 8) % 8;
  var i0 = Math.floor(tmp_t) % 8,
    i1 = (i0 + 1) % 8,
    ft = tmp_t - Math.floor(tmp_t);
  var tmp_s = 0.5 - 0.5 * Math.cos(Math.PI * ft);
  return TOWN_R * (rads[i0] + (rads[i1] - rads[i0]) * tmp_s);
}

function town_exits(sx, sy) {
  var order = [0, 1, 2, 3, 4, 5, 6, 7];
  for (var tmp_s = 7; tmp_s > 0; tmp_s--) {
    var roll_val = Math.floor(thash(sx, sy, 91, tmp_s) * (tmp_s + 1));
    var tmp = order[tmp_s];
    order[tmp_s] = order[roll_val];
    order[roll_val] = tmp;
  }
  var card_n = 0;
  for (var ci = 0; ci < 4; ci++) if (order[ci] % 2 == 0) card_n++;
  if (card_n < 2) {
    for (var ci2 = 4; ci2 < 8 && card_n < 2; ci2++) {
      if (order[ci2] % 2 != 0) continue;
      var swap_v = order[4];
      order[4] = order[ci2];
      order[ci2] = swap_v;
      card_n++;
    }
  }
  var want = 4 + Math.floor(thash(sx, sy, 93, 1) * 2.4);
  return order.slice(0, want).map((i2) => {
    var ang = (i2 * Math.PI) / 4;
    return [Math.round(Math.cos(ang)), Math.round(Math.sin(ang))];
  });
}

function town_district_rings(tier) {
  if (tier == 0) return [1.01];
  if (tier == 1) return [0.62, 1.01];
  return [0.3, 0.56, 0.78, 1.01];
}

function town_build_cached(sx, sy, scale, margin) {
  var bkey = (STATE ? STATE.seed_text + "|" : "") + sx + "," + sy + "|" + scale + "|" + (margin || 2);
  var hit = TOWN_BUILD_CACHE[bkey];
  if (hit) return hit;
  var sh = town_shape_build(sx, sy, scale, margin);
  var bkeys = Object.keys(TOWN_BUILD_CACHE);
  if (bkeys.length > 240) delete TOWN_BUILD_CACHE[bkeys[0]];
  TOWN_BUILD_CACHE[bkey] = sh;
  return sh;
}

function town_shape_build(sx, sy, scale, margin) {
  var rads = town_radii(sx, sy);
  if (scale != 1) for (var ri = 0; ri < rads.length; ri++) rads[ri] = rads[ri] * scale;
  var tier = town_tier(sx, sy);
  var info = TOWN_TIERS[tier];
  var gate_w = info.gate;
  var tmp_r = Math.ceil(TOWN_R * Math.max.apply(null, rads)) + 1;
  var inb = {};
  var dist_map = {};
  var r_max = TOWN_R * Math.max.apply(null, rads);
  var reach = 6;
  var exits = town_exits(sx, sy);
  var roads = {};
  var road_lines = [];
  var plaza_r = [2, 3, 4, 4][tier];
  var blob_inside = function (dx, dy) {
    if (Math.abs(dx) > tmp_r + 1 || Math.abs(dy) > tmp_r + 1) return false;
    return Math.sqrt(dx * dx + dy * dy) <= town_radius_at(rads, dx, dy);
  };
  var band_mark = function (cx2, cy2) {
    if (Math.abs(cx2) < plaza_r && Math.abs(cy2) < plaza_r) return;
    if (Math.sqrt(cx2 * cx2 + cy2 * cy2) > r_max * 1.02 + 2) return;
    roads[cx2 + "," + cy2] = 1;
  };
  exits.forEach((e2) => {
    var diag = e2[0] != 0 && e2[1] != 0;
    var len = Math.ceil(town_radius_at(rads, e2[0], e2[1]) / Math.max(1, Math.hypot(e2[0], e2[1]))) + 1;
    var cells = [];
    var off = 0;
    for (var s2 = 0; s2 <= len + 2; s2++) {
      if (!diag) {
        var wx = sx * TSEC + 64 + e2[0] * s2,
          wy = sy * TSEC + 64 + e2[1] * s2;
        var ramp = Math.min(1, s2 / 6);
        var nv = (v_noise(wx, wy, 31, 199) * 6 - 3) * ramp;
        var want_off = Math.round(nv);
        if (want_off > off + 1) want_off = off + 1;
        if (want_off < off - 1) want_off = off - 1;
        off = clamp(want_off, -4, 4);
      } else off = 0;
      var perp = [-e2[1], e2[0]];
      for (var k2 = -1; k2 <= 1; k2++) {
        var cx2 = e2[0] * s2 + perp[0] * (k2 + off),
          cy2 = e2[1] * s2 + perp[1] * (k2 + off);
        band_mark(cx2, cy2);
        if (k2 == 0 && s2 <= len) cells.push({ x: cx2, y: cy2 });
      }
    }
    road_lines.push({ dir: e2, cells: cells });
  });
  var road_repair = function (spot_list) {
    var fixed = false;
    var adds = [];
    for (var rk in roads) {
      var parts = rk.split(",");
      var rx = +parts[0],
        ry = +parts[1];
      var n2 = 0;
      for (var oy2 = -1; oy2 <= 1; oy2++)
        for (var ox2 = -1; ox2 <= 1; ox2++) if (roads[rx + ox2 + "," + (ry + oy2)]) n2++;
      if (n2 >= 3) continue;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d2) => {
        var ax = rx + d2[0],
          ay = ry + d2[1];
        var ak = ax + "," + ay;
        if (roads[ak]) return;
        if (Math.sqrt(ax * ax + ay * ay) > r_max * 1.06 + 2) return;
        if (spot_list && town_spot_hit(spot_list, town_pos(sx, sy).x, town_pos(sx, sy).y, ax, ay)) return;
        var orth = 0;
        if (roads[ax + 1 + "," + ay]) orth++;
        if (roads[ax - 1 + "," + ay]) orth++;
        if (roads[ax + "," + (ay + 1)]) orth++;
        if (roads[ax + "," + (ay - 1)]) orth++;
        if (orth < 1) return;
        var c2 = 0;
        for (var cy3 = -1; cy3 <= 1; cy3++)
          for (var cx3 = -1; cx3 <= 1; cx3++) if (roads[ax + cx3 + "," + (ay + cy3)]) c2++;
        if (c2 >= 2) adds.push([ax, ay]);
      });
      fixed = true;
    }
    adds.forEach((pc) => {
      roads[pc[0] + "," + pc[1]] = 1;
    });
    return fixed;
  };
  var road_bridge = function () {
    var adds = [];
    for (var rk in roads) {
      var parts = rk.split(",");
      var rx = +parts[0],
        ry = +parts[1];
      [[1, 1], [1, -1]].forEach((dg) => {
        var dxg = rx + dg[0],
          dyg = ry + dg[1];
        if (!roads[dxg + "," + dyg]) return;
        var ax_ok = roads[dxg + "," + ry];
        var ay_ok = roads[rx + "," + dyg];
        if (ax_ok || ay_ok) return;
        var pick_ax = (thash(sx, sy, 87, rx * 31 + ry * 7 + dxg * 3 + dyg) < 0.5 ? 1 : 0) == 1;
        if (pick_ax) adds.push([dxg, ry]);
        else adds.push([rx, dyg]);
      });
    }
    adds.forEach((pc) => {
      if (Math.sqrt(pc[0] * pc[0] + pc[1] * pc[1]) > r_max * 1.06 + 2) return;
      roads[pc[0] + "," + pc[1]] = 1;
    });
  };
  for (var fix_n = 0; fix_n < 6; fix_n++) {
    road_bridge();
    if (!road_repair(null)) break;
  }
  var sh = {
    sx: sx,
    sy: sy,
    margin: margin || 2,
    rads: rads,
    scale: scale,
    inside: blob_inside,
    roads: roads,
    road_lines: road_lines,
    exits: exits,
    district: null,
    area: 0,
    r_max: r_max,
    tier: tier,
    gate: gate_w,
    plaza_r: plaza_r,
    reach: reach,
    dist_map: dist_map,
    spots: null,
    block: null,
  };
  sh.block_pond = town_pond_plan(sh);
  if (sh.block_pond) sh.block = sh.block_pond.cells;
  var rings = town_district_rings(tier);
  sh.district = function (dx, dy) {
    var rr = town_radius_at(rads, dx, dy);
    var ufrac = Math.sqrt(dx * dx + dy * dy) / Math.max(1, rr);
    for (var idx = 0; idx < rings.length; idx++) {
      if (ufrac < rings[idx]) return idx;
    }
    return rings.length - 1;
  };
  var tmp_p = town_pos(sx, sy);
  var spots = town_plan_specials(sh, tmp_p.x, tmp_p.y);
  town_spur_stamp(sh, spots, tmp_p.x, tmp_p.y);
  for (var fix_n2 = 0; fix_n2 < 6 && road_repair(spots); fix_n2++) {}
  var bfs_q = [];
  var dist_mark = function (dx, dy, d) {
    var dk = dx + "," + dy;
    if (dist_map[dk] != null && dist_map[dk] <= d) return;
    dist_map[dk] = d;
    bfs_q.push([dx, dy, d]);
  };
  var dist_rebuild = function () {
    for (var dk in dist_map) delete dist_map[dk];
    for (var ik in inb) delete inb[ik];
    bfs_q.length = 0;
    for (var pdy = -plaza_r; pdy <= plaza_r; pdy++)
      for (var pdx = -plaza_r; pdx <= plaza_r; pdx++) dist_mark(pdx, pdy, 0);
    for (var rk2 in roads) {
      var pp = rk2.split(",");
      dist_mark(+pp[0], +pp[1], 0);
    }
    for (var qi = 0; qi < bfs_q.length; qi++) {
      var cur = bfs_q[qi];
      if (cur[2] >= reach) continue;
      dist_mark(cur[0] + 1, cur[1], cur[2] + 1);
      dist_mark(cur[0] - 1, cur[1], cur[2] + 1);
      dist_mark(cur[0], cur[1] + 1, cur[2] + 1);
      dist_mark(cur[0], cur[1] - 1, cur[2] + 1);
    }
  };
  dist_rebuild();
  var inside = function (dx, dy) {
    if (Math.abs(dx) > tmp_r + 4 || Math.abs(dy) > tmp_r + 4) return false;
    var ikey = dx + "," + dy;
    if (inb[ikey] == null) {
      var ok = 0;
      var dm = dist_map[ikey];
      if (dm != null && dm <= reach) {
        if (Math.sqrt(dx * dx + dy * dy) <= r_max * 1.06 + 2) ok = 1;
      }
      inb[ikey] = ok;
    }
    return inb[ikey] == 1;
  };
  sh.inside = inside;
  town_plan_houses(sh, spots, tmp_p.x, tmp_p.y);
  town_spur_stamp(sh, spots, tmp_p.x, tmp_p.y, true);
  for (var fix_n3 = 0; fix_n3 < 6; fix_n3++) {
    road_bridge();
    if (!road_repair(spots)) break;
  }
  dist_rebuild();
  var POCKETS = {};
  if (r_max < 20) {
    var pk_free = [];
    var pk_r = Math.ceil(r_max * 1.02);
    for (var fy2 = -pk_r; fy2 <= pk_r; fy2++)
      for (var fx2 = -pk_r; fx2 <= pk_r; fx2++) {
        if (Math.sqrt(fx2 * fx2 + fy2 * fy2) > r_max * 1.02) continue;
        if (Math.abs(fx2) < plaza_r + 2 && Math.abs(fy2) < plaza_r + 2) continue;
        if (roads[fx2 + "," + fy2] || (sh.block && sh.block[fx2 + "," + fy2])) continue;
        var ns2 = false;
        for (var sy5 = -1; sy5 <= 1 && !ns2; sy5++)
          for (var sx5 = -1; sx5 <= 1 && !ns2; sx5++)
            if (town_spot_hit(spots, tmp_p.x, tmp_p.y, fx2 + sx5, fy2 + sy5)) ns2 = true;
        if (ns2) continue;
        pk_free.push([fx2, fy2]);
      }
    if (pk_free.length > 10) {
      var pk_set = {};
      pk_free.forEach((pc) => {
        pk_set[pc[0] + "," + pc[1]] = 1;
      });
      var pk_seen = {};
      var pk_comps = [];
      pk_free.forEach((pc) => {
        var ck = pc[0] + "," + pc[1];
        if (pk_seen[ck]) return;
        var comp = [];
        var bq = [pc];
        pk_seen[ck] = 1;
        for (var bi = 0; bi < bq.length; bi++) {
          comp.push(bq[bi]);
          for (var by4 = -1; by4 <= 1; by4++)
            for (var bx4 = -1; bx4 <= 1; bx4++) {
              var nk = bq[bi][0] + bx4 + "," + (bq[bi][1] + by4);
              if (pk_set[nk] && !pk_seen[nk]) {
                pk_seen[nk] = 1;
                bq.push([bq[bi][0] + bx4, bq[bi][1] + by4]);
              }
            }
        }
        pk_comps.push(comp);
      });
      pk_comps.sort((tmp_a, tmp_b) => tmp_b.length - tmp_a.length || (tmp_a[0][0] - tmp_b[0][0]) || (tmp_a[0][1] - tmp_b[0][1]));
      var pk_want = 12 + Math.floor(thash(sx, sy, 91, 7) * 8);
      var pk_got = 0;
      for (var pci = 0; pci < pk_comps.length && pk_got < pk_want; pci++) {
        if (pk_comps[pci].length < 2 && pk_got > 0) continue;
        pk_comps[pci].forEach((pc) => {
          if (pk_got >= pk_want) return;
          POCKETS[pc[0] + "," + pc[1]] = 1;
          pk_got++;
        });
      }
    }
  }
  var APRON = 3;
  var has_spots = spots.length > 0;
  var apron_inside = function (dx, dy) {
    if (inside(dx, dy)) return true;
    if (!has_spots) return false;
    for (var si4 = 0; si4 < spots.length; si4++) {
      var sl2 = spots[si4];
      if (sl2.hw == null) continue;
      var ddx = Math.max(Math.abs(dx - (sl2.x - tmp_p.x)) - sl2.hw, Math.abs(dy - (sl2.y - tmp_p.y)) - sl2.hh, 0);
      if (ddx <= APRON) return true;
    }
    return false;
  };
  var APRON_MEMO = {};
  sh.inside = function (dx, dy) {
    if (Math.abs(dx) > tmp_r + APRON + 1 || Math.abs(dy) > tmp_r + APRON + 1) return false;
    var akey = dx + "," + dy;
    if (POCKETS[akey]) return false;
    var hit = APRON_MEMO[akey];
    if (hit != null) return hit == 1;
    var val = apron_inside(dx, dy) ? 1 : 0;
    APRON_MEMO[akey] = val;
    return val == 1;
  };
  var area = 0;
  for (var dy2 = -tmp_r - 1; dy2 <= tmp_r + 1; dy2++)
    for (var dx2 = -tmp_r - 1; dx2 <= tmp_r + 1; dx2++) {
      if (inside(dx2, dy2) && !POCKETS[dx2 + "," + dy2]) area++;
    }
  sh.area = area;
  sh.spots = spots;
  return sh;
}

function town_shape_ok(sh) {
  var want = 5 + sh.tier * 4 + Math.floor(thash(sh.sx, sh.sy, 42, 9) * 4);
  var houses = 0;
  var missing = 0;
  var seen_kind = {};
  sh.spots.forEach((sl) => {
    if (!sl.kind) houses++;
    else seen_kind[sl.kind] = 1;
  });
  town_special_list(sh.sx, sh.sy).forEach((sp) => {
    if (!seen_kind[sp.kind]) missing++;
  });
  return houses >= want && !missing;
}

function town_shape(sx, sy) {
  var key = (STATE ? STATE.seed_text + "|" : "") + sx + "," + sy;
  var hit = TOWN_SHAPE_CACHE[key];
  if (hit) return hit;
  var sh = town_build_cached(sx, sy, 1, 2);
  if (!town_shape_ok(sh)) {
    var wide = town_build_cached(sx, sy, 1.22, 2);
    if (town_shape_ok(wide)) sh = wide;
    else {
      var wide2 = town_build_cached(sx, sy, 1.48, 2);
      if (town_shape_ok(wide2)) sh = wide2;
      else if (wide.spots.length > sh.spots.length) sh = wide;
      if (sh.scale != 1.48 && wide2.spots.length > sh.spots.length) sh = wide2;
    }
  }
  TOWN_SHAPE_CACHE[key] = sh;
  town_cache_trim();
  return sh;
}

function town_special_list(sx, sy) {
  var tier = town_tier(sx, sy);
  var out = [];
  if (tier == 0) {
    out.push({ kind: "hall", hw: 2, hh: 2, lo: 0.4, hi: 0.66 });
    out.push({ kind: "inn", hw: 2, hh: 2, lo: 0.5, hi: 0.8 });
    out.push({ kind: "smith", hw: 2, hh: 2, lo: 0.42, hi: 0.72 });
    out.push({ kind: "shop", hw: 2, hh: 2, lo: 0.42, hi: 0.72 });
  } else if (tier == 1) {
    out.push({ kind: "manor", hw: 2, hh: 2, lo: 0.4, hi: 0.62 });
    out.push({ kind: "inn", hw: 2, hh: 2, lo: 0.5, hi: 0.8 });
    out.push({ kind: "temple", hw: 2, hh: 2, lo: 0.4, hi: 0.64 });
    out.push({ kind: "library", hw: 2, hh: 2, lo: 0.4, hi: 0.66 });
    out.push({ kind: "barracks", hw: 2, hh: 2, lo: 0.5, hi: 0.8 });
    out.push({ kind: "smith", hw: 2, hh: 2, lo: 0.45, hi: 0.75 });
    out.push({ kind: "shop", hw: 2, hh: 2, lo: 0.45, hi: 0.75 });
    out.push({ kind: "prison", hw: 2, hh: 2, lo: 0.55, hi: 0.85 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.26, hi: 0.56 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.26, hi: 0.56 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.26, hi: 0.56 });
  } else if (tier == 2) {
    out.push({ kind: "castle", hw: 4, hh: 4, lo: 0.1, hi: 0.26 });
    out.push({ kind: "magic_tower", hw: 2, hh: 2, lo: 0.34, hi: 0.58 });
    out.push({ kind: "school", hw: 2, hh: 2, lo: 0.5, hi: 0.76 });
    out.push({ kind: "temple", hw: 2, hh: 2, lo: 0.36, hi: 0.62 });
    out.push({ kind: "library", hw: 2, hh: 2, lo: 0.4, hi: 0.66 });
    out.push({ kind: "barracks", hw: 2, hh: 2, lo: 0.5, hi: 0.78 });
    out.push({ kind: "inn", hw: 3, hh: 2, lo: 0.52, hi: 0.8 });
    out.push({ kind: "smith", hw: 2, hh: 2, lo: 0.46, hi: 0.74 });
    out.push({ kind: "shop", hw: 2, hh: 2, lo: 0.46, hi: 0.74 });
    out.push({ kind: "prison", hw: 2, hh: 2, lo: 0.58, hi: 0.86 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.24, hi: 0.54 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.24, hi: 0.54 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.24, hi: 0.54 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.24, hi: 0.54 });
  } else {
    out.push({ kind: "castle", hw: 4, hh: 4, lo: 0.1, hi: 0.24 });
    out.push({ kind: "magic_tower", hw: 2, hh: 2, lo: 0.3, hi: 0.56 });
    out.push({ kind: "magic_tower", hw: 2, hh: 2, lo: 0.3, hi: 0.56 });
    out.push({ kind: "school", hw: 3, hh: 2, lo: 0.5, hi: 0.76 });
    out.push({ kind: "temple", hw: 3, hh: 2, lo: 0.36, hi: 0.62 });
    out.push({ kind: "library", hw: 3, hh: 2, lo: 0.4, hi: 0.66 });
    out.push({ kind: "barracks", hw: 3, hh: 2, lo: 0.5, hi: 0.78 });
    out.push({ kind: "inn", hw: 3, hh: 2, lo: 0.52, hi: 0.8 });
    out.push({ kind: "smith", hw: 2, hh: 2, lo: 0.46, hi: 0.74 });
    out.push({ kind: "shop", hw: 2, hh: 2, lo: 0.46, hi: 0.74 });
    out.push({ kind: "prison", hw: 2, hh: 2, lo: 0.58, hi: 0.86 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.22, hi: 0.52 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.22, hi: 0.52 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.22, hi: 0.52 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.22, hi: 0.52 });
    out.push({ kind: "stall", hw: 1, hh: 0, lo: 0.22, hi: 0.52 });
  }
  return out;
}

function town_spot_try(sh, out, px, py, bx, by, hw, hh, plaza_r, allow_near) {
  var rdx = bx - px,
    rdy = by - py;
  if (Math.abs(rdx) < 4 && Math.abs(rdy) < 4 && !allow_near) return null;
  var far = Math.max(Math.abs(rdx), Math.abs(rdy)) - Math.max(hw, hh);
  if (!allow_near && far < plaza_r - 1) return null;
  var GAP = 2;
  for (var fy = -hh; fy <= hh; fy++)
    for (var fx = -hw; fx <= hw; fx++) {
      var fdx = rdx + fx,
        fdy = rdy + fy;
      if (!sh.inside(fdx, fdy) || sh.roads[fdx + "," + fdy]) return null;
      if (sh.block && sh.block[fdx + "," + fdy]) return null;
    }
  for (var count = 0; count < out.length; count++) {
    var sl = out[count];
    if (
      Math.abs(bx - sl.x) <= hw + sl.hw + GAP - 1 &&
      Math.abs(by - sl.y) <= hh + sl.hh + GAP - 1
    )
      return null;
  }
  return { x: bx, y: by };
}

function town_place_special(sh, out, px, py, sp, idx) {
  var rmax = sh.r_max;
  for (var att = 0; att < 30; att++) {
    var ang = thash(sh.sx, sh.sy, 96, idx) * Math.PI * 2 + (att % 2 ? 1 : -1) * 0.44 * Math.ceil((att + 1) / 2);
    var lo = sp.lo,
      hi = sp.hi;
    if (att >= 14) {
      lo = 0.26;
      hi = 0.95;
    }
    var fr = lo + (hi - lo) * thash(sh.sx, sh.sy, 97, idx * 16 + att);
    var rad = rmax * fr;
    var bx = px + Math.round(Math.cos(ang) * rad),
      by = py + Math.round(Math.sin(ang) * rad);
    var spot = town_spot_try(sh, out, px, py, bx, by, sp.hw, sp.hh, sh.plaza_r, sp.kind == "stall");
    if (spot) return { x: spot.x, y: spot.y, hw: sp.hw, hh: sp.hh, kind: sp.kind };
  }
  var lane = town_lane_spots(sh);
  for (var li = 0; li < lane.length; li++) {
    var cl = lane[(li * 7 + idx * 3) % lane.length];
    var offs = [3, 4, 5];
    var side = thash(sh.sx, sh.sy, 98, idx * 31 + li) < 0.5 ? 1 : -1;
    for (var oi = 0; oi < offs.length; oi++) {
      var tries = [side * offs[oi], -side * offs[oi]];
      for (var ti = 0; ti < tries.length; ti++) {
        var bx2 = px + cl.x + cl.perp[0] * tries[ti],
          by2 = py + cl.y + cl.perp[1] * tries[ti];
        var spot2 = town_spot_try(sh, out, px, py, bx2, by2, sp.hw, sp.hh, sh.plaza_r, sp.kind == "stall");
        if (spot2) return { x: spot2.x, y: spot2.y, hw: sp.hw, hh: sp.hh, kind: sp.kind };
      }
    }
  }
  return null;
}

function town_house_size(sx, sy, tier, dist, fill) {
  var hw = 2 + Math.floor(thash(sx, sy, 47, fill) * 2);
  var hh = 2 + (dist == 1 || dist == 0 ? Math.floor(thash(sx, sy, 46, fill) * 1.4) : 0);
  if (hw < 2) hw = 2;
  if (hh < 2) hh = 2;
  if (hw > 3) hw = 3;
  if (hh > 3) hh = 3;
  return { hw: hw, hh: hh };
}

function town_building_spots(sx, sy, px, py) {
  return town_shape(sx, sy).spots;
}

function town_lane_spots(sh) {
  var lane = [];
  sh.road_lines.forEach((line) => {
    var perp = [-line.dir[1], line.dir[0]];
    line.cells.forEach((cl, ci) => {
      if (ci < sh.plaza_r + 1) return;
      if (ci >= line.cells.length - 1) return;
      lane.push({ x: cl.x, y: cl.y, perp: perp, ci: ci });
    });
  });
  return lane;
}

function town_spot_hit(sl_list, px, py, rx, ry) {
  for (var idx = 0; idx < sl_list.length; idx++) {
    var sl = sl_list[idx];
    if (Math.abs(rx - (sl.x - px)) <= sl.hw && Math.abs(ry - (sl.y - py)) <= sl.hh) return true;
  }
  return false;
}

function town_cell_open(spots, px, py, cx, cy, r_max) {
  if (Math.sqrt(cx * cx + cy * cy) > r_max * 1.06 + 2) return false;
  for (var oy = -1; oy <= 1; oy++)
    for (var ox = -1; ox <= 1; ox++) {
      if (town_spot_hit(spots, px, py, cx + ox, cy + oy)) return false;
    }
  return true;
}

function town_spur_bfs(sh, spots, px, py, sx, sy) {
  var seen = {};
  var parent = {};
  var queue = [[sx, sy]];
  seen[sx + "," + sy] = 1;
  var found = null;
  for (var qi = 0; qi < queue.length && !found; qi++) {
    var cur = queue[qi];
    var dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (var di = 0; di < dirs.length; di++) {
      var nx = cur[0] + dirs[di][0],
        ny = cur[1] + dirs[di][1];
      var nk = nx + "," + ny;
      if (seen[nk]) continue;
      seen[nk] = 1;
      parent[nk] = cur;
      if (sh.roads[nk]) {
        found = [nx, ny];
        break;
      }
      if (Math.abs(nx) <= sh.plaza_r && Math.abs(ny) <= sh.plaza_r) {
        found = [nx, ny];
        break;
      }
      if (!town_cell_open(spots, px, py, nx, ny, sh.r_max)) continue;
      queue.push([nx, ny]);
    }
  }
  if (!found) return null;
  var path = [];
  var walk = found;
  while (walk && !(walk[0] == sx && walk[1] == sy)) {
    path.unshift({ x: walk[0], y: walk[1] });
    walk = parent[walk[0] + "," + walk[1]];
  }
  path.unshift({ x: sx, y: sy });
  return path;
}

function town_spur_stamp(sh, spots, px, py, house_mode) {
  spots.forEach((sl) => {
    if (sl.kind == "stall") return;
    if (house_mode && sl.kind) return;
    if (!house_mode && !sl.kind) return;
    var start = town_bld_door_spot(sl, true);
    var sx = start.x - px,
      sy = start.y - py;
    if (sh.roads[sx + "," + sy]) return;
    var path = town_spur_bfs(sh, spots, px, py, sx, sy);
    if (path) {
      path.forEach((pc, pi) => {
        var prev = pi > 0 ? path[pi - 1] : null;
        var dx2 = prev ? pc.x - prev.x : 0;
        var dy2 = prev ? pc.y - prev.y : 0;
        if (!dx2 && !dy2) {
          if (Math.abs(pc.x) >= Math.abs(pc.y)) dx2 = pc.x > 0 ? -1 : 1;
          else dy2 = pc.y > 0 ? -1 : 1;
        }
        var perp = [-dy2, dx2];
        for (var k2 = -1; k2 <= 1; k2++) {
          var bx2 = pc.x + perp[0] * k2,
            by2 = pc.y + perp[1] * k2;
          if (town_spot_hit(spots, px, py, bx2, by2)) continue;
          sh.roads[bx2 + "," + by2] = 1;
        }
      });
      return;
    }
    var cx = sx,
      cy = sy;
    var guard = 0;
    var gpath = [];
    while (guard++ < 90) {
      if (Math.abs(cx) <= sh.plaza_r && Math.abs(cy) <= sh.plaza_r) break;
      if (sh.roads[cx + "," + cy]) break;
      var dx3 = 0,
        dy3 = 0;
      if (Math.abs(cx) >= Math.abs(cy)) dx3 = cx > 0 ? -1 : 1;
      else dy3 = cy > 0 ? -1 : 1;
      gpath.push({ x: cx, y: cy, dx: dx3, dy: dy3 });
      cx += dx3;
      cy += dy3;
    }
    gpath.forEach((pc) => {
      var perp = [-pc.dy, pc.dx];
      for (var k2 = -1; k2 <= 1; k2++) {
        var bx2 = pc.x + perp[0] * k2,
          by2 = pc.y + perp[1] * k2;
        if (town_spot_hit(spots, px, py, bx2, by2)) continue;
        sh.roads[bx2 + "," + by2] = 1;
      }
    });
  });
}

function town_plan_specials(sh, px, py) {
  var sx = sh.sx,
    sy = sh.sy;
  var out = [];
  var specials = town_special_list(sx, sy);
  specials.forEach((sp, idx) => {
    var spot = town_place_special(sh, out, px, py, sp, idx);
    if (spot) {
      spot.door = town_pick_door(sx, sy, sh, out.length, spot, px, py);
      out.push(spot);
    }
  });
  return out;
}

function town_plan_houses(sh, out, px, py) {
  var sx = sh.sx,
    sy = sh.sy;
  var tier = sh.tier;
  var want = 5 + tier * 4 + Math.floor(thash(sx, sy, 42, 9) * 4);
  var houses = () => out.filter((sl) => !sl.kind).length;
  var lane = town_lane_spots(sh);
  lane.sort((tmp_a, tmp_b) => {
    var ka = (tmp_a.x + tmp_a.y * 3) * 7 + tmp_a.ci;
    var kb = (tmp_b.x + tmp_b.y * 3) * 7 + tmp_b.ci;
    return thash(sx, sy, 63, ka % 977) - thash(sx, sy, 63, kb % 977);
  });
  lane.forEach((cl, li) => {
    if (houses() >= want) return;
    var offs = [3, 4, 5];
    var side = thash(sx, sy, 64, li) < 0.5 ? 1 : -1;
    var place = null;
    for (var oi = 0; oi < offs.length && !place; oi++) {
      var attempts = [side * offs[oi], -side * offs[oi]];
      for (var ai = 0; ai < attempts.length && !place; ai++) {
        var off = attempts[ai];
        var bx = px + cl.x + cl.perp[0] * off,
          by = py + cl.y + cl.perp[1] * off;
        var size = town_house_size(sx, sy, tier, sh.district(cl.x, cl.y), li * 4 + oi);
        place = town_spot_try(sh, out, px, py, bx, by, size.hw, size.hh, sh.plaza_r, false);
        if (place) {
          var sl2 = {
            x: place.x,
            y: place.y,
            hw: size.hw,
            hh: size.hh,
            door: town_pick_door(sx, sy, sh, out.length, { x: place.x, y: place.y, hw: size.hw, hh: size.hh }, px, py),
          };
          sl2.dist = sh.district(sl2.x - px, sl2.y - py);
          out.push(sl2);
        }
      }
    }
  });
  for (var fill = 0; fill < 420 && houses() < want; fill++) {
    var ang = thash(sx, sy, 55, fill) * Math.PI * 2;
    var lr = town_radius_at(sh.rads, Math.cos(ang), Math.sin(ang));
    var fr_lo = 0.24 + 0.1 * thash(sx, sy, 58, fill);
    var fr_hi = 0.97;
    var fr = fr_lo + (fr_hi - fr_lo) * thash(sx, sy, 56, fill);
    var bx = px + Math.round(Math.cos(ang) * lr * fr),
      by = py + Math.round(Math.sin(ang) * lr * fr);
    var dist = sh.district(bx - px, by - py);
    var size = town_house_size(sx, sy, tier, dist, fill);
    var spot2 = town_spot_try(sh, out, px, py, bx, by, size.hw, size.hh, sh.plaza_r, false);
    for (var nd = 0; nd < 10 && !spot2; nd++) {
      var na = ang + (nd % 2 ? 1 : -1) * 0.31 * Math.ceil((nd + 1) / 2);
      var nbx = px + Math.round(Math.cos(na) * lr * fr),
        nby = py + Math.round(Math.sin(na) * lr * fr);
      spot2 = town_spot_try(sh, out, px, py, nbx, nby, size.hw, size.hh, sh.plaza_r, false);
    }
    if (spot2) {
      var sl3 = {
        x: spot2.x,
        y: spot2.y,
        hw: size.hw,
        hh: size.hh,
        door: town_pick_door(sx, sy, sh, out.length, { x: spot2.x, y: spot2.y, hw: size.hw, hh: size.hh }, px, py),
      };
      sl3.dist = sh.district(sl3.x - px, sl3.y - py);
      out.push(sl3);
    }
  }
}

function town_pick_door(sx, sy, sh, hn, spot, px, py) {
  var hw = spot.hw,
    hh = spot.hh,
    hcx = spot.x,
    hcy = spot.y;
  var sides = [];
  if (Math.abs(hcx - px) > Math.abs(hcy - py)) {
    sides = [
      [hcx + hw * (hcx < px ? 1 : -1), hcy],
      [hcx + hw * (hcx < px ? -1 : 1), hcy],
      [hcx, hcy + hh * (hcy < py ? 1 : -1)],
      [hcx, hcy + hh * (hcy < py ? -1 : 1)],
    ];
  } else {
    sides = [
      [hcx, hcy + hh * (hcy < py ? 1 : -1)],
      [hcx, hcy + hh * (hcy < py ? -1 : 1)],
      [hcx + hw * (hcx < px ? 1 : -1), hcy],
      [hcx + hw * (hcx < px ? -1 : 1), hcy],
    ];
  }
  var best = null;
  for (var si = 0; si < sides.length; si++) {
    var sdx = sides[si][0] - px,
      sdy = sides[si][1] - py;
    if (best == null) best = { x: sides[si][0], y: sides[si][1] };
    var ok = sh.roads[sdx + "," + sdy];
    if (!ok) {
      ok =
        sh.roads[sides[si][0] + "," + (sides[si][1] + (sdy > 0 ? -1 : 1))] ||
        sh.roads[(sides[si][0] + (sdx > 0 ? -1 : 1)) + "," + sides[si][1]];
    }
    if (!ok && !sh.inside(sdx, sdy)) ok = true;
    if (ok) {
      var door_wall = 0;
      if (sides[si][1] == hcy - hh) door_wall = 0;
      else if (sides[si][1] == hcy + hh) door_wall = 1;
      else if (sides[si][0] == hcx - hw) door_wall = 2;
      else door_wall = 3;
      return { x: sides[si][0], y: sides[si][1], wall: door_wall };
    }
  }
  if (!best) return null;
  best.wall = 1;
  return best;
}

function town_orchard_dir(sx, sy) {
  return thash(sx, sy, 111, 4) * Math.PI * 2;
}

function orchard_tree_at(wx, wy) {
  if (!WORLD || !WORLD.towns || !WORLD.towns.length) return false;
  for (var idx = 0; idx < WORLD.towns.length; idx++) {
    var reg = WORLD.towns[idx];
    var dv = dist(reg.x, reg.y, wx, wy);
    if (dv < (reg.r || TOWN_R) + 2 || dv > (reg.r || TOWN_R) + 11) continue;
    var ang = Math.atan2(wy - reg.y, wx - reg.x);
    var base = town_orchard_dir(reg.sx, reg.sy);
    var diff = Math.abs(((ang - base + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (diff > 0.42) continue;
    if (((wx % 2) + 2) % 2 != 0) return false;
    if (((wy % 3) + 3) % 3 != 0) return false;
    return cell_hash(wx, wy, 112) < 0.8;
  }
  return false;
}

function town_fields_plan(sh) {
  var out = [];
  var exits = sh.exits;
  if (!exits.length) return out;
  var n_fields = 2 + Math.floor(thash(sh.sx, sh.sy, 71, 3) * 4);
  for (var fi = 0; fi < n_fields; fi++) {
    var e2 = exits[fi % exits.length];
    var ang_fi = Math.atan2(e2[1], e2[0]) + (thash(sh.sx, sh.sy, 72, fi) - 0.5) * 1.1;
    var dist_f = sh.r_max + 4 + thash(sh.sx, sh.sy, 73, fi) * 10;
    var fx0 = Math.round(Math.cos(ang_fi) * dist_f);
    var fy0 = Math.round(Math.sin(ang_fi) * dist_f);
    var fw = 3 + Math.floor(thash(sh.sx, sh.sy, 74, fi) * 4);
    var fh = 2 + Math.floor(thash(sh.sx, sh.sy, 75, fi) * 3);
    out.push({ x: fx0, y: fy0, w: fw, h: fh, crop: thash(sh.sx, sh.sy, 76, fi), rot: thash(sh.sx, sh.sy, 77, fi) < 0.5 });
  }
  return out;
}

function town_field_cell(sh, fi, i2, j2) {
  var plan = town_fields_plan(sh);
  var tmp_f = plan[fi];
  var w2 = tmp_f.w;
  var h2 = tmp_f.h;
  if (tmp_f.rot) {
    w2 = tmp_f.h;
    h2 = tmp_f.w;
  }
  if (i2 >= w2 || j2 >= h2) return null;
  if (j2 % 2 != 0) {
    if (tmp_f.crop < 0.55) return "s";
    return "g";
  }
  if (tmp_f.crop < 0.55) return "F";
  return "t";
}

function town_graveyard_plan(sh) {
  if (sh.tier < 1) return null;
  var ang = thash(sh.sx, sh.sy, 81, 5) * Math.PI * 2;
  var dist_g = sh.r_max + 3 + thash(sh.sx, sh.sy, 82, 5) * 6;
  return {
    x: Math.round(Math.cos(ang) * dist_g),
    y: Math.round(Math.sin(ang) * dist_g),
    w: 4 + Math.floor(thash(sh.sx, sh.sy, 83, 5) * 2),
    h: 3,
  };
}

function town_pond_plan(sh) {
  if (sh.tier < 1) return null;
  var ang = thash(sh.sx, sh.sy, 85, 6) * Math.PI * 2;
  var rad = sh.r_max * (0.5 + 0.22 * thash(sh.sx, sh.sy, 86, 6));
  var cx2 = Math.round(Math.cos(ang) * rad);
  var cy2 = Math.round(Math.sin(ang) * rad);
  var w2 = 2 + Math.floor(thash(sh.sx, sh.sy, 87, 6) * 2);
  var cells = {};
  for (var j2 = 0; j2 < 2; j2++)
    for (var i2 = 0; i2 < w2; i2++) cells[cx2 + i2 + "," + (cy2 + j2)] = 1;
  return { cx: cx2, cy: cy2, w: w2, h: 2, cells: cells };
}

function wall_window(wall_id, off, half, door_wall, sx, sy, hn, win_p) {
  if (wall_id == door_wall) {
    if (half >= 2 && (off == 2 || off == -2)) return true;
    return false;
  }
  var pv = thash(sx, sy, 59, hn * 4 + wall_id);
  if (pv > win_p) return false;
  var pat = Math.floor(thash(sx, sy, 60, hn * 4 + wall_id) * 3);
  if (pat == 0) return off == half || off == -half;
  if (pat == 1) return off == 1 || off == -1;
  if (half >= 3) return off == half - 1 || off == -(half - 1);
  return off == 1 || off == -1;
}

function house_window_tile(sx, sy, hn, hw, hh, fx, fy, door_wall, win_p) {
  var at_corner_x = Math.abs(fx) == hw;
  var at_corner_y = Math.abs(fy) == hh;
  if (at_corner_x && at_corner_y) return false;
  var n1 = -1,
    n2 = -1,
    o1 = 0,
    o2 = 0;
  if (fy == -hh || fy == hh) {
    if (fy == -hh) n1 = 0;
    else n1 = 1;
    o1 = fx;
  }
  if (fx == -hw || fx == hw) {
    if (fx == -hw) n2 = 2;
    else n2 = 3;
    o2 = fy;
  }
  if (n1 >= 0 && wall_window(n1, o1, hw, door_wall, sx, sy, hn, win_p)) return true;
  if (n2 >= 0 && wall_window(n2, o2, hh, door_wall, sx, sy, hn, win_p)) return true;
  return false;
}

function town_district_wall(min_d) {
  return "b";
}

function stamp_town(tmp_c, sx, sy, reg) {
  var tmp_p = town_pos(sx, sy);
  var px = tmp_p.x,
    py = tmp_p.y;
  var sh = town_shape(sx, sy);
  var tier = sh.tier;
  var rr = Math.ceil(sh.r_max) + 2;
  for (var dy = -rr; dy <= rr; dy++)
    for (var dx = -rr; dx <= rr; dx++) {
      if (!sh.inside(dx, dy)) continue;
      var rk = dx + "," + dy;
      var ch = TOWN_DIST_GROUND[sh.district(dx, dy)];
      var pd = Math.max(Math.abs(dx), Math.abs(dy));
      if (pd <= sh.plaza_r) ch = "F";
      if (sh.roads[rk]) {
        ch = "R";
      } else if (pd > sh.plaza_r + 1) {
        var out_n =
          (sh.inside(dx - 1, dy) ? 0 : 1) +
          (sh.inside(dx + 1, dy) ? 0 : 1) +
          (sh.inside(dx, dy - 1) ? 0 : 1) +
          (sh.inside(dx, dy + 1) ? 0 : 1);
        var near_road =
          sh.roads[dx - 1 + "," + dy] ||
          sh.roads[dx + 1 + "," + dy] ||
          sh.roads[dx + "," + (dy - 1)] ||
          sh.roads[dx + "," + (dy + 1)];
        if (out_n >= 2 || near_road) ch = "b";
        else if (out_n == 1) {
          if (tier >= 2) ch = "b";
          else ch = "H";
        }
        else {
          var d_here = sh.district(dx, dy);
          var d_min = d_here;
          if (sh.inside(dx - 1, dy)) d_min = Math.min(d_min, sh.district(dx - 1, dy));
          if (sh.inside(dx + 1, dy)) d_min = Math.min(d_min, sh.district(dx + 1, dy));
          if (sh.inside(dx, dy - 1)) d_min = Math.min(d_min, sh.district(dx, dy - 1));
          if (sh.inside(dx, dy + 1)) d_min = Math.min(d_min, sh.district(dx, dy + 1));
          if (d_min < d_here) ch = town_district_wall(d_min);
          else if (d_here >= 1 && cell_hash(px + dx, py + dy, 113) < 0.13) ch = "g";
        }
      }
      stamp_set(tmp_c, px + dx, py + dy, ch);
    }
  var well_dx = 1;
  if (thash(sx, sy, 41, 1) < 0.5) well_dx = -1;
  var well_spots = [
    [well_dx, 0],
    [0, well_dx],
    [well_dx, well_dx],
    [-well_dx, -well_dx],
    [2, 1],
    [-2, 1],
    [1, -2],
    [-1, -2],
  ];
  for (var wsp = 0; wsp < well_spots.length; wsp++) {
    var wk = well_spots[wsp][0] + "," + well_spots[wsp][1];
    if (!sh.roads[wk]) {
      stamp_set(tmp_c, px + well_spots[wsp][0], py + well_spots[wsp][1], "W");
      break;
    }
  }
  if (tier >= 1) {
    var b2 = sh.plaza_r - 1;
    stamp_set(tmp_c, px - b2, py - b2, "c");
    stamp_set(tmp_c, px + b2, py - b2, "c");
    stamp_set(tmp_c, px - b2, py + b2, "c");
    stamp_set(tmp_c, px + b2, py + b2, "c");
  }
  var spots = town_building_spots(sx, sy, px, py);
  for (var hn = 0; hn < spots.length; hn++) {
    var sl = spots[hn];
    if (sl.kind) stamp_town_special(tmp_c, sx, sy, px, py, sh, sl, hn);
    else stamp_town_house(tmp_c, sx, sy, px, py, sh, sl, hn);
  }
  town_stamp_extras(tmp_c, sh, px, py);
  town_npc_slots(reg)
    .filter((slot) => slot.kind != "spec")
    .forEach((slot) => {
      if (chunk_of_x(slot.x) != tmp_c.cx || chunk_of_x(slot.y) != tmp_c.cy) return;
      if (npc_by_tn(slot.tn) || npc_at(slot.x, slot.y)) return;
      if (slot.kind == "villager" && !passable(slot.x, slot.y)) return;
      add_npc(town_npc_make(reg, slot));
    });
}

function town_local_ch(tmp_c, wx, wy) {
  var lx = wx - tmp_c.cx * CS,
    ly = wy - tmp_c.cy * CS;
  if (lx < 0 || ly < 0 || lx >= CS || ly >= CS) return null;
  return tmp_c.t[ly * CS + lx];
}
