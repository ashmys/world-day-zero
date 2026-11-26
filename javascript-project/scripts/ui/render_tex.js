var TEX_WALL_FAM = "bVHLO";

function tex_shade(col, tmp_f) {
  var pa = parseInt(col.slice(1), 16);
  var clamped = Math.round(clamp(((pa >> 16) & 255) * tmp_f, 0, 255)),
    clamped_2 = Math.round(clamp(((pa >> 8) & 255) * tmp_f, 0, 255)),
    clamped_3 = Math.round(clamp((pa & 255) * tmp_f, 0, 255));
  return "#" + ((1 << 24) + (clamped << 16) + (clamped_2 << 8) + clamped_3).toString(16).slice(1);
}

function tex_speckle(c2, px, py, ts, col, npc_ent, salt, size_mul) {
  var sm = size_mul || 0.14;
  for (var idx = 0; idx < npc_ent; idx++) {
    var fx = cell_hash(px, py, salt + idx * 11),
      fy = cell_hash(px, py, salt + idx * 13);
    var sw = Math.max(1, Math.round(ts * sm));
    c2.fillStyle = col;
    c2.fillRect(
      px + Math.round(fx * (ts - sw)),
      py + Math.round(fy * (ts - sw)),
      sw,
      Math.max(1, Math.round(sw * 0.7)),
    );
  }
}

function tex_waves(c2, px, py, ts, col, rows) {
  c2.strokeStyle = col;
  c2.lineWidth = Math.max(1, Math.round(ts * 0.07));
  for (var idx = 0; idx < rows; idx++) {
    var fy = py + ts * (0.25 + 0.5 * (idx / Math.max(1, rows - 1)));
    var fx = px + ts * (0.12 + 0.3 * cell_hash(px, py, 300 + idx));
    var len = ts * (0.3 + 0.25 * cell_hash(px, py, 310 + idx));
    c2.beginPath();
    c2.moveTo(fx, fy);
    c2.quadraticCurveTo(fx + len / 2, fy - ts * 0.08, fx + len, fy);
    c2.stroke();
  }
}

function tex_bricks(c2, px, py, ts, base, rows) {
  var mh = ts / rows;
  c2.strokeStyle = tex_shade(base, 0.8);
  c2.lineWidth = 1;
  for (var tmp_r = 1; tmp_r < rows; tmp_r++) {
    var fy = Math.round(py + tmp_r * mh) + 0.5;
    c2.beginPath();
    c2.moveTo(px + 1, fy);
    c2.lineTo(px + ts - 1, fy);
    c2.stroke();
  }
  for (var r2 = 0; r2 < rows; r2++) {
    var off = r2 % 2 ? 0.25 : 0.75;
    var fx = Math.round(px + ts * off) + 0.5;
    c2.beginPath();
    c2.moveTo(fx, py + r2 * mh + 1);
    c2.lineTo(fx, py + (r2 + 1) * mh - 1);
    c2.stroke();
  }
}

function tile_char_at(wx, wy) {
  if (typeof WORLD == "undefined" || !WORLD.chunks) return "";
  var cx = chunk_of_x(wx),
    cy = chunk_of_x(wy);
  var chunk = WORLD.chunks[chunk_key(cx, cy)];
  if (!chunk) return "";
  var lx = wx - cx * CS,
    ly = wy - cy * CS;
  if (lx < 0 || ly < 0 || lx >= CS || ly >= CS) return "";
  return chunk.t[ly * CS + lx] || "";
}

function tex_open_mask(wx, wy, ch) {
  var count = 0;
  if (TEX_WALL_FAM.indexOf(tile_char_at(wx, wy - 1)) < 0) count |= 1;
  if (TEX_WALL_FAM.indexOf(tile_char_at(wx + 1, wy)) < 0) count |= 2;
  if (TEX_WALL_FAM.indexOf(tile_char_at(wx, wy + 1)) < 0) count |= 4;
  if (TEX_WALL_FAM.indexOf(tile_char_at(wx - 1, wy)) < 0) count |= 8;
  return count;
}

function tex_wall_top(c2, px, py, ts, base, open) {
  c2.fillStyle = base;
  c2.fillRect(px, py, ts, ts);
  tex_speckle(c2, px, py, ts, tex_shade(base, 1.1), 2, 1380, 0.12);
  tex_speckle(c2, px, py, ts, tex_shade(base, 0.88), 2, 1420, 0.12);
  if (ts >= 12) tex_bricks(c2, px, py, ts, base, 2);
  var bev = Math.max(1, Math.round(ts * 0.14));
  if (open & 1) {
    c2.fillStyle = tex_shade(base, 1.24);
    c2.fillRect(px, py, ts, bev);
  }
  if (open & 8) {
    c2.fillStyle = tex_shade(base, 1.14);
    c2.fillRect(px, py, bev, ts);
  }
  if (open & 4) {
    c2.fillStyle = tex_shade(base, 0.68);
    c2.fillRect(px, py + ts - bev, ts, bev);
  }
  if (open & 2) {
    c2.fillStyle = tex_shade(base, 0.76);
    c2.fillRect(px + ts - bev, py, bev, ts);
  }
  if (open & 1 && open & 8) {
    c2.fillStyle = tex_shade(base, 1.32);
    c2.fillRect(px, py, bev, Math.max(1, Math.round(bev * 0.6)));
  }
  if (open & 4 && open & 2) {
    c2.fillStyle = tex_shade(base, 0.6);
    c2.fillRect(px + ts - bev, py + ts - bev, bev, bev);
  }
}

function tex_window_top(c2, px, py, ts, base, open) {
  tex_wall_top(c2, px, py, ts, base, open);
  var wv = Math.max(2, Math.round(ts * 0.34));
  var fx = px + Math.round((ts - wv) / 2),
    fy = py + Math.round((ts - wv) / 2);
  c2.fillStyle = tex_shade(base, 0.5);
  c2.fillRect(fx - 1, fy - 1, wv + 2, wv + 2);
  c2.fillStyle = "rgba(150,195,235,0.72)";
  c2.fillRect(fx, fy, wv, wv);
  c2.fillStyle = "rgba(255,255,255,0.3)";
  c2.fillRect(fx, fy, wv, Math.max(1, Math.round(wv * 0.3)));
}

function tex_low_wall(c2, px, py, ts, base, open) {
  c2.fillStyle = tex_shade(base, 0.9);
  c2.fillRect(px, py, ts, ts);
  tex_speckle(c2, px, py, ts, tex_shade(base, 0.78), 2, 1460, 0.14);
  var ins = Math.max(2, Math.round(ts * 0.22));
  var cN = !(open & 1),
    cE = !(open & 2),
    cS = !(open & 4),
    cW = !(open & 8);
  var horiz = cE || cW,
    vert = cN || cS;
  var x0 = cW ? px : px + ins,
    x1 = cE ? px + ts : px + ts - ins;
  var y0 = cN ? py : py + ins,
    y1 = cS ? py + ts : py + ts - ins;
  if (horiz && vert) {
    var bh = Math.max(2, Math.round(ts * 0.44));
    var mid = py + Math.round(ts / 2);
    y0 = mid - Math.round(bh / 2);
    y1 = mid + Math.round(bh / 2);
  } else if (horiz) {
    var hh2 = Math.max(2, Math.round(ts * 0.42));
    var midy = py + Math.round(ts / 2);
    y0 = midy - Math.round(hh2 / 2);
    y1 = midy + Math.round(hh2 / 2);
  } else if (vert) {
    var vw2 = Math.max(2, Math.round(ts * 0.42));
    var midx = px + Math.round(ts / 2);
    x0 = midx - Math.round(vw2 / 2);
    x1 = midx + Math.round(vw2 / 2);
  } else {
    x0 = px;
    x1 = px + ts;
    y0 = py;
    y1 = py + ts;
  }
  var bw = Math.max(2, x1 - x0),
    bh2 = Math.max(2, y1 - y0);
  c2.fillStyle = tex_shade(base, 0.6);
  c2.fillRect(x0 + 1, y0 + 1, bw, bh2);
  c2.fillStyle = base;
  c2.fillRect(x0, y0, bw, bh2);
  c2.fillStyle = tex_shade(base, 1.3);
  c2.fillRect(x0, y0, bw, Math.max(1, Math.round(ts * 0.1)));
  if (ts >= 14 && bh2 >= ts * 0.4) {
    c2.strokeStyle = tex_shade(base, 0.78);
    c2.lineWidth = 1;
    var rows = 2;
    for (var tmp_r = 1; tmp_r < rows; tmp_r++) {
      var fy = Math.round(y0 + (tmp_r * bh2) / rows) + 0.5;
      c2.beginPath();
      c2.moveTo(x0 + 1, fy);
      c2.lineTo(x1 - 1, fy);
      c2.stroke();
    }
  }
}

function tex_rocky(c2, px, py, ts, base, npc_ent, salt) {
  c2.fillStyle = base;
  c2.fillRect(px, py, ts, ts);
  for (var idx = 0; idx < npc_ent; idx++) {
    var fx = cell_hash(px, py, salt + idx * 5),
      fy = cell_hash(px, py, salt + idx * 9);
    var fw = ts * (0.3 + 0.3 * cell_hash(px, py, salt + idx * 15));
    var fh = ts * (0.2 + 0.25 * cell_hash(px, py, salt + idx * 21));
    var col = tex_shade(base, idx % 2 ? 1.22 : 0.8);
    c2.fillStyle = col;
    c2.beginPath();
    c2.moveTo(px + fx * ts, py + fy * ts);
    c2.lineTo(px + fx * ts + fw, py + fy * ts + fh * 0.4);
    c2.lineTo(px + fx * ts + fw * 0.5, py + fy * ts + fh);
    c2.closePath();
    c2.fill();
  }
}

function tex_hollow_wall(c2, px, py, ts, base, open) {
  c2.fillStyle = tex_shade(base, 0.82);
  c2.fillRect(px, py, ts, ts);
  var th = Math.max(2, Math.round(ts * 0.18));
  c2.fillStyle = tex_shade(base, 1.18);
  c2.fillRect(px, py, ts, th);
  c2.fillRect(px, py, th, ts);
  c2.fillRect(px + ts - th, py, th, ts);
  c2.fillRect(px, py + ts - th, ts, th);
  var mid = Math.max(1, Math.round(th * 0.5));
  c2.fillRect(px + Math.round(ts / 2) - mid, py + th, mid * 2, ts - th * 2);
  c2.fillStyle = tex_shade(base, 0.6);
  if (ts >= 12) {
    c2.fillRect(px + th + 1, py + th + 1, ts - th * 2 - 2, 1);
    c2.fillRect(px + th + 1, py + ts - th - 2, ts - th * 2 - 2, 1);
  }
  c2.fillStyle = "rgba(7,8,11,0.42)";
  c2.fillRect(px + th + mid * 2, py + th, ts - th * 2 - mid * 2, Math.round(ts * 0.3));
  c2.fillRect(px + th + mid * 2, py + ts - th - Math.round(ts * 0.22), ts - th * 2 - mid * 2, Math.round(ts * 0.22));
  var bev = Math.max(1, Math.round(ts * 0.14));
  if (open & 1) {
    c2.fillStyle = tex_shade(base, 1.24);
    c2.fillRect(px, py, ts, bev);
  }
  if (open & 4) {
    c2.fillStyle = tex_shade(base, 0.68);
    c2.fillRect(px, py + ts - bev, ts, bev);
  }
}

function tex_door_closed(c2, px, py, ts, base) {
  c2.fillStyle = tex_shade(base, 1.12);
  c2.fillRect(px, py, ts, ts);
  var inset = Math.max(1, Math.round(ts * 0.08));
  c2.fillStyle = tex_shade(base, 0.86);
  c2.fillRect(px + inset, py + inset, ts - inset * 2, ts - inset * 2);
  c2.fillStyle = tex_shade(base, 1.22);
  var plank_n = 3;
  for (var p_idx = 0; p_idx < plank_n; p_idx++) {
    var plank_w = (ts - inset * 2) / plank_n;
    c2.fillRect(px + inset + Math.round(p_idx * plank_w), py + inset, Math.max(1, Math.round(plank_w) - 1), ts - inset * 2);
  }
  c2.strokeStyle = tex_shade(base, 0.55);
  c2.lineWidth = Math.max(1, Math.round(ts * 0.07));
  c2.strokeRect(px + inset + 0.5, py + inset + 0.5, ts - inset * 2 - 1, ts - inset * 2 - 1);
  c2.fillStyle = "#ffd76b";
  c2.fillRect(px + Math.round(ts * 0.78), py + Math.round(ts * 0.46), Math.max(1, ts * 0.12), Math.max(1, ts * 0.12));
}

function tex_well(c2, px, py, ts) {
  c2.fillStyle = "#5a5a62";
  c2.fillRect(px, py, ts, ts);
  var tmp_m = Math.max(2, Math.round(ts * 0.16));
  c2.fillStyle = "#6a6a72";
  c2.fillRect(px + tmp_m * 0.5, py + tmp_m * 0.5, ts - tmp_m, ts - tmp_m);
  c2.fillStyle = "#233a4d";
  c2.fillRect(px + tmp_m, py + tmp_m, ts - tmp_m * 2, ts - tmp_m * 2);
  c2.fillStyle = "rgba(150,195,235,0.5)";
  c2.fillRect(px + tmp_m + 1, py + tmp_m + Math.round((ts - tmp_m * 2) * 0.4), ts - tmp_m * 2 - 2, Math.max(1, Math.round(ts * 0.08)));
  if (ts >= 14) {
    c2.strokeStyle = "#7d7d86";
    c2.lineWidth = Math.max(1, Math.round(ts * 0.07));
    c2.beginPath();
    c2.moveTo(px + ts * 0.2, py + tmp_m);
    c2.lineTo(px + ts * 0.2, py + ts * 0.12);
    c2.lineTo(px + ts * 0.8, py + ts * 0.12);
    c2.lineTo(px + ts * 0.8, py + tmp_m);
    c2.stroke();
  }
}

function tile_tex(c2, ch, wx, wy, px, py, ts, tmp_t) {
  var base = tmp_t.col || "#333";
  if (ch == "b" || ch == "H") {
    tex_wall_top(c2, px, py, ts, base, tex_open_mask(wx, wy, ch));
    return;
  }
  if (ch == "V") {
    tex_window_top(c2, px, py, ts, base, tex_open_mask(wx, wy, ch));
    return;
  }
  if (ch == "L") {
    tex_low_wall(c2, px, py, ts, base, tex_open_mask(wx, wy, ch));
    return;
  }
  if (ch == "O") {
    tex_hollow_wall(c2, px, py, ts, base, tex_open_mask(wx, wy, ch));
    return;
  }
  if (ch == "W") {
    tex_well(c2, px, py, ts);
    return;
  }
  if (ch == "M") {
    tex_rocky(c2, px, py, ts, base, 2, 400);
    return;
  }
  if (ch == "k") {
    tex_rocky(c2, px, py, ts, base, 3, 430);
    return;
  }
  c2.fillStyle = base;
  c2.fillRect(px, py, ts, ts);
  if (ts < 10) return;
  if (ch == "o") {
    tex_waves(c2, px, py, ts, tex_shade(base, 1.5), 2);
    return;
  }
  if (ch == "w" || ch == "v") {
    tex_waves(c2, px, py, ts, tex_shade(base, 1.45), 3);
    return;
  }
  if (ch == "R") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.18), 3, 500);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.82), 2, 560);
    return;
  }
  if (ch == "t") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.15), 3, 610);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.85), 2, 660);
    return;
  }
  if (ch == "F") {
    c2.strokeStyle = tex_shade(base, 0.8);
    c2.lineWidth = 1;
    c2.beginPath();
    c2.moveTo(px, py + Math.round(ts / 2) + 0.5);
    c2.lineTo(px + ts, py + Math.round(ts / 2) + 0.5);
    c2.stroke();
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.12), 2, 700);
    return;
  }
  if (ch == "D") {
    if (typeof door_closed_at == "function" && door_closed_at(wx, wy)) {
      tex_door_closed(c2, px, py, ts, base);
      return;
    }
    c2.fillStyle = tex_shade(base, 0.9);
    c2.fillRect(px, py, ts, ts);
    c2.strokeStyle = tex_shade(base, 0.62);
    c2.lineWidth = Math.max(1, Math.round(ts * 0.09));
    c2.strokeRect(px + Math.round(ts * 0.09) + 0.5, py + Math.round(ts * 0.09) + 0.5, ts - Math.round(ts * 0.18) - 1, ts - Math.round(ts * 0.18) - 1);
    c2.fillStyle = "#ffd76b";
    c2.fillRect(px + Math.round(ts * 0.72), py + Math.round(ts * 0.45), Math.max(1, ts * 0.1), Math.max(1, ts * 0.1));
    return;
  }
  if (ch == "g") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.16), 2, 750, 0.07);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.88), 1, 790, 0.06);
    return;
  }
  if (ch == "f") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.7), 3, 820, 0.24);
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.2), 2, 860, 0.12);
    return;
  }
  if (ch == "s") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.12), 3, 890, 0.09);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.9), 2, 920, 0.09);
    return;
  }
  if (ch == "h") {
    c2.strokeStyle = tex_shade(base, 1.3);
    c2.lineWidth = 1;
    c2.beginPath();
    c2.arc(px + ts * 0.5, py + ts * 0.85, ts * 0.38, Math.PI * 1.15, Math.PI * 1.85);
    c2.stroke();
    return;
  }
  if (ch == "n") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.12), 2, 950, 0.1);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.88), 2, 970, 0.1);
    return;
  }
  if (ch == "a") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.4), 2, 990, 0.1);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.72), 3, 1010, 0.16);
    return;
  }
  if (ch == "m") {
    c2.fillStyle = tex_shade(base, 1.35);
    c2.fillRect(px + Math.round(ts * 0.2), py + Math.round(ts * 0.55), Math.round(ts * 0.4), Math.max(1, Math.round(ts * 0.1)));
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.8), 2, 1050, 0.12);
    return;
  }
  if (ch == "r") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.3), 2, 1080, 0.2);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.75), 2, 1110, 0.16);
    return;
  }
  if (ch == "X") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.3), 2, 1085, 0.2);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.72), 2, 1115, 0.18);
    c2.strokeStyle = tex_shade(base, 0.55);
    c2.lineWidth = 1;
    c2.beginPath();
    c2.moveTo(px + ts * 0.24, py + ts * 0.3);
    c2.lineTo(px + ts * 0.44, py + ts * 0.5);
    c2.lineTo(px + ts * 0.32, py + ts * 0.74);
    c2.stroke();
    c2.beginPath();
    c2.moveTo(px + ts * 0.62, py + ts * 0.24);
    c2.lineTo(px + ts * 0.72, py + ts * 0.52);
    c2.stroke();
    return;
  }
  if (ch == "d") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.7), 2, 1140, 0.14);
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.5), 1, 1170, 0.1);
    return;
  }
  if (ch == "p") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.18), 2, 1200);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.85), 2, 1230);
    return;
  }
  if (ch == "P") {
    tex_speckle(c2, px, py, ts, "#c39ae0", 2, 1260, 0.1);
    tex_speckle(c2, px, py, ts, tex_shade(base, 0.65), 2, 1290, 0.2);
    return;
  }
  if (ch == "E") {
    c2.fillStyle = "#7a4a2e";
    c2.fillRect(px + 1, py + 1, ts - 2, ts - 2);
    c2.fillStyle = "#c9b28a";
    c2.fillRect(px + Math.round(ts * 0.14), py + Math.round(ts * 0.14), ts - Math.round(ts * 0.28), ts - Math.round(ts * 0.28));
    c2.fillStyle = "#8a6a42";
    c2.fillRect(px + Math.round(ts * 0.14), py + Math.round(ts * 0.14), ts - Math.round(ts * 0.28), Math.round(ts * 0.24));
    c2.fillStyle = "#a8956e";
    c2.fillRect(px + Math.round(ts * 0.14), py + Math.round(ts * 0.52), ts - Math.round(ts * 0.28), Math.max(1, Math.round(ts * 0.1)));
    return;
  }
  if (ch == "u") {
    tex_speckle(c2, px, py, ts, tex_shade(base, 1.2), 2, 1320, 0.18);
    return;
  }
}
