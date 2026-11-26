var GAIN_RAR_COL = ["#d9dde4", "#d9dde4", "#8fe0a8", "#7aa7ff", "#c9a3ff"];
var BACKUP_SLOTS = ["hand_b1", "hand_b2"];

function bag_last() {
  return hero().bag[hero().bag.length - 1];
}

function fx_gain_item(it) {
  if (typeof fx_gain != "function") return;
  var hero_ent = hero();
  if (!hero_ent || !hero_ent.pos) return;
  var col = GAIN_RAR_COL[it && it.rar ? it.rar : 1] || "#d9dde4";
  fx_gain(hero_ent.pos.x, hero_ent.pos.y, item_icon(it), col);
}

function add_item(it) {
  var hero_ent = hero();
  var tmp_m = item_mass(it);
  var caps = carry_caps(hero_ent);
  if (bag_weight(hero_ent) + tmp_m.kg > caps.w_over * 1.5 + 1e-6) {
    log("Far too heavy to lift at all — nothing short of a crane helps here.", "warn");
    return false;
  }
  bag_add(hero_ent, it);
  fx_gain_item(it);
  if (hero_ent.bag.length >= 10) ach_earn("cart");
  return true;
}

function take_ground(tmp_g, limit_mul) {
  var hero_ent = hero(),
    caps = carry_caps(hero_ent);
  if (tmp_g.kind == "gold") {
    var room_w = caps.w * limit_mul - bag_weight(hero_ent);
    var take = clamp(Math.floor(room_w / GOLD_KG), 0, tmp_g.n);
    if (take <= 0) {
      log("Too heavy to pick up more gold.", "warn");
      return 0;
    }
    hero_ent.gold += take;
    tmp_g.n -= take;
    if (tmp_g.n <= 0) {
      WORLD.ground = WORLD.ground.filter((wx) => wx !== tmp_g);
      ground_cache_bump(tmp_g.x, tmp_g.y);
    }
    log("Player picked up " + numx(take) + " gold.", "good");
    AUD.play("coin");
    if (typeof fx_gain == "function") fx_gain(hero_ent.pos.x, hero_ent.pos.y, "coinpile", "#ffd76b");
    return take;
  }
  if (tmp_g.kind != "item" && tmp_g.kind != "plant") return 0;
  var tmp_m = item_mass(tmp_g.it);
  var caps2 = carry_caps(hero_ent);
  if (bag_weight(hero_ent) + tmp_m.kg > caps2.w_over * 1.5 + 1e-6) {
    log("Too heavy to lift " + itx(tmp_g.it.name) + " at all.", "warn");
    return 0;
  }
  bag_add(hero_ent, tmp_g.it);
  WORLD.ground = WORLD.ground.filter((wx) => wx !== tmp_g);
  ground_cache_bump(tmp_g.x, tmp_g.y);
  fx_gain_item(tmp_g.it);
  log("Player picked up item: " + itx(tmp_g.it.name) + ".", "good");
  AUD.play("pickup");
  if (hero_ent.bag.length >= 10) ach_earn("cart");
  return 1;
}

function auto_pickup() {
  var hero_ent = hero();
  var caps = carry_caps(hero_ent);
  if (bag_weight(hero_ent) > caps.w + 1e-6) return;
  var piles = WORLD.ground.filter(
    (tmp_g) =>
      tmp_g.x == hero_ent.pos.x &&
      tmp_g.y == hero_ent.pos.y &&
      (tmp_g.kind == "gold" || tmp_g.kind == "item" || tmp_g.kind == "plant"),
  );
  if (!piles.length) return;
  var took = 0;
  piles.forEach((tmp_g) => {
    took += take_ground(tmp_g, 1);
  });
  if (took) {
    ach_count();
    var left = WORLD.ground.filter(
      (g2) => g2.x == hero_ent.pos.x && g2.y == hero_ent.pos.y,
    ).length;
    if (left) log("Some items remain on this tile — press Get again to overload.", "sys");
  }
}

function pickup() {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  var hero_ent = hero();
  var tmp_g = ground_at(hero_ent.pos.x, hero_ent.pos.y);
  if (!tmp_g) tmp_g = ground_near(hero_ent.pos.x, hero_ent.pos.y, 1);
  if (!tmp_g) {
    log("Pickup failed: no object on or next to your tile.");
    return false;
  }
  return ground_take_any(tmp_g, 2);
}

function ground_take_any(tmp_g, limit_mul) {
  if (tmp_g.kind == "chest") {
    if (!add_item(tmp_g.it)) return false;
    log("Player opened chest. Item stored: " + itx(tmp_g.it.name) + ".", "good");
    AUD.play("pickup");
    if (tmp_g.goal) goal_done();
    WORLD.ground = WORLD.ground.filter((wx) => wx !== tmp_g);
    ach_count();
    return true;
  }
  var got = take_ground(tmp_g, limit_mul);
  if (!got) return false;
  ach_count();
  var hero_ent = hero();
  var tmp_w = bag_weight(hero_ent),
    caps = carry_caps(hero_ent);
  if (tmp_w > caps.w_over) log("Player is overloaded: " + fmt_kg(tmp_w) + " of " + fmt_kg(caps.w) + " — too weighed down to move until some of this is dropped.", "warn");
  else if (tmp_w > caps.w) log("Player is overloaded: " + fmt_kg(tmp_w) + " of " + fmt_kg(caps.w) + " — movement slows.", "warn");
  return true;
}

function pickup_at(wx, wy) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  var hero_ent = hero();
  if (dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y) > 1) return false;
  var tmp_g = ground_at(wx, wy);
  if (!tmp_g) return false;
  return ground_take_any(tmp_g, 2);
}

function ground_near(wx, wy, tmp_r) {
  var best = null,
    bd = 99;
  for (var dy = -tmp_r; dy <= tmp_r; dy++)
    for (var dx = -tmp_r; dx <= tmp_r; dx++) {
      if (!dx && !dy) continue;
      var tmp_g = ground_at(wx + dx, wy + dy);
      if (!tmp_g) continue;
      var d2 = dist(wx + dx, wy + dy, wx, wy);
      if (d2 < bd) {
        bd = d2;
        best = tmp_g;
      }
    }
  return best;
}

function search_limit_hit(wx, wy) {
  if (!wx && !wy) return false;
  var key = extra_obj_key(wx, wy);
  return !!(STATE.searched && STATE.searched[key]);
}

function search_mark(wx, wy) {
  if (!wx && !wy) return;
  STATE.searched = STATE.searched || {};
  STATE.searched[extra_obj_key(wx, wy)] = 1;
}

function search_surge(wx, wy, kind) {
  var chance_p = 0.3;
  if (kind == "lair") chance_p = 0.45;
  if (!chance(chance_p)) return;
  var count_n = roll(1, 2);
  for (var idx = 0; idx < count_n; idx++) {
    var mob_ent = gen_mob(danger_at(wx, wy) + 1, false);
    spawn_near(mob_ent);
  }
  log("Something was guarding this place — it noticed you.", "bad");
}

function do_find(wx, wy, kind) {
  if (search_limit_hit(wx, wy)) {
    log("You already turned this place over — nothing left to find here.", "sys");
    return false;
  }
  var hero_ent = hero(),
    tmp_f = pick(DATA.finds);
  search_mark(wx, wy);
  search_surge(wx, wy, kind);
  AUD.play("search", 0.6, 1);
  if (tmp_f.indexOf("pouch") >= 0 || tmp_f.indexOf("cart") >= 0) {
    var roll_val = roll(6, 18) + STATE.act * 4;
    hero_ent.gold += roll_val;
    log("Search result: " + tmp_f + ". Player gained " + roll_val + " gold.", "good");
  } else if (tmp_f.indexOf("herb") >= 0 || tmp_f.indexOf("mushroom") >= 0) {
    if (add_item(gen_item(1, "use")))
      log("Search result: " + tmp_f + ". Item stored: " + bag_last().name + ".", "good");
  } else if (
    tmp_f.indexOf("chest") >= 0 ||
    tmp_f.indexOf("cache") >= 0 ||
    tmp_f.indexOf("pack") >= 0
  ) {
    if (add_item(gen_item(STATE.act + roll(0, 1))))
      log(
        "Search result: " + tmp_f + ". Item stored: " + bag_last().name + ".",
        "good",
      );
  } else {
    var it = gen_item(STATE.act);
    if (add_item(it))
      log("Search result: " + tmp_f + ". Item stored: " + it.name + ".", "good");
  }
  ach_count();
}

function backup_slot_label(slot) {
  if (slot == "hand_b1") return "Side carry (left)";
  return "Side carry (right)";
}

function slot_label_long(slot) {
  if (BACKUP_SLOTS.indexOf(slot) >= 0) return backup_slot_label(slot);
  return slot_label(slot);
}

function backup_fits(it) {
  return !!it && item_slot(it) == "hand";
}

function gear_slot_fits(it, slot) {
  if (BACKUP_SLOTS.indexOf(slot) >= 0) return backup_fits(it);
  return slot_fits(it, slot);
}

function gear_clamp_vitals(hero_ent) {
  var derived = calc_derived(hero_ent);
  if (hero_ent.hp > derived.hp_max) set_hp(derived.hp_max);
  if (hero_ent.mp > derived.mp_max) hero_ent.mp = derived.mp_max;
}

function gear_move_slot(from_slot, to_slot) {
  var hero_ent = hero();
  var it = hero_ent.gear[from_slot];
  if (!it || !to_slot || from_slot == to_slot) return false;
  if (!gear_slot_fits(it, to_slot)) {
    notify(slot_label_long(to_slot) + " does not fit " + itx(it.name) + ".");
    return false;
  }
  var old = hero_ent.gear[to_slot] || null;
  hero_ent.gear[to_slot] = it;
  if (old) hero_ent.gear[from_slot] = old;
  else delete hero_ent.gear[from_slot];
  gear_clamp_vitals(hero_ent);
  log("You shift gear: " + itx(it.name) + " -> " + slot_label_long(to_slot) + ".", "sys");
  refresh();
  return true;
}

function backup_free_slot(hero_ent) {
  var open = null;
  BACKUP_SLOTS.forEach((slot) => {
    if (!open && !hero_ent.gear[slot]) open = slot;
  });
  return open;
}

function stow_backup(hero_ent, it, slot) {
  if (!it || !backup_fits(it)) {
    notify("Only hand weapons can be carried as backup.");
    return false;
  }
  var target = slot || backup_free_slot(hero_ent);
  if (!target) {
    notify("Both backup slots are full — swap or drop first.");
    return false;
  }
  var bag_i = hero_ent.bag.indexOf(it);
  if (bag_i < 0) {
    notify("That item is gone.");
    return false;
  }
  var old = hero_ent.gear[target] || null;
  hero_ent.bag.splice(bag_i, 1);
  hero_ent.gear[target] = it;
  if (old) hero_ent.bag.push(old);
  log("You sling " + itx(it.name) + " — " + slot_label_long(target) + ".", "sys");
  refresh();
  return true;
}

function swap_hand_backup(hand_slot, backup_slot) {
  var hero_ent = hero();
  var b_it = hero_ent.gear[backup_slot];
  if (!b_it) return false;
  var hand_it = hero_ent.gear[hand_slot] || null;
  hero_ent.gear[hand_slot] = b_it;
  if (hand_it) hero_ent.gear[backup_slot] = hand_it;
  else delete hero_ent.gear[backup_slot];
  gear_clamp_vitals(hero_ent);
  var line = "You draw " + itx(b_it.name) + " from your " + backup_slot_label(backup_slot).toLowerCase();
  if (hand_it) line += " and stow " + itx(hand_it.name) + ".";
  else line += ".";
  log(line, "good");
  refresh();
  return true;
}

function npc_craft(npc_ent) {
  if (!npc_ent || !npc_ent.stock || !STATE) return 0;
  var made = 0;
  var out = [];
  npc_ent.stock.forEach((it) => {
    if (it && it.raw && it.cook_n && (it.n || 1) > 0 && !it.sold_t && typeof gen_cooked_meat == "function") {
      var count = it.cook_n;
      for (var idx = 0; idx < count; idx++) {
        var cooked = gen_cooked_meat();
        cooked.cd = it.cd || 0;
        cooked.n0 = 1;
        out.push(cooked);
      }
      made += count;
      return;
    }
    out.push(it);
  });
  if (made) npc_ent.stock = out;
  if (job_of(npc_ent) == "smith" && typeof gen_item == "function" && (!npc_ent.craft_t || STATE.turn >= npc_ent.craft_t)) {
    var has_wpn = false;
    npc_ent.stock.forEach((it) => {
      if (it && it.kind == "weapon" && (!it.sold_t || (it.n || 0) > 0)) has_wpn = true;
    });
    if (!has_wpn) {
      var forged = gen_item(STATE.act, "weapon");
      forged.cd = STOCK_RESTOCK[forged.rar || 1] || STOCK_RESTOCK[1];
      forged.n0 = forged.n || 1;
      npc_ent.stock.push(forged);
      npc_ent.craft_t = STATE.turn + 720;
      made++;
    }
  }
  return made;
}
