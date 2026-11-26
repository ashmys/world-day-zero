function chunk_towns(tmp_c) {
  var s0 = Math.floor((tmp_c.cx * CS) / TSEC) - 1,
    s1 = Math.floor((tmp_c.cx * CS + CS - 1) / TSEC) + 1;
  var t0 = Math.floor((tmp_c.cy * CS) / TSEC) - 1,
    t1 = Math.floor((tmp_c.cy * CS + CS - 1) / TSEC) + 1;
  for (var sy = t0; sy <= t1; sy++)
    for (var sx = s0; sx <= s1; sx++) {
      if (!has_town(sx, sy)) continue;
      var tmp_p = town_pos(sx, sy);
      var sh1 = town_shape(sx, sy);
      var marg = Math.ceil(sh1.r_max) + 3;
      if (
        tmp_p.x + marg < tmp_c.cx * CS ||
        tmp_p.x - marg >= tmp_c.cx * CS + CS ||
        tmp_p.y + marg < tmp_c.cy * CS ||
        tmp_p.y - marg >= tmp_c.cy * CS + CS
      )
        continue;
      var reg = WORLD.towns.find((tmp_t) => tmp_t.sx == sx && tmp_t.sy == sy);
      if (!reg) {
        var nm = town_name_for(sx, sy, sh1.tier);
        reg = {
          sx: sx,
          sy: sy,
          x: tmp_p.x,
          y: tmp_p.y,
          name: nm,
          tier: sh1.tier,
          label: TOWN_TIERS[sh1.tier].label,
          r: Math.round(sh1.r_max * 10) / 10,
          area: sh1.area,
        };
        reg.beds = town_beds(reg);
        WORLD.towns.push(reg);
        place_town_npcs(tmp_c, reg);
      }
      stamp_town(tmp_c, sx, sy, reg);
    }
}

function town_name_for(sx, sy, tier) {
  var nm = DATA.towns[Math.floor(cell_hash(sx, sy, 74) * DATA.towns.length)];
  if (WORLD.towns.some((tmp_t) => tmp_t.name == nm))
    nm += " " + pick(["Gate", "Cross", "Hollow", "Rise", "Ford", "End"]);
  if (tier >= 2) {
    var pre = ["Grand", "Great", "High", "Old"];
    nm = pre[Math.floor(cell_hash(sx, sy, 76) * pre.length)] + " " + nm;
  }
  return nm;
}

function npc_by_tn(tn) {
  return WORLD.npcs.find((npc_ent) => npc_ent.tn == tn);
}

function town_npc_tick() {
  if (!STATE || !STATE.hero || !WORLD.towns.length) return;
  var hero_ent = hero();
  STATE.dead_tn = STATE.dead_tn || [];
  WORLD.towns.forEach((reg) => {
    if (dist(reg.x, reg.y, hero_ent.pos.x, hero_ent.pos.y) > (reg.r || TOWN_R) + 8) return;
    town_npc_slots(reg).forEach((slot) => {
      if (npc_by_tn(slot.tn)) return;
      if (STATE.dead_tn.indexOf(slot.tn) >= 0) return;
      if (npc_at(slot.x, slot.y)) return;
      if (slot.kind == "villager" && !passable(slot.x, slot.y)) return;
      if (mob_at(slot.x, slot.y)) return;
      var made = town_npc_make(reg, slot);
      add_npc(made);
      town_chest_place(made);
    });
    town_arrival_tick(reg);
    town_birth_tick(reg);
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (!npc_ent.tn || npc_ent.child) return;
    if (npc_ent.fac != "town") return;
    if (npc_ent.adv || npc_ent.role == "raider") return;
    if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > (TOWN_R || 24) + 12) return;
    if (npc_ent.role == "grocer" || npc_ent.job == "grocer") food_market_restock(npc_ent);
    if (npc_ent.chest_key) {
      ent_chest_stow_tick(npc_ent);
      return;
    }
    town_chest_place(npc_ent);
  });
}

function town_resident_house(npc_ent) {
  if (npc_ent.house) return npc_ent.house;
  if (!npc_ent.tn) return null;
  var bits = String(npc_ent.tn).split("_");
  if (bits.length < 2 || !isFinite(+bits[0]) || !isFinite(+bits[1])) return null;
  var reg = WORLD.towns.find((tmp_t) => tmp_t.sx == +bits[0] && tmp_t.sy == +bits[1]);
  if (!reg) return null;
  var spots = town_building_spots(reg.sx, reg.sy, reg.x, reg.y);
  var hit = null;
  if (npc_ent.anchor) {
    spots.forEach((sl) => {
      if (hit) return;
      if (Math.abs(npc_ent.anchor.x - sl.x) <= sl.hw && Math.abs(npc_ent.anchor.y - sl.y) <= sl.hh) hit = sl;
    });
  }
  if (!hit && npc_ent.role) {
    var by_kind = {};
    spots.forEach((sl) => {
      if (!sl.kind) return;
      if (!by_kind[sl.kind]) by_kind[sl.kind] = [];
      by_kind[sl.kind].push(sl);
    });
    hit = town_role_bld(npc_ent.role, by_kind);
  }
  return hit;
}

function town_chest_spot(npc_ent) {
  var house = town_resident_house(npc_ent);
  var in_spots = [];
  var u_spots = [];
  if (house && chunk_ready(npc_ent.x, npc_ent.y)) {
    for (var fy = -house.hh; fy <= house.hh; fy++)
      for (var fx = -house.hw; fx <= house.hw; fx++) {
        var hx = house.x + fx,
          hy = house.y + fy;
        if (!passable(hx, hy)) continue;
        if (ground_at(hx, hy) || mob_at(hx, hy) || npc_at(hx, hy)) continue;
        if (tile_at(hx, hy) == "D") continue;
        var spot_obj = obj_at(hx, hy);
        if (spot_obj) {
          if (spot_obj.k != "chest" || tile_at(hx, hy) != "u") continue;
          if (STATE.town_chests && STATE.town_chests[extra_obj_key(hx, hy)]) continue;
          u_spots.push({ x: hx, y: hy });
          continue;
        }
        in_spots.push({ x: hx, y: hy });
      }
    if (u_spots.length) return u_spots[hash("tc" + npc_ent.id) % u_spots.length];
    if (in_spots.length) return in_spots[hash("tc" + npc_ent.id) % in_spots.length];
  }
  var ox = npc_ent.anchor ? npc_ent.anchor.x : npc_ent.x;
  var oy = npc_ent.anchor ? npc_ent.anchor.y : npc_ent.y;
  var spots = [];
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      var wx = ox + dx,
        wy = oy + dy;
      if (!passable(wx, wy) || obj_at(wx, wy)) continue;
      if (ground_at(wx, wy) || mob_at(wx, wy) || npc_at(wx, wy)) continue;
      if (tile_at(wx, wy) == "D") continue;
      spots.push({ x: wx, y: wy });
    }
  if (!spots.length) return null;
  return spots[hash("tc" + npc_ent.id) % spots.length];
}

function town_chest_fill(npc_ent, key) {
  var loot = [];
  var act_v = npc_ent.act || 1;
  var count = 1 + (hash("cn" + npc_ent.id) % 3);
  for (var idx = 0; idx < count; idx++) {
    var kind_roll = hash("ck" + npc_ent.id + "_" + idx) % 10;
    var made = null;
    if (kind_roll < 4) made = gen_item(act_v, "trinket");
    else if (kind_roll < 7) made = gen_item(act_v, "use");
    else if (kind_roll < 9) made = gen_item(act_v, "armor");
    else made = gen_item(act_v, "weapon");
    if (made) loot.push(made);
  }
  STATE.chest_store[key] = loot;
}

function town_chest_place(npc_ent) {
  if (!STATE || !npc_ent || npc_ent.fac != "town" || npc_ent.child) return;
  if (npc_ent.adv || npc_ent.role == "raider") return;
  STATE.town_chests = STATE.town_chests || {};
  if (npc_ent.chest_key && STATE.town_chests[npc_ent.chest_key]) return;
  if (!npc_ent.chest_key) {
    var owned = false;
    Object.keys(STATE.town_chests).forEach((key) => {
      var rec = STATE.town_chests[key];
      if (rec.owner == npc_ent.id) {
        npc_ent.chest_key = key;
        owned = true;
        return;
      }
      if (npc_ent.tn && rec.tn == npc_ent.tn) owned = true;
    });
    if (owned) return;
  }
  if (!chunk_ready(npc_ent.x, npc_ent.y)) return;
  var spot = town_chest_spot(npc_ent);
  if (!spot) return;
  var key = extra_obj_key(spot.x, spot.y);
  STATE.extra_objs[key] = "chest";
  if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
  if (!STATE.chest_store || !STATE.chest_store[key]) town_chest_fill(npc_ent, key);
  STATE.town_chests[key] = { owner: npc_ent.id, name: npc_ent.name, tn: npc_ent.tn || "" };
  npc_ent.chest_key = key;
  if (typeof REN != "undefined" && REN && REN.tiles_dirty) REN.tiles_dirty(spot.x, spot.y);
  if (typeof sec_dirty_mark == "function") sec_dirty_mark(spot.x, spot.y);
}

function town_chest_owner_at(key) {
  if (!STATE || !STATE.town_chests || !STATE.town_chests[key]) return null;
  var rec = STATE.town_chests[key];
  var owner = WORLD.npcs.find((npc_ent) => npc_ent.id == rec.owner);
  if (!owner || owner.hp == null || owner.hp <= 0) return null;
  return owner;
}

function town_food_count(reg) {
  var count = 0;
  WORLD.ground.forEach((tmp_g) => {
    if (dist(tmp_g.x, tmp_g.y, reg.x, reg.y) > (reg.r || TOWN_R) + 2) return;
    if (tmp_g.kind == "plant" || (tmp_g.kind == "item" && is_food(tmp_g.it))) count++;
  });
  return count;
}

function town_free_beds(reg) {
  var claimed = STATE.bed_claims || {};
  var out = [];
  var tmp_r = Math.ceil(reg.r || TOWN_R);
  for (var dy = -tmp_r; dy <= tmp_r; dy++)
    for (var dx = -tmp_r; dx <= tmp_r; dx++) {
      var wx = reg.x + dx,
        wy = reg.y + dy;
      if (!chunk_ready(wx, wy)) continue;
      if (tile_at(wx, wy) != "E") continue;
      var key = extra_obj_key(wx, wy);
      if (claimed[key]) continue;
      out.push({ x: wx, y: wy, key: key });
    }
  return out;
}

function town_arrival_tick(reg) {
  if (reg.beds == null) reg.beds = town_beds(reg);
  var prefix = reg.sx + "_" + reg.sy + "_";
  var folks = WORLD.npcs.filter(
    (npc_ent) =>
      npc_ent.tn &&
      npc_ent.tn.indexOf(prefix) == 0 &&
      (npc_ent.hp == null || npc_ent.hp > 0),
  );
  if (folks.length >= reg.beds) return;
  if (town_food_count(reg) < folks.length + 2) return;
  if (!chance(0.12)) return;
  var free_beds = town_free_beds(reg);
  if (!free_beds.length) return;
  var arrival = null;
  var near = WORLD.npcs.filter(
    (npc_ent) =>
      npc_ent.wander &&
      !npc_ent.tn &&
      !npc_ent.spec &&
      !npc_ent.adv &&
      npc_ent.hp > 0 &&
      (npc_ent.fac == "wanderer" || npc_ent.fac == "drifter") &&
      dist(npc_ent.x, npc_ent.y, reg.x, reg.y) <= 30,
  );
  if (near.length) {
    near.sort((tmp_a, tmp_b) => dist(tmp_a.x, tmp_a.y, reg.x, reg.y) - dist(tmp_b.x, tmp_b.y, reg.x, reg.y));
    arrival = near[0];
  } else {
    for (var count = 0; count < 16 && !arrival; count++) {
      var ang = rnd() * Math.PI * 2;
      var rr = (reg.r || TOWN_R) + 3 + roll(0, 3);
      var cx = reg.x + Math.round(Math.cos(ang) * rr);
      var cy = reg.y + Math.round(Math.sin(ang) * rr);
      if (!passable(cx, cy) || mob_at(cx, cy) || npc_at(cx, cy)) continue;
      arrival = gen_npc_wander("traveler", cx, cy);
      add_npc(arrival);
    }
  }
  if (!arrival) return;
  var bed = free_beds[roll(0, free_beds.length - 1)];
  STATE.bed_claims[bed.key] = arrival.id;
  arrival.tn = prefix + "m" + STATE.turn;
  arrival.fac = "town";
  arrival.anchor = { x: bed.x, y: bed.y };
  arrival.anchor_r = 7;
  arrival.move_tgt = { x: bed.x, y: bed.y };
  town_chest_place(arrival);
  if (VIS.get(arrival.x + "," + arrival.y) || STATE.met[arrival.id])
    log(
      arrival.name +
        " settles in " +
        reg.name +
        " — a foreigner come to claim an empty bed.",
      "good",
    );
}

function town_birth_tick(reg) {
  if (reg.beds == null) reg.beds = town_beds(reg);
  var prefix = reg.sx + "_" + reg.sy + "_";
  var folks = WORLD.npcs.filter(
    (npc_ent) =>
      npc_ent.tn &&
      npc_ent.tn.indexOf(prefix) == 0 &&
      !npc_ent.child &&
      (npc_ent.hp == null || npc_ent.hp > 0),
  );
  if (folks.length < 3) return;
  if (folks.length >= reg.beds + 2) return;
  if (town_food_count(reg) < folks.length + 3) return;
  if (!chance(0.04)) return;
  var spot = null;
  var free_beds = town_free_beds(reg);
  var anchor = null;
  if (free_beds.length) {
    var bed = free_beds[roll(0, free_beds.length - 1)];
    STATE.bed_claims[bed.key] = "born_" + uid();
    anchor = { x: bed.x, y: bed.y };
  }
  for (var count = 0; count < 12 && !spot; count++) {
    var px = (anchor ? anchor.x : reg.x) + roll(-2, 2),
      py = (anchor ? anchor.y : reg.y) + roll(-2, 2);
    if (!passable(px, py) || mob_at(px, py) || npc_at(px, py)) continue;
    spot = { x: px, y: py };
  }
  if (!spot) return;
  var child = gen_npc("villager", spot.x, spot.y);
  child.child = 1;
  child.age = 4 + (hash("cb" + child.id) % 9);
  child.fac = "town";
  child.tn = prefix + "b" + STATE.turn;
  child.anchor = anchor || { x: spot.x, y: spot.y };
  child.anchor_r = 5;
  add_npc(child);
  if (VIS.get(spot.x + "," + spot.y) || STATE.met[child.id])
    log(
      "A child is born in " +
        reg.name +
        " — the townfolk say beds and food made it possible.",
      "good",
    );
}

function place_town_npcs(tmp_c, reg) {
  town_npc_slots(reg).forEach((slot) => {
    if (slot.kind != "spec") return;
    if (npc_by_tn(slot.tn)) return;
    add_npc(town_npc_make(reg, slot));
  });
}
