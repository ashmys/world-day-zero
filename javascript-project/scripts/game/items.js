var WEAPON_KINDS = [
  "pickaxe",
  "shovel",
  "gauntlet",
  "dagger",
  "sword",
  "blade",
  "spear",
  "staff",
  "bow",
  "sling",
  "hammer",
  "axe",
];
var APPLY_RULES = [
  { key: "dmg", stat: "atk", kind: "weapon", verb: "edges" },
  { key: "hp", stat: "def", kind: "armor", verb: "padding" },
  { key: "mp", stat: "int", kind: "trinket", verb: "attunement" },
  { key: "luk_up", stat: "luk", kind: "any", verb: "charm" },
];

function weapon_item_kind(it) {
  if (!it) return "fist";
  if (it.torch) return "torch";
  var nm = String(it.name || "");
  for (var idx = 0; idx < WEAPON_KINDS.length; idx++) {
    if (nm.indexOf(WEAPON_KINDS[idx]) >= 0) return WEAPON_KINDS[idx];
  }
  if (it.kind == "weapon") return "sword";
  return "fist";
}

function weapon_kind_of(hero_ent) {
  var it = hero_ent && hero_ent.gear && hero_ent.gear.hand_r;
  if (!it) it = hero_ent && hero_ent.gear && hero_ent.gear.hand_l;
  return weapon_item_kind(it);
}

function use_item(idx) {
  if (!STATE || STATE.phase != "play") return;
  var hero_ent = hero(),
    it = hero_ent.bag[idx];
  if (!it) return;
  if (it.kind == "ammo") {
    log(
      itx(it.name) +
        " x" +
        (it.n || 0) +
        ": ammo for ranged weapons. Hold a bow or sling and press Act with a hostile in sight.",
      "sys",
    );
    refresh();
    return;
  }
  if (it.kind == "mat") {
    log(
      itx(it.name) +
        " x" +
        (it.n || 0) +
        ": crafting material. Building and work sites take it straight from your bag.",
      "sys",
    );
    refresh();
    return;
  }
  if (it.kind != "use") {
    var pref = typeof equip_pref_slot == "function" ? equip_pref_slot(hero_ent, it) : null;
    equip_item(hero_ent, it, pref);
    end_turn();
    refresh();
    return;
  }
  var derived = calc_derived(hero_ent);
  if (it.raw) {
    use_raw(idx, it);
    return;
  }
  var used_any = false;
  if (it.hp) used_any = true;
  if (used_any) AUD.play(it.hp > 0 ? "heal" : "eat");
  else if (it.feed || it.hydr) {
    AUD.play(it.hydr && !it.feed ? "drink" : "eat");
  }
  if (it.torch) {
    if (hero_ent.torch_on) {
      hero_ent.torch_on = 0;
      log("You shutter the " + itx(it.name) + ". The light fades.", "sys");
    } else {
      hero_ent.torch_on = 1;
      log(
        "You light the " +
          itx(it.name) +
          ". Warm light pushes back the dark.",
        "good",
      );
    }
    end_turn();
    refresh();
    return;
  }
  if (it.feed > 0 || it.hydr > 0) {
    var was_feed = hero_ent.feed,
      was_hydr = hero_ent.hydr;
    hero_ent.feed = Math.min(100, (hero_ent.feed == null ? 90 : hero_ent.feed) + it.feed);
    hero_ent.hydr = Math.min(100, (hero_ent.hydr == null ? 90 : hero_ent.hydr) + it.hydr);
    log(
      "You " +
        food_verb(it) +
        " " +
        itx(it.name) +
        ". Hunger " +
        Math.round(was_feed) +
        "->" +
        Math.round(hero_ent.feed) +
        ", thirst " +
        Math.round(was_hydr) +
        "->" +
        Math.round(hero_ent.hydr) +
        ".",
      "good",
    );
  }
  if (it.hp) {
    add_hp(it.hp);
    log("Item used: " + itx(it.name) + ". Player HP +" + numx(it.hp) + ".", "good");
    if (it.hp > 0 && typeof cure_ill == "function") cure_ill(hero_ent);
  }
  if (it.mp) {
    hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + it.mp);
    log("Item used: " + itx(it.name) + ". Player MP +" + numx(it.mp) + ".", "good");
  }
  if (it.luk_up) {
    hero_ent.stats.luk += it.luk_up;
    log("Item used: " + itx(it.name) + ". Player LUK +" + numx(it.luk_up) + ".", "good");
  }
  if (it.cure) {
    hero_ent.poison = null;
    log("Item used: " + itx(it.name) + ". Poison removed.", "good");
  }
  if (it.esc) {
    for (var count = 0; count < 40; count++) {
      var nx = hero_ent.pos.x + roll(-6, 6),
        ny = hero_ent.pos.y + roll(-6, 6);
      if (walkable(nx, ny) && !mob_at(nx, ny)) {
        hero_ent.pos = { x: nx, y: ny, z: hero_ent.pos.z || 0 };
        break;
      }
    }
    WORLD.mobs.forEach((mob_ent) => {
      if (dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) < 10) mob_ent.calm = 6;
    });
    fov();
    ensure_chunks();
    log("Item used: " + itx(it.name) + ". Player escaped. Nearby hostiles calmed 6 turns.", "good");
  }
  if (it.dmg) {
    var tgt = adj_mob();
    if (!tgt) {
      log("Item use failed: no hostile adjacent. Item kept. Try Throw instead.", "warn");
      refresh();
      return;
    }
    if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, tgt.x, tgt.y)) {
      log("Item use failed: no clear line to target. Item kept.", "warn");
      refresh();
      return;
    }
    fx_attack(hero_ent.pos.x, hero_ent.pos.y, tgt.x, tgt.y, "shot", "#ffd76b");
    tgt.hp -= it.dmg;
    log(
      "Item thrown: " + it.name + ". " + tgt.name + " takes " + it.dmg + " damage.",
      "good",
    );
    if (tgt.hp <= 0) mob_die(tgt);
  }
  bag_take_one(hero_ent, it);
  end_turn();
  refresh();
}

function use_raw(idx, it) {
  var hero_ent = hero();
  if (cook_spot_near(hero_ent.pos.x, hero_ent.pos.y)) {
    var made = [];
    var count = it.cook_n || 1;
    for (var idx_2 = 0; idx_2 < count; idx_2++) made.push(gen_cooked_meat());
    bag_take_one(hero_ent, it);
    made.forEach((ck) => {
      bag_add(hero_ent, ck);
    });
    log(
      "You cook the " +
        itx(it.name) +
        " over coals. Got " +
        numx(count) +
        " " +
        itx("cooked meat") + ".",
      "good",
    );
    end_turn();
    refresh();
    return;
  }
  hero_ent.feed = Math.min(100, (hero_ent.feed == null ? 90 : hero_ent.feed) + (it.feed || 6));
  hero_ent.hydr = Math.min(100, (hero_ent.hydr == null ? 90 : hero_ent.hydr) + (it.hydr || 0));
  bag_take_one(hero_ent, it);
  log("You choke down raw " + itx(it.name) + ". Hunger " + Math.round(hero_ent.feed) + ".", "warn");
  if (chance(0.45)) {
    hero_ent.poison = { t: 3, d: 2 };
    log("The raw meat was bad — you feel sick (3 turns, 2 dmg/turn). Cook meat on camps, town tiles or floors.", "bad");
  }
  end_turn();
  refresh();
}

function equip_item(hero_ent, it, slot, silent) {
  if (!it || it.kind == "ammo" || it.kind == "coin" || it.kind == "mat") return;
  if (it.kind == "use" && !it.atk) return;
  var target = slot || null;
  if (target && !gear_slot_fits(it, target)) target = null;
  if (!target) {
    if (item_slot(it) == "hand") {
      target = "hand_r";
      if (hero_ent.gear.hand_r && hero_arms(hero_ent) >= 2 && !hero_ent.gear.hand_l)
        target = "hand_l";
    } else {
      target = item_slot(it);
      if (target == "leg") target = hero_ent.gear.leg_l ? "leg_r" : "leg_l";
    }
  }
  if (!target || (GEAR_SLOTS.indexOf(target) < 0 && BACKUP_SLOTS.indexOf(target) < 0)) return;
  var old = hero_ent.gear[target];
  bag_take_one(hero_ent, it);
  if (old) hero_ent.bag.push(old);
  hero_ent.gear[target] = it;
  var derived = calc_derived(hero_ent);
  if (hero_ent.hp > derived.hp_max) set_hp(derived.hp_max);
  if (hero_ent.mp > derived.mp_max) hero_ent.mp = derived.mp_max;
  if (!silent)
    log("Item equipped: " + itx(it.name) + " -> " + slot_label_long(target) + ".", "good");
  refresh();
}

function drop_item(idx, n) {
  var hero_ent = hero(),
    it = hero_ent.bag[idx];
  if (!it) return;
  var stack = it.n || 1;
  var take = clamp(Math.round(n || stack), 1, stack);
  var dropped = it;
  if (take < stack) {
    dropped = clone(it);
    dropped.n = take;
    it.n = stack - take;
    stack_kg(it);
  } else hero_ent.bag.splice(idx, 1);
  WORLD.ground.push({ kind: "item", x: hero_ent.pos.x, y: hero_ent.pos.y, it: dropped });
  log("Item dropped: " + itx(dropped.name) + (take > 1 ? " x" + take : "") + ".");
  refresh();
}

function drop_gold(npc_ent) {
  var hero_ent = hero();
  npc_ent = clamp(Math.round(npc_ent || 0), 0, hero_ent.gold);
  if (npc_ent <= 0) {
    log("Drop failed: not enough gold.", "warn");
    return;
  }
  hero_ent.gold -= npc_ent;
  WORLD.ground.push({ kind: "gold", x: hero_ent.pos.x, y: hero_ent.pos.y, n: npc_ent });
  log("Player dropped " + numx(npc_ent) + " gold on the ground.");
  refresh();
}

function throw_gold(npc_ent, wx, wy) {
  var hero_ent = hero();
  npc_ent = clamp(Math.round(npc_ent || 0), 0, hero_ent.gold);
  if (npc_ent <= 0) {
    log("Throw failed: not enough gold.", "warn");
    refresh();
    return;
  }
  var dist_val = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
  if (dist_val < 1 || dist_val > 4) {
    log("Throw failed: pick a tile within 4 tiles.", "warn");
    refresh();
    return;
  }
  if (!los_clear(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
    log("Throw failed: no clear throwing line.", "warn");
    refresh();
    return;
  }
  hero_ent.gold -= npc_ent;
  fx_attack(hero_ent.pos.x, hero_ent.pos.y, wx, wy, "shot", "#ffd76b");
  var tgt = mob_at(wx, wy);
  if (tgt) {
    var dm = Math.max(1, Math.round(npc_ent / 40));
    tgt.hp -= dm;
    tgt.mark = 8;
    log("Gold thrown: " + numx(npc_ent) + " coins hit " + entx(tgt.name) + " for " + numx(dm) + " damage.", "good");
    if (tgt.hp <= 0) mob_die(tgt);
    WORLD.ground.push({ kind: "gold", x: wx, y: wy, n: npc_ent });
  } else {
    WORLD.ground.push({ kind: "gold", x: wx, y: wy, n: npc_ent });
    log("Gold thrown: " + npc_ent + " coins scatter on the ground.");
  }
  end_turn();
  refresh();
}

function apply_rule(src) {
  for (var idx = 0; idx < APPLY_RULES.length; idx++)
    if (src[APPLY_RULES[idx].key]) return APPLY_RULES[idx];
  return null;
}

function apply_item(src_idx, dst_it) {
  var hero_ent = hero(),
    src = hero_ent.bag[src_idx];
  if (!src || !dst_it) return false;
  if (src.id == dst_it.id) {
    log("Apply failed: cannot apply an item to itself.", "warn");
    return false;
  }
  if (src.kind != "use") {
    log("Apply failed: only usable items can be applied to gear.", "warn");
    return false;
  }
  if (dst_it.kind == "use") {
    log("Apply failed: pick a weapon, armor or trinket as target.", "warn");
    return false;
  }
  var rule = apply_rule(src);
  if (!rule) {
    log("Apply failed: " + src.name + " has no lasting effect.", "warn");
    return false;
  }
  if (rule.kind != "any" && dst_it.kind != rule.kind) {
    log(
      "Apply failed: " + src.name + " must be applied to a " + rule.kind + ".",
      "warn",
    );
    return false;
  }
  if (rule.stat == "luk") {
    dst_it.mods = dst_it.mods || {};
    dst_it.mods.luk = (dst_it.mods.luk || 0) + 1;
  } else if (rule.stat == "int") {
    dst_it.mods = dst_it.mods || {};
    dst_it.mods.int = (dst_it.mods.int || 0) + 1;
  } else if (rule.stat == "atk") {
    dst_it.atk = (dst_it.atk || 0) + 1;
  } else {
    dst_it.def = (dst_it.def || 0) + 1;
  }
  bag_take_one(hero_ent, src);
  log(
    "Item applied: " + src.name + " -> " + dst_it.name + " (" + rule.verb + ", +1 " + rule.stat + ").",
    "good",
  );
  end_turn();
  refresh();
  return true;
}

function throw_at(idx, wx, wy) {
  var hero_ent = hero(),
    it = hero_ent.bag[idx];
  if (!it) return;
  var dist_val = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
  if (dist_val < 1 || dist_val > 4) {
    log("Throw failed: pick a tile within 4 tiles.", "warn");
    refresh();
    return;
  }
  if (!los_clear(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
    log("Throw failed: no clear throwing line.", "warn");
    refresh();
    return;
  }
  bag_take_one(hero_ent, it);
  fx_attack(hero_ent.pos.x, hero_ent.pos.y, wx, wy, "shot", "#ffd76b");
  var tgt = ent_any_at(wx, wy);
  if (tgt) {
    var dm = Math.max(1, it.dmg || 1);
    tgt.hp -= dm;
    tgt.mark = 8;
    taunt_set(tgt, "player", hero_ent.id);
    if (npc_at(tgt.x, tgt.y) === tgt) npc_player_aggro(tgt);
    log(
      "Item thrown: " + it.name + " hits " + tgt.name + " for " + dm + " damage.",
      "good",
    );
    ent_slain(tgt, "player");
  } else {
    if (it.kind != "use") WORLD.ground.push({ kind: "item", x: wx, y: wy, it: it });
    log("Item thrown: " + it.name + " lands on the ground.");
  }
  end_turn();
  refresh();
}

function unequip(slot) {
  var hero_ent = hero(),
    it = hero_ent.gear[slot];
  if (!it) return;
  delete hero_ent.gear[slot];
  hero_ent.bag.push(it);
  log("Item unequipped: " + it.name + ".");
  refresh();
}

function gear_use_verb(it) {
  if (!it) return null;
  if (it.torch) return hero().torch_on ? "Douse" : "Light";
  return null;
}

function use_gear(slot) {
  var hero_ent = hero(),
    it = hero_ent.gear[slot];
  if (!it) return;
  if (it.torch) {
    if (hero_ent.torch_on) {
      hero_ent.torch_on = 0;
      log("You shutter the " + itx(it.name) + ". The light fades.", "sys");
    } else {
      hero_ent.torch_on = 1;
      log("You light the " + itx(it.name) + ". Warm light pushes back the dark.", "good");
    }
    end_turn();
    refresh();
  }
}

function drop_gear(slot) {
  var hero_ent = hero(),
    it = hero_ent.gear[slot];
  if (!it) return;
  delete hero_ent.gear[slot];
  WORLD.ground.push({ kind: "item", x: hero_ent.pos.x, y: hero_ent.pos.y, it: it });
  log("Item dropped: " + itx(it.name) + ".");
  refresh();
}

function trade_buy(npc, it) {
  var hero_ent = hero();
  if (!it) return false;
  var price = Math.max(1, Math.round(it.price * eff_price()));
  if (hero_ent.gold < price) {
    log("Buy failed: you lack gold (price " + price + ").", "warn");
    refresh();
    return false;
  }
  var unit = it;
  if ((it.n || 1) > 1) {
    unit = clone(it);
    unit.n = 1;
    stack_kg(unit);
  }
  if (!add_item(unit)) {
    refresh();
    return false;
  }
  hero_ent.gold -= price;
  npc.gold = Math.max(0, (npc.gold || 0) + price);
  if ((it.n || 1) > 1) {
    it.n--;
    stack_kg(it);
  } else if (it.cd) {
    it.sold_t = STATE.turn + it.cd;
  } else {
    var si = npc.stock ? npc.stock.indexOf(it) : -1;
    if (si >= 0) npc.stock.splice(si, 1);
    var ii = npc.inv ? npc.inv.indexOf(it) : -1;
    if (ii >= 0) npc.inv.splice(ii, 1);
  }
  ACH.counters.buys++;
  log("Item bought: " + itx(unit.name) + ". Cost: " + numx(price) + " gold.", "good");
  ach_count();
  refresh();
  return true;
}

function trade_sell(npc, idx) {
  var hero_ent = hero(),
    it = hero_ent.bag[idx];
  if (!it) return false;
  var price = Math.max(1, Math.round(it.price * 0.5 * (1 + tree_rank(hero_ent, "app1") * 0.1) * eff_price()));
  if ((npc.gold || 0) < price) {
    log("Sell failed: " + entx(npc.name) + " lacks gold (price " + price + ").", "warn");
    refresh();
    return false;
  }
  hero_ent.gold += price;
  npc.gold = Math.max(0, (npc.gold || 0) - price);
  var unit = it;
  if ((it.n || 1) > 1) {
    unit = clone(it);
    unit.n = 1;
    stack_kg(unit);
    it.n--;
    stack_kg(it);
  } else hero_ent.bag.splice(idx, 1);
  if (!npc.inv) npc.inv = [];
  var merged = null;
  npc.inv.forEach((wx) => {
    if (!merged && trade_stackable(wx, unit)) merged = wx;
  });
  if (merged) {
    merged.n = (merged.n || 1) + (unit.n || 1);
    stack_kg(merged);
  } else npc.inv.push(unit);
  log("Item sold: " + itx(unit.name) + ". Gain: " + numx(price) + " gold.", "good");
  refresh();
  return true;
}

function trade_stackable(tmp_a, tmp_b) {
  if (!tmp_a || !tmp_b) return false;
  if (tmp_a.name != tmp_b.name) return false;
  if ((tmp_a.kind || "") != (tmp_b.kind || "")) return false;
  if ((tmp_a.tier || 1) != (tmp_b.tier || 1)) return false;
  if ((tmp_a.rar || 1) != (tmp_b.rar || 1)) return false;
  if ((tmp_a.atk || 0) != (tmp_b.atk || 0)) return false;
  if ((tmp_a.def || 0) != (tmp_b.def || 0)) return false;
  if (!!tmp_a.tool != !!tmp_b.tool) return false;
  return true;
}

function npc_stock_stack(npc_ent) {
  if (!npc_ent || !npc_ent.stock || npc_ent.stock.length < 2) return;
  var out = [];
  npc_ent.stock.forEach((it) => {
    if (!it) return;
    var hit = null;
    out.forEach((wx) => {
      if (!hit && !wx.sold_t && !it.sold_t && trade_stackable(wx, it)) hit = wx;
    });
    if (hit) {
      hit.n = (hit.n || 1) + (it.n || 1);
      hit.n0 = (hit.n0 || 1) + (it.n0 || it.n || 1);
      stack_kg(hit);
    } else out.push(it);
  });
  npc_ent.stock = out;
}

function npc_inv_stack(npc_ent) {
  if (!npc_ent || !npc_ent.inv || npc_ent.inv.length < 2) return;
  var out = [];
  npc_ent.inv.forEach((it) => {
    if (!it) return;
    var hit = null;
    out.forEach((wx) => {
      if (!hit && trade_stackable(wx, it)) hit = wx;
    });
    if (hit) {
      hit.n = (hit.n || 1) + (it.n || 1);
      stack_kg(hit);
    } else out.push(it);
  });
  npc_ent.inv = out;
}

function trade_buy_many(npc, it, count) {
  var bought = 0;
  var want = clamp(Math.round(count || 0), 0, 999);
  for (var idx = 0; idx < want; idx++) {
    var live_it = null;
    if (npc.stock)
      npc.stock.forEach((wx) => {
        if (!live_it && wx.id == it.id && !(wx.sold_t && STATE.turn < wx.sold_t)) live_it = wx;
      });
    if (!live_it && npc.inv)
      npc.inv.forEach((wx) => {
        if (!live_it && wx.id == it.id) live_it = wx;
      });
    if (!live_it) break;
    if (!trade_buy(npc, live_it)) break;
    bought++;
  }
  return bought;
}

function buy_item(npc, idx) {
  var it = npc.stock && npc.stock[idx];
  if (!it) return;
  if (trade_buy(npc, it)) npc.stock.splice(idx, 1);
}

function sell_item(npc, idx) {
  trade_sell(npc, idx);
}
