var BP = { defs: {} };

function bp_define_mobs() {
  Object.keys(DATA.mobs.species).forEach((flav) => {
    DATA.mobs.species[flav].forEach((nm) => {
      if (BP.has("mob", nm)) return;
      var ranged = DATA.mobs.ranged.indexOf(nm) >= 0 ? 3 : 0;
      BP.def("mob", nm, {
        icon: mob_icon(nm),
        fac: mob_fac(nm),
        ranged: ranged,
        comps: { sight: 6, stun: 0, calm: 0, mark: 0, inv: [] },
        loot: { food: 0.4, ammo: ranged > 0 ? 1 : 0, trinket: 0.22 },
      });
    });
  });
  if (typeof POOLS != "undefined" && POOLS && POOLS.custom_enemies)
    POOLS.custom_enemies.forEach((tmp_c) => {
    if (BP.has("mob", tmp_c.name)) return;
    BP.def("mob", tmp_c.name, {
      icon: mob_icon(tmp_c.name),
      fac: mob_fac(tmp_c.name),
      ranged: tmp_c.range ? 3 : 0,
      custom: tmp_c,
      comps: { sight: 6, stun: 0, calm: 0, mark: 0, inv: [] },
      loot: { food: 0.4, ammo: tmp_c.range ? 1 : 0, trinket: 0.22 },
    });
  });
}

function bp_mob_generic(name) {
  var ranged = DATA.mobs.ranged.indexOf(name) >= 0 ? 3 : 0;
  return BP.def("mob", name, {
    icon: mob_icon(name),
    fac: mob_fac(name),
    ranged: ranged,
    comps: { sight: 6, stun: 0, calm: 0, mark: 0, inv: [] },
    loot: { food: 0.4, ammo: ranged > 0 ? 1 : 0, trinket: 0.22 },
  });
}

function bp_define_fauna() {
  var rows = {
    sheep: { icon: "sheep", hp: 8, atk: 1, def: 0, txt: "A woolly grazer. Harmless unless cornered." },
    cow: { icon: "cow", hp: 14, atk: 3, def: 1, txt: "A broad-horned grazer. Too placid to start a fight." },
    chicken: { icon: "chicken", hp: 6, atk: 1, def: 0, txt: "A small farm fowl. Pecks, then flees." },
    elk: { icon: "sheep", hp: 12, atk: 2, def: 1, txt: "A tall antlered browser of the wilds." },
    goat: { icon: "sheep", hp: 7, atk: 1, def: 0, txt: "A sure-footed climber with a stubborn streak." },
  };
  Object.keys(rows).forEach((kind) => {
    BP.def("fauna", kind, {
      icon: rows[kind].icon,
      fac: "beast",
      comps: { sight: 5, stun: 0, calm: 0, mark: 0, inv: [] },
      stats: { hp: rows[kind].hp, atk: rows[kind].atk, def: rows[kind].def },
      txt: rows[kind].txt,
    });
  });
}

function bp_define_npcs() {
  BP.def("npc", "villager", {
    icon: "folks",
    fac: "town",
    comps: { inv: [], mood: 0 },
    stats: { hp: 14, atk: 2, def: 1, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
    },
  });
  BP.def("npc", "elder", {
    icon: "elder",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 12, atk: 1, def: 1, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
    },
  });
  BP.def("npc", "heal", {
    icon: "heal",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 15, atk: 2, def: 1, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
      ev.price = 10 + 5 * (obj.act || 1);
    },
  });
  var BP_MERCH_TOOLS = ["axe", "pickaxe", "shovel"];
function stock_tool(act) {
  var nm = pick(BP_MERCH_TOOLS);
  var it = {
    id: uid(),
    kind: "weapon",
    slot: "hand",
    name: nm,
    tier: act,
    rar: 1,
    price: nm == "axe" ? 18 : 24,
  };
  it.atk = Math.max(2, Math.round(1 + act * 0.6));
  it.tool = TOOL_BY_NAME[nm];
  item_mass(it);
  return it;
}
BP.def("npc", "merch", {
    icon: "merch",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0, stock: [] },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
      var act = obj.act || 1;
      var cnt = 3 + act;
      for (var idx = 0; idx < cnt; idx++)
        ev.stock.push(
          gen_item(act + roll(0, 1), pick(["weapon", "armor", "trinket", "use"])),
        );
      if (chance(0.6)) ev.stock.push(gen_item(act, "pack"));
      if (chance(0.75)) ev.stock.push(gen_ammo("arrow", roll(8, 20)));
      if (chance(0.4)) ev.stock.push(gen_ammo("stone", roll(8, 20)));
      if (chance(0.7)) ev.stock.push(stock_tool(act));
      if (chance(0.8)) ev.stock.push(gen_mat("wood", roll(4, 10)));
      if (chance(0.8)) ev.stock.push(gen_mat("stone block", roll(3, 8)));
    },
  });
  BP.def("npc", "grocer", {
    icon: "merch",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0, stock: [] },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
      var act = obj.act || 1;
      var stack_n = 4 + act * 2;
      ev.stock.push(stock_use("ration", stack_n));
      ev.stock.push(stock_use("water flask", stack_n));
      if (chance(0.5)) ev.stock.push(stock_use("berry pouch", roll(2, 5)));
      if (chance(0.4)) ev.stock.push(stock_use("dried meat", roll(2, 4)));
    },
  });
  BP.def("npc", "comp", {
    icon: "comp",
    fac: "town",
    comps: { inv: [], bond: 0 },
    stats: { hp: 14, atk: 2, def: 1, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
      ev.cls = pick(POOLS.classes).name;
      ev.secret = pick([
        "fled an arranged marriage",
        "owes a debt to a crime syndicate",
        "is the last of a fallen house",
        "hears a second voice in their head",
        "is hunting their own teacher",
        "carries a letter they dare not open",
      ]);
    },
  });
  BP.def("npc", "guard", {
    icon: "guard",
    fac: "town",
    wander: 1,
    comps: { inv: [], stun: 0, calm: 0 },
    stats: { hp: 20, atk: 5, def: 3, sight: 7, range: 0, ammo: 0 },
  });
  BP.def("npc", "king", {
    icon: "king",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 34, atk: 5, def: 2, sight: 6, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(40, 90);
      ev.hp = 40 + 6 * (obj.act || 1);
      ev.atk = 6 + 2 * (obj.act || 1);
    },
  });
  BP.def("npc", "queen", {
    icon: "queen",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 30, atk: 4, def: 2, sight: 6, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(40, 90);
      ev.hp = 34 + 5 * (obj.act || 1);
      ev.atk = 5 + 2 * (obj.act || 1);
    },
  });
  BP.def("npc", "maid", {
    icon: "maid",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 12, atk: 1, def: 0, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
    },
  });
  BP.def("npc", "priest", {
    icon: "priest",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 14, atk: 2, def: 1, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
      ev.price = 8 + 4 * (obj.act || 1);
    },
  });
  BP.def("npc", "smith", {
    icon: "smith",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0, stock: [] },
    stats: { hp: 20, atk: 4, def: 2, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
      var act = obj.act || 1;
      ev.stock.push(stock_tool(act));
      if (chance(0.7)) ev.stock.push(stock_tool(act));
      var wpn_cnt = 3 + (chance(0.5) ? 1 : 0);
      for (var w_i = 0; w_i < wpn_cnt; w_i++)
        ev.stock.push(gen_item(act + (w_i > 2 ? 1 : 0), "weapon", w_i == 0 ? 2 : 3));
      var arm_cnt = 3 + (chance(0.5) ? 1 : 0);
      for (var a_i = 0; a_i < arm_cnt; a_i++)
        ev.stock.push(gen_item(act + (a_i > 2 ? 1 : 0), "armor", a_i == 0 ? 2 : 3));
      if (chance(0.5)) ev.stock.push(gen_item(act, "trinket"));
      ev.stock.push(gen_mat("wood", roll(4, 8)));
      ev.stock.push(gen_mat("stone block", roll(4, 8)));
      if (chance(0.6)) ev.stock.push(gen_ammo("arrow", roll(8, 16)));
      if (chance(0.4)) ev.stock.push(gen_ammo("stone", roll(8, 16)));
    },
  });
  BP.def("npc", "librarian", {
    icon: "librarian",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 12, atk: 1, def: 1, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
    },
  });
  BP.def("npc", "teacher", {
    icon: "teacher",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 12, atk: 1, def: 1, sight: 5, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(30, 90);
    },
  });
  BP.def("npc", "captain", {
    icon: "guard",
    fac: "town",
    spec: 1,
    comps: { inv: [], mood: 0 },
    stats: { hp: 26, atk: 6, def: 3, sight: 7, range: 0, ammo: 0 },
    build: (ev, obj) => {
      ev.mood = roll(40, 90);
      ev.hp = 30 + 5 * (obj.act || 1);
      ev.atk = 7 + 2 * (obj.act || 1);
    },
  });
  BP.def("npc", "traveler", {
    icon: "traveler",
    fac: "wanderer",
    wander: 1,
    comps: { inv: [], stun: 0, calm: 0 },
    stats: { hp: 12, atk: 3, def: 1, sight: 6, range: 0, ammo: 0 },
  });
  BP.def("npc", "hunter", {
    icon: "hunter",
    fac: "wanderer",
    wander: 1,
    comps: { inv: [], stun: 0, calm: 0 },
    stats: { hp: 14, atk: 5, def: 2, sight: 8, range: 4, ammo: 5 },
  });
  BP.def("npc", "adventurer", {
    icon: "adventurer",
    fac: "wanderer",
    wander: 1,
    comps: { inv: [], stun: 0, calm: 0 },
    stats: { hp: 18, atk: 6, def: 2, sight: 8, range: 3, ammo: 4 },
    ranged_chance: 0.5,
  });
  BP.def("npc", "raider", {
    icon: "raider",
    fac: "bandit",
    wander: 1,
    comps: { inv: [], stun: 0, calm: 0 },
    stats: { hp: 16, atk: 5, def: 2, sight: 7, range: 0, ammo: 0 },
    ranged_chance: 0.5,
  });
}

function bp_define_ui() {
  BP.def("ui", "statbar", {
    comps: { width: 104, height: 13, cls: "" },
  });
  BP.def("ui", "xpbar", {
    comps: { cls: "xp grow", height: 13 },
  });
  BP.def("ui", "carrybar", {
    comps: { cls: "wp", height: 13 },
  });
  BP.def("ui", "questbar", {
    comps: { cls: "qbar", height: 13 },
  });
  BP.def("ui", "topbar", {
    comps: {
      bars: [
        {
          kind: "hp",
          lbl: "HP",
          cls: "",
          tip: "HP {v}/{m} — wounds and vitals. Rest at inns or camps, use healing items, or see a healer NPC.",
        },
        {
          kind: "mp",
          lbl: "MP",
          cls: "mp",
          tip: "MP {v}/{m} — mana for skills. Rest, mana fonts in the skill tree and some items restore it.",
        },
        {
          kind: "stam",
          lbl: "ST",
          cls: "st",
          tip: "Stamina {v}/{m} — spent by swimming and hard travel. Regenerates a little every turn.",
        },
        {
          kind: "feed",
          lbl: "HU",
          cls: "hu",
          tip: "Hunger {v}/{m} — eat food before it empties. Starving slowly drains HP. Auto eat and drink can be toggled in Settings.",
        },
        {
          kind: "hydr",
          lbl: "TH",
          cls: "mp",
          tip: "Thirst {v}/{m} — drink flasks, town wells and open water. Dehydration drains HP faster than hunger.",
        },
      ],
    },
  });
}

function bp_boot() {
  if (BP._booted) return;
  BP._booted = true;
  bp_define_mobs();
  bp_define_fauna();
  bp_define_npcs();
  bp_define_ui();
}

BP.def = function (kind, id, spec) {
  spec.kind = kind;
  spec.id = id;
  BP.defs[kind + ":" + id] = spec;
  return spec;
};
BP.get = function (kind, id) {
  return BP.defs[kind + ":" + id] || null;
};
BP.has = function (kind, id) {
  return !!BP.defs[kind + ":" + id];
};
BP.list = function (kind) {
  var out = [];
  Object.keys(BP.defs).forEach((key) => {
    if (key.indexOf(kind + ":") == 0) out.push(BP.defs[key]);
  });
  return out;
};
BP.spawn = function (kind, id, over) {
  var bp = BP.get(kind, id);
  if (!bp) return null;
  var list = {};
  var base = bp.base || {};
  Object.keys(base).forEach((key) => {
    list[key] = Array.isArray(base[key]) ? base[key].slice() : base[key];
  });
  var comps = bp.comps || {};
  Object.keys(comps).forEach((k2) => {
    list[k2] = Array.isArray(comps[k2]) ? comps[k2].slice() : comps[k2];
  });
  list.bp = kind + ":" + id;
  if (bp.build) bp.build(list, over || {});
  if (over) {
    Object.keys(over).forEach((k3) => {
      list[k3] = over[k3];
    });
  }
  return list;
};
BP.mob_scale = function (danger, boss, dial) {
  var hp_mul = 1,
    atk_mul = 1,
    gold_mul = 1,
    xp_mul = 1,
    title_bonus = 0;
  if (boss) {
    hp_mul = 2.2;
    atk_mul = 1.4;
    gold_mul = 8;
    xp_mul = 4;
    title_bonus = 2;
  }
  return {
    hp: Math.round((12 + danger * 7) * hp_mul * dial),
    atk: Math.round((3 + danger * 1.9) * atk_mul * dial),
    gold_mul: gold_mul,
    xp: Math.round((8 + danger * 7) * xp_mul),
    def: Math.round(danger * 0.8),
    title_bonus: title_bonus,
  };
};
