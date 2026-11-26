var FAC_COLORS = {
  town: "#7fd89a",
  wanderer: "#e8c56b",
  beast: "#d9a06b",
  bandit: "#ff8f7a",
  undead: "#b8b8d9",
  riftspawn: "#e08fd9",
  cult: "#b48fe0",
  legion: "#7fa8d9",
  drifter: "#6bd9c4",
};
var BODY_SLOTS = [
  ["head", "dolls head"],
  ["acc", "dolls acc"],
  ["hand_r", "dolls handr"],
  ["upper", "dolls upper"],
  ["hand_l", "dolls handl"],
  ["back", "dolls back"],
  ["lower", "dolls lower"],
  ["leg_r", "dolls legr"],
  ["leg_l", "dolls legl"],
];
var DOLL_CELLS = {
  "dolls head": 2,
  "dolls acc": 5,
  "dolls handr": 7,
  "dolls upper": 8,
  "dolls handl": 9,
  "dolls back": 11,
  "dolls lower": 14,
  "dolls legr": 16,
  "dolls legl": 18,
  "dolls handb1": 10,
  "dolls handb2": 12,
};
var DRAG = { it: null, from: null, pend: null, ghost: null, hooked: false };
var BASIC_ACTS = [
  ["Attack", "Swing at a hostile next to you.", () => act_attack(), ["sword", "#e05656"]],
  ["Defend", "Brace: defense up for 2 turns.", () => player_act("defend"), ["cuirass", "#b7bec7"]],
  ["Wait", "Skip a turn.", () => player_act("wait"), ["wait", "#8b93a3"]],
  ["Sleep", "Camp here until dawn (ambush risk).", () => player_act("sleep"), ["tent", "#4cc07a"]],
  ["Use", "Open your pack to use, equip or apply items.", () => open_equip("inv"), ["bag", "#d8b45a"]],
  ["Pickup", "Take what lies underfoot.", () => player_act("pickup"), ["gold", "#d8b45a"]],
  ["Throw", "Pick an item in your pack, then Throw it at a tile.", () => {
    open_equip("inv");
    notify("Tap an item in your pack, then choose Throw.");
  }, ["rock", "#dfa63f"]],
  ["Talk", "Speak with someone beside you (or telepathically).", () => player_act("talk"), ["folks", "#9ecbff"]],
];
var BASIC_ACT_SKIP = { Use: 1, Pickup: 1, Throw: 1, Talk: 1 };
var MAP_TAB = { cv: null, hooked: false };
var MAP_DRAW_PENDING = null;

function hero_job_line(hero_ent) {
  var jd = DATA.jobs[hero_ent.job];
  if (!jd) return "none — pick one when creating a character";
  return jd.name + " (" + jd.skill.name + ": " + jd.skill.desc + ")";
}

function kv_line(key, val) {
  var elm = elv("div", "kv");
  elm.appendChild(elv("span", null, key));
  elm.appendChild(elv("b", null, String(val)));
  return elm;
}

function race_name(id) {
  var tmp_r = POOLS.races.find((wx) => wx.id == id);
  if (tmp_r) return tmp_r.name;
  return id;
}

function class_name(id) {
  var tmp_c = POOLS.classes.find((wx) => wx.id == id);
  if (tmp_c) return tmp_c.name;
  return id;
}

function origin_name(id) {
  var tmp_o = POOLS.origins.find((wx) => wx.id == id);
  if (tmp_o) return tmp_o.name;
  return id;
}

function item_icon_el(it, size) {
  var rar_col = ["#d9dde4", "#d9dde4", "#8fe0a8", "#7aa7ff", "#c9a3ff"];
  var col = rar_col[it.rar || 1] || "#d9dde4";
  return icon_el(item_icon(it), size || 16, col);
}

function item_stats(it) {
  var list = [];
  if (it.atk) list.push("atk+" + it.atk);
  if (it.def) list.push("def+" + it.def);
  if (it.pack_w) list.push("pack +" + it.pack_w + " kg carry");
  if (it.mods) for (var key in it.mods) list.push(key + "+" + it.mods[key]);
  if (it.hp) list.push("hp+" + it.hp);
  if (it.mp) list.push("mp+" + it.mp);
  if (it.feed) list.push("food +" + it.feed);
  if (it.hydr) list.push("drink +" + it.hydr);
  if (it.dmg) list.push("dmg " + it.dmg);
  if (it.range) list.push("range " + it.range + " (" + (it.ammo || "ammo") + ")");
  if (it.kind == "ammo") list.push("x" + (it.n || 0));
  if (it.raw) list.push("raw — cook it");
  if (it.torch) list.push("light on use");
  if (it.esc) list.push("escape");
  if (it.cure) list.push("cure");
  if (it.cond != null) {
    if (it.cond <= 0) list.push("BROKEN — repair at a blacksmith");
    else if (it.cond < 100) list.push("condition " + it.cond + "%");
  }
  if (it.rar > 1) list.push(POOLS.items.rar_names[it.rar - 1]);
  return list.join(" ");
}

function fac_color(fac_id) {
  if (FAC_COLORS[fac_id]) return FAC_COLORS[fac_id];
  return "#c8ccd4";
}

function fac_label_span(fac_id) {
  var span = elv("span", null, fac_label(fac_id));
  span.style.color = fac_color(fac_id);
  return span;
}

function karma_label(karma) {
  if (karma > 0) return "Kind (" + karma + ")";
  if (karma < 0) return "Cruel (" + karma + ")";
  return "Neutral";
}

function stat_li(lbl, val, mx, cls) {
  if (!mx_ok(mx) || mx <= 0) mx = 1;
  var li = elv("div", "li statli");
  var row = elv("div", "row");
  row.appendChild(elv("span", "nm", lbl));
  li.appendChild(row);
  var elm = elv("div", "bar " + cls);
  var elm_2 = elv("i");
  elm_2.style.width = clamp((100 * val) / mx, 0, 100) + "%";
  elm.appendChild(elm_2);
  bar_txt(elm, Math.round(val) + "/" + Math.round(mx), (100 * val) / mx);
  li.appendChild(elm);
  return li;
}

function carry_bars(tmp_p) {
  carry_compact(tmp_p);
}

function stat_plus_row(hero_ent, lbl, skey, val) {
  var li = elv("div", "li statli");
  var row = elv("div", "row");
  row.appendChild(elv("span", "nm", lbl));
  row.appendChild(elv("span", "sp"));
  row.appendChild(elv("b", null, String(val)));
  if ((hero_ent.stat_pts || 0) > 0) {
    var plus = elv("button", "statplus", "+");
    plus.title = "Add a free stat point to " + lbl;
    plus.onclick = () => {
      var hero_x = hero();
      if (!((hero_x.stat_pts || 0) > 0)) return;
      hero_x.stat_pts--;
      hero_x.stats[skey]++;
      calc_derived(hero_x);
      AUD.play("click");
      log("Stat assigned: " + skey.toUpperCase() + " is now " + hero_x.stats[skey] + " (" + hero_x.stat_pts + " free points left).", "good");
      panel();
    };
    row.appendChild(plus);
  }
  li.appendChild(row);
  return li;
}

function hero_panel(tmp_p) {
  var hero_ent = STATE.hero,
    derived = calc_derived(hero_ent);
  var head = elv("div", "li herocard");
  var hrow = elv("div", "row");
  hrow.appendChild(icon_el(hero_ent.icon || "comp", 20));
  hrow.appendChild(elv("span", "nm", hero_ent.name));
  hrow.appendChild(elv("span", "sp"));
  hrow.appendChild(elv("b", "lvltag", "Level " + hero_ent.lvl));
  head.appendChild(hrow);
  head.appendChild(
    elv(
      "div",
      "ds",
      race_name(hero_ent.race) + " " + class_name(hero_ent.cls) + ", " + origin_name(hero_ent.origin),
    ),
  );
  var xrow = elv("div", "row xprow");
  xrow.appendChild(elv("span", "mini", "XP"));
  var xb = elv("div", "bar xp grow");
  var xi = elv("i");
  xi.style.width = clamp((100 * hero_ent.xp) / derived.xp_need, 0, 100) + "%";
  xb.appendChild(xi);
  bar_txt(xb, Math.floor(hero_ent.xp) + "/" + derived.xp_need, (100 * hero_ent.xp) / derived.xp_need);
  xrow.appendChild(xb);
  head.appendChild(xrow);
  tmp_p.appendChild(head);
  tmp_p.appendChild(elv("h3", "sh", "Vitals"));
  var caps = carry_caps(hero_ent),
    wgt = bag_weight(hero_ent);
  var bars = elv("div", "statg");
  var li_hp = stat_li("HP", hero_ent.hp, derived.hp_max, "");
  var li_mp = stat_li("MP", hero_ent.mp, derived.mp_max, "mp");
  var li_st = stat_li("Stamina", hero_ent.stam || 0, derived.stam_max, "st");
  var li_wt = stat_li("Weight", wgt, Math.max(1, caps.w), wgt > caps.w ? "hp" : "wp");
  var li_hu = stat_li("Hunger", hero_ent.feed == null ? 90 : hero_ent.feed, 100, "hu");
  var li_th = stat_li("Thirst", hero_ent.hydr == null ? 90 : hero_ent.hydr, 100, "mp");
  bars.appendChild(li_hp);
  bars.appendChild(li_mp);
  bars.appendChild(li_st);
  bars.appendChild(li_wt);
  bars.appendChild(li_hu);
  bars.appendChild(li_th);
  tmp_p.appendChild(bars);
  tip_bind(li_hp, () => "HP " + Math.max(0, Math.round(hero_ent.hp)) + "/" + derived.hp_max + " — wounds and vitals. Rest, healing items or a healer NPC fix these.");
  tip_bind(li_mp, () => "MP " + Math.round(hero_ent.mp) + "/" + derived.mp_max + " — mana for skills and arts.");
  tip_bind(li_st, () => "Stamina " + Math.round(hero_ent.stam || 0) + "/" + derived.stam_max + " — swimming and hard travel drain it; it regenerates every turn.");
  tip_bind(li_wt, () => "Weight " + fmt_kg(wgt) + " of " + fmt_kg(caps.w) + (caps.pack > 0 ? " (backpack +" + caps.pack + " kg flat)." : ".") + " Over cap slows turns; at body weight everything is twice as slow.");
  tip_bind(li_hu, () => "Hunger " + Math.round(hero_ent.feed == null ? 90 : hero_ent.feed) + "/100 — eat food; starving drains HP slowly.");
  tip_bind(li_th, () => "Thirst " + Math.round(hero_ent.hydr == null ? 90 : hero_ent.hydr) + "/100 — drink flasks, wells or open water.");
  var bodyline = elv("div", "li");
  bodyline.appendChild(
    kv_line("Body", body_name(hero_ent) + " (" + fmt_kg(body_kg(hero_ent)) + " body weight)"),
  );
  if (hero_ent.age != null)
    bodyline.appendChild(
      kv_line("Age", hero_ent.age + " years (lifespan about " + (hero_ent.lifespan || "?") + ")"),
    );
  bodyline.appendChild(kv_line("Class", hero_job_line(hero_ent)));
  bodyline.appendChild(
    kv_line(
      "Slow down",
      "over " + fmt_kg(caps_w_only(hero_ent)) + " — twice as slow at " + fmt_kg(body_kg(hero_ent)) + " (body weight)",
    ),
  );
  if (caps.pack > 0)
    bodyline.appendChild(
      kv_line("Backpack", "flat +" + caps.pack + " kg carry (the pack's own size, not a percentage)"),
    );
  tmp_p.appendChild(bodyline);
  tmp_p.appendChild(elv("h3", "sh", "Base stats"));
  tmp_p.appendChild(
    elv("div", "mini ptshint", "Free stat points: " + (hero_ent.stat_pts || 0) + (hero_ent.stat_pts > 0 ? " — tap the + beside a stat above." : " — earn one every level up.")),
  );
  var g1 = elv("div", "statg");
  [
    ["STR", "str", derived.str],
    ["AGI", "agi", derived.agi],
    ["INT", "int", derived.int],
    ["VIT", "vit", derived.vit],
    ["LUK", "luk", hero_ent.stats.luk],
  ].forEach((kv) => {
    g1.appendChild(stat_plus_row(hero_ent, kv[0], kv[1], kv[2]));
  });
  tmp_p.appendChild(g1);
  tmp_p.appendChild(elv("h3", "sh", "Combat stats"));
  var g2 = elv("div", "statg");
  [
    ["Attack", derived.atk],
    ["Defense", derived.def],
    ["Crit", derived.crit],
    ["Dodge", derived.dodge],
    ["Speed", derived.speed],
  ].forEach((kv) => {
    var li = elv("div", "li");
    li.appendChild(kv_line(kv[0], kv[1]));
    g2.appendChild(li);
  });
  tmp_p.appendChild(g2);
  tip_bind(g2.children[2], () => "Crit rating " + derived.crit + " — compared against the target's dodge rating when you strike. The gap sets the critical chance; both grow with AGI, luck and gear.");
  tip_bind(g2.children[3], () => "Dodge rating " + derived.dodge + " — compared against the attacker's crit rating when you are hit. The gap sets the chance to slip the blow.");
  tip_bind(g2.children[4], () => "Speed " + derived.speed + " — from AGI and gear (AGI " + derived.agi + "). It paces your turns: higher speed, slightly faster steps; weight can still slow you to a crawl.");
  tmp_p.appendChild(elv("h3", "sh", "Condition"));
  var cd = elv("div", "li");
  cd.appendChild(kv_line("Karma", karma_label(hero_ent.karma)));
  cd.appendChild(kv_line("Fame", hero_ent.fame));
  cd.appendChild(kv_line("Gold", hero_ent.gold));
  if (hero_ent.poison)
    cd.appendChild(
      kv_line("Poison", hero_ent.poison.t + " turns left, " + hero_ent.poison.d + " dmg/turn"),
    );
  if (hero_ent.ill) cd.appendChild(kv_line("Ill", hero_ent.ill + " turns of fever left"));
  for (var key in hero_ent.buff)
    cd.appendChild(kv_line("Buff: " + key, hero_ent.buff[key].t + " turns left"));
  tmp_p.appendChild(cd);
  if (Object.keys(perk_list()).length) {
    tmp_p.appendChild(elv("h3", "sh", "Perks (from achievements)"));
    var pl = elv(
      "div",
      "li",
      Object.keys(perk_list())
        .map((key_2) => key_2 + " +" + perk_list()[key_2])
        .join(" · "),
    );
    tmp_p.appendChild(pl);
  }
}

function caps_w_only(hero_ent) {
  return carry_caps(hero_ent).w;
}

function gear_doll_slot(tmp_p, slot, cell_key, lbl) {
  var hero_ent = STATE.hero;
  var it = hero_ent.gear[slot];
  var elm = elv("button", "slotbox");
  if (it) elm.classList.add("filled");
  if (UI.gear_slot == slot) elm.classList.add("sel");
  if (BACKUP_SLOTS.indexOf(slot) >= 0) elm.classList.add("backupslotbox");
  elm.style.gridArea = "cell" + DOLL_CELLS[cell_key];
  elm.dataset.slot = slot;
  elm.appendChild(icon_el(it ? item_icon(it) : slot_icon_of(slot), 15));
  elm.appendChild(elv("span", "slotlbl", lbl));
  if (it) {
    var iname = elv("span", "slotitem", it.name);
    iname.style.color = item_rar_col(it);
    elm.appendChild(iname);
  }
  drag_hook(elm, () => hero_ent.gear[slot], slot);
  tip_bind(elm, () => {
    var cur = hero_ent.gear[slot];
    if (!cur)
      return lbl + " — empty. Press the slot to filter compatible gear from your bag.";
    var txt = lbl + ": " + cur.name;
    if (item_stats(cur)) txt += " — " + item_stats(cur);
    if (cur.pack_w) txt += " (adds a flat +" + cur.pack_w + " kg carry)";
    if (BACKUP_SLOTS.indexOf(slot) >= 0) txt += " (side carry — no bonuses until drawn)";
    return txt;
  });
  elm.onclick = (ev) => {
    ev.stopPropagation();
    UI.gear_slot = UI.gear_slot == slot ? null : slot;
    panel();
  };
  tmp_p.appendChild(elm);
}

function gear_doll(tmp_p) {
  var hero_ent = STATE.hero;
  var doll = elv("div", "geardoll");
  BODY_SLOTS.forEach((bs) => {
    gear_doll_slot(doll, bs[0], bs[1], slot_label(bs[0]));
  });
  BACKUP_SLOTS.forEach((slot) => {
    var cell = slot == "hand_b1" ? "dolls handb1" : "dolls handb2";
    gear_doll_slot(doll, slot, cell, backup_slot_label(slot));
  });
  tmp_p.appendChild(doll);
}

function slot_icon_of(slot) {
  var map = {
    head: "helm",
    hand_l: "sword",
    hand_r: "sword",
    hand_b1: "sword",
    hand_b2: "sword",
    acc: "amulet",
    back: "bag",
    upper: "cuirass",
    lower: "pants",
    leg_l: "greave",
    leg_r: "greave",
  };
  return map[slot] || "close";
}

function drag_ghost_show(it, x, y) {
  drag_ghost_hide();
  DRAG.ghost = elv("div", "dragghost");
  DRAG.ghost.appendChild(item_icon_el(it, 16));
  DRAG.ghost.appendChild(elv("span", null, it.name));
  document.body.appendChild(DRAG.ghost);
  drag_ghost_move(x, y);
}

function drag_ghost_move(x, y) {
  if (!DRAG.ghost) return;
  DRAG.ghost.style.left = x + 12 + "px";
  DRAG.ghost.style.top = y + 12 + "px";
  var hit = null;
  try {
    hit = document.elementFromPoint(x, y);
  } catch (err) {}
  var over = hit && hit.closest ? hit.closest(".slotbox") : null;
  Array.prototype.forEach.call(document.querySelectorAll(".slotbox.dragover"), (elm) => elm.classList.remove("dragover"));
  if (over) over.classList.add("dragover");
}

function drag_ghost_hide() {
  if (DRAG.ghost) {
    DRAG.ghost.remove();
    DRAG.ghost = null;
  }
  Array.prototype.forEach.call(document.querySelectorAll(".slotbox.dragover"), (elm) => elm.classList.remove("dragover"));
}

function drag_hook(elm, it_get, from) {
  elm.dataset.drag = "1";
  elm.addEventListener(
    "pointerdown",
    (ev) => {
      if (ev.button != null && ev.button > 0) return;
      var it = it_get();
      if (!it || it.coin) return;
      DRAG.pend = { it: it, from: from, x: ev.clientX, y: ev.clientY, on: false };
      var move = (mv) => {
        if (!DRAG.pend) return;
        if (!DRAG.pend.on && Math.hypot(mv.clientX - DRAG.pend.x, mv.clientY - DRAG.pend.y) > 10) {
          DRAG.pend.on = true;
          DRAG.it = DRAG.pend.it;
          DRAG.from = DRAG.pend.from;
          drag_ghost_show(DRAG.it, mv.clientX, mv.clientY);
        }
        if (DRAG.pend.on) {
          drag_ghost_move(mv.clientX, mv.clientY);
          mv.preventDefault();
        }
      };
      var up = (uv) => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        var pend = DRAG.pend;
        DRAG.pend = null;
        if (!pend || !pend.on) {
          drag_ghost_hide();
          return;
        }
        DRAG.it = null;
        DRAG.from = null;
        var hit = null;
        try {
          hit = document.elementFromPoint(uv.clientX, uv.clientY);
        } catch (err) {}
        drag_ghost_hide();
        if (!hit || !hit.closest) return;
        var slot_el = hit.closest(".slotbox");
        var inv_el = hit.closest(".invside");
        var gear_el = hit.closest(".gearside");
        if (pend.from == "inv" && slot_el && slot_el.dataset.slot) {
          var slot = slot_el.dataset.slot;
          if (!slot_fits(pend.it, slot)) {
            notify(slot_label(slot) + " does not fit " + pend.it.name + ".");
            return;
          }
          if (pend.it.kind == "use") {
            notify("Consumables cannot be equipped.");
            return;
          }
          if (pend.it.kind == "mat") {
            notify("Materials cannot be equipped.");
            return;
          }
          stop_walk();
          equip_item(hero(), pend.it, slot);
        } else if (pend.from != "inv" && (inv_el || (gear_el && (!slot_el || slot_el.dataset.slot != pend.from)))) {
          stop_walk();
          unequip(pend.from);
        }
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
  );
}

function item_rar_col(it) {
  var rar_col = ["#d9dde4", "#d9dde4", "#8fe0a8", "#7aa7ff", "#c9a3ff"];
  return rar_col[it.rar || 1] || "#d9dde4";
}

function equip_filter_hook() {
  if (UI.gear_hooked) return;
  UI.gear_hooked = true;
  document.addEventListener(
    "pointerdown",
    (ev) => {
      if (!UI.gear_slot) return;
      if (!UI.panel_open || UI.tab != "equip") return;
      if (UI.stack && UI.stack.length) return;
      var tmp_t = ev.target;
      if (!tmp_t || !tmp_t.closest) return;
      if (tmp_t.closest(".gearside") || tmp_t.closest(".invside")) return;
      if (tmp_t.closest(".modal-over")) return;
      UI.gear_slot = null;
      panel();
    },
    true,
  );
}

function gear_panel(tmp_p) {
  var hero_ent = STATE.hero;
  tmp_p.appendChild(elv("h3", "sh", "Gear"));
  gear_doll(tmp_p);
  var list = elv("div", "gearlist");
  var sum = elv("div", "li");
  sum.appendChild(kv_line("Attack", calc_derived(hero_ent).atk));
  sum.appendChild(kv_line("Defense", calc_derived(hero_ent).def));
  GEAR_SLOTS.forEach((sl) => {
    var it2 = hero_ent.gear[sl];
    if (it2) sum.appendChild(kv_line(slot_label(sl), it2.name));
  });
  BACKUP_SLOTS.forEach((sl) => {
    var it3 = hero_ent.gear[sl];
    if (it3) sum.appendChild(kv_line(backup_slot_label(sl), it3.name));
  });
  list.appendChild(sum);
  var slot = UI.gear_slot;
  if (slot) {
    var cur = hero_ent.gear[slot];
    var is_backup = BACKUP_SLOTS.indexOf(slot) >= 0;
    var lbl = is_backup ? backup_slot_label(slot) : slot_label(slot);
    list.appendChild(elv("h3", "sh", lbl + (cur ? " — " + cur.name : " — empty")));
    if (cur) {
      var cur_li = elv("div", "li");
      var row = elv("div", "row");
      row.appendChild(elv("span", "nm", cur.name));
      row.appendChild(elv("span", "sp"));
      row.appendChild(elv("span", "mini", item_stats(cur)));
      if (is_backup) {
        var db = elv("button", "pri", "Draw to hand");
        db.onclick = () => {
          stop_walk();
          backup_swap_menu(slot);
        };
        row.appendChild(db);
      }
      var use_verb = typeof gear_use_verb == "function" ? gear_use_verb(cur) : null;
      if (use_verb) {
        var usb = elv("button", "pri", use_verb);
        usb.onclick = () => {
          stop_walk();
          use_gear(slot);
          panel();
        };
        row.appendChild(usb);
      }
      var ub = elv("button", null, "Unequip");
      ub.onclick = () => {
        stop_walk();
        unequip(slot);
        panel();
      };
      row.appendChild(ub);
      var dpb = elv("button", null, "Drop");
      dpb.onclick = () => {
        stop_walk();
        drop_gear(slot);
        panel();
      };
      row.appendChild(dpb);
      cur_li.appendChild(row);
      if (is_backup)
        cur_li.appendChild(
          elv("div", "ds", "Backup carry stays quiet: no bonuses until swapped into a hand."),
        );
      if (cur.text) cur_li.appendChild(elv("div", "ds", cur.text));
      list.appendChild(cur_li);
    } else if (is_backup) {
      var stow_li = elv("div", "li");
      stow_li.appendChild(
        elv("div", "ds", "Drag a hand weapon from your pack onto this slot, or select the slot and Equip a weapon from the inventory."),
      );
      list.appendChild(stow_li);
    }
  }
  tmp_p.appendChild(list);
}

function tree_panel(tmp_p) {
  var hero_ent = STATE.hero;
  tmp_p.appendChild(
    elv("h3", "sh", "Skill Tree — points: " + (hero_ent.skill_pts || 0)),
  );
  tmp_p.appendChild(
    elv(
      "div",
      "mini",
      "Each level grants 1 point. Basic actions are innate and live in the Use skills tab — the tree only holds skills still to learn.",
    ),
  );
  DATA.tree.cats.forEach((cat) => {
    var ckey = "tree_" + cat.id;
    var box = collapse_box(cat.name, UI.folks_c[ckey] !== false, ckey);
    var grid = elv("div", "treegrid");
    cat.nodes.forEach((node) => {
      grid.appendChild(tree_node_cell(hero_ent, node));
    });
    box.body.appendChild(grid);
    tmp_p.appendChild(box.wrap);
  });
}

function tree_node_cell(hero_ent, node) {
  var rank = tree_rank(hero_ent, node.id);
  var li = elv("div", "li treecell");
  var row = elv("div", "row");
  var sk_icon = skill_icon(node.id);
  row.appendChild(icon_el(sk_icon[0], 15, sk_icon[1]));
  row.appendChild(elv("span", "nm", node.name));
  row.appendChild(elv("span", "sp"));
  row.appendChild(elv("span", "mini", rank + "/" + node.max));
  var unmet = null;
  if (node.req) {
    node.req.forEach((rq) => {
      if (!tree_rank(hero_ent, rq)) {
        var rd = tree_node(rq);
        unmet = rd ? rd.name : rq;
      }
    });
  }
  var elm = elv("button", null, rank >= node.max ? "Maxed" : "Learn");
  if (rank >= node.max || unmet) elm.disabled = true;
  elm.onclick = () => {
    tree_learn(node.id);
    panel();
  };
  row.appendChild(elm);
  li.appendChild(row);
  var ds = node.txt;
  if (unmet) ds += " · Requires " + unmet + " first.";
  li.appendChild(elv("div", "ds", ds));
  return li;
}

function cast_row(container, name, icon, cost_line, ok, on_cast, shortcut_id) {
  var li = elv("div", "li");
  var row = elv("div", "row");
  var bnum = shortcut_id ? skill_bar_num(shortcut_id) : 0;
  row.appendChild(icon_el(icon[0], 15, icon[1]));
  row.appendChild(elv("span", "nm", (bnum ? "[" + bnum + "] " : "") + name));
  row.appendChild(elv("span", "sp"));
  row.appendChild(elv("span", "mini", cost_line));
  var elm = elv("button", null, "Cast");
  elm.disabled = !ok;
  elm.onclick = () => {
    stop_walk();
    on_cast();
  };
  row.appendChild(elm);
  li.appendChild(row);
  if (bnum) li.appendChild(elv("div", "mini", "Keyboard shortcut: " + bnum + "."));
  container.appendChild(li);
  return li;
}

function skills_panel(tmp_p) {
  var hero_ent = STATE.hero,
    all = [];
  POOLS.classes.forEach((cc) => cc.skills.forEach((sk) => all.push(sk)));
  tmp_p.appendChild(
    elv("h3", "sh", "Skills — MP " + hero_ent.mp + "/" + calc_derived(hero_ent).mp_max),
  );
  tmp_p.appendChild(elv("h3", "sh", "Basic actions (innate, always known)"));
  tmp_p.appendChild(
    elv(
      "div",
      "mini",
      "Use, Pickup, Throw and Talk stay on the action bar and keys — this list holds only the combat actions.",
    ),
  );
  var acts_grid = elv("div", "treegrid");
  BASIC_ACTS.forEach((tmp_b) => {
    if (BASIC_ACT_SKIP[tmp_b[0]]) return;
    var li = elv("div", "li treecell");
    var row = elv("div", "row");
    var art = tmp_b[3] || ["arts", "#9a6bd8"];
    row.appendChild(icon_el(art[0], 15, art[1]));
    row.appendChild(elv("span", "nm", tmp_b[0]));
    row.appendChild(elv("span", "sp"));
    var elm = elv("button", null, tmp_b[0] == "Use" || tmp_b[0] == "Throw" ? "Open" : "Do");
    elm.onclick = () => {
      stop_walk();
      close_modal();
      tmp_b[2]();
    };
    row.appendChild(elm);
    li.appendChild(row);
    li.appendChild(elv("div", "ds", tmp_b[1]));
    acts_grid.appendChild(li);
  });
  var acts_box = collapse_box("Combat actions", UI.folks_c.sk_acts !== false, "sk_acts");
  acts_box.body.appendChild(acts_grid);
  tmp_p.appendChild(acts_box.wrap);
  tmp_p.appendChild(elv("h3", "sh", "Active skills"));
  var any_active = false;
  var active_grid = elv("div", "treegrid");
  hero_ent.skill_ids.forEach((id) => {
    var sk = all.find((text) => text.id == id);
    if (!sk) return;
    any_active = true;
    var li = cast_row(active_grid, sk.name, skill_icon(id), sk.mp + " mp", hero_ent.mp >= sk.mp, () => use_skill(id), id);
    var ds = elv("div", "ds", sk.txt);
    li.insertBefore(ds, li.children[1] || null);
  });
  DATA.tree.cats.forEach((cat) => {
    cat.nodes.forEach((node) => {
      var art = TREE_ARTS[node.id];
      if (!art) return;
      var rank = tree_rank(hero_ent, node.id);
      if (rank <= 0) return;
      any_active = true;
      var cost = art.mp + " mp";
      if (art.stam) cost += " · " + art.stam + " stam";
      if (art.hp) cost += " · " + art.hp + " hp";
      var li2 = cast_row(active_grid, art.name, skill_icon(node.id), cost, tree_art_ok(hero_ent, node.id), () => use_skill(node.id), node.id);
      var ds2 = elv("div", "ds", art.txt);
      li2.insertBefore(ds2, li2.children[1] || null);
    });
  });
  var active_box = collapse_box("Active skills", UI.folks_c.sk_active !== false, "sk_active");
  active_box.body.appendChild(active_grid);
  tmp_p.appendChild(active_box.wrap);
  if (!any_active)
    tmp_p.appendChild(
      elv(
        "div",
        "mini",
        "No active skills yet — class skills come with your class, and the Learn tree unlocks arts like Fireball or Necromancy.",
      ),
    );
  tmp_p.appendChild(elv("h3", "sh", "Passive skills"));
  var any_passive = false;
  var passive_grid = elv("div", "treegrid");
  DATA.tree.cats.forEach((cat) => {
    cat.nodes.forEach((node) => {
      if (TREE_ARTS[node.id]) return;
      var rank = tree_rank(hero_ent, node.id);
      if (rank <= 0) return;
      any_passive = true;
      var li = elv("div", "li treecell");
      var row = elv("div", "row");
      row.appendChild(icon_el(skill_icon(node.id)[0], 15, skill_icon(node.id)[1]));
      row.appendChild(elv("span", "nm", node.name));
      row.appendChild(elv("span", "sp"));
      row.appendChild(elv("span", "mini", "rank " + rank + "/" + node.max));
      li.appendChild(row);
      li.appendChild(elv("div", "ds", node.txt));
      passive_grid.appendChild(li);
    });
  });
  var passive_box = collapse_box("Passive skills", UI.folks_c.sk_passive !== false, "sk_passive");
  passive_box.body.appendChild(passive_grid);
  tmp_p.appendChild(passive_box.wrap);
  if (!any_passive)
    tmp_p.appendChild(
      elv("div", "mini", "No passive skills learned yet — nodes like Shield Wall or Night Vision work forever once learned."),
    );
}

function map_panel(tmp_p) {
  var wrap = elv("div", "mapcwrap");
  if (!MAP_TAB.cv) {
    MAP_TAB.cv = elv("canvas");
    MAP_TAB.cv.className = "bigmap";
    map_tab_hook();
  }
  wrap.appendChild(MAP_TAB.cv);
  var over = elv("div", "mapover");
  [
    ["zin", () => map_zoom(1.3), "Zoom in"],
    ["zout", () => map_zoom(0.75), "Zoom out"],
    ["center", () => map_center(), "Center on player"],
  ].forEach((tmp_b) => {
    var bt = elv("button");
    bt.appendChild(icon_el(tmp_b[0], 15));
    bt.title = tmp_b[2];
    bt.onclick = tmp_b[1];
    over.appendChild(bt);
  });
  wrap.appendChild(over);
  var legend = elv("div", "maplegend");
  var lg_head = elv("button", "lghead" + (UI.map_lg_open ? " on" : ""));
  lg_head.appendChild(icon_el("map", 12));
  lg_head.appendChild(document.createTextNode(UI.map_lg_open ? "Legend ▾" : "Legend ▸"));
  lg_head.onclick = () => {
    UI.map_lg_open = !UI.map_lg_open;
    panel();
  };
  legend.appendChild(lg_head);
  if (UI.map_lg_open) {
    [
      ["house", "town"],
      ["skull", "lair"],
      ["rift", "rift"],
      ["ruin", "ruins"],
      ["tent", "camp"],
      ["flag", "ring: picked objective"],
    ].forEach((chip) => {
      var elm = elv("span", "lgchip");
      elm.appendChild(icon_el(chip[0], 12));
      elm.appendChild(document.createTextNode(chip[1]));
      legend.appendChild(elm);
    });
    var drag_chip = elv("span", "lgchip");
    drag_chip.appendChild(
      document.createTextNode("drag to pan · pinch or wheel to zoom"),
    );
    legend.appendChild(drag_chip);
  }
  wrap.appendChild(legend);
  tmp_p.appendChild(wrap);
  requestAnimationFrame(() => {
    if (MAP_TAB.cv.isConnected) map_draw_sched(MAP_TAB.cv);
  });
  map_tab_tick();
}

function map_tab_tick() {
  if (!MAP_TAB.cv || !MAP_TAB.cv.isConnected) return;
  if (MAP_TAB.built == null) MAP_TAB.built = -1;
  if (MAP_TAB.prev_built == null) MAP_TAB.prev_built = -1;
  if (typeof LOD_BUILT != "undefined" && LOD_BUILT != MAP_TAB.built) {
    MAP_TAB.built = LOD_BUILT;
    map_draw_sched(MAP_TAB.cv);
  }
  if (typeof PREVIEW_BUILT != "undefined" && PREVIEW_BUILT != MAP_TAB.prev_built) {
    MAP_TAB.prev_built = PREVIEW_BUILT;
    map_draw_sched(MAP_TAB.cv);
  }
  if (typeof lod_process == "function") lod_process(5);
  requestAnimationFrame(map_tab_tick);
}

function map_tab_cv() {
  return MAP_TAB.cv && MAP_TAB.cv.isConnected
    ? MAP_TAB.cv
    : elid("panelbody") && elid("panelbody").querySelector(".bigmap");
}

function map_draw_sched(cv) {
  if (!cv) return;
  MAP_DRAW_PENDING = cv;
  if (MAP_DRAW_PENDING.queued) return;
  MAP_DRAW_PENDING.queued = true;
  requestAnimationFrame(() => {
    var tmp_cv = MAP_DRAW_PENDING;
    MAP_DRAW_PENDING = null;
    if (tmp_cv) tmp_cv.queued = false;
    if (tmp_cv && tmp_cv.isConnected) REN.draw_map(tmp_cv);
  });
}

function map_zoom(tmp_f) {
  REN.mapv.sc = clamp(+(REN.mapv.sc * tmp_f).toFixed(2), 0.4, 2.4);
  map_draw_sched(map_tab_cv());
}

function map_center() {
  REN.mapv.follow = true;
  map_draw_sched(map_tab_cv());
}

function map_tab_hook() {
  if (MAP_TAB.hooked || !MAP_TAB.cv) return;
  MAP_TAB.hooked = true;
  hook_map_touch(MAP_TAB.cv);
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(() => {
      if (!MAP_TAB.cv.isConnected) return;
      map_draw_sched(MAP_TAB.cv);
    });
    ro.observe(MAP_TAB.cv);
  }
}

function hook_map_touch(cv) {
  var ptrs = {};
  var order = [];
  var pinch = null;
  var drag = null;
  var moved = 0;
  var rect_of = () => cv.getBoundingClientRect();
  var pt_of = (ev) => {
    var tmp_r = rect_of();
    return { x: ev.clientX - tmp_r.left, y: ev.clientY - tmp_r.top };
  };
  var down_at = (pid, px, py) => {
    if (ptrs[pid]) return;
    ptrs[pid] = { x: px, y: py };
    order.push(pid);
    moved = 0;
    if (order.length == 1) {
      drag = { x: px, y: py };
      REN.mapv.follow = false;
    }
    if (order.length == 2) {
      var tmp_a = ptrs[order[0]],
        b2 = ptrs[order[1]];
      drag = null;
      var mid_x0 = (tmp_a.x + b2.x) / 2,
        mid_y0 = (tmp_a.y + b2.y) / 2;
      var sc0 = REN.mapv.sc;
      pinch = {
        d0: Math.max(1, Math.hypot(tmp_a.x - b2.x, tmp_a.y - b2.y)),
        sc0: sc0,
        wx: REN.mapv.x + (mid_x0 - cv.clientWidth / 2) / sc0,
        wy: REN.mapv.y + (mid_y0 - cv.clientHeight / 2) / sc0,
      };
    }
  };
  var move_at = (pid, px, py) => {
    var tmp_p = ptrs[pid];
    if (!tmp_p) return;
    tmp_p.x = px;
    tmp_p.y = py;
    if (order.length >= 2 && pinch) {
      var tmp_a = ptrs[order[0]],
        b2 = ptrs[order[1]];
      if (!tmp_a || !b2) return;
      var nd = Math.max(1, Math.hypot(tmp_a.x - b2.x, tmp_a.y - b2.y));
      var mx = (tmp_a.x + b2.x) / 2,
        my = (tmp_a.y + b2.y) / 2;
      var sc = clamp((pinch.sc0 * nd) / pinch.d0, 0.4, 2.4);
      moved++;
      REN.mapv.sc = sc;
      REN.mapv.x = pinch.wx - (mx - cv.clientWidth / 2) / sc;
      REN.mapv.y = pinch.wy - (my - cv.clientHeight / 2) / sc;
      REN.mapv.follow = false;
      map_draw_sched(cv);
      return;
    }
    if (drag) {
      var dx = px - drag.x,
        dy = py - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) moved++;
      REN.mapv.x -= dx / REN.mapv.sc;
      REN.mapv.y -= dy / REN.mapv.sc;
      drag = { x: px, y: py };
      map_draw_sched(cv);
    }
  };
  var up_at = (pid) => {
    if (pinch && order.length <= 2) {
      REN.mapv.sc = clamp(REN.mapv.sc, 0.4, 2.4);
      map_draw_sched(cv);
    }
    delete ptrs[pid];
    order = order.filter((id) => id != pid);
    if (!order.length) {
      pinch = null;
      drag = null;
    } else if (order.length == 1) {
      pinch = null;
      var rest = ptrs[order[0]];
      if (rest) drag = { x: rest.x, y: rest.y };
    }
  };
  cv.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType == "touch") IN.note_touch(true);
    ev.preventDefault();
    var tmp_p = pt_of(ev);
    try {
      cv.setPointerCapture(ev.pointerId);
    } catch (err) {}
    down_at(ev.pointerId, tmp_p.x, tmp_p.y);
  });
  cv.addEventListener("pointermove", (ev) => {
    if (!ptrs[ev.pointerId]) return;
    var tmp_p = pt_of(ev);
    move_at(ev.pointerId, tmp_p.x, tmp_p.y);
  });
  cv.addEventListener("pointerup", (ev) => up_at(ev.pointerId));
  cv.addEventListener("pointercancel", (ev) => up_at(ev.pointerId));
  cv.addEventListener(
    "touchstart",
    (ev) => {
      if (IN.touch_fresh()) return;
      ev.preventDefault();
      IN.note_touch();
      for (var idx = 0; idx < ev.changedTouches.length; idx++) {
        var tmp_t = ev.changedTouches[idx];
        var tmp_p = pt_of(tmp_t);
        down_at(IN.tid(tmp_t.identifier), tmp_p.x, tmp_p.y);
      }
    },
    { passive: false },
  );
  cv.addEventListener(
    "touchmove",
    (ev) => {
      if (IN.touch_fresh()) return;
      ev.preventDefault();
      for (var idx = 0; idx < ev.changedTouches.length; idx++) {
        var tmp_t = ev.changedTouches[idx];
        var tmp_p = pt_of(tmp_t);
        move_at(IN.tid(tmp_t.identifier), tmp_p.x, tmp_p.y);
      }
    },
    { passive: false },
  );
  var touch_up = (ev) => {
    if (IN.touch_fresh()) return;
    for (var idx = 0; idx < ev.changedTouches.length; idx++)
      up_at(IN.tid(ev.changedTouches[idx].identifier));
  };
  cv.addEventListener("touchend", touch_up, { passive: false });
  cv.addEventListener("touchcancel", touch_up, { passive: false });
  cv.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    map_zoom(ev.deltaY > 0 ? 0.8 : 1.25);
  }, { passive: false });
}

function stance_word(pv) {
  var word = stance_desc(pv);
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function stance_span(pv, suffix) {
  var cls = "stchip stmid";
  if (pv < 0) cls = "stchip stbad";
  if (pv > 0) cls = "stchip stgood";
  var txt = stance_word(pv);
  if (suffix) txt += " " + suffix;
  return elv("span", cls, txt);
}

function faction_list(tmp_p) {
  var facs = Object.keys(DATA.factions);
  var known = STATE.rel_known || {};
  facs.forEach((tmp_f) => {
    var li = elv("div", "li faclist");
    var row = elv("div", "row");
    var nm_span = elv("span", "nm", fac_label(tmp_f));
    nm_span.style.color = fac_color(tmp_f);
    row.appendChild(nm_span);
    row.appendChild(elv("span", "sp"));
    var pv = stance(tmp_f, "player");
    row.appendChild(stance_span(pv, "to you"));
    li.appendChild(row);
    li.appendChild(elv("div", "ds", desc_fac(tmp_f)));
    var rels = [];
    facs.forEach((f2) => {
      if (f2 == tmp_f) return;
      if (!known[rel_key(tmp_f, f2)]) return;
      rels.push({ fac: f2, pv2: stance(tmp_f, f2) });
    });
    if (rels.length) {
      var ds2 = elv("div", "ds");
      ds2.appendChild(document.createTextNode("Relations: "));
      rels.forEach((tmp_r, idx) => {
        if (idx) ds2.appendChild(document.createTextNode(" · "));
        var rel_nm = elv("span", "relfac", fac_label(tmp_r.fac));
        rel_nm.style.color = fac_color(tmp_r.fac);
        ds2.appendChild(rel_nm);
        ds2.appendChild(document.createTextNode(" "));
        ds2.appendChild(stance_span(tmp_r.pv2));
      });
      li.appendChild(ds2);
    } else {
      li.appendChild(elv("div", "ds", "No acknowledged relations with other factions yet."));
    }
    tmp_p.appendChild(li);
  });
  tmp_p.appendChild(
    elv(
      "div",
      "mini",
      "Only relations a faction acknowledges are listed — learn more by talking to people or hearing news.",
    ),
  );
}

function collapse_box(title, open, key) {
  var wrap = elv("div", "collap");
  var head = elv("button", "colhead" + (open ? " on" : ""));
  head.appendChild(elv("span", null, title));
  head.appendChild(elv("span", "sp"));
  head.appendChild(elv("span", "chev", open ? "▾" : "▸"));
  var body = elv("div", "colbody" + (open ? "" : " hide"));
  head.onclick = () => {
    if (UI.folks_c[key] == null) UI.folks_c[key] = !!open;
    UI.folks_c[key] = !UI.folks_c[key];
    panel();
  };
  wrap.appendChild(head);
  wrap.appendChild(body);
  return { wrap: wrap, body: body };
}

function paged_nav(body, items, per, key, render_fn) {
  var pages = Math.max(1, Math.ceil(items.length / per));
  if (UI.folks_page[key] >= pages) UI.folks_page[key] = pages - 1;
  if (UI.folks_page[key] < 0) UI.folks_page[key] = 0;
  var start = UI.folks_page[key] * per;
  items.slice(start, start + per).forEach(render_fn);
  if (pages > 1) {
    var nav = elv("div", "pagenav");
    var prev = elv("button", null, "Prev");
    prev.disabled = UI.folks_page[key] <= 0;
    prev.onclick = () => {
      UI.folks_page[key]--;
      panel();
    };
    nav.appendChild(prev);
    nav.appendChild(
      elv(
        "span",
        "mini",
        "Page " + (UI.folks_page[key] + 1) + "/" + pages + " · " + items.length,
      ),
    );
    var next = elv("button", null, "Next");
    next.disabled = UI.folks_page[key] >= pages - 1;
    next.onclick = () => {
      UI.folks_page[key]++;
      panel();
    };
    nav.appendChild(next);
    body.appendChild(nav);
  }
}

function actions_panel(tmp_p) {
  tmp_p.appendChild(
    elv(
      "div",
      "mini",
      "Actions shape what tapping a tile does before any skill fires. These are player preferences — they save with your settings and apply at once.",
    ),
  );
  tmp_p.appendChild(elv("h3", "sh", "Tools for work"));
  var tools = elv("div", "li");
  tools.appendChild(elv("div", "ds", "Where a tool (axe, pickaxe, shovel) must be before tapping a tile will chop, mine or dig with it. The inspect panel always accepts a pack tool."));
  var tw_row = elv("div", "row");
  var tw_bt = elv("button", SET.act_tapwork ? "pri" : null, SET.act_tapwork ? "Tap works objects: on" : "Tap works objects: off");
  tw_bt.onclick = () => {
    SET.act_tapwork = !SET.act_tapwork;
    set_save();
    notify("Tap works objects " + (SET.act_tapwork ? "on" : "off"));
    panel();
  };
  tw_row.appendChild(tw_bt);
  tools.appendChild(tw_row);
  tools.appendChild(
    elv(
      "div",
      "mini",
      "On: tapping a tree, rock or diggable tile works it on the spot when a tool is at hand. Off: taps never break anything, even with tools equipped — objects are only worked from their inspect panel or the Work button, so the world stays safe while you carry tools.",
    ),
  );
  var tool_opts = [
    ["worn", "Hands or side slots", "Strictest: the tool must be wielded in a hand or stowed on a side-carry slot. A pack tool never works from the map."],
    ["bag", "Anywhere in the pack", "Relaxed: a tool anywhere in your pack works when you tap or press Work."],
    ["hands", "Bare hands allowed", "Loosest: tiles can also be worked without any tool at hand — very slow, and your damage decides how fast. Blocking objects can always be battered bare-handed."],
  ];
  tool_opts.forEach((opt) => {
    var row = elv("div", "row");
    var bt = elv("button", SET.act_tools == opt[0] ? "pri" : null, opt[1]);
    bt.onclick = () => {
      SET.act_tools = opt[0];
      set_save();
      notify("Tools: " + opt[1]);
      panel();
    };
    row.appendChild(bt);
    tools.appendChild(row);
    tools.appendChild(elv("div", "mini", opt[2]));
  });
  tmp_p.appendChild(tools);
  tmp_p.appendChild(elv("h3", "sh", "Calm animals"));
  var beasts = elv("div", "li");
  beasts.appendChild(elv("div", "ds", "What a tap or a step into a calm animal does. Hostiles always get attacked; this only covers sheep, deer and other peaceful beasts."));
  var beast_opts = [
    ["attack", "Attack (hunt)", "Swing at it — hunting for meat and hides. The default: tapping a calm animal hunts it down."],
    ["shoo", "Shoo away", "Nudge it off the tile. Free of guilt, costs the turn."],
    ["swap", "Swap places", "Trade tiles with the animal instead of disturbing it."],
  ];
  beast_opts.forEach((opt) => {
    var row = elv("div", "row");
    var bt = elv("button", (SET.act_beast || "attack") == opt[0] ? "pri" : null, opt[1]);
    bt.onclick = () => {
      SET.act_beast = opt[0];
      set_save();
      notify("Calm animals: " + opt[1]);
      panel();
    };
    row.appendChild(bt);
    beasts.appendChild(row);
    beasts.appendChild(elv("div", "mini", opt[2]));
  });
  tmp_p.appendChild(beasts);
  tmp_p.appendChild(elv("h3", "sh", "Counter-attack"));
  var counter = elv("div", "li");
  counter.appendChild(
    elv(
      "div",
      "ds",
      "When a creature hits you in melee and survives, swing back at once — a free half-strength strike, no extra turn. Off by default.",
    ),
  );
  var c_row = elv("div", "row");
  var c_bt = elv("button", SET.act_counter ? "pri" : null, SET.act_counter ? "Counter-attack: on" : "Counter-attack: off");
  c_bt.onclick = () => {
    SET.act_counter = !SET.act_counter;
    set_save();
    notify("Counter-attack " + (SET.act_counter ? "on" : "off"));
    panel();
  };
  c_row.appendChild(c_bt);
  counter.appendChild(c_row);
  tmp_p.appendChild(counter);
  tmp_p.appendChild(elv("h3", "sh", "Auto-use skills"));
  var auto = elv("div", "li");
  auto.appendChild(
    elv(
      "div",
      "ds",
      "After each of your turns, pick and cast an available skill on its own: attack skills fire only at hostile creatures in reach — calm animals and neutral folk are never targeted — heal skills go off below 45% HP, and a defensive skill braces you in melee before your guard runs out. It never spends your last sliver of MP on defense and always costs the turn it uses.",
    ),
  );
  var auto_row = elv("div", "row");
  var auto_bt = elv("button", SET.act_auto ? "pri" : null, SET.act_auto ? "Auto-use skills: on" : "Auto-use skills: off");
  auto_bt.onclick = () => {
    SET.act_auto = !SET.act_auto;
    set_save();
    notify("Auto-use skills " + (SET.act_auto ? "on" : "off"));
    panel();
  };
  auto_row.appendChild(auto_bt);
  auto.appendChild(auto_row);
  tmp_p.appendChild(auto);
  tmp_p.appendChild(elv("h3", "sh", "React to hits"));
  var react = elv("div", "li");
  react.appendChild(
    elv(
      "div",
      "ds",
      "What getting hit does to your auto-walk. Stop ends it on the first hit; Tolerant shrugs off a few; Never stop pushes on through everything until you tap elsewhere.",
    ),
  );
  var react_opts = [
    ["stop", "Stop on first hit"],
    ["few", "Tolerate a few hits"],
    ["all", "Never stop walking"],
  ];
  react_opts.forEach((opt) => {
    var row = elv("div", "row");
    var bt = elv("button", (SET.act_react || "stop") == opt[0] ? "pri" : null, opt[1]);
    bt.onclick = () => {
      SET.act_react = opt[0];
      set_save();
      notify("React to hits: " + opt[1]);
      panel();
    };
    row.appendChild(bt);
    react.appendChild(row);
  });
  tmp_p.appendChild(react);
}

UI.folks_c = { known: true, spot: false };
UI.folks_page = { known: 0, spot: 0 };
VTABS.add("skills", {
  key: "skills_tab",
  tabs: [
    ["use", "arts", "Use skills"],
    ["learn", "tree", "Learn tree"],
    ["actions", "sword", "Actions"],
  ],
  render: function (tab_id, body) {
    if (tab_id == "learn") tree_panel(body);
    else if (tab_id == "actions") actions_panel(body);
    else skills_panel(body);
  },
});
VTABS.add("others", {
  key: "others_tab",
  tabs: [
    ["history", "log", "History"],
    ["world", "globe", "World"],
  ],
  body_cls: "chatbody",
  render: function (tab_id, body) {
    if (tab_id == "world") game_panel(body);
    else chat_panel(body);
  },
});
VTABS.add("folks", {
  key: "folks_tab",
  tabs: [
    ["factions", "flag", "Factions"],
    ["comps", "comp", "Companions"],
    ["unknown", "figure", "Unknown"],
  ],
  render: function (tab_id, body) {
    if (tab_id == "comps") folks_comps_body(body);
    else if (tab_id == "unknown") folks_unknown_body(body);
    else folks_factions_body(body);
  },
});
VTABS.add("menu_others", {
  key: "menu_others_tab",
  tabs: [
    ["feats", "star", "Feats"],
    ["help", "menu", "Help"],
  ],
  render: function (tab_id, body) {
    if (tab_id == "feats") body.appendChild(achs_body());
    else body.appendChild(help_body());
  },
});
