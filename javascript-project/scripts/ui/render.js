var REN = {
  cv: null,
  ctx: null,
  cam: { x: 0.5, y: 0.5 },
  zoom: 26,
  min: 6,
  max: 72,
  zmin: 16 / TSEC,
  blend_lo: 1.5,
  blend_hi: 3.2,
  sec_stop: 1.35,
  mode: "tiles",
  sec_zoom: 1,
  free: false,
  vw: 320,
  vh: 320,
  dpr: 1,
  mapv: { x: 0, y: 0, sc: 3, follow: true },
  map_cache: null,
  tile_cv: {},
  tile_order: [],
  need: false,
  frame: 0,
  zoom_idle: null,
  view_anim: null,
  light: null,
  light_ctx: null,
  light_scale: 0.5,
  light_on: false,
  light_t0: 0,
  light_cam: null,
  light_scr: null,
  light_sctx: null,
  light_img: null,
  light_warm_img: null,
  light_rift_img: null,
  light_cap_w: 0,
  light_cap_h: 0,
};
var FOG_EPOCH = 1;
var ENT_SPRITE = {};
var ENT_SPRITE_ORDER = [];
var SPRITE_OUTLINE_OFFS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
var BAKE_PUMPING = false;
var REN_CV_POOL = [];
var REN_CV_POOL_BYTES = 0;
var SEC_SYNC = { n: 0 };
var ICON_KEEP = { d: 1, p: 1, P: 1, u: 1, c: 1, A: 1, Y: 1, Z: 1 };
var MARK_ACT_CHARS = { A: 1, Y: 1, Z: 1, D: 1, E: 1, W: 1, c: 1, p: 1, P: 1, X: 1 };
var TEX_FULL = "bHVLMkowvEDFOW";
var UI_FONT = '"JetBrains Mono", ui-monospace, monospace';
var LOD_TS = 12;
var CHUNK_MIN_TS = 7;
var BB_HEX = {
  sys: "#5b8cff",
  item: "#d8b45a",
  obj: "#c7a37a",
  ent: "#9ecbff",
  reg: "#4cc07a",
  eff: "#9a6bd8",
  good: "#4cc07a",
  bad: "#e05656",
  warn: "#dfa63f",
  b: "#f4f2ec",
  glint: "#ffe9a8",
};

function tex_smooth(want) {
  if (!want) return false;
  if (SET.tex_filter == "linear") return true;
  return false;
}

function poi_seen(wx, wy) {
  if (WORLD.all_seen) return true;
  if (seen_at(wx, wy)) return true;
  for (var dy = -2; dy <= 2; dy++)
    for (var dx = -2; dx <= 2; dx++) {
      if (seen_at(wx + dx, wy + dy)) return true;
    }
  return false;
}

function fog_touch() {
  FOG_EPOCH++;
  if (typeof sec_comp_dirty == "function") sec_comp_dirty();
}

function ren_draw_fog(ctx, ts, vw, vh, x0, y0, x1, y1) {
  var tmp_s = 2;
  var fw = x1 - x0 + 1,
    fh = y1 - y0 + 1;
  if (fw * tmp_s > 560) tmp_s = 1;
  if (fw * fh > 11000) tmp_s = 1;
  var stride = Math.max(1, Math.ceil(fw / 560));
  if (fw * fh / (stride * stride) > 12000) stride = Math.ceil(Math.sqrt((fw * fh) / 12000));
  var gw = Math.ceil(fw / stride),
    gh = Math.ceil(fh / stride);
  var key = FOG_EPOCH + "|" + x0 + "," + y0 + "," + fw + "x" + fh + "s" + tmp_s + "r" + stride;
  if (REN.fog_key == key && REN.fog_cv && REN.fog_cv.width == gw * tmp_s && REN.fog_cv.height == gh * tmp_s)
    return ren_blit_fog(ctx, ts, vw, vh, x0, y0, fw, fh);
  REN.fog_key = key;
  REN.fog_built = (REN.fog_built || 0) + 1;
  if (!REN.fog_cv) REN.fog_cv = document.createElement("canvas");
  if (REN.fog_cv.width != gw * tmp_s || REN.fog_cv.height != gh * tmp_s) {
    REN.fog_cv.width = gw * tmp_s;
    REN.fog_cv.height = gh * tmp_s;
  }
  var c2 = REN.fog_cv.getContext("2d");
  var img = c2.createImageData(gw * tmp_s, gh * tmp_s);
  var tmp_d = img.data;
  var chunk_cache = {};
  var rough_fog_cache = {};
  for (var gy = 0; gy < gh; gy++)
    for (var gx = 0; gx < gw; gx++) {
      var wx = x0 + gx * stride,
        wy = y0 + gy * stride;
      var ccx = chunk_of_x(wx),
        ccy = chunk_of_x(wy);
      var ck = ccx + "," + ccy;
      var ch = chunk_cache[ck];
      if (ch === undefined) {
        ch = WORLD.chunks[ck] || null;
        chunk_cache[ck] = ch;
      }
      var seen = 0;
      if (WORLD.all_seen) seen = 1;
      else if (ch)
        seen = ch.seen[(wy - ccy * CS) * CS + (wx - ccx * CS)] || 0;
      else if (sec_cell_seen(wx, wy)) seen = 1;
      var count = 0;
      if (!seen) {
        count = fog_unexplored_alpha();
        if (WORLD.z < 1) {
          var skey = sec_of(wx) + "," + sec_of(wy);
          var rk = rough_fog_cache[skey];
          if (rk == null) rk = rough_fog_cache[skey] = sector_rough_known(sec_of(wx), sec_of(wy)) ? 1 : 0;
          if (rk) count = fog_rough_alpha();
        }
      }
      else if (!VIS.get(wx + "," + wy)) count = fog_shadow_alpha();
      if (!count) continue;
      for (var py2 = 0; py2 < tmp_s; py2++)
        for (var px2 = 0; px2 < tmp_s; px2++) {
          var idx = ((gy * tmp_s + py2) * gw * tmp_s + gx * tmp_s + px2) * 4;
          tmp_d[idx] = 5;
          tmp_d[idx + 1] = 6;
          tmp_d[idx + 2] = 10;
          tmp_d[idx + 3] = count;
        }
    }
  c2.putImageData(img, 0, 0);
  ren_blit_fog(ctx, ts, vw, vh, x0, y0, fw, fh);
}

function ren_blit_fog(ctx, ts, vw, vh, x0, y0, fw, fh) {
  var fx = Math.round((x0 - REN.cam.x) * ts + vw / 2),
    fy = Math.round((y0 - REN.cam.y) * ts + vh / 2);
  ctx.save();
  ctx.imageSmoothingEnabled = tex_smooth(true);
  ctx.drawImage(REN.fog_cv, fx, fy, fw * ts, fh * ts);
  ctx.restore();
}

function ent_sprite(name, col, ring) {
  var a_bucket = Math.round(clamp(ring.a, 0, 1) * 4) / 4;
  var key = name + "|" + col + "|" + ring.col + "|" + a_bucket;
  var hit = ENT_SPRITE[key];
  if (hit) {
    hit.used = REN.frame;
    return hit.cv;
  }
  var cv = document.createElement("canvas");
  cv.width = 38;
  cv.height = 38;
  var c2 = cv.getContext("2d");
  var ring_t = icon_tint(name, ring.col);
  if (ring_t && ring.a > 0.05) {
    c2.globalAlpha = clamp(ring.a, 0.12, 1);
    for (var idx = 0; idx < SPRITE_OUTLINE_OFFS.length; idx++)
      c2.drawImage(ring_t, 3 + SPRITE_OUTLINE_OFFS[idx][0], 3 + SPRITE_OUTLINE_OFFS[idx][1]);
    c2.globalAlpha = 1;
  }
  var tint = icon_tint(name, col);
  if (tint) c2.drawImage(tint, 3, 3);
  ENT_SPRITE[key] = { cv: cv, used: REN.frame };
  ENT_SPRITE_ORDER.push(key);
  while (ENT_SPRITE_ORDER.length > 240) {
    var old_k = ENT_SPRITE_ORDER.shift();
    delete ENT_SPRITE[old_k];
  }
  return cv;
}

function ren_ent_draw(ctx, name, px, py, ts, col, ring) {
  var spr = ent_sprite(name, col, ring);
  var pad = ts * 0.14;
  var inner = ts - pad * 2;
  var scale = inner / 32;
  var dx = px + pad - 3 * scale,
    dy = py + pad - 3 * scale;
  var side = inner + 6 * scale;
  var alpha = ent_shadow_alpha(ts);
  if (alpha > 0.02) {
    ent_shadow_on(ctx, ts, alpha);
    ctx.drawImage(spr, dx, dy, side, side);
    ctx.restore();
  } else ctx.drawImage(spr, dx, dy, side, side);
}

function ren_hp_bar(ctx, px, py, ts, hp, hp_max) {
  if (hp >= hp_max) return;
  ctx.fillStyle = "#331111";
  ctx.fillRect(px + 2, py + ts - 4, ts - 4, 3);
  ctx.fillStyle = "#e05656";
  ctx.fillRect(px + 2, py + ts - 4, ((ts - 4) * Math.max(0, hp)) / hp_max, 3);
}

function bake_pump_start() {
  if (BAKE_PUMPING) return;
  BAKE_PUMPING = true;
  frame_sched(bake_pump_tick);
}

function bake_pump_tick() {
  if (!REN.bake_queue.length) {
    BAKE_PUMPING = false;
    return;
  }
  if (frame_gate(6)) {
    if (typeof REN != "undefined" && REN.request) REN.request();
    REN.bake_process(2);
  }
  frame_sched(bake_pump_tick);
}

function ren_pooled_canvas(tmp_w, hero_ent) {
  var cv = REN_CV_POOL.pop() || document.createElement("canvas");
  if (cv) REN_CV_POOL_BYTES -= cv.width * cv.height * 4;
  cv.width = tmp_w;
  cv.height = hero_ent;
  REN_CV_POOL_BYTES += tmp_w * hero_ent * 4;
  return cv;
}

function ren_recycle_canvas(cv) {
  if (!cv) return;
  var bytes = cv.width * cv.height * 4;
  if (REN_CV_POOL_BYTES + bytes > 48 * 1024 * 1024) return;
  if (REN_CV_POOL.length >= 48) return;
  REN_CV_POOL.push(cv);
  REN_CV_POOL_BYTES += bytes;
}

function lod_fill_chunk(ctx, cx, cy, ts, vw, vh, peek) {
  var wx = cx * CS,
    wy = cy * CS;
  var sx = sec_of(wx),
    sy = sec_of(wy);
  var alpha = 1;
  var src = null;
  if (sector_seen(sx, sy)) {
    src = sec_preview_cached(sx, sy);
    if (!src) src = sec_preview_stale_ok(sx, sy);
    if (!src && SEC_SYNC.n > 0) {
      SEC_SYNC.n--;
      src = sector_preview(sx, sy);
    }
    if (!src) {
      alpha = 0.85;
      src = LOD_CANVAS[lod_key(sx, sy, 1)];
      if (!src) src = LOD_CANVAS[lod_key(sx, sy, 2)];
    }
  } else if (sector_rough_known(sx, sy)) {
    alpha = 0.85;
    src = LOD_CANVAS[lod_key(sx, sy, 1)];
    if (!src) src = lod_canvas(sx, sy, 2);
  }
  if (!src) return;
  var step_px = TSEC / src.width;
  var fx = (wx - sx * TSEC) / step_px,
    fy = (wy - sy * TSEC) / step_px;
  var fw = CS / step_px;
  var dx = Math.round((wx - REN.cam.x) * ts + vw / 2),
    dy = Math.round((wy - REN.cam.y) * ts + vh / 2);
  if (ren_rect_off(dx, dy, CS * ts, CS * ts, vw, vh)) return;
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = tex_smooth(ts < step_px);
  ctx.drawImage(src, fx, fy, fw, fw, dx, dy, CS * ts + 1, CS * ts + 1);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = tex_smooth(true);
}

function ren_bake_rough_underlay(c2, cx, cy, ts) {
  if (WORLD.z >= 1) return false;
  var sx = sec_of(cx * CS),
    sy = sec_of(cy * CS);
  var rcv = LOD_CANVAS[lod_key(sx, sy, 2)];
  if (!rcv) rcv = lod_build(sx, sy, 2);
  if (!rcv) {
    c2.fillStyle = "#0d1016";
    c2.fillRect(0, 0, CS * ts, CS * ts);
    return true;
  }
  var step_px = TSEC / rcv.width;
  var fx = (cx * CS - sx * TSEC) / step_px,
    fy = (cy * CS - sy * TSEC) / step_px;
  c2.globalAlpha = 0.9;
  c2.imageSmoothingEnabled = tex_smooth(false);
  c2.drawImage(rcv, fx, fy, CS / step_px, CS / step_px, 0, 0, CS * ts, CS * ts);
  c2.globalAlpha = 1;
  c2.imageSmoothingEnabled = tex_smooth(true);
  return true;
}

function ren_bake_tile_tex(c2, ch, cx, cy, ts) {
  for (var ly = 0; ly < CS; ly++)
    for (var lx = 0; lx < CS; lx++) {
      var idx = ly * CS + lx;
      if (!WORLD.all_seen && !ch.seen[idx]) continue;
      var ch_t = ch.t[idx];
      var tile_ent = DATA.tile_idx[ch_t];
      if (!tile_ent) continue;
      tile_tex(c2, ch_t, cx * CS + lx, cy * CS + ly, lx * ts, ly * ts, ts, tile_ent);
    }
}

function ren_reset_light() {
  REN.light_on = false;
  REN.light_t0 = 0;
  REN.light_cam = null;
  if (!REN.light_ctx || !REN.light) return;
  REN.light_ctx.setTransform(1, 0, 0, 1, 0, 0);
  REN.light_ctx.clearRect(0, 0, REN.light.width, REN.light.height);
}

function ren_light_tile_open(lx, ly) {
  if (WORLD.all_seen) return true;
  var chunk = WORLD.chunks[chunk_key(chunk_of_x(lx), chunk_of_x(ly))];
  if (!chunk) return false;
  return !!chunk.seen[(ly - chunk.cy * CS) * CS + (lx - chunk.cx * CS)];
}

function ren_light_scratch(tw, th) {
  if (REN.light_scr && REN.light_cap_w >= tw && REN.light_cap_h >= th) return REN.light_scr;
  if (typeof document == "undefined" || !document.createElement) return null;
  var scr_el = document.createElement("canvas");
  if (!scr_el || typeof scr_el.getContext != "function") return null;
  var ctx2 = scr_el.getContext("2d");
  if (!ctx2 || typeof ctx2.createImageData != "function") return null;
  var cap_w = Math.max(tw, REN.light_cap_w),
    cap_h = Math.max(th, REN.light_cap_h);
  scr_el.width = cap_w;
  scr_el.height = cap_h;
  REN.light_img = ctx2.createImageData(cap_w, cap_h);
  REN.light_warm_img = ctx2.createImageData(cap_w, cap_h);
  REN.light_rift_img = ctx2.createImageData(cap_w, cap_h);
  if (!REN.light_img || !REN.light_img.data) return null;
  REN.light_scr = scr_el;
  REN.light_sctx = ctx2;
  REN.light_cap_w = cap_w;
  REN.light_cap_h = cap_h;
  return REN.light_scr;
}

function mark_foe_set(x0, y0, x1, y1) {
  var out = {};
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (mob_ent.x < x0 || mob_ent.x > x1 || mob_ent.y < y0 || mob_ent.y > y1) return;
    if (mob_ent.mark <= 0 && !ent_is_visible(mob_ent)) return;
    if (stance(mob_ent.fac, "player") < 0 || mob_ent.player_aggressor || fac_aggro(mob_ent.fac)) out[mob_ent.x + "," + mob_ent.y] = 1;
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp != null && npc_ent.hp <= 0) return;
    if (npc_ent.x < x0 || npc_ent.x > x1 || npc_ent.y < y0 || npc_ent.y > y1) return;
    if (!ent_is_visible(npc_ent)) return;
    if (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor || fac_aggro(npc_ent.fac)) out[npc_ent.x + "," + npc_ent.y] = 1;
  });
  return out;
}

function mark_tile_kind(wx, wy, foes) {
  if (foes && foes[wx + "," + wy]) return "foe";
  var tmp_g = ground_at(wx, wy);
  if (tmp_g) return "item";
  var tmp_o = typeof obj_at == "function" ? obj_at(wx, wy) : null;
  if (tmp_o) {
    var tmp_d = DATA.objs[tmp_o.k];
    if (tmp_d && tmp_d.verb == "open") return "act";
    if (tmp_d && tmp_d.block) return "obs";
  }
  var ch = tile_at(wx, wy);
  if (ch && MARK_ACT_CHARS[ch]) return "act";
  return null;
}

function mark_batch_frame(ctx, box, col, fill, ts, inner) {
  var idx = 0;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (idx = 0; idx < box.length; idx += 2) ctx.rect(box[idx] + 1, box[idx + 1] + 1, ts - 2, ts - 2);
    ctx.fill();
  }
  ctx.strokeStyle = col;
  ctx.beginPath();
  for (idx = 0; idx < box.length; idx += 2) ctx.rect(box[idx] + 1.5, box[idx + 1] + 1.5, ts - 3, ts - 3);
  ctx.stroke();
  if (!inner) return;
  ctx.beginPath();
  for (idx = 0; idx < box.length; idx += 2) ctx.rect(box[idx] + inner, box[idx + 1] + inner, ts - inner * 2, ts - inner * 2);
  ctx.stroke();
}

function ren_draw_marks(ctx, ts, vw, vh, x0, y0, x1, y1) {
  if (typeof HIGHLIGHT == "undefined" || !HIGHLIGHT.on) return;
  if (ts < 6) return;
  if (typeof UI != "undefined" && UI.panel_open && UI.tab == "quests") return;
  var foes = mark_foe_set(x0, y0, x1, y1);
  var hero_ent = STATE.hero;
  var box_item = [];
  var box_act = [];
  var box_foe = [];
  var box_obs = [];
  var box_cross = [];
  for (var wy = y0; wy <= y1; wy++)
    for (var wx = x0; wx <= x1; wx++) {
      if (wx == hero_ent.pos.x && wy == hero_ent.pos.y) continue;
      if (!WORLD.all_seen && !VIS.get(wx + "," + wy)) continue;
      if (typeof lit_here == "function" && !lit_here(wx, wy)) continue;
      var kind_v = mark_tile_kind(wx, wy, foes);
      if (!kind_v) continue;
      var px = Math.round((wx - REN.cam.x) * ts + vw / 2),
        py = Math.round((wy - REN.cam.y) * ts + vh / 2);
      if (px < -ts || py < -ts || px > vw + ts || py > vh + ts) continue;
      if (kind_v == "item") {
        box_item.push(px, py);
        var mcx = px + ts / 2,
          mcy = py + ts / 2,
          mrr = Math.max(2, ts * 0.14);
        box_cross.push(mcx - mrr, mcy - 0.75, mrr * 2, 1.5, mcx - 0.75, mcy - mrr, 1.5, mrr * 2);
      } else if (kind_v == "foe") box_foe.push(px, py);
      else if (kind_v == "obs") box_obs.push(px, py);
      else box_act.push(px, py);
    }
  ctx.lineWidth = 1.5;
  mark_batch_frame(ctx, box_obs, MARK_COL_OBS, MARK_FILL_OBS, ts, 0);
  mark_batch_frame(ctx, box_act, MARK_COL_ACT, MARK_FILL_ACT, ts, 0);
  mark_batch_frame(ctx, box_item, MARK_COL_ITEM, MARK_FILL_ITEM, ts, 0);
  ctx.fillStyle = MARK_COL_ITEM;
  ctx.beginPath();
  for (var ci = 0; ci < box_cross.length; ci += 4) ctx.rect(box_cross[ci], box_cross[ci + 1], box_cross[ci + 2], box_cross[ci + 3]);
  ctx.fill();
  mark_batch_frame(ctx, box_foe, MARK_COL_FOE, MARK_FILL_FOE, ts, 3);
  ctx.globalAlpha = 1;
};

REN.init = function () {
  REN.cv = elid("map");
  try {
    REN.ctx = REN.cv.getContext("2d", {
      alpha: false,
    });
  } catch (err) {
    REN.ctx = REN.cv.getContext("2d");
  }
  REN.light = elid("light");
  if (REN.light) REN.light_ctx = REN.light.getContext("2d");
  REN.zoom = SET.zoom || 26;
  REN.resize();
  window.addEventListener("resize", REN.resize);
  window.addEventListener("orientationchange", REN.resize);
  if (window.visualViewport)
    window.visualViewport.addEventListener("resize", REN.resize);
  if (window.ResizeObserver) {
    REN.ro = new ResizeObserver(() => REN.resize());
    REN.ro.observe(elid("mapwrap"));
  }
};
REN.resize = function () {
  var wrap = elid("mapwrap");
  if (!wrap || !REN.cv) return;
  REN.dpr = Math.min(quality_dpr(), window.devicePixelRatio || 1);
  REN.vw = Math.max(200, wrap.clientWidth);
  REN.vh = Math.max(200, wrap.clientHeight);
  REN.cv.width = Math.round(REN.vw * REN.dpr);
  REN.cv.height = Math.round(REN.vh * REN.dpr);
  REN.ctx.setTransform(REN.dpr, 0, 0, REN.dpr, 0, 0);
  if (REN.light) {
    REN.light.width = Math.max(2, REN.cv.width >> 1);
    REN.light.height = Math.max(2, REN.cv.height >> 1);
    REN.light_scale = 0.5;
    if (REN.light_ctx)
      REN.light_ctx.setTransform(REN.dpr * REN.light_scale, 0, 0, REN.dpr * REN.light_scale, 0, 0);
  }
  REN.tile_cv = {};
  REN.tile_order = [];
  REN.draw();
};
REN.request = function () {
  if (REN.need) return;
  REN.need = true;
  frame_sched(() => {
    REN.need = false;
    REN.draw();
  });
};
REN.follow = function () {
  if (!REN.free && STATE && STATE.hero) {
    REN.cam.x = STATE.hero.pos.x + 0.5;
    REN.cam.y = STATE.hero.pos.y + 0.5;
  }
};
REN.focus_near = function () {
  REN.free = false;
  REN.follow();
  var near_zoom = SET.zoom || 26;
  if (near_zoom < 24) near_zoom = 24;
  if (REN.zoom < near_zoom - 0.5) REN.view_tween(near_zoom);
  else REN.draw();
};
REN.recenter = function () {
  REN.free = false;
  REN.follow();
  REN.draw();
};
REN.to_world = function (px, py) {
  return {
    x: Math.floor(REN.cam.x + (px - REN.vw / 2) / REN.zoom),
    y: Math.floor(REN.cam.y + (py - REN.vh / 2) / REN.zoom),
  };
};
REN.to_worldf = function (px, py) {
  return {
    x: REN.cam.x + (px - REN.vw / 2) / REN.zoom,
    y: REN.cam.y + (py - REN.vh / 2) / REN.zoom,
  };
};
REN.sec_alpha = function () {
  if (REN.zoom <= REN.blend_lo) return 1;
  if (REN.zoom >= REN.blend_hi) return 0;
  return (REN.blend_hi - REN.zoom) / (REN.blend_hi - REN.blend_lo);
};
REN.zoom_range = function () {
  return [REN.zmin, REN.max];
};
REN.view_stop = function () {
  if (REN.view_anim) {
    cancelAnimationFrame(REN.view_anim);
    REN.view_anim = null;
  }
};
REN.view_tween = function (target, px, py, dur, snap_end) {
  if (px == null) px = REN.vw / 2;
  if (py == null) py = REN.vh / 2;
  var lim = REN.zoom_range();
  target = clamp(target, lim[0], lim[1]);
  REN.view_stop();
  var anchor = REN.to_worldf(px, py);
  var z0 = REN.zoom;
  var t0 = performance.now();
  var use_dur = 560;
  if (dur) use_dur = Math.max(60, dur);
  if (target == z0) return;
  var step = function (tmp_t) {
    var clamped = clamp((tmp_t - t0) / use_dur, 0, 1);
    var tmp_e;
    if (clamped < 0.5) tmp_e = 4 * clamped * clamped * clamped;
    else tmp_e = 1 - Math.pow(-2 * clamped + 2, 3) / 2;
    REN.zoom = z0 + (target - z0) * tmp_e;
    REN.cam.x = anchor.x - (px - REN.vw / 2) / REN.zoom;
    REN.cam.y = anchor.y - (py - REN.vh / 2) / REN.zoom;
    REN.request();
    if (clamped < 1) REN.view_anim = requestAnimationFrame(step);
    else {
      REN.view_anim = null;
      if (snap_end != false) REN.zoom_snap();
    }
  };
  REN.view_anim = requestAnimationFrame(step);
};
REN.view_toggle = function () {
  var px = REN.vw / 2,
    py = REN.vh / 2;
  if (typeof IN != "undefined" && IN.hover) {
    px = IN.hover.x;
    py = IN.hover.y;
  }
  if (REN.sec_alpha() > 0.5) REN.view_tween(SET.zoom || 26, px, py);
  else REN.view_tween(REN.sec_stop, px, py);
};
REN.zoom_snap = function (stops) {
  if (REN.zoom >= REN.min) {
    var tmp_z = Math.round(REN.zoom);
    if (tmp_z != REN.zoom) {
      REN.zoom = tmp_z;
      REN.draw();
    }
    SET.zoom = clamp(tmp_z, REN.min, REN.max);
    set_save();
  } else if (stops && REN.zoom > REN.blend_lo) {
    var mid = Math.sqrt(REN.min * REN.blend_lo);
    var tgt = REN.min;
    if (REN.zoom < mid) tgt = REN.sec_stop;
    REN.view_tween(tgt);
  }
  if (REN.zoom <= REN.blend_lo) REN.sec_zoom = clamp(REN.zoom, REN.zmin, REN.blend_lo);
};
REN.zoom_idle_clear = function () {
  if (REN.zoom_idle) {
    clearTimeout(REN.zoom_idle);
    REN.zoom_idle = null;
  }
};
REN.zoom_at = function (tmp_f, px, py) {
  if (px == null) px = REN.vw / 2;
  if (py == null) py = REN.vh / 2;
  if (REN.view_anim) REN.view_stop();
  REN.glide_target = null;
  var before = REN.to_worldf(px, py);
  var lim = REN.zoom_range();
  REN.zoom = clamp(REN.zoom * tmp_f, lim[0], lim[1]);
  var after = REN.to_worldf(px, py);
  REN.cam.x += before.x - after.x;
  REN.cam.y += before.y - after.y;
  REN.request();
  REN.zoom_idle_clear();
  REN.zoom_idle = setTimeout(() => REN.zoom_snap(), 200);
};
REN.zoom_glide = function (tmp_f, px, py) {
  if (px == null) px = REN.vw / 2;
  if (py == null) py = REN.vh / 2;
  REN.zoom_idle_clear();
  var lim = REN.zoom_range();
  var from = REN.zoom;
  if (REN.view_anim && REN.glide_target != null) from = REN.glide_target;
  var target = clamp(from * tmp_f, lim[0], lim[1]);
  REN.glide_target = target;
  REN.view_tween(target, px, py, 140, false);
  REN.zoom_idle = setTimeout(() => {
    REN.glide_target = null;
    REN.zoom_snap();
  }, 260);
};
REN.zoom_tween = function (tmp_f, px, py) {
  if (px == null) {
    px = REN.vw / 2;
    py = REN.vh / 2;
    if (typeof IN != "undefined" && IN.hover) {
      px = IN.hover.x;
      py = IN.hover.y;
    }
  }
  REN.view_tween(REN.zoom * tmp_f, px, py);
};
REN.pan = function (dx, dy) {
  REN.free = true;
  REN.cam.x -= dx / REN.zoom;
  REN.cam.y -= dy / REN.zoom;
  REN.request();
};
REN.tiles_dirty = function (wx, wy) {
  if (wx == null) {
    REN.tile_cv = {};
    REN.tile_order = [];
    REN.bake_queue = [];
    REN.bake_pending.clear();
    if (typeof sec_previews_reset == "function") sec_previews_reset();
    else SEC_PREVIEW = {};
    return;
  }
  var chunk = chunk_of_x(wx) + "," + chunk_of_x(wy);
  var tmp_e = REN.tile_cv[chunk];
  if (!tmp_e) return;
  tmp_e.stale = 1;
  tmp_e.want = tmp_e.ts;
  var queued = REN.bake_queue.some((tmp_q) => tmp_q.k == chunk);
  if (!queued) REN.bake_queue.push({ k: chunk, cx: tmp_e.cx, cy: tmp_e.cy, ts: tmp_e.ts });
  if (typeof bake_pump_start == "function") bake_pump_start();
};
REN.fog_cv = null;
REN.fog_key = "";
REN.tile_canvas = function (cx, cy, ts) {
  var draw_ts = REN.ts_bucket(ts);
  var key = cx + "," + cy;
  var tmp_e = REN.tile_cv[key];
  if (tmp_e && tmp_e.ts == draw_ts && !tmp_e.stale) {
    tmp_e.used = REN.frame;
    return tmp_e.cv;
  }
  if (tmp_e) {
    tmp_e.used = REN.frame;
    if (tmp_e.want != draw_ts || tmp_e.stale) {
      tmp_e.want = draw_ts;
      tmp_e.stale = 1;
      REN.bake_queue = REN.bake_queue.filter((tmp_q) => tmp_q.k != key);
      REN.bake_queue.push({ k: key, cx: cx, cy: cy, ts: draw_ts });
      if (REN.bake_queue.length > 300) REN.bake_queue.shift();
      bake_pump_start();
    }
    return tmp_e.cv;
  }
  if (!WORLD.chunks[key]) return null;
  if (!REN.bake_pending) REN.bake_pending = new Map();
  if (REN.bake_pending.get(key)) return null;
  REN.bake_pending.set(key, 1);
  REN.bake_queue.push({ k: key, cx: cx, cy: cy, ts: draw_ts });
  bake_pump_start();
  return null;
};
REN.bake_queue = [];
REN.bake_pending = new Map();
REN.bake_process = function (bake_count) {
  var t0 = performance.now();
  var max_n = Math.max(bake_count, 6);
  var done = 0;
  if (REN.bake_queue.length > 6 && typeof REN != "undefined" && REN.cam) {
    var ccx = chunk_of_x(Math.floor(REN.cam.x)),
      ccy = chunk_of_x(Math.floor(REN.cam.y));
    REN.bake_queue.sort((tmp_a, tmp_b) => {
      var da = Math.max(Math.abs(tmp_a.cx - ccx), Math.abs(tmp_a.cy - ccy));
      var db = Math.max(Math.abs(tmp_b.cx - ccx), Math.abs(tmp_b.cy - ccy));
      return da - db;
    });
  }
  while (done < max_n && REN.bake_queue.length) {
    var tmp_q = REN.bake_queue.shift();
    if (REN.bake_pending) REN.bake_pending.delete(tmp_q.k);
    var tmp_e = REN.tile_cv[tmp_q.k];
    var draw_ts = tmp_e ? tmp_e.want : tmp_q.ts;
    if (tmp_e) {
      if (!tmp_e.stale && tmp_e.cv && tmp_e.ts == draw_ts) continue;
      if (tmp_e.want != tmp_q.ts && !tmp_e.stale) continue;
    }
    if (!WORLD.chunks[tmp_q.k]) continue;
    REN.bake_chunk(tmp_q.cx, tmp_q.cy, draw_ts);
    done++;
    if (done >= 1 && performance.now() - t0 >= 2.2) break;
  }
};
REN.bake_chunk = function (cx, cy, draw_ts) {
  var key = cx + "," + cy;
  var px_len = CS * draw_ts;
  var cv = ren_pooled_canvas(px_len, px_len);
  REN.tile_rebuilt = (REN.tile_rebuilt || 0) + 1;
  var c2 = cv.getContext("2d");
  var deco = null;
  var deco_bits = null;
  var ch = WORLD.chunks[key];
  if (ch) {
    var last_col = null;
    if (!WORLD.all_seen && (ch.seen_n || 0) < CS * CS) ren_bake_rough_underlay(c2, cx, cy, draw_ts);
    for (var ly = 0; ly < CS; ly++)
      for (var lx = 0; lx < CS; lx++) {
        var idx = ly * CS + lx;
        var tile_ent = DATA.tile_idx[ch.t[idx]];
        if (!tile_ent) continue;
        if (!WORLD.all_seen && !ch.seen[idx]) continue;
        var col = tile_ent.col || "#333";
        if (ch.t[idx] == "A") col = cave_mouth_base_col(cx * CS + lx, cy * CS + ly);
        if (col != last_col) {
          c2.fillStyle = col;
          last_col = col;
        }
        c2.fillRect(lx * draw_ts, ly * draw_ts, draw_ts + 1, draw_ts + 1);
      }
    if (draw_ts >= 10) ren_bake_tile_tex(c2, ch, cx, cy, draw_ts);
    if (draw_ts >= 12 && ren_chunk_has_deco(ch)) {
      var dts = draw_ts >= 21 ? draw_ts : Math.ceil(draw_ts / 2);
      var dlen = CS * dts;
      deco = ren_pooled_canvas(dlen, dlen);
      var c3 = deco.getContext("2d");
      c3.scale(dts / draw_ts, dts / draw_ts);
      deco_bits = ren_bake_tile_deco(c3, ch, cx, cy, draw_ts);
    }
  }
  REN.tile_cv[key] = { cv: cv, deco: deco, deco_bits: deco_bits, ts: draw_ts, used: REN.frame, cx: cx, cy: cy, stale: 0 };
  REN.tile_order.push(key);
  var cap = REN.tile_cap || 40;
  while (REN.tile_order.length > cap) {
    var oldest = null,
      old_k = null;
    REN.tile_order.forEach((key) => {
      var e2 = REN.tile_cv[key];
      if (e2 && (oldest == null || e2.used < oldest)) {
        oldest = e2.used;
        old_k = key;
      }
    });
    if (!old_k) break;
    ren_recycle_canvas(REN.tile_cv[old_k].cv);
    if (REN.tile_cv[old_k].deco) ren_recycle_canvas(REN.tile_cv[old_k].deco);
    delete REN.tile_cv[old_k];
    REN.tile_order = REN.tile_order.filter((wx) => wx != old_k);
  }
  return cv;
};
REN.ts_bucket = function (ts) {
  if (ts >= 18) return 24;
  if (ts >= 12) return 16;
  return 12;
};
REN.draw = function () {
  if (!STATE || !WORLD || !REN.ctx) return;
  var wrap = elid("mapwrap");
  if (
    wrap &&
    wrap.clientWidth > 0 &&
    wrap.clientHeight > 0 &&
    (wrap.clientWidth != REN.vw || wrap.clientHeight != REN.vh)
  )
    REN.resize();
  REN.follow();
  if (typeof fov == "function" && typeof view_range == "function" && STATE && STATE.hero) {
    var vr_now = view_range();
    if (vr_now != REN.last_vr) {
      REN.last_vr = vr_now;
      fov();
    }
  }
  if (!REN.frame) REN.frame = 0;
  REN.frame++;
  SEC_SYNC.n = 1;
  var ctx = REN.ctx;
  var vw = REN.vw,
    vh = REN.vh;
  ctx.setTransform(REN.dpr, 0, 0, REN.dpr, 0, 0);
  ctx.fillStyle = "#07080b";
  ctx.fillRect(0, 0, vw, vh);
  var shk = typeof shake_offset == "function" ? shake_offset() : null;
  if (shk && (shk.x || shk.y)) ctx.translate(shk.x, shk.y);
  var sa = REN.sec_alpha();
  if (sa > 0.5) REN.mode = "sector";
  else REN.mode = "tiles";
  if (sa > 0) {
    ctx.save();
    ctx.globalAlpha = sa;
    REN.draw_sectors();
    ctx.restore();
  }
  if (sa < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - sa;
    REN.draw_tiles();
    ctx.restore();
  }
  if (typeof lod_process == "function") lod_process(2.5);
  REN.request_light();
};
REN.draw_tiles = function () {
  var ctx = REN.ctx,
    ts = REN.zoom;
  var vw = REN.vw,
    vh = REN.vh;
  var x0 = Math.floor(REN.cam.x - vw / 2 / ts) - 1,
    x1 = Math.ceil(REN.cam.x + vw / 2 / ts) + 1;
  var y0 = Math.floor(REN.cam.y - vh / 2 / ts) - 1,
    y1 = Math.ceil(REN.cam.y + vh / 2 / ts) + 1;
  var cw = Math.ceil((x1 - x0 + 1) / CS) + 1,
    chh = Math.ceil((y1 - y0 + 1) / CS) + 1;
  REN.tile_cap = clamp(cw * chh + 8, 40, 480);
  var hero_ent = STATE.hero;
  var ccx0 = Math.floor(x0 / CS),
    ccx1 = Math.floor(x1 / CS),
    ccy0 = Math.floor(y0 / CS),
    ccy1 = Math.floor(y1 / CS);
  var lod = ts < LOD_TS;
  if (lod) ren_lod_terrain(ctx, ts, vw, vh, x0, y0, x1, y1);
  if (ts >= CHUNK_MIN_TS) {
    var near_ccx = chunk_of_x(Math.floor(hero_ent.pos.x)),
      near_ccy = chunk_of_x(Math.floor(hero_ent.pos.y));
    for (var cy = ccy0; cy <= ccy1; cy++)
      for (var cx = ccx0; cx <= ccx1; cx++) {
        var live = WORLD.chunks[chunk_key(cx, cy)];
        var cv = live ? REN.tile_canvas(cx, cy, ts) : null;
        if (!cv && live) {
          var pd = Math.max(Math.abs(cx - near_ccx), Math.abs(cy - near_ccy));
          if (pd <= 1) {
            var bk = cx + "," + cy;
            if (REN.bake_pending) REN.bake_pending.delete(bk);
            REN.bake_queue = REN.bake_queue.filter((tmp_q) => tmp_q.k != bk);
            REN.bake_chunk(cx, cy, REN.ts_bucket(ts));
            cv = REN.tile_canvas(cx, cy, ts);
          }
        }
        if (!cv) {
          if (ts >= LOD_TS) lod_fill_chunk(ctx, cx, cy, ts, vw, vh, true);
          continue;
        }
        var dx = Math.round((cx * CS - REN.cam.x) * ts + vw / 2);
        var dy = Math.round((cy * CS - REN.cam.y) * ts + vh / 2);
        if (ren_rect_off(dx, dy, CS * ts, CS * ts, vw, vh)) continue;
        var bake_px = CS * REN.ts_bucket(ts);
        ctx.imageSmoothingEnabled = tex_smooth(ts < bake_px);
        ctx.drawImage(cv, dx, dy, CS * ts + 1, CS * ts + 1);
      }
    ctx.imageSmoothingEnabled = tex_smooth(true);
  }
  if (ts >= CHUNK_MIN_TS) {
    for (var cy2 = ccy0; cy2 <= ccy1; cy2++)
      for (var cx2 = ccx0; cx2 <= ccx1; cx2++) {
        var chunk = REN.tile_cv[chunk_key(cx2, cy2)];
        if (!chunk || !chunk.deco) continue;
        var dx2 = Math.round((cx2 * CS - REN.cam.x) * ts + vw / 2);
        var dy2 = Math.round((cy2 * CS - REN.cam.y) * ts + vh / 2);
        if (ren_rect_off(dx2, dy2, CS * ts, CS * ts, vw, vh)) continue;
        var bake_px2 = CS * chunk.ts;
        ctx.imageSmoothingEnabled = tex_smooth(ts < bake_px2);
        ctx.drawImage(chunk.deco, dx2, dy2, CS * ts + 1, CS * ts + 1);
      }
    ctx.imageSmoothingEnabled = tex_smooth(true);
    ren_hide_objects(ctx, ts, vw, vh, ccx0, ccx1, ccy0, ccy1);
  }
  var fog_a = clamp((ts - 4.2) / 1.8, 0, 1);
  if (fog_a > 0.02) {
    var outer_a = ctx.globalAlpha;
    ctx.globalAlpha = outer_a * fog_a;
    ren_draw_fog(ctx, ts, vw, vh, x0, y0, x1, y1);
    ctx.globalAlpha = outer_a;
  }
  REN.bake_process(2);
  ren_draw_walk_path(ctx, ts, vw, vh);
  ren_draw_trv_path(ctx, ts, vw, vh);
  if (typeof BLD !== "undefined" && BLD) ren_draw_bld(ctx, ts, vw, vh);
  if (typeof SHOOT_TGT !== "undefined" && SHOOT_TGT) {
    shoot_valid_tiles().forEach((tmp_t) => {
      var pxs = Math.round((tmp_t[0] - REN.cam.x) * ts + vw / 2),
        pys = Math.round((tmp_t[1] - REN.cam.y) * ts + vh / 2);
      ctx.fillStyle = "rgba(255,215,107,0.2)";
      ctx.fillRect(pxs, pys, ts, ts);
    });
  }
  if (typeof TGT !== "undefined" && TGT) {
    var vt = tgt_valid_tiles(TGT.id);
    var hot = tgt_hot_tiles(TGT.id);
    vt.forEach((tmp_t) => {
      var pxv = Math.round((tmp_t[0] - REN.cam.x) * ts + vw / 2),
        pyv = Math.round((tmp_t[1] - REN.cam.y) * ts + vh / 2);
      ctx.fillStyle = "rgba(122,167,255,0.16)";
      ctx.fillRect(pxv, pyv, ts, ts);
    });
    hot.forEach((tmp_t) => {
      var pxh = Math.round((tmp_t[0] - REN.cam.x) * ts + vw / 2),
        pyh = Math.round((tmp_t[1] - REN.cam.y) * ts + vh / 2);
      ctx.fillStyle = "rgba(122,167,255,0.34)";
      ctx.fillRect(pxh, pyh, ts, ts);
      ctx.strokeStyle = "rgba(122,167,255,0.85)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pxh + 0.5, pyh + 0.5, ts - 1, ts - 1);
    });
  } else if (typeof THROW !== "undefined" && THROW) {
    ren_throw_range(ctx, ts, vw, vh);
  } else {
    ren_hover(ctx, ts, vw, vh, false);
  }
  var draws = [];
  var drop_pick = {};
  WORLD.ground.forEach((drop) => {
    if (drop.x < x0 || drop.x > x1 || drop.y < y0 || drop.y > y1) return;
    if (!seen_at(drop.x, drop.y)) return;
    if (!VIS.get(drop.x + "," + drop.y)) return;
    if (!ent_vis_at(drop.x, drop.y)) return;
    var dk = drop.x + "," + drop.y;
    var cur = drop_pick[dk];
    if (cur && ground_rank(cur) <= ground_rank(drop)) return;
    drop_pick[dk] = drop;
  });
  Object.keys(drop_pick).forEach((dk) => {
    draws.push({ y: drop_pick[dk].y, x: drop_pick[dk].x, lay: 0, kind: "drop", e: drop_pick[dk] });
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.x < x0 || npc_ent.x > x1 || npc_ent.y < y0 || npc_ent.y > y1) return;
    if (!ent_is_visible(npc_ent)) return;
    draws.push({ y: npc_ent.y, x: npc_ent.x, lay: 1, kind: "npc", e: npc_ent });
  });
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (mob_ent.x < x0 || mob_ent.x > x1 || mob_ent.y < y0 || mob_ent.y > y1) return;
    if (mob_ent.mark <= 0 && !ent_is_visible(mob_ent)) return;
    draws.push({ y: mob_ent.y, x: mob_ent.x, lay: 1, kind: "mob", e: mob_ent });
  });
  draws.push({ y: hero_ent.pos.y, x: hero_ent.pos.x, lay: 2, kind: "hero", e: hero_ent });
  if (draws.length > 1)
    draws.sort(function (tmp_a, tmp_b) {
      if (tmp_a.y != tmp_b.y) return tmp_a.y - tmp_b.y;
      if (tmp_a.x != tmp_b.x) return tmp_a.x - tmp_b.x;
      return tmp_a.lay - tmp_b.lay;
    });
  draws.forEach((tmp_d) => {
    ren_erase_deco(ctx, ts, vw, vh, tmp_d.x, tmp_d.y);
  });
  draws.forEach((tmp_d) => {
    if (tmp_d.kind == "drop") ren_draw_drop(ctx, ts, vw, vh, tmp_d.e);
    else if (tmp_d.kind == "npc") ren_draw_npc(ctx, ts, vw, vh, tmp_d.e);
    else if (tmp_d.kind == "mob") ren_draw_mob(ctx, ts, vw, vh, tmp_d.e);
    else ren_draw_hero(ctx, ts, vw, vh);
  });
  ren_draw_marks(ctx, ts, vw, vh, x0, y0, x1, y1);
  if (typeof FX !== "undefined" && FX.list.length) ren_draw_fx(ctx, ts, vw, vh);
};
REN.request_light = function () {
  if (!REN.light_ctx) {
    if (!STATE || !WORLD) return;
    var dark = night_dark();
    if (dark > 0.02) {
      REN.ctx.fillStyle = "rgba(6,9,28," + dark + ")";
      REN.ctx.fillRect(0, 0, REN.vw, REN.vh);
    }
    return;
  }
  if (!STATE || !WORLD) return;
  if (typeof document != "undefined" && document.hidden) {
    if (REN.light_on) ren_reset_light();
    return;
  }
  var dark2 = night_dark();
  if (dark2 <= 0.02) {
    if (REN.light_on) ren_reset_light();
    return;
  }
  var game_el = null;
  if (typeof document != "undefined" && typeof elid == "function") game_el = elid("game");
  if (game_el && game_el.classList.contains("hide")) {
    if (REN.light_on) ren_reset_light();
    return;
  }
  var now_t = performance.now();
  var asleep = !!(STATE && STATE.sleep);
  if (asleep) {
    if (REN.light_on) ren_reset_light();
    REN.ctx.fillStyle = "rgba(6,9,28," + Math.min(1, dark2 + 0.12).toFixed(3) + ")";
    REN.ctx.fillRect(0, 0, REN.vw, REN.vh);
    return;
  }
  var cam_moved =
    !REN.light_cam ||
    REN.light_cam.x != REN.cam.x ||
    REN.light_cam.y != REN.cam.y ||
    REN.light_cam.zoom != REN.zoom;
  var light_gap = fps_low() ? 1000 : 33 * (SET.throttle ? 10 : 1);
  if (cam_moved || now_t - REN.light_t0 >= light_gap) {
    REN.light_t0 = now_t;
    REN.draw_light(dark2, now_t);
  }
};
REN.draw_light = function (dark, tmp_t) {
  var ctx = REN.light_ctx;
  var vw = REN.vw,
    vh = REN.vh,
    ts = REN.zoom;
  var lsc = REN.dpr * (REN.light_scale || 0.5);
  ctx.setTransform(lsc, 0, 0, lsc, 0, 0);
  REN.light_cam = { x: REN.cam.x, y: REN.cam.y, zoom: ts };
  REN.light_on = true;
  ctx.globalCompositeOperation = "source-over";
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, vw, vh);
  ctx.fillStyle = "rgba(7,9,26," + (dark * 0.94).toFixed(3) + ")";
  ctx.fillRect(0, 0, vw, vh);
  if (REN.sec_alpha() > 0.5) return;
  if (ts < 3) return;
  if (typeof light_grid_at == "function") light_grid_at(Math.floor(REN.cam.x), Math.floor(REN.cam.y));
  if (!LIGHT_GRID || !LIGHT_N) return;
  var tx0 = Math.floor(REN.cam.x - vw / (2 * ts)) - 2,
    tx1 = Math.ceil(REN.cam.x + vw / (2 * ts)) + 2;
  var ty0 = Math.floor(REN.cam.y - vh / (2 * ts)) - 2,
    ty1 = Math.ceil(REN.cam.y + vh / (2 * ts)) + 2;
  var tw = tx1 - tx0 + 1,
    th = ty1 - ty0 + 1;
  var scr = ren_light_scratch(tw, th);
  if (!scr || !REN.light_img) return;
  var cap_stride = REN.light_cap_w || tw;
  var fog_sh = 1 - fog_shadow_alpha() / 255;
  var px = REN.light_img.data;
  px.fill(0, 0, cap_stride * th * 4);
  for (var li = 0; li < LIGHT_N; li++) {
    var lx = LIGHT_IX[li];
    if (lx < tx0 || lx > tx1) continue;
    var ly = LIGHT_IY[li];
    if (ly < ty0 || ly > ty1) continue;
    if (!ren_light_tile_open(lx, ly)) continue;
    var lv = LIGHT_LV[li];
    if (lv <= 0.03) continue;
    if (!VIS.get(lx + "," + ly)) lv *= fog_sh;
    if (lv <= 0.02) continue;
    var la = Math.min(0.96, lv) * 255;
    var pix = (ly - ty0) * cap_stride + (lx - tx0);
    px[pix * 4 + 3] = la;
  }
  REN.light_sctx.putImageData(REN.light_img, 0, 0, 0, 0, tw, th);
  var ldx = (tx0 - REN.cam.x) * ts + vw / 2;
  var ldy = (ty0 - REN.cam.y) * ts + vh / 2;
  ctx.globalCompositeOperation = "destination-out";
  ctx.drawImage(scr, 0, 0, tw, th, ldx, ldy, tw * ts, th * ts);
  if (LIGHT_TN > 0) {
    var wpx = REN.light_warm_img.data;
    var rpx = REN.light_rift_img.data;
    var flick = 0.93 + 0.06 * Math.sin(tmp_t / 260) + 0.02 * Math.sin(tmp_t / 91);
    wpx.fill(0, 0, cap_stride * th * 4);
    rpx.fill(0, 0, cap_stride * th * 4);
    for (var ti = 0; ti < LIGHT_TN; ti++) {
      var twx = LIGHT_TX[ti];
      if (twx < tx0 || twx > tx1) continue;
      var twy = LIGHT_TY[ti];
      if (twy < ty0 || twy > ty1) continue;
      if (!ren_light_tile_open(twx, twy)) continue;
      var tbase = ((twy - ty0) * cap_stride + (twx - tx0)) * 4;
      var warm_v = LIGHT_TW[ti];
      if (warm_v > 0.04) {
        if (!VIS.get(twx + "," + twy)) warm_v *= fog_sh;
        if (warm_v > 0.03) {
          wpx[tbase] = 255;
          wpx[tbase + 1] = 176;
          wpx[tbase + 2] = 88;
          wpx[tbase + 3] = Math.min(1, warm_v * flick) * 30;
        }
      }
      var rift_v = LIGHT_TR[ti];
      if (rift_v > 0.04) {
        if (!VIS.get(twx + "," + twy)) rift_v *= fog_sh;
        if (rift_v > 0.03) {
          rpx[tbase] = 154;
          rpx[tbase + 1] = 107;
          rpx[tbase + 2] = 216;
          rpx[tbase + 3] = Math.min(1, rift_v) * 26;
        }
      }
    }
    ctx.globalCompositeOperation = "source-over";
    REN.light_sctx.putImageData(REN.light_warm_img, 0, 0, 0, 0, tw, th);
    ctx.drawImage(scr, 0, 0, tw, th, ldx, ldy, tw * ts, th * ts);
    REN.light_sctx.putImageData(REN.light_rift_img, 0, 0, 0, 0, tw, th);
    ctx.drawImage(scr, 0, 0, tw, th, ldx, ldy, tw * ts, th * ts);
  }
};
