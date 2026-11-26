var GEAR_SLOTS = ["head", "upper", "hand_l", "hand_r", "lower", "leg_l", "leg_r", "acc", "back"];
var MASS_BY_NAME = {
  sword: 1.6,
  spear: 2.4,
  axe: 3.2,
  dagger: 0.5,
  staff: 1.8,
  bow: 1.2,
  sling: 0.4,
  blade: 1.4,
  gauntlet: 1.5,
  helm: 2.5,
  hood: 0.4,
  circlet: 0.2,
  "war mask": 1.5,
  "leather armor": 5,
  "chain shirt": 10,
  "traveler robe": 1.5,
  "scale mail": 12,
  "war plate": 25,
  greaves: 4,
  "war skirt": 6,
  "reinforced trousers": 2.5,
  sabatons: 3,
  "heavy boots": 2.5,
  shinguards: 1.5,
  ring: 0.02,
  amulet: 0.08,
  charm: 0.05,
  talisman: 0.12,
  sigil: 0.1,
  "herb salve": 0.15,
  "spirit tea": 0.25,
  ration: 0.5,
  "dried meat": 0.35,
  "berry pouch": 0.25,
  hardtack: 0.3,
  "water flask": 0.6,
  "cider flask": 0.7,
  "wild mushrooms": 0.2,
  "wild roots": 0.22,
  "cattail shoots": 0.18,
  "fresh meat": 0.55,
  "raw meat": 0.5,
  "cooked meat": 0.5,
  "fresh corpse": 3.4,
  arrow: 0.03,
  stone: 0.08,
  "fire bottle": 0.6,
  "smoke bomb": 0.3,
  "lucky coin": 0.05,
  antidote: 0.12,
  "mana tonic": 0.04,
  torch: 0.45,
  pickaxe: 3.5,
  shovel: 2.2,
  wood: 0.8,
  "stone block": 2.5,
  "leather backpack": 1.5,
  "travel pack": 1.8,
  "frame rucksack": 2.2,
};
var MASS_BY_KIND = {
  weapon: 2,
  armor: 4,
  trinket: 0.1,
  use: 0.3,
  pack: 1.8,
  mat: 1.2,
};
var TOOL_BY_NAME = {
  pickaxe: "mine",
  shovel: "dig",
  axe: "chop",
};
var GOLD_KG = 0.01;
var STACK_MAX = 99;
var WILD_FOOD_DEFS = {
  "berry pouch": { feed: 20, hydr: 6 },
  "wild mushrooms": { feed: 14 },
  "wild roots": { feed: 18 },
  "cattail shoots": { feed: 12, hydr: 8 },
};
var WILD_FOOD_TILES = {
  g: ["berry pouch", "wild roots", "berry pouch"],
  f: ["wild mushrooms", "berry pouch", "wild roots"],
  m: ["wild mushrooms", "cattail shoots", "cattail shoots"],
  h: ["wild roots", "berry pouch"],
};
var PACK_CARRY = {
  "leather backpack": 5,
  "travel pack": 8,
  "frame rucksack": 12,
};
var WANDER_ROLES = ["guard", "traveler", "hunter", "raider"];
var STOCK_RESTOCK = { 1: 180, 2: 420, 3: 900, 4: 1800 };
var JOB_STOCKS = {
  farmer: [["use", "ration", 2, 1], ["use", "water flask", 2, 1], ["use", "berry pouch", 3, 1]],
  hunter: [["use", "dried meat", 2, 1], ["ammo", "arrow", 6, 1]],
  scholar: [["use", "spirit tea", 1, 2], ["use", "mana tonic", 1, 3]],
  healer: [["use", "herb salve", 2, 2], ["use", "antidote", 1, 2]],
  merchant: [["use", "torch", 3, 1], ["pack", 1, 1], ["ammo", "arrow", 10, 1], ["use", "ration", 2, 1]],
  grocer: [["use", "ration", 6, 1], ["use", "water flask", 4, 1]],
  servant: [["use", "water flask", 2, 1], ["use", "berry pouch", 2, 1]],
  smith: [
    ["mat", "wood", 4, 1],
    ["mat", "stone block", 3, 1],
    ["wpn", 1, 1],
    ["wpn", 1, 2],
    ["wpn", 2, 2],
    ["wpn", 2, 3],
    ["wpn", 3, 3],
    ["arm", 1, 1],
    ["arm", 1, 2],
    ["arm", 2, 2],
    ["arm", 2, 3],
    ["arm", 3, 3],
    ["ammo", "arrow", 8, 1],
  ],
  guard: [["use", "ration", 1, 1], ["use", "water flask", 1, 1]],
  monarch: [["use", "cider flask", 1, 2], ["use", "spirit tea", 1, 2]],
  priest: [["use", "cider flask", 1, 2], ["use", "antidote", 1, 2]],
  elder: [["use", "spirit tea", 1, 2], ["use", "lucky coin", 1, 4]],
  _any: [["use", "berry pouch", 2, 1], ["use", "water flask", 1, 1]],
};
var FAUNA_TILES = {
  g: ["sheep", "cow", "chicken"],
  f: ["chicken"],
  h: ["sheep", "cow"],
  n: ["sheep"],
  s: [],
  a: [],
  m: [],
};
var FAUNA_TILE_BIOMES = { g: "grass", f: "forest", h: "hills", n: "snow", s: "sand", a: "ash", m: "marsh" };

function flavor_key(mix) {
  var tmp_m = mix || STATE.flavor,
    tot = 0;
  for (var key in tmp_m) tot += tmp_m[key];
  if (tot <= 0) return "fan";
  var roll_val = rnd() * tot,
    acc = 0;
  for (var k2 in tmp_m) {
    acc += tmp_m[k2];
    if (roll_val < acc) return k2;
  }
  return "fan";
}

function gen_name(flav) {
  var nm = POOLS.names[flav] || POOLS.names.fan;
  var tmp_r = rnd();
  if (tmp_r < 0.03 && nm.rare && nm.rare.length) return pick(nm.rare);
  var tmp_n = pick(nm.first);
  if (tmp_r < 0.13 && nm.epi.length) {
    return tmp_n + ", " + pick(nm.epi);
  }
  if (chance(0.5) && nm.epi.length) tmp_n += " " + pick(nm.epi);
  return tmp_n;
}

function gen_world_name() {
  var tmp_p = pick(DATA.worlds.pat);
  return tmp_p
    .replace("{a}", pick(DATA.worlds.a))
    .replace("{b}", pick(DATA.worlds.b))
    .replace("{c}", pick(DATA.worlds.c));
}

function item_slot(it) {
  if (it.slot) return it.slot;
  if (it.kind == "weapon") return "hand";
  if (it.kind == "armor") return "upper";
  if (it.kind == "pack") return "back";
  if (it.kind == "trinket") return "acc";
  return "";
}

function item_wearable(it) {
  var tmp_s = item_slot(it);
  if (tmp_s == "") return false;
  return GEAR_SLOTS.indexOf(tmp_s) >= 0 || tmp_s == "hand" || tmp_s == "leg";
}

function slot_fits(it, slot) {
  var tmp_s = item_slot(it);
  if (slot == "hand_l" || slot == "hand_r") return tmp_s == "hand";
  if (slot == "leg_l" || slot == "leg_r") return tmp_s == "leg";
  if (BACKUP_SLOTS.indexOf(slot) >= 0) return tmp_s == "hand";
  return tmp_s == slot;
}

function slot_label(slot) {
  var names = {
    head: "Head",
    upper: "Upper",
    hand_l: "Left hand",
    hand_r: "Right hand",
    lower: "Lower",
    leg_l: "Left leg",
    leg_r: "Right leg",
    acc: "Accessory",
    back: "Back",
    hand: "Hand",
    leg: "Leg",
  };
  return names[slot] || slot;
}

function item_icon(it) {
  if (it.icon) return it.icon;
  if (it.relic) return "star";
  if (it.kind == "pack") return "pack";
  if (it.kind == "ammo") {
    if (it.name == "arrow") return "comet";
    return "rock";
  }
  if (it.kind == "weapon") return "sword";
  if (it.kind == "trinket") return "amulet";
  if (it.kind == "use") {
    var use_nm = it.name || it.n || "";
    if (use_nm.indexOf("bomb") >= 0) return "bomb";
    if (it.torch) return "lantern";
    if (it.dmg) return "comet";
    if (it.esc) return "door";
    if (it.raw) return "fang";
    return "flask";
  }
  var tmp_s = item_slot(it);
  if (tmp_s == "head") return "helm";
  if (tmp_s == "upper") return "cuirass";
  if (tmp_s == "lower") return "pants";
  if (tmp_s == "leg") return "greave";
  return "pack";
}

function item_tool(it) {
  if (!it) return null;
  if (it.tool) return it.tool;
  var base = String(it.base_name || it.name || "").toLowerCase();
  for (var key in TOOL_BY_NAME) {
    if (base.indexOf(key) >= 0) return TOOL_BY_NAME[key];
  }
  return null;
}

function gen_mat(name, npc_ent) {
  var it = {
    id: uid(),
    kind: "mat",
    name: name,
    tier: 1,
    rar: 1,
    n: npc_ent || 1,
    price: name == "wood" ? 2 : 3,
  };
  item_mass(it);
  it.kg = +(MASS_BY_NAME[name] * (it.n || 1)).toFixed(3);
  return it;
}

function count_mat(hero_ent, name) {
  var count = 0;
  hero_ent.bag.forEach((wx) => {
    if (wx.name == name) count += wx.n || 1;
  });
  return count;
}

function take_mat(hero_ent, name, npc_ent) {
  for (var idx = hero_ent.bag.length - 1; idx >= 0 && npc_ent > 0; idx--) {
    var wx = hero_ent.bag[idx];
    if (wx.name != name) continue;
    var take = Math.min(npc_ent, wx.n || 1);
    wx.n = (wx.n || 1) - take;
    npc_ent -= take;
    if (wx.kind == "mat") ammo_kg(wx);
    if (wx.n <= 0) hero_ent.bag.splice(idx, 1);
  }
  return npc_ent <= 0;
}

function has_tool(hero_ent, kind) {
  var found = null;
  hero_ent.bag.forEach((wx) => {
    if (found) return;
    if (item_tool(wx) == kind) found = wx;
  });
  if (found) return found;
  ["hand_r", "hand_l"].forEach((text) => {
    if (found) return;
    if (item_tool(hero_ent.gear[text]) == kind) found = hero_ent.gear[text];
  });
  return found;
}

function wielded_tool(hero_ent, kind) {
  var slots = ["hand_r", "hand_l", "hand_b1", "hand_b2"];
  for (var idx = 0; idx < slots.length; idx++) {
    var it = hero_ent.gear[slots[idx]];
    if (it && item_tool(it) == kind) return it;
  }
  return null;
}

function work_tool_for(hero_ent, kind, allow_bag) {
  if (!kind) return null;
  var held = wielded_tool(hero_ent, kind);
  if (held) return held;
  var bag_ok = SET.act_tools != "worn" || allow_bag;
  if (bag_ok) return has_tool(hero_ent, kind);
  return null;
}

function item_mass(it) {
  if (it.kg == null) {
    var base = MASS_BY_NAME[it.name] || MASS_BY_KIND[it.kind] || 1;
    var jdx = 1 + ((hash("m" + it.id + it.name) % 21) - 10) / 100;
    var tier_mul = 1 + Math.min(0.6, ((it.tier || 1) - 1) * 0.06);
    var kg = base * jdx * tier_mul;
    if (it.kind == "ammo") kg = base * (it.n || 1);
    it.kg = +kg.toFixed(3);
  }
  return it;
}

function ammo_kg(it) {
  var base = MASS_BY_NAME[it.name] || 0.05;
  it.kg = +(base * (it.n || 1)).toFixed(3);
  return it;
}

function item_stackable(it) {
  if (!it || it.relic) return false;
  if (it.kind == "ammo" || it.kind == "mat") return true;
  if (it.kind != "use") return false;
  if (it.atk || it.def || it.mods) return false;
  return true;
}

function stack_key(it) {
  var bits = [it.kind, it.name, it.tier || 1, it.rar || 1, it.price || 0];
  var keys = ["hp", "mp", "feed", "hydr", "dmg", "esc", "cure", "torch", "raw", "cook_n", "luk_up"];
  for (var idx = 0; idx < keys.length; idx++) {
    if (it[keys[idx]]) bits.push(keys[idx] + ":" + it[keys[idx]]);
  }
  return bits.join("|");
}

function stack_unit_kg(it) {
  if (it.kind == "ammo") return MASS_BY_NAME[it.name] || 0.05;
  if (it.kind == "mat") return MASS_BY_NAME[it.name] || 1.2;
  var base = MASS_BY_NAME[it.name] || MASS_BY_KIND[it.kind] || 1;
  var jdx = 1 + ((hash("m" + it.id + it.name) % 21) - 10) / 100;
  var tier_mul = 1 + Math.min(0.6, ((it.tier || 1) - 1) * 0.06);
  return base * jdx * tier_mul;
}

function stack_kg(it) {
  if (it.kind == "ammo") return ammo_kg(it);
  it.kg = +(stack_unit_kg(it) * (it.n || 1)).toFixed(3);
  return it;
}

function bag_add(hero_ent, it) {
  if (!item_stackable(it)) {
    hero_ent.bag.push(it);
    return true;
  }
  var key = stack_key(it);
  var left = it.n || 1;
  for (var idx = 0; idx < hero_ent.bag.length && left > 0; idx++) {
    var wx = hero_ent.bag[idx];
    if (!item_stackable(wx) || stack_key(wx) != key) continue;
    var wn = wx.n || 1;
    if (wn >= STACK_MAX) continue;
    var take = Math.min(left, STACK_MAX - wn);
    wx.n = wn + take;
    stack_kg(wx);
    left -= take;
  }
  while (left > 0) {
    var chunk = Math.min(left, STACK_MAX);
    var part = it;
    if (chunk < left) part = clone(it);
    part.n = chunk;
    stack_kg(part);
    hero_ent.bag.push(part);
    left -= chunk;
  }
  return true;
}

function bag_take_one(hero_ent, it) {
  if (!it) return;
  if ((it.n || 1) > 1) {
    it.n--;
    stack_kg(it);
    return;
  }
  var idx = hero_ent.bag.indexOf(it);
  if (idx >= 0) hero_ent.bag.splice(idx, 1);
}

function hero_arms(hero_ent) {
  var idx = 1;
  if (hero_ent.body == 0 || hero_ent.body == 1 || hero_ent.body == 2) idx = hero_ent.body;
  var tmp_b = DATA.bodies[idx];
  return tmp_b && tmp_b.arms ? tmp_b.arms : 2;
}

function gen_ammo(name, npc_ent) {
  var it = {
    id: uid(),
    kind: "ammo",
    name: name,
    n: npc_ent,
    tier: 1,
    rar: 1,
    price: 1,
  };
  item_mass(it);
  return it;
}

function gen_raw_meat() {
  var it = {
    id: uid(),
    kind: "use",
    name: "raw meat",
    tier: 1,
    rar: 1,
    feed: 10,
    hydr: 2,
    raw: 1,
    price: 3,
    text: "Raw meat. Eating it uncooked may sicken you — cook it on a camp, town or floor tile.",
  };
  item_mass(it);
  return it;
}

function gen_corpse(name) {
  var it = {
    id: uid(),
    kind: "use",
    name: name || "fresh corpse",
    tier: 1,
    rar: 1,
    raw: 1,
    cook_n: 2,
    price: 6,
    text: "A whole carcass. Cook it on a camp, town or floor tile to render cooked meat.",
  };
  item_mass(it);
  return it;
}

function gen_cooked_meat() {
  var it = {
    id: uid(),
    kind: "use",
    name: "cooked meat",
    tier: 1,
    rar: 1,
    feed: 30,
    hydr: 4,
    price: 9,
    text: "Seared over coals until the fat crackles. Safe and filling.",
  };
  item_mass(it);
  return it;
}

function cook_spot_here() {
  var ch = tile_at(hero().pos.x, hero().pos.y);
  return "ptFEc".indexOf(ch) >= 0;
}

function gen_food_item(ch) {
  var list = WILD_FOOD_TILES[ch] || ["berry pouch"];
  var name = pick(list);
  var it = { id: uid(), kind: "use", name: name, tier: 1, rar: 1, price: 3 };
  var tmp_d = WILD_FOOD_DEFS[name] || { feed: 15 };
  for (var key in tmp_d) it[key] = tmp_d[key];
  item_mass(it);
  return it;
}

function tree_rank(hero_ent, id) {
  if (!hero_ent.tree) return 0;
  return hero_ent.tree[id] || 0;
}

function body_size(hero_ent) {
  var idx = 1;
  if (hero_ent.body == 0 || hero_ent.body == 1 || hero_ent.body == 2) idx = hero_ent.body;
  return DATA.bodies[idx].size;
}

function body_name(hero_ent) {
  var idx = 1;
  if (hero_ent.body == 0 || hero_ent.body == 1 || hero_ent.body == 2) idx = hero_ent.body;
  return DATA.bodies[idx].name;
}

function body_kg(hero_ent) {
  var idx = 1;
  if (hero_ent.body == 0 || hero_ent.body == 1 || hero_ent.body == 2) idx = hero_ent.body;
  var tmp_b = DATA.bodies[idx];
  return tmp_b.kg || 74;
}

function ent_body_kg(ent) {
  if (ent.bw) return ent.bw;
  var base = 40;
  if (ent.hp_max) base = clamp(24 + Math.sqrt(Math.max(1, ent.hp_max)) * 7, 18, 140);
  ent.bw = Math.round(base);
  return ent.bw;
}

function pack_carry_kg(hero_ent) {
  var it = hero_ent.gear ? hero_ent.gear.back : null;
  if (!it || !it.pack_w) return 0;
  return it.pack_w;
}

function carry_caps(hero_ent) {
  var derived = calc_derived(hero_ent);
  var kg = body_kg(hero_ent);
  var tmp_w =
    kg * 0.25 * (1 + derived.str * 0.02) * (1 + tree_rank(hero_ent, "haul1") * 0.15) +
    pack_carry_kg(hero_ent);
  var pack_mul = hero_ent.buff && hero_ent.buff.pack ? 1.25 : 1;
  tmp_w = tmp_w * (1 + tree_rank(hero_ent, "pack1") * 0.08) * pack_mul;
  return {
    w: +tmp_w.toFixed(1),
    w_over: +(tmp_w * 2).toFixed(1),
    bw: kg,
    pack: pack_carry_kg(hero_ent),
  };
}

function bag_weight(hero_ent) {
  var sum = 0;
  hero_ent.bag.forEach((it) => {
    sum += item_mass(it).kg;
  });
  sum += (hero_ent.gold || 0) * GOLD_KG;
  return sum;
}

function fmt_kg(val) {
  if (val >= 100) return Math.round(val) + " kg";
  return val.toFixed(1) + " kg";
}

function gear_cond_mul(it) {
  if (it.cond == null) return 1;
  if (it.cond <= 0) return 0;
  return Math.max(0.2, it.cond / 100);
}

function calc_derived(hero_ent) {
  var str = hero_ent.stats.str,
    agi = hero_ent.stats.agi,
    ints = hero_ent.stats.int,
    vit = hero_ent.stats.vit,
    def = hero_ent.def_base || 0;
  GEAR_SLOTS.forEach((key) => {
    var it = hero_ent.gear[key];
    if (!it) return;
    var cond_mul = gear_cond_mul(it);
    if (it.atk) str += Math.round(it.atk * cond_mul);
    if (it.def) def += Math.round(it.def * cond_mul);
    if (it.mods && cond_mul >= 1)
      for (var tmp_s in it.mods) {
        if (tmp_s == "str") str += it.mods[tmp_s];
        else if (tmp_s == "agi") agi += it.mods[tmp_s];
        else if (tmp_s == "int") ints += it.mods[tmp_s];
        else if (tmp_s == "vit") vit += it.mods[tmp_s];
      }
  });
  if (hero_ent.comps > 0) {
    str += hero_ent.comps;
    vit += hero_ent.comps;
  }
  def += 2 * tree_rank(hero_ent, "wall1") + 2 * tree_rank(hero_ent, "wall2");
  str += 2 * tree_rank(hero_ent, "edge2");
  var pass_fx = passive_fx_for(hero_ent);
  def += pass_fx.def;
  var atk = Math.round((str * 1.6 + agi * 0.4 + pass_fx.atk) * pass_fx.atk_mul);
  var hp_max = Math.round(((18 + vit * 6) * hero_ent.hp_mul + pass_fx.hp) * pass_fx.hp_mul);
  var mp_max = Math.round((8 + ints * 4 + 4 * tree_rank(hero_ent, "font1") + 6 * tree_rank(hero_ent, "font2") + pass_fx.mp) * pass_fx.mp_mul);
  var stam_max = Math.round((40 + vit * 3 + 10 * tree_rank(hero_ent, "lungs1")) * pass_fx.stam_mul);
  var crit = Math.round(10 + agi * 1.5 + hero_ent.stats.luk * 0.5 + (hero_ent.crit_bonus || 0) + tree_rank(hero_ent, "edge1") * 6 + pass_fx.crit * 2);
  var dodge = Math.round(8 + agi * 1.5 + pass_fx.dodge * 2);
  var speed = Math.round(100 + (agi - 5) * 2.5);
  var xp_need = 24 + hero_ent.lvl * 18;
  return {
    atk: atk,
    def: def,
    hp_max: hp_max,
    mp_max: mp_max,
    stam_max: stam_max,
    crit: crit,
    dodge: dodge,
    speed: speed,
    xp_need: xp_need,
    str: str,
    agi: agi,
    int: ints,
    vit: vit,
  };
}

function ent_crit_rating(ent) {
  if (!ent) return 10;
  if (ent == STATE.hero || ent.pos) return calc_derived(ent).crit;
  var danger = ent.danger || 1;
  var val = 8 + danger * 2.5;
  if (ent.boss) val += 10;
  if (ent.lvl) val += Math.min(20, ent.lvl * 0.5);
  return Math.round(val);
}

function ent_dodge_rating(ent) {
  if (!ent) return 8;
  if (ent == STATE.hero || ent.pos) return calc_derived(ent).dodge;
  var danger = ent.danger || 1;
  var val = 6 + danger * 2;
  if (ent.boss) val += 8;
  if (ent.prey) val += 6;
  return Math.round(val);
}

function crit_chance_of(att_rating, def_rating) {
  var pct = clamp(8 + (att_rating - def_rating) * 0.6, 4, 75);
  return pct;
}

function dodge_chance_of(def_rating, att_rating) {
  var pct = clamp(6 + (def_rating - att_rating) * 0.4, 2, 60);
  return pct;
}

function create_base_stats(ex) {
  ex = ex || {};
  var out = { str: 5, agi: 5, int: 5, vit: 5, luk: 5 };
  var tmp_r = POOLS.races.find((wx) => wx.id == ex.race) || POOLS.races[0];
  var tmp_c = POOLS.classes.find((wx) => wx.id == ex.cls) || POOLS.classes[0];
  var tmp_o = POOLS.origins.find((wx) => wx.id == ex.org) || POOLS.origins[0];
  var tmp_b = DATA.bodies[ex.body] || DATA.bodies[1];
  var tmp_band = age_band(ex.age);
  var lists = [tmp_r.mods, tmp_c.mods, tmp_o.mods, tmp_b.mods, tmp_band.mods, DATA.sex_mods[ex.sex] || {}];
  lists.forEach((mm) => {
    if (!mm) return;
    for (var key in mm) {
      if (out[key] == null) continue;
      out[key] += mm[key];
    }
  });
  return out;
}

function gen_hero(okey, cls_id, race_id, ex) {
  ex = ex || {};
  var tmp_o = POOLS.origins.find((wx) => wx.id == okey) || POOLS.origins[0];
  var tmp_c = POOLS.classes.find((wx) => wx.id == cls_id) || POOLS.classes[0];
  var tmp_r = POOLS.races.find((wx) => wx.id == race_id) || POOLS.races[0];
  var base = create_base_stats({ sex: ex.sex, body: ex.body, age: ex.age, cls: tmp_c.id, race: tmp_r.id, org: tmp_o.id });
  var tmp_h = {
    id: uid(),
    lvl: 1,
    xp: 0,
    gold: 25,
    karma: 0,
    fame: 0,
    fame_bonus: 0,
    xp_mul: 1,
    hp_mul: 1,
    crit_bonus: 0,
    def_base: 0,
    name: (ex.name || "").trim() || gen_name(flavor_key()),
    race: tmp_r.id,
    cls: tmp_c.id,
    origin: tmp_o.id,
    icon: ex.icon || tmp_c.icon || DATA.cls_icon[tmp_c.id] || "comp",
    stats: clone(base),
    stats_base: clone(base),
    stats_add: {},
    gear: {},
    bag: [],
    skill_ids: [],
    skill_pts: 0,
    attr_spent: 0,
    extra_passives: [],
    neg_skills: [],
    tree: {},
    buff: {},
    poison: null,
    comps: 0,
    pos: { x: 0, y: 0 },
    hp: 1,
    mp: 1,
    feed: 92,
    hydr: 88,
  };
  var body_val = 1;
  if (ex.body == 0 || ex.body == 1 || ex.body == 2) body_val = ex.body;
  var sex_val = "female";
  if (ex.sex == "male" || ex.sex == "female") sex_val = ex.sex;
  else if (hash("sx" + tmp_h.id) % 2 == 0) sex_val = "male";
  tmp_h.sex = sex_val;
  tmp_h.body = body_val;
  [tmp_r.mods, tmp_c.mods, tmp_o.mods].forEach((mm) => {
    if (!mm) return;
    for (var key in mm) {
      if (key == "def") tmp_h.def_base += mm[key];
    }
  });
  if (ex.pts)
    for (var s2 in ex.pts) {
      if (tmp_h.stats[s2] == null) continue;
      tmp_h.stats[s2] += ex.pts[s2];
      tmp_h.stats_add[s2] = (tmp_h.stats_add[s2] || 0) + ex.pts[s2];
    }
  var fx = tmp_o.fx || {};
  if (fx.xp) tmp_h.xp_mul = fx.xp;
  if (fx.fame) tmp_h.fame_bonus = fx.fame;
  if (fx.gold) tmp_h.gold += fx.gold;
  if (fx.crit) tmp_h.crit_bonus += fx.crit;
  if (fx.hp_mul) tmp_h.hp_mul = fx.hp_mul;
  if (fx.known) STATE.known = 1;
  if (fx.act && fx.act > STATE.act) STATE.act = fx.act;
  var age_val = parseInt(ex.age, 10);
  if (!(age_val >= 18 && age_val <= 90)) age_val = 28;
  tmp_h.age = age_val;
  if (ex.job && DATA.jobs[ex.job]) tmp_h.job = ex.job;
  else tmp_h.job = tmp_c.id;
  tmp_h.lifespan = 90 + (hash("lf" + tmp_h.id) % 21);
  var pk = perk_list();
  if (pk.vit) tmp_h.stats.vit += pk.vit;
  if (pk.luk) tmp_h.stats.luk += pk.luk;
  if (pk.gold) tmp_h.gold += pk.gold;
  tmp_c.skills.forEach((sk) => tmp_h.skill_ids.push(sk.id));
  (ex.skills || []).forEach((sid) => {
    var tmp_sd = start_skill_def(sid);
    if (!tmp_sd) return;
    if (tmp_sd.kind == "active") {
      if (tmp_h.skill_ids.indexOf(sid) < 0) tmp_h.skill_ids.push(sid);
    } else if (tmp_sd.kind == "passive") {
      if (tmp_h.extra_passives.indexOf(sid) < 0) tmp_h.extra_passives.push(sid);
    } else {
      if (tmp_h.neg_skills.indexOf(sid) < 0) tmp_h.neg_skills.push(sid);
      if (tmp_sd.cost < 0) tmp_h.skill_pts += -tmp_sd.cost;
    }
  });
  if (pk.skill) {
    var others = POOLS.classes.filter((wx) => wx.id != tmp_c.id);
    var os = pick(others).skills;
    if (os.length) {
      var extra = pick(os).id;
      if (tmp_h.skill_ids.indexOf(extra) < 0) tmp_h.skill_ids.push(extra);
    }
  }
  var tier = 1;
  if (pk.gear) tier = 2;
  var tmp_w = gen_item(tier, "weapon");
  if (item_tool(tmp_w)) {
    var nt_pool = POOLS.items.base.weapon.filter((nm) => !item_tool({ name: nm }));
    var w_rar = tmp_w.rar || 1;
    var w_name = nt_pool[hash("starter" + tmp_w.id) % nt_pool.length];
    tmp_w = {
      id: uid(),
      kind: "weapon",
      slot: "hand",
      name: w_name,
      tier: tier,
      rar: w_rar,
      atk: Math.round(1 + tier * 1.3 + w_rar * 0.8),
      price: 12 + tier * 8,
    };
    item_mass(tmp_w);
  }
  tmp_h.gear.hand_r = tmp_w;
  tmp_h.bag.push(gen_item(1, "use"));
  tmp_h.bag.push(gen_item(1, "use"));
  if (pk.potion) tmp_h.bag.push(gen_item(1, "use"));
  if (ex.pts_left) {
    var pts_left_v = parseInt(ex.pts_left, 10);
    if (pts_left_v > 0) tmp_h.stat_pts = (tmp_h.stat_pts || 0) + pts_left_v;
  }
  var derived = calc_derived(tmp_h);
  tmp_h.hp = derived.hp_max;
  tmp_h.mp = derived.mp_max;
  tmp_h.stam = derived.stam_max;
  return tmp_h;
}

function gen_item(tier, kind, rar_cap) {
  tier = Math.max(1, Math.round(tier || 1));
  if (POOLS.custom_items.length && chance(0.22)) {
    var ce = pick(POOLS.custom_items);
    if (!kind || ce.kind == kind) return mod_item_to_item(ce);
  }
  if (!kind) {
    if (chance(0.42)) kind = "weapon";
    else if (chance(0.55)) kind = "armor";
    else kind = "trinket";
  }
  if (kind == "use") {
    var tmp_u = pick(POOLS.items.uses);
    var ui = {
      id: uid(),
      kind: "use",
      name: tmp_u.n,
      tier: tier,
      rar: 1,
      hp: tmp_u.hp || 0,
      mp: tmp_u.mp || 0,
      dmg: tmp_u.dmg || 0,
      esc: tmp_u.esc || 0,
      cure: tmp_u.cure || 0,
      luk_up: tmp_u.luk || 0,
      torch: tmp_u.torch || 0,
      feed: tmp_u.feed || 0,
      hydr: tmp_u.hydr || 0,
      price: tmp_u.price,
    };
    item_mass(ui);
    return ui;
  }
  if (kind == "pack") {
    var pk = {
      id: uid(),
      kind: "pack",
      slot: "back",
      name: pick(["leather backpack", "travel pack", "frame rucksack"]),
      tier: tier,
      rar: 1,
      price: 30 + tier * 14,
    };
    pk.pack_w = PACK_CARRY[pk.name] + (tier - 1) * 2;
    if (rar > 2) pk.rar = rar;
    item_mass(pk);
    return pk;
  }
  var rr = roll(1, 100),
    rar = 1;
  if (rr > 55) rar = 2;
  if (rr > 85) rar = 3;
  if (rr > 97) rar = 4;
  if (rar_cap) rar = Math.min(rar, Math.max(1, rar_cap));
  var it = { id: uid(), kind: kind, tier: tier, rar: rar };
  var base;
  if (kind == "armor") {
    var sr = roll(1, 100);
    var ask = "upper";
    if (sr > 40) ask = "head";
    if (sr > 62) ask = "lower";
    if (sr > 82) ask = "leg";
    it.slot = ask;
    base = pick(POOLS.items.slots[ask]);
  } else base = pick(POOLS.items.base[kind]);
  it.name = base;
  if (kind == "weapon") it.slot = "hand";
  if (kind == "trinket") it.slot = "acc";
  if (rar > 1) it.name = pick(POOLS.items.pref) + " " + base;
  if (rar > 2) it.name += " " + pick(POOLS.items.suf);
  var rare_roll = 0;
  if (rar > 2) rare_roll = roll(0, 2);
  if (kind == "weapon") {
    it.atk = Math.round(1 + tier * 1.3 + rar * 0.8 + rare_roll);
    var tl = item_tool({ name: base });
    if (tl) {
      it.tool = tl;
      it.atk = Math.max(2, Math.round(1 + tier * 0.6));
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
  if (kind == "armor")
    it.def = Math.round(1 + tier * 0.9 + rar * 0.6 + rare_roll);
  if (kind == "trinket") {
    it.def = 0;
    if (rar > 1) it.def = 1;
    it.mods = {};
    var tmp_s = pick(["str", "agi", "int", "vit", "luk"]);
    var mod_val = 1;
    if (rar > 2) mod_val = 2;
    it.mods[tmp_s] = mod_val;
  }
  it.price = Math.round((12 + tier * 9) * (1 + (rar - 1) * 0.9));
  item_mass(it);
  return it;
}

function gen_mob(danger, boss, name_override) {
  bp_boot();
  danger = clamp(Math.round(danger || 1), 1, 20);
  var dial = 1;
  if (STATE) dial = eff_mob();
  var name = null,
    custom = null;
  if (POOLS.custom_enemies.length && chance(0.25)) {
    custom = pick(POOLS.custom_enemies);
    name = custom.name;
  } else {
    var flav = "fan";
    if (STATE) flav = STATE.flavor_key;
    name = pick(POOLS.mobs.species[flav]);
  }
  var bp = BP.get("mob", name_override || name) || bp_mob_generic(name_override || name);
  var sc = BP.mob_scale(danger, boss, dial);
  var ti = clamp(
    Math.floor(danger / 2.5) + sc.title_bonus,
    0,
    POOLS.mobs.titles.length - 1,
  );
  var pref = POOLS.mobs.titles[ti];
  var title_prefix = custom ? "" : pref;
  if (!custom && !name_override && !boss && POOLS.mobs.rare_titles && chance(0.05))
    title_prefix = pick(POOLS.mobs.rare_titles);
  var personal = "";
  if (!custom && !name_override && !boss && chance(0.03)) {
    var nflav = "fan";
    if (STATE) nflav = STATE.flavor_key;
    var npool = POOLS.names[nflav] || POOLS.names.fan;
    if (npool.epi.length) personal = " called " + pick(npool.first);
  }
  var hp, atk, gold;
  if (custom) {
    hp = Math.round((custom.hp || 20) * (0.7 + danger * 0.22) * dial);
    atk = Math.round((custom.atk || 5) * (0.7 + danger * 0.18) * dial);
    gold = Math.round((custom.gold || 10) * (0.7 + danger * 0.2));
  } else {
    hp = sc.hp;
    atk = sc.atk;
    gold = roll(2, 6) + danger * 3 * sc.gold_mul;
  }
  var range = custom ? (custom.range ? 3 : 0) : bp.ranged;
  var roll_val = BP.spawn("mob", bp.id, {
    id: uid(),
    x: 0,
    y: 0,
    name: title_prefix + (name_override || name) + personal,
    fac: bp.fac,
    sex: chance(0.5) ? "female" : "male",
    hp: hp,
    hp_max: hp,
    atk: atk,
    def: sc.def,
    xp: sc.xp,
    gold: gold,
    danger: danger,
    range: range,
    ammo: range > 0 ? roll(6, 14) : 0,
    boss: !!boss,
    icon: bp.icon,
    age: 2 + (hash("am" + uid()) % 38),
    lifespan: 70 + (hash("lf" + uid()) % 31),
  });
  if (chance(bp.loot.food)) roll_val.inv.push(gen_food_item(pick(["g", "f", "m"])));
  if (range > 0) roll_val.inv.push(gen_ammo("arrow", roll(4, 10)));
  if (chance(bp.loot.trinket) && roll_val.fac != "beast") roll_val.inv.push(gen_item(1, "trinket"));
  if (roll_val.fac == "beast") {
    roll_val.gold = 0;
    roll_val.spd = roll(8, 13);
  } else {
    roll_val.spd = roll(9, 12);
    if (range <= 0 && chance(0.75)) {
      var held = gen_item(Math.max(1, Math.round(danger * 0.6)), "weapon");
      roll_val.gear = { hand_r: held };
      roll_val.atk += Math.max(1, Math.round((held.atk || 2) * 0.4));
    } else if (range > 0) {
      var bow = gen_item(Math.max(1, Math.round(danger * 0.6)), "weapon");
      if (!bow.range) bow.atk = Math.max(2, Math.round((bow.atk || 2) * 0.7));
      roll_val.gear = { hand_r: bow };
    }
  }
  roll_val.age = 2 + (hash("am" + roll_val.id) % 38);
  roll_val.lifespan = 70 + (hash("lf" + roll_val.id) % 31);
  ent_job_init(roll_val);
  return roll_val;
}

function ent_job_init(ent) {
  if (ent.job) return ent.job;
  var pool = null;
  if (ent.role && DATA.role_jobs[ent.role]) pool = DATA.role_jobs[ent.role];
  if (!pool && ent.prey) pool = ["grazer"];
  if (!pool && ent.boss) pool = ["brute"];
  if (!pool && ent.fac && DATA.fac_jobs[ent.fac]) pool = DATA.fac_jobs[ent.fac];
  if (!pool) pool = ["farmer", "scholar", "hunter", "servant"];
  ent.job = pool[hash("jb" + ent.id) % pool.length];
  job_stats_apply(ent);
  ent_skill_roll(ent);
  return ent.job;
}

function ent_skill_roll(ent) {
  if (ent.skills_rolled) return;
  ent.skills_rolled = 1;
  if (ent.prey) return;
  if (typeof NEG_FX == "undefined") return;
  var danger_v = ent.danger || 0;
  if (!danger_v && ent.x != null && typeof danger_at == "function" && typeof WORLD != "undefined" && WORLD) {
    danger_v = danger_at(ent.x, ent.y);
  }
  danger_v = clamp(danger_v || 2, 0, 20);
  var hv = hash("sk" + ent.id) % 100;
  var neg_cut = 8;
  var pos_cut = 20;
  if (danger_v >= 8) {
    neg_cut = 34;
    pos_cut = 52;
  } else if (danger_v >= 5) {
    neg_cut = 24;
    pos_cut = 38;
  }
  if (hv < neg_cut) {
    var neg_ids = ["frail", "anemic", "clumsy", "coward", "winded", "cursed"];
    var pick_id = neg_ids[hash("ng" + ent.id) % neg_ids.length];
    ent.neg_skills = [pick_id];
    var tmp_f = NEG_FX[pick_id];
    if (tmp_f && tmp_f.hp_mul && ent.hp_max) {
      ent.hp_max = Math.max(2, Math.round(ent.hp_max * tmp_f.hp_mul));
      if (ent.hp != null) ent.hp = Math.min(ent.hp_max, ent.hp);
    }
    if (tmp_f && tmp_f.atk_mul && ent.atk != null) ent.atk = Math.max(1, Math.round(ent.atk * tmp_f.atk_mul));
    return;
  }
  if (hv < pos_cut) {
    if (ent.hp_max != null) {
      ent.hp_max += 3;
      if (ent.hp != null) ent.hp = Math.min(ent.hp_max, ent.hp + 3);
      return;
    }
    if (ent.atk != null) {
      ent.atk += 1;
      return;
    }
    if (ent.def != null) ent.def += 1;
  }
}

function job_of(ent) {
  return ent_job_init(ent);
}

function job_stats_apply(ent) {
  if (ent.job_done || !ent.job) return;
  var jd = DATA.jobs[ent.job];
  if (!jd) return;
  if (jd.stats.hp && ent.hp_max) {
    ent.hp_max += jd.stats.hp;
    if (ent.hp != null) ent.hp = Math.min(ent.hp_max, ent.hp + jd.stats.hp);
  }
  if (jd.stats.atk && ent.atk != null) ent.atk += jd.stats.atk;
  if (jd.stats.def && ent.def != null) ent.def += jd.stats.def;
  if (typeof PASSIVE_FX != "undefined" && jd.skill && ent.hp_max) {
    var tmp_p = PASSIVE_FX[jd.skill.id];
    if (tmp_p && tmp_p.hp) {
      ent.hp_max += tmp_p.hp;
      if (ent.hp != null) ent.hp = Math.min(ent.hp_max, ent.hp + tmp_p.hp);
    }
  }
  ent.job_done = 1;
}

function job_flat(ent, key) {
  if (!ent) return 0;
  var jd = DATA.jobs[job_of(ent)];
  if (!jd || !jd.stats[key]) return 0;
  return jd.stats[key];
}

function job_skill(ent) {
  if (!ent) return null;
  var jd = DATA.jobs[job_of(ent)];
  return jd ? jd.skill : null;
}

function job_skill_id(ent) {
  var sk = job_skill(ent);
  return sk ? sk.id : "";
}

function job_turn_heal(ent) {
  var sid = job_skill_id(ent);
  if (sid != "knit" && sid != "bless") return;
  if (ent.hp == null || ent.hp_max == null || ent.hp >= ent.hp_max) return;
  ent.hp = Math.min(ent.hp_max, ent.hp + 1);
}

function job_pack_bonus(ent) {
  if (job_skill_id(ent) != "pack") return 0;
  var near = 0;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent === ent || mob_ent.hp <= 0 || mob_ent.fac != ent.fac) return;
    if (dist(mob_ent.x, mob_ent.y, ent.x, ent.y) <= 4) near++;
  });
  return Math.min(3, near);
}

function job_open_bonus(ent) {
  if (STATE.turn - (ent.job_hit_t || -9999) < 40) return 1;
  return 1.4;
}

function age_text(ent) {
  if (!ent) return "";
  ent_age_init(ent);
  return ent.age + " years";
}

function npc_stat_fill(tmp_n, bp) {
  var st = bp && bp.stats ? bp.stats : null;
  if (!st && BP.has("npc", "villager")) st = BP.get("npc", "villager").stats;
  if (!st) return tmp_n;
  var act_v = tmp_n.act || 1;
  if (tmp_n.hp == null) tmp_n.hp = Math.round(st.hp + (act_v - 1) * 2);
  if (tmp_n.atk == null) tmp_n.atk = Math.round((st.atk || 1) + (act_v - 1) * 0.5);
  if (tmp_n.def == null) tmp_n.def = st.def || 0;
  if (tmp_n.sight == null) tmp_n.sight = st.sight || 5;
  tmp_n.hp_max = tmp_n.hp;
  return tmp_n;
}

function gen_npc(role, wx, wy) {
  bp_boot();
  var act = 1;
  if (STATE) act = STATE.act;
  var bp = BP.get("npc", role) || BP.get("npc", "villager");
  var tmp_n = BP.spawn("npc", bp.id, {
    id: uid(),
    role: role,
    fac: "town",
    x: wx,
    y: wy,
    name: gen_name(flavor_key()),
    sex: chance(0.5) ? "female" : "male",
    act: act,
    age: 18 + (hash("an" + uid()) % 50),
    lifespan: 70 + (hash("lf" + uid()) % 31),
  });
  npc_stat_fill(tmp_n, bp);
  if (tmp_n.gold == null) tmp_n.gold = Math.round(14 + (hash("gd" + tmp_n.id) % 110));
  ent_job_init(tmp_n);
  npc_stock_fill(tmp_n);
  return tmp_n;
}

function gen_npc_wander(role, wx, wy) {
  bp_boot();
  var dg = 4;
  if (STATE && WORLD) dg = danger_at(wx, wy);
  var tmp_s = 1 + dg * 0.3;
  var bp = BP.get("npc", role) || BP.get("npc", "traveler");
  var st = bp.stats || BP.get("npc", "traveler").stats;
  var tmp_n = BP.spawn("npc", bp.id, {
    id: uid(),
    role: role,
    fac: bp.fac,
    wander: 1,
    x: wx,
    y: wy,
    name: gen_name(flavor_key()),
    sex: chance(0.5) ? "female" : "male",
    hp: Math.round(st.hp * tmp_s),
    atk: Math.round(st.atk * tmp_s),
    def: st.def,
    sight: st.sight,
    range: st.range,
    ammo: st.ammo > 0 ? roll(st.ammo, st.ammo + 5) : 0,
  });
  if (bp.ranged_chance && chance(bp.ranged_chance)) {
    tmp_n.range = 3;
    tmp_n.ammo = roll(4, 8);
  }
  if (tmp_n.range > 0) tmp_n.inv.push(gen_ammo("arrow", tmp_n.ammo));
  if (chance(0.4)) tmp_n.inv.push(gen_food_item(pick(["g", "f", "m"])));
  tmp_n.hp_max = tmp_n.hp;
  if (tmp_n.gold == null) tmp_n.gold = Math.round(12 + (hash("gw" + tmp_n.id) % 90));
  tmp_n.age = 18 + (hash("aw" + tmp_n.id) % 50);
  tmp_n.lifespan = 70 + (hash("lf" + tmp_n.id) % 31);
  ent_job_init(tmp_n);
  npc_stock_fill(tmp_n);
  return tmp_n;
}
