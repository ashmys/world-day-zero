var IN = {
  ptrs: {},
  order: [],
  pan: false,
  multi: false,
  pinch: false,
  pinch_seen: false,
  pinch_d0: 1,
  pinch_z0: 26,
  pinch_mx: 0,
  pinch_my: 0,
  hold_ms: 560,
};
var PAD_HOLD = { timer: null };

function pad_stop() {
  if (PAD_HOLD.timer) {
    clearInterval(PAD_HOLD.timer);
    PAD_HOLD.timer = null;
  }
}

function pad_hold(dx, dy) {
  pad_stop();
  stop_walk();
  player_act("move", dx, dy);
  PAD_HOLD.timer = setInterval(function () {
    if (!STATE || STATE.phase != "play") {
      pad_stop();
      return;
    }
    player_act("move", dx, dy);
  }, Math.max(22, turn_ms_swim()));
}

IN.init = function () {
  var cv = elid("map");
  cv.addEventListener("pointerdown", IN.down);
  cv.addEventListener("pointermove", IN.move);
  cv.addEventListener("pointerup", IN.up);
  cv.addEventListener("pointercancel", IN.up);
  cv.addEventListener("pointermove", IN.hover_move);
  cv.addEventListener("pointerleave", IN.hover_clear);
  cv.addEventListener("wheel", IN.wheel, { passive: false });
  cv.addEventListener("touchstart", IN.tdown, { passive: false });
  cv.addEventListener("touchmove", IN.tmove, { passive: false });
  cv.addEventListener("touchend", IN.tup, { passive: false });
  cv.addEventListener("touchcancel", IN.tup, { passive: false });
  cv.addEventListener("mousedown", IN.mdown, { passive: false });
  cv.addEventListener("mousemove", IN.mmove, { passive: false });
  cv.addEventListener("mouseup", IN.mup, { passive: false });
  cv.addEventListener("mouseleave", IN.mup, { passive: false });
  try {
    cv.style.touchAction = "none";
  } catch (err) {}
  cv.addEventListener("contextmenu", function (ev) {
    ev.preventDefault();
    IN.right_click(ev);
  });
  document.addEventListener("contextmenu", function (ev) {
    if (!elid("game") || elid("game").classList.contains("hide")) return;
    if (ev.target && ev.target.closest && ev.target.closest("#logv, .logv"))
      return;
    ev.preventDefault();
  });
  document.addEventListener("keydown", KEYS.on_key);
  window.addEventListener("resize", IN.build_pad);
  IN.scroll_guard();
  IN.hook_ui_lift();
  IN.is_touch();
};
IN.scroll_guard = function () {
  var moved = false,
    sx = 0,
    sy = 0;
  document.addEventListener(
    "touchstart",
    function (ev) {
      moved = false;
      if (ev.touches && ev.touches.length) {
        sx = ev.touches[0].clientX;
        sy = ev.touches[0].clientY;
      }
    },
    true,
  );
  document.addEventListener(
    "touchmove",
    function (ev) {
      if (moved) return;
      if (ev.touches && ev.touches.length) {
        var dx = ev.touches[0].clientX - sx,
          dy = ev.touches[0].clientY - sy;
        if (Math.hypot(dx, dy) > 12) moved = true;
      }
    },
    true,
  );
  document.addEventListener(
    "touchend",
    function () {
      setTimeout(function () {
        moved = false;
      }, 350);
    },
    true,
  );
  document.addEventListener(
    "click",
    function (ev) {
      if (!ev.isTrusted) return;
      if (!moved) return;
      moved = false;
      ev.stopPropagation();
      ev.preventDefault();
    },
    true,
  );
};
IN.touch = null;
IN.press = null;
IN.tpress = null;
IN.sent = null;
IN.claim_t = 0;
IN.ptr_touch = 0;
IN.has_ptr = false;
IN.saw_touch = false;
IN.mdown_on = false;
IN.mfake = 9001;
IN.touch_n = 0;
IN.touch_t = 0;
IN.deferred = null;
IN.tap_suppress = 0;
try {
  IN.has_ptr = !!window.PointerEvent;
} catch (err) {
  IN.has_ptr = false;
}
IN.note_touch = function (from_ptr) {
  IN.touch = true;
  IN.saw_touch = true;
  if (from_ptr) IN.ptr_touch = Date.now();
};
IN.touch_fresh = function () {
  return Date.now() - IN.ptr_touch < 150;
};
IN.finger_down = function () {
  return IN.touch_n > 0 && Date.now() - IN.touch_t < 2500;
};
IN.touch_add = function (npc_ent) {
  IN.touch_n = Math.max(0, IN.touch_n + npc_ent);
  IN.touch_t = Date.now();
};
IN.sweep = function () {
  var now = Date.now();
  IN.order = IN.order.filter((id) => {
    var tmp_p = IN.ptrs[id];
    if (tmp_p && now - tmp_p.ev > 2000) {
      delete IN.ptrs[id];
      return false;
    }
    return true;
  });
};
IN.drop_stale = function () {
  var now = Date.now();
  var stale = IN.order.filter((id) => {
    var tmp_p = IN.ptrs[id];
    return tmp_p && now - tmp_p.ev > 1200;
  });
  if (!stale.length) return;
  stale.forEach((id) => {
    delete IN.ptrs[id];
  });
  IN.order = IN.order.filter((id) => stale.indexOf(id) < 0);
  if (!IN.order.length) {
    IN.pan = false;
    IN.multi = false;
    IN.pinch = false;
    IN.pinch_seen = false;
    IN.hold_clear();
  }
};
IN.is_touch = function () {
  if (IN.touch != null) return IN.touch;
  var coarse = false;
  try {
    coarse =
      window.matchMedia("(pointer: coarse)").matches &&
      window.matchMedia("(hover: none)").matches;
  } catch (err) {}
  IN.touch = coarse;
  return IN.touch;
};
IN.ui_down = function (ev) {
  if (ev.pointerType == "mouse" && !IN.saw_touch) return;
  if (ev.pointerType == "touch") {
    IN.touch_add(1);
    IN.note_touch(true);
  } else IN.touch = true;
  var tmp_t = ev.target;
  if (!tmp_t || !tmp_t.closest) return;
  if (tmp_t.closest("#map, .bigmap, #joy")) return;
  if (tmp_t.closest("input, select, textarea, label, a, option, [contenteditable]")) return;
  var tmp_b = tmp_t.closest("button");
  if (tmp_b && (tmp_b.disabled || tmp_b.dataset.hold)) return;
  if (IN.press && Date.now() - IN.press.t0 > 1200) {
    if (IN.press.btn) IN.press.btn.classList.remove("arm");
    IN.press = null;
  }
  if (IN.press) return;
  try {
    tmp_t.releasePointerCapture(ev.pointerId);
  } catch (err) {}
  ev.preventDefault();
  IN.press = {
    el: tmp_t,
    btn: tmp_b,
    id: ev.pointerId,
    x: ev.clientX,
    y: ev.clientY,
    t0: Date.now(),
    ok: true,
  };
  if (tmp_b) tmp_b.classList.add("arm");
  IN.tip_arm(tmp_t, ev.clientX, ev.clientY);
};
IN.tip_arm = function (tmp_t, wx, wy) {
  if (IN.tip_timer) {
    clearTimeout(IN.tip_timer);
    IN.tip_timer = null;
  }
  var tip_el = typeof tip_find == "function" ? tip_find(tmp_t) : null;
  if (!tip_el) return;
  IN.tip_timer = setTimeout(() => {
    IN.tip_timer = null;
    if (IN.press && IN.press.ok) tip_show(tip_el, wx, wy);
  }, 520);
};
IN.tip_stop = function () {
  if (IN.tip_timer) {
    clearTimeout(IN.tip_timer);
    IN.tip_timer = null;
  }
  if (typeof tip_hide == "function") tip_hide();
};
IN.ui_move = function (ev) {
  if (!IN.press || ev.pointerId != IN.press.id) return;
  if (
    IN.press.ok &&
    Math.hypot(ev.clientX - IN.press.x, ev.clientY - IN.press.y) > 10
  ) {
    IN.press.ok = false;
    if (IN.press.btn) IN.press.btn.classList.remove("arm");
    IN.tip_stop();
  }
};
IN.ui_lift = function (ev) {
  var tmp_p = IN.press;
  if (ev.pointerType == "touch") IN.touch_add(-1);
  if (tmp_p && ev.pointerId == tmp_p.id) {
    IN.press = null;
    IN.tip_stop();
    if (tmp_p.btn) tmp_p.btn.classList.remove("arm");
    IN.sent = { el: tmp_p.el, t: Date.now() };
    if (tmp_p.ok) AUD.play("ui", 0.5);
    if (tmp_p.ok && !(ev.pointerType == "mouse" && IN.finger_down())) {
      var hit = null;
      try {
        hit = document.elementFromPoint(ev.clientX, ev.clientY);
      } catch (err) {}
      if (hit && hit.closest) {
        var ok_el = tmp_p.btn || tmp_p.el;
        var still = false;
        if (tmp_p.btn) still = hit.closest("button") == tmp_p.btn;
        else still = hit == ok_el || ok_el.contains(hit) || hit.contains(ok_el);
        if (
          !still &&
          tmp_p.btn &&
          Math.hypot(ev.clientX - tmp_p.x, ev.clientY - tmp_p.y) <= 4
        ) {
          var swap_btn = hit.closest("button");
          if (swap_btn && !swap_btn.disabled && swap_btn != tmp_p.btn) {
            ok_el = swap_btn;
            still = true;
          }
        }
        if (still) {
          IN.sent = { el: ok_el, t: Date.now() };
          ok_el.dispatchEvent(
            new MouseEvent("click", {
              bubbles: true,
              cancelable: true,
              clientX: ev.clientX,
              clientY: ev.clientY,
            }),
          );
          IN.claim_t = Date.now();
          IN.claim_el = ok_el;
        }
      }
    }
  }
  IN.deferred_fire(ev.clientX, ev.clientY);
};
IN.ui_cancel = function (ev) {
  if (ev && ev.pointerType == "touch") IN.touch_add(-1);
  var tmp_p = IN.press;
  if (!tmp_p || (ev && ev.pointerId != tmp_p.id)) return;
  IN.press = null;
  IN.tip_stop();
  if (tmp_p.btn) tmp_p.btn.classList.remove("arm");
  IN.sent = { el: tmp_p.el, t: Date.now() };
};
IN.touch_by_id = function (list, id) {
  for (var idx = 0; idx < list.length; idx++) {
    if (list[idx].identifier == id) return list[idx];
  }
  return null;
};
IN.touch_list = function (ev) {
  if (ev && ev.touches && ev.touches.length) return ev.touches;
  if (ev && ev.changedTouches && ev.changedTouches.length) return ev.changedTouches;
  return null;
};
IN.ui_touch_down = function (ev) {
  IN.note_touch();
  IN.touch_add(ev.changedTouches ? ev.changedTouches.length : 1);
  var tmp_t = ev.target;
  if (!tmp_t || !tmp_t.closest) return;
  if (tmp_t.closest("#map, .bigmap, #joy")) return;
  if (tmp_t.closest("input, select, textarea, label, a, option, [contenteditable]")) return;
  var tmp_b = tmp_t.closest("button");
  if (tmp_b && (tmp_b.disabled || tmp_b.dataset.hold)) return;
  var tlist = IN.touch_list(ev);
  if (tlist && tlist.length > 1) {
    if (IN.tpress) IN.tpress.ok = false;
    return;
  }
  var t0 = ev.changedTouches && ev.changedTouches[0];
  if (!t0) return;
  IN.tpress = {
    el: tmp_t,
    btn: tmp_b,
    id: t0.identifier,
    x: t0.clientX,
    y: t0.clientY,
    ok: true,
  };
  if (!IN.press && tmp_b) tmp_b.classList.add("arm");
  if (!IN.press) IN.tip_arm(tmp_t, t0.clientX, t0.clientY);
};
IN.ui_touch_move = function (ev) {
  var tmp_p = IN.tpress;
  if (!tmp_p) return;
  var t0 = IN.touch_by_id(ev.changedTouches || [], tmp_p.id);
  if (!t0) return;
  if (tmp_p.ok && Math.hypot(t0.clientX - tmp_p.x, t0.clientY - tmp_p.y) > 10) {
    tmp_p.ok = false;
    if (tmp_p.btn) tmp_p.btn.classList.remove("arm");
  }
};
IN.ui_touch_end = function (ev) {
  IN.touch_add(-(ev.changedTouches ? ev.changedTouches.length : 1));
  var tmp_p = IN.tpress;
  if (!tmp_p) {
    var t0 = ev.changedTouches && ev.changedTouches[0];
    IN.deferred_fire(t0 ? t0.clientX : null, t0 ? t0.clientY : null);
    return;
  }
  IN.tpress = null;
  var t1 = IN.touch_by_id(ev.changedTouches || [], tmp_p.id);
  if (!t1 || !tmp_p.ok) return;
  if (IN.press) {
    var pp = IN.press;
    IN.press = null;
    IN.tip_stop();
    if (pp.btn) pp.btn.classList.remove("arm");
    if (!pp.ok) return;
    IN.sent = { el: pp.el, t: Date.now() };
  }
  var ok_el = tmp_p.btn || tmp_p.el;
  if (IN.claim_t && Date.now() - IN.claim_t < 150 && IN.claim_el == ok_el) return;
  var hit = null;
  try {
    hit = document.elementFromPoint(t1.clientX, t1.clientY);
  } catch (err) {}
  if (!hit || !hit.closest) return;
  var still = false;
  if (tmp_p.btn) still = hit.closest("button") == tmp_p.btn;
  else still = hit == ok_el || ok_el.contains(hit) || hit.contains(ok_el);
  if (
    !still &&
    tmp_p.btn &&
    Math.hypot(t1.clientX - tmp_p.x, t1.clientY - tmp_p.y) <= 4
  ) {
    var swap_btn = hit.closest("button");
    if (swap_btn && !swap_btn.disabled && swap_btn != tmp_p.btn) {
      ok_el = swap_btn;
      still = true;
    }
  }
  if (!still) return;
  IN.sent = { el: ok_el, t: Date.now() };
  ok_el.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      clientX: t1.clientX,
      clientY: t1.clientY,
    }),
  );
  IN.claim_t = Date.now();
  IN.claim_el = ok_el;
};
IN.ui_touch_cancel = function (ev) {
  IN.touch_add(-(ev && ev.changedTouches ? ev.changedTouches.length : 1));
  if (IN.tpress) IN.tpress.ok = false;
};
IN.defer_click = function (ev) {
  ev.stopPropagation();
  ev.preventDefault();
  var tmp_t = ev.target;
  if (!tmp_t || !tmp_t.closest) return;
  if (!tmp_t.closest("input, select, textarea, label, a, option, [contenteditable]")) {
    if (IN.claim_t && Date.now() - IN.claim_t < 400) IN.claim_t = 0;
    return;
  }
  IN.deferred = { el: tmp_t, x: ev.clientX, y: ev.clientY, t: Date.now() };
};
IN.deferred_fire = function (wx, wy) {
  var tmp_d = IN.deferred;
  if (wx == null) {
    IN.deferred = null;
    return;
  }
  if (!tmp_d) return;
  if (Date.now() - tmp_d.t > 3000) {
    IN.deferred = null;
    return;
  }
  var hit = null;
  try {
    hit = document.elementFromPoint(wx, wy);
  } catch (err) {}
  if (!hit || !hit.closest) return;
  if (!(hit == tmp_d.el || tmp_d.el.contains(hit))) return;
  IN.deferred = null;
  hit.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      clientX: wx,
      clientY: wy,
    }),
  );
  IN.claim_t = Date.now();
  IN.claim_el = hit;
};
IN.ui_click_guard = function (ev) {
  if (!ev.isTrusted) return;
  if (IN.finger_down()) {
    IN.defer_click(ev);
    return;
  }
  var now = Date.now();
  if (IN.claim_t && now - IN.claim_t < 400) {
    IN.claim_t = 0;
    ev.stopPropagation();
    ev.preventDefault();
    return;
  }
  if (IN.sent) {
    if (now - IN.sent.t >= 450) {
      IN.sent = null;
      return;
    }
    var el = IN.sent.el;
    var hit =
      ev.target == el ||
      (el && el.contains && el.contains(ev.target)) ||
      (ev.target.contains && ev.target.contains(el));
    if (hit) {
      ev.stopPropagation();
      ev.preventDefault();
    }
  }
};
IN.hover_play = function (ev) {
  if (ev.pointerType && ev.pointerType != "mouse") return;
  if (!ev.target || !ev.target.closest) return;
  if (!ev.target.closest("button")) return;
  AUD.play("hover", 0.6);
};
IN.hook_ui_lift = function () {
  if (IN.ui_lifted) return;
  IN.ui_lifted = true;
  document.addEventListener("pointerover", IN.hover_play, true);
  document.addEventListener("pointerdown", IN.ui_down, true);
  document.addEventListener("pointermove", IN.ui_move, true);
  window.addEventListener("pointerup", IN.ui_lift, true);
  window.addEventListener("pointercancel", IN.ui_cancel, true);
  document.addEventListener("click", IN.ui_click_guard, true);
  document.addEventListener("touchstart", IN.ui_touch_down, true);
  document.addEventListener("touchmove", IN.ui_touch_move, true);
  document.addEventListener("touchend", IN.ui_touch_end, true);
  document.addEventListener("touchcancel", IN.ui_touch_cancel, true);
};
IN.pos = function (ev) {
  var tmp_r = REN.cv.getBoundingClientRect();
  return { x: ev.clientX - tmp_r.left, y: ev.clientY - tmp_r.top };
};
IN.hover = null;
IN.hover_key = null;
IN.hover_move = function (ev) {
  if (ev.pointerType != "mouse") return;
  var tmp_p = IN.pos(ev);
  IN.hover = { x: tmp_p.x, y: tmp_p.y };
  IN.hover_sync();
};
IN.hover_clear = function () {
  if (!IN.hover && !IN.hover_key) return;
  IN.hover = null;
  IN.hover_key = null;
  REN.request();
};
IN.hover_sync = function () {
  if (!STATE || STATE.phase != "play" || IN.pan || IN.pinch || IN.multi) return;
  if (typeof mask_open == "function" && mask_open()) return;
  var key;
  if (REN.sec_alpha() > 0.5) {
    var tmp_w = REN.to_worldf(IN.hover.x, IN.hover.y);
    key = "s" + sec_of(tmp_w.x) + "," + sec_of(tmp_w.y);
  } else {
    var tmp_t = REN.to_world(IN.hover.x, IN.hover.y);
    key = "t" + tmp_t.x + "," + tmp_t.y;
  }
  if (key != IN.hover_key) {
    IN.hover_key = key;
    REN.request();
  }
};
IN.tid = function (id) {
  return 8000 + (id | 0);
};
IN.tfake = function (id, wx, wy) {
  return {
    pointerId: IN.tid(id),
    pointerType: "touch",
    synthetic: true,
    clientX: wx,
    clientY: wy,
    preventDefault: function () {},
  };
};
IN.tdown = function (ev) {
  if (!STATE || STATE.phase != "play") return;
  if (typeof mask_open == "function" && mask_open()) return;
  IN.note_touch();
  ev.preventDefault();
  if (IN.touch_fresh()) return;
  for (var idx = 0; idx < ev.changedTouches.length; idx++) {
    var tmp_t = ev.changedTouches[idx];
    IN.down(IN.tfake(tmp_t.identifier, tmp_t.clientX, tmp_t.clientY));
  }
};
IN.tmove = function (ev) {
  ev.preventDefault();
  if (IN.touch_fresh()) return;
  for (var idx = 0; idx < ev.changedTouches.length; idx++) {
    var tmp_t = ev.changedTouches[idx];
    IN.move(IN.tfake(tmp_t.identifier, tmp_t.clientX, tmp_t.clientY));
  }
};
IN.tup = function (ev) {
  ev.preventDefault();
  if (IN.touch_fresh()) return;
  for (var idx = 0; idx < ev.changedTouches.length; idx++) {
    var tmp_t = ev.changedTouches[idx];
    IN.up(IN.tfake(tmp_t.identifier, tmp_t.clientX, tmp_t.clientY));
  }
};
IN.down = function (ev) {
  if (!STATE || STATE.phase != "play") return;
  if (typeof mask_open == "function" && mask_open()) return;
  if (ev.button != null && ev.button > 0) return;
  if (ev.pointerType == "touch" && !ev.synthetic) IN.note_touch(true);
  if (ev.pointerType == "mouse" && IN.finger_down()) return;
  ev.preventDefault();
  IN.sweep();
  IN.drop_stale();
  var tmp_p = IN.pos(ev);
  IN.ptrs[ev.pointerId] = { x: tmp_p.x, y: tmp_p.y, sx: tmp_p.x, sy: tmp_p.y, t: Date.now(), ev: Date.now() };
  IN.order.push(ev.pointerId);
  if (ev.pointerType != "touch") {
    try {
      REN.cv.setPointerCapture(ev.pointerId);
    } catch (err) {}
  }
  if (IN.order.length == 1) {
    IN.pan = false;
    IN.hold_fired = false;
    IN.hold_timer = setTimeout(IN.hold_fire, IN.hold_ms);
  }
  if (IN.order.length == 2) {
    IN.hold_clear();
    REN.view_stop();
    REN.zoom_idle_clear();
    var tmp_a = IN.ptrs[IN.order[0]],
      tmp_b = IN.ptrs[IN.order[1]];
    IN.pan = false;
    IN.multi = true;
    IN.pinch = true;
    IN.pinch_seen = true;
    IN.pinch_d0 = Math.max(1, Math.hypot(tmp_a.x - tmp_b.x, tmp_a.y - tmp_b.y));
    IN.pinch_z0 = REN.zoom;
    IN.pinch_mx = (tmp_a.x + tmp_b.x) / 2;
    IN.pinch_my = (tmp_a.y + tmp_b.y) / 2;
    IN.pinch_anchor = {
      x: REN.cam.x + (IN.pinch_mx - REN.vw / 2) / REN.zoom,
      y: REN.cam.y + (IN.pinch_my - REN.vh / 2) / REN.zoom,
    };
  }
  IN.walk_gest = false;
  if (MAP.walk) {
    MAP.keep = { tx: MAP.walk.tx, ty: MAP.walk.ty };
    if (IN.order.length == 1) IN.walk_gest = true;
    else stop_walk();
  }
};
IN.hold_clear = function () {
  if (IN.hold_timer) {
    clearTimeout(IN.hold_timer);
    IN.hold_timer = null;
  }
};
IN.hold_fire = function () {
  IN.hold_timer = null;
  if (IN.order.length != 1 || IN.pan || IN.multi) return;
  if (!STATE || STATE.phase != "play") return;
  var id = IN.order[0];
  var tmp_p = IN.ptrs[id];
  if (!tmp_p) return;
  IN.hold_fired = true;
  IN.tap_suppress = Date.now();
  stop_walk();
  if (REN.sec_alpha() > 0.5) {
    sector_inspect_screen(tmp_p.x, tmp_p.y);
    return;
  }
  var tmp_w = REN.to_world(tmp_p.x, tmp_p.y);
  inspect_tile(tmp_w.x, tmp_w.y);
};
IN.move = function (ev) {
  var tmp_p = IN.ptrs[ev.pointerId];
  if (!tmp_p) return;
  tmp_p.ev = Date.now();
  var tmp_n = IN.pos(ev);
  if (IN.order.length >= 2) {
    tmp_p.x = tmp_n.x;
    tmp_p.y = tmp_n.y;
    if (IN.order.length == 2 && IN.pinch) {
      var tmp_a = IN.ptrs[IN.order[0]],
        tmp_b = IN.ptrs[IN.order[1]];
      var nd = Math.hypot(tmp_a.x - tmp_b.x, tmp_a.y - tmp_b.y);
      var mid_x = (tmp_a.x + tmp_b.x) / 2,
        mid_y = (tmp_a.y + tmp_b.y) / 2;
      var raw = (IN.pinch_z0 * nd) / IN.pinch_d0;
      var lim = REN.zoom_range();
      REN.zoom = clamp(raw, lim[0], lim[1]);
      REN.free = true;
      REN.cam.x = IN.pinch_anchor.x - (mid_x - REN.vw / 2) / REN.zoom;
      REN.cam.y = IN.pinch_anchor.y - (mid_y - REN.vh / 2) / REN.zoom;
      REN.request();
    }
    return;
  }
  var dx = tmp_n.x - tmp_p.x,
    dy = tmp_n.y - tmp_p.y;
  if (!IN.pan && Math.hypot(tmp_n.x - tmp_p.sx, tmp_n.y - tmp_p.sy) > 8) {
    IN.pan = true;
    IN.hold_clear();
  }
  if (IN.pan) REN.pan(dx, dy);
  tmp_p.x = tmp_n.x;
  tmp_p.y = tmp_n.y;
};
IN.mouse_gate = function () {
  if (IN.has_ptr) return true;
  if (IN.saw_touch && Date.now() - IN.ptr_touch < 800) return true;
  return false;
};
IN.mdown = function (ev) {
  if (IN.mouse_gate()) return;
  if (!STATE || STATE.phase != "play") return;
  if (typeof mask_open == "function" && mask_open()) return;
  if (ev.button != null && ev.button > 0) return;
  if (IN.mdown_on) return;
  IN.mdown_on = true;
  IN.down({
    pointerId: IN.mfake,
    pointerType: "mouse",
    synthetic: true,
    clientX: ev.clientX,
    clientY: ev.clientY,
    preventDefault: function () {},
  });
};
IN.mmove = function (ev) {
  if (!IN.mdown_on) return;
  IN.move({
    pointerId: IN.mfake,
    pointerType: "mouse",
    synthetic: true,
    clientX: ev.clientX,
    clientY: ev.clientY,
  });
};
IN.mup = function (ev) {
  if (!IN.mdown_on) return;
  IN.mdown_on = false;
  IN.up({
    pointerId: IN.mfake,
    pointerType: "mouse",
    synthetic: true,
    clientX: ev.clientX,
    clientY: ev.clientY,
  });
};
IN.up = function (ev) {
  IN.sweep();
  var tmp_p = IN.ptrs[ev.pointerId];
  delete IN.ptrs[ev.pointerId];
  IN.order = IN.order.filter((id) => id != ev.pointerId);
  IN.hold_clear();
  if (IN.order.length == 1) {
    var rest = IN.ptrs[IN.order[0]];
    if (rest) {
      rest.sx = rest.x;
      rest.sy = rest.y;
    }
    IN.pan = false;
    IN.pinch = false;
  }
  if (!IN.order.length) {
    var was_pinch = IN.pinch_seen;
    IN.pinch_seen = false;
    var hold = IN.hold_fired;
    IN.hold_fired = false;
    var sup = IN.tap_suppress && Date.now() - IN.tap_suppress < 700;
    var can_tap =
      tmp_p &&
      !hold &&
      !sup &&
      !IN.pan &&
      !IN.multi &&
      STATE &&
      STATE.phase == "play";
    IN.pan = false;
    IN.multi = false;
    IN.pinch = false;
    if (was_pinch) REN.zoom_snap(true);
    if (can_tap) {
      if (IN.walk_gest) {
        IN.walk_gest = false;
        stop_walk();
      }
      if (REN.sec_alpha() > 0.5) sector_tap_screen(tmp_p.sx, tmp_p.sy);
      else {
        var tmp_w = REN.to_world(tmp_p.sx, tmp_p.sy);
        tap_action(tmp_w.x, tmp_w.y);
      }
    }
    IN.walk_gest = false;
  }
};
IN.wheel = function (ev) {
  if (!STATE || STATE.phase != "play") return;
  ev.preventDefault();
  var tmp_r = IN.rect();
  var spd = clamp(SET.zoom_speed || 1.5, 0.5, 4);
  var mag = clamp(Math.abs(ev.deltaY) / 100, 0.25, 2);
  var base = Math.pow(1.25, spd);
  var tmp_f = mag <= 1 ? 1 + (base - 1) * mag : Math.pow(base, mag);
  if (ev.deltaY > 0) tmp_f = 1 / tmp_f;
  REN.zoom_glide(tmp_f, ev.clientX - tmp_r.left, ev.clientY - tmp_r.top);
};
IN.right_click = function (ev) {
  if (!STATE || STATE.phase != "play") return;
  if (typeof mask_open == "function" && mask_open()) return;
  var tmp_r = IN.rect();
  var px = ev.clientX - tmp_r.left,
    py = ev.clientY - tmp_r.top;
  stop_walk();
  IN.hold_clear();
  IN.hold_fired = true;
  IN.tap_suppress = Date.now();
  if (REN.sec_alpha() > 0.5) {
    sector_inspect_screen(px, py);
    return;
  }
  var tmp_w = REN.to_world(px, py);
  inspect_tile(tmp_w.x, tmp_w.y);
};
IN.rect = function () {
  return REN.cv.getBoundingClientRect();
};
IN.build_pad = function () {
  var tmp_p = elid("pad");
  if (!tmp_p) return;
  tmp_p.innerHTML = "";
  tmp_p.classList.remove("right");
  var lowbar = elid("actbar");
  var want_pad = STATE && STATE.phase == "play" && SET.ctl != "touch";
  if (!want_pad) {
    tmp_p.classList.add("hide");
    if (lowbar) lowbar.classList.remove("hide");
    if (typeof ui_abh_sync == "function")
      requestAnimationFrame(ui_abh_sync);
    return;
  }
  if (SET.ctl == "dpad" && !SET.lowbar_keep) {
    if (lowbar) lowbar.classList.add("hide");
  } else if (lowbar) lowbar.classList.remove("hide");
  if (typeof ui_abh_sync == "function") requestAnimationFrame(ui_abh_sync);
  tmp_p.classList.remove("hide");
  if (SET.ctl == "dpad") {
    IN.build_dpad(tmp_p);
    IN.build_actions(tmp_p);
  }
  if (SET.ctl == "stick") IN.build_stick(tmp_p);
};
IN.build_dpad = function (tmp_p) {
  var dp = elv("div");
  dp.id = "dpad";
  var dirs = [
    ["arrow_ul", -1, -1],
    ["arrow_up", 0, -1],
    ["arrow_ur", 1, -1],
    ["arrow_left", -1, 0],
    ["dot", 0, 0],
    ["arrow_right", 1, 0],
    ["arrow_dl", -1, 1],
    ["arrow_down", 0, 1],
    ["arrow_dr", 1, 1],
  ];
  dirs.forEach((tmp_d) => {
    var elm = elv("button", "pbtn");
    if (tmp_d[0] == "dot") {
      elm.appendChild(icon_el("wait", 18));
      elm.onclick = () => {
        pad_stop();
        player_act("wait");
      };
    } else {
      elm.dataset.hold = "1";
      elm.appendChild(icon_el(tmp_d[0], 18));
      elm.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        pad_hold(tmp_d[1], tmp_d[2]);
      });
    }
    dp.appendChild(elm);
  });
  var side = elv("div", "padside");
  var mn = elv("button", "pbtn");
  mn.appendChild(icon_el("menu", 14));
  mn.title = "Menu";
  mn.onclick = () => {
    pad_stop();
    menu_modal();
  };
  side.appendChild(mn);
  dp.appendChild(side);
  if (!IN.pad_hooked) {
    IN.pad_hooked = true;
    window.addEventListener("pointerup", pad_stop);
    window.addEventListener("pointercancel", pad_stop);
  }
  tmp_p.appendChild(dp);
};
IN.build_actions = function (tmp_p) {
  var ap = elv("div");
  ap.id = "dpad2";
  var list = shortcut_bar_list().slice(0, 8);
  var cells = [];
  for (var idx = 0; idx < 9; idx++) {
    if (idx == 4) cells.push({ id: "_edit" });
    else {
      var sid = list[idx < 4 ? idx : idx - 1];
      cells.push(sid ? { id: sid } : null);
    }
  }
  cells.forEach((tmp_c) => {
    if (!tmp_c) {
      ap.appendChild(elv("span", "padfill"));
      return;
    }
    var elm = elv("button", "pbtn");
    if (tmp_c.id == "_edit") {
      elm.appendChild(icon_el("edit", 16));
      elm.title = "Edit shortcuts";
      elm.onclick = () => {
        pad_stop();
        shortcuts_modal();
      };
    } else {
      var def = shortcut_def(tmp_c.id);
      elm.appendChild(icon_el(def[1], 17));
      elm.title = def[2];
      elm.onclick = () => {
        pad_stop();
        stop_walk();
        shortcut_run(tmp_c.id);
      };
    }
    ap.appendChild(elm);
  });
  tmp_p.appendChild(ap);
};
IN.build_stick = function (tmp_p) {
  var elm = elv("div");
  elm.id = "joy";
  var kn = elv("div");
  kn.id = "joyknob";
  elm.appendChild(kn);
  var j_id = null,
    j_vec = [0, 0],
    j_timer = null;
  var set_knob = (dx, dy) => {
    var max_r = 36,
      len = Math.hypot(dx, dy);
    if (len > max_r) {
      dx = (dx / len) * max_r;
      dy = (dy / len) * max_r;
    }
    kn.style.left = 34 + dx + "px";
    kn.style.top = 34 + dy + "px";
  };
  var aim = (dx, dy) => {
    set_knob(dx, dy);
    var len = Math.hypot(dx, dy);
    if (len < 12) {
      j_vec = [0, 0];
      return;
    }
    var ang = Math.atan2(dy, dx);
    var oct = Math.round(ang / (Math.PI / 4));
    var dirs = [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ];
    j_vec = dirs[((oct % 8) + 8) % 8];
  };
  elm.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    j_id = ev.pointerId;
    try {
      elm.setPointerCapture(j_id);
    } catch (err) {}
    var tmp_r = elm.getBoundingClientRect();
    aim(ev.clientX - tmp_r.left - 60, ev.clientY - tmp_r.top - 60);
  });
  elm.addEventListener("pointermove", (ev) => {
    if (j_id != ev.pointerId) return;
    var tmp_r = elm.getBoundingClientRect();
    aim(ev.clientX - tmp_r.left - 60, ev.clientY - tmp_r.top - 60);
  });
  var end_joy = (ev) => {
    if (j_id != ev.pointerId) return;
    j_id = null;
    j_vec = [0, 0];
    set_knob(0, 0);
    if (j_timer) {
      clearInterval(j_timer);
      j_timer = null;
    }
  };
  elm.addEventListener("pointerup", end_joy);
  elm.addEventListener("pointercancel", end_joy);
  j_timer = setInterval(() => {
    if (j_vec[0] || j_vec[1]) {
      stop_walk();
      player_act("move", j_vec[0], j_vec[1]);
    }
  }, Math.max(22, turn_ms_swim()));
  tmp_p.appendChild(elm);
};
