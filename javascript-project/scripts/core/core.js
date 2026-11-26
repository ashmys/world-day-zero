var GAME_VERSION = "0.1.3";
var VERSION_NOTE = "minor bumps with every development iteration; the player calls the major bumps";
var BASE = 0;
var LOG = { lines: [] };
var DBG = { lines: [] };
var LOG_MERGE_WINDOW = 25;
var LOG_MAX = 240;
var UID = 1;
var SET = {
  theme: "dark",
  ctl: "touch",
  view: "dyn",
  view_rad: 36,
  zoom: 26,
  zoom_speed: 1.5,
  shortcuts: ["wait", "act", "skills", "inv"],
  log_filter: "player",
  debug_log: false,
  world_cache: true,
  gen_budget: 2,
  chunk_cap: 240,
  cache_cap: 900,
  cull_rad: 7,
  rough_sec_rad: 8,
  fog_shade: 50,
  fog_shadow: 50,
  menu_sim: true,
  show_coords: true,
  turn_ms: 45,
  ent_sight_mul: 1.4,
  dev_mode: false,
  pad_side: "right",
  lowbar_keep: false,
  err_popup: true,
  enc_saves: true,
  save_key: "unknown-world-vault",
  mus: 1,
  vol_master: 1,
  vol_amb: 1,
  vol_ent: 1,
  vol: 1,
  auto_eat: true,
  act_tools: "worn",
  act_beast: "attack",
  act_tapwork: true,
  act_counter: false,
  act_auto: false,
  act_react: "stop",
  fx_move: true,
  fx_fx: true,
  perf_overlay: false,
  log_open: true,
  templates: null,
  ui_scale: 1,
  acc: "",
  quality: "fast",
  tex_filter: "nearest",
  orient: "auto",
  perf_mode: "auto",
  perf_level: "",
  keys: null,
  gp_on: false,
  gp_binds: null,
  throttle: true,
  dyn_fps: false,
  mem_cap_mb: 512,
  font_size: 1,
};
var FRAME_TICK = { n: 0, over: 0, told: 0 };
var KEY_ACTIONS = [
  ["move_up", "Move up", "w"],
  ["move_down", "Move down", "s"],
  ["move_left", "Move left", "a"],
  ["move_right", "Move right", "d"],
  ["diag_ul", "Diagonal up-left", "q"],
  ["diag_ur", "Diagonal up-right", "e"],
  ["diag_dl", "Diagonal down-left", "z"],
  ["diag_dr", "Diagonal down-right", "c"],
  ["wait", "Wait / skip turn", " "],
  ["act", "Context action", "f"],
  ["attack", "Attack", "r"],
  ["shoot", "Shoot", "v"],
  ["build", "Build", "b"],
  ["get", "Pick up", "g"],
  ["interact", "Interact", "x"],
  ["talk", "Talk", "t"],
  ["swap", "Swap places", "j"],
  ["inv", "Inventory", "i"],
  ["hero", "Stats", "u"],
  ["skills", "Skills", "k"],
  ["map", "Map", "m"],
  ["folks", "Folks", "y"],
  ["log", "History", "l"],
  ["menu", "Pause menu", "Escape"],
];
var GP_ACTIONS = [
  ["act", "Context action", 0],
  ["wait", "Wait", 1],
  ["get", "Pick up", 2],
  ["talk", "Talk", 3],
  ["interact", "Interact", 4],
  ["inv", "Inventory", 5],
  ["map", "Map", 6],
  ["menu", "Pause menu", 9],
];
var FPS = { vis: true, focus: true };
var PERF_LEVELS = {
  low: { quality: "fast", view_rad: 20, chunk_cap: 140, gen_budget: 1, zoom: 24, fx_cap: 10 },
  mid: { quality: "fast", view_rad: 30, chunk_cap: 200, gen_budget: 2, zoom: 26, fx_cap: 16 },
  high: { quality: "fast", view_rad: 36, chunk_cap: 240, gen_budget: 2, zoom: 26, fx_cap: 22 },
};
var PERF_FRAME = { n: 0, t0: 0, slow: 0 };
var TURN_SPEEDS = [
  ["140", "Slow"],
  ["90", "Normal"],
  ["45", "Fast"],
  ["22", "Instant"],
];
var MODES = [
  {
    id: "easy",
    icon: "lantern",
    name: "Easy",
    desc: "Forgiving journey. Needs drain slower and enemies are weaker. On death you wake at the last checkpoint keeping gear, stats and every tile you explored. Enemy power x0.8.",
    mob: 0.8,
    need: 0.7,
  },
  {
    id: "normal",
    icon: "sword",
    name: "Normal",
    desc: "The standard journey. Death rolls the world back to the last checkpoint.",
  },
  {
    id: "hard",
    icon: "skull",
    name: "Hard",
    lock: "normal",
    lock_txt: "Get any ending on Normal to unlock.",
    desc: "Enemy power x1.35, richer loot x1.2 and needs drain x1.3 faster. Death still rolls back to checkpoints.",
    mob: 1.35,
    loot: 1.2,
    need: 1.3,
  },
  {
    id: "nightmare",
    icon: "warn",
    name: "Nightmare",
    lock: "hard",
    lock_txt: "Get any ending on Hard to unlock.",
    desc: "Enemy power x1.8, loot x0.9, needs drain x1.6 faster, permadeath by default. Only for the stubborn.",
    mob: 1.8,
    loot: 0.9,
    need: 1.6,
    pd: true,
  },
  {
    id: "roleplay",
    icon: "folks",
    name: "Roleplay",
    desc: "Peaceful start. Every faction begins neutral or friendly toward you and drift never turns them hostile — aggression only grows from your own deeds. Standard enemy power.",
    mob: 1,
  },
  {
    id: "random",
    icon: "dice",
    name: "Random",
    desc: "Complete chaos — world, rules and even your character are rolled randomly. No creation screen. Need drain is rolled too.",
  },
  {
    id: "custom",
    icon: "edit",
    name: "Custom",
    lock: "any",
    lock_txt: "Get any ending to unlock.",
    desc: "Full custom character creation plus every game rule dial: enemy power, loot, danger, flavor, length and death rules.",
  },
];
var LOG_FILTERS = [
  ["player", "Player"],
  ["combat", "Combat"],
  ["world", "World"],
  ["sys", "System"],
  ["talk", "Talk"],
  ["all", "All"],
];
var MODE_DIAL_DEFAULT = { mob: 1, loot: 1, danger: 1 };
var SHORTCUT_DEFS = [
  ["act", "sword", "Act"],
  ["attack", "sword", "Attack"],
  ["shoot", "bow", "Shoot"],
  ["build", "hammer", "Build"],
  ["work", "mountain", "Work"],
  ["wait", "wait", "Wait"],
  ["inv", "bag", "Inventory"],
  ["skills", "arts", "Skills"],
  ["quests", "flag", "Quests"],
  ["gear", "cuirass", "Gear"],
  ["hero", "comp", "Stats"],
  ["map", "map", "Map"],
  ["folks", "folks", "Folks"],
  ["world", "globe", "World"],
  ["log", "log", "History"],
  ["get", "pack", "Get"],
  ["talk", "comp", "Talk"],
  ["swap", "folks", "Swap"],
  ["interact", "door", "Interact"],
  ["mark", "mark", "Inspect"],
  ["menu", "menu", "Menu"],
];
var SHORTCUT_OLD_DEFAULT = "act,wait,bag,arts";
var SHORTCUT_OLD_DEFAULT_2 = "wait,act,skills,inv";
var SHORTCUT_OLD_DEFAULT_3 = "attack,shoot,get,interact,wait,build,skills,inv";
var SHORTCUT_NEW_DEFAULT = "attack,interact,skills,inv";

function log_cat(mob_ent, cls) {
  if (cls == "sys") return "sys";
  if (/player/i.test(mob_ent)) return "player";
  if (/hit |hits |crits |shoots |dodged|dies|died|kill|attack|shot |strike|ambush/.test(mob_ent))
    return "combat";
  if (cls == "good" || cls == "bad") return "combat";
  return "world";
}

function log_find_merge(mob_ent, cat, safe_cls) {
  for (var idx = LOG.lines.length - 1; idx >= 0 && idx >= LOG.lines.length - LOG_MERGE_WINDOW; idx--) {
    var tmp_l = LOG.lines[idx];
    if (tmp_l.base == mob_ent && tmp_l.c == safe_cls && (tmp_l.cat || "world") == cat) return tmp_l;
  }
  return null;
}

function log(mob_ent, cls, cat_override) {
  var safe_cls = cls || "";
  var cat = cat_override || log_cat(mob_ent, safe_cls);
  var prev = log_find_merge(mob_ent, cat, safe_cls);
  if (prev) {
    prev.n = (prev.n || 1) + 1;
    prev.m = prev.base;
    prev.at = STATE ? STATE.turn : 0;
    LOG.lines.splice(LOG.lines.indexOf(prev), 1);
    LOG.lines.push(prev);
  } else {
    LOG.lines.push({ m: mob_ent, base: mob_ent, n: 1, c: safe_cls, cat: cat, at: STATE ? STATE.turn : 0 });
  }
  if (LOG.lines.length > LOG_MAX) LOG.lines.splice(0, 60);
  if (typeof UI !== "undefined" && UI.log_line) UI.log_line(mob_ent, cls);
}

function log_talk(who, text) {
  log(who + ": " + text, "", "talk");
}

function dbg(mob_ent, tag) {
  if (!SET.debug_log) return;
  DBG.lines.push({ turn: STATE ? STATE.turn : 0, m: String(mob_ent), tag: tag || "sys" });
  if (DBG.lines.length > 400) DBG.lines.splice(0, 120);
  if (typeof console !== "undefined" && console.log)
    console.log("[dbg:" + (tag || "sys") + "] " + mob_ent);
}

function dbg_tags() {
  var out = [];
  DBG.lines.forEach((tmp_l) => {
    if (tmp_l.tag && out.indexOf(tmp_l.tag) < 0) out.push(tmp_l.tag);
  });
  return out;
}

function dbg_clear() {
  DBG.lines = [];
}

function log_view(tmp_f) {
  if (!tmp_f || tmp_f == "all") return LOG.lines.slice(-140);
  if (tmp_f == "player")
    return LOG.lines.filter((tmp_l) => tmp_l.cat == "player" || tmp_l.cat == "talk").slice(-140);
  return LOG.lines.filter((tmp_l) => (tmp_l.cat || "world") == tmp_f).slice(-140);
}

function notify(mob_ent) {
  if (typeof toast === "function") toast(mob_ent);
}

function dist(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

function sgn(val) {
  if (val > 0) return 1;
  if (val < 0) return -1;
  return 0;
}

function clamp(val, tmp_a, tmp_b) {
  if (val < tmp_a) return tmp_a;
  if (val > tmp_b) return tmp_b;
  return val;
}

function uid() {
  return UID++;
}

function compass(dx, dy) {
  var tmp_a = (Math.atan2(-dy, dx) * 180) / Math.PI;
  if (tmp_a < 0) tmp_a += 360;
  var names = ["E", "NE", "N", "NW", "W", "SW", "S", "SE"];
  return names[Math.round(tmp_a / 45) % 8];
}

function key_defaults() {
  var out = {};
  KEY_ACTIONS.forEach((key) => {
    out[key[0]] = key[2];
  });
  return out;
}

function gp_defaults() {
  var out = {};
  GP_ACTIONS.forEach((tmp_g) => {
    out[tmp_g[0]] = tmp_g[2];
  });
  return out;
}

function key_map() {
  if (!SET.keys) SET.keys = key_defaults();
  for (var key in key_defaults()) {
    if (SET.keys[key] == null) SET.keys[key] = key_defaults()[key];
  }
  return SET.keys;
}

function gp_map() {
  if (!SET.gp_binds) SET.gp_binds = gp_defaults();
  for (var key in gp_defaults()) {
    if (SET.gp_binds[key] == null) SET.gp_binds[key] = gp_defaults()[key];
  }
  return SET.gp_binds;
}

function acc_hex() {
  if (SET.acc && /^#[0-9a-fA-F]{6}$/.test(SET.acc)) return SET.acc;
  return null;
}

function fps_low() {
  if (!SET.dyn_fps) return false;
  if (typeof document != "undefined" && document.hidden) return true;
  if (!FPS.vis || !FPS.focus) return true;
  return false;
}

function frame_sched(fn) {
  if (fps_low()) {
    setTimeout(fn, 1000);
    return;
  }
  if (typeof requestAnimationFrame == "function") {
    requestAnimationFrame(function (tmp_t) {
      FRAME_TICK.n++;
      fn(tmp_t);
    });
    return;
  }
  setTimeout(fn, 16);
}

function frame_gate(div) {
  if (!SET.throttle) return true;
  return FRAME_TICK.n % div == 0;
}

function throttle_div() {
  if (!SET.throttle) return 1;
  return 6;
}

function mem_heap_mb() {
  if (typeof performance == "undefined" || !performance.memory) return 0;
  return performance.memory.usedJSHeapSize / 1048576;
}

function mem_watch_trim() {
  var trimmed = 0;
  if (typeof FAR_TILE_MAP != "undefined" && FAR_TILE_MAP && FAR_TILE_MAP.size > 40000) {
    var drop_map = FAR_TILE_MAP.keys();
    for (var drop_i = 0; drop_i < 40000; drop_i++) FAR_TILE_MAP.delete(drop_map.next().value);
    trimmed++;
  }
  if (typeof ENT_SPRITE_ORDER != "undefined" && ENT_SPRITE_ORDER && ENT_SPRITE_ORDER.length > 60) {
    while (ENT_SPRITE_ORDER.length > 60) {
      var old_spr = ENT_SPRITE_ORDER.shift();
      delete ENT_SPRITE[old_spr];
    }
    trimmed++;
  }
  if (typeof LOD_ORDER != "undefined" && LOD_ORDER && LOD_ORDER.length > 400) {
    lod_cache_trim(LOD_ORDER.length - 400);
    trimmed++;
  }
  if (typeof REN_CV_POOL != "undefined" && REN_CV_POOL && REN_CV_POOL.length > 12) {
    while (REN_CV_POOL.length > 12) REN_CV_POOL.pop();
    REN_CV_POOL_BYTES = 0;
    trimmed++;
  }
  if (typeof SEC_PREVIEW_ORDER != "undefined" && SEC_PREVIEW_ORDER && SEC_PREVIEW_ORDER.length > 120) {
    sec_preview_trim(SEC_PREVIEW_ORDER.length - 120);
    trimmed++;
  }
  return trimmed;
}

function mem_watch_tick() {
  var used = mem_heap_mb();
  if (!used) return;
  if (used < SET.mem_cap_mb) {
    FRAME_TICK.over = 0;
    return;
  }
  FRAME_TICK.over++;
  mem_watch_trim();
  if (FRAME_TICK.over == 3 && !FRAME_TICK.told) {
    FRAME_TICK.told = 1;
    notify("Memory limit reached (" + Math.round(used) + " MB) — caches trimmed to keep the world lean.");
    if (typeof dbg == "function") dbg("mem watch trim at " + Math.round(used) + " MB", "perf");
  }
}

function mem_watch_start() {
  if (typeof setInterval != "function") return;
  if (FRAME_TICK.mem_timer) return;
  FRAME_TICK.mem_timer = setInterval(mem_watch_tick, 5000);
}

function fps_kick() {
  if (typeof REN != "undefined" && REN && typeof REN.request == "function") REN.request();
}

function fps_watch_init() {
  if (typeof window == "undefined" || typeof document == "undefined") return;
  window.addEventListener("blur", function () {
    FPS.focus = false;
    fps_kick();
  });
  window.addEventListener("focus", function () {
    FPS.focus = true;
    fps_kick();
  });
  document.addEventListener("visibilitychange", function () {
    FPS.vis = !document.hidden;
    fps_kick();
  });
}

function font_size_sync() {
  if (typeof document == "undefined") return;
  var root = document.documentElement;
  var fs = clamp(+(SET.font_size || 1), 0.8, 1.6);
  if (fs == 1) root.style.removeProperty("--fs");
  else root.style.setProperty("--fs", String(fs));
}

function ui_apply_frame() {
  if (typeof document == "undefined") return;
  var root = document.documentElement;
  var acc = acc_hex();
  if (acc) {
    root.style.setProperty("--acc", acc);
    var pa = parseInt(acc.slice(1), 16);
    var lum = (0.299 * ((pa >> 16) & 255) + 0.587 * ((pa >> 8) & 255) + 0.114 * (pa & 255)) / 255;
    var ink = lum > 0.55 ? "#17181b" : "#f2f2ee";
    root.style.setProperty("--acc-ink", ink);
  } else {
    root.style.removeProperty("--acc");
    root.style.removeProperty("--acc-ink");
  }
  var sc = clamp(+(SET.ui_scale || 1), 0.85, 1.4);
  ["topbar", "logbar", "actbar", "zoomer", "pad"].forEach((id) => {
    var elm = document.getElementById(id);
    if (elm) elm.style.zoom = sc == 1 ? "" : String(sc);
  });
  font_size_sync();
  try {
    if (SET.orient == "portrait" && screen.orientation && screen.orientation.lock)
      screen.orientation.lock("portrait").catch(function () {});
    if (SET.orient == "landscape" && screen.orientation && screen.orientation.lock)
      screen.orientation.lock("landscape").catch(function () {});
  } catch (err) {}
}

function quality_dpr() {
  var base = 2;
  if (SET.quality == "fast") base = 1;
  else if (SET.quality == "balanced") base = 1.5;
  if (SET.throttle) base = Math.min(base, 1);
  return base;
}

function device_cap_detect() {
  var mobile = false;
  var cores = 4;
  var mem = 4;
  if (typeof navigator != "undefined") {
    mobile = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent || "");
    if (navigator.hardwareConcurrency) cores = navigator.hardwareConcurrency;
    if (navigator.deviceMemory) mem = navigator.deviceMemory;
    else if (navigator.deviceMemory === 0) mem = 1;
  }
  var small = false;
  if (typeof screen != "undefined" && screen.width) small = Math.min(screen.width, screen.height) <= 500;
  var score = 0;
  if (mobile) score += 2;
  if (small) score += 1;
  if (cores <= 2) score += 3;
  else if (cores <= 4) score += 1;
  if (mem && mem <= 2) score += 3;
  else if (mem && mem <= 4) score += 1;
  if (score >= 5) return "low";
  if (score >= 2) return "mid";
  return "high";
}

function perf_apply(level, silent) {
  var prof = PERF_LEVELS[level];
  if (!prof) return;
  SET.perf_level = level;
  if (!SET.quality_chosen) SET.quality = "fast";
  if (SET.view_rad > prof.view_rad) SET.view_rad = prof.view_rad;
  SET.chunk_cap = prof.chunk_cap;
  SET.gen_budget = prof.gen_budget;
  if (!SET.zoom || SET.zoom < 20) SET.zoom = prof.zoom;
  FX.cap = prof.fx_cap;
  if (typeof REN != "undefined" && REN.cv) {
    REN.resize();
    if (typeof REN.follow == "function") REN.follow();
  }
  if (typeof fog_touch == "function") fog_touch();
  set_save();
  if (!silent) notify("Performance profile: " + level);
}

function perf_boot() {
  if (SET.perf_mode != "auto") {
    if (SET.perf_level) perf_apply(SET.perf_level, true);
  } else {
    var lvl = device_cap_detect();
    if (lvl != SET.perf_level) {
      perf_apply(lvl, true);
      if (typeof dbg == "function") dbg("device profile " + lvl, "perf");
    }
    perf_adaptive_start();
  }
  mem_watch_start();
}

function perf_frame_tick(ms) {
  if (SET.perf_mode != "auto") return;
  if (ms > 46) PERF_FRAME.slow++;
  else if (PERF_FRAME.slow > 0) PERF_FRAME.slow--;
  PERF_FRAME.n++;
  if (PERF_FRAME.n < 240) return;
  PERF_FRAME.n = 0;
  if (PERF_FRAME.slow > 160) {
    PERF_FRAME.slow = 0;
    if (SET.quality == "high") {
      perf_apply("balanced", true);
      notify("Device running warm — render quality lowered to keep it cool.");
    } else if (SET.quality == "balanced") {
      perf_apply("low", true);
      notify("Device running hot — switched to the fast profile.");
    } else if (SET.view_rad > 14) {
      SET.view_rad = Math.max(14, SET.view_rad - 4);
      if (typeof fog_touch == "function") fog_touch();
      if (typeof fov == "function") fov();
      notify("Render distance trimmed to keep the device cool.");
    }
  }
}

function perf_adaptive_start() {
  if (typeof document == "undefined" || PERF_FRAME.started) return;
  PERF_FRAME.started = 1;
  var last = performance.now();
  var tick = function () {
    var now = performance.now();
    var dt = now - last;
    last = now;
    if (STATE && STATE.phase == "play" && !fps_low()) perf_frame_tick(dt);
    setTimeout(tick, 250);
  };
  setTimeout(tick, 250);
}

function turn_ms() {
  var base = SET.turn_ms || 45;
  if (base < 22) base = 22;
  if (STATE && STATE.hero && STATE.phase == "play") {
    var caps = carry_caps(STATE.hero);
    var hero_ent = bag_weight(STATE.hero);
    var soft = STATE.hero.buff && STATE.hero.buff.haul ? 1.25 : 1.5;
    if (hero_ent >= caps.bw) base = Math.round(base * 2);
    else if (hero_ent > caps.w * soft) base = Math.round(base * 2);
    else if (hero_ent > caps.w) base = Math.round(base * soft);
    var spd = calc_derived(STATE.hero).speed || 100;
    var spd_mul = clamp(100 / spd, 0.8, 1.25);
    if (spd_mul != 1) base = Math.round(base * spd_mul);
  }
  return base;
}

function mode_def(id) {
  return MODES.find((mob_ent) => mob_ent.id == id);
}

function mode_unlocked(id) {
  if (SET.dev_mode) return true;
  var tmp_d = mode_def(id);
  if (!tmp_d || !tmp_d.lock) return true;
  ACH.endings = ACH.endings || {};
  if (tmp_d.lock == "any") {
    var tot = 0;
    for (var key in ACH.endings) tot += ACH.endings[key];
    return tot > 0;
  }
  return (ACH.endings[tmp_d.lock] || 0) > 0;
}

function mode_lock_txt(id) {
  var tmp_d = mode_def(id);
  if (!tmp_d || !tmp_d.lock_txt) return "Locked.";
  return tmp_d.lock_txt;
}

function shortcut_def(id) {
  var found = SHORTCUT_DEFS.find((text) => text[0] == id);
  if (found) return found;
  if (id && id.indexOf("sk_") == 0 && typeof skill_def == "function") {
    var sk = skill_def(id.slice(3));
    if (sk) {
      var art = skill_icon(sk.id);
      return [id, art[0], sk.name];
    }
  }
  return null;
}

function fog_pct_migrate() {
  if (SET.fog_shade != null && SET.fog_shade > 100) SET.fog_shade = clamp(Math.round((SET.fog_shade / 255) * 100), 0, 100);
  if (SET.fog_shadow != null && SET.fog_shadow > 100) SET.fog_shadow = clamp(Math.round((SET.fog_shadow / 255) * 100), 0, 100);
  if (SET.menu_sim == null) SET.menu_sim = true;
}

function shortcuts_fix(list) {
  if (!Array.isArray(list)) return null;
  var out = [];
  list.forEach((id) => {
    if (id == "bag") id = "inv";
    if (id == "arts") id = "skills";
    if (out.indexOf(id) < 0 && shortcut_def(id)) out.push(id);
  });
  return out;
}

function shortcuts_migrate() {
  var old = (SET.shortcuts || []).join(",");
  if (old == SHORTCUT_OLD_DEFAULT || old == SHORTCUT_OLD_DEFAULT_2 || old == SHORTCUT_OLD_DEFAULT_3) {
    SET.shortcuts = SHORTCUT_NEW_DEFAULT.split(",");
    return;
  }
  var fixed = shortcuts_fix(SET.shortcuts);
  if (fixed) SET.shortcuts = fixed;
}

function shortcut_bar_is_run() {
  return !!(STATE && STATE.phase == "play");
}

function shortcut_bar_get() {
  if (shortcut_bar_is_run()) {
    if (!STATE.shortcuts || !STATE.shortcuts.length) STATE.shortcuts = (SET.shortcuts || []).slice();
    return STATE.shortcuts;
  }
  return SET.shortcuts || [];
}

function shortcut_bar_set(arr) {
  if (shortcut_bar_is_run()) {
    STATE.shortcuts = arr;
    return;
  }
  SET.shortcuts = arr;
  set_save();
}

function shortcut_bar_reset() {
  if (!shortcut_bar_is_run()) return;
  STATE.shortcuts = null;
}

function shortcut_bar_save_default() {
  if (!shortcut_bar_is_run()) return;
  SET.shortcuts = shortcut_bar_get().slice();
  set_save();
}

function shortcut_skill_known(id) {
  if (!STATE || !STATE.hero) return false;
  var sid = id.slice(3);
  if (STATE.hero.skill_ids && STATE.hero.skill_ids.indexOf(sid) >= 0) return true;
  if (typeof TREE_ARTS != "undefined" && TREE_ARTS && TREE_ARTS[sid])
    return !!(STATE.hero.tree && (STATE.hero.tree[sid] || 0) > 0);
  return false;
}

function shortcut_bar_list() {
  return shortcut_bar_get().filter((id) => {
    if (!shortcut_def(id)) return false;
    if (id && id.indexOf("sk_") == 0 && STATE && STATE.hero && !shortcut_skill_known(id)) return false;
    return true;
  });
}

function set_load() {
  var tmp_s = ls_get("settings");
  if (tmp_s) Object.assign(SET, tmp_s);
  if (!SET.view_rad) {
    if (SET.view == "near") SET.view_rad = 20;
    else if (SET.view == "far") SET.view_rad = 48;
    else SET.view_rad = 36;
  }
  shortcuts_migrate();
  fog_pct_migrate();
  key_map();
  gp_map();
  if (typeof rough_rad_sync == "function") rough_rad_sync();
  if (typeof settings_tabs_sync == "function") settings_tabs_sync();
  var speeds = TURN_SPEEDS.map((wx) => +wx[0]);
  if (speeds.indexOf(+SET.turn_ms) < 0) {
    var best = speeds[0];
    speeds.forEach((val) => {
      if (Math.abs(val - SET.turn_ms) < Math.abs(best - SET.turn_ms))
        best = val;
    });
    SET.turn_ms = best;
  }
  ui_apply_frame();
}

function set_save() {
  ls_set("settings", SET);
}

function set_snapshot() {
  var out = {};
  for (var key in SET) out[key] = SET[key];
  return out;
}

function set_apply(snap) {
  if (!snap) return 0;
  var count = 0;
  for (var key in snap) {
    if (key == "save_key" || key == "enc_saves") continue;
    SET[key] = snap[key];
    count++;
  }
  shortcuts_migrate();
  if (typeof set_theme == "function") set_theme(SET.theme);
  if (typeof REN != "undefined" && REN.cv)
    REN.zoom = clamp(SET.zoom || REN.zoom, REN.min, REN.max);
  return count;
}

function mod_snapshot() {
  return MODLIST.map((mob_ent) => ({ id: mob_ent.id, on: !!mob_ent.on }));
}

function mod_apply(snap) {
  if (!snap) return 0;
  var count = 0;
  snap.forEach((text) => {
    var tmp_m = MODLIST.find((wx) => wx.id == text.id);
    if (!tmp_m || tmp_m.on == !!text.on) return;
    tmp_m.on = !!text.on;
    count++;
  });
  if (count) mods_save();
  return count;
}

function with_rng(tmp_t, fn) {
  var old_n = seed_n,
    old_t = seed_text;
  set_seed(tmp_t);
  fn();
  seed_n = old_n;
  seed_text = old_t;
}
