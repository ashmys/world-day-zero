var FX = { list: [], anim: false, cap: 22 };
var HIT_FLASH = {};
var SHAKE = { t0: 0, dur: 0, mag: 0, raf: false };
var MOV = { last: new WeakMap(), anim: new WeakMap(), pumping: false };
var LUNGE = { anim: new WeakMap() };
var FX_AFTER_COL = {
  arc: "#ffe9a8",
  chop: "#ffd76b",
  slam: "#e0a35a",
  thrust: "#d8e5ff",
  spark: "#c9a3ff",
  torch: "#ffb058",
};
var FX_AFTER_OF = {
  sword: "arc",
  blade: "arc",
  dagger: "arc",
  bow: "arc",
  sling: "arc",
  axe: "chop",
  pickaxe: "chop",
  shovel: "chop",
  spear: "thrust",
  hammer: "slam",
  gauntlet: "slam",
  staff: "spark",
  torch: "torch",
  fist: "slam",
};
var ENT_HUES = [
  "#c8a37e",
  "#a9836a",
  "#8f9b84",
  "#7e93a8",
  "#a8a08e",
  "#9b7f8e",
  "#b08d6e",
  "#7f9b8e",
  "#a0937f",
  "#8e9ba8",
  "#a89a7e",
  "#93867a",
];
var ENT_BASE_COL = new WeakMap();
var SAY_MAX = 160;

function fx_after_kind(wkind) {
  return FX_AFTER_OF[wkind] || null;
}

function fx_after_on() {
  if (typeof SET == "undefined" || !SET) return false;
  if (SET.fx_fx === false) return false;
  return true;
}

function ent_mov_dur() {
  var base = 150;
  if (typeof anim_ms == "function") base = anim_ms(150);
  if (STATE && STATE.phase == "play" && typeof turn_ms == "function") {
    var ms = turn_ms();
    if (ms > base) base = ms;
  }
  return Math.max(50, Math.min(420, base));
}

function ent_mov_step_ms() {
  if (STATE && STATE.phase == "play" && typeof turn_ms_swim == "function")
    return Math.max(40, turn_ms_swim());
  return typeof turn_ms == "function" ? Math.max(40, turn_ms()) : 90;
}

function ent_mov_start(e, x, y) {
  if (typeof SET == "undefined" || !SET || SET.fx_move === false) {
    MOV.anim.delete(e);
    MOV.last.delete(e);
    return;
  }
  var prev = MOV.last.get(e);
  MOV.last.set(e, { x: x, y: y });
  if (!prev || (prev.x == x && prev.y == y)) return;
  if (LUNGE.anim.get(e)) LUNGE.anim.delete(e);
  var from_x = prev.x;
  var from_y = prev.y;
  var chained = false;
  var old = MOV.anim.get(e);
  if (old && old.tx == prev.x && old.ty == prev.y) {
    var el = Date.now() - old.t0;
    if (el < old.dur) chained = true;
    var p_old = clamp(el / old.dur, 0, 1);
    var e_old = 1 - (1 - p_old) * (1 - p_old);
    from_x = old.fx + (old.tx - old.fx) * e_old;
    from_y = old.fy + (old.ty - old.fy) * e_old;
  }
  var dur = ent_mov_dur();
  if (chained) dur = ent_mov_step_ms();
  MOV.anim.set(e, { fx: from_x, fy: from_y, tx: x, ty: y, t0: Date.now(), dur: dur, lin: chained });
  mov_pump();
}

function ent_mov_off(e, x, y) {
  if (typeof SET == "undefined" || !SET || SET.fx_move === false) return null;
  var rec = MOV.anim.get(e);
  if (!rec) return null;
  if (rec.tx != x || rec.ty != y) return null;
  var el = Date.now() - rec.t0;
  if (el >= rec.dur) {
    MOV.anim.delete(e);
    return null;
  }
  var p_mov = clamp(el / rec.dur, 0, 1);
  var e2 = p_mov;
  if (!rec.lin) e2 = 1 - (1 - p_mov) * (1 - p_mov);
  var off = { x: (rec.fx - x) * (1 - e2), y: (rec.fy - y) * (1 - e2) };
  if (Math.abs(off.x) < 0.01 && Math.abs(off.y) < 0.01) return null;
  return off;
}

function ent_lunge_start(e, fx, fy, tx, ty, dur, reach) {
  if (typeof SET == "undefined" || !SET || SET.fx_move === false) return;
  if (typeof document == "undefined") return;
  if (fx == tx && fy == ty) return;
  var ms = dur == null ? ent_mov_dur() : dur;
  if (ms > 260) ms = 260;
  var rr = 0.42;
  if (reach != null) rr = reach;
  if (rr > 0.42) rr = 0.42;
  if (rr < 0) rr = 0;
  LUNGE.anim.set(e, { fx: fx, fy: fy, tx: tx, ty: ty, t0: Date.now(), dur: ms, reach: rr });
  mov_pump();
}

function ent_lunge_cancel(e) {
  LUNGE.anim.delete(e);
}

function ent_lunge_off(e, x, y) {
  var rec = LUNGE.anim.get(e);
  if (!rec) return null;
  if (rec.fx != x || rec.fy != y) {
    LUNGE.anim.delete(e);
    return null;
  }
  var el = Date.now() - rec.t0;
  if (el >= rec.dur) {
    LUNGE.anim.delete(e);
    return null;
  }
  var p_l = clamp(el / rec.dur, 0, 1);
  var amp = p_l < 0.5 ? p_l / 0.5 : 1 - (p_l - 0.5) / 0.5;
  var reach = rec.reach;
  if (reach == null) reach = 0.42;
  return { x: (rec.tx - rec.fx) * reach * amp, y: (rec.ty - rec.fy) * reach * amp };
}

function mov_active() {
  var flags = [];
  if (typeof WORLD == "undefined" || !WORLD) return false;
  var hero_e = STATE && STATE.hero ? STATE.hero : null;
  if (hero_e) {
    flags.push(ent_mov_off(hero_e, hero_e.pos.x, hero_e.pos.y));
    flags.push(ent_lunge_off(hero_e, hero_e.pos.x, hero_e.pos.y));
  }
  if (WORLD.mobs) {
    for (var mi = 0; mi < WORLD.mobs.length; mi++) {
      var mb = WORLD.mobs[mi];
      if (mb.hp <= 0) continue;
      if (ent_mov_off(mb, mb.x, mb.y)) return true;
      if (ent_lunge_off(mb, mb.x, mb.y)) return true;
    }
  }
  if (WORLD.npcs) {
    for (var ni = 0; ni < WORLD.npcs.length; ni++) {
      var nb = WORLD.npcs[ni];
      if (ent_mov_off(nb, nb.x, nb.y)) return true;
      if (ent_lunge_off(nb, nb.x, nb.y)) return true;
    }
  }
  return !!flags[0];
}

function mov_pump() {
  if (MOV.pumping) return;
  if (typeof requestAnimationFrame == "undefined") return;
  if (typeof REN == "undefined" || !REN || !REN.ctx) return;
  MOV.pumping = true;
  requestAnimationFrame(function () {
    MOV.pumping = false;
    if (!SET.fx_move) return;
    if (STATE && STATE.phase == "play" && !(typeof UI != "undefined" && UI.panel_open)) REN.draw();
    if (mov_active()) mov_pump();
  });
}

function anim_ms(base_ms) {
  var tmp_t = 45;
  if (typeof SET != "undefined" && SET && SET.turn_ms) tmp_t = SET.turn_ms;
  var scale = clamp(tmp_t / 45, 0.6, 2.4);
  if (STATE && STATE.hero && STATE.phase == "play" && typeof turn_ms == "function")
    scale = clamp(turn_ms() / 45, 0.6, 3.2);
  return Math.round(base_ms * scale);
}

function anim_css_sync() {
  if (typeof document == "undefined" || !document || !document.documentElement) return;
  var scale = anim_ms(1000) / 1000;
  document.documentElement.style.setProperty("--anims", String(scale));
}

function fx_shake(mag, dur) {
  if (typeof REN === "undefined" || !REN.ctx) return;
  var tmp_m = mag,
    tmp_d = anim_ms(dur || 160);
  if (SHAKE.raf && Date.now() - SHAKE.t0 < SHAKE.dur) {
    SHAKE.mag = Math.max(SHAKE.mag, tmp_m);
    return;
  }
  SHAKE.t0 = Date.now();
  SHAKE.dur = tmp_d;
  SHAKE.mag = tmp_m;
  if (SHAKE.raf) return;
  SHAKE.raf = true;
  requestAnimationFrame(function shake_step() {
    var on = Date.now() - SHAKE.t0 < SHAKE.dur;
    if (!on) {
      SHAKE.raf = false;
      return;
    }
    if (STATE && STATE.phase == "play" && !(typeof UI !== "undefined" && UI.panel_open)) REN.draw();
    requestAnimationFrame(shake_step);
  });
}

function shake_offset() {
  var el = Date.now() - SHAKE.t0;
  if (el >= SHAKE.dur) return { x: 0, y: 0 };
  var tmp_p = 1 - el / SHAKE.dur;
  var tmp_m = SHAKE.mag * tmp_p;
  return { x: (hash("s" + el) % 100 / 100 - 0.5) * 2 * tmp_m, y: (hash("t" + el) % 100 / 100 - 0.5) * 2 * tmp_m };
}

function fx_hit_mark(wx, wy) {
  HIT_FLASH[wx + "," + wy] = Date.now();
  var count = 0;
  for (var key in HIT_FLASH) count++;
  if (count > 40) HIT_FLASH = {};
  fx_pump();
}

function hit_flash_p(wx, wy) {
  var t0 = HIT_FLASH[wx + "," + wy];
  if (!t0) return 0;
  var now_ms = (Date.now() - t0) / anim_ms(150);
  if (now_ms >= 1) return 0;
  return 1 - now_ms;
}

function fx_dmg_merge(wx, wy, txt, col) {
  var now = Date.now();
  for (var idx = 0; idx < FX.list.length; idx++) {
    var tmp_f = FX.list[idx];
    if (tmp_f.k != "dmg") continue;
    if (now - tmp_f.t0 >= tmp_f.dur) continue;
    if (tmp_f.ax != wx || tmp_f.ay != wy) continue;
    if (tmp_f.txt != txt || tmp_f.col != col) continue;
    return tmp_f;
  }
  return null;
}

function fx_dmg(wx, wy, npc_ent, col, scale) {
  if (typeof REN === "undefined" || !REN.ctx) return;
  var txt = String(npc_ent);
  var use_col = col || "#ffd76b";
  var use_sc = typeof scale == "number" && isFinite(scale) ? clamp(scale, 0.12, 1) : 0.5;
  var hit = fx_dmg_merge(wx, wy, txt, use_col);
  if (hit) {
    hit.n = (hit.n || 1) + 1;
    hit.t0 = Date.now();
    hit.sc = Math.max(hit.sc || 0, use_sc);
    fx_pump();
    return;
  }
  FX.list.push({
    k: "dmg",
    ax: wx,
    ay: wy,
    txt: txt,
    n: 1,
    t0: Date.now(),
    dur: anim_ms(720),
    col: use_col,
    sc: use_sc,
  });
  if (FX.list.length > (FX.cap || 22)) FX.list.shift();
  fx_pump();
}

function fx_break(wx, wy) {
  if (typeof REN === "undefined" || !REN.ctx) return;
  FX.list.push({
    k: "burst",
    ax: wx,
    ay: wy,
    t0: Date.now(),
    dur: anim_ms(340),
    col: "#c9b28a",
  });
  if (FX.list.length > (FX.cap || 22)) FX.list.shift();
  fx_pump();
}

function mix_hex(tmp_a, tmp_b, tmp_t) {
  var pa = parseInt(tmp_a.slice(1), 16),
    pb = parseInt(tmp_b.slice(1), 16);
  var tmp_r = Math.round(((pa >> 16) & 255) * (1 - tmp_t) + ((pb >> 16) & 255) * tmp_t),
    tmp_g = Math.round(((pa >> 8) & 255) * (1 - tmp_t) + ((pb >> 8) & 255) * tmp_t),
    bl = Math.round((pa & 255) * (1 - tmp_t) + (pb & 255) * tmp_t);
  return "#" + ((1 << 24) + (tmp_r << 16) + (tmp_g << 8) + bl).toString(16).slice(1);
}

function ent_base_color(ent) {
  if (!ent) return "#d9dde4";
  var hit = ENT_BASE_COL.get(ent);
  if (hit) return hit;
  var key = String(ent.name || ent.id) + "|" + (ent.id || 0);
  var col = ENT_HUES[hash(key) % ENT_HUES.length];
  ENT_BASE_COL.set(ent, col);
  return col;
}

function ent_tint(base, ent, wx, wy) {
  var col = base;
  var fl = typeof hit_flash_p == "function" ? hit_flash_p(wx, wy) : 0;
  if (fl > 0) col = mix_hex(col, "#ffffff", 0.6 * fl);
  if (ent && ent.hp != null && ent.hp_max > 0 && ent.hp / ent.hp_max <= 0.35)
    col = mix_hex(col, "#20242c", 0.3);
  if (ent && ent.stun > 0) col = mix_hex(col, "#9aa3ad", 0.45);
  if (typeof is_swim == "function" && is_swim(wx, wy))
    col = mix_hex(col, "#5aa7ff", 0.5);
  return col;
}

function stance_ring(fac) {
  var tmp_v = stance(fac, "player");
  if (tmp_v < 0) return { col: "#ff5a4a", w: 2, a: 1 };
  if (tmp_v > 0) return { col: "#7fd89a", w: 2, a: 0.95 };
  return { col: "#e8ecf2", w: 1.2, a: 0.3 };
}

function stance_ring_ent(ent) {
  var ring = stance_ring(ent.fac);
  if (ring.col == "#ff5a4a") return ring;
  var hunts_player =
    (!!ent.player_aggressor || (typeof fac_aggro == "function" && fac_aggro(ent.fac))) &&
    ent.hp != null &&
    ent.hp > 0;
  if (hunts_player) return { col: "#ff5a4a", w: 2, a: 1 };
  return ring;
}

function fx_attack(ax, ay, bx, by, kind, col, wkind) {
  if (typeof REN === "undefined" || !REN.ctx) return;
  var dur = kind == "shot" ? 260 : 210;
  if (dist(ax, ay, bx, by) > 1) dur = 300;
  dur = anim_ms(dur);
  var after = fx_after_kind(wkind);
  if (!fx_after_on()) after = null;
  FX.list.push({
    k: kind || "melee",
    ax: ax,
    ay: ay,
    bx: bx,
    by: by,
    t0: Date.now(),
    dur: dur,
    col: col || "#ffd76b",
    after: after,
  });
  if (FX.list.length > 14) FX.list.shift();
  fx_pump();
}

function fx_gain(wx, wy, icon, col) {
  if (!fx_after_on()) return;
  if (typeof REN === "undefined" || !REN.ctx) return;
  FX.list.push({
    k: "gain",
    ax: wx,
    ay: wy,
    icon: icon || "pack",
    col: col || "#ffd76b",
    t0: Date.now(),
    dur: anim_ms(1100),
  });
  if (FX.list.length > (FX.cap || 22)) FX.list.shift();
  fx_pump();
}

function fx_pump() {
  if (FX.anim) return;
  if (typeof requestAnimationFrame === "undefined") return;
  FX.anim = true;
  requestAnimationFrame(function () {
    FX.anim = false;
    var now = Date.now();
    FX.list = FX.list.filter(function (tmp_f) {
      return now - tmp_f.t0 < tmp_f.dur;
    });
    if (!FX.list.length) return;
    if (STATE && STATE.phase == "play" && !(typeof UI !== "undefined" && UI.panel_open))
      REN.draw();
    fx_pump();
  });
}

function bb_cut_safe(txt, npc_ent) {
  if (txt.length <= npc_ent) return txt;
  var cut = txt.slice(0, npc_ent);
  var open = cut.lastIndexOf("[");
  var close = cut.lastIndexOf("]");
  if (open > close) cut = cut.slice(0, open);
  return cut;
}

function fx_say(wx, wy, txt) {
  var raw = String(txt || "...");
  if (typeof bb_plain == "function" && bb_plain(raw).length > 80)
    raw = bb_cut_safe(raw, SAY_MAX);
  FX.list.push({
    k: "say",
    ax: wx,
    ay: wy,
    txt: raw,
    t0: Date.now(),
    dur: anim_ms(2600),
    col: "#ffd76b",
  });
  if (FX.list.length > 14) FX.list.shift();
  if (typeof REN === "undefined" || !REN.ctx) return;
  fx_pump();
}

function tile_jitter(wx, wy) {
  if (typeof cell_hash != "function") return { x: 0, y: 0 };
  return {
    x: (cell_hash(wx, wy, 90) - 0.5) * 0.16,
    y: (cell_hash(wx, wy, 91) - 0.5) * 0.16,
  };
}

function fx_offset(wx, wy) {
  var now = Date.now();
  for (var idx = 0; idx < FX.list.length; idx++) {
    var tmp_f = FX.list[idx];
    if (tmp_f.k != "melee") continue;
    var tmp_p = (now - tmp_f.t0) / tmp_f.dur;
    if (tmp_p < 0 || tmp_p > 1) continue;
    var tmp_s = Math.sin(Math.PI * tmp_p);
    if (tmp_f.ax == wx && tmp_f.ay == wy)
      return { x: (tmp_f.bx - tmp_f.ax) * 0.5 * tmp_s, y: (tmp_f.by - tmp_f.ay) * 0.5 * tmp_s };
    if (tmp_f.bx == wx && tmp_f.by == wy)
      return { x: (tmp_f.bx - tmp_f.ax) * 0.28 * tmp_s, y: (tmp_f.by - tmp_f.ay) * 0.28 * tmp_s };
  }
  return null;
}
