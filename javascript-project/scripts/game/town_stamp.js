function town_stamp_extras(tmp_c, sh, px, py) {
  var KEEP_CH = "RvowAMKbOHLDP";
  if (sh.block_pond) {
    for (var pk in sh.block_pond.cells) {
      var pp = pk.split(",");
      var wx2 = px + +pp[0],
        wy2 = py + +pp[1];
      var ch2 = town_local_ch(tmp_c, wx2, wy2);
      if (ch2 == null || KEEP_CH.indexOf(ch2) >= 0) continue;
      stamp_set(tmp_c, wx2, wy2, "w");
    }
  }
  var plans = town_fields_plan(sh);
  plans.forEach((tmp_f) => {
    var w2 = tmp_f.w;
    var h2 = tmp_f.h;
    if (tmp_f.rot) {
      w2 = tmp_f.h;
      h2 = tmp_f.w;
    }
    for (var j2 = 0; j2 < h2; j2++)
      for (var i2 = 0; i2 < w2; i2++) {
        var wx3 = px + tmp_f.x + i2,
          wy3 = py + tmp_f.y + j2;
        var cur = town_local_ch(tmp_c, wx3, wy3);
        if (cur == null || KEEP_CH.indexOf(cur) >= 0 || cur == "u") continue;
        if (sh.inside(tmp_f.x + i2, tmp_f.y + j2)) continue;
        var crop = "g";
        if (j2 % 2 == 0) {
          if (tmp_f.crop < 0.55) crop = "F";
          else crop = "t";
        } else if (tmp_f.crop < 0.55) crop = "s";
        stamp_set(tmp_c, wx3, wy3, crop);
      }
  });
  var gy = town_graveyard_plan(sh);
  if (gy) {
    for (var gj = 0; gj < gy.h; gj++)
      for (var gi2 = 0; gi2 < gy.w; gi2++) {
        var gx2 = px + gy.x + gi2,
          gy2 = py + gy.y + gj;
        var cur2 = town_local_ch(tmp_c, gx2, gy2);
        if (cur2 == null || KEEP_CH.indexOf(cur2) >= 0 || cur2 == "u") continue;
        if (sh.inside(gy.x + gi2, gy.y + gj)) continue;
        stamp_set(tmp_c, gx2, gy2, "r");
      }
  }
  sh.exits.forEach((e2) => {
    var perp = [-e2[1], e2[0]];
    var gate_d = null;
    for (var s3 = 1; s3 <= sh.r_max + 3; s3++) {
      if (!sh.inside(e2[0] * s3, e2[1] * s3)) {
        gate_d = s3 - 1;
        break;
      }
    }
    if (gate_d == null || gate_d < 3) return;
    [2, -2].forEach((k2) => {
      for (var out = 0; out <= 1; out++) {
        var tx = px + e2[0] * (gate_d + out) + perp[0] * k2,
          ty = py + e2[1] * (gate_d + out) + perp[1] * k2;
        var cur3 = town_local_ch(tmp_c, tx, ty);
        if (cur3 == null || cur3 == "R" || cur3 == "v" || cur3 == "w") continue;
        stamp_set(tmp_c, tx, ty, "b");
      }
    });
  });
}

function stamp_town_house(tmp_c, sx, sy, px, py, sh, sl, hn) {
  var hcx = sl.x,
    hcy = sl.y,
    hw = sl.hw,
    hh = sl.hh;
  var dist = sl.dist != null ? sl.dist : sh.district(hcx - px, hcy - py);
  var win_p = TOWN_DIST_WIN[dist];
  var wall_ch = "H";
  if (dist == 0) wall_ch = "b";
  var door = sl.door;
  var door_x = door ? door.x : hcx;
  var door_y = door ? door.y : hcy + hh;
  var door_wall = door ? door.wall : 1;
  for (var fy = -hh; fy <= hh; fy++)
    for (var fx = -hw; fx <= hw; fx++) {
      var wall = fy == -hh || fy == hh || fx == -hw || fx == hw;
      var chh = "F";
      if (wall) {
        chh = wall_ch;
        if (house_window_tile(sx, sy, hn, hw, hh, fx, fy, door_wall, win_p)) chh = "V";
      }
      stamp_set(tmp_c, hcx + fx, hcy + fy, chh);
    }
  if (!door) return;
  stamp_set(tmp_c, door_x, door_y, "D");
  stamp_set(tmp_c, hcx - hw + 1, hcy - hh + 1, "u");
  stamp_set(tmp_c, hcx + hw - 1, hcy + hh - 1, "E");
  if (hw >= 2 && hh >= 2) stamp_set(tmp_c, hcx + hw - 1, hcy - hh + 1, "u");
  var own_chunk = chunk_of_x(hcx) == tmp_c.cx && chunk_of_x(hcy) == tmp_c.cy;
  if (own_chunk && thash(sx, sy, 48, hn) < 0.4) {
    with_rng(STATE.seed_text + "home" + sx + "_" + sy + "_" + hn, function () {
      if (chance(0.5))
        WORLD.ground.push({
          kind: "gold",
          x: hcx - hw + 1,
          y: hcy - hh + 1,
          n: roll(3, 9),
        });
      else
        WORLD.ground.push({
          kind: "item",
          x: hcx - hw + 1,
          y: hcy - hh + 1,
          it: gen_item(roll(1, 2), "use"),
        });
    });
  }
  if (own_chunk && thash(sx, sy, 49, hn) < 0.65) {
    with_rng(STATE.seed_text + "pantry" + sx + "_" + sy + "_" + hn, function () {
      WORLD.ground.push({
        kind: "item",
        x: hcx - hw + 1,
        y: hcy - hh + 1,
        it: gen_food_item(pick(["g", "f", "m"])),
      });
      if (chance(0.5))
        WORLD.ground.push({
          kind: "item",
          x: hcx,
          y: hcy,
          it: gen_item(1, "use"),
        });
    });
  }
}

function stamp_box_walls(tmp_c, sx, sy, hcx, hcy, hw, hh, wall_ch, door, hn, win_p) {
  for (var fy = -hh; fy <= hh; fy++)
    for (var fx = -hw; fx <= hw; fx++) {
      var wall = fy == -hh || fy == hh || fx == -hw || fx == hw;
      var chh = "F";
      if (wall) {
        chh = wall_ch;
        if (house_window_tile(sx, sy, hn, hw, hh, fx, fy, door ? door.wall : -1, win_p)) chh = "V";
      }
      stamp_set(tmp_c, hcx + fx, hcy + fy, chh);
    }
  if (door) stamp_set(tmp_c, door.x, door.y, "D");
}

function stamp_props(tmp_c, props, hcx, hcy) {
  props.forEach((pr) => {
    stamp_set(tmp_c, hcx + pr[0], hcy + pr[1], pr[2]);
  });
}

function stamp_town_special(tmp_c, sx, sy, px, py, sh, sl, hn) {
  var hcx = sl.x,
    hcy = sl.y,
    hw = sl.hw,
    hh = sl.hh;
  var door = sl.door;
  var win_p = 0.4;
  if (sl.kind == "stall") {
    stamp_set(tmp_c, hcx - 1, hcy, "L");
    stamp_set(tmp_c, hcx + 1, hcy, "L");
    stamp_set(tmp_c, hcx, hcy, "F");
    return;
  }
  if (sl.kind == "magic_tower") {
    for (var ty = -3; ty <= 3; ty++)
      for (var tx = -3; tx <= 3; tx++) {
        var d2 = tx * tx + ty * ty;
        if (d2 > 9) continue;
        var ch2 = "F";
        if (d2 > 7) ch2 = "b";
        stamp_set(tmp_c, hcx + tx, hcy + ty, ch2);
      }
    stamp_set(tmp_c, hcx, hcy, "u");
    stamp_set(tmp_c, hcx, hcy + 3, "D");
    return;
  }
  var wall_ch = "b";
  if (sl.kind == "hall" || sl.kind == "inn" || sl.kind == "smith" || sl.kind == "shop") wall_ch = "H";
  if (sl.kind == "prison") wall_ch = "b";
  if (sl.kind == "manor" || sl.kind == "temple" || sl.kind == "library") wall_ch = "b";
  if (sl.kind == "school") wall_ch = "H";
  if (sl.kind == "barracks") wall_ch = "H";
  var props = [];
  if (sl.kind == "hall") props.push([0, -1, "u"]);
  if (sl.kind == "manor") {
    props.push([0, 0, "u"]);
    props.push([-hw + 1, -hh + 1, "E"]);
    props.push([hw - 1, hh - 1, "E"]);
    props.push([0, hh - 1, "W"]);
  }
  if (sl.kind == "smith") {
    props.push([0, 0, "u"]);
    props.push([hw - 1, hh - 1, "c"]);
  }
  if (sl.kind == "shop") {
    props.push([-hw + 1, -hh + 1, "u"]);
    props.push([0, -hh + 1, "u"]);
    props.push([hw - 1, -hh + 1, "u"]);
  }
  if (sl.kind == "inn") {
    props.push([-hw + 1, -hh + 1, "E"]);
    props.push([hw - 1, -hh + 1, "E"]);
    props.push([0, 0, "u"]);
    if (hw >= 3) props.push([-hw + 1, hh - 1, "E"]);
  }
  if (sl.kind == "prison") {
    for (var py2 = -hh + 1; py2 <= hh - 1; py2++) {
      if (py2 == 0) continue;
      stamp_set(tmp_c, hcx, hcy + py2, "L");
    }
    props.push([-1, -hh + 1, "u"]);
    props.push([1, hh - 1, "u"]);
  }
  if (sl.kind == "barracks") {
    props.push([-hw + 1, -hh + 1, "E"]);
    props.push([0, -hh + 1, "E"]);
    props.push([hw - 1, -hh + 1, "E"]);
    props.push([0, hh - 1, "u"]);
  }
  if (sl.kind == "library") {
    for (var lx2 = -hw + 1; lx2 <= hw - 1; lx2 += 2) {
      props.push([lx2, -1, "u"]);
      props.push([lx2, 1, "u"]);
    }
  }
  if (sl.kind == "temple") {
    props.push([0, -hh + 1, "c"]);
    props.push([0, hh - 1, "W"]);
    for (var bx2 = -hw + 1; bx2 <= hw - 1; bx2 += 2) {
      props.push([bx2, -1, "u"]);
    }
  }
  if (sl.kind == "school") {
    for (var sx2 = -hw + 1; sx2 <= hw - 1; sx2 += 2) {
      props.push([sx2, -1, "u"]);
      props.push([sx2, 1, "u"]);
    }
  }
  if (sl.kind == "castle") {
    var iw = hw - 2,
      ih = hh - 2;
    if (iw >= 1 && ih >= 1) {
      for (var ky = -ih; ky <= ih; ky++)
        for (var kx = -iw; kx <= iw; kx++) {
          var kw = Math.abs(kx) == iw || Math.abs(ky) == ih;
          if (!kw) continue;
          stamp_set(tmp_c, hcx + kx, hcy + ky, "b");
        }
      stamp_set(tmp_c, hcx, hcy + ih, "D");
    }
    props.push([0, -ih + 1, "u"]);
    props.push([-iw + 1, ih - 1, "E"]);
    props.push([iw - 1, ih - 1, "E"]);
  }
  stamp_box_walls(tmp_c, sx, sy, hcx, hcy, hw, hh, wall_ch, door, hn, win_p);
  stamp_props(tmp_c, props, hcx, hcy);
  var own_chunk = chunk_of_x(hcx) == tmp_c.cx && chunk_of_x(hcy) == tmp_c.cy;
  if (own_chunk && (sl.kind == "smith" || sl.kind == "shop" || sl.kind == "library")) {
    with_rng(STATE.seed_text + "spec" + sx + "_" + sy + "_" + hn, function () {
      WORLD.ground.push({
        kind: "item",
        x: hcx,
        y: hcy - 1,
        it: gen_item(roll(1, 2), pick(["use", "trinket"])),
      });
    });
  }
}

function town_bld_door_spot(sl, outside) {
  var door = sl.door;
  var bx = sl.x,
    by = sl.y;
  if (!door) return { x: bx, y: by + sl.hh + 1 };
  if (!outside) return { x: door.x, y: door.y };
  var ox = door.x - bx,
    oy = door.y - by;
  var wx = ox == 0 ? 0 : ox / Math.abs(ox);
  var wy = oy == 0 ? 0 : oy / Math.abs(oy);
  return { x: door.x + wx, y: door.y + wy };
}

function town_npc_slots(reg) {
  var sx = reg.sx,
    sy = reg.sy,
    px = reg.x,
    py = reg.y;
  var sh = town_shape(sx, sy);
  var tier = sh.tier;
  var out = [];
  var spots = town_building_spots(sx, sy, px, py);
  var by_kind = {};
  spots.forEach((sl) => {
    if (!sl.kind) return;
    if (!by_kind[sl.kind]) by_kind[sl.kind] = [];
    by_kind[sl.kind].push(sl);
  });
  TOWN_SPEC_ROLES[tier].forEach((role, idx) => {
    var bld = town_role_bld(role, by_kind);
    var pos = null;
    if (bld) pos = town_bld_door_spot(bld, role != "king" && role != "queen" && role != "maid");
    if (!pos) pos = { x: px + roll_off(sx, sy, idx, 5), y: py + roll_off(sx, sy, idx, 11) };
    out.push({
      tn: sx + "_" + sy + "_s" + idx,
      kind: "spec",
      role: role,
      x: pos.x,
      y: pos.y,
      anchor_r: role == "king" || role == "queen" ? 2 : role == "maid" ? 3 : 0,
    });
  });
  var guard_n = TOWN_TIERS[tier].guards;
  var lines = sh.road_lines;
  for (var gi = 0; gi < guard_n; gi++) {
    var line = lines[gi % lines.length];
    var cells = line.cells;
    if (!cells.length) continue;
    var mid_i = Math.floor(cells.length / 2);
    var last_i = cells.length - 1;
    var q3_i = Math.floor((mid_i + last_i) / 2);
    var mode = gi % 4;
    var patrol = [];
    if (mode == 0) patrol = [cells[mid_i], cells[last_i]];
    else if (mode == 1) patrol = [cells[q3_i], cells[last_i], cells[mid_i]];
    else if (mode == 2) patrol = [cells[last_i], gate_spot(px, py, line, last_i, 3), gate_spot(px, py, line, last_i, 6)];
    else patrol = [cells[q3_i], gate_spot(px, py, line, last_i, 2), cells[mid_i]];
    var wp = patrol.map((cl) => {
      return { x: px + cl.x, y: py + cl.y };
    });
    var shift = "day";
    if (gi % 3 == 2) shift = "night";
    out.push({
      tn: sx + "_" + sy + "_g" + gi,
      kind: "guard",
      role: "guard",
      x: wp[gi % wp.length].x,
      y: wp[gi % wp.length].y,
      patrol: wp,
      shift: shift,
    });
  }
  var vcount = TOWN_TIERS[tier].folks;
  for (var vi = 0; vi < vcount; vi++) {
    var ang = thash(sx, sy, 52, vi) * Math.PI * 2;
    var vfr = 0.4 + 0.55 * thash(sx, sy, 53, vi);
    var vr = sh.r_max * vfr;
    var vx = px + Math.round(Math.cos(ang) * vr),
      vy = py + Math.round(Math.sin(ang) * vr);
    if (!sh.inside(vx - px, vy - py)) continue;
    out.push({
      tn: sx + "_" + sy + "_v" + vi,
      kind: "villager",
      role: "traveler",
      x: vx,
      y: vy,
    });
  }
  return out;
}

function gate_spot(px, py, line, last_i, extra) {
  var dir = line.dir;
  var base = line.cells[last_i];
  return { x: base.x + dir[0] * extra, y: base.y + dir[1] * extra };
}

function roll_off(sx, sy, idx, salt) {
  return Math.round(thash(sx, sy, 54, salt * 8 + idx) * 6) - 3;
}

function town_role_bld(role, by_kind) {
  var want = null;
  if (role == "smith") want = "smith";
  if (role == "librarian") want = "library";
  if (role == "priest") want = "temple";
  if (role == "teacher") want = "school";
  if (role == "king" || role == "queen" || role == "maid") want = "castle";
  if (role == "captain") want = "barracks";
  if (role == "elder") want = "hall";
  if (role == "merch") want = "shop";
  if (role == "heal") want = "inn";
  if (role == "grocer") {
    if (by_kind["stall"] && by_kind["stall"].length) return by_kind["stall"][0];
    var shops = by_kind["shop"] || [];
    if (shops.length > 1) return shops[1];
    return null;
  }
  if (!want || !by_kind[want]) return null;
  return by_kind[want][0];
}

function town_npc_make(reg, slot) {
  var tmp_n;
  if (slot.kind == "spec") {
    tmp_n = gen_npc(slot.role, slot.x, slot.y);
    tmp_n.anchor = { x: slot.x, y: slot.y };
    tmp_n.wander = 1;
    tmp_n.spec = 1;
    if (slot.anchor_r) tmp_n.anchor_r = slot.anchor_r;
  } else if (slot.kind == "guard") {
    tmp_n = gen_npc("guard", slot.x, slot.y);
    tmp_n.wander = 1;
    tmp_n.anchor = { x: slot.x, y: slot.y };
    tmp_n.patrol = slot.patrol;
    tmp_n.shift = slot.shift;
    tmp_n.pat_i = 0;
    tmp_n.anchor_r = 14;
  } else {
    tmp_n = gen_npc_wander(slot.role, slot.x, slot.y);
    if (slot.kind == "villager") {
      tmp_n.fac = "town";
      var hspot = town_house_claim(reg, tmp_n);
      if (hspot) {
        tmp_n.house = { x: hspot.x, y: hspot.y, hw: hspot.hw, hh: hspot.hh };
        tmp_n.anchor = { x: hspot.x, y: hspot.y };
        tmp_n.anchor_r = 9;
      }
    }
  }
  tmp_n.tn = slot.tn;
  return tmp_n;
}

function town_house_claim(reg, npc_ent) {
  if (!STATE || !reg) return null;
  var spots = town_building_spots(reg.sx, reg.sy, reg.x, reg.y);
  var houses = spots.filter((sl) => !sl.kind);
  if (!houses.length) return null;
  STATE.house_claims = STATE.house_claims || {};
  var prefix = reg.sx + "_" + reg.sy + "_";
  var own_key = null;
  Object.keys(STATE.house_claims).forEach((hk) => {
    if (own_key || hk.indexOf(prefix) != 0) return;
    var rec = STATE.house_claims[hk];
    if (rec && npc_ent.tn && rec.tn == npc_ent.tn) own_key = hk;
  });
  if (own_key) {
    var bits = own_key.slice(prefix.length).split(",");
    var own_x = +bits[0],
      own_y = +bits[1];
    var mine = null;
    houses.forEach((sl) => {
      if (!mine && sl.x == own_x && sl.y == own_y) mine = sl;
    });
    if (mine) {
      STATE.house_claims[own_key] = { id: npc_ent.id, tn: npc_ent.tn || "" };
      return mine;
    }
  }
  var taken = {};
  Object.keys(STATE.house_claims).forEach((hk) => {
    if (hk.indexOf(prefix) != 0) return;
    var rec = STATE.house_claims[hk];
    if (rec && rec.id && rec.id != npc_ent.id && rec.tn != npc_ent.tn && npc_by_tn(rec.tn)) taken[hk.slice(prefix.length)] = 1;
  });
  var free = houses.filter((sl) => !taken[sl.x + "," + sl.y]);
  var pick_from = free.length ? free : houses;
  var sl = pick_from[hash("hs" + npc_ent.id) % pick_from.length];
  STATE.house_claims[prefix + sl.x + "," + sl.y] = { id: npc_ent.id, tn: npc_ent.tn || "" };
  return sl;
}

function town_beds(reg) {
  var spots = town_building_spots(reg.sx, reg.sy, reg.x, reg.y);
  var beds = 0;
  spots.forEach((sl) => {
    if (!sl.kind) beds += 2;
    else if (sl.kind == "inn") beds += 3;
    else if (sl.kind == "barracks") beds += 3;
    else if (sl.kind == "castle") beds += 4;
    else if (sl.kind == "manor") beds += 2;
  });
  return beds + reg.tier * 4;
}
