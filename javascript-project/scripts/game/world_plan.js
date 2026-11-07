function find_wild_open(wx, wy) {
  if (!land_at(wx, wy)) return false;
  var open_n = 0;
  for (var ny = -1; ny <= 1; ny++)
    for (var nx = -1; nx <= 1; nx++) {
      if (!nx && !ny) continue;
      var tmp_e = elev(wx + nx, wy + ny);
      if (tmp_e > 0.36 && tmp_e < 0.8) open_n++;
    }
  return open_n >= 4;
}

function find_wild(bx, by, salt) {
  for (var count = 0; count < 270; count++) {
    var rad = 14;
    if (count >= 90) rad = 54;
    if (count >= 180) rad = 110;
    var roll_val = bx + roll(-rad, rad),
      roll_val_2 = by + roll(-rad, rad);
    if (!find_wild_open(roll_val, roll_val_2)) continue;
    if (town_edge_dist(roll_val, roll_val_2) < 5) continue;
    if (river_char(roll_val, roll_val_2, "g")) continue;
    return { x: roll_val, y: roll_val_2 };
  }
  return { x: bx, y: by };
}

function spaced_spot(spot, min_d) {
  var out = spot;
  for (var count = 0; count < 10; count++) {
    var ok = true;
    WORLD.pois.forEach((p2) => {
      if (dist(p2.x, p2.y, out.x, out.y) < min_d) ok = false;
    });
    if (ok) return out;
    out = find_wild(out.x + roll(-30, 30), out.y + roll(-30, 30), 700 + count);
  }
  return out;
}

function world_span() {
  return 240 + STATE.size * 120;
}

function plan_megastructures(span) {
  var mega_n = 2 + Math.floor(STATE.size / 2);
  for (var mg = 0; mg < mega_n; mg++) {
    var spot_mg = spaced_spot(find_wild(roll(-span, span), roll(-span, span), 800 + mg), 60);
    WORLD.pois.push({
      k: "mega",
      x: spot_mg.x,
      y: spot_mg.y,
      name: MEGA_NAMES[mg % MEGA_NAMES.length],
      act: Math.min(STATE.size, 1 + Math.floor((mg + 1) / 2)),
    });
  }
}

function mod_structure_defs() {
  var out = [];
  (POOLS.custom_structures || []).forEach((sd) => {
    out.push(sd);
  });
  return out;
}

function plan_mod_structures(span) {
  var defs = mod_structure_defs();
  defs.forEach((sd, sidx) => {
    var chance = 0.05;
    if (sd.spawn && sd.spawn.chance != null) chance = clamp(sd.spawn.chance, 0.005, 0.5);
    var srad = Math.max(2, Math.round(span / TSEC));
    var placed = 0;
    for (var sy2 = -srad; sy2 <= srad && placed < 40; sy2++)
      for (var sx2 = -srad; sx2 <= srad && placed < 40; sx2++) {
        if (cell_hash(sx2 * 5 + sidx, sy2 * 9 - sidx, 311 + sidx) >= chance) continue;
        var bx = sx2 * TSEC + 64 + ((cell_hash(sx2, sy2, 321 + sidx) * 60) | 0) - 30;
        var by = sy2 * TSEC + 64 + ((cell_hash(sx2, sy2, 331 + sidx) * 60) | 0) - 30;
        var where = sd.spawn && sd.spawn.where ? sd.spawn.where : "wild";
        if (!struct_where_ok(where, bx, by)) continue;
        if (town_edge_dist(bx, by) < 8) continue;
        var dup = false;
        WORLD.pois.forEach((tmp_p) => {
          if (tmp_p.k == "modstruct" && tmp_p.sid == sidx && dist(tmp_p.x, tmp_p.y, bx, by) < 34) dup = true;
        });
        if (dup) continue;
        WORLD.pois.push({
          k: "modstruct",
          sid: sidx,
          x: bx,
          y: by,
          name: sd.name || "Strange Structure",
        });
        placed++;
      }
  });
}

function struct_where_ok(where, wx, wy) {
  if (!land_at(wx, wy)) return false;
  if (where == "wild") return true;
  var ch = terrain_char_at(wx, wy, biome_table_at(wx, wy));
  if (where == "coast") {
    for (var dy = -3; dy <= 3; dy += 2)
      for (var dx = -3; dx <= 3; dx += 2) {
        var ch2 = terrain_char_at(wx + dx, wy + dy, biome_table_at(wx + dx, wy + dy));
        if (ch2 == "o" || ch2 == "w") return true;
      }
    return false;
  }
  if (where == "forest") return ch == "f";
  if (where == "hills") return ch == "h";
  if (where == "snow") return ch == "n";
  if (where == "sand") return ch == "s";
  if (where == "ash") return ch == "a";
  if (where == "marsh") return ch == "m";
  return true;
}

function plan_world() {
  TOWN_OK_CACHE = {};
  CONTINENT_CELL_CACHE = {};
  CONTINENT_ID_CACHE = {};
  ROUGH_KNOWN_CACHE = {};
  REGION_TILE_CACHE = {};
  REGION_CACHE = {};
  SEC_TERRAIN_CACHE = {};
  BIOME_TABLE_CACHE = {};
  BIO_CELL_CACHE = {};
  BIO_CELL_N = 0;
  SEC_MASK = {};
  town_caches_reset();
  WORLD = {
    chunks: {},
    pois: [],
    towns: [],
    all_seen: 0,
    mobs: [],
    ground: [],
    npcs: [],
    obj_hp: {},
  };
  for (var tmp_a = 1; tmp_a <= STATE.size; tmp_a++) {
    var ang = ((hash(STATE.seed_text + "ang" + tmp_a) % 3600) / 3600) * Math.PI * 2;
    var rad = 40 + tmp_a * 42;
    var spot = find_wild(
      Math.round(Math.cos(ang) * rad),
      Math.round(Math.sin(ang) * rad),
      tmp_a,
    );
    spot = spaced_spot(spot, 26);
    var is_final = tmp_a == STATE.size;
    var bname = STATE.act_bosses[tmp_a - 1];
    var lair_name = "Lair of " + bname;
    if (is_final) {
      bname = STATE.threat.name;
      lair_name = STATE.threat.lair_txt;
    }
    var poi = {
      k: "lair",
      act: tmp_a,
      x: spot.x,
      y: spot.y,
      name: lair_name,
      final: is_final,
    };
    poi.boss = gen_mob(danger_for(tmp_a), true, bname);
    WORLD.pois.push(poi);
  }
  STATE.act_goals.forEach((tmp_g, idx) => {
    var act = idx + 1;
    if (tmp_g.t == "find") {
      var sp = spaced_spot(find_wild(40 + act * 34, -24 - act * 12, act * 7 + 1), 26);
      var relic = gen_item(act, "trinket");
      relic.name = "Relic of " + STATE.world.name;
      relic.relic = act;
      relic.icon = "star";
      WORLD.pois.push({
        k: "ruin",
        act: act,
        x: sp.x,
        y: sp.y,
        name: "Old Ruins",
        ground: [{ kind: "chest", goal: act, it: relic }],
      });
    }
    if (tmp_g.t == "seal") {
      var sp = spaced_spot(find_wild(-32 - act * 14, 40 + act * 17, act * 13 + 5), 26);
      WORLD.pois.push({ k: "rift", act: act, x: sp.x, y: sp.y, name: "Rift" });
    }
  });
  var span = world_span();
  var rift_count = WORLD.pois.filter((tmp_p) => tmp_p.k == "rift").length;
  for (var idx = rift_count; idx < 2 + Math.floor(STATE.size / 3); idx++) {
    var spot_rift = spaced_spot(find_wild(roll(-span, span), roll(-span, span), 100 + idx), 30);
    WORLD.pois.push({ k: "rift", x: spot_rift.x, y: spot_rift.y, name: "Rift" });
  }
  var ruin_count = WORLD.pois.filter((tmp_p) => tmp_p.k == "ruin").length;
  for (var jdx = ruin_count; jdx < 3 + STATE.size; jdx++) {
    var spot_ruin = spaced_spot(find_wild(roll(-span, span), roll(-span, span), 200 + jdx), 30);
    WORLD.pois.push({
      k: "ruin",
      x: spot_ruin.x,
      y: spot_ruin.y,
      name: "Ruins",
      ground: [{ kind: "chest", it: gen_item(roll(1, 2)) }],
    });
  }
  for (var camp = 0; camp < 4 + STATE.size; camp++) {
    var spot_camp = spaced_spot(find_wild(roll(-span, span), roll(-span, span), 300 + camp), 24);
    WORLD.pois.push({ k: "camp", x: spot_camp.x, y: spot_camp.y, name: "Waycamp" });
  }
  var dungeon_names = ["Barrow Deep", "The Underkeep", "Gloam Mine", "Sunless Hall", "The Root Vaults"];
  var dg_count = 2 + STATE.size;
  for (var dg = 0; dg < dg_count; dg++) {
    var spot_dg = spaced_spot(find_wild(roll(-span, span), roll(-span, span), 400 + dg), 40);
    WORLD.pois.push({
      k: "dungeon",
      x: spot_dg.x,
      y: spot_dg.y,
      name: dungeon_names[dg % dungeon_names.length],
    });
  }
  plan_megastructures(span);
  plan_mod_structures(span);
  WORLD.z = 0;
  WORLD.layers = { 0: null, 1: null };
}

function rle_pack(arr) {
  var out = "",
    cur = arr[0],
    count = 0;
  for (var idx = 0; idx < arr.length; idx++) {
    if (arr[idx] == cur && count < 99999) count++;
    else {
      var bit = "a";
      if (cur) bit = "b";
      out += bit + count;
      cur = arr[idx];
      count = 1;
    }
  }
  var end_bit = "a";
  if (cur) end_bit = "b";
  out += end_bit + count;
  return out;
}

function rle_unpack(text, len) {
  var out = new Uint8Array(len),
    idx = 0,
    count = 0;
  while (count < text.length) {
    var count_2 = 0;
    if (text[count] == "b") count_2 = 1;
    count++;
    var num = "";
    while (count < text.length && text[count] >= "0" && text[count] <= "9") {
      num += text[count];
      count++;
    }
    var tmp_n = parseInt(num) || 0;
    for (var count_3 = 0; count_3 < tmp_n && idx < len; count_3++) out[idx++] = count_2;
  }
  return out;
}
