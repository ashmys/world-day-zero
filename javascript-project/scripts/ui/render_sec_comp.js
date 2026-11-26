var SEC_COMP = null;
var SEC_COMP_EPOCH = 0;
var SEC_SHIFT_MAX = 64;
var SEC_FLAG_MAP = new Map();
var SEC_FLAG_SEEN = 2;
var SEC_FLAG_ROUGH = 1;
var PREVIEW_QUEUE = [];
var PREVIEW_QUEUED = {};
var PREVIEW_PUMPING = false;
var REGION_SEC_ID = {};
var REGION_SEC_ID_ORDER = [];
var REGION_SEC_ID_RUN = "";

function sec_view_new() {
  return { cv: null, ctx: null, key: "", base: "", cam: { x: 0, y: 0 }, vw: 0, vh: 0, dpr: 1, zoom: 0, seen_regs: {}, town_px: [] };
}

function sec_comp_dirty() {
  SEC_COMP_EPOCH++;
}

function sec_comp_reset() {
  sec_view_reset(SEC_COMP);
}

function sec_view_reset(V) {
  V.cv = null;
  V.ctx = null;
  V.key = "";
  V.base = "";
  V.seen_regs = {};
  V.town_px = [];
  preview_queue_reset();
}

function sec_view_base_key(zoom, vw, vh) {
  return STATE.seed_text + "|" + STATE.flavor_key + "|" + WORLD.z + "|" + zoom + "|" + vw + "|" + vh + "|" + FOG_EPOCH + "|" + SEC_COMP_EPOCH + "|" + (WORLD.all_seen ? 1 : 0);
}

function sec_comp_full_key(base, qx, qy) {
  return base + "|" + qx + "|" + qy;
}

function sec_comp_qcam(zoom) {
  return {
    x: Math.round(REN.cam.x * zoom) / zoom,
    y: Math.round(REN.cam.y * zoom) / zoom,
  };
}

function sec_view_qcam(zoom, cam_x, cam_y) {
  return {
    x: Math.round(cam_x * zoom) / zoom,
    y: Math.round(cam_y * zoom) / zoom,
  };
}

function sec_comp_get(zoom, vw, vh) {
  return sec_view_get(SEC_COMP, zoom, vw, vh, REN.dpr || 1, sec_comp_qcam(zoom));
}

function sec_view_get(V, zoom, vw, vh, dpr, qcam) {
  if (typeof document == "undefined" || !document.createElement) return null;
  var base = sec_view_base_key(zoom, vw, vh);
  if (V.cv && V.base == base) {
    var dxs = Math.round((V.cam.x - qcam.x) * zoom);
    var dys = Math.round((V.cam.y - qcam.y) * zoom);
    if (dxs == 0 && dys == 0) {
      V.key = sec_comp_full_key(base, qcam.x, qcam.y);
      return V;
    }
    if (Math.abs(dxs) <= SEC_SHIFT_MAX && Math.abs(dys) <= SEC_SHIFT_MAX) {
      sec_view_shift(V, dxs, dys, qcam);
      V.key = sec_comp_full_key(base, qcam.x, qcam.y);
      return V;
    }
  }
  sec_view_rebuild(V, zoom, vw, vh, dpr, base, qcam);
  return V;
}

function sec_view_shift(V, dxs, dys, qcam) {
  var dpr = V.dpr || 1;
  var c2 = V.ctx;
  c2.setTransform(1, 0, 0, 1, 0, 0);
  c2.drawImage(V.cv, dxs * dpr, dys * dpr);
  c2.setTransform(dpr, 0, 0, dpr, 0, 0);
  c2.fillStyle = "#07080b";
  if (dxs > 0) c2.fillRect(0, 0, dxs, V.vh);
  else if (dxs < 0) c2.fillRect(V.vw + dxs, 0, -dxs, V.vh);
  if (dys > 0) c2.fillRect(0, 0, V.vw, dys);
  else if (dys < 0) c2.fillRect(0, V.vh + dys, V.vw, -dys);
  V.cam = { x: qcam.x, y: qcam.y };
  if (dxs > 0) sec_view_strip(V, 0, 0, dxs, V.vh);
  else if (dxs < 0) sec_view_strip(V, V.vw + dxs, 0, V.vw, V.vh);
  if (dys > 0) sec_view_strip(V, 0, 0, V.vw, dys);
  else if (dys < 0) sec_view_strip(V, 0, V.vh + dys, V.vw, V.vh);
}

function sec_view_strip(V, rx0, ry0, rx1, ry1) {
  var c2 = V.ctx;
  c2.fillStyle = "#07080b";
  c2.fillRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
  sec_comp_paint(V, c2, V.zoom, V.vw, V.vh, V.cam.x, V.cam.y, rx0, ry0, rx1, ry1, false);
}

function sec_view_rebuild(V, zoom, vw, vh, dpr, base, qcam) {
  if (!V.cv || V.vw != vw || V.vh != vh || V.dpr != dpr) {
    V.cv = document.createElement("canvas");
    V.cv.width = Math.max(1, Math.round(vw * dpr));
    V.cv.height = Math.max(1, Math.round(vh * dpr));
    V.ctx = V.cv.getContext("2d");
    V.vw = vw;
    V.vh = vh;
    V.dpr = dpr;
  }
  var c2 = V.ctx;
  c2.setTransform(dpr, 0, 0, dpr, 0, 0);
  c2.fillStyle = "#07080b";
  c2.fillRect(0, 0, vw, vh);
  V.zoom = zoom;
  V.cam = { x: qcam.x, y: qcam.y };
  V.base = base;
  V.key = sec_comp_full_key(base, qcam.x, qcam.y);
  V.seen_regs = {};
  sec_comp_paint(V, c2, zoom, vw, vh, qcam.x, qcam.y, 0, 0, vw, vh, true);
}

function sec_comp_cell_paint(c2, sx, sy, px, py, ts, with_grid) {
  var seen = sector_seen(sx, sy);
  var painted = false;
  if (seen) {
    var cv = sec_preview_cached(sx, sy);
    if (cv) {
      sector_blit(c2, cv, px, py, ts);
      painted = true;
    } else {
      var stale = sec_preview_stale_ok(sx, sy);
      var rcv = WORLD.z >= 1 ? null : LOD_CANVAS[lod_key(sx, sy, 2)];
      if (!stale && !rcv && SEC_SYNC_ROUGH.n > 0 && WORLD.z < 1) {
        SEC_SYNC_ROUGH.n--;
        rcv = lod_build(sx, sy, 2);
      }
      if (stale || rcv) {
        c2.globalAlpha = stale ? 1 : SEC_ROUGH_ALPHA;
        sector_blit(c2, stale || rcv, px, py, ts);
        c2.globalAlpha = 1;
        painted = true;
      } else {
        c2.fillStyle = "#0d1016";
        c2.fillRect(Math.round(px), Math.round(py), sec_ts_px(ts) + 1, sec_ts_px(ts) + 1);
      }
      preview_queue_add(sx, sy);
    }
  } else {
    var rough = sector_rough_known(sx, sy);
    if (rough) {
      var rcv2 = lod_canvas(sx, sy, 2);
      if (rcv2) {
        c2.globalAlpha = SEC_ROUGH_ALPHA;
        sector_blit(c2, rcv2, px, py, ts);
        c2.globalAlpha = 1;
        painted = true;
      }
    }
  }
  if (with_grid) {
    var show_grid = false;
    if (seen) show_grid = ts >= 22;
    else if (ts >= 8 && !painted) show_grid = true;
    if (show_grid) {
      c2.strokeStyle = seen ? "rgba(240,242,234,0.08)" : "rgba(240,242,234,0.05)";
      c2.lineWidth = 1;
      c2.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
    }
  }
}

function sec_comp_paint(V, c2, zoom, vw, vh, cam_x, cam_y, rx0, ry0, rx1, ry1, acc_regs) {
  var ts = zoom * TSEC;
  var sx0 = Math.floor((cam_x + (rx0 - vw / 2) / zoom) / TSEC),
    sx1 = Math.ceil((cam_x + (rx1 - vw / 2) / zoom) / TSEC);
  var sy0 = Math.floor((cam_y + (ry0 - vh / 2) / zoom) / TSEC),
    sy1 = Math.ceil((cam_y + (ry1 - vh / 2) / zoom) / TSEC);
  var grid_a = [];
  var grid_b = [];
  var seen_cells = [];
  var rough_cells = [];
  SEC_FLAG_MAP.clear();
  for (var sy = sy0; sy <= sy1; sy++)
    for (var sx = sx0; sx <= sx1; sx++) {
      var px = Math.round((sx * TSEC - cam_x) * zoom + vw / 2),
        py = Math.round((sy * TSEC - cam_y) * zoom + vh / 2);
      if (px > rx1 || py > ry1 || px + ts < rx0 || py + ts < ry0) continue;
      var seen = sector_seen(sx, sy);
      if (seen) {
        SEC_FLAG_MAP.set(sx + "," + sy, SEC_FLAG_SEEN);
        seen_cells.push(sx, sy, px, py);
        if (ts >= 22) grid_b.push(px, py);
        if (acc_regs) {
          var mid = sx * TSEC + TSEC / 2,
            midy = sy * TSEC + TSEC / 2;
          var reg_id = region_at(mid, midy).id;
          var racc = V.seen_regs[reg_id];
          if (!racc) {
            racc = { x: 0, y: 0, n: 0 };
            V.seen_regs[reg_id] = racc;
          }
          racc.x += mid;
          racc.y += midy;
          racc.n++;
        }
      } else {
        var rough = sector_rough_known(sx, sy);
        SEC_FLAG_MAP.set(sx + "," + sy, rough ? SEC_FLAG_ROUGH : 0);
        if (rough) rough_cells.push(sx, sy, px, py);
        if (ts >= 8 && ts < 22) grid_a.push(px, py);
      }
    }
  if (grid_a.length && ts < 22 && rx1 - rx0 >= ts && ry1 - ry0 >= ts) {
    c2.strokeStyle = "rgba(240,242,234,0.05)";
    c2.lineWidth = 1;
    c2.beginPath();
    var gx0 = Math.floor((cam_x + (rx0 - vw / 2) / zoom) / TSEC) + 1,
      gx1 = Math.floor((cam_x + (rx1 - vw / 2) / zoom) / TSEC);
    var gy0 = Math.floor((cam_y + (ry0 - vh / 2) / zoom) / TSEC) + 1,
      gy1 = Math.floor((cam_y + (ry1 - vh / 2) / zoom) / TSEC);
    for (var gv = gx0; gv <= gx1; gv++) {
      var vx = Math.round((gv * TSEC - cam_x) * zoom + vw / 2) + 0.5;
      c2.moveTo(vx, ry0);
      c2.lineTo(vx, ry1);
    }
    for (var gh = gy0; gh <= gy1; gh++) {
      var hy = Math.round((gh * TSEC - cam_y) * zoom + vh / 2) + 0.5;
      c2.moveTo(rx0, hy);
      c2.lineTo(rx1, hy);
    }
    c2.stroke();
  } else if (grid_a.length) {
    c2.strokeStyle = "rgba(240,242,234,0.05)";
    c2.lineWidth = 1;
    c2.beginPath();
    for (var ga = 0; ga < grid_a.length; ga += 2) c2.rect(grid_a[ga] + 0.5, grid_a[ga + 1] + 0.5, ts - 1, ts - 1);
    c2.stroke();
  }
  for (var ri = 0; ri < rough_cells.length; ri += 4) {
    var rcv0 = lod_canvas(rough_cells[ri], rough_cells[ri + 1], 2);
    if (rcv0) {
      c2.globalAlpha = SEC_ROUGH_ALPHA;
      sector_blit(c2, rcv0, rough_cells[ri + 2], rough_cells[ri + 3], ts);
      c2.globalAlpha = 1;
    }
  }
  for (var ci = 0; ci < seen_cells.length; ci += 4) {
    var cvx = sec_preview_cached(seen_cells[ci], seen_cells[ci + 1]);
    var pxs = seen_cells[ci + 2],
      pys = seen_cells[ci + 3];
    if (cvx) {
      sector_blit(c2, cvx, pxs, pys, ts);
    } else {
      var stale = sec_preview_stale_ok(seen_cells[ci], seen_cells[ci + 1]);
      var rcv3 = WORLD.z >= 1 ? null : LOD_CANVAS[lod_key(seen_cells[ci], seen_cells[ci + 1], 2)];
      if (!stale && !rcv3 && SEC_SYNC_ROUGH.n > 0 && WORLD.z < 1) {
        SEC_SYNC_ROUGH.n--;
        rcv3 = lod_build(seen_cells[ci], seen_cells[ci + 1], 2);
      }
      if (stale || rcv3) {
        c2.globalAlpha = stale ? 1 : SEC_ROUGH_ALPHA;
        sector_blit(c2, stale || rcv3, pxs, pys, ts);
        c2.globalAlpha = 1;
      } else {
        c2.fillStyle = "#0d1016";
        c2.fillRect(Math.round(pxs), Math.round(pys), sec_ts_px(ts) + 1, sec_ts_px(ts) + 1);
      }
      preview_queue_add(seen_cells[ci], seen_cells[ci + 1]);
    }
  }
  if (grid_b.length) {
    c2.strokeStyle = "rgba(240,242,234,0.08)";
    c2.lineWidth = 1;
    c2.beginPath();
    for (var gb = 0; gb < grid_b.length; gb += 2) c2.rect(grid_b[gb] + 0.5, grid_b[gb + 1] + 0.5, ts - 1, ts - 1);
    c2.stroke();
  }
  ren_region_borders(c2, sx0 - 1, sx1 + 1, sy0 - 1, sy1 + 1, ts, function (bx) {
    return (bx * TSEC - cam_x) * zoom + vw / 2;
  }, function (by) {
    return (by * TSEC - cam_y) * zoom + vh / 2;
  }, true);
  if (!WORLD.z) {
    var town_px = [];
    WORLD.towns.forEach((tw) => {
      if (!poi_seen(tw.x, tw.y)) return;
      var tpx = (tw.x + 0.5 - cam_x) * zoom + vw / 2,
        tpy = (tw.y + 0.5 - cam_y) * zoom + vh / 2;
      var trr = Math.max(2.5, (tw.r || TOWN_R) * zoom);
      if (tpx < -trr - 60 || tpy < -trr - 40 || tpx > vw + trr + 60 || tpy > vh + trr + 40) return;
      town_px.push({ x: tpx + trr + 24, y: tpy + 10 });
      if (tpx + trr + 60 < rx0 || tpy + trr + 40 < ry0 || tpx - trr - 60 > rx1 || tpy - trr - 40 > ry1) return;
      c2.beginPath();
      c2.arc(tpx, tpy, trr, 0, Math.PI * 2);
      c2.fillStyle = "rgba(255,215,107,0.16)";
      c2.fill();
      c2.strokeStyle = "rgba(255,215,107,0.8)";
      c2.lineWidth = 1.5;
      c2.stroke();
      if (ts >= 26) draw_icon(c2, "house", tpx - 8, tpy - 10, 16, "#ffd76b");
      if (ts >= 70 && ts <= 360 && typeof town_shape == "function") {
        var tw_spots = null;
        try {
          tw_spots = town_shape(tw.sx, tw.sy).spots;
        } catch (err) {}
        if (tw_spots) {
          c2.fillStyle = "rgba(224,163,90,0.88)";
          c2.strokeStyle = "rgba(7,8,11,0.55)";
          c2.lineWidth = 1;
          tw_spots.forEach((sl) => {
            var bpx = (sl.x - cam_x) * zoom + vw / 2,
              bpy = (sl.y - cam_y) * zoom + vh / 2;
            var bw = (sl.hw * 2 + 1) * zoom,
              bh = (sl.hh * 2 + 1) * zoom;
            if (bpx + bw < rx0 || bpy + bh < ry0 || bpx > rx1 || bpy > ry1) return;
            c2.fillRect(bpx - bw / 2, bpy - bh / 2, bw, bh);
            c2.strokeRect(bpx - bw / 2 + 0.5, bpy - bh / 2 + 0.5, Math.max(1, bw - 1), Math.max(1, bh - 1));
          });
        }
      }
      if (ts >= 34) {
        c2.fillStyle = "#f2f0ea";
        c2.font = "10px " + UI_FONT;
        c2.textAlign = "center";
        c2.fillText(tw.name, tpx, tpy + 16);
      }
    });
    V.town_px = town_px;
  } else V.town_px = [];
  WORLD.pois.forEach((tmp_p) => {
    if (WORLD.z) return;
    if (!poi_seen(tmp_p.x, tmp_p.y)) return;
    var ppx = (tmp_p.x + 0.5 - cam_x) * zoom + vw / 2,
      ppy = (tmp_p.y + 0.5 - cam_y) * zoom + vh / 2;
    if (ppx < -20 || ppy < -20 || ppx > vw + 20 || ppy > vh + 20) return;
    if (ppx + 20 < rx0 || ppy + 20 < ry0 || ppx - 20 > rx1 || ppy - 20 > ry1) return;
    var tmp_g = "tent";
    if (tmp_p.k == "lair") tmp_g = "skull";
    else if (tmp_p.k == "rift") tmp_g = "rift";
    else if (tmp_p.k == "ruin") tmp_g = "ruin";
    else if (tmp_p.k == "mega") tmp_g = "building";
    else if (tmp_p.k == "dungeon") tmp_g = "cave";
    draw_icon(c2, tmp_g, ppx - 7, ppy - 7, 14, "#c9a3ff");
  });
}

function sec_comp_patch(sx, sy) {
  sec_view_patch(SEC_COMP, sx, sy);
}

function sec_view_patch(V, sx, sy) {
  if (!V || !V.cv || !V.key || !V.ctx) return;
  var zoom = V.zoom;
  var ts = zoom * TSEC;
  var px = (sx * TSEC - V.cam.x) * zoom + V.vw / 2,
    py = (sy * TSEC - V.cam.y) * zoom + V.vh / 2;
  if (px > V.vw || py > V.vh || px + ts < 0 || py + ts < 0) return;
  px = Math.round(px);
  py = Math.round(py);
  var c2 = V.ctx;
  c2.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  c2.fillStyle = "#07080b";
  c2.fillRect(px, py, sec_ts_px(ts) + 1, sec_ts_px(ts) + 1);
  sec_comp_cell_paint(c2, sx, sy, px, py, ts, true);
}

function sec_flag_of(sx, sy) {
  var hit = SEC_FLAG_MAP.get(sx + "," + sy);
  if (hit == null) {
    if (sector_seen(sx, sy)) return SEC_FLAG_SEEN;
    return 0;
  }
  return hit;
}

function preview_queue_add(sx, sy) {
  var qkey = zkey(sx, sy);
  if (PREVIEW_QUEUED[qkey]) return;
  PREVIEW_QUEUED[qkey] = 1;
  if (PREVIEW_QUEUE.length > 512) {
    var old = PREVIEW_QUEUE.shift();
    delete PREVIEW_QUEUED[zkey(old.sx, old.sy)];
  }
  PREVIEW_QUEUE.push({ sx: sx, sy: sy });
  preview_pump_start();
}

function preview_queue_reset() {
  PREVIEW_QUEUE = [];
  PREVIEW_QUEUED = {};
  PREVIEW_PUMPING = false;
}

function preview_pump_start() {
  if (PREVIEW_PUMPING) return;
  if (typeof requestAnimationFrame != "function") return;
  PREVIEW_PUMPING = true;
  requestAnimationFrame(preview_pump);
}

function preview_pump() {
  if (!PREVIEW_QUEUE.length) {
    PREVIEW_PUMPING = false;
    return;
  }
  if (frame_gate(6)) {
    var t0 = performance.now();
    var budget_ms = 4;
    if (typeof MAP_TAB != "undefined" && MAP_TAB.cv && MAP_TAB.cv.isConnected) budget_ms = 8;
    while (PREVIEW_QUEUE.length && performance.now() - t0 < budget_ms) {
      var it = PREVIEW_QUEUE.shift();
      delete PREVIEW_QUEUED[zkey(it.sx, it.sy)];
      if (!sector_seen(it.sx, it.sy)) continue;
      if (sec_preview_cached(it.sx, it.sy)) continue;
      sector_preview(it.sx, it.sy);
      if (performance.now() - t0 > budget_ms * 3) break;
    }
    if (typeof REN != "undefined" && REN.request) REN.request();
  }
  requestAnimationFrame(preview_pump);
}

function region_id_sec(sx, sy) {
  var run_id = STATE.seed_text + "|" + STATE.flavor_key;
  if (run_id != REGION_SEC_ID_RUN) {
    REGION_SEC_ID = {};
    REGION_SEC_ID_ORDER = [];
    REGION_SEC_ID_RUN = run_id;
  }
  var key = sx + "," + sy;
  var hit = REGION_SEC_ID[key];
  if (hit != null) return hit;
  var id = region_at(sx * TSEC + TSEC / 2, sy * TSEC + TSEC / 2).id;
  if (REGION_SEC_ID_ORDER.length > 8192) {
    for (var trim_i = 0; trim_i < 2048; trim_i++) {
      var old_k = REGION_SEC_ID_ORDER.shift();
      delete REGION_SEC_ID[old_k];
    }
  }
  REGION_SEC_ID[key] = id;
  REGION_SEC_ID_ORDER.push(key);
  return id;
}

SEC_COMP = sec_view_new();
REN.draw_sectors = function () {
  var ctx = REN.ctx,
    zoom = REN.zoom,
    vw = REN.vw,
    vh = REN.vh;
  SEC_SYNC_ROUGH.n = 1;
  var comp = sec_comp_get(zoom, vw, vh);
  if (comp && comp.cv) {
    ctx.imageSmoothingEnabled = tex_smooth(true);
    ctx.drawImage(comp.cv, 0, 0, comp.cv.width, comp.cv.height, 0, 0, vw, vh);
  } else {
    sec_comp_paint(SEC_COMP, ctx, zoom, vw, vh, REN.cam.x, REN.cam.y, 0, 0, vw, vh, true);
  }
  var hero_ent = STATE.hero;
  if (zoom * TSEC >= 30) ren_region_labels(ctx, zoom, vw, vh, 34, 12, SEC_COMP.seen_regs, SEC_COMP.town_px);
  ren_hover(ctx, zoom, vw, vh, true);
  var hsx = sec_of(hero_ent.pos.x),
    hsy = sec_of(hero_ent.pos.y);
  var ts = zoom * TSEC;
  ctx.strokeStyle = "rgba(122,167,255,0.9)";
  ctx.lineWidth = 2;
  ctx.strokeRect(
    Math.round((hsx * TSEC - REN.cam.x) * zoom + vw / 2) + 1,
    Math.round((hsy * TSEC - REN.cam.y) * zoom + vh / 2) + 1,
    ts - 2,
    ts - 2,
  );
  var site = site_for();
  if (site && STATE.phase == "play") {
    var ssx = sec_of(site.x),
      ssy = sec_of(site.y);
    if (ssx != hsx || ssy != hsy) {
      var scx = Math.round((ssx * TSEC - REN.cam.x) * zoom + vw / 2) + ts / 2,
        scy = Math.round((ssy * TSEC - REN.cam.y) * zoom + vh / 2) + ts / 2;
      ctx.strokeStyle = "#7aa7ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(scx, scy, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (typeof TRV !== "undefined" && TRV) {
    var hx0 = (hero_ent.pos.x + 0.5 - REN.cam.x) * zoom + vw / 2,
      hy0 = (hero_ent.pos.y + 0.5 - REN.cam.y) * zoom + vh / 2;
    var tx0 = (TRV.tx + 0.5 - REN.cam.x) * zoom + vw / 2,
      ty0 = (TRV.ty + 0.5 - REN.cam.y) * zoom + vh / 2;
    ctx.strokeStyle = "rgba(150,190,255,0.9)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(hx0, hy0);
    if (TRV.segs && TRV.segs.length) {
      TRV.segs.forEach((seg) => {
        var wxp = (seg.x1 + 0.5 - REN.cam.x) * zoom + vw / 2,
          wyp = (seg.y1 + 0.5 - REN.cam.y) * zoom + vh / 2;
        ctx.lineTo(wxp, wyp);
      });
    } else ctx.lineTo(tx0, ty0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeRect(
      Math.round((sec_of(TRV.tx) * TSEC - REN.cam.x) * zoom + vw / 2) + 2,
      Math.round((sec_of(TRV.ty) * TSEC - REN.cam.y) * zoom + vh / 2) + 2,
      ts - 4,
      ts - 4,
    );
  }
  var hx = (hero_ent.pos.x + 0.5 - REN.cam.x) * zoom + vw / 2,
    hy = (hero_ent.pos.y + 0.5 - REN.cam.y) * zoom + vh / 2;
  ren_ent_draw(ctx, hero_ent.icon || "comp", hx - 9, hy - 9, 18, "#f2f0ea", { col: "#f2f0ea", w: 2, a: 0.7 });
  draw_icon(ctx, "arrow_n", 4, 4, 14, "#8b93a3");
  ctx.fillStyle = "#8b93a3";
  ctx.font = "10px " + UI_FONT;
  ctx.textAlign = "left";
  ctx.fillText("N · sector view — tap a sector to travel", 20, 16);
  var dark = night_dark();
  if (dark > 0) {
    ctx.fillStyle = "rgba(6,9,28," + (dark * 0.5).toFixed(3) + ")";
    ctx.fillRect(0, 0, vw, vh);
  }
};
