var QF_TAGS = [
  ["all", "All"],
  ["hand", "Weapons"],
  ["wear", "Armor"],
  ["acc", "Trinkets"],
  ["use", "Usables"],
  ["food", "Food"],
  ["tool", "Tools"],
  ["mat", "Materials"],
  ["ammo", "Ammo"],
  ["pack", "Packs"],
];

function qf_state(scope) {
  if (!UI.qf[scope]) UI.qf[scope] = { q: "", tag: "all" };
  return UI.qf[scope];
}

function qsort_state(scope, def_key) {
  if (!UI.qsort[scope]) UI.qsort[scope] = { key: def_key || "name", dir: 1 };
  return UI.qsort[scope];
}

function qsort_wrap(list, scope, base_fn) {
  var sst = qsort_state(scope, "name");
  var out = list.slice();
  if (base_fn) out.sort(base_fn);
  if (sst.dir < 0) out.reverse();
  return out;
}

function item_type_txt(it) {
  if (it.coin) return "coin";
  var tmp_s = item_slot(it);
  if (tmp_s) return tmp_s;
  return it.kind || "";
}

function qf_tag_match(it, tag) {
  if (tag == "all") return true;
  if (tag == "hand") return item_slot(it) == "hand";
  if (tag == "wear") return ["head", "upper", "lower", "leg"].indexOf(item_slot(it)) >= 0;
  if (tag == "acc") return item_slot(it) == "acc";
  if (tag == "use") return it.kind == "use";
  if (tag == "food") return is_food(it);
  if (tag == "tool") return !!item_tool(it);
  if (tag == "mat") return it.kind == "mat";
  if (tag == "ammo") return it.kind == "ammo";
  if (tag == "pack") return it.kind == "pack";
  return true;
}

function qf_text_match(it, q) {
  if (!q) return true;
  var hay = (it.name + " " + item_type_txt(it)).toLowerCase();
  return hay.indexOf(q) >= 0;
}

function qf_match(it, st) {
  return qf_text_match(it, (st.q || "").trim().toLowerCase()) && qf_tag_match(it, st.tag || "all");
}

function qf_bar(scope, on_change, opts) {
  var st = qf_state(scope);
  var wrap = elv("div", "bagctrl qfbar2");
  var frow = elv("div", "qfrow2");
  var inp = elv("input", "tradefilter qfsearch");
  inp.type = "text";
  inp.dataset.qf = scope;
  inp.placeholder = "Search";
  inp.value = st.q;
  inp.oninput = () => {
    st.q = inp.value;
    on_change("search");
  };
  frow.appendChild(inp);
  var tags = elv("div", "qftags qftagsline");
  QF_TAGS.forEach((tg) => {
    var cls = st.tag == tg[0] ? "sel" : null;
    var bt = elv("button", cls, tg[1]);
    bt.onclick = () => {
      st.tag = tg[0];
      on_change("tag");
    };
    tags.appendChild(bt);
  });
  frow.appendChild(tags);
  if (opts && opts.sorts && opts.sorts.length) {
    var sst = qsort_state(scope, opts.sorts[0][0]);
    var known = opts.sorts.some((tmp_f) => tmp_f[0] == sst.key);
    if (!known) sst.key = opts.sorts[0][0];
    var sel = elv("select", "bagsort qfsort");
    sel.title = "Sort by";
    opts.sorts.forEach((tmp_f) => {
      var opt = elv("option", null, tmp_f[1]);
      opt.value = tmp_f[0];
      sel.appendChild(opt);
    });
    sel.value = sst.key;
    sel.onchange = () => {
      sst.key = sel.value;
      on_change("sort");
    };
    frow.appendChild(sel);
    var dir = elv("button", "qfdir" + (sst.dir < 0 ? " qfdown" : ""), sst.dir > 0 ? "Asc" : "Desc");
    dir.title = "Toggle sort direction — ascending or descending";
    dir.onclick = () => {
      sst.dir = sst.dir > 0 ? -1 : 1;
      on_change("sort");
    };
    frow.appendChild(dir);
  }
  wrap.appendChild(frow);
  return wrap;
}

function qf_refocus(scope) {
  if (typeof document == "undefined") return;
  var inp = document.querySelector('input[data-qf="' + scope + '"]');
  if (!inp) return;
  inp.focus();
  var end = inp.value.length;
  try {
    inp.setSelectionRange(end, end);
  } catch (err) {}
}

function qpage_reset(key) {
  UI.qpage[key] = 0;
}

function qpage_cur(key) {
  return UI.qpage[key] || 0;
}

function qpage_size(key, per) {
  return per;
}

function qpage_start(key, per) {
  return qpage_cur(key) * per;
}

function qpage_more(key) {
  UI.qpage[key] = (UI.qpage[key] || 0) + 1;
}

function qpage_fit(key, holder, fill_fn, min_per, max_per) {
  var per = qpage_size(key, min_per);
  fill_fn(per);
  var list_el = holder.querySelector(".listfill");
  if (!list_el) return;
  var avail = list_el.clientHeight;
  if (avail < 60) return;
  var first = list_el.firstElementChild;
  if (!first) return;
  var row_h = first.offsetHeight;
  if (row_h < 14) return;
  var fit = Math.floor((avail + 7) / (row_h + 7));
  if (fit < min_per) fit = min_per;
  if (fit > max_per) fit = max_per;
  if (fit != per) fill_fn(fit);
}

function expand_nav(body, shown, total, key, per, on_more, foot) {
  var pages = Math.max(1, Math.ceil(total / per));
  var cur = qpage_cur(key);
  if (cur >= pages) cur = pages - 1;
  UI.qpage[key] = cur;
  var nav_cls = "pagenav";
  if (foot) nav_cls = "pagenav pagefoot";
  if (pages <= 1) {
    if (total > 0) body.appendChild(elv("div", "mini pagenote", total + " item" + (total == 1 ? "" : "s")));
    return;
  }
  var nav = elv("div", nav_cls);
  var prev = elv("button", null, "Prev");
  prev.disabled = cur <= 0;
  prev.onclick = () => {
    UI.qpage[key] = cur - 1;
    on_more();
  };
  nav.appendChild(prev);
  nav.appendChild(elv("span", "mini", "Page " + (cur + 1) + "/" + pages + " · " + total + " items"));
  var next = elv("button", null, "Next");
  next.disabled = cur >= pages - 1;
  next.onclick = () => {
    UI.qpage[key] = cur + 1;
    on_more();
  };
  nav.appendChild(next);
  body.appendChild(nav);
}

function list_scroll_capture(root) {
  var map = {};
  if (typeof document == "undefined" || !root || !root.querySelectorAll) return map;
  root.querySelectorAll(".listfill").forEach((col, idx) => {
    if (col.scrollTop) map["c" + idx] = col.scrollTop;
  });
  return map;
}

function list_scroll_restore(root, map) {
  if (typeof document == "undefined" || !root || !root.querySelectorAll) return;
  root.querySelectorAll(".listfill").forEach((col, idx) => {
    var val = map["c" + idx];
    if (val) col.scrollTop = val;
  });
}

function container_mode_at(wx, wy) {
  var tmp_o = obj_at(wx, wy);
  if (tmp_o && tmp_o.k == "chest") return "chest";
  var ch = tile_at(wx, wy);
  if (ch == "c") return "campfire";
  return "ground";
}

function container_open(wx, wy, mode) {
  if (!STATE || STATE.phase != "play") return;
  UI.cont_state = { wx: wx, wy: wy, mode: mode || container_mode_at(wx, wy) };
  qpage_reset("cont_side");
  qpage_reset("cont_bag");
  var body = elv("div", "tradebody contbody");
  container_fill(body);
  modal(container_label_at(wx, wy) + " items", body, [{ t: "Leave", pri: 1 }], null, null, "sheet");
  container_fill(body);
}

function container_refresh() {
  var body = document.querySelector(".contbody");
  if (body) container_fill(body);
}

function cont_row(cv, it, btn_lbl, enabled, on_btn, on_inspect) {
  var li = elv("div", "li itrow invrow");
  var r2 = elv("div", "row invline");
  r2.appendChild(item_icon_el(it, 15));
  var nm = elv("span", "nm itname", it.name + (it.n > 1 ? " x" + it.n : ""));
  nm.style.color = item_rar_col(it);
  r2.appendChild(nm);
  r2.appendChild(elv("span", "sp"));
  var meta = item_stats(it);
  if (it.kind == "ammo") meta = "x" + (it.n || 0) + " ammo";
  if (meta) r2.appendChild(elv("span", "mini itmeta", meta));
  r2.appendChild(elv("span", "itw", fmt_kg3(item_mass(it).kg)));
  var pb = elv("button", null, btn_lbl);
  pb.disabled = !enabled;
  pb.onclick = (ev) => {
    ev.stopPropagation();
    on_btn();
  };
  r2.appendChild(pb);
  li.appendChild(r2);
  li.onclick = (ev) => {
    if (ev.target.closest("button")) return;
    on_inspect();
  };
  tip_bind(li, () => {
    var txt = it.name + (it.n > 1 ? " x" + it.n : "");
    if (item_stats(it)) txt += " — " + item_stats(it);
    txt += " · " + fmt_kg3(item_mass(it).kg);
    if (desc_item(it)) txt += "\n" + desc_item(it);
    return txt;
  });
  cv.appendChild(li);
}

function container_fill(body) {
  if (!UI.cont_state) return;
  var st = UI.cont_state;
  var wx = st.wx,
    wy = st.wy;
  var hero_ent = hero();
  var keep = list_scroll_capture(body);
  body.innerHTML = "";
  var head = elv("div", "mini tradegold", container_label_at(wx, wy) + " at " + coords_text(wx, wy) + " — take and put items freely; nothing is bought or sold here.");
  body.appendChild(head);
  body.appendChild(
    qf_bar("cont", (src) => {
      qpage_reset("cont_side");
      qpage_reset("cont_bag");
      container_fill(body);
      if (src == "search") qf_refocus("cont");
    }, {
      sorts: [
        ["name", "Name"],
        ["price", "Price"],
        ["kg", "Weight"],
      ],
    }),
  );
  var cols = elv("div", "tradecols");
  var left = elv("div", "tradeinv");
  var right = elv("div", "tradeinv");
  cols.appendChild(left);
  cols.appendChild(right);
  body.appendChild(cols);
  var fq = qf_state("cont");
  var sst = qsort_state("cont", "name");
  var cont_cmp = (tmp_a, tmp_b) => {
    if (sst.key == "price") return (tmp_a.price || 0) - (tmp_b.price || 0);
    if (sst.key == "kg") return item_mass(tmp_a).kg - item_mass(tmp_b).kg;
    return String(tmp_a.name || "").localeCompare(String(tmp_b.name || ""));
  };
  var side_items = [];
  if (st.mode == "chest") {
    container_chest_items(wx, wy).forEach((it) => {
      if (qf_match(it, fq)) side_items.push({ kind: "chest", it: it });
    });
  } else {
    container_ground_piles(wx, wy).forEach((pile) => {
      if (pile.kind == "gold") {
        side_items.push({ kind: "gold", pile: pile });
        return;
      }
      if (pile.it && qf_match(pile.it, fq)) side_items.push({ kind: pile.kind, pile: pile, it: pile.it });
    });
  }
  side_items = qsort_wrap(side_items, "cont", (row_a, row_b) => cont_cmp(row_a.it || row_a.pile || {}, row_b.it || row_b.pile || {}));
  left.appendChild(elv("h3", "sh", st.mode == "chest" ? "Stored in the chest" : "Lying here"));
  if (!side_items.length)
    left.appendChild(elv("div", "mini", st.mode == "chest" ? "The chest is empty." : "Nothing lies on this tile."));
  var left_hold = elv("div", "colfill");
  left.appendChild(left_hold);
  var bag_items = [];
  hero_ent.bag.forEach((it) => {
    if (qf_match(it, fq)) bag_items.push(it);
  });
  bag_items = qsort_wrap(bag_items, "cont", cont_cmp);
  right.appendChild(elv("h3", "sh", "Your pack — put one per tap"));
  if (!bag_items.length) right.appendChild(elv("div", "mini", "Your pack is empty."));
  var right_hold = elv("div", "colfill");
  right.appendChild(right_hold);
  qpage_fit("cont_side", left_hold, (per_side) => cont_side_rows(left_hold, side_items, per_side, st, wx, wy, body), 3, 30);
  qpage_fit("cont_bag", right_hold, (per_bag) => cont_bag_rows(right_hold, bag_items, per_bag, st, wx, wy, body, hero_ent), 3, 30);
  list_scroll_restore(body, keep);
  if (st.mode == "chest") {
    var caps = carry_caps(hero_ent);
    body.appendChild(elv("div", "mini", "You carry " + fmt_kg(bag_weight(hero_ent)) + " of " + fmt_kg(caps.w) + " — the chest holds the rest of your hoard."));
  }
}

function cont_side_rows(holder, side_items, per_side, st, wx, wy, body) {
  holder.innerHTML = "";
  var box = elv("div", "listfill");
  holder.appendChild(box);
  side_items.slice(qpage_start("cont_side", per_side), qpage_start("cont_side", per_side) + per_side).forEach((row) => {
    if (row.kind == "gold") {
      var li = elv("div", "li itrow invrow coinrow");
      var r2 = elv("div", "row invline");
      r2.appendChild(icon_el("gold", 15, "var(--gold)"));
      r2.appendChild(elv("span", "nm itname", "Gold"));
      r2.appendChild(elv("span", "sp"));
      r2.appendChild(elv("span", "mini itmeta", row.pile.n + " coins"));
      var pb = elv("button", null, "Take");
      pb.onclick = (ev) => {
        ev.stopPropagation();
        container_take_ground(wx, wy, row.pile);
        container_fill(body);
        refresh();
      };
      r2.appendChild(pb);
      li.appendChild(r2);
      box.appendChild(li);
      return;
    }
    cont_row(box, row.it, "Take", true, () => {
      if (st.mode == "chest") container_take_chest(wx, wy, row.it);
      else container_take_ground(wx, wy, row.pile);
      container_fill(body);
      refresh();
    }, () => {
      notify(row.it.name + " — tap Take to pick it up.");
    });
  });
  expand_nav(holder, Math.min(per_side, side_items.length), side_items.length, "cont_side", per_side, () => container_fill(body), true);
}

function cont_bag_rows(holder, bag_items, per_bag, st, wx, wy, body, hero_ent) {
  holder.innerHTML = "";
  var box = elv("div", "listfill");
  holder.appendChild(box);
  bag_items.slice(qpage_start("cont_bag", per_bag), qpage_start("cont_bag", per_bag) + per_bag).forEach((it) => {
    var live_idx = () => hero_ent.bag.indexOf(it);
    var is_raw = !!it.raw;
    if (is_raw && st.mode == "campfire") {
      var cr = elv("div", "li itrow invrow");
      var cr2 = elv("div", "row invline");
      cr2.appendChild(item_icon_el(it, 15));
      var cnm = elv("span", "nm itname", it.name + (it.n > 1 ? " x" + it.n : ""));
      cnm.style.color = item_rar_col(it);
      cr2.appendChild(cnm);
      cr2.appendChild(elv("span", "sp"));
      var cb = elv("button", "pri", "Cook");
      cb.onclick = (ev) => {
        ev.stopPropagation();
        cook_bag_item(live_idx());
        container_fill(body);
      };
      cr2.appendChild(cb);
      var pt = elv("button", null, "Put");
      pt.onclick = (ev) => {
        ev.stopPropagation();
        container_put_ground(wx, wy, live_idx(), 1);
        container_fill(body);
        refresh();
      };
      cr2.appendChild(pt);
      cr.appendChild(cr2);
      box.appendChild(cr);
      return;
    }
    cont_row(box, it, "Put", true, () => {
      var live = live_idx();
      if (live < 0) return;
      if (st.mode == "chest") container_put_chest(wx, wy, live);
      else container_put_ground(wx, wy, live, 1);
      container_fill(body);
      refresh();
    }, () => {
      var live = live_idx();
      if (live >= 0) item_menu(live);
    });
  });
  expand_nav(holder, Math.min(per_bag, bag_items.length), bag_items.length, "cont_bag", per_bag, () => container_fill(body), true);
}

UI.qf = {};
UI.qpage = {};
UI.qsort = {};
UI.cont_state = null;
