var TRADE_SORTS = [
  ["name", "Name"],
  ["price", "Price"],
  ["weight", "Weight"],
  ["type", "Type"],
];
var TRADE_LIVE = null;

function trade_npc_gold(npc) {
  if (npc.gold == null) npc.gold = Math.round(10 + rnd() * 40 + (npc.act || 1) * 6);
  return npc.gold;
}

function trade_stock_live(npc) {
  var out = [];
  if (npc.stock && npc.stock.length)
    npc.stock.forEach((wx) => {
      if (wx.sold_t && STATE.turn < wx.sold_t) return;
      out.push(wx);
    });
  return out;
}

function trade_sellable(npc) {
  var wares = [];
  if (npc.stock && npc.stock.length) wares = wares.concat(trade_stock_live(npc));
  if (npc.role != "merch" && npc.role != "grocer" && npc.inv && npc.inv.length) wares = wares.concat(npc.inv);
  if (!npc.stock && npc.inv) return npc.inv;
  return wares;
}

function trade_price_buy(it) {
  return Math.max(1, Math.round((it.price || 0) * eff_price()));
}

function trade_price_sell(it) {
  return Math.max(1, Math.round((it.price || 0) * 0.5 * (1 + tree_rank(hero(), "app1") * 0.1) * eff_price()));
}

function trade_type_txt(it) {
  var tmp_s = item_slot(it);
  if (tmp_s) return tmp_s;
  return it.kind || "";
}

function trade_match(it) {
  return qf_match(it, qf_state("trade"));
}

function trade_cmp(tmp_a, tmp_b) {
  var tmp_s = qsort_state("trade", "name").key;
  if (tmp_s == "price") return (tmp_a.price || 0) - (tmp_b.price || 0);
  if (tmp_s == "weight") return item_mass(tmp_a).kg - item_mass(tmp_b).kg;
  if (tmp_s == "type") {
    var by_type = trade_type_txt(tmp_a).localeCompare(trade_type_txt(tmp_b));
    if (by_type != 0) return by_type;
  }
  return tmp_a.name.localeCompare(tmp_b.name);
}

function trade_bag_sig() {
  var out = [];
  hero().bag.forEach((wx) => out.push(wx.id + ":" + (wx.n || 1)));
  return out.join("|");
}

function trade_meta_txt(it) {
  var tmp_m = item_mass(it);
  var txt = fmt_kg3(tmp_m.kg);
  if ((it.n || 1) > 1) txt += " (" + fmt_kg3(tmp_m.kg / (it.n || 1)) + " each)";
  if (item_stats(it)) txt += " · " + item_stats(it);
  return txt;
}

function trade_row(cv, it, price_txt, can_afford, on_pick, on_inspect) {
  var li = elv("div", "li itrow invrow");
  var r2 = elv("div", "row invline");
  r2.appendChild(item_icon_el(it, 15));
  var nm = elv("span", "nm itname", it.name + (it.n > 1 ? " x" + it.n : ""));
  nm.style.color = item_rar_col(it);
  r2.appendChild(nm);
  r2.appendChild(elv("span", "sp"));
  r2.appendChild(elv("span", "mini itmeta", trade_meta_txt(it)));
  var pb = elv("button", null, price_txt);
  pb.classList.add("goldtxt");
  pb.disabled = !can_afford;
  pb.onclick = (ev) => {
    ev.stopPropagation();
    on_pick();
  };
  r2.appendChild(pb);
  li.appendChild(r2);
  li.title = "";
  li.onclick = (ev) => {
    if (ev.target.closest("button")) return;
    on_inspect();
  };
  tip_bind(li, () => {
    var txt = it.name + (it.n > 1 ? " x" + it.n : "");
    txt += " · " + fmt_kg3(item_mass(it).kg);
    if (item_stats(it)) txt += " — " + item_stats(it);
    if (desc_item(it)) txt += "\n" + desc_item(it);
    txt += "\nTap the row to inspect and buy in bulk; tap the price to trade one at a time.";
    return txt;
  });
  cv.appendChild(li);
}

function trade_gold_line(label_txt, val) {
  var wrap = elv("div", "mini tradegold");
  wrap.appendChild(document.createTextNode(label_txt));
  wrap.appendChild(elv("b", "goldtxt", String(val)));
  return wrap;
}

function trade_ctrl_row(body, npc) {
  body.appendChild(
    qf_bar("trade", (src) => {
      qpage_reset("trade_sell");
      qpage_reset("trade_buy");
      trade_fill(body, npc);
      if (src == "search") qf_refocus("trade");
    }, { sorts: TRADE_SORTS }),
  );
}

function trade_side_fill(col, list, body, npc, side) {
  var hero_ent = hero();
  var key = side == "sell" ? "trade_sell" : "trade_buy";
  var head_txt = "";
  var empty_txt = "";
  if (side == "sell") {
    head_txt = "Your pack — sell (1 per tap)";
    empty_txt = "Your pack is empty.";
    if (hero_ent.bag.length) empty_txt = "No item matches this filter.";
  } else {
    head_txt =
      (npc.role == "merch" || npc.role == "grocer" ? npc.name + "'s stock" : npc.name + " offers") +
      " — tap price for 1, tap row for bulk";
    empty_txt = "Nothing to buy here. Sold-out wares restock over time.";
    if (trade_sellable(npc).length) empty_txt = "No item matches this filter.";
  }
  col.appendChild(elv("h3", "sh", head_txt));
  if (!list.length) col.appendChild(elv("div", "mini", empty_txt));
  var holder = elv("div", "colfill");
  col.appendChild(holder);
  qpage_fit(key, holder, (per) => trade_side_rows(holder, list, per, body, npc, side, hero_ent), 3, 30);
}

function trade_side_rows(holder, list, per, body, npc, side, hero_ent) {
  var key = side == "sell" ? "trade_sell" : "trade_buy";
  holder.innerHTML = "";
  var box = elv("div", "listfill");
  holder.appendChild(box);
  var p_start = qpage_start(key, per);
  var shown = Math.min(per, Math.max(0, list.length - p_start));
  list.slice(p_start, p_start + per).forEach((it) => {
    if (side == "sell") {
      var price = trade_price_sell(it);
      trade_row(
        box,
        it,
        "+" + price + "g",
        trade_npc_gold(npc) >= price,
        () => {
          var live = hero_ent.bag.findIndex((wx) => wx.id == it.id);
          if (live < 0) return;
          if (trade_sell(npc, live)) trade_fill(body, npc);
        },
        () => {
          item_menu(hero_ent.bag.indexOf(it));
        },
      );
    } else {
      var price2 = trade_price_buy(it);
      trade_row(
        box,
        it,
        price2 + "g",
        hero_ent.gold >= price2,
        () => {
          var live_w = trade_sellable(npc);
          var live_it = null;
          live_w.forEach((wx) => {
            if (!live_it && wx.id == it.id) live_it = wx;
          });
          if (!live_it) return;
          if (!trade_buy(npc, live_it)) return;
          trade_fill(body, npc);
        },
        () => {
          trade_item_menu(npc, it, body);
        },
      );
    }
  });
  expand_nav(holder, shown, list.length, key, per, () => trade_fill(body, npc), true);
}

function trade_item_menu(npc, it, body) {
  var price = trade_price_buy(it);
  var head = elv("div", "li");
  var row = elv("div", "row");
  row.appendChild(item_icon_el(it, 18));
  var nm = elv("span", "nm", it.name + (it.n > 1 ? " x" + it.n : ""));
  nm.style.color = item_rar_col(it);
  row.appendChild(nm);
  row.appendChild(elv("span", "sp"));
  row.appendChild(elv("span", "mini", price + "g each"));
  head.appendChild(row);
  var tmp_m = item_mass(it);
  head.appendChild(
    elv(
      "div",
      "ds",
      fmt_kg3(tmp_m.kg) + ((it.n || 1) > 1 ? " (" + fmt_kg3(tmp_m.kg / (it.n || 1)) + " each)" : ""),
    ),
  );
  if (item_stats(it)) head.appendChild(elv("div", "ds", item_stats(it)));
  if (desc_item(it)) head.appendChild(elv("div", "ds", desc_item(it)));
  head.appendChild(
    elv("div", "mini", "Tap the price in the trade list to buy one at a time, or slide how many to buy below."),
  );
  var afford = price > 0 ? Math.floor(hero().gold / price) : 0;
  var max_n = Math.min(it.n || 1, Math.max(afford, 1));
  var bulk = elv("div", "frow");
  var slider = elv("input");
  slider.type = "range";
  slider.min = "1";
  slider.max = String(max_n);
  slider.value = String(max_n);
  var lab = elv("span", "mini", "Buy " + max_n + " — " + max_n * price + "g");
  slider.oninput = () => {
    lab.textContent = "Buy " + slider.value + " — " + +slider.value * price + "g";
  };
  bulk.appendChild(slider);
  bulk.appendChild(lab);
  head.appendChild(bulk);
  var acts = [
    {
      t: "Buy " + max_n + " — " + max_n * price + "g",
      pri: 1,
      fn: () => {
        var ok = trade_buy_many(npc, it, +slider.value);
        if (ok && body && body.parentNode) trade_fill(body, npc);
        return !ok;
      },
    },
    { t: "Close" },
  ];
  modal("Item — " + it.name, head, acts);
}

function trade_fill(body, npc) {
  var keep = trade_scroll_keep(body);
  body.innerHTML = "";
  body.classList.add("tradebody");
  var hero_ent = hero();
  if (npc.role != "merch" && !npc.inv) npc.inv = [];
  npc_stock_stack(npc);
  npc_inv_stack(npc);
  TRADE_LIVE = { body: body, npc: npc, sig: trade_bag_sig() };
  if (!body._trade_hook) {
    body._trade_hook = true;
    body.addEventListener(
      "click",
      (ev) => {
        if (!TRADE_LIVE || TRADE_LIVE.body != body) return;
        if (trade_bag_sig() == TRADE_LIVE.sig) return;
        trade_fill(body, npc);
        ev.stopPropagation();
      },
      true,
    );
  }
  var mrow = elv("div", "trademoney");
  mrow.appendChild(trade_gold_line("Your gold: ", hero_ent.gold));
  mrow.appendChild(trade_gold_line(npc.name + " gold: ", trade_npc_gold(npc)));
  body.appendChild(mrow);
  trade_ctrl_row(body, npc);
  var cols = elv("div", "tradecols");
  var left = elv("div", "tradeinv");
  var right = elv("div", "tradeinv");
  cols.appendChild(left);
  cols.appendChild(right);
  body.appendChild(cols);
  trade_side_fill(left, qsort_wrap(hero_ent.bag.filter(trade_match), "trade", trade_cmp), body, npc, "sell");
  trade_side_fill(right, qsort_wrap(trade_sellable(npc).filter(trade_match), "trade", trade_cmp), body, npc, "buy");
  trade_scroll_restore(body, keep);
}

function trade_scroll_keep(body) {
  return list_scroll_capture(body);
}

function trade_scroll_restore(body, map) {
  list_scroll_restore(body, map);
}

function trade_open(npc) {
  if (!STATE || STATE.phase != "play") return;
  if (stance(npc.fac, "player") < 0) {
    log("Trade failed: " + fac_label(npc.fac) + " " + entx(npc.name) + " will not deal with you.", "warn");
    refresh();
    return;
  }
  qpage_reset("trade_sell");
  qpage_reset("trade_buy");
  var body = elv("div", "tradebody");
  trade_fill(body, npc);
  modal("Trade — " + npc.name, body, [{ t: "Leave", pri: 1 }], null, null, "sheet");
  trade_fill(body, npc);
}

function repair_cost(it) {
  var cond = it.cond == null ? 100 : it.cond;
  return Math.max(2, Math.round(((it.price || 10) * (100 - cond)) / 100 * 0.6));
}

function repairables(hero_ent) {
  var out = [];
  GEAR_SLOTS.forEach((key) => {
    var it = hero_ent.gear[key];
    if (it && it.cond != null && it.cond < 100) out.push({ it: it, slot: key });
  });
  hero_ent.bag.forEach((it) => {
    if (it && it.cond != null && it.cond < 100) out.push({ it: it, slot: null });
  });
  return out;
}

function repair_fill(body, npc) {
  var hero_ent = hero();
  body.innerHTML = "";
  var gold = elv("div", "mini", "");
  gold.appendChild(document.createTextNode("Your gold: "));
  gold.appendChild(elv("b", "goldtxt", String(hero_ent.gold)));
  body.appendChild(gold);
  var list = repairables(hero_ent);
  if (!list.length) {
    body.appendChild(elv("div", "li", "Nothing needs the forge — your gear holds up."));
    return;
  }
  list.forEach((row) => {
    var li = elv("div", "li itrow invrow");
    var r2 = elv("div", "row invline");
    r2.appendChild(item_icon_el(row.it, 15));
    var nm = elv("span", "nm itname", row.it.name + (row.slot ? " (worn)" : ""));
    nm.style.color = item_rar_col(row.it);
    r2.appendChild(nm);
    r2.appendChild(elv("span", "sp"));
    r2.appendChild(elv("span", "mini itmeta", row.it.cond <= 0 ? "broken" : row.it.cond + "%"));
    var cost = repair_cost(row.it);
    var pb = elv("button", null, cost + "g");
    pb.classList.add("goldtxt");
    pb.disabled = hero_ent.gold < cost;
    pb.onclick = () => {
      if (hero_ent.gold < cost) return;
      hero_ent.gold -= cost;
      row.it.cond = 100;
      AUD.play("click");
      log("Repaired: " + itx(row.it.name) + " back to full condition (cost " + cost + " gold).", "good");
      refresh();
      repair_fill(body, npc);
    };
    r2.appendChild(pb);
    li.appendChild(r2);
    body.appendChild(li);
  });
  body.appendChild(
    elv("div", "mini", "Worn gear fights at part strength; broken gear gives nothing. The forge restores condition to 100%."),
  );
}

UI.repair = function (npc) {
  if (!STATE || STATE.phase != "play") return;
  var body = elv("div", "repairbody");
  modal("Repair — " + npc.name, body, [{ t: "Leave", pri: 1 }]);
  repair_fill(body, npc);
};
