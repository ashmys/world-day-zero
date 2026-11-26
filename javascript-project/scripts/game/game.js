var STATE = null;
var DAY_LEN = 1440;
var HAND_SLOT_KEYS = ["hand_l", "hand_r", "hand_b1", "hand_b2"];
var DAWN_END = 300;
var DAY_END = 1080;
var DUSK_END = 1200;
var DUSK_SPAN = 120;
var MOON_CYCLE = 8;
var SEE_LIGHT = 0.3;
var TORCH_R = 12;
var LIGHT_SOURCES = null;
var LIGHT_SOURCE_TURN = -1;
var LIGHT_SOURCE_Z = -1;
var LIGHT_GRID = null;
var LIGHT_TINT = null;
var LIGHT_IX = null;
var LIGHT_IY = null;
var LIGHT_LV = null;
var LIGHT_TX = null;
var LIGHT_TY = null;
var LIGHT_TW = null;
var LIGHT_TR = null;
var LIGHT_N = 0;
var LIGHT_TN = 0;
var LIGHT_GRID_KEY = "";
var INTERACT_CHARS = "pPEWDovwrcdAYZX";

function eff_mob() {
  var tmp_m = STATE.dials.mob;
  STATE.twists.forEach((tmp_t) => {
    if (tmp_t.fx && tmp_t.fx.mob) tmp_m += tmp_t.fx.mob;
  });
  return tmp_m;
}

function eff_price() {
  var tmp_p = 1;
  STATE.twists.forEach((tmp_t) => {
    if (tmp_t.fx && tmp_t.fx.price) tmp_p *= tmp_t.fx.price;
  });
  return tmp_p;
}

function hero() {
  return STATE.hero;
}

function day_clock() {
  return STATE.time.clock;
}

function day_phase() {
  var tmp_c = STATE.time.clock;
  if (tmp_c < DAWN_END) return "night";
  if (tmp_c < DAWN_END + 120) return "dawn";
  if (tmp_c < DAY_END) return "day";
  if (tmp_c < DUSK_END) return "dusk";
  return "night";
}

function is_night() {
  return day_phase() == "night";
}

function moon_phase() {
  return ((STATE.day - 1) % MOON_CYCLE + MOON_CYCLE) % MOON_CYCLE;
}

function moon_light() {
  var ph = moon_phase();
  var table = [1, 0.72, 0.45, 0.2, 0.05, 0.2, 0.45, 0.72];
  return table[ph];
}

function moon_name() {
  return [
    "full",
    "waning gibbous",
    "last quarter",
    "waning crescent",
    "new",
    "waxing crescent",
    "first quarter",
    "waxing gibbous",
  ][moon_phase()];
}

function full_moon() {
  return moon_phase() == 0;
}

function night_floor() {
  return 0.12 + 0.33 * moon_light();
}

function ambient_light() {
  if (WORLD && WORLD.z >= 1) return 0;
  var tmp_c = day_clock();
  if (tmp_c >= DAWN_END + 120 && tmp_c < DAY_END) return 1;
  if (tmp_c >= DAWN_END && tmp_c < DAWN_END + 120)
    return night_floor() + (1 - night_floor()) * ((tmp_c - DAWN_END) / 120);
  if (tmp_c >= DAY_END && tmp_c < DUSK_END)
    return 1 - (1 - night_floor()) * ((tmp_c - DAY_END) / (DUSK_END - DAY_END));
  return night_floor();
}

function light_sources() {
  if (!STATE) return [];
  if (LIGHT_SOURCE_TURN == STATE.turn && LIGHT_SOURCE_Z == (WORLD.z || 0) && LIGHT_SOURCES) return LIGHT_SOURCES;
  LIGHT_SOURCES = [];
  if (WORLD.z < 1) {
    WORLD.towns.forEach((tmp_t) => {
      LIGHT_SOURCES.push({ x: tmp_t.x, y: tmp_t.y, r: 16, l: 0.95 });
    });
    WORLD.pois.forEach((tmp_p) => {
      if (tmp_p.k == "camp") LIGHT_SOURCES.push({ x: tmp_p.x, y: tmp_p.y, r: 6, l: 0.85 });
      else if (tmp_p.k == "rift")
        LIGHT_SOURCES.push({ x: tmp_p.x, y: tmp_p.y, r: 9, l: 0.7, rift: 1 });
    });
  }
  campfire_lights();
  torch_obj_lights();
  LIGHT_SOURCE_TURN = STATE.turn;
  LIGHT_SOURCE_Z = WORLD.z || 0;
  return LIGHT_SOURCES;
}

function torch_obj_lights() {
  if (typeof CS == "undefined" || !WORLD.chunks) return;
  var hero_ent = hero();
  var cx0 = chunk_of_x(hero_ent.pos.x),
    cy0 = chunk_of_x(hero_ent.pos.y);
  for (var cy = cy0 - 1; cy <= cy0 + 1; cy++)
    for (var cx = cx0 - 1; cx <= cx0 + 1; cx++) {
      var ck = WORLD.chunks[chunk_key(cx, cy)];
      if (!ck || typeof ck.t != "string") continue;
      for (var idx = 0; idx < ck.t.length; idx++) {
        var ch = ck.t[idx];
        if (ch != "t" && ch != "C" && ch != "F") continue;
        var wx = cx * CS + (idx % CS),
          wy = cy * CS + Math.floor(idx / CS);
        if (typeof obj_at != "function") return;
        var tmp_o = obj_at(wx, wy);
        if (!tmp_o || tmp_o.k != "torch") continue;
        LIGHT_SOURCES.push({ x: wx, y: wy, r: 9, l: 0.88, torch: 1 });
      }
    }
  if (STATE.extra_objs) {
    for (var ok in STATE.extra_objs) {
      var kind_v = STATE.extra_objs[ok];
      if (kind_v != "torch" && kind_v != "lantern") continue;
      var zpos = ok.indexOf(":");
      var key_z = zpos >= 0 ? +ok.slice(0, zpos) : 0;
      if (key_z != (WORLD.z || 0)) continue;
      var xy = zpos >= 0 ? ok.slice(zpos + 1) : ok;
      var op = xy.split(",");
      var ox = +op[0],
        oy = +op[1];
      if (Math.abs(ox - hero_ent.pos.x) > 48 || Math.abs(oy - hero_ent.pos.y) > 48) continue;
      LIGHT_SOURCES.push({ x: ox, y: oy, r: 9, l: 0.85, torch: 1 });
    }
  }
}

function campfire_lights() {
  if (typeof CS == "undefined" || !WORLD.chunks) return;
  var hero_ent = hero();
  var cx0 = chunk_of_x(hero_ent.pos.x),
    cy0 = chunk_of_x(hero_ent.pos.y);
  for (var cy = cy0 - 1; cy <= cy0 + 1; cy++)
    for (var cx = cx0 - 1; cx <= cx0 + 1; cx++) {
      var ck = WORLD.chunks[chunk_key(cx, cy)];
      if (!ck || typeof ck.t != "string") continue;
      for (var idx = 0; idx < ck.t.length; idx++) {
        if (ck.t[idx] != "c") continue;
        LIGHT_SOURCES.push({
          x: cx * CS + (idx % CS),
          y: cy * CS + Math.floor(idx / CS),
          r: 11,
          l: 0.9,
        });
      }
    }
}

function hero_torch_lit() {
  if (!STATE || !STATE.hero || !STATE.hero.torch_on) return false;
  var found = false;
  STATE.hero.bag.forEach((it) => {
    if (it.torch) found = true;
  });
  var hero_ent = hero();
  HAND_SLOT_KEYS.forEach((slot) => {
    var git = hero_ent.gear && hero_ent.gear[slot];
    if (git && git.torch) found = true;
  });
  if (!found) STATE.hero.torch_on = 0;
  return found;
}

function light_falloff(l_val, rad, dd) {
  if (dd >= rad) return 0;
  return l_val * (1 - dd / rad);
}

function light_at(wx, wy) {
  var tmp_v = ambient_light();
  if (tmp_v >= 1) return 1;
  var srcs = light_sources();
  for (var idx = 0; idx < srcs.length; idx++) {
    var tmp_s = srcs[idx];
    if (Math.abs(wx - tmp_s.x) > tmp_s.r || Math.abs(wy - tmp_s.y) > tmp_s.r) continue;
    var dist_val = dist(wx, wy, tmp_s.x, tmp_s.y);
    if (dist_val > tmp_s.r) continue;
    var tmp_l = light_falloff(tmp_s.l, tmp_s.r, dist_val);
    if (tmp_l > tmp_v) tmp_v = tmp_l;
  }
  if (typeof hero_torch_lit == "function" && hero_torch_lit()) {
    var hero_ent = hero();
    if (Math.abs(wx - hero_ent.pos.x) <= TORCH_R && Math.abs(wy - hero_ent.pos.y) <= TORCH_R) {
      var td = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
      if (td <= TORCH_R) {
        var tl = light_falloff(1, TORCH_R, td);
        if (tl > tmp_v) tmp_v = tl;
      }
    }
  }
  return tmp_v;
}

function lit_here(wx, wy) {
  return light_at(wx, wy) >= SEE_LIGHT;
}

function light_grid_reset() {
  LIGHT_GRID = null;
  LIGHT_TINT = null;
  LIGHT_IX = null;
  LIGHT_IY = null;
  LIGHT_LV = null;
  LIGHT_TX = null;
  LIGHT_TY = null;
  LIGHT_TW = null;
  LIGHT_TR = null;
  LIGHT_N = 0;
  LIGHT_TN = 0;
  LIGHT_GRID_KEY = "";
}

function light_grid_pack(grid, tint) {
  LIGHT_N = grid.size;
  LIGHT_IX = new Int32Array(LIGHT_N);
  LIGHT_IY = new Int32Array(LIGHT_N);
  LIGHT_LV = new Float32Array(LIGHT_N);
  var at = 0;
  grid.forEach((lv, lkey) => {
    var cut = lkey.indexOf(",");
    LIGHT_IX[at] = +lkey.slice(0, cut);
    LIGHT_IY[at] = +lkey.slice(cut + 1);
    LIGHT_LV[at] = lv;
    at++;
  });
  LIGHT_TN = tint.size;
  LIGHT_TX = new Int32Array(LIGHT_TN);
  LIGHT_TY = new Int32Array(LIGHT_TN);
  LIGHT_TW = new Float32Array(LIGHT_TN);
  LIGHT_TR = new Float32Array(LIGHT_TN);
  var tat = 0;
  tint.forEach((tv, tkey) => {
    var tcut = tkey.indexOf(",");
    LIGHT_TX[tat] = +tkey.slice(0, tcut);
    LIGHT_TY[tat] = +tkey.slice(tcut + 1);
    LIGHT_TW[tat] = tv ? tv.warm : 0;
    LIGHT_TR[tat] = tv ? tv.rift : 0;
    tat++;
  });
}

function light_grid_build() {
  var grid = new Map();
  var tint = new Map();
  var hero_ent = hero();
  var srcs = light_sources().slice();
  var moon_l = typeof moon_light == "function" ? moon_light() : full_moon() ? 1 : 0.05;
  if (moon_l > 0.12) srcs.push({ x: hero_ent.pos.x, y: hero_ent.pos.y, r: 5 + 7 * moon_l, l: 0.12 + 0.2 * moon_l });
  if (typeof hero_torch_lit == "function" && hero_torch_lit())
    srcs.push({ x: hero_ent.pos.x, y: hero_ent.pos.y, r: TORCH_R, l: 1, warm: 1 });
  srcs.push({ x: hero_ent.pos.x, y: hero_ent.pos.y, r: 4, l: 0.7 });
  srcs.forEach((s) => {
    var rad = Math.ceil(s.r);
    for (var dy = -rad; dy <= rad; dy++)
      for (var dx = -rad; dx <= rad; dx++) {
        var dd = Math.sqrt(dx * dx + dy * dy);
        if (dd > s.r) continue;
        if (dd > 1.6 && !los_clear(s.x, s.y, s.x + dx, s.y + dy)) continue;
        var lv = light_falloff(s.l, s.r, dd);
        if (lv <= 0.03) continue;
        var key = s.x + dx + "," + (s.y + dy);
        var old = grid.get(key);
        if (old == null || old < lv) grid.set(key, lv);
        if (s.warm || s.torch || s.rift) {
          var told = tint.get(key);
          var tv = { warm: 0, rift: 0 };
          if (told) tv = told;
          if ((s.warm || s.torch) && tv.warm < lv) tv.warm = lv;
          if (s.rift && tv.rift < lv) tv.rift = lv;
          tint.set(key, tv);
        }
      }
  });
  LIGHT_TINT = tint;
  light_grid_pack(grid, tint);
  return grid;
}

function light_grid_at(wx, wy) {
  var key = STATE.turn + ":" + (WORLD.z || 0);
  if (!LIGHT_GRID || LIGHT_GRID_KEY != key) {
    LIGHT_GRID = light_grid_build();
    LIGHT_GRID_KEY = key;
  }
  return LIGHT_GRID.get(wx + "," + wy) || 0;
}

function light_tint_at(wx, wy) {
  light_grid_at(wx, wy);
  return LIGHT_TINT ? LIGHT_TINT.get(wx + "," + wy) || null : null;
}

function night_dark() {
  if (WORLD && WORLD.z >= 1) return 0.62;
  var tmp_c = day_clock();
  var peak = 0.58 - 0.24 * moon_light();
  if (tmp_c >= DAWN_END && tmp_c < DAY_END) return 0;
  if (tmp_c >= DAY_END && tmp_c < DUSK_END)
    return peak * ((tmp_c - DAY_END) / (DUSK_END - DAY_END));
  if (tmp_c >= DUSK_END || tmp_c < DAWN_END) {
    var til_dawn = 0;
    if (tmp_c < DAWN_END) til_dawn = DAWN_END - tmp_c;
    else til_dawn = DAY_LEN - tmp_c + DAWN_END;
    if (til_dawn >= DUSK_SPAN) return peak;
    return peak * (til_dawn / DUSK_SPAN);
  }
  return peak;
}

function advance_time() {
  var before = day_phase();
  STATE.time.clock++;
  if (STATE.time.clock >= DAY_LEN) {
    STATE.time.clock = 0;
    STATE.day++;
    log("Time: day " + STATE.day + " begins.", "sys");
  }
  var after = day_phase();
  if (before != after) {
    if (after == "night") {
      log("Time: night falls. Moon: " + moon_name() + ".", "sys");
      if (moon_light() >= 0.7) log("Moonlight lifts visibility tonight.", "sys");
      else if (moon_light() <= 0.1) log("New moon: the dark hides all that carries no light.", "sys");
    }
    if (after == "dawn") log("Time: sunrise. The sky lightens.", "sys");
    if (after == "day") log("Time: full daylight.", "sys");
    if (after == "dusk") log("Time: sunset. Light fades.", "sys");
  }
}

function day_time_text() {
  var tmp_c = day_clock();
  var hh = Math.floor(tmp_c / 60),
    mm = tmp_c % 60;
  return (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
}

function depth_tag_text() {
  if (!WORLD || !WORLD.z) return "";
  if (WORLD.z == 1) return " · underground";
  return " · depth " + WORLD.z;
}

function mob_at(wx, wy) {
  ix_ready();
  var tmp_b = WORLD.ix.m.get(gkey(wx, wy));
  if (!tmp_b) return null;
  for (var idx = 0; idx < tmp_b.length; idx++) {
    var tmp_m = tmp_b[idx];
    if (tmp_m.hp > 0) return tmp_m;
  }
  return null;
}

function npc_at(wx, wy) {
  ix_ready();
  var tmp_b = WORLD.ix.n.get(gkey(wx, wy));
  if (!tmp_b) return null;
  return tmp_b.length ? tmp_b[0] : null;
}

function ground_at(wx, wy) {
  var best = null;
  WORLD.ground.forEach((tmp_g) => {
    if (tmp_g.x != wx || tmp_g.y != wy) return;
    if (best && ground_rank(best) <= ground_rank(tmp_g)) return;
    best = tmp_g;
  });
  return best;
}

function ground_rank(tmp_g) {
  var kind_rank = { chest: 0, gold: 1, plant: 2, item: 3 };
  var base = kind_rank[tmp_g.kind];
  if (base == null) base = 4;
  var tie = 0;
  if (tmp_g.it && tmp_g.it.id != null) tie = tmp_g.it.id % 100000;
  else if (tmp_g.kind == "gold" && tmp_g.n != null) tie = 50000 - Math.min(49999, tmp_g.n);
  return base * 100000 + tie;
}

function ground_clean() {
  if (!WORLD || !WORLD.ground) return 0;
  var before = WORLD.ground.length;
  WORLD.ground = WORLD.ground.filter((tmp_g) => {
    if (tmp_g.kind == "gold") return (tmp_g.n || 0) > 0;
    if (tmp_g.kind == "item" || tmp_g.kind == "plant") {
      if (!tmp_g.it) return false;
      if (tmp_g.it.n != null && (tmp_g.it.n || 0) <= 0) return false;
      return true;
    }
    if (tmp_g.kind == "chest") return !!tmp_g.it;
    return true;
  });
  return before - WORLD.ground.length;
}

function ground_cache_bump(wx, wy) {
  var tmp_c = WORLD.chunks[chunk_key(chunk_of_x(wx), chunk_of_x(wy))];
  if (tmp_c) cache_chunk_store(tmp_c, cache_chunk_pack(tmp_c));
}

function boss_for(tmp_a) {
  tmp_a = tmp_a || STATE.act;
  if (tmp_a >= STATE.size) return STATE.threat.name;
  return STATE.act_bosses[tmp_a - 1];
}

function goal_for(tmp_a) {
  return STATE.act_goals[(tmp_a || STATE.act) - 1];
}

function lair_for(tmp_a) {
  return WORLD.pois.find((tmp_p) => tmp_p.k == "lair" && tmp_p.act == (tmp_a || STATE.act));
}

function goal_text(tmp_a) {
  tmp_a = tmp_a || STATE.act;
  var tmp_g = goal_for(tmp_a),
    tmp_l = lair_for(tmp_a);
  var lair_name = "the deep";
  if (tmp_l) lair_name = tmp_l.name;
  return tmp_g.txt.replace("{boss}", boss_for(tmp_a)).replace("{lair}", lair_name);
}

function site_for(tmp_a) {
  var tmp_g = goal_for(tmp_a),
    a2 = tmp_a || STATE.act;
  if (tmp_g.t == "slay") return lair_for(a2);
  if (tmp_g.t == "find") return WORLD.pois.find((tmp_p) => tmp_p.k == "ruin" && tmp_p.act == a2);
  if (tmp_g.t == "seal") return WORLD.pois.find((tmp_p) => tmp_p.k == "rift" && tmp_p.act == a2);
  return nearest_town();
}

function nearest_town() {
  var hero_ent = hero(),
    best = null,
    bd = 99999;
  WORLD.towns.forEach((tmp_p) => {
    var dist_val = dist(hero_ent.pos.x, hero_ent.pos.y, tmp_p.x, tmp_p.y);
    if (dist_val < bd) {
      bd = dist_val;
      best = tmp_p;
    }
  });
  return best;
}

function town_at(wx, wy) {
  var dist_val = WORLD.towns.find((tmp_p) => dist(tmp_p.x, tmp_p.y, wx, wy) <= (tmp_p.r || TOWN_R));
  if (dist_val) return dist_val.name;
  return "town";
}

function new_state(obj) {
  set_seed(obj.seed || rand_seed_text());
  UID = 0;
  STATE = {
    v: 4,
    seed_text: seed_text,
    seed_base: hash(seed_text),
    mode: obj.mode,
    size: obj.size,
    act: 1,
    permadeath: !!obj.permadeath,
    endless: !!obj.endless,
    npcs_on: obj.npcs_on !== false,
    flavor: obj.flavor || { fan: 2, grim: 2, sys: 2 },
    dials: obj.dials || { mob: 1, loot: 1, danger: 1 },
    world: { name: gen_world_name() },
    flags: {},
    hints: {},
    intro_seen: 0,
    day: 1,
    time: { clock: 360 },
    rel: {},
    fac_aggro: {},
    turn: 0,
    steps: 0,
    floors: 0,
    npcs: { comps: [], love: null, rival: null },
    quests: { side: [], done: [] },
    searched: {},
    spot: {},
    rel_known: {},
    act_bosses: [],
    act_goals: [],
    twist_queue: [],
    twists: [],
    threat: null,
    phase: "play",
    known: 0,
    seen_towns: [],
    met: {},
    npc_rel: {},
    obj_dead: {},
    extra_objs: {},
    doors: {},
    bed_claims: {},
    chest_store: {},
    obj_regrow: {},
    grow_count: {},
    sleep: null,
    chest_store: {},
    obj_regrow: {},
    grow_count: {},
    sleep: null,
    ev_cd: 0,
    started: Date.now(),
    checkpoint: null,
    rough_known: {},
    death_cause: "",
    dev_run: 0,
  };
}

function start_run(obj) {
  new_state(obj);
  STATE.slot = "auto";
  if (STATE.mode == "random") {
    STATE.dials = {
      mob: +(0.5 + rnd() * 1.5).toFixed(2),
      loot: +(0.5 + rnd() * 1.5).toFixed(2),
      danger: +(0.5 + rnd() * 1.5).toFixed(2),
      need: +(0.5 + rnd() * 1.5).toFixed(2),
    };
    var fl = pick(DATA.flavors);
    STATE.flavor = fl.mix;
    STATE.size = pick([3, 5, 8]);
  }
  var md = mode_def(STATE.mode);
  if (md) {
    if (md.mob) STATE.dials.mob = +(STATE.dials.mob * md.mob).toFixed(2);
    if (md.loot) STATE.dials.loot = +(STATE.dials.loot * md.loot).toFixed(2);
    if (md.need) STATE.dials.need = +((STATE.dials.need || 1) * md.need).toFixed(2);
  }
  if (STATE.mode == "roleplay") STATE.roleplay = 1;
  if (SET.dev_mode && STATE.mode != "custom") STATE.dev_run = 1;
  STATE.spawn_town = obj.spawn == "town";
  BASE = STATE.seed_base;
  STATE.flavor_key = flavor_key();
  gen_story();
  STATE.hero = gen_hero(
    obj.origin || "reborn",
    obj.cls || "sword",
    obj.race || "human",
    obj.ex,
  );
  plan_world();
  STATE.lore = gen_lore();
  place_hero();
  for (var idx = 1; idx < STATE.act; idx++) STATE.flags["done" + idx] = 1;
  init_quests();
  ach_earn("run1");
  ach_note_seed(STATE.seed_text);
  init_relations();
  LOG.lines = [];
  log("Run started. World: " + STATE.world.name + ". Seed: " + STATE.seed_text + ".", "sys");
  if (STATE.wild_spawn) log("You wake in the wilds, far from any town. The nearest settlement lies somewhere ahead.", "sys");
  if (STATE.known) log("Origin effect: world events match novel knowledge.", "sys");
  set_checkpoint();
  auto_save();
  enter_game();
}

function gen_story() {
  var pool = shuffle(DATA.goals.slice());
  var goals = [];
  for (var idx = 1; idx <= STATE.size; idx++) {
    var goal = { t: "slay", txt: "March on {lair} and end {boss}." };
    if (idx < STATE.size) goal = pool.pop();
    goals.push(goal);
  }
  STATE.act_goals = goals;
  STATE.threat = pick(DATA.threats);
  STATE.act_bosses = shuffle(
    DATA.mobs.boss_names.filter((tmp_b) => tmp_b != STATE.threat.name),
  ).slice(0, Math.max(0, STATE.size - 1));
  STATE.twist_queue = shuffle(DATA.twists.slice()).slice(0, clamp(STATE.size - 1, 0, 5));
}

function gen_lore() {
  var town0 = WORLD.towns[0] ? WORLD.towns[0].name : "the first town";
  return {
    world: pick(DATA.lore_world).replace(/\{world\}/g, STATE.world.name),
    origin: pick(DATA.lore_origin).replace(/\{town\}/g, town0),
    threat: pick(DATA.lore_threat)
      .replace(/\{threat\}/g, STATE.threat.name)
      .replace(/\{lair\}/g, STATE.threat.lair_txt),
  };
}

function hint(key, msg) {
  if (!STATE || STATE.phase != "play") return;
  STATE.hints = STATE.hints || {};
  if (STATE.hints[key]) return;
  STATE.hints[key] = 1;
  notify(msg);
}

function run_to_menu() {
  if (!STATE) return;
  if (STATE.phase == "play") auto_save();
  stop_walk();
  if (typeof bar_hold_stop == "function") bar_hold_stop();
  if (typeof pause_walk == "function") pause_walk();
  if (typeof travel_cancel == "function" && typeof TRV != "undefined" && TRV) travel_cancel("Travel cancelled.");
  if (typeof BLD != "undefined" && BLD) build_cancel(null);
  THROW = null;
  SHOOT_TGT = null;
  TGT = null;
  if (typeof tgt_chip_hide == "function") tgt_chip_hide();
  if (typeof bld_chip_hide == "function") bld_chip_hide();
  STATE.phase = "menu";
  UI.started = false;
  if (typeof AUD != "undefined" && AUD.bgm) AUD.bgm("menu");
}

function wild_spot_near(bx, by) {
  for (var count = 0; count < 200; count++) {
    var jx = Math.round((cell_hash(bx, by, 930 + count) * 2 - 1) * 30);
    var jy = Math.round((cell_hash(bx, by, 1230 + count) * 2 - 1) * 30);
    var cx = bx + jx,
      cy = by + jy;
    if (!find_wild_open(cx, cy)) continue;
    if (town_edge_dist(cx, cy) < 5) continue;
    if (river_char(cx, cy, "g")) continue;
    return { x: cx, y: cy };
  }
  return { x: bx, y: by };
}

function place_hero() {
  var hero_ent = hero();
  var t0 = town_pos(0, 0);
  var wild = !STATE.spawn_town && cell_hash(0, 0, 917) < 0.45;
  var anchor = { x: t0.x, y: t0.y };
  if (wild) {
    var ha = cell_hash(0, 0, 919) * Math.PI * 2;
    var hr = 60 + cell_hash(0, 0, 921) * 110;
    anchor = wild_spot_near(t0.x + Math.round(Math.cos(ha) * hr), t0.y + Math.round(Math.sin(ha) * hr));
  }
  hero_ent.pos = { x: anchor.x, y: anchor.y, z: 0 };
  ensure_chunks();
  var tmp_t = wild ? anchor : WORLD.towns[0] || { x: t0.x, y: t0.y };
  if (!wild) STATE.seen_towns.push(tmp_t.name);
  ACH.counters.towns = STATE.seen_towns.length;
  if (wild) STATE.wild_spawn = 1;
  var spot = null;
  for (var count = 0; count < 4 && !spot; count++)
    for (var dy = -count; dy <= count && !spot; dy++)
      for (var dx = -count; dx <= count && !spot; dx++) {
        if (
          passable(tmp_t.x + dx, tmp_t.y + dy) &&
          !mob_at(tmp_t.x + dx, tmp_t.y + dy) &&
          !npc_at(tmp_t.x + dx, tmp_t.y + dy)
        )
          spot = { x: tmp_t.x + dx, y: tmp_t.y + dy };
      }
  if (spot) hero_ent.pos = spot;
  fov();
}

function enter_game(from_load) {
  if (typeof UI !== "undefined" && UI.enter) UI.enter();
  refresh();
}

function refresh() {
  if (typeof UI !== "undefined" && UI.refresh) UI.refresh();
}

function danger_now() {
  return danger_at(hero().pos.x, hero().pos.y);
}

function danger_for(tmp_a) {
  return clamp(Math.round(1 + tmp_a * 1.2 + STATE.dials.danger * 2), 2, 13);
}

function tile_interactable(wx, wy) {
  var ch = tile_at(wx, wy);
  if (ch && INTERACT_CHARS.indexOf(ch) >= 0) return true;
  var tmp_g = ground_at(wx, wy);
  if (tmp_g && tmp_g.kind == "chest") return true;
  return false;
}

function player_act(kind, dx, dy) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return;
  if (TRV) {
    travel_cancel("Travel cancelled.");
    return;
  }
  if (STATE.counter_debt) {
    STATE.counter_debt = 0;
    log("You are still recovering from the counterattack — the turn slips by.", "sys");
    end_turn();
    refresh();
    return;
  }
  var hero_ent = hero(),
    acted = false;
  if (kind == "move") acted = move_player(dx, dy);
  if (kind == "swap") acted = swap_try(dx, dy);
  if (kind == "wait") {
    if (tile_interactable(hero_ent.pos.x, hero_ent.pos.y)) {
      acted = interact();
      if (acted) {
        end_turn();
        refresh();
        return;
      }
    }
    log("Player waits " + numx(1) + " turn.");
    acted = true;
  }
  if (kind == "pickup") {
    acted = pickup();
  }
  if (kind == "interact") {
    acted = interact();
  }
  if (kind == "defend") {
    var ddef = calc_derived(hero_ent);
    hero_ent.buff.def = { v: 4 + Math.round(ddef.def * 0.1), t: 2 };
    log("Player braces: defense +" + hero_ent.buff.def.v + " for 2 turns.", "good");
    acted = true;
  }
  if (kind == "sleep") {
    sleep(false);
    acted = false;
  }
  if (kind == "talk") {
    var tmp_n = adj_npc();
    if (!tmp_n && tree_rank(hero_ent, "telepathy") > 0) {
      var best_t = null,
        bd_t = 1e9;
      WORLD.npcs.forEach((tmp_w) => {
        if (!tmp_w || stance(tmp_w.fac, "player") < 0) return;
        if (tmp_w.hp != null && tmp_w.hp <= 0) return;
        var d2 = dist(hero_ent.pos.x, hero_ent.pos.y, tmp_w.x, tmp_w.y);
        if (d2 < bd_t) {
          bd_t = d2;
          best_t = tmp_w;
        }
      });
      tmp_n = best_t;
      if (tmp_n) log("Telepathy: your mind touches " + entx(tmp_n.name) + " across " + Math.round(bd_t) + " tiles.", "good");
    }
    if (tmp_n) {
      interact_npc(tmp_n);
      acted = false;
    } else log("Talk failed: no NPC adjacent.");
  }
  if (acted) {
    end_turn();
    if (
      kind == "move" &&
      STATE.phase == "play" &&
      is_swim(hero().pos.x, hero().pos.y)
    ) {
      log("Swimming takes twice the effort — another turn passes.", "sys");
      end_turn();
    }
    if (STATE.phase == "play" && !STATE.dying && typeof skill_auto_tick == "function")
      skill_auto_tick();
    if (typeof REN !== "undefined") {
      REN.free = false;
      REN.follow();
    }
  }
  refresh();
}

function carry_locked() {
  if (!STATE || !STATE.hero) return false;
  var caps = carry_caps(STATE.hero);
  return bag_weight(STATE.hero) >= caps.w_over - 1e-6;
}

function move_player(dx, dy) {
  var hero_ent = hero();
  if (STATE.sleep && typeof sleep_move_break == "function") sleep_move_break();
  if (carry_locked()) {
    log("You are too weighed down to move — drop something from your pack first.", "warn");
    return false;
  }
  var nx = hero_ent.pos.x + dx,
    ny = hero_ent.pos.y + dy;
  var from_x = hero_ent.pos.x,
    from_y = hero_ent.pos.y;
  var mob_ent = mob_at(nx, ny);
  if (mob_ent) {
    if (stance(mob_ent.fac, "player") < 0 || mob_ent.player_aggressor || fac_aggro(mob_ent.fac)) {
      if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, nx, ny)) {
        log("Move blocked: no clear line to strike " + mob_ent.name + ".");
        return false;
      }
      swing(mob_ent);
      return true;
    }
    var bact = SET.act_beast || "attack";
    if (bact == "attack" && melee_line(hero_ent.pos.x, hero_ent.pos.y, nx, ny)) {
      swing(mob_ent);
      return true;
    }
    if (bact == "swap") {
      swap_ent_tiles(mob_ent);
      return true;
    }
    shoo_mob(mob_ent);
    return true;
  }
  var npc_ent = npc_at(nx, ny);
  if (npc_ent) {
    if (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor || fac_aggro(npc_ent.fac)) {
      if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, nx, ny)) {
        log("Move blocked: no clear line to strike " + npc_ent.name + ".");
        return false;
      }
      swing_npc(npc_ent);
      return true;
    }
    log("Move blocked: NPC " + npc_ent.name + " occupies tile. Tap NPC to talk.");
    return false;
  }
  if (!walkable(nx, ny)) {
    log("Move blocked: terrain not walkable.");
    return false;
  }
  hero_ent.pos = { x: nx, y: ny, z: hero_ent.pos.z || 0 };
  if (typeof door_close_behind == "function") door_close_behind(from_x, from_y);
  STATE.steps++;
  ACH.counters.steps = STATE.steps;
  var step_rate = 0.9 + cell_hash(nx, ny, 601) * 0.3;
  var step_ch = tile_at(nx, ny);
  if (step_ch == "s" || step_ch == "a") step_rate *= 1.18;
  if (step_ch == "R" || step_ch == "t" || step_ch == "F") step_rate *= 1.32;
  if (step_ch == "f" || step_ch == "m") step_rate *= 0.86;
  AUD.play("step", 0.55, step_rate);
  if (is_swim(nx, ny) && !is_swim(from_x, from_y)) AUD.play("splash", 0.6, 1);
  tile_fx(nx, ny);
  swim_tick();
  if (STATE.phase != "play") return true;
  auto_pickup();
  fov();
  ensure_chunks();
  return true;
}

function swap_try(dx, dy) {
  if (dx == 0 && dy == 0) return swap_pick_adjacent();
  var hero_ent = hero();
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return false;
  var ent = npc_at(hero_ent.pos.x + dx, hero_ent.pos.y + dy) || mob_at(hero_ent.pos.x + dx, hero_ent.pos.y + dy);
  if (!ent) {
    log("Swap failed: nobody stands there.");
    return false;
  }
  return swap_ent_tiles(ent);
}

function swap_pick_adjacent() {
  var hero_ent = hero();
  var dirs = [[1, 0], [0, -1], [-1, 0], [0, 1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (var idx = 0; idx < dirs.length; idx++) {
    var tx = hero_ent.pos.x + dirs[idx][0],
      y = hero_ent.pos.y + dirs[idx][1];
    var ent = npc_at(tx, y) || mob_at(tx, y);
    if (!ent || stance(ent.fac, "player") < 0) continue;
    if (swap_ent_tiles(ent)) return true;
  }
  log("Swap failed: no friendly or calm creature next to you.");
  return false;
}

function swap_ent_tiles(ent) {
  var hero_ent = hero();
  if (stance(ent.fac, "player") < 0) return false;
  if (carry_locked()) {
    log("You are too weighed down to move — drop something from your pack first.", "warn");
    return false;
  }
  if (STATE.sleep && typeof sleep_move_break == "function") sleep_move_break();
  var ox = hero_ent.pos.x,
    oy = hero_ent.pos.y,
    oz = hero_ent.pos.z || 0;
  var ex = ent.x,
    ey = ent.y;
  if (dist(ex, ey, ox, oy) > 1) return false;
  ent.x = ox;
  ent.y = oy;
  if (ent.ixk) ix_move(ent, ex, ey);
  hero_ent.pos = { x: ex, y: ey, z: oz };
  if (typeof door_close_behind == "function") door_close_behind(ox, oy);
  AUD.play("step", 0.45, 1.1);
  tile_fx(ex, ey);
  fov();
  ensure_chunks();
  log("Swapped places with " + ent.name + ".");
  return true;
}

function swim_tick() {
  var hero_ent = hero();
  if (!is_swim(hero_ent.pos.x, hero_ent.pos.y)) return;
  hero_ent.stam -= 3;
  if (hero_ent.stam > 0) {
    log("Swim: stamina " + numx(-3) + " (" + numx(Math.round(hero_ent.stam)) + "/" + numx(calc_derived(hero_ent).stam_max) + ").");
    return;
  }
  hero_ent.stam = 0;
  log("Stamina depleted: swimming drains 1 HP.", "bad");
  hero_cause("Drowned in open water.");
  add_hp(-1);
}

function turn_ms_swim() {
  var ms = turn_ms();
  if (STATE && STATE.hero && is_swim(STATE.hero.pos.x, STATE.hero.pos.y)) ms *= 2;
  return ms;
}

function calm_mob_act(mob_ent) {
  var act = SET.act_beast || "attack";
  var hero_ent = hero();
  if (act == "attack") {
    if (melee_line(hero_ent.pos.x, hero_ent.pos.y, mob_ent.x, mob_ent.y)) {
      swing(mob_ent);
      end_turn();
      refresh();
      return;
    }
    log("No clear line to strike " + mob_ent.name + ".");
    refresh();
    return;
  }
  if (act == "swap") {
    stop_walk();
    player_act("swap", mob_ent.x - hero_ent.pos.x, mob_ent.y - hero_ent.pos.y);
    return;
  }
  beast_say(mob_ent);
  end_turn();
  refresh();
}

function act_context() {
  if (!STATE || STATE.phase != "play" || STATE.dying) return;
  stop_walk();
  var hero_ent = hero();
  var tmp_m = adj_mob();
  if (tmp_m) {
    if (stance(tmp_m.fac, "player") < 0 || tmp_m.player_aggressor) {
      if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, tmp_m.x, tmp_m.y)) {
        log("Act failed: no clear line to " + tmp_m.name + ".");
        refresh();
        return;
      }
      swing(tmp_m);
      end_turn();
      refresh();
      return;
    }
    calm_mob_act(tmp_m);
    return;
  }
  var tmp_n = adj_npc();
  if (tmp_n) {
    if (stance(tmp_n.fac, "player") < 0 || tmp_n.player_aggressor) {
      if (melee_line(hero_ent.pos.x, hero_ent.pos.y, tmp_n.x, tmp_n.y)) swing_npc(tmp_n);
      else log("Act failed: no clear line to " + tmp_n.name + ".");
    } else interact_npc(tmp_n);
    refresh();
    return;
  }
  var tmp_g = ground_at(hero_ent.pos.x, hero_ent.pos.y);
  if (tmp_g) {
    pickup();
    refresh();
    return;
  }
  var ch = tile_at(hero_ent.pos.x, hero_ent.pos.y);
  if (ch && INTERACT_CHARS.indexOf(ch) >= 0) {
    interact();
    refresh();
    return;
  }
  if (player_shoot()) {
    refresh();
    return;
  }
  if (act_work()) {
    refresh();
    return;
  }
  log("Act context: no target in reach. Step closer or tap a far tile to auto-walk.");
}

function act_attack() {
  if (!STATE || STATE.phase != "play" || STATE.dying) return;
  stop_walk();
  var hero_ent = hero();
  var target = null;
  for (var wy = hero_ent.pos.y - 1; wy <= hero_ent.pos.y + 1 && !target; wy++)
    for (var wx = hero_ent.pos.x - 1; wx <= hero_ent.pos.x + 1 && !target; wx++) {
      if (!wx && !wy) continue;
      var mob_ent = mob_at(wx, wy);
      if (mob_ent && (stance(mob_ent.fac, "player") < 0 || mob_ent.player_aggressor || fac_aggro(mob_ent.fac))) target = mob_ent;
    }
  for (var wy2 = hero_ent.pos.y - 1; wy2 <= hero_ent.pos.y + 1 && !target; wy2++)
    for (var wx2 = hero_ent.pos.x - 1; wx2 <= hero_ent.pos.x + 1 && !target; wx2++) {
      if (!wx2 && !wy2) continue;
      var npc_ent = npc_at(wx2, wy2);
      if (npc_ent && (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor || fac_aggro(npc_ent.fac))) target = npc_ent;
    }
  if (!target) {
    log("Attack failed: no hostile in reach. Step closer.");
    refresh();
    return;
  }
  if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, target.x, target.y)) {
    log("Attack failed: no clear line to " + target.name + ".");
    refresh();
    return;
  }
  if (npc_at(target.x, target.y) === target) swing_npc(target);
  else swing(target);
  end_turn();
  refresh();
}

function ranged_weapon_of(hero_ent) {
  var tmp_w = hero_ent.gear.hand_r;
  if (tmp_w && tmp_w.range) return tmp_w;
  tmp_w = hero_ent.gear.hand_l;
  if (tmp_w && tmp_w.range) return tmp_w;
  return null;
}

function melee_weapon_of(hero_ent) {
  var it = hero_ent.gear.hand_r;
  if (it && it.kind == "weapon" && !it.range) return it;
  it = hero_ent.gear.hand_l;
  if (it && it.kind == "weapon" && !it.range) return it;
  return null;
}

function hostile_ent_at(wx, wy) {
  var mob_ent = mob_at(wx, wy);
  if (mob_ent && ent_hostile(mob_ent)) return mob_ent;
  var npc_ent = npc_at(wx, wy);
  if (npc_ent && ent_hostile(npc_ent)) return npc_ent;
  return null;
}

function player_shoot() {
  if (!STATE || STATE.phase != "play") return false;
  var hero_ent = hero();
  var tmp_w = ranged_weapon_of(hero_ent);
  if (!tmp_w) return false;
  var ai = hero_ent.bag.findIndex((wx) => wx.kind == "ammo" && wx.name == tmp_w.ammo && (wx.n || 0) > 0);
  if (ai < 0) {
    log("Shoot failed: no " + (tmp_w.ammo || "ammo") + " left. Buy more or close in to melee.", "warn");
    return false;
  }
  var best = null,
    bd = 999;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp <= 0) return;
    if (!ent_hostile(mob_ent)) return;
    var dist_val = dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y);
    if (dist_val < 1 || dist_val > tmp_w.range) return;
    if (!los_clear(hero_ent.pos.x, hero_ent.pos.y, mob_ent.x, mob_ent.y)) return;
    if (dist_val < bd) {
      bd = dist_val;
      best = mob_ent;
    }
  });
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp == null || npc_ent.hp <= 0) return;
    if (!ent_hostile(npc_ent)) return;
    var dist_val2 = dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y);
    if (dist_val2 < 1 || dist_val2 > tmp_w.range) return;
    if (!los_clear(hero_ent.pos.x, hero_ent.pos.y, npc_ent.x, npc_ent.y)) return;
    if (dist_val2 < bd) {
      bd = dist_val2;
      best = npc_ent;
    }
  });
  if (!best) {
    if (shoot_begin()) return true;
    log("Shoot failed: no hostile in sight within " + tmp_w.range + " tiles.", "warn");
    return false;
  }
  var ammo = hero_ent.bag[ai];
  ammo.n = (ammo.n || 1) - 1;
  ammo_kg(ammo);
  if (ammo.n <= 0) hero_ent.bag.splice(ai, 1);
  var d2 = calc_derived(hero_ent);
  var dm = Math.max(1, Math.round(d2.atk * 0.8 * (0.85 + rnd() * 0.3) - best.def * 0.3));
  var block = shot_first_block(hero_ent.pos.x, hero_ent.pos.y, best.x, best.y);
  fx_attack(hero_ent.pos.x, hero_ent.pos.y, block ? block.x : best.x, block ? block.y : best.y, "shot", "#ffd76b");
  if (block && block.kind == "ent" && block.ent_at && block.ent_at !== best) {
    var blocker = block.ent_at;
    blocker.hp -= dm;
    blocker.mark = 8;
    taunt_set(blocker, "player", hero_ent.id);
    fx_hit_mark(blocker.x, blocker.y);
    fx_dmg(blocker.x, blocker.y, dm, "#ffd76b", hurt_scale_of(blocker, dm));
    AUD.play("shoot");
    log("Player shoots, but " + entx(blocker.name) + " in the way takes the hit for " + numx(dm) + " (" + Math.max(0, blocker.hp) + "/" + blocker.hp_max + " HP). " + ammo_name_left(hero_ent, tmp_w) + ".", "");
    if (npc_at(blocker.x, blocker.y) === blocker) npc_player_aggro(blocker);
    ent_slain(blocker, "player");
    end_turn();
    return true;
  }
  if (block && block.kind != "ent") {
    AUD.play("shoot");
    shot_absorb(block, dm, "player");
    end_turn();
    return true;
  }
  best.hp -= dm;
  best.mark = 8;
  taunt_set(best, "player", hero_ent.id);
  fx_hit_mark(best.x, best.y);
  fx_dmg(best.x, best.y, dm, "#ffd76b", hurt_scale_of(best, dm));
  AUD.play("shoot");
  log("Player shoots " + entx(best.name) + " for " + numx(dm) + " (" + Math.max(0, best.hp) + "/" + best.hp_max + " HP). " + ammo_name_left(hero_ent, tmp_w) + ".", "");
  if (npc_at(best.x, best.y) === best) npc_player_aggro(best);
  ent_slain(best, "player");
  end_turn();
  return true;
}

function shoot_begin() {
  var hero_ent = hero();
  var tmp_w = ranged_weapon_of(hero_ent);
  if (!tmp_w) return false;
  var has_ammo = hero_ent.bag.some((wx) => wx.kind == "ammo" && wx.name == tmp_w.ammo && (wx.n || 0) > 0);
  if (!has_ammo) return false;
  stop_walk();
  SHOOT_TGT = { reach: tmp_w.range };
  if (typeof UI !== "undefined" && UI.panel_open) close_modal();
  tgt_chip_show_shoot(tmp_w.name || "weapon");
  notify("Aim: tap a highlighted tile to shoot — Esc or Cancel aborts.");
  refresh();
  return true;
}

function shoot_cancel() {
  SHOOT_TGT = null;
  tgt_chip_hide();
  notify("Aim cancelled.");
  refresh();
}

function shoot_valid_tiles() {
  var hero_ent = hero();
  var tmp_w = ranged_weapon_of(hero_ent);
  var out = [];
  if (!tmp_w) return out;
  var tmp_r = tmp_w.range;
  for (var dy = -tmp_r; dy <= tmp_r; dy++)
    for (var dx = -tmp_r; dx <= tmp_r; dx++) {
      if (!dx && !dy) continue;
      out.push([hero_ent.pos.x + dx, hero_ent.pos.y + dy]);
    }
  return out;
}

function shoot_tile(wx, wy) {
  var hero_ent = hero();
  var tmp_w = ranged_weapon_of(hero_ent);
  if (!tmp_w) {
    SHOOT_TGT = null;
    tgt_chip_hide();
    return false;
  }
  var shot_d = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
  if (shot_d < 1 || shot_d > tmp_w.range) {
    notify("Out of range.");
    return false;
  }
  var ai = hero_ent.bag.findIndex((wx2) => wx2.kind == "ammo" && wx2.name == tmp_w.ammo && (wx2.n || 0) > 0);
  if (ai < 0) {
    log("Shoot failed: no " + (tmp_w.ammo || "ammo") + " left.", "warn");
    SHOOT_TGT = null;
    tgt_chip_hide();
    return false;
  }
  var ammo = hero_ent.bag[ai];
  ammo.n = (ammo.n || 1) - 1;
  ammo_kg(ammo);
  if (ammo.n <= 0) hero_ent.bag.splice(ai, 1);
  SHOOT_TGT = null;
  tgt_chip_hide();
  var d2 = calc_derived(hero_ent);
  var dm = Math.max(1, Math.round(d2.atk * 0.8 * (0.85 + rnd() * 0.3)));
  var target = ent_any_at(wx, wy);
  var block = shot_first_block(hero_ent.pos.x, hero_ent.pos.y, wx, wy);
  if (block && block.kind == "ent") target = block.ent_at;
  fx_attack(hero_ent.pos.x, hero_ent.pos.y, block ? block.x : wx, block ? block.y : wy, "shot", "#ffd76b");
  AUD.play("shoot");
  if (block && block.kind != "ent") {
    shot_absorb(block, dm, "player");
    end_turn();
    return true;
  }
  if (!target) {
    log("Your shot sails into empty ground.", "sys");
    end_turn();
    return true;
  }
  var target_def = target.def || 0;
  var dm2 = Math.max(1, dm - Math.round(target_def * 0.3));
  target.hp -= dm2;
  target.mark = 8;
  taunt_set(target, "player", hero_ent.id);
  fx_hit_mark(target.x, target.y);
  fx_dmg(target.x, target.y, dm2, "#ffd76b", hurt_scale_of(target, dm2));
  log("Player shoots " + entx(target.name) + " for " + numx(dm2) + " (" + Math.max(0, target.hp) + "/" + target.hp_max + " HP). " + ammo_name_left(hero_ent, tmp_w) + ".", "");
  if (npc_at(target.x, target.y) === target) npc_player_aggro(target);
  ent_slain(target, "player");
  end_turn();
  return true;
}

function ranged_walk_shoot(wx, wy) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  var hero_ent = hero();
  var tmp_w = ranged_weapon_of(hero_ent);
  if (!tmp_w) return false;
  var tgt = hostile_ent_at(wx, wy);
  if (!tgt) return false;
  var has_ammo = hero_ent.bag.some((it) => it.kind == "ammo" && it.name == tmp_w.ammo && (it.n || 0) > 0);
  if (!has_ammo) return false;
  if (dist(hero_ent.pos.x, hero_ent.pos.y, tgt.x, tgt.y) > SHOOT_CHASE_MAX) return false;
  if (typeof start_shoot_approach != "function") return false;
  start_shoot_approach(tgt);
  refresh();
  return true;
}

function ammo_name_left(hero_ent, tmp_w) {
  var left = 0;
  hero_ent.bag.forEach((wx) => {
    if (wx.kind == "ammo" && wx.name == tmp_w.ammo) left += wx.n || 0;
  });
  return (tmp_w.ammo || "ammo") + " x" + left + " left";
}

function ranged_target_at(wx, wy) {
  var hero_ent = hero();
  var tmp_w = ranged_weapon_of(hero_ent);
  if (!tmp_w) return null;
  var dist_val = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
  if (dist_val < 1 || dist_val > tmp_w.range) return null;
  if (!los_clear(hero_ent.pos.x, hero_ent.pos.y, wx, wy) && !ranged_spot_block(wx, wy)) return null;
  var mob_ent = mob_at(wx, wy);
  if (mob_ent && mob_ent.hp > 0 && (stance(mob_ent.fac, "player") < 0 || mob_ent.player_aggressor)) return mob_ent;
  var npc_ent = npc_at(wx, wy);
  if (npc_ent && (npc_ent.hp == null || npc_ent.hp > 0) && (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor)) return npc_ent;
  return null;
}

function ranged_click_shot(wx, wy) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  var hero_ent = hero();
  var tmp_w = ranged_weapon_of(hero_ent);
  if (!tmp_w) return false;
  var tgt = ranged_target_at(wx, wy);
  if (!tgt) return ranged_walk_shoot(wx, wy);
  var ai = hero_ent.bag.findIndex((wx2) => wx2.kind == "ammo" && wx2.name == tmp_w.ammo && (wx2.n || 0) > 0);
  if (ai < 0) {
    log("Shoot failed: no " + (tmp_w.ammo || "ammo") + " left. Buy more or close in to melee.", "warn");
    return false;
  }
  var ammo = hero_ent.bag[ai];
  ammo.n = (ammo.n || 1) - 1;
  ammo_kg(ammo);
  if (ammo.n <= 0) hero_ent.bag.splice(ai, 1);
  var is_npc = npc_at(wx, wy) === tgt;
  var d2 = calc_derived(hero_ent);
  var dm = Math.max(1, Math.round(d2.atk * 0.8 * (0.85 + rnd() * 0.3) - tgt.def * 0.3));
  var block = shot_first_block(hero_ent.pos.x, hero_ent.pos.y, wx, wy);
  fx_attack(hero_ent.pos.x, hero_ent.pos.y, block ? block.x : wx, block ? block.y : wy, "shot", "#ffd76b");
  AUD.play("shoot");
  if (block && block.kind == "ent" && block.ent_at && block.ent_at !== tgt) {
    var blocker = block.ent_at;
    blocker.hp -= dm;
    blocker.mark = 8;
    taunt_set(blocker, "player", hero_ent.id);
    fx_dmg(blocker.x, blocker.y, dm, "#ffd76b", hurt_scale_of(blocker, dm));
    log("Player shoots, but " + entx(blocker.name) + " in the way takes the hit for " + numx(dm) + ".");
    if (npc_at(blocker.x, blocker.y) === blocker) npc_player_aggro(blocker);
    ent_slain(blocker, "player");
    end_turn();
    return true;
  }
  if (block && block.kind != "ent") {
    shot_absorb(block, dm, "player");
    end_turn();
    return true;
  }
  tgt.hp -= dm;
  tgt.mark = 8;
  taunt_set(tgt, "player", hero_ent.id);
  fx_hit_mark(tgt.x, tgt.y);
  fx_dmg(tgt.x, tgt.y, dm, "#ffd76b", hurt_scale_of(tgt, dm));
  AUD.play("shoot");
  var label = tgt.name;
  if (is_npc) label = fac_label(tgt.fac) + " " + tgt.name;
  log("Player shoots " + entx(label) + " from range for " + numx(dm) + " (" + Math.max(0, tgt.hp) + "/" + tgt.hp_max + " HP). " + ammo_name_left(hero_ent, tmp_w) + ".", "");
  if (tgt.hp <= 0) {
    if (is_npc) npc_die(tgt, "player");
    else mob_die(tgt);
  }
  end_turn();
  return true;
}
