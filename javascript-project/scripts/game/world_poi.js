function chunk_roads(tmp_c) {
  var s0 = Math.floor((tmp_c.cx * CS) / TSEC) - 1,
    s1 = Math.floor((tmp_c.cx * CS + CS - 1) / TSEC) + 1;
  var t0 = Math.floor((tmp_c.cy * CS) / TSEC) - 1,
    t1 = Math.floor((tmp_c.cy * CS + CS - 1) / TSEC) + 1;
  for (var sy = t0; sy <= t1; sy++)
    for (var sx = s0; sx <= s1; sx++) {
      if (!has_town(sx, sy)) continue;
      var tmp_a = town_pos(sx, sy);
      if (has_town(sx + 1, sy)) {
        var east = town_pos(sx + 1, sy);
        carve_road(tmp_c, tmp_a.x, tmp_a.y, east.x, tmp_a.y);
        carve_road(tmp_c, east.x, tmp_a.y, east.x, east.y);
      }
      if (has_town(sx, sy + 1)) {
        var south = town_pos(sx, sy + 1);
        carve_road(tmp_c, tmp_a.x, tmp_a.y, tmp_a.x, south.y);
        carve_road(tmp_c, tmp_a.x, south.y, south.x, south.y);
      }
    }
}

function carve_road(tmp_c, x1, y1, x2, y2) {
  for (var wx = Math.min(x1, x2); wx <= Math.max(x1, x2); wx++)
    for (var off = -1; off <= 1; off++)
      carve_road_tile(tmp_c, wx, y1 + off);
  for (var wy = Math.min(y1, y2); wy <= Math.max(y1, y2); wy++)
    for (var off2 = -1; off2 <= 1; off2++)
      carve_road_tile(tmp_c, x2 + off2, wy);
}

function carve_road_tile(tmp_c, wx, wy) {
  var lx = wx - tmp_c.cx * CS,
    ly = wy - tmp_c.cy * CS;
  if (lx < 0 || ly < 0 || lx >= CS || ly >= CS) return;
  var ch = tmp_c.t[ly * CS + lx];
  if ("tRbHUDFLVEOW".indexOf(ch) >= 0) return;
  set_chunk_tile(tmp_c, wx, wy, "R");
}

function chunk_pois(tmp_c) {
  WORLD.pois.forEach((tmp_p) => {
    if (chunk_of_x(tmp_p.x) != tmp_c.cx || chunk_of_x(tmp_p.y) != tmp_c.cy) return;
    if (tmp_p.k == "lair") {
      carve_lair(tmp_c, tmp_p);
      if (!WORLD.mobs.some((mob_ent) => mob_ent.boss && mob_ent.x == tmp_p.x && mob_ent.y == tmp_p.y)) {
        var tmp_b = clone(tmp_p.boss);
        tmp_b.x = tmp_p.x;
        tmp_b.y = tmp_p.y;
        tmp_b.goal = tmp_p.act;
        tmp_b.final = tmp_p.final;
        add_mob(tmp_b);
      }
      var roll_val = roll(3, 5);
      for (var idx = 0; idx < roll_val; idx++) {
        var gx = tmp_p.x + roll(-4, 4),
          gy = tmp_p.y + roll(-4, 4);
        if (dist(gx, gy, tmp_p.x, tmp_p.y) < 2) continue;
        if (!passable(gx, gy) || !is_wild(gx, gy) || mob_at(gx, gy) || npc_at(gx, gy)) continue;
        if (mob_near(gx, gy, 2)) continue;
        var gm = gen_mob(danger_for(tmp_p.act) + 1, false);
        gm.x = gx;
        gm.y = gy;
        add_mob(gm);
      }
    }
    if (tmp_p.k == "ruin") {
      carve_ruin(tmp_c, tmp_p);
      (tmp_p.ground || []).forEach((tmp_g) => {
        if (!WORLD.ground.some((wx) => wx.x == tmp_p.x && wx.y == tmp_p.y))
          WORLD.ground.push({
            kind: tmp_g.kind,
            x: tmp_p.x,
            y: tmp_p.y,
            it: tmp_g.it,
            goal: tmp_g.goal,
          });
      });
    }
    if (tmp_p.k == "rift") carve_rift(tmp_c, tmp_p);
    if (tmp_p.k == "camp") carve_patch(tmp_c, tmp_p.x, tmp_p.y, 2, "p");
    if (tmp_p.k == "mega") mega_spawn_guardians(tmp_p);
  });
}

function mega_spawn_guardians(mega_p) {
  if (WORLD.mobs.some((mob_ent) => mob_ent.mega_home == mega_p.x + "," + mega_p.y)) return;
  var act = mega_p.act || 2;
  with_rng(STATE.seed_text + "megag" + mega_p.x + "_" + mega_p.y, function () {
    var rad_m = mega_r(mega_p);
    var count_n = roll(5, 8);
    for (var idx = 0; idx < count_n; idx++) {
      var ang = rnd() * Math.PI * 2;
      var rad = 3 + rnd() * (rad_m - 5);
      var gx = mega_p.x + Math.round(Math.cos(ang) * rad),
        gy = mega_p.y + Math.round(Math.sin(ang) * rad);
      if (!passable(gx, gy) || mob_at(gx, gy) || npc_at(gx, gy)) continue;
      var gm = gen_mob(danger_for(act) + 1, false, MEGA_GUARDS[idx % MEGA_GUARDS.length]);
      gm.x = gx;
      gm.y = gy;
      gm.mega_home = mega_p.x + "," + mega_p.y;
      add_mob(gm);
    }
    var boss_tile = { x: mega_p.x, y: mega_p.y - 1 };
    if (passable(boss_tile.x, boss_tile.y) && !mob_at(boss_tile.x, boss_tile.y)) {
      var bt = gen_mob(danger_for(act) + 3, true, "Arcane Warden");
      bt.x = boss_tile.x;
      bt.y = boss_tile.y;
      bt.mega_home = mega_p.x + "," + mega_p.y;
      add_mob(bt);
    }
    for (var ci = 0; ci < 2; ci++) {
      var cxg = mega_p.x + roll(-rad_m + 3, rad_m - 3),
        cyg = mega_p.y + roll(-rad_m + 3, rad_m - 3);
      if (!passable(cxg, cyg)) continue;
      if (WORLD.ground.some((tmp_g) => tmp_g.x == cxg && tmp_g.y == cyg)) continue;
      WORLD.ground.push({ kind: "chest", x: cxg, y: cyg, it: gen_item(act + 1) });
    }
  });
}

function mega_r(mega_p) {
  return 11 + (cell_hash(mega_p.x, mega_p.y, 141) * 4 | 0);
}

function mega_char_at(wx, wy, mega_p) {
  var dx = wx - mega_p.x,
    dy = wy - mega_p.y;
  var dr = Math.sqrt(dx * dx + dy * dy);
  var rad_m = mega_r(mega_p);
  if (dr > rad_m) return null;
  if (dr >= rad_m - 1) {
    if (cell_hash(wx, wy, 121) < 0.3) return "r";
    return "b";
  }
  var tower = false;
  for (var ti = 0; ti < 4; ti++) {
    var ang = (ti * Math.PI) / 2 + Math.PI / 4;
    var gx = Math.round(Math.cos(ang) * (rad_m - 3)),
      gy = Math.round(Math.sin(ang) * (rad_m - 3));
    var tdx = dx - gx,
      tdy = dy - gy;
    var td = tdx * tdx + tdy * tdy;
    if (td <= 5) {
      if (td >= 3) return "b";
      if (td == 0) return "u";
      return "F";
    }
    if (Math.abs(tdx) <= 1 && Math.abs(tdy) <= 1) tower = true;
  }
  var sd = dx * dx + dy * dy;
  if (sd <= 9) {
    if (sd >= 6) return "b";
    return "F";
  }
  if (sd <= 12 && tower) return "r";
  if (cell_hash(wx, wy, 122) < 0.1) return "d";
  return "r";
}

function carve_mega_patch(tmp_c, mega_p) {
  var rad_m = mega_r(mega_p);
  var x0 = Math.max(mega_p.x - rad_m - 3, tmp_c.cx * CS),
    x1 = Math.min(mega_p.x + rad_m + 3, tmp_c.cx * CS + CS - 1),
    y0 = Math.max(mega_p.y - rad_m - 3, tmp_c.cy * CS),
    y1 = Math.min(mega_p.y + rad_m + 3, tmp_c.cy * CS + CS - 1);
  for (var wy = y0; wy <= y1; wy++)
    for (var wx = x0; wx <= x1; wx++) {
      var ch = mega_char_at(wx, wy, mega_p);
      if (ch) set_chunk_tile(tmp_c, wx, wy, ch);
    }
  var gate_dy = rad_m;
  set_chunk_tile(tmp_c, mega_p.x, mega_p.y + gate_dy, "r");
  set_chunk_tile(tmp_c, mega_p.x, mega_p.y + gate_dy - 1, "r");
  set_chunk_tile(tmp_c, mega_p.x, mega_p.y + 3, "r");
}

function chunk_struct_stamp(tmp_c) {
  var x0 = tmp_c.cx * CS,
    y0 = tmp_c.cy * CS;
  WORLD.pois.forEach((tmp_p) => {
    if (tmp_p.k == "mega") {
      var mega_rv = mega_r(tmp_p);
      if (tmp_p.x + mega_rv + 4 < x0 || tmp_p.x - mega_rv - 4 >= x0 + CS) return;
      if (tmp_p.y + mega_rv + 4 < y0 || tmp_p.y - mega_rv - 4 >= y0 + CS) return;
      carve_mega_patch(tmp_c, tmp_p);
      return;
    }
    if (tmp_p.k == "modstruct") {
      var sd = mod_structure_def(tmp_p.sid);
      if (!sd) return;
      var stw = mod_struct_width(sd),
        sth = mod_struct_height(sd);
      if (tmp_p.x + stw < x0 || tmp_p.x >= x0 + CS) return;
      if (tmp_p.y + sth < y0 || tmp_p.y >= y0 + CS) return;
      stamp_mod_structure(tmp_c, sd, tmp_p.x, tmp_p.y);
    }
  });
}

function mod_structure_def(sid) {
  return mod_structure_defs()[sid] || null;
}

function mod_struct_width(sd) {
  var wide = 0;
  (sd.rows || []).forEach((row) => {
    if (row.length > wide) wide = row.length;
  });
  return wide;
}

function mod_struct_height(sd) {
  return (sd.rows || []).length;
}

function stamp_mod_structure(tmp_c, sd, ox, oy) {
  var pal = sd.pal || {};
  var rows = sd.rows || [];
  var x0 = tmp_c.cx * CS,
    y0 = tmp_c.cy * CS;
  for (var ry = 0; ry < rows.length; ry++) {
    var wy = oy + ry;
    if (wy < y0 || wy >= y0 + CS) continue;
    var row = rows[ry];
    for (var rx = 0; rx < row.length; rx++) {
      var wx = ox + rx;
      if (wx < x0 || wx >= x0 + CS) continue;
      var sym = row[rx];
      if (sym == "$") {
        set_chunk_tile(tmp_c, wx, wy, "F");
        if (!WORLD.ground.some((tmp_g) => tmp_g.x == wx && tmp_g.y == wy)) {
          var tier = 1;
          if (sd.spawn && sd.spawn.loot) tier = clamp(Math.round(sd.spawn.loot), 1, 6);
          WORLD.ground.push({ kind: "chest", x: wx, y: wy, it: gen_item(tier) });
        }
        continue;
      }
      var ch = pal[sym];
      if (!ch || !DATA.tile_idx[ch]) continue;
      set_chunk_tile(tmp_c, wx, wy, ch);
    }
  }
}

function carve_rift(tmp_c, tmp_p) {
  var count = 0;
  with_rng(STATE.seed_text + "rift" + tmp_p.x + "_" + tmp_p.y, function () {
    count = roll(0, 2);
  });
  for (var dy = -count; dy <= count; dy++)
    for (var dx = -count; dx <= count; dx++) {
      if (dist(0, 0, dx, dy) > count) continue;
      if (count > 0 && Math.abs(dx) == count && Math.abs(dy) == count && cell_hash(tmp_p.x + dx, tmp_p.y + dy, 63) < 0.4)
        continue;
      set_chunk_tile(tmp_c, tmp_p.x + dx, tmp_p.y + dy, "P");
    }
}

function carve_lair(tmp_c, tmp_p) {
  with_rng(STATE.seed_text + "lair" + tmp_p.x + "_" + tmp_p.y, function () {
    carve_patch(tmp_c, tmp_p.x, tmp_p.y, 3, "d");
    var rooms = 2 + roll(0, 1);
    var placed = [];
    for (var idx = 0; idx < rooms * 6 && placed.length < rooms; idx++) {
      var ang = rnd() * Math.PI * 2;
      var rad = 4 + rnd() * 4;
      var rx = tmp_p.x + Math.round(Math.cos(ang) * rad);
      var ry = tmp_p.y + Math.round(Math.sin(ang) * rad);
      if (dist(rx, ry, tmp_p.x, tmp_p.y) < 4) continue;
      var dup = false;
      placed.forEach((tmp_q) => {
        if (dist(rx, ry, tmp_q[0], tmp_q[1]) < 5) dup = true;
      });
      if (dup) continue;
      placed.push([rx, ry]);
      carve_patch(tmp_c, rx, ry, 1, "d");
      carve_corridor(tmp_c, tmp_p.x, tmp_p.y, rx, ry);
    }
    placed.forEach((tmp_q, qi) => {
      if (qi > 0) return;
      if (chunk_of_x(tmp_q[0]) != tmp_c.cx || chunk_of_x(tmp_q[1]) != tmp_c.cy) return;
      if (WORLD.ground.some((tmp_g) => tmp_g.x == tmp_q[0] && tmp_g.y == tmp_q[1])) return;
      WORLD.ground.push({
        kind: "chest",
        x: tmp_q[0],
        y: tmp_q[1],
        it: gen_item(Math.max(1, tmp_p.act || STATE.act)),
      });
    });
  });
}

function carve_corridor(tmp_c, x1, y1, x2, y2) {
  var wx = x1,
    wy = y1;
  var guard = 0;
  while ((wx != x2 || wy != y2) && guard < 60) {
    guard++;
    if (wx != x2 && (wy == y2 || cell_hash(wx, wy, 65) < 0.5)) wx += sgn(x2 - wx);
    else if (wy != y2) wy += sgn(y2 - wy);
    else wx += sgn(x2 - wx);
    set_chunk_tile(tmp_c, wx, wy, "d");
    if (cell_hash(wx, wy, 66) < 0.4) set_chunk_tile(tmp_c, wx + 1, wy, "d");
  }
}

function carve_ruin(tmp_c, tmp_p) {
  with_rng(STATE.seed_text + "ruin" + tmp_p.x + "_" + tmp_p.y, function () {
    for (var dy = -2; dy <= 2; dy++)
      for (var dx = -2; dx <= 2; dx++) {
        var edge = Math.max(Math.abs(dx), Math.abs(dy));
        var ch = "X";
        if (edge == 2) {
          ch = "b";
          if (cell_hash(tmp_p.x + dx, tmp_p.y + dy, 67) < 0.3) ch = "X";
        }
        set_chunk_tile(tmp_c, tmp_p.x + dx, tmp_p.y + dy, ch);
      }
    var gap = roll(0, 3);
    var gx = tmp_p.x,
      gy = tmp_p.y;
    if (gap == 0) gy = tmp_p.y - 2;
    if (gap == 1) gy = tmp_p.y + 2;
    if (gap == 2) gx = tmp_p.x - 2;
    if (gap == 3) gx = tmp_p.x + 2;
    set_chunk_tile(tmp_c, gx, gy, "X");
    set_chunk_tile(tmp_c, gx + (gap < 2 ? roll(-1, 1) : 0), gy + (gap >= 2 ? roll(-1, 1) : 0), "X");
  });
}
