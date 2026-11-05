var FX = { list: [], anim: false, cap: 22 };
var HIT_FLASH = {};
var SHAKE = { t0: 0, dur: 0, mag: 0, raf: false };
function anim_ms(base_ms) {
  var tmp_t = 45;
  if (typeof SET != "undefined" && SET && SET.turn_ms) tmp_t = SET.turn_ms;
  var scale = clamp(tmp_t / 45, 0.6, 2.4);
  if (STATE && STATE.hero && STATE.phase == "play" && typeof turn_ms == "function")
    scale = clamp(turn_ms() / 45, 0.6, 2.4);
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
function fx_attack(ax, ay, bx, by, kind, col) {
  if (typeof REN === "undefined" || !REN.ctx) return;
  var dur = kind == "shot" ? 260 : 210;
  if (dist(ax, ay, bx, by) > 1) dur = 300;
  dur = anim_ms(dur);
  FX.list.push({
    k: kind || "melee",
    ax: ax,
    ay: ay,
    bx: bx,
    by: by,
    t0: Date.now(),
    dur: dur,
    col: col || "#ffd76b",
  });
  if (FX.list.length > 14) FX.list.shift();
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
var SAY_MAX = 160;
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
