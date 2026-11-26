var UI = {
  tab: "hero",
  equip_tab: "gear",
  skills_tab: "use",
  others_tab: "history",
  qmap_pick: null,
  map_lg_open: false,
  started: false,
  panel_open: false,
  modal_lock: false,
  outside_id: null,
  mask_ready: false,
  stack: [],
};
var BUG_TOAST = { last: "", t: 0 };
var FOCUS_TAP = { t: 0 };
var ZOOM_HOLD = { timer: null, fn: null };
var SHORTCUT_FN = {
  act: () => act_context(),
  attack: () => act_attack(),
  shoot: () => {
    stop_walk();
    player_shoot();
    refresh();
  },
  work: () => {
    stop_walk();
    if (!act_work()) log("Work failed: nothing workable next to you. Merchants sell axe, pickaxe and shovel.");
    refresh();
  },
  build: () => build_menu(),
  wait: () => player_act("wait"),
  inv: () => open_equip("inv"),
  skills: () => open_skills("use"),
  gear: () => open_equip("gear"),
  tree: () => open_skills("learn"),
  hero: () => panel_sheet("hero"),
  map: () => panel_sheet("quests"),
  folks: () => panel_sheet("folks"),
  quests: () => panel_sheet("quests"),
  world: () => open_others("world"),
  log: () => open_others("history"),
  get: () => player_act("pickup"),
  talk: () => player_act("talk"),
  interact: () => player_act("interact"),
  menu: () => menu_modal(),
  mark: () => inspect_toggle(),
};
var SHORTCUT_REPEAT = ["act", "attack", "shoot", "work", "wait", "get", "interact"];
var BAR_HOLD = { timer: null, id: null, t: 0 };
var SAVE_SPIN = null;
var SAVE_SPIN_MIN = 0;
var HIGHLIGHT = { on: false };
var SH_DRAG = { row: null, grid: null, moved: false, t: 0, t0: 0, sx: 0, sy: 0, ox: 0, oy: 0, w: 0 };
var MARK_COL_ITEM = "rgba(216,180,90,0.9)";
var MARK_COL_ACT = "rgba(91,140,255,0.9)";
var MARK_COL_FOE = "rgba(224,86,86,0.95)";
var MARK_COL_OBS = "rgba(76,192,122,0.85)";
var MARK_FILL_ITEM = "rgba(216,180,90,0.14)";
var MARK_FILL_ACT = "rgba(91,140,255,0.16)";
var MARK_FILL_FOE = "rgba(224,86,86,0.22)";
var MARK_FILL_OBS = "rgba(76,192,122,0.10)";
var TABS = [
  ["hero", "comp", "Stats"],
  ["equip", "cuirass", "Equipment"],
  ["skills", "arts", "Skills"],
  ["quests", "flag", "Quests"],
  ["folks", "folks", "Folks"],
  ["others", "globe", "Info"],
];

function elid(id) {
  return document.getElementById(id);
}

function elv(tag, cls, txt) {
  var elm = document.createElement(tag);
  if (cls) elm.className = cls;
  if (txt != null) elm.textContent = txt;
  return elm;
}

function opt_row(label, options, cur, on_pick) {
  var row = elv("div", "frow");
  row.appendChild(elv("label", null, label));
  var opts = elv("div", "opts");
  options.forEach((obj) => {
    var cls = null;
    if (obj.id == cur) cls = "sel";
    var elm = elv("button", cls, obj.name);
    elm.onclick = () => {
      Array.prototype.forEach.call(opts.children, (wx) => {
        wx.classList.remove("sel");
      });
      elm.classList.add("sel");
      on_pick(obj.id);
    };
    opts.appendChild(elm);
  });
  row.appendChild(opts);
  return row;
}

function toast_hide(elm) {
  elm.hide_t1 = setTimeout(() => {
    elm.classList.remove("on");
    elm.hide_t2 = setTimeout(() => elm.remove(), 400);
  }, 2600);
}

function toast_dismiss(elm) {
  if (!elm || !elm.parentNode) return;
  if (elm.hide_t1) clearTimeout(elm.hide_t1);
  if (elm.hide_t2) clearTimeout(elm.hide_t2);
  elm.classList.remove("on");
  elm.hide_t2 = setTimeout(() => elm.remove(), 200);
}

function toast_bump(elm, raw) {
  var count = (+elm.dataset.n || 1) + 1;
  elm.dataset.n = String(count);
  var badge = elm.querySelector(".toastn");
  if (!badge) {
    badge = elv("span", "toastn", "x" + count);
    elm.appendChild(badge);
  } else badge.textContent = "x" + count;
  if (elm.hide_t1) clearTimeout(elm.hide_t1);
  if (elm.hide_t2) clearTimeout(elm.hide_t2);
  elm.classList.remove("on");
  void elm.offsetWidth;
  elm.classList.add("on");
  toast_hide(elm);
}

function bug_toast(msg) {
  var raw = String(msg == null ? "unknown error" : msg);
  if (raw.length > 180) raw = raw.slice(0, 177) + "...";
  var now = Date.now();
  if (BUG_TOAST.last == raw && now - BUG_TOAST.t < 1200) return;
  BUG_TOAST.last = raw;
  BUG_TOAST.t = now;
  if (typeof console !== "undefined" && console.error) console.error("[bug] " + raw);
  if (typeof DBG !== "undefined") {
    DBG.lines.push({ turn: STATE ? STATE.turn : 0, m: "[bug] " + raw });
    if (DBG.lines.length > 400) DBG.lines.splice(0, 120);
  }
  if (typeof SET != "undefined" && SET && SET.err_popup === false) return;
  if (typeof toast == "function") toast("[bug] " + raw);
}

function toast(mob_ent) {
  var raw = String(mob_ent);
  var box = elid("toasts");
  var found = null;
  Array.prototype.forEach.call(box.children, (tmp_c) => {
    if (tmp_c.dataset && tmp_c.dataset.msg == raw) found = tmp_c;
  });
  if (found) {
    toast_bump(found, raw);
    return;
  }
  var elm = elv("div", "toast");
  elm.dataset.msg = raw;
  elm.dataset.n = "1";
  if (typeof bb_fill == "function") bb_fill(elm, mob_ent);
  else elm.textContent = mob_ent;
  elm.onclick = () => toast_dismiss(elm);
  box.appendChild(elm);
  setTimeout(() => elm.classList.add("on"), 10);
  toast_hide(elm);
}

function log_class(tmp_c) {
  if (!tmp_c) return "ln";
  return "ln " + tmp_c;
}

function modal(title, body, btns, lock, no_x, cls) {
  var mask_probe = typeof document == "undefined" ? null : elid("mask");
  if (!mask_probe) return null;
  UI.hook_mask();
  var mask = mask_probe;
  var base = !mask.classList.contains("hide") ? mask.querySelector(".modal") : null;
  var card = modal_card(title, body, btns, no_x, cls);
  if (base) {
    var over = elv("div", "modal-over");
    over.appendChild(card);
    mask.appendChild(over);
    UI.stack.push(over);
    if (lock) UI.modal_lock = true;
    return;
  }
  UI.open_mask(lock);
  mask.appendChild(card);
}

function close_all_modals() {
  UI.stack.forEach((obj) => obj.remove());
  UI.stack = [];
  elid("mask").classList.add("hide");
  elid("mask").innerHTML = "";
  UI.panel_open = false;
  UI.modal_lock = false;
}

function modal_card(title, body, btns, no_x, cls) {
  var card = elv("div", cls ? "modal " + cls : "modal");
  var mh = elv("div", "mh");
  mh.appendChild(elv("span", null, title));
  if (!no_x) {
    var elm = elv("button", "x", "✕");
    elm.onclick = close_modal;
    mh.appendChild(elm);
  }
  card.appendChild(mh);
  var mb = elv("div", "mb");
  if (!Array.isArray(body)) body = [body];
  body.forEach((tmp_b) => {
    if (typeof tmp_b == "string") mb.appendChild(elv("div", null, tmp_b));
    else mb.appendChild(tmp_b);
  });
  card.appendChild(mb);
  var mf = elv("div", "mf");
  (btns || []).forEach((tmp_b) => {
    var cls = null;
    if (tmp_b.pri) cls = "pri";
    if (tmp_b.danger) cls = "danger";
    var bt = elv("button", cls, tmp_b.t);
    bt.onclick = () => {
      var keep = tmp_b.fn && tmp_b.fn();
      if (keep || tmp_b.keep) return;
      var over = card.closest(".modal-over");
      if (over) {
        UI.stack = UI.stack.filter((obj) => obj != over);
        over.remove();
        refresh();
        return;
      }
      if (!card.isConnected) return;
      close_modal();
    };
    mf.appendChild(bt);
  });
  if ((btns || []).length) card.appendChild(mf);
  return card;
}

function pop_modal() {
  if (!UI.stack.length) return;
  var over = UI.stack.pop();
  over.remove();
}

function close_modal() {
  if (UI.stack.length) {
    pop_modal();
    refresh();
    return;
  }
  var mask = typeof document == "undefined" ? null : elid("mask");
  if (mask) {
    mask.classList.add("hide");
    mask.innerHTML = "";
  }
  UI.panel_open = false;
  UI.modal_lock = false;
  refresh();
}

function close_all_modals() {
  UI.stack.forEach((obj) => obj.remove());
  UI.stack = [];
  var mask = typeof document == "undefined" ? null : elid("mask");
  if (mask) {
    mask.classList.add("hide");
    mask.innerHTML = "";
  }
  UI.panel_open = false;
  UI.modal_lock = false;
}

function mask_open() {
  if (typeof document == "undefined") return false;
  var mask = elid("mask");
  return !!(mask && !mask.classList.contains("hide"));
}

function fmt_kg3(val) {
  if (val > 0 && val < 0.1) return val.toFixed(3) + " kg";
  return fmt_kg(val);
}

function download_text(fname, text) {
  try {
    var blob = new Blob([text], { type: "application/octet-stream" });
    var url = URL.createObjectURL(blob);
    var elm = document.createElement("a");
    elm.href = url;
    elm.download = fname;
    document.body.appendChild(elm);
    elm.click();
    setTimeout(() => {
      elm.remove();
      URL.revokeObjectURL(url);
    }, 400);
    return true;
  } catch (err) {
    return false;
  }
}

function pick_file_text(accept, cb) {
  var inp = document.createElement("input");
  inp.type = "file";
  inp.accept = accept;
  inp.onchange = () => {
    var tmp_f = inp.files && inp.files[0];
    if (!tmp_f) return;
    var tmp_r = new FileReader();
    tmp_r.onload = () => cb(String(tmp_r.result || ""));
    tmp_r.onerror = () => cb("");
    tmp_r.readAsText(tmp_f);
  };
  inp.click();
}

function set_theme(tmp_t) {
  SET.theme = tmp_t;
  document.body.classList.toggle("light", tmp_t == "light");
  set_save();
}

function get_theme() {
  return SET.theme || "dark";
}

function focus_button_tap() {
  var now = Date.now();
  var dbl = now - FOCUS_TAP.t < 450;
  FOCUS_TAP.t = now;
  if (dbl) {
    REN.focus_near();
    return;
  }
  REN.recenter();
}

function zoom_hold_stop() {
  if (ZOOM_HOLD.timer) {
    clearInterval(ZOOM_HOLD.timer);
    ZOOM_HOLD.timer = null;
  }
  ZOOM_HOLD.fn = null;
}

function zoom_hold_start(fn) {
  zoom_hold_stop();
  ZOOM_HOLD.t0 = Date.now();
  fn();
  ZOOM_HOLD.fn = fn;
  ZOOM_HOLD.timer = setInterval(() => {
    if (ZOOM_HOLD.fn) ZOOM_HOLD.fn();
  }, 150);
}

function topbar() {
  var hero_ent = STATE.hero,
    derived = calc_derived(hero_ent),
    tb = elid("topbar");
  tb.innerHTML = "";
  var id = elv("div", "tb idchip");
  id.appendChild(icon_el(hero_ent.icon || "comp", 15));
  id.appendChild(elv("b", null, hero_ent.name));
  id.appendChild(elv("span", null, "Lv " + hero_ent.lvl));
  tb.appendChild(id);
  var bars_bp = BP.get("ui", "topbar").comps.bars;
  var b_w = null;
  bars_bp.forEach((bd) => {
    var count = 0,
      mx = 1;
    if (bd.kind == "hp") {
      count = hero_ent.hp;
      mx = derived.hp_max;
    } else if (bd.kind == "mp") {
      count = hero_ent.mp;
      mx = derived.mp_max;
    } else if (bd.kind == "stam") {
      count = hero_ent.stam || 0;
      mx = derived.stam_max;
    } else if (bd.kind == "feed") {
      count = hero_ent.feed == null ? 90 : hero_ent.feed;
      mx = 100;
    } else if (bd.kind == "hydr") {
      count = hero_ent.hydr == null ? 90 : hero_ent.hydr;
      mx = 100;
    }
    var bel = stat_bar(bd.lbl, count, mx, bd.cls);
    tb.appendChild(bel);
    var vv = Math.max(0, Math.round(count)),
      mm = Math.round(mx);
    tip_bind(bel, () => bd.tip.replace("{v}", String(vv)).replace("{m}", String(mm)));
  });
  var caps = carry_caps(hero_ent),
    tmp_w = bag_weight(hero_ent);
  b_w = stat_bar("WT", tmp_w, caps.w, tmp_w > caps.w ? "hp" : "wp", fmt_kg(tmp_w) + "/" + fmt_kg(caps.w));
  tb.appendChild(b_w);
  var c_gold = stat_chip_icon("gold", hero_ent.gold, "var(--gold)");
  tb.appendChild(c_gold);
  var day_icon = "sun";
  if (is_night()) day_icon = "moon";
  var c_clock = stat_chip_icon(day_icon, "Day " + STATE.day + " · " + day_time_text(), "");
  tb.appendChild(c_clock);
  var c_dg = stat_chip_icon("danger", Math.round(danger_now()), "", "xtra");
  tb.appendChild(c_dg);
  var c_dep = null;
  if (WORLD && WORLD.z) {
    c_dep = stat_chip_icon("cavedown", "D" + WORLD.z, "");
    tb.appendChild(c_dep);
    tip_bind(c_dep, () => {
      if (WORLD.z == 1) return "Depth 1 — the first underground layer. Passage-down tiles (Z) lead deeper; passage-up tiles climb back out.";
      return "Depth " + WORLD.z + " — each depth has its own caves, mobs and fog. Passage-down tiles lead deeper, passage-up tiles climb back toward the surface.";
    });
  }
  if (SET.show_coords) {
    var cc = elv("div", "tb coordchip");
    cc.appendChild(icon_el("compass", 13));
    var pos = hero_ent.pos || { x: 0, y: 0 };
    cc.appendChild(elv("b", null, pos.x + ", " + pos.y));
    tip_bind(cc, () => "Your coordinates on this layer (x east, y south). Toggle in Settings > Interface.");
    tb.appendChild(cc);
  }
  tip_bind(b_w, () => {
    var extra = caps.pack > 0 ? " Your backpack adds a flat +" + caps.pack + " kg." : "";
    if (tmp_w >= caps.bw)
      return "Carrying " + fmt_kg(tmp_w) + " of " + fmt_kg(caps.w) + ". At or over body weight (" + fmt_kg(caps.bw) + ") every turn is twice as slow." + extra;
    if (tmp_w > caps.w_over)
      return "Severely overloaded: " + fmt_kg(tmp_w) + " of " + fmt_kg(caps.w) + " — you cannot move until you drop weight." + extra;
    if (tmp_w > caps.w)
      return "Overloaded: " + fmt_kg(tmp_w) + " of " + fmt_kg(caps.w) + " — every turn is slower; at double the cap you cannot move at all." + extra;
    return "Weight " + fmt_kg(tmp_w) + " of " + fmt_kg(caps.w) + " — past the cap you slow down, at double the cap you cannot move." + extra;
  });
  tip_bind(c_gold, () => {
    return (
      "Gold: " +
      hero_ent.gold +
      " coins (" +
      fmt_kg(hero_ent.gold * GOLD_KG) +
      "). Coins weigh a little — spend them at shops, drop or throw them from the inventory."
    );
  });
  tip_bind(c_clock, () => {
    return (
      "Day " +
      STATE.day +
      ", " +
      day_time_text() +
      " — one turn is one minute. Night cuts sight for everyone."
    );
  });
  tip_bind(c_dg, () => {
    return (
      "Region danger " +
      Math.round(danger_now()) +
      " — tougher wilds spawn tougher enemies. Far from towns and roads it climbs."
    );
  });
  var sp = elv("div", "sp");
  tb.appendChild(sp);
  var menu = elv("button", "pbtn");
  menu.appendChild(icon_el("menu", 16));
  menu.title = "Menu";
  menu.onclick = (ev) => {
    ev.stopPropagation();
    menu_modal();
  };
  tb.appendChild(menu);
  var xp = elv("div", "xpline");
  var xb = elv("div", "bar xp grow");
  var xi = elv("i");
  xi.style.width = clamp((100 * hero_ent.xp) / derived.xp_need, 0, 100) + "%";
  xb.appendChild(xi);
  bar_txt(xb, "XP " + Math.floor(hero_ent.xp) + "/" + derived.xp_need, (100 * hero_ent.xp) / derived.xp_need);
  xp.appendChild(xb);
  tb.appendChild(xp);
  tb.onclick = (ev) => {
    if (ev.target.closest("button")) return;
    panel_sheet("hero");
  };
  requestAnimationFrame(() => {
    var t2 = elid("topbar");
    if (t2)
      document.documentElement.style.setProperty(
        "--tbh",
        t2.offsetHeight + "px",
      );
  });
}

function bar_txt(tmp_b, txt, pct) {
  if (!mx_ok(pct)) pct = 0;
  pct = clamp(pct, 0, 100);
  var t1 = elv("span", "bt");
  t1.textContent = txt;
  tmp_b.appendChild(t1);
}

function mx_ok(wx) {
  return typeof wx == "number" && isFinite(wx);
}

function stat_bar(lbl, val, mx, cls, txt) {
  if (!mx_ok(mx) || mx <= 0) mx = 1;
  var elm = elv("div", "tb");
  var elm_2 = elv("div", "bar " + cls);
  var elm_3 = elv("i");
  elm_3.style.width = clamp((100 * val) / mx, 0, 100) + "%";
  elm_2.appendChild(elm_3);
  if (!txt) txt = Math.max(0, Math.round(val)) + "/" + Math.round(mx);
  bar_txt(elm_2, lbl + " " + txt, (100 * val) / mx);
  elm.appendChild(elm_2);
  return elm;
}

function stat_chip(key, val, tmp_c, xtra) {
  var elm = elv("div", "tb");
  if (xtra) elm.classList.add("xtra");
  elm.appendChild(elv("span", null, key + " "));
  var elm_2 = elv("b", null, String(val));
  if (tmp_c) elm_2.style.color = tmp_c;
  elm.appendChild(elm_2);
  return elm;
}

function stat_chip_icon(icon, val, tmp_c, xtra) {
  var elm = elv("div", "tb");
  if (xtra) elm.classList.add("xtra");
  elm.appendChild(icon_el(icon, 14));
  var elm_2 = elv("b", null, String(val));
  if (tmp_c) elm_2.style.color = tmp_c;
  elm.appendChild(elm_2);
  return elm;
}

function shortcut_run(id) {
  if (id && id.indexOf("sk_") == 0) {
    stop_walk();
    use_skill(id.slice(3));
    return;
  }
  if (SHORTCUT_FN[id]) SHORTCUT_FN[id]();
}

function bar_hold_stop() {
  if (BAR_HOLD.timer) {
    clearInterval(BAR_HOLD.timer);
    BAR_HOLD.timer = null;
  }
  if (BAR_HOLD.id) BAR_HOLD.t = Date.now();
  BAR_HOLD.id = null;
}

function inspect_toggle() {
  if (!STATE || STATE.phase != "play") return;
  HIGHLIGHT.on = !HIGHLIGHT.on;
  if (typeof REN != "undefined" && REN.request) REN.request();
}

function bar_hold_just() {
  return Date.now() - BAR_HOLD.t < 450;
}

function bar_hold_start(id) {
  if (SHORTCUT_REPEAT.indexOf(id) < 0) return false;
  if (!STATE || STATE.phase != "play") return false;
  bar_hold_stop();
  BAR_HOLD.id = id;
  stop_walk();
  SHORTCUT_FN[id]();
  BAR_HOLD.timer = setInterval(() => {
    if (!STATE || STATE.phase != "play") {
      bar_hold_stop();
      return;
    }
    SHORTCUT_FN[BAR_HOLD.id]();
  }, Math.max(22, turn_ms_swim()));
  return true;
}

function build_actbar() {
  var ab = elid("actbar");
  if (!ab) return;
  ab.innerHTML = "";
  var list = shortcut_bar_list();
  list.forEach((id, idx) => {
    var def = shortcut_def(id);
    var elm = elv("button", null);
    elm.appendChild(icon_el(def[1], 17));
    elm.appendChild(elv("small", null, def[2]));
    if (idx < 9) {
      var kb = elv("em", "kbnum", String(idx + 1));
      elm.appendChild(kb);
    }
    if (SHORTCUT_REPEAT.indexOf(id) >= 0) {
      elm.dataset.hold = "1";
      elm.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        bar_hold_start(id);
      });
    }
    elm.onclick = () => {
      if (bar_hold_just()) return;
      stop_walk();
      shortcut_run(id);
    };
    ab.appendChild(elm);
  });
  var elm = elv("button", "editbtn");
  elm.appendChild(icon_el("edit", 15));
  elm.title = "Edit shortcuts";
  elm.onclick = () => {
    stop_walk();
    shortcuts_modal();
  };
  ab.appendChild(elm);
  if (!IN.bar_hold_hooked) {
    IN.bar_hold_hooked = true;
    window.addEventListener("pointerup", bar_hold_stop);
    window.addEventListener("pointercancel", bar_hold_stop);
    window.addEventListener("blur", bar_hold_stop);
  }
  ui_abh_sync();
}

function ui_abh_sync() {
  var ab = elid("actbar");
  var tmp_h = ab && !ab.classList.contains("hide") ? ab.offsetHeight : 0;
  document.documentElement.style.setProperty("--abh", tmp_h + "px");
}

function save_spin(on) {
  if (typeof document == "undefined") return;
  if (typeof anim_css_sync == "function") anim_css_sync();
  var host = elid("game");
  if (!host) return;
  if (on) {
    if (SAVE_SPIN && SAVE_SPIN.parentNode) return;
    var chip = elv("div", "savechip");
    chip.appendChild(icon_el("save", 15));
    chip.appendChild(elv("span", null, "Saving"));
    chip.title = "Saving…";
    host.appendChild(chip);
    SAVE_SPIN = chip;
    SAVE_SPIN_MIN = Date.now() + 420;
    return;
  }
  if (!SAVE_SPIN) return;
  var dead = SAVE_SPIN;
  SAVE_SPIN = null;
  var wait = SAVE_SPIN_MIN - Date.now();
  if (wait < 0) wait = 0;
  setTimeout(() => {
    if (!dead.parentNode) return;
    dead.classList.add("out");
    setTimeout(() => dead.remove(), typeof anim_ms == "function" ? anim_ms(380) : 380);
  }, wait);
}

function shortcuts_body() {
  var wrap = elv("div", "shwrap");
  shortcuts_body_fill(wrap);
  return wrap;
}

function shortcuts_refresh() {
  var wrap = elid("mask").querySelector(".shwrap");
  if (!wrap) return;
  shortcuts_body_fill(wrap);
}

function shortcuts_body_fill(wrap) {
  wrap.innerHTML = "";
  if (shortcut_bar_is_run()) {
    wrap.appendChild(
      elv(
        "div",
        "mini",
        "You are editing the action bar of THIS RUN — the layout is stored inside this run's save, so every game can keep its own bar. Use the buttons below to keep it for new runs or go back to the default.",
      ),
    );
    var runrow = elv("div", "frow");
    var keep = elv("button", null, "Save as default for new runs");
    keep.onclick = () => {
      shortcut_bar_save_default();
      notify("Action bar saved as the default for new runs.");
      shortcuts_refresh();
    };
    runrow.appendChild(keep);
    var back = elv("button", null, "Reset this run to default");
    back.onclick = () => {
      shortcut_bar_reset();
      build_actbar();
      shortcuts_refresh();
    };
    runrow.appendChild(back);
    wrap.appendChild(runrow);
  } else if (STATE && STATE.hero) {
    wrap.appendChild(
      elv("div", "mini", "You are editing the default bar for new runs."),
    );
  } else {
    wrap.appendChild(
      elv(
        "div",
        "mini",
        "Toggle a shortcut to put it on the bar — it jumps to the top. Drag a row to reorder. The first nine get keys 1-9.",
      ),
    );
  }
  var arr = shortcut_bar_list();
  var rows = [];
  SHORTCUT_DEFS.forEach((text) => {
    rows.push({ id: text[0], icon: text[1], label: text[2], skill: false });
  });
  if (STATE && STATE.hero) {
    STATE.hero.skill_ids.forEach((sid) => {
      var sk = skill_def(sid);
      if (!sk) return;
      var art = skill_icon(sid);
      rows.push({ id: skill_shortcut_id(sid), icon: art[0], label: sk.name, skill: true });
    });
    DATA.tree.cats.forEach((cat) => {
      cat.nodes.forEach((node) => {
        if (!TREE_ARTS[node.id]) return;
        if (tree_rank(STATE.hero, node.id) <= 0) return;
        var art = TREE_ARTS[node.id];
        var ic = skill_icon(node.id);
        rows.push({ id: skill_shortcut_id(node.id), icon: ic[0], label: art.name, skill: true });
      });
    });
  }
  rows.sort((tmp_a, tmp_b) => {
    var ia = arr.indexOf(tmp_a.id),
      ib = arr.indexOf(tmp_b.id);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    if (tmp_a.skill != tmp_b.skill) return tmp_a.skill ? 1 : -1;
    return 0;
  });
  var grid = elv("div", "shgrid");
  rows.forEach((row) => {
    grid.appendChild(shortcut_toggle_row(row.id, row.icon, row.label));
  });
  wrap.appendChild(grid);
  if (STATE && STATE.hero) {
    wrap.appendChild(
      elv(
        "div",
        "mini",
        "Skill cast buttons live in the same list — everything your hero knows, plus learned arts.",
      ),
    );
  }
}

function shortcuts_modal() {
  modal("Action bar shortcuts", shortcuts_body(), [{ t: "Done", pri: 1 }]);
}

function shortcut_drag_just() {
  return Date.now() - SH_DRAG.t < 350;
}

function shortcut_bar_apply_dom(grid) {
  var cur = shortcut_bar_get().slice();
  var shown = [];
  Array.prototype.forEach.call(grid.querySelectorAll(".shcell"), (row) => {
    var id = row.dataset.id;
    if (!id) return;
    if (cur.indexOf(id) >= 0 && shown.indexOf(id) < 0) shown.push(id);
  });
  var rest = cur.filter((id) => shown.indexOf(id) < 0);
  shortcut_bar_set(shown.concat(rest));
}

function shortcut_drag_start(row, ev) {
  var grid = row.parentNode;
  SH_DRAG.row = row;
  SH_DRAG.grid = grid;
  SH_DRAG.moved = false;
  SH_DRAG.t0 = Date.now();
  SH_DRAG.sx = ev.clientX;
  SH_DRAG.sy = ev.clientY;
  var move = (mev) => {
    if (!SH_DRAG.row) return;
    var ddx = mev.clientX - SH_DRAG.sx,
      ddy = mev.clientY - SH_DRAG.sy;
    if (!SH_DRAG.moved && Math.abs(ddx) + Math.abs(ddy) < 8) return;
    if (!SH_DRAG.moved) {
      SH_DRAG.moved = true;
      var rect = row.getBoundingClientRect();
      SH_DRAG.w = rect.width;
      SH_DRAG.ox = mev.clientX - rect.left;
      SH_DRAG.oy = mev.clientY - rect.top;
      row.classList.add("dragging");
      row.style.width = rect.width + "px";
      row.style.touchAction = "none";
    }
    mev.preventDefault();
    row.style.left = mev.clientX - SH_DRAG.ox + "px";
    row.style.top = mev.clientY - SH_DRAG.oy + "px";
    var under = document.elementFromPoint(mev.clientX, mev.clientY);
    var hit = under ? under.closest(".shcell") : null;
    if (hit && hit.parentNode == grid && hit != row) {
      var rmid = hit.getBoundingClientRect();
      var after = mev.clientY > rmid.top + rmid.height / 2;
      if (after) grid.insertBefore(row, hit.nextSibling);
      else grid.insertBefore(row, hit);
    }
  };
  var up = () => {
    document.removeEventListener("pointermove", move, true);
    document.removeEventListener("pointerup", up, true);
    document.removeEventListener("pointercancel", up, true);
    if (!SH_DRAG.row) return;
    if (SH_DRAG.moved) {
      SH_DRAG.t = Date.now();
      row.classList.remove("dragging");
      row.style.left = "";
      row.style.top = "";
      row.style.width = "";
      row.style.touchAction = "";
      shortcut_bar_apply_dom(grid);
      build_actbar();
      shortcuts_refresh();
    }
    SH_DRAG.row = null;
    SH_DRAG.grid = null;
  };
  document.addEventListener("pointermove", move, true);
  document.addEventListener("pointerup", up, true);
  document.addEventListener("pointercancel", up, true);
}

function shortcut_toggle_row(id, icon, label) {
  var row = elv("div", "optrow shcell");
  row.dataset.id = id;
  var arr = shortcut_bar_list();
  var on = arr.indexOf(id) >= 0;
  var idx = arr.indexOf(id);
  var main = elv("div", "shmain");
  var elm = elv("button", on ? "sel" : null);
  elm.appendChild(icon_el(icon, 14));
  elm.appendChild(document.createTextNode(" " + label));
  if (on && idx < 9) {
    var num = elv("span", "kbtag on", String(idx + 1));
    elm.appendChild(num);
  }
  elm.onclick = () => {
    if (shortcut_drag_just()) return;
    var cur = shortcut_bar_get().slice();
    var at = cur.indexOf(id);
    if (at >= 0) cur.splice(at, 1);
    else cur.unshift(id);
    shortcut_bar_set(cur);
    build_actbar();
    shortcuts_refresh();
  };
  main.appendChild(elm);
  row.appendChild(main);
  row.addEventListener("pointerdown", (ev) => {
    if (!on) return;
    if (ev.button != null && ev.button > 0) return;
    shortcut_drag_start(row, ev);
  });
  return row;
}

function open_equip(tab) {
  if (tab == "inv") UI.gear_slot = null;
  panel_sheet("equip");
}

function open_skills(tab) {
  UI.skills_tab = tab;
  panel_sheet("skills");
}

function open_others(tab) {
  UI.others_tab = tab;
  panel_sheet("others");
}

function panel_sheet(tab) {
  if (STATE && STATE.dying) {
    notify("You are dying — deal with that first.");
    return;
  }
  UI.tab = tab;
  UI.log_pin = tab == "others";
  UI.panel_open = true;
  UI.open_mask(false);
  var card = elv("div", "modal sheet");
  var tabs = elv("div", "tabsrow");
  var tabscroll = elv("div", "tabscroll");
  TABS.forEach((tmp_p) => {
    var cls = "tabbtn";
    if (UI.tab == tmp_p[0]) cls += " on";
    var elm = elv("button", cls);
    elm.appendChild(icon_el(tmp_p[1], 14));
    elm.appendChild(document.createTextNode(" " + tmp_p[2]));
    elm.onclick = () => {
      UI.tab = tmp_p[0];
      UI.log_pin = tmp_p[0] == "others";
      panel_sheet_refresh();
    };
    tabscroll.appendChild(elm);
  });
  tabs.appendChild(tabscroll);
  var close_btn = elv("button", "tabclose");
  close_btn.appendChild(icon_el("close", 16));
  close_btn.title = "Close panel";
  close_btn.onclick = close_modal;
  tabs.appendChild(close_btn);
  card.appendChild(tabs);
  var pb = elv("div", "mb");
  pb.id = "panelbody";
  card.appendChild(pb);
  elid("mask").appendChild(card);
  panel();
}

function sheet_title(tab) {
  var tmp_t = "Panel";
  TABS.forEach((tmp_p) => {
    if (tmp_p[0] == tab) tmp_t = tmp_p[2] + " panel";
  });
  return tmp_t;
}

function panel_sheet_refresh() {
  var tabs = elid("mask").querySelector(".tabsrow");
  if (!tabs) {
    panel_sheet(UI.tab);
    return;
  }
  var tab_btns = tabs.querySelectorAll(".tabbtn");
  Array.prototype.forEach.call(tab_btns, (tmp_b, idx) => {
    var cls = "tabbtn";
    if (TABS[idx] && TABS[idx][0] == UI.tab) cls += " on";
    tmp_b.className = cls;
  });
  panel();
}

function scroll_keep(root, fill) {
  var els = null;
  var marks = [];
  var pin_log = !!UI.log_pin;
  UI.log_pin = false;
  if (root && root.querySelectorAll) {
    els = [root].concat(Array.prototype.slice.call(root.querySelectorAll("*")));
    els.forEach((elm, idx) => {
      if (pin_log && elm.classList && elm.classList.contains("logv")) return;
      if (elm.scrollTop > 0 && elm.scrollHeight > elm.clientHeight + 4)
        marks.push({ idx: idx, top: elm.scrollTop, cls: elm.className });
    });
  }
  fill();
  if (!els || !root || !root.querySelectorAll) return;
  var els2 = [root].concat(Array.prototype.slice.call(root.querySelectorAll("*")));
  marks.forEach((mark) => {
    var elm = els2[mark.idx];
    if (elm && elm.className == mark.cls && elm.scrollHeight > elm.clientHeight) elm.scrollTop = mark.top;
  });
}

function panel() {
  scroll_keep(elid("mask"), () => {
    var tmp_p = elid("panelbody");
    if (!tmp_p) return;
    tmp_p.innerHTML = "";
    var pcls = "mb";
    if (UI.tab == "quests") pcls = "mb mapbody";
    if (UI.tab == "equip") pcls = "mb equipbody";
    if (UI.tab == "skills" || UI.tab == "others" || UI.tab == "folks") pcls = "mb vtabs";
    tmp_p.className = pcls;
    if (UI.tab == "hero") hero_panel(tmp_p);
    if (UI.tab == "equip") equip_panel(tmp_p);
    if (UI.tab == "skills") skills_tab_panel(tmp_p);
    if (UI.tab == "quests") quest_map_panel(tmp_p);
    if (UI.tab == "folks") folks_panel(tmp_p);
    if (UI.tab == "others") others_panel(tmp_p);
  });
}

function menu_save_status() {
  var st = vfs_status();
  if (!st.supported)
    return "Saves: browser memory only — this browser cannot write to a saves folder.";
  if (st.mode == "fs")
    return 'Saves: writing to linked folder "' + st.label + '/saves" on disk.';
  return "Saves: browser memory only — open Saves to link a saves folder on disk.";
}

function render_menu() {
  var app = elid("app");
  app.innerHTML = "";
  var elm = elv("div", "menu");
  var h1 = elv("h1");
  h1.innerHTML = "UNKNOWN <span>WORLD</span>";
  elm.appendChild(h1);
  elm.appendChild(
    elv(
      "div",
      "sub",
      "Open-world turn-based roguelike. Infinite streamed world, factions, day/night cycle.",
    ),
  );
  elm.appendChild(elv("div", "saveinfo", menu_save_status()));
  var stack = elv("div", "stack");
  var au = slot_info("auto");
  var playable = au && !au.dead;
  var cb = elv("button");
  var cmain = elv("div", "clabel", "Continue");
  var cwhen = elv("small", "cwhen", "No autosave yet — start a run first");
  if (playable) {
    cmain.textContent =
      "Continue — " + au.name + " (Lv " + au.lvl + ", Act " + au.act + "/" + au.size + ")";
    cwhen.textContent = save_when_text(au);
  } else if (au) {
    cmain.textContent = "Continue";
    cwhen.textContent = save_when_text(au) + " — run ended";
  }
  cb.appendChild(cmain);
  cb.appendChild(cwhen);
  cb.disabled = !playable;
  cb.onclick = () => run_load("auto");
  stack.appendChild(cb);
  var nb = elv("button", "pri", "New Run");
  nb.onclick = new_run_screen;
  stack.appendChild(nb);
  var sb = elv("button", null, "Saves");
  sb.onclick = saves_modal;
  stack.appendChild(sb);
  var ab = elv(
    "button",
    null,
    "Achievements (" +
      Object.keys(ACH.earned).length +
      "/" +
      DATA.achs.length +
      ")",
  );
  ab.onclick = achs_modal;
  stack.appendChild(ab);
  var mb = elv("button", null, "Mods (" + mods_user_list().length + ")");
  mb.onclick = mods_modal;
  stack.appendChild(mb);
  var hb = elv("button", null, "Help");
  hb.onclick = help_menu_modal;
  stack.appendChild(hb);
  var st = elv("button", null, "Settings");
  st.onclick = settings_modal;
  stack.appendChild(st);
  var ex = elv("button", null, "Exit");
  ex.onclick = exit_app;
  stack.appendChild(ex);
  elm.appendChild(stack);
  var ver = elv("div", "ver", "v" + GAME_VERSION);
  ver.title = VERSION_NOTE;
  elm.appendChild(ver);
  app.appendChild(elm);
}

function help_menu_modal() {
  var body = elv("div");
  body.appendChild(help_body());
  body.appendChild(
    elv(
      "div",
      "mini",
      "Every keybind is listed and can be customized in Settings > Controls — open that tab with the button below.",
    ),
  );
  var go = elv("button", "pri", "Open Settings > Controls");
  go.onclick = () => {
    close_modal();
    UI.set_tab = "ctl";
    settings_modal();
  };
  body.appendChild(go);
  modal("Help — how to play", body, [{ t: "Close", pri: 1 }]);
}

UI.mask_outside = function (ev) {
  if (ev.target === elid("mask")) return true;
  return !!(ev.target && ev.target.classList && ev.target.classList.contains("modal-over"));
};
UI.hook_mask = function () {
  if (UI.mask_ready) return;
  UI.mask_ready = true;
  var mask = elid("mask");
  if (!mask) return;
  mask.addEventListener("pointerdown", (ev) => {
    UI.outside_id = null;
    if (UI.mask_outside(ev)) UI.outside_id = ev.pointerId;
  });
  mask.addEventListener("pointerup", (ev) => {
    var outside = ev.pointerId === UI.outside_id && UI.mask_outside(ev);
    UI.outside_id = null;
    if (outside && !UI.modal_lock) close_modal();
  });
  mask.addEventListener("pointercancel", () => {
    UI.outside_id = null;
  });
  document.addEventListener(
    "pointerdown",
    (ev) => {
      UI.doc_outside_id = null;
      if (!mask_open()) return;
      if (UI.mask_outside(ev)) {
        var tmp_g = elid("game");
        if (!tmp_g || tmp_g.classList.contains("hide")) return;
        if (UI.modal_lock) return;
        UI.doc_outside_id = ev.pointerId;
        return;
      }
      if (mask.contains(ev.target)) return;
      var g2 = elid("game");
      if (!g2 || g2.classList.contains("hide")) return;
      if (UI.modal_lock) return;
      UI.doc_outside_id = ev.pointerId;
    },
    true,
  );
  document.addEventListener(
    "pointerup",
    (ev) => {
      var id = UI.doc_outside_id;
      UI.doc_outside_id = null;
      if (ev.pointerId !== id) return;
      if (!mask_open()) return;
      if (!UI.mask_outside(ev) && elid("mask").contains(ev.target)) return;
      var tmp_g = elid("game");
      if (!tmp_g || tmp_g.classList.contains("hide")) return;
      if (UI.modal_lock) return;
      close_modal();
      ev.stopPropagation();
      ev.preventDefault();
    },
    true,
  );
  document.addEventListener(
    "pointercancel",
    () => {
      UI.doc_outside_id = null;
    },
    true,
  );
};
UI.open_mask = function (lock) {
  UI.hook_mask();
  UI.modal_lock = !!lock;
  var mask = elid("mask");
  mask.innerHTML = "";
  mask.classList.remove("hide");
};
UI.enter = function () {
  elid("app").classList.add("hide");
  elid("game").classList.remove("hide");
  UI.started = true;
  ui_apply_frame();
  REN.resize();
  UI.build_shell();
  IN.build_pad();
  build_actbar();
  AUD.bgm("game");
  if (SET.gp_on && typeof GP != "undefined") GP.start();
  UI.refresh();
};
UI.build_shell = function () {
  if (elid("actbar").built) return;
  elid("actbar").built = true;
  var tmp_z = elid("zoomer");
  [
    ["zin", () => REN.zoom_tween(1.3), () => REN.zoom_at(1.13), "Zoom in"],
    ["zout", () => REN.zoom_tween(0.77), () => REN.zoom_at(0.87), "Zoom out"],
    ["center", () => focus_button_tap(), null, "Recenter on player — double tap zooms near"],
    [
      "globe",
      () => REN.view_toggle(),
      null,
      "Toggle sector / tile view",
    ],
  ].forEach((tmp_b) => {
    var bt = elv("button");
    bt.appendChild(icon_el(tmp_b[0], 16));
    bt.title = tmp_b[3];
    if (tmp_b[2]) {
      bt.dataset.hold = "1";
      bt.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        zoom_hold_start(tmp_b[2]);
      });
    }
    bt.onclick = () => {
      if (tmp_b[2] && ZOOM_HOLD.t0 && Date.now() - ZOOM_HOLD.t0 < 450) return;
      tmp_b[1]();
    };
    tmp_z.appendChild(bt);
  });
  if (!UI.zoom_hold_hooked) {
    UI.zoom_hold_hooked = true;
    window.addEventListener("pointerup", () => {
      zoom_hold_stop();
      ZOOM_HOLD.t0 = Date.now();
    });
    window.addEventListener("pointercancel", zoom_hold_stop);
    window.addEventListener("blur", zoom_hold_stop);
  }
};
UI.log_line = function () {
  UI.log_strip();
  if (UI.panel_open && UI.tab == "others" && UI.others_tab == "history") chat_refresh();
};
UI.log_strip = function () {
  var lb = elid("logbar");
  if (!lb) return;
  var tg = elid("logtoggle");
  if (tg && typeof icon_el == "function" && !tg.dataset.hooked) {
    tg.dataset.hooked = "1";
    tg.onclick = () => UI.log_toggle();
  }
  if (SET.log_open === false) {
    lb.classList.add("closed");
    if (tg) {
      tg.classList.add("closed");
      if (typeof icon_el == "function" && !tg.firstChild) tg.appendChild(icon_el("arrow_down", 14));
      tg.title = "Open the log";
    }
    document.documentElement.style.setProperty("--lbh", "40px");
    return;
  }
  lb.classList.remove("closed");
  if (tg) {
    tg.classList.remove("closed");
    if (typeof icon_el == "function" && !tg.firstChild) tg.appendChild(icon_el("arrow_up", 14));
    tg.title = "Close the log";
  }
  var near_bottom = lb.scrollHeight - lb.scrollTop - lb.clientHeight < 30;
  lb.innerHTML = "";
  log_view(SET.log_filter || "all")
    .slice(-8)
    .forEach((tmp_l) => lb.appendChild(log_line_el(tmp_l)));
  if (near_bottom) lb.scrollTop = lb.scrollHeight;
  document.documentElement.style.setProperty("--lbh", lb.offsetHeight + "px");
};
UI.log_toggle = function () {
  SET.log_open = !(SET.log_open !== false);
  set_save();
  var tg = elid("logtoggle");
  if (tg && typeof icon_el == "function") {
    tg.innerHTML = "";
    tg.appendChild(icon_el(SET.log_open === false ? "arrow_down" : "arrow_up", 14));
  }
  UI.log_strip();
  if (typeof REN != "undefined" && REN.request) REN.request();
};
UI.refresh = function () {
  if (!STATE) return;
  if (STATE.dying && STATE.phase == "play" && !UI.stack.length && elid("mask").classList.contains("hide")) {
    UI.death();
    return;
  }
  topbar();
  if (typeof REN != "undefined" && REN.request) REN.request();
  UI.log_strip();
  if (UI.panel_open) panel();
};
UI.menu = function () {
  run_to_menu();
  close_modal();
  tgt_chip_hide();
  bld_chip_hide();
  elid("game").classList.add("hide");
  elid("mask").classList.add("hide");
  elid("app").classList.remove("hide");
  AUD.bgm("menu");
  render_menu();
};
