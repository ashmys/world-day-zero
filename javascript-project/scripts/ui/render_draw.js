function ren_tile_dot(c2, wx, wy, ts, tmp_t) {
  var jx = tile_jitter(wx + 7, wy + 3),
    jy = tile_jitter(wx + 2, wy + 9);
  var ds = Math.max(1, Math.round(ts * 0.09));
  c2.fillStyle = tex_shade(tmp_t.col || "#333", cell_hash(wx, wy, 85) < 0.5 ? 1.3 : 0.75);
  c2.fillRect(
    Math.round(ts * (0.25 + jx * 0.5)),
    Math.round(ts * (0.25 + jy * 0.5)),
    ds,
    ds,
  );
}

function ren_chunk_has_deco(ch) {
  for (var idx = 0; idx < ch.t.length; idx++) {
    var cht = ch.t[idx];
    if (TEX_FULL.indexOf(cht) >= 0) continue;
    if (DATA.tile_deco[cht]) return true;
    if (DATA.tile_obj_chance[cht]) return true;
    if (DATA.tile_icon[cht] && ICON_KEEP[cht]) return true;
  }
  return false;
}

function ren_bake_tile_deco(c2, ch, cx, cy, ts) {
  var bits = [];
  for (var ly = 0; ly < CS; ly++)
    for (var lx = 0; lx < CS; lx++) {
      var idx = ly * CS + lx;
      if (!WORLD.all_seen && !ch.seen[idx]) continue;
      if (TEX_FULL.indexOf(ch.t[idx]) >= 0) continue;
      var tx = cx * CS + lx,
        ty = cy * CS + ly;
      var ch_t = ch.t[idx];
      var tile_ent = DATA.tile_idx[ch_t];
      if (!tile_ent) continue;
      var icon = null;
      var obj = typeof obj_at == "function" ? obj_at(tx, ty) : null;
      if (obj) icon = DATA.objs[obj.k].icon;
      else if (ch_t == "t") icon = "";
      var keep_a = ICON_KEEP[ch_t];
      if (!icon && !obj && DATA.tile_icon[ch_t] && (ch_t == "A" || ch_t == "Y" || keep_a != null))
        icon = DATA.tile_icon[ch_t];
      if (icon) {
        var flip = cell_hash(tx, ty, 84) < 0.5;
        var ink = icon == "torch" ? "#e0a35a" : tile_ent.ink || "#0b0d10";
        bits.push(idx);
        if (obj && obj.k == "grass") {
          var tuft = Math.round(ts * 1.5);
          draw_icon(
            c2,
            icon,
            lx * ts - Math.round((tuft - ts) / 2),
            ly * ts + ts - tuft - Math.round(ts * 0.1),
            tuft,
            "#bfe8b0",
            flip,
          );
          continue;
        }
        if (ch_t == "A" || ch_t == "Y" || ch_t == "Z") {
          var big = Math.round(ts * 1.9);
          draw_icon(c2, icon, lx * ts - Math.round((big - ts) / 2), ly * ts - Math.round((big - ts) / 2), big, ink, flip);
          continue;
        }
        var jit = tile_jitter(tx, ty);
        if (keep_a != null && keep_a < 1) c2.globalAlpha = keep_a;
        draw_icon(
          c2,
          icon,
          lx * ts + Math.round(jit.x * ts),
          ly * ts + Math.round(jit.y * ts),
          ts,
          ink,
          flip,
        );
        if (keep_a != null && keep_a < 1) c2.globalAlpha = 1;
        continue;
      }
      var dr = DATA.tile_deco[ch_t];
      if (!dr) continue;
      var r2 = cell_hash(tx, ty, 81);
      if (r2 < 0.05)
        icon = dr[Math.floor(cell_hash(tx, ty, 82) * dr.length)];
      else if (r2 < 0.09) {
        c2.save();
        c2.translate(lx * ts, ly * ts);
        ren_tile_dot(c2, tx, ty, ts, tile_ent);
        c2.restore();
        bits.push(idx);
      }
      if (!icon) continue;
      var jit2 = tile_jitter(tx, ty);
      var flip2 = cell_hash(tx, ty, 84) < 0.5;
      bits.push(idx);
      draw_icon(
        c2,
        icon,
        lx * ts + Math.round(jit2.x * ts),
        ly * ts + Math.round(jit2.y * ts),
        ts,
        tile_ent.ink || "#0b0d10",
        flip2,
      );
    }
  return bits;
}

function ren_rect_off(dx, dy, w, h, vw, vh) {
  return dx + w < 0 || dy + h < 0 || dx > vw || dy > vh;
}

function ren_lod_terrain(ctx, ts, vw, vh, x0, y0, x1, y1) {
  var sx0 = Math.floor(x0 / TSEC),
    sx1 = Math.floor(x1 / TSEC),
    sy0 = Math.floor(y0 / TSEC),
    sy1 = Math.floor(y1 / TSEC);
  var ts_sec = ts * TSEC;
  var budget = { n: 1 };
  ctx.imageSmoothingEnabled = tex_smooth(false);
  for (var sy = sy0; sy <= sy1; sy++)
    for (var sx = sx0; sx <= sx1; sx++) {
      var px = Math.round((sx * TSEC - REN.cam.x) * ts + vw / 2),
        py = Math.round((sy * TSEC - REN.cam.y) * ts + vh / 2);
      if (sector_seen(sx, sy)) {
        sector_seen_blit(ctx, sx, sy, px, py, ts_sec, budget);
      } else if (sector_rough_known(sx, sy)) {
        var rcv = lod_canvas(sx, sy, 2);
        if (rcv) {
          ctx.globalAlpha = 0.85;
          sector_blit(ctx, rcv, px, py, ts_sec);
          ctx.globalAlpha = 1;
        }
      }
    }
  ctx.imageSmoothingEnabled = tex_smooth(true);
}

function ren_blit_base(ctx, ts, vw, vh, wx, wy) {
  var cx = chunk_of_x(wx),
    cy = chunk_of_x(wy);
  var chunk = REN.tile_cv[chunk_key(cx, cy)];
  if (!chunk || !chunk.cv) return;
  var bts = chunk.ts;
  var lx = wx - cx * CS,
    ly = wy - cy * CS;
  var px = Math.round((wx - REN.cam.x) * ts + vw / 2);
  var py = Math.round((wy - REN.cam.y) * ts + vh / 2);
  ctx.imageSmoothingEnabled = tex_smooth(false);
  ctx.drawImage(chunk.cv, lx * bts, ly * bts, bts, bts, px, py, ts + 1, ts + 1);
  ctx.imageSmoothingEnabled = tex_smooth(true);
}

function ren_erase_deco(ctx, ts, vw, vh, wx, wy) {
  if (ts < 6) return;
  ren_blit_base(ctx, ts, vw, vh, wx, wy);
}

function ren_obj_hidden(wx, wy, hero_ent) {
  if (!VIS.get(wx + "," + wy)) {
    var near = Math.abs(wx - hero_ent.pos.x) <= 2 && Math.abs(wy - hero_ent.pos.y) <= 2;
    if (!near) return true;
  }
  if (typeof ent_vis_at == "function" && !ent_vis_at(wx, wy)) return true;
  return false;
}

function ren_hide_chunk_objects(ctx, ts, vw, vh, cx, cy, hero_ent) {
  var chunk = REN.tile_cv[chunk_key(cx, cy)];
  if (!chunk || !chunk.deco) return;
  var live = WORLD.chunks[chunk_key(cx, cy)];
  if (chunk.deco_bits) {
    for (var bi = 0; bi < chunk.deco_bits.length; bi++) {
      var bidx = chunk.deco_bits[bi];
      if (live && !WORLD.all_seen && !live.seen[bidx]) continue;
      var bwx = cx * CS + (bidx % CS),
        bwy = cy * CS + Math.floor(bidx / CS);
      if (!ren_obj_hidden(bwx, bwy, hero_ent)) continue;
      ren_blit_base(ctx, ts, vw, vh, bwx, bwy);
    }
    return;
  }
  for (var ly = 0; ly < CS; ly++)
    for (var lx = 0; lx < CS; lx++) {
      if (live && !WORLD.all_seen && !live.seen[ly * CS + lx]) continue;
      var wx = cx * CS + lx,
        wy = cy * CS + ly;
      if (!ren_obj_hidden(wx, wy, hero_ent)) continue;
      ren_blit_base(ctx, ts, vw, vh, wx, wy);
    }
}

function ren_hide_objects(ctx, ts, vw, vh, ccx0, ccx1, ccy0, ccy1) {
  if (ts < CHUNK_MIN_TS) return;
  if (typeof VIS == "undefined" || typeof obj_at != "function") return;
  if (!STATE || !STATE.hero) return;
  var hero_ent = STATE.hero;
  for (var cy = ccy0; cy <= ccy1; cy++)
    for (var cx = ccx0; cx <= ccx1; cx++)
      ren_hide_chunk_objects(ctx, ts, vw, vh, cx, cy, hero_ent);
}

function ent_vis_at(wx, wy) {
  if (WORLD.all_seen) return true;
  var hero_ent = STATE.hero;
  if (Math.abs(wx - hero_ent.pos.x) <= 2 && Math.abs(wy - hero_ent.pos.y) <= 2)
    return typeof los_clear == "function" && los_clear(hero_ent.pos.x, hero_ent.pos.y, wx, wy);
  return typeof lit_here == "function" && lit_here(wx, wy);
}

function ent_is_visible(e) {
  if (WORLD.all_seen) return true;
  if (!e || !STATE || !STATE.hero) return false;
  var ex = e.pos ? e.pos.x : e.x,
    ey = e.pos ? e.pos.y : e.y;
  if (ex == null || ey == null) return false;
  if (Math.abs(ex - STATE.hero.pos.x) <= 2 && Math.abs(ey - STATE.hero.pos.y) <= 2)
    return typeof los_clear == "function" && los_clear(STATE.hero.pos.x, STATE.hero.pos.y, ex, ey);
  if (!VIS.get(ex + "," + ey)) return false;
  return typeof lit_here != "function" || lit_here(ex, ey);
}

function ent_shadow_alpha(ts) {
  return 0.55 * clamp((ts - REN.min) / (12 - REN.min), 0, 1);
}

function ent_shadow_on(ctx, ts, alpha) {
  ctx.save();
  ctx.shadowColor = "rgba(5,6,9," + alpha.toFixed(3) + ")";
  ctx.shadowBlur = Math.max(2, ts * 0.18);
  ctx.shadowOffsetY = Math.max(1, ts * 0.1);
}

function draw_ent_icon(ctx, name, px, py, ts, col, flip) {
  var alpha = ent_shadow_alpha(ts);
  if (alpha > 0.02) {
    ent_shadow_on(ctx, ts, alpha);
    draw_icon(ctx, name, px, py, ts, col, flip);
    ctx.restore();
  } else draw_icon(ctx, name, px, py, ts, col, flip);
}

function ren_draw_drop(ctx, ts, vw, vh, drop) {
  var pxg = Math.round((drop.x - REN.cam.x) * ts + vw / 2),
    pyg = Math.round((drop.y - REN.cam.y) * ts + vh / 2);
  var gj = tile_jitter(drop.x * 3 + 1, drop.y * 3 + 2);
  var dxg = pxg + Math.round(gj.x * ts),
    dyg = pyg + Math.round(gj.y * ts);
  var name = DATA.ground_icon[drop.kind] || "pack";
  var col = "#ffd76b";
  if (drop.it) {
    name = item_icon(drop.it);
    var rar_col = ["#d9dde4", "#d9dde4", "#8fe0a8", "#7aa7ff", "#c9a3ff"];
    col = rar_col[drop.it.rar || 1] || "#d9dde4";
  }
  draw_ent_icon(ctx, name, dxg, dyg, ts, col);
}

function ren_ent_block(ctx, px, py, ts, col, strong) {
  var pad = Math.max(1, Math.round(ts * 0.14));
  var side = ts - pad * 2;
  if (side < 2) return;
  ctx.globalAlpha = strong ? 0.92 : 0.66;
  ctx.fillStyle = col;
  ctx.fillRect(px + pad, py + pad, side, side);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(7,8,11,0.8)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + pad + 0.5, py + pad + 0.5, side - 1, side - 1);
}

function ren_draw_npc(ctx, ts, vw, vh, npc_ent) {
  if (typeof ent_mov_start == "function") ent_mov_start(npc_ent, npc_ent.x, npc_ent.y);
  var pxn = Math.round((npc_ent.x - REN.cam.x) * ts + vw / 2),
    pyn = Math.round((npc_ent.y - REN.cam.y) * ts + vh / 2);
  var movn = typeof ent_mov_off == "function" ? ent_mov_off(npc_ent, npc_ent.x, npc_ent.y) : null;
  if (movn) {
    pxn += Math.round(movn.x * ts);
    pyn += Math.round(movn.y * ts);
  }
  var lungn = typeof ent_lunge_off == "function" ? ent_lunge_off(npc_ent, npc_ent.x, npc_ent.y) : null;
  if (lungn) {
    pxn += Math.round(lungn.x * ts);
    pyn += Math.round(lungn.y * ts);
  }
  var offn = typeof fx_offset == "function" ? fx_offset(npc_ent.x, npc_ent.y) : null;
  if (offn) {
    pxn += Math.round(offn.x * ts);
    pyn += Math.round(offn.y * ts);
  }
  var nname = DATA.npc_icon[npc_ent.role] || "comp";
  var nring = typeof stance_ring_ent == "function" ? stance_ring_ent(npc_ent) : stance_ring(npc_ent.fac);
  if (ts < 12) {
    ren_ent_block(ctx, pxn, pyn, ts, nring.col, nring.a > 0.5);
    return;
  }
  ren_ent_draw(ctx, nname, pxn, pyn, ts, ent_tint(ent_base_color(npc_ent), npc_ent, npc_ent.x, npc_ent.y), nring);
  if (npc_ent.hp != null && npc_ent.hp_max) ren_hp_bar(ctx, pxn, pyn, ts, npc_ent.hp, npc_ent.hp_max);
}

function ren_draw_mob(ctx, ts, vw, vh, mob_ent) {
  if (mob_ent.mark > 0) mob_ent.mark--;
  if (typeof ent_mov_start == "function") ent_mov_start(mob_ent, mob_ent.x, mob_ent.y);
  var pxm = Math.round((mob_ent.x - REN.cam.x) * ts + vw / 2),
    pym = Math.round((mob_ent.y - REN.cam.y) * ts + vh / 2);
  var movm = typeof ent_mov_off == "function" ? ent_mov_off(mob_ent, mob_ent.x, mob_ent.y) : null;
  if (movm) {
    pxm += Math.round(movm.x * ts);
    pym += Math.round(movm.y * ts);
  }
  var lungm = typeof ent_lunge_off == "function" ? ent_lunge_off(mob_ent, mob_ent.x, mob_ent.y) : null;
  if (lungm) {
    pxm += Math.round(lungm.x * ts);
    pym += Math.round(lungm.y * ts);
  }
  var offm = typeof fx_offset == "function" ? fx_offset(mob_ent.x, mob_ent.y) : null;
  if (offm) {
    pxm += Math.round(offm.x * ts);
    pym += Math.round(offm.y * ts);
  }
  var mname = mob_icon(mob_ent.name);
  var mring = typeof stance_ring_ent == "function" ? stance_ring_ent(mob_ent) : stance_ring(mob_ent.fac);
  if (mob_ent.boss) {
    var boss_hostile = typeof stance == "function" && stance(mob_ent.fac, "player") < 0;
    if (boss_hostile) mring = { col: "#ff5a4a", w: 3, a: 1 };
    else mring = { col: mring.col, w: 2.5, a: 0.95 };
  }
  if (ts < 12) {
    ren_ent_block(ctx, pxm, pym, ts, mring.col, mring.a > 0.5);
    return;
  }
  ren_ent_draw(ctx, mname, pxm, pym, ts, ent_tint(ent_base_color(mob_ent), mob_ent, mob_ent.x, mob_ent.y), mring);
  ren_hp_bar(ctx, pxm, pym, ts, mob_ent.hp, mob_ent.hp_max);
}

function ren_draw_hero(ctx, ts, vw, vh) {
  var hero_ent = STATE.hero;
  if (typeof ent_mov_start == "function") ent_mov_start(hero_ent, hero_ent.pos.x, hero_ent.pos.y);
  var pxh = Math.round((hero_ent.pos.x - REN.cam.x) * ts + vw / 2),
    pyh = Math.round((hero_ent.pos.y - REN.cam.y) * ts + vh / 2);
  var movh = typeof ent_mov_off == "function" ? ent_mov_off(hero_ent, hero_ent.pos.x, hero_ent.pos.y) : null;
  if (movh) {
    pxh += Math.round(movh.x * ts);
    pyh += Math.round(movh.y * ts);
  }
  var lungh = typeof ent_lunge_off == "function" ? ent_lunge_off(hero_ent, hero_ent.pos.x, hero_ent.pos.y) : null;
  if (lungh) {
    pxh += Math.round(lungh.x * ts);
    pyh += Math.round(lungh.y * ts);
  }
  var offh = typeof fx_offset == "function" ? fx_offset(hero_ent.pos.x, hero_ent.pos.y) : null;
  if (offh) {
    pxh += Math.round(offh.x * ts);
    pyh += Math.round(offh.y * ts);
  }
  ren_ent_draw(ctx, hero_ent.icon || "comp", pxh, pyh, ts, ent_tint(ent_base_color(hero_ent), hero_ent, hero_ent.pos.x, hero_ent.pos.y), { col: "#f2f0ea", w: 2, a: 0.7 });
  ren_hp_bar(ctx, pxh, pyh, ts, hero_ent.hp, calc_derived(hero_ent).hp_max);
}

function ren_draw_walk_path(ctx, ts, vw, vh) {
  if (typeof MAP == "undefined" || !MAP.walk || !STATE || STATE.phase != "play") return;
  var pth = MAP.walk.path;
  var cx0 = REN.cam.x - vw / 2 / ts,
    cx1 = REN.cam.x + vw / 2 / ts;
  var cy0 = REN.cam.y - vh / 2 / ts,
    cy1 = REN.cam.y + vh / 2 / ts;
  if (REN.sec_alpha() > 0.5) {
    var hx_s = (STATE.hero.pos.x + 0.5 - REN.cam.x) * ts + vw / 2,
      hy_s = (STATE.hero.pos.y + 0.5 - REN.cam.y) * ts + vh / 2;
    var tx_s = (MAP.walk.tx + 0.5 - REN.cam.x) * ts + vw / 2,
      ty_s = (MAP.walk.ty + 0.5 - REN.cam.y) * ts + vh / 2;
    ctx.strokeStyle = "rgba(150,190,255,0.9)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(hx_s, hy_s);
    for (var sidx = MAP.walk.i; sidx < pth.length; sidx += Math.max(1, Math.floor(pth.length / 24))) {
      var sxp = (pth[sidx][0] + 0.5 - REN.cam.x) * ts + vw / 2,
        syp = (pth[sidx][1] + 0.5 - REN.cam.y) * ts + vh / 2;
      ctx.lineTo(sxp, syp);
    }
    ctx.lineTo(tx_s, ty_s);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  for (var idx = 0; idx < pth.length; idx++) {
    var tx = pth[idx][0],
      ty = pth[idx][1];
    if (tx < cx0 || tx > cx1 || ty < cy0 || ty > cy1) continue;
    var px = Math.round((tx + 0.5 - REN.cam.x) * ts + vw / 2),
      py = Math.round((ty + 0.5 - REN.cam.y) * ts + vh / 2);
    var tmp_r = Math.max(2.5, ts * 0.16);
    ctx.beginPath();
    ctx.arc(px, py, tmp_r + 1, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(7,9,14,0.75)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, tmp_r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(150,190,255,0.92)";
    ctx.fill();
  }
  var txp = Math.round((MAP.walk.tx - REN.cam.x) * ts + vw / 2),
    typ = Math.round((MAP.walk.ty - REN.cam.y) * ts + vh / 2);
  ctx.strokeStyle = "rgba(7,9,14,0.85)";
  ctx.lineWidth = 3.5;
  ctx.strokeRect(txp + 0.5, typ + 0.5, ts - 1, ts - 1);
  ctx.strokeStyle = "rgba(150,190,255,0.95)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(txp + 0.5, typ + 0.5, ts - 1, ts - 1);
}

function ren_draw_trv_path(ctx, ts, vw, vh) {
  if (typeof TRV == "undefined" || !TRV || !STATE || STATE.phase != "play") return;
  var hero_ent = STATE.hero;
  var hx = (hero_ent.pos.x + 0.5 - REN.cam.x) * ts + vw / 2,
    hy = (hero_ent.pos.y + 0.5 - REN.cam.y) * ts + vh / 2;
  var ex = TRV.tx,
    ey = TRV.ty;
  if (TRV.segs && TRV.segs.length) {
    var seg = TRV.segs[Math.min(TRV.seg_i, TRV.segs.length - 1)];
    if (seg) {
      ex = seg.x1;
      ey = seg.y1;
    }
  }
  var px = (ex + 0.5 - REN.cam.x) * ts + vw / 2,
    py = (ey + 0.5 - REN.cam.y) * ts + vh / 2;
  ctx.strokeStyle = "rgba(150,190,255,0.75)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);
}

function ren_draw_bld(ctx, ts, vw, vh) {
  if (!STATE || STATE.phase != "play" || typeof build_check != "function") return;
  var hero_ent = STATE.hero;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      var wx = hero_ent.pos.x + dx,
        wy = hero_ent.pos.y + dy;
      if (!seen_at(wx, wy)) continue;
      var px = Math.round((wx - REN.cam.x) * ts + vw / 2),
        py = Math.round((wy - REN.cam.y) * ts + vh / 2);
      var ok = !build_check(wx, wy, BLD.def);
      ctx.fillStyle = ok ? "rgba(122,167,255,0.3)" : "rgba(224,86,86,0.14)";
      ctx.fillRect(px, py, ts, ts);
      if (ok) {
        ctx.strokeStyle = "rgba(122,167,255,0.9)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 0.5, py + 0.5, ts - 1, ts - 1);
      }
    }
}

function ren_throw_range(ctx, ts, vw, vh) {
  var hero_ent = STATE.hero;
  for (var dy = -4; dy <= 4; dy++)
    for (var dx = -4; dx <= 4; dx++) {
      var tmp_d = Math.max(Math.abs(dx), Math.abs(dy));
      if (tmp_d < 1 || tmp_d > 4) continue;
      var wx = hero_ent.pos.x + dx,
        wy = hero_ent.pos.y + dy;
      if (!los_clear(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) continue;
      var px = Math.round((wx - REN.cam.x) * ts + vw / 2),
        py = Math.round((wy - REN.cam.y) * ts + vh / 2);
      ctx.fillStyle = "rgba(255,215,107,0.16)";
      ctx.fillRect(px, py, ts, ts);
    }
}

function ren_hover_ok() {
  if (typeof IN == "undefined" || !IN.hover) return false;
  if (typeof mask_open == "function" && mask_open()) return false;
  if (IN.pan || IN.pinch || IN.multi) return false;
  if (!STATE || STATE.phase != "play") return false;
  if (typeof TGT !== "undefined" && TGT) return false;
  if (typeof THROW !== "undefined" && THROW) return false;
  return true;
}

function ren_hover(ctx, ts, vw, vh, in_sector) {
  if (!ren_hover_ok()) return;
  var sector_now = REN.sec_alpha() > 0.5;
  if (sector_now != in_sector) return;
  ctx.save();
  if (in_sector) {
    var tmp_w = REN.to_worldf(IN.hover.x, IN.hover.y);
    var sx = sec_of(tmp_w.x),
      sy = sec_of(tmp_w.y);
    var ts_sec = ts * TSEC;
    var px = Math.round((sx * TSEC - REN.cam.x) * ts + vw / 2),
      py = Math.round((sy * TSEC - REN.cam.y) * ts + vh / 2);
    ctx.fillStyle = "rgba(122,167,255,0.10)";
    ctx.fillRect(px, py, ts_sec, ts_sec);
    ctx.strokeStyle = "rgba(122,167,255,0.9)";
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, ts_sec - 2, ts_sec - 2);
  } else {
    var tmp_t = REN.to_world(IN.hover.x, IN.hover.y);
    var px2 = Math.round((tmp_t.x - REN.cam.x) * ts + vw / 2),
      py2 = Math.round((tmp_t.y - REN.cam.y) * ts + vh / 2);
    ctx.fillStyle = "rgba(122,167,255,0.14)";
    ctx.fillRect(px2, py2, ts, ts);
    ctx.strokeStyle = "rgba(122,167,255,0.9)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px2 + 0.5, py2 + 0.5, ts - 1, ts - 1);
  }
  ctx.restore();
}

function ren_draw_fx(ctx, ts, vw, vh) {
  if (!FX.list.length) return;
  var now_ms = Date.now();
  FX.list.forEach((tmp_f) => {
    var tmp_p = (now_ms - tmp_f.t0) / tmp_f.dur;
    if (tmp_p < 0 || tmp_p > 1) return;
    if (tmp_f.k == "say") {
      ren_draw_say(ctx, ts, vw, vh, tmp_f, tmp_p);
      return;
    }
    if (tmp_f.k == "gain") {
      ren_draw_gain(ctx, ts, vw, vh, tmp_f, tmp_p);
      return;
    }
    if (tmp_f.k == "dmg") {
      var dx2 = (tmp_f.ax + 0.5 - REN.cam.x) * ts + vw / 2;
      var dy2 = (tmp_f.ay + 0.5 - REN.cam.y) * ts + vh / 2 - ts * 0.4 - tmp_p * ts * 0.8;
      if (dx2 < -40 || dx2 > vw + 40 || dy2 < -20 || dy2 > vh + 20) return;
      var sc_f = tmp_f.sc == null ? 0.5 : tmp_f.sc;
      var fs2 = clamp(Math.round(ts * 0.42 * (0.72 + 1.1 * sc_f)), 9, 30);
      ctx.save();
      ctx.globalAlpha = tmp_p < 0.7 ? 1 : (1 - tmp_p) / 0.3;
      ctx.font = "700 " + fs2 + "px " + UI_FONT;
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(7,8,11,0.85)";
      ctx.lineWidth = 3;
      ctx.strokeText(tmp_f.txt, dx2, dy2);
      ctx.fillStyle = tmp_f.col;
      ctx.fillText(tmp_f.txt, dx2, dy2);
      if ((tmp_f.n || 1) > 1) {
        var count_txt = "x" + tmp_f.n;
        var half_w = ctx.measureText(tmp_f.txt).width / 2;
        var fs3 = Math.max(9, Math.round(fs2 * 0.75));
        ctx.font = "700 " + fs3 + "px " + UI_FONT;
        ctx.textAlign = "left";
        ctx.strokeText(count_txt, dx2 + half_w + 2, dy2);
        ctx.fillStyle = tmp_f.col;
        ctx.fillText(count_txt, dx2 + half_w + 2, dy2);
      }
      ctx.restore();
      return;
    }
    if (tmp_f.k == "burst") {
      var bx2 = (tmp_f.ax + 0.5 - REN.cam.x) * ts + vw / 2;
      var by2 = (tmp_f.ay + 0.5 - REN.cam.y) * ts + vh / 2;
      var rr = ts * (0.2 + 0.9 * tmp_p);
      ctx.save();
      ctx.globalAlpha = 1 - tmp_p;
      for (var pi = 0; pi < 7; pi++) {
        var pa = (pi / 7) * Math.PI * 2 + tmp_f.t0 % 7;
        var pd = rr * (0.6 + 0.4 * cell_hash(tmp_f.ax, tmp_f.ay, pi + 3));
        ctx.fillStyle = pi % 2 ? tmp_f.col : "rgba(242,240,234,0.9)";
        var sz = Math.max(1.5, ts * 0.1 * (1 - tmp_p));
        ctx.fillRect(bx2 + Math.cos(pa) * pd - sz / 2, by2 + Math.sin(pa) * pd - sz / 2, sz, sz);
      }
      ctx.restore();
      return;
    }
    var ax = (tmp_f.ax + 0.5 - REN.cam.x) * ts + vw / 2,
      ay = (tmp_f.ay + 0.5 - REN.cam.y) * ts + vh / 2;
    var bx = (tmp_f.bx + 0.5 - REN.cam.x) * ts + vw / 2,
      by = (tmp_f.by + 0.5 - REN.cam.y) * ts + vh / 2;
    if (tmp_f.k == "shot") {
      var hx = ax + (bx - ax) * tmp_p,
        hy = ay + (by - ay) * tmp_p;
      var grad = ctx.createLinearGradient(ax, ay, hx, hy);
      grad.addColorStop(0, "rgba(255,215,107,0)");
      grad.addColorStop(1, tmp_f.col);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = tmp_f.col;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (tmp_p > 0.78 && tmp_f.bx != null) {
        ctx.save();
        ctx.globalAlpha = (1 - tmp_p) / 0.22;
        for (var fi = 0; fi < 4; fi++) {
          var fa = (fi / 4) * Math.PI * 2 + 0.6;
          var fd = ts * (0.14 + 0.3 * (tmp_p - 0.78) / 0.22);
          ctx.fillStyle = fi % 2 ? tmp_f.col : "rgba(242,240,234,0.85)";
          ctx.fillRect(bx + Math.cos(fa) * fd - 1, by + Math.sin(fa) * fd - 1, 2.4, 2.4);
        }
        ctx.restore();
      }
      return;
    }
    if (tmp_p > 0.55) {
      var ip = (tmp_p - 0.55) / 0.45;
      ctx.strokeStyle = "rgba(255,255,255," + (0.65 * (1 - ip)).toFixed(3) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, ts * (0.16 + 0.3 * ip), 0, Math.PI * 2);
      ctx.stroke();
    }
    if (tmp_f.after && tmp_f.k == "melee") ren_draw_fx_after(ctx, ts, tmp_f, tmp_p, ax, ay, bx, by);
  });
}

function ren_draw_fx_after(ctx, ts, tmp_f, tmp_p, ax, ay, bx, by) {
  var col = FX_AFTER_COL[tmp_f.after] || "#ffe9a8";
  var fade = 1 - tmp_p;
  var dirx = bx - ax,
    diry = by - ay;
  var dl = Math.sqrt(dirx * dirx + diry * diry) || 1;
  dirx /= dl;
  diry /= dl;
  ctx.save();
  ctx.lineCap = "round";
  if (tmp_f.after == "arc" || tmp_f.after == "torch") {
    var swing_a = Math.atan2(diry, dirx);
    var sweep = 1.9 * (tmp_f.after == "torch" ? 1.25 : 1);
    var a0 = swing_a - 1.5 + 2.6 * tmp_p * 0.85;
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.85 * fade;
    ctx.lineWidth = Math.max(1.5, ts * 0.09);
    ctx.beginPath();
    ctx.arc(bx, by, ts * 0.62, a0, a0 + sweep * 0.55);
    ctx.stroke();
    ctx.globalAlpha = 0.4 * fade;
    ctx.lineWidth = Math.max(1, ts * 0.05);
    ctx.beginPath();
    ctx.arc(bx, by, ts * 0.44, a0 + 0.15, a0 + sweep * 0.45);
    ctx.stroke();
  } else if (tmp_f.after == "chop") {
    var spread = ts * (0.1 + 0.34 * tmp_p);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.9 * fade;
    ctx.lineWidth = Math.max(1.5, ts * 0.1);
    ctx.beginPath();
    ctx.moveTo(bx - spread - ts * 0.22, by - ts * 0.5);
    ctx.lineTo(bx - spread * 0.4, by + ts * 0.06);
    ctx.moveTo(bx + spread + ts * 0.22, by - ts * 0.5);
    ctx.lineTo(bx + spread * 0.4, by + ts * 0.06);
    ctx.stroke();
    ctx.globalAlpha = 0.6 * fade;
    ctx.fillStyle = col;
    ctx.fillRect(bx - 1.5, by - ts * 0.05, 3, 3);
  } else if (tmp_f.after == "slam") {
    var rr = ts * (0.18 + 0.5 * tmp_p);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.85 * fade;
    ctx.lineWidth = Math.max(2, ts * 0.12);
    ctx.beginPath();
    ctx.arc(bx, by, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.55 * fade;
    ctx.lineWidth = Math.max(1, ts * 0.06);
    for (var ti = 0; ti < 4; ti++) {
      var ta = Math.PI / 4 + (ti * Math.PI) / 2;
      var tr0 = rr * 0.9;
      var tr1 = rr + ts * 0.22;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(ta) * tr0, by + Math.sin(ta) * tr0);
      ctx.lineTo(bx + Math.cos(ta) * tr1, by + Math.sin(ta) * tr1);
      ctx.stroke();
    }
  } else if (tmp_f.after == "thrust") {
    var back = ts * (0.95 - 0.75 * tmp_p);
    var tip0 = ts * 0.12;
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.9 * fade;
    ctx.lineWidth = Math.max(1.5, ts * 0.08);
    ctx.beginPath();
    ctx.moveTo(bx - dirx * back, by - diry * back);
    ctx.lineTo(bx + dirx * tip0, by + diry * tip0);
    ctx.stroke();
  } else if (tmp_f.after == "spark") {
    ctx.fillStyle = col;
    for (var si = 0; si < 3; si++) {
      var sa = (si - 1) * 0.7;
      var sx2 = bx + Math.cos(sa) * ts * 0.3;
      var sy2 = by - ts * (0.1 + 0.5 * tmp_p) - (si == 1 ? ts * 0.16 : 0);
      var ss = Math.max(1.5, ts * 0.09 * (1 - tmp_p * 0.6));
      ctx.globalAlpha = 0.9 * fade;
      ctx.beginPath();
      ctx.arc(sx2, sy2, ss, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function ren_draw_gain(ctx, ts, vw, vh, tmp_f, tmp_p) {
  var gx = (tmp_f.ax + 0.5 - REN.cam.x) * ts + vw / 2;
  var gy = (tmp_f.ay + 0.5 - REN.cam.y) * ts + vh / 2;
  if (gx < -40 || gx > vw + 40 || gy < -40 || gy > vh + 40) return;
  var rise = tmp_p * ts * 1.35;
  var alpha = tmp_p < 0.75 ? 1 : (1 - tmp_p) / 0.25;
  var bob = Math.sin(tmp_p * Math.PI * 3) * ts * 0.05;
  var sz = Math.max(10, ts * 0.92);
  ctx.save();
  ctx.globalAlpha = alpha;
  draw_icon(ctx, tmp_f.icon, gx - sz / 2, gy - rise + bob - sz / 2 - ts * 0.18, sz, tmp_f.col);
  ctx.restore();
}

function ren_say_tokens(txt) {
  var toks = [];
  var src = typeof bb_parse == "function" ? bb_parse(txt) : [{ t: txt, tag: "" }];
  src.forEach((seg) => {
    if (!seg.t) return;
    var words = seg.t.split(" ");
    words.forEach((tmp_w) => {
      if (tmp_w) toks.push({ t: tmp_w, tag: seg.tag || "" });
    });
  });
  return toks;
}

function ren_say_lines(ctx, toks, max_w, max_lines) {
  var lines = [],
    cur = [],
    cur_w = 0;
  var space = ctx.measureText(" ").width;
  for (var idx = 0; idx < toks.length; idx++) {
    var tk = toks[idx];
    var tmp_w = ctx.measureText(tk.t).width;
    var add = cur.length ? space + tmp_w : tmp_w;
    if (cur.length && cur_w + add > max_w) {
      lines.push(cur);
      cur = [{ t: tk.t, tag: tk.tag }];
      cur_w = tmp_w;
    } else {
      cur.push({ t: tk.t, tag: tk.tag });
      cur_w += add;
    }
    if (lines.length == max_lines) break;
  }
  if (cur.length && lines.length < max_lines) lines.push(cur);
  var rest = idx < toks.length;
  if (rest && lines.length) {
    var last = lines[lines.length - 1];
    if (last.length > 1) last.pop();
    last.push({ t: "…", tag: "" });
  }
  return lines;
}

function ren_draw_say(ctx, ts, vw, vh, tmp_f, tmp_p) {
  var bx = (tmp_f.ax + 0.5 - REN.cam.x) * ts + vw / 2;
  var by = (tmp_f.ay - REN.cam.y) * ts + vh / 2 - 6;
  if (bx < -80 || bx > vw + 80 || by < -30 || by > vh + 30) return;
  var alpha = 1;
  if (tmp_p > 0.8) alpha = (1 - tmp_p) / 0.2;
  var fs = clamp(Math.round(ts * 0.52), 10, 15);
  var max_w = clamp(vw * 0.42, 100, 260);
  var pad = 5;
  ctx.font = fs + "px " + UI_FONT;
  var lines = ren_say_lines(ctx, ren_say_tokens(tmp_f.txt), max_w - pad * 2, 4);
  var lh = Math.round(fs * 1.25);
  var bw = 0;
  lines.forEach((ln) => {
    var count = 0;
    ln.forEach((tk, i2) => {
      count += ctx.measureText(tk.t).width;
      if (i2) count += ctx.measureText(" ").width;
    });
    if (count > bw) bw = count;
  });
  var bh = lines.length * lh - (lh - fs) + pad * 2;
  var x0 = clamp(bx - bw / 2, 3, vw - bw - 3);
  var y0 = clamp(by - bh - 4, 3, vh - bh - 3);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(20,23,30,0.92)";
  ctx.strokeStyle = "rgba(242,240,234,0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  var tmp_r = 5;
  ctx.moveTo(x0 + tmp_r, y0);
  ctx.lineTo(x0 + bw - tmp_r, y0);
  ctx.quadraticCurveTo(x0 + bw, y0, x0 + bw, y0 + tmp_r);
  ctx.lineTo(x0 + bw, y0 + bh - tmp_r);
  ctx.quadraticCurveTo(x0 + bw, y0 + bh, x0 + bw - tmp_r, y0 + bh);
  ctx.lineTo(x0 + tmp_r, y0 + bh);
  ctx.quadraticCurveTo(x0, y0 + bh, x0, y0 + bh - tmp_r);
  ctx.lineTo(x0, y0 + tmp_r);
  ctx.quadraticCurveTo(x0, y0, x0 + tmp_r, y0);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "left";
  lines.forEach((ln, li) => {
    var lx = x0 + pad;
    var ly = y0 + pad + li * lh + fs * 0.82;
    ln.forEach((tk) => {
      var bold = tk.tag == "b" || tk.tag == "glint";
      ctx.font = (bold ? "700 " : "") + fs + "px " + UI_FONT;
      ctx.fillStyle = BB_HEX[tk.tag] || "#f2f0ea";
      ctx.fillText(tk.t, lx, ly);
      lx += ctx.measureText(tk.t).width + ctx.measureText(" ").width;
    });
  });
  ctx.restore();
}
