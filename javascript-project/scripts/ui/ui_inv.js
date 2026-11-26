var BAG_SORTS = [
  ["name", "Name"],
  ["kg", "Weight"],
  ["price", "Price"],
  ["rar", "Rarity"],
  ["atk", "Atk"],
  ["def", "Def"],
];

function bag_match(it) {
  return qf_match(it, qf_state("inv"));
}

function inv_cmp(tmp_a, tmp_b) {
  var tmp_s = qsort_state("inv", "name").key;
  if (tmp_s == "kg") return item_mass(tmp_a).kg - item_mass(tmp_b).kg;
  if (tmp_s == "price") return (tmp_a.price || 0) - (tmp_b.price || 0);
  if (tmp_s == "rar") return (tmp_a.rar || 1) - (tmp_b.rar || 1);
  if (tmp_s == "atk") return (tmp_a.atk || 0) - (tmp_b.atk || 0);
  if (tmp_s == "def") return (tmp_a.def || 0) - (tmp_b.def || 0);
  return tmp_a.name.localeCompare(tmp_b.name);
}

function coin_row() {
  var hero_ent = STATE.hero;
  return {
    coin: 1,
    name: "Gold",
    kind: "coin",
    n: hero_ent.gold,
    price: 1,
    rar: 1,
    atk: 0,
    def: 0,
  };
}

function inv_rows() {
  var sst = qsort_state("inv", "name");
  var known = BAG_SORTS.some((tmp_f) => tmp_f[0] == sst.key);
  if (!known) sst.key = "name";
  if (UI.gear_slot) {
    return qsort_wrap(
      STATE.hero.bag.filter((it) => slot_fits(it, UI.gear_slot) && bag_match(it)),
      "inv",
      (tmp_a, tmp_b) => tmp_a.name.localeCompare(tmp_b.name),
    );
  }
  var rows = qsort_wrap(
    STATE.hero.bag.filter(bag_match),
    "inv",
    inv_cmp,
  );
  if (qf_tag_match(coin_row(), qf_state("inv").tag || "all")) {
    var coin = coin_row();
    if (qf_text_match(coin, (qf_state("inv").q || "").trim().toLowerCase())) {
      rows = rows.slice();
      rows.push(coin);
      rows.sort(inv_cmp);
      if (sst.dir < 0) rows.reverse();
    }
  }
  return rows;
}

function item_direct_use(it) {
  return !!(it.hp || it.mp || it.feed || it.hydr || it.torch || it.esc || it.cure || it.dmg);
}

function item_use_verb(it) {
  if (it.kind == "ammo") return "Info";
  if (it.kind == "mat") return "Info";
  if (it.kind != "use") return "Equip";
  if (it.raw) return cook_spot_near(hero().pos.x, hero().pos.y) ? "Cook" : "Eat";
  if (it.torch) return hero().torch_on ? "Douse" : "Light";
  if (apply_rule(it) && !item_direct_use(it)) return "Apply";
  return "Use";
}

function drop_menu_idx(idx) {
  var hero_ent = STATE.hero;
  var it = hero_ent.bag[idx];
  if (!it) return;
  var max_n = it.n || 1;
  var body = elv("div");
  var info = elv("div", "mini", "Drop " + (max_n > 1 ? "1 – " + max_n + " (carried: " + max_n + ")" : "1") + " — " + it.name);
  body.appendChild(info);
  var row = elv("div", "frow");
  var slider = elv("input");
  slider.type = "range";
  slider.min = "1";
  slider.max = String(max_n);
  slider.value = String(max_n);
  var lab = elv("span", "mini", "x" + max_n);
  slider.oninput = () => {
    lab.textContent = "x" + slider.value;
  };
  row.appendChild(slider);
  row.appendChild(lab);
  body.appendChild(row);
  modal("Drop — " + it.name, body, [
    {
      t: "Drop",
      pri: 1,
      fn: () => {
        var live = hero_ent.bag.findIndex((wx) => wx.id == it.id);
        close_modal();
        if (live >= 0) drop_item(live, +slider.value);
        return true;
      },
    },
    { t: "Close" },
  ]);
}

function drop_gold_menu() {
  var hero_ent = STATE.hero;
  var max_n = hero_ent.gold;
  var body = elv("div");
  body.appendChild(elv("div", "mini", "Coins weigh " + fmt_kg3(GOLD_KG) + " each. Slide how much to drop."));
  var row = elv("div", "frow");
  var slider = elv("input");
  slider.type = "range";
  slider.min = "1";
  slider.max = String(Math.max(1, max_n));
  slider.value = String(Math.max(1, max_n));
  var lab = elv("span", "mini", max_n + "g");
  slider.oninput = () => {
    lab.textContent = slider.value + "g";
  };
  row.appendChild(slider);
  row.appendChild(lab);
  body.appendChild(row);
  modal("Drop gold", body, [
    {
      t: "Drop",
      pri: 1,
      fn: () => {
        close_modal();
        drop_gold(+slider.value);
        return true;
      },
    },
    { t: "Close" },
  ]);
}

function gold_menu() {
  var hero_ent = STATE.hero;
  var elm = elv("div");
  elm.appendChild(
    elv(
      "div",
      "mini",
      "Coins count as items: " +
      fmt_kg3(hero_ent.gold * GOLD_KG) +
      " of coin weight. Drop them to stash, throw them to distract or sting a foe.",
    ),
  );
  modal(
    "Gold — " + hero_ent.gold + " coins",
    elm,
    [
      {
        t: "Count",
        pri: 1,
        fn: () => {
          notify(hero_ent.gold + " coins — " + fmt_kg3(hero_ent.gold * GOLD_KG) + " of pocket weight.");
        },
      },
      {
        t: "Throw 10...",
        fn: () => {
          THROW = { gold: 10 };
          close_all_modals();
          tgt_chip_show_throw(hero_ent.gold >= 10 ? "10 gold" : "all your gold");
          notify("Throw gold: tap a highlighted tile within 4.");
          refresh();
          return true;
        },
      },
      {
        t: "Drop...",
        fn: () => {
          drop_gold_menu();
          return true;
        },
      },
    ].filter((tmp_b) => tmp_b.t != "Throw 10..." || hero_ent.gold >= 1),
  );
}

function qa_btn(lbl, fn, pri) {
  var elm = elv("button", pri ? "qa pri" : "qa", lbl);
  elm.onclick = (ev) => {
    ev.stopPropagation();
    fn();
  };
  return elm;
}

function equip_pref_slot(hero_ent, it) {
  if (UI.gear_slot && gear_slot_fits(it, UI.gear_slot)) return UI.gear_slot;
  return null;
}

function item_quick_acts(row) {
  var hero_ent = STATE.hero;
  var acts = elv("div", "qarow");
  var live = () => hero_ent.bag.findIndex((wx) => wx.id == row.id);
  var verb = item_use_verb(row);
  if (row.raw) {
    acts.appendChild(
      qa_btn("Cook", () => {
        stop_walk();
        cook_bag_item(live());
      }),
    );
  }
  if (verb != "Info")
    acts.appendChild(
      qa_btn(verb, () => {
        stop_walk();
        use_item(live());
      }, 1),
    );
  if (row.kind == "use")
    acts.appendChild(
      qa_btn("Apply to...", () => {
        apply_menu(live());
      }),
    );
  acts.appendChild(
    qa_btn("Drop 1", () => {
      stop_walk();
      var di = live();
      if (di < 0) return;
      drop_item(di, 1);
    }),
  );
  return acts;
}

function item_menu(idx) {
  var hero_ent = STATE.hero;
  var it = hero_ent.bag[idx];
  if (!it) return;
  var body = elv("div");
  var head = elv("div", "li");
  var row = elv("div", "row");
  row.appendChild(item_icon_el(it, 18));
  var nm = elv("span", "nm", it.name + (it.n > 1 ? " x" + it.n : ""));
  nm.style.color = item_rar_col(it);
  row.appendChild(nm);
  row.appendChild(elv("span", "sp"));
  row.appendChild(elv("span", "mini", Math.round(it.price * eff_price()) + "g"));
  head.appendChild(row);
  var tmp_m = item_mass(it);
  head.appendChild(elv("div", "ds", fmt_kg3(tmp_m.kg) + (it.n > 1 ? " (" + fmt_kg3(tmp_m.kg / (it.n || 1)) + " each)" : "")));
  if (item_stats(it)) head.appendChild(elv("div", "ds", item_stats(it)));
  if (desc_item(it)) head.appendChild(elv("div", "ds", desc_item(it)));
  body.appendChild(head);
  var live_idx = () => hero_ent.bag.findIndex((wx) => wx.id == it.id);
  var acts = [
    {
      t: item_use_verb(it),
      pri: 1,
      fn: () => {
        stop_walk();
        use_item(live_idx());
      },
    },
  ];
  if (it.raw)
    acts.push({
      t: "Cook it",
      fn: () => {
        stop_walk();
        cook_bag_item(live_idx());
        return true;
      },
    });
  if (it.kind == "use")
    acts.push({
      t: "Apply to...",
      fn: () => {
        apply_menu(live_idx());
        return true;
      },
    });
  acts.push({
    t: "Throw",
    fn: () => {
      THROW = { idx: live_idx() };
      close_all_modals();
      tgt_chip_show_throw(it.name);
      notify("Throw " + it.name + ": tap a highlighted tile within 4.");
      refresh();
      return true;
    },
  });
  acts.push({
    t: "Drop...",
    fn: () => {
      drop_menu_idx(live_idx());
      return true;
    },
  });
  acts.push({ t: "Close" });
  modal("Item — " + it.name, body, acts);
}

function apply_menu(src_idx) {
  var hero_ent = STATE.hero;
  var src = hero_ent.bag[src_idx];
  if (!src) return;
  var targets = hero_ent.bag.filter((wx) => wx.kind != "use" && wx.id != src.id);
  GEAR_SLOTS.forEach((sl) => {
    if (hero_ent.gear[sl]) targets.push(hero_ent.gear[sl]);
  });
  var body = elv("div");
  if (!targets.length) {
    body.appendChild(elv("div", "mini", "No gear or item to apply onto."));
  }
  targets.forEach((dst) => {
    var li = elv("div", "li");
    var row = elv("div", "row");
    row.appendChild(item_icon_el(dst, 16));
    row.appendChild(elv("span", "nm", dst.name));
    row.appendChild(elv("span", "sp"));
    row.appendChild(elv("span", "mini", dst.kind));
    var elm = elv("button", null, "Apply");
    elm.onclick = () => {
      close_modal();
      var bag_i = hero_ent.bag.findIndex((wx) => wx.id == src.id);
      var dst_live = hero_ent.bag.find((wx) => wx.id == dst.id) || hero_ent.gear[GEAR_SLOTS.find((sl) => hero_ent.gear[sl] && hero_ent.gear[sl].id == dst.id)];
      if (bag_i < 0 || !dst_live) {
        notify("Target item is gone.");
        return;
      }
      apply_item(bag_i, dst_live);
    };
    row.appendChild(elm);
    li.appendChild(row);
    if (item_stats(dst)) li.appendChild(elv("div", "ds", item_stats(dst)));
    body.appendChild(li);
  });
  modal("Apply " + src.name + " to...", body, [
    {
      t: "Back",
      fn: () => {
        pop_modal();
        item_menu(src_idx);
        return true;
      },
    },
  ]);
}

function tgt_chip_show_shoot(nm) {
  if (typeof document === "undefined") return;
  tgt_chip_hide();
  var bar = elv("div", "tgtchip");
  bar.id = "tgtchip";
  bar.appendChild(elv("span", null, "Aiming " + nm + " — tap a highlighted tile"));
  var cx = elv("button", "pbtn", "Cancel");
  cx.onclick = () => {
    shoot_cancel();
  };
  bar.appendChild(cx);
  var elm = document.getElementById("game");
  if (elm) elm.appendChild(bar);
}

function tgt_chip_show_throw(nm) {
  if (typeof document === "undefined") return;
  tgt_chip_hide();
  var bar = elv("div", "tgtchip");
  bar.id = "tgtchip";
  bar.appendChild(elv("span", null, "Throwing " + nm + " — tap a highlighted tile"));
  var cx = elv("button", "pbtn", "Cancel");
  cx.onclick = () => {
    THROW = null;
    tgt_chip_hide();
    notify("Throw cancelled.");
    refresh();
  };
  bar.appendChild(cx);
  var elm = document.getElementById("game");
  if (elm) elm.appendChild(bar);
}

function carry_line(lbl, cur, cap, pct, cls) {
  var elm = elv("div", "crow");
  elm.appendChild(elv("span", "clbl", lbl));
  var elm_2 = elv("div", "bar " + cls);
  var elm_3 = elv("i");
  elm_3.style.width = clamp(pct, 0, 100) + "%";
  elm_2.appendChild(elm_3);
  var cur_v = 0;
  if (num_ok(cur)) cur_v = cur;
  var cap_v = 0;
  if (num_ok(cap)) cap_v = cap;
  bar_txt(elm_2, fmt_kg(cur_v) + " / " + fmt_kg(cap_v), pct);
  elm.appendChild(elm_2);
  return elm;
}

function num_ok(val) {
  return typeof val == "number" && isFinite(val);
}

function carry_compact(tmp_p) {
  var hero_ent = STATE.hero,
    caps = carry_caps(hero_ent),
    tmp_w = bag_weight(hero_ent);
  var box = elv("div", "li carryrow");
  var pct = 0;
  if (num_ok(tmp_w) && num_ok(caps.w) && caps.w > 0) pct = (100 * tmp_w) / caps.w;
  var wcls = "st";
  if (tmp_w > caps.w) wcls = "hp";
  box.appendChild(carry_line("Weight", tmp_w, caps.w, pct, wcls));
  if (caps.pack > 0)
    box.appendChild(
      elv(
        "div",
        "ds",
        "Backpack adds a flat +" + caps.pack + " kg to what you can carry.",
      ),
    );
  if (tmp_w > caps.w) {
    var over = tmp_w >= caps.bw ? "Carrying 100%+ of body weight — every turn is twice as slow."
      : "Overloaded — every turn and step is slower.";
    box.appendChild(elv("div", "ds", over));
  }
  tmp_p.appendChild(box);
}

function inv_panel(tmp_p) {
  var hero_ent = STATE.hero;
  carry_compact(tmp_p);
  if (UI.gear_slot) {
    var chip = elv("div", "gearfilter");
    chip.appendChild(icon_el("filter", 13));
    chip.appendChild(
      elv(
        "span",
        null,
        "Showing " + slot_label(UI.gear_slot) + " gear from your bag — tap the slot again or outside to clear.",
      ),
    );
    var cx = elv("button", null, "Clear");
    cx.onclick = () => {
      UI.gear_slot = null;
      panel();
    };
    chip.appendChild(cx);
    tmp_p.appendChild(chip);
  } else {
    tmp_p.appendChild(
      qf_bar("inv", (src) => {
        qpage_reset("inv");
        panel();
        if (src == "search") qf_refocus("inv");
      }, { sorts: BAG_SORTS }),
    );
  }
  var list = inv_rows();
  if (!hero_ent.bag.length) tmp_p.appendChild(elv("div", "mini", "Inventory empty."));
  else if (!list.length) {
    if (UI.gear_slot)
      tmp_p.appendChild(elv("div", "mini", "No compatible item carried for this slot."));
    else tmp_p.appendChild(elv("div", "mini", "No item matches this filter."));
  }
  var holder = elv("div", "invfill");
  tmp_p.appendChild(holder);
  qpage_fit("inv", holder, (per) => inv_fill_rows(holder, list, per), 4, 40);
}

function inv_fill_rows(holder, list, per) {
  holder.innerHTML = "";
  var box = elv("div", "listfill");
  holder.appendChild(box);
  var p_start = qpage_start("inv", per);
  var shown = Math.min(per, Math.max(0, list.length - p_start));
  list.slice(p_start, p_start + per).forEach((row) => {
    if (row.coin) {
      box.appendChild(coin_li(row));
      return;
    }
    box.appendChild(inv_row_el(row));
  });
  expand_nav(holder, shown, list.length, "inv", per, () => panel(), true);
}

function inv_row_el(row) {
  var hero_ent = STATE.hero;
  var tmp_m = item_mass(row);
  var li = elv("div", "li itrow invrow");
  var r2 = elv("div", "row invline");
  r2.appendChild(item_icon_el(row, 15));
  var nm = elv("span", "nm itname", row.name + (row.n > 1 ? " x" + row.n : ""));
  nm.style.color = item_rar_col(row);
  r2.appendChild(nm);
  r2.appendChild(elv("span", "sp"));
  var meta = item_stats(row);
  if (row.kind == "ammo") meta = "x" + (row.n || 0) + " ammo";
  if (meta) r2.appendChild(elv("span", "mini itmeta", meta));
  r2.appendChild(
    elv("span", "itw", fmt_kg3(tmp_m.kg) + " · " + Math.round((row.price || 0) * eff_price()) + "g"),
  );
  r2.appendChild(item_quick_acts(row));
  li.appendChild(r2);
  if (typeof drag_hook == "function") drag_hook(li, () => hero_ent.bag[hero_ent.bag.indexOf(row)], "inv");
  li.onclick = (ev) => {
    if (ev.target.closest("button")) return;
    item_menu(hero_ent.bag.indexOf(row));
  };
  tip_bind(li, () => {
    var txt = row.name;
    if (item_stats(row)) txt += " — " + item_stats(row);
    txt += " · " + fmt_kg3(item_mass(row).kg) + " · " + Math.round(row.price * eff_price()) + "g";
    if (desc_item(row)) txt += "\n" + desc_item(row);
    return txt;
  });
  return li;
}

function coin_li(row) {
  var hero_ent = STATE.hero;
  var li = elv("div", "li itrow invrow coinrow");
  var r2 = elv("div", "row invline");
  r2.appendChild(icon_el("gold", 15, "var(--gold)"));
  var nm = elv("span", "nm itname", "Gold");
  nm.style.color = "var(--gold)";
  r2.appendChild(nm);
  r2.appendChild(elv("span", "sp"));
  r2.appendChild(elv("span", "mini itmeta", row.n + " coins"));
  r2.appendChild(elv("span", "itw", fmt_kg3(row.n * GOLD_KG) + " · " + row.n + "g"));
  var acts = elv("div", "qarow");
  acts.appendChild(
    qa_btn("Drop", () => {
      stop_walk();
      drop_gold_menu();
    }),
  );
  r2.appendChild(acts);
  li.appendChild(r2);
  li.onclick = (ev) => {
    if (ev.target.closest("button")) return;
    gold_menu();
  };
  return li;
}

function backup_swap_menu(backup_slot) {
  var hero_ent = STATE.hero;
  var body = elv("div");
  ["hand_r", "hand_l"].forEach((hand_slot) => {
    var cur = hero_ent.gear[hand_slot];
    var li = elv("div", "li");
    var row = elv("div", "row");
    row.appendChild(elv("span", "nm", slot_label(hand_slot)));
    row.appendChild(elv("span", "sp"));
    row.appendChild(elv("span", "mini", cur ? cur.name : "empty"));
    var bt = elv("button", "pri", cur ? "Swap" : "Draw");
    bt.onclick = () => {
      close_modal();
      stop_walk();
      swap_hand_backup(hand_slot, backup_slot);
      panel();
      return true;
    };
    row.appendChild(bt);
    li.appendChild(row);
    body.appendChild(li);
  });
  modal("Swap " + backup_slot_label(backup_slot).toLowerCase(), body, [{ t: "Close", pri: 1 }]);
}

UI.bag_sort = "name";
if (typeof DRAG != "undefined" && typeof drag_ghost_show == "function") {
  drag_hook = function (elm, it_get, from) {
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
          if (slot_el && slot_el.dataset.slot && slot_el.dataset.slot != pend.from) {
            var slot = slot_el.dataset.slot;
            if (pend.from == "inv") {
              if (pend.it.kind == "use") {
                notify("Consumables cannot be equipped.");
                return;
              }
              if (pend.it.kind == "mat") {
                notify("Materials cannot be equipped.");
                return;
              }
              if (!gear_slot_fits(pend.it, slot)) {
                notify(slot_label_long(slot) + " does not fit " + pend.it.name + ".");
                return;
              }
              stop_walk();
              if (BACKUP_SLOTS.indexOf(slot) >= 0) stow_backup(hero(), pend.it, slot);
              else equip_item(hero(), pend.it, slot);
              return;
            }
            stop_walk();
            gear_move_slot(pend.from, slot);
            return;
          }
          if (pend.from != "inv" && (inv_el || (gear_el && !slot_el))) {
            stop_walk();
            unequip(pend.from);
          }
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
      },
    );
  };
}
