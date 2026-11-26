var FOOD_MARKET_ROWS = [
  ["ration", 1.2, 6],
  ["water flask", 0.5, 4],
];
var FOOD_MARKET_CAP = 48;
var TOWN_WAGE_CAP = 400;

function stock_use(name, n) {
  var def = null;
  POOLS.items.uses.forEach((wx) => {
    if (!def && wx.n == name) def = wx;
  });
  if (!def) return null;
  var it = {
    id: uid(),
    kind: "use",
    name: def.n,
    tier: 1,
    rar: 1,
    hp: def.hp || 0,
    mp: def.mp || 0,
    dmg: def.dmg || 0,
    esc: def.esc || 0,
    cure: def.cure || 0,
    luk_up: def.luk || 0,
    torch: def.torch || 0,
    feed: def.feed || 0,
    hydr: def.hydr || 0,
    price: def.price,
    n: n || 1,
  };
  if (def.atk) {
    it.atk = def.atk;
    it.slot = "hand";
  }
  item_mass(it);
  stack_kg(it);
  return it;
}

function stock_gear_basic(kind, base, slot, tier) {
  var it = {
    id: uid(),
    kind: kind,
    name: base,
    slot: slot,
    tier: tier,
    rar: 1,
  };
  if (kind == "weapon") {
    var tl = item_tool({ name: base });
    if (tl) {
      it.tool = tl;
      it.atk = Math.max(2, Math.round(1 + tier * 0.6));
    } else {
      it.atk = Math.round(1 + tier * 1.3 + 0.8);
    }
    if (/bow/.test(base)) {
      it.range = 5;
      it.ammo = "arrow";
    }
    if (/sling/.test(base)) {
      it.range = 4;
      it.ammo = "stone";
    }
  }
  if (kind == "armor") it.def = Math.round(1 + tier * 0.9 + 0.6);
  if (kind == "trinket") {
    it.def = 0;
    it.mods = {};
    var stat_pool = ["str", "agi", "int", "vit", "luk"];
    it.mods[stat_pool[hash("tg" + base) % stat_pool.length]] = 1;
  }
  it.price = Math.round((12 + tier * 9) * (1 + (it.rar - 1) * 0.9));
  item_mass(it);
  return it;
}

function stock_has_base(stock, base) {
  for (var idx = 0; idx < stock.length; idx++) {
    var it = stock[idx];
    if (!it) continue;
    if (it.name == base) return true;
    if ((it.rar || 1) <= 1 && String(it.name).indexOf(base) >= 0) return true;
  }
  return false;
}

function stock_has_slot(stock, slot) {
  for (var idx = 0; idx < stock.length; idx++) {
    var it = stock[idx];
    if (!it) continue;
    if (item_slot(it) == slot) return true;
  }
  return false;
}

function smith_stock_guarantee(npc_ent) {
  if (!npc_ent.stock) npc_ent.stock = [];
  var tier = clamp(STATE && STATE.act ? STATE.act : 1, 1, 3);
  var add = [];
  var wpns = POOLS.items.base.weapon;
  for (var wi = 0; wi < wpns.length; wi++) {
    if (stock_has_base(npc_ent.stock, wpns[wi])) continue;
    add.push(stock_gear_basic("weapon", wpns[wi], "hand", tier));
  }
  var slot_keys = Object.keys(POOLS.items.slots);
  for (var si = 0; si < slot_keys.length; si++) {
    var slot = slot_keys[si];
    if (stock_has_slot(npc_ent.stock, slot)) continue;
    var base = POOLS.items.slots[slot][0];
    add.push(stock_gear_basic("armor", base, slot, tier));
  }
  if (!stock_has_slot(npc_ent.stock, "acc")) {
    add.push(stock_gear_basic("trinket", POOLS.items.base.trinket[0], "acc", tier));
  }
  add.forEach((it) => {
    it.rar = it.rar || 1;
    it.cd = STOCK_RESTOCK[it.rar] || STOCK_RESTOCK[1];
    it.n0 = it.n || 1;
    npc_ent.stock.push(it);
  });
  var has_arrows = false;
  npc_ent.stock.forEach((it) => {
    if (it && it.kind == "ammo" && it.name == "arrow") has_arrows = true;
  });
  if (!has_arrows) {
    var arrows = gen_ammo("arrow", 10 + tier * 5);
    arrows.cd = STOCK_RESTOCK[1];
    arrows.n0 = arrows.n;
    npc_ent.stock.push(arrows);
  }
}

function npc_gold_boost(npc_ent) {
  if (!npc_ent || npc_ent.gold_boosted) return;
  npc_ent.gold_boosted = 1;
  var mul = 5;
  if (npc_ent.tn) {
    var bits = String(npc_ent.tn).split("_");
    if (bits.length >= 2) {
      var tmp_sx = parseInt(bits[0], 10);
      var tmp_sy = parseInt(bits[1], 10);
      if (isFinite(tmp_sx) && isFinite(tmp_sy)) mul = 5 + town_tier(tmp_sx, tmp_sy) * 0.75;
    }
  }
  if (npc_ent.job == "merchant" || npc_ent.role == "merch") mul += 2;
  if (npc_ent.gold == null) npc_ent.gold = 10;
  npc_ent.gold = Math.round(npc_ent.gold * mul);
}

function npc_stock_fill(npc_ent) {
  if (!npc_ent) return;
  npc_gold_boost(npc_ent);
  var job = job_of(npc_ent);
  if (job == "smith") smith_stock_guarantee(npc_ent);
  if (npc_ent.stock) return;
  var rows = JOB_STOCKS[job] || JOB_STOCKS._any;
  var out = [];
  for (var idx = 0; idx < rows.length; idx++) {
    var row = rows[idx];
    var it = null;
    if (row[0] == "ammo") it = gen_ammo(row[1], row[2]);
    else if (row[0] == "mat") it = gen_mat(row[1], row[2]);
    else if (row[0] == "wpn") it = gen_item(row[1], "weapon", row[2]);
    else if (row[0] == "arm") it = gen_item(row[1], "armor", row[2]);
    else if (row[0] == "pack") it = gen_item(row[1], "pack");
    else it = stock_use(row[1], row[2]);
    if (!it) continue;
    it.rar = it.rar || 1;
    it.cd = STOCK_RESTOCK[it.rar] || STOCK_RESTOCK[1];
    it.n0 = it.n || 1;
    out.push(it);
  }
  if (out.length) npc_ent.stock = out;
}

function town_tn_prefix(tn) {
  if (!tn) return null;
  var bits = String(tn).split("_");
  if (bits.length < 2 || !isFinite(+bits[0]) || !isFinite(+bits[1])) return null;
  return bits[0] + "_" + bits[1] + "_";
}

function food_market_pop(npc_ent) {
  var prefix = town_tn_prefix(npc_ent.tn);
  if (!prefix) return 0;
  var count = 0;
  WORLD.npcs.forEach((town_ent) => {
    if (town_ent.tn && town_ent.tn.indexOf(prefix) == 0 && town_ent.hp > 0) count++;
  });
  return count;
}

function food_market_row(name, n, ent) {
  var def = null;
  POOLS.items.uses.forEach((wx) => {
    if (!def && wx.n == name) def = wx;
  });
  if (!def) return null;
  var it = {
    id: hash("mkt" + (ent ? ent.id : 0) + name),
    kind: "use",
    name: def.n,
    tier: 1,
    rar: 1,
    hp: def.hp || 0,
    mp: def.mp || 0,
    dmg: def.dmg || 0,
    esc: def.esc || 0,
    cure: def.cure || 0,
    luk_up: def.luk || 0,
    torch: def.torch || 0,
    feed: def.feed || 0,
    hydr: def.hydr || 0,
    price: def.price,
    n: n || 1,
  };
  item_mass(it);
  stack_kg(it);
  return it;
}

function food_market_restock(npc_ent) {
  if (!npc_ent) return;
  if (!npc_ent.stock) npc_ent.stock = [];
  var pop = food_market_pop(npc_ent);
  FOOD_MARKET_ROWS.forEach((row) => {
    var target = Math.min(FOOD_MARKET_CAP, row[2] + Math.ceil(pop * row[1]));
    var row_it = null;
    npc_ent.stock.forEach((it) => {
      if (row_it || !it || it.name != row[0]) return;
      row_it = it;
    });
    if (!row_it) {
      row_it = food_market_row(row[0], target, npc_ent);
      if (!row_it) return;
      row_it.cd = STOCK_RESTOCK[1];
      row_it.n0 = target;
      npc_ent.stock.push(row_it);
      return;
    }
    row_it.n0 = Math.max(row_it.n0 || 1, target);
    row_it.sold_t = 0;
    if ((row_it.n || 0) < target) {
      row_it.n = target;
      stack_kg(row_it);
    }
  });
}

function town_economy_ent(npc_ent) {
  if (!npc_ent || npc_ent.adv) return;
  if (npc_ent.fac != "town" || !npc_ent.tn) return;
  if (npc_ent.hp != null && npc_ent.hp <= 0) return;
  if (npc_ent.child) return;
  var prefix = town_tn_prefix(npc_ent.tn);
  var tier_v = 0;
  if (prefix) {
    var bits = String(npc_ent.tn).split("_");
    tier_v = town_tier(+bits[0], +bits[1]);
  }
  npc_ent.gold = Math.min(TOWN_WAGE_CAP, (npc_ent.gold || 0) + 4 + tier_v * 2);
  if (npc_ent.role == "grocer" || npc_ent.job == "grocer") food_market_restock(npc_ent);
}
