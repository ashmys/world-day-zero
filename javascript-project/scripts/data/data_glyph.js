var ICON_LIST = [
  "adventurer",
  "amulet",
  "arrow_dl",
  "arrow_down",
  "arrow_dr",
  "arrow_left",
  "arrow_n",
  "arrow_right",
  "arrow_ul",
  "arrow_up",
  "arrow_ur",
  "arts",
  "ash",
  "bag",
  "bed",
  "bird",
  "bomb",
  "bow",
  "body_avg",
  "body_slim",
  "body_sturdy",
  "building",
  "campfire",
  "cave",
  "center",
  "chair",
  "chest",
  "chicken",
  "close",
  "coinpile",
  "comet",
  "comp",
  "compass",
  "cow",
  "cavedown",
  "danger",
  "cuirass",
  "cultiv",
  "dice",
  "discord",
  "door",
  "dot",
  "dragon",
  "edit",
  "elder",
  "fang",
  "figure",
  "filter",
  "flag",
  "flask",
  "floor",
  "flower",
  "folks",
  "ghost",
  "globe",
  "gold",
  "grass",
  "greave",
  "guard",
  "hammer",
  "king",
  "queen",
  "maid",
  "priest",
  "smith",
  "librarian",
  "teacher",
  "heal",
  "helm",
  "hills",
  "hood",
  "house",
  "hunter",
  "imp",
  "lantern",
  "lock",
  "log",
  "machine",
  "mage",
  "map",
  "mark",
  "marsh",
  "menu",
  "merch",
  "monk",
  "moon",
  "mountain",
  "ocean",
  "ogre",
  "orb",
  "pack",
  "pants",
  "plant",
  "raider",
  "rift",
  "rock",
  "road",
  "ruin",
  "ruindig",
  "sand",
  "save",
  "serpent",
  "shell",
  "sheep",
  "skull",
  "snow",
  "spider",
  "stairdown",
  "stairup",
  "star",
  "sun",
  "sword",
  "tent",
  "torch",
  "traveler",
  "tree",
  "wait",
  "wall",
  "warn",
  "water",
  "well",
  "window",
  "zin",
  "zout",
];
var ICON_DIR = "assets/icons/";
var ICON_DIR_BY_NAME = {
  amulet: "items",
  bag: "items",
  body_avg: "items",
  body_slim: "items",
  body_sturdy: "items",
  bomb: "items",
  coinpile: "items",
  comet: "items",
  cuirass: "items",
  flask: "items",
  gold: "items",
  greave: "items",
  heal: "items",
  helm: "items",
  hood: "items",
  orb: "items",
  pack: "items",
  pants: "items",
  shell: "items",
  sword: "items",
  ash: "tiles",
  cave: "tiles",
  cavedown: "tiles",
  flower: "tiles",
  grass: "tiles",
  hills: "tiles",
  marsh: "tiles",
  mountain: "tiles",
  ocean: "tiles",
  plant: "tiles",
  rock: "tiles",
  sand: "tiles",
  snow: "tiles",
  stairdown: "tiles",
  stairup: "tiles",
  tree: "tiles",
  water: "tiles",
  bird: "entity",
  comp: "entity",
  cultiv: "entity",
  dragon: "entity",
  elder: "entity",
  fang: "entity",
  figure: "entity",
  folks: "entity",
  ghost: "entity",
  guard: "entity",
  hunter: "entity",
  adventurer: "entity",
  king: "entity",
  queen: "entity",
  maid: "entity",
  priest: "entity",
  smith: "entity",
  librarian: "entity",
  teacher: "entity",
  imp: "entity",
  machine: "entity",
  mage: "entity",
  merch: "entity",
  monk: "entity",
  ogre: "entity",
  raider: "entity",
  serpent: "entity",
  chicken: "entity",
  cow: "entity",
  sheep: "entity",
  skull: "entity",
  spider: "entity",
  traveler: "entity",
  building: "object",
  campfire: "object",
  chair: "object",
  chest: "object",
  door: "object",
  house: "object",
  lantern: "object",
  rift: "object",
  ruin: "object",
  ruindig: "object",
  tent: "object",
  bed: "object",
  torch: "object",
  well: "object",
  ash: "tiles",
  floor: "tiles",
  road: "tiles",
  wall: "tiles",
  window: "tiles",
};
var ICON_IMG = {};
var ICON_TINT = {};
var ICON_TINT_N = 0;
var ICON_MISSING = {};
var ICON_SET = {};
var ICON_ATLAS = null;
var ICON_ATLAS_COLS = 8;
var ICON_UI = [];
var ICON_PAINT_WAIT = false;

function icons_build_atlas() {
  var buckets = {};
  var ready = 0;
  ICON_LIST.forEach((nm) => {
    var img = ICON_IMG[nm];
    if (!img || !img.complete || !img.naturalWidth) return;
    ready++;
    var tmp_b = ICON_DIR_BY_NAME[nm] || "ui";
    if (!buckets[tmp_b]) buckets[tmp_b] = [];
    buckets[tmp_b].push(nm);
  });
  if (!ready) return;
  var atlas = { cv: {}, pos: {} };
  for (var tmp_b in buckets) {
    var list = buckets[tmp_b];
    var cols = ICON_ATLAS_COLS;
    var rows = Math.ceil(list.length / cols);
    var cv = document.createElement("canvas");
    cv.width = cols * 32;
    cv.height = rows * 32;
    var c2 = cv.getContext("2d");
    list.forEach((nm, idx) => {
      var ix = idx % cols,
        iy = Math.floor(idx / cols);
      c2.drawImage(ICON_IMG[nm], ix * 32, iy * 32, 32, 32);
      atlas.pos[nm] = [ix * 32, iy * 32];
    });
    atlas.cv[tmp_b] = cv;
  }
  ICON_ATLAS = atlas;
}

function icon_src_tile(name) {
  if (ICON_ATLAS && ICON_ATLAS.pos[name]) {
    var tmp_b = ICON_DIR_BY_NAME[name] || "ui";
    var cv = ICON_ATLAS.cv[tmp_b];
    if (cv) {
      var tmp_p = ICON_ATLAS.pos[name];
      return { cv: cv, sx: tmp_p[0], sy: tmp_p[1] };
    }
  }
  return null;
}

function icon_url(name) {
  var sub = ICON_DIR_BY_NAME[name] || "ui";
  return ICON_DIR + sub + "/" + name + ".svg";
}

function icons_load() {
  var total = ICON_LIST.length;
  var done = 0;
  var bake_stale = function () {
    if (typeof REN == "undefined" || !REN.tiles_dirty) return;
    if (typeof STATE == "undefined" || !STATE) return;
    REN.tiles_dirty(null);
  };
  ICON_LIST.forEach((nm) => {
    if (ICON_IMG[nm]) return;
    var img = new Image();
    img.onload = function () {
      done++;
      icon_ui_flush();
      if (typeof boot_step == "function") boot_step("Icon " + nm + " (" + done + "/" + total + ")");
      if (done >= total) {
        icons_build_atlas();
        bake_stale();
        if (typeof REN != "undefined" && REN.request) REN.request();
        return;
      }
      if (typeof REN != "undefined" && REN.draw && typeof STATE != "undefined" && STATE) REN.draw();
    };
    img.onerror = function () {
      ICON_MISSING[nm] = 1;
      done++;
      icon_ui_flush();
      if (typeof boot_step == "function") boot_step("Icon " + nm + " failed (" + done + "/" + total + ")");
      if (done >= total) {
        icons_build_atlas();
        bake_stale();
        if (typeof REN != "undefined" && REN.request) REN.request();
      }
    };
    img.src = icon_url(nm);
    ICON_IMG[nm] = img;
  });
  if (typeof boot_total == "function") boot_total(total + 4);
}

function icon_el(name, size, color) {
  var span = document.createElement("span");
  span.className = "ico";
  var cv = document.createElement("canvas");
  var tmp_s = (size || 16) + "px";
  cv.width = 32;
  cv.height = 32;
  cv.style.width = tmp_s;
  cv.style.height = tmp_s;
  span.appendChild(cv);
  span._icon = { name: name, color: color || "" };
  ICON_UI.push(span);
  if (!ICON_PAINT_WAIT) {
    ICON_PAINT_WAIT = true;
    requestAnimationFrame(() => {
      ICON_PAINT_WAIT = false;
      icon_ui_flush();
    });
  }
  return span;
}

function icon_css_col(tmp_c, span) {
  if (!tmp_c) return getComputedStyle(span).color;
  if (tmp_c.indexOf("var(") == 0) {
    var nm = tmp_c.slice(4, tmp_c.lastIndexOf(")")).trim();
    var text = getComputedStyle(span).getPropertyValue(nm).trim();
    if (text) return text;
    return getComputedStyle(span).color;
  }
  return tmp_c;
}

function icon_draw_span(span) {
  var tmp_d = span._icon;
  if (!tmp_d) return true;
  var cv = span.firstChild;
  if (!cv || !span.isConnected) return false;
  if (ICON_MISSING[tmp_d.name] && !ICON_SET[tmp_d.name]) return true;
  var col = icon_css_col(tmp_d.color, span);
  var tmp_t = icon_tint(tmp_d.name, col);
  if (!tmp_t) return false;
  var c2 = cv.getContext("2d");
  c2.clearRect(0, 0, 32, 32);
  c2.drawImage(tmp_t, 0, 0);
  return true;
}

function icon_ui_flush() {
  if (!ICON_UI.length) return;
  var left = [];
  ICON_UI.forEach((span) => {
    if (!icon_draw_span(span) && span.isConnected) left.push(span);
  });
  ICON_UI = left;
}

function icon_tint(name, color) {
  var key = name + "|" + color;
  if (ICON_TINT[key]) return ICON_TINT[key];
  var cv = document.createElement("canvas");
  cv.width = 32;
  cv.height = 32;
  var c2 = cv.getContext("2d");
  var src = icon_src_tile(name);
  if (src) c2.drawImage(src.cv, src.sx, src.sy, 32, 32, 0, 0, 32, 32);
  else {
    var img = ICON_IMG[name];
    if (!img || !img.complete || !img.naturalWidth) return null;
    c2.drawImage(img, 0, 0, 32, 32);
  }
  c2.globalCompositeOperation = "source-in";
  c2.fillStyle = color;
  c2.fillRect(0, 0, 32, 32);
  ICON_TINT[key] = cv;
  ICON_TINT_N++;
  if (ICON_TINT_N > 4000) {
    ICON_TINT = {};
    ICON_TINT_N = 0;
  }
  return cv;
}

function icon_flip(name, color) {
  var key = name + "|" + color + "|f";
  if (ICON_TINT[key]) return ICON_TINT[key];
  var base = icon_tint(name, color);
  if (!base) return null;
  var cv = document.createElement("canvas");
  cv.width = 32;
  cv.height = 32;
  var c2 = cv.getContext("2d");
  c2.translate(32, 0);
  c2.scale(-1, 1);
  c2.drawImage(base, 0, 0);
  ICON_TINT[key] = cv;
  ICON_TINT_N++;
  if (ICON_TINT_N > 4000) {
    ICON_TINT = {};
    ICON_TINT_N = 0;
  }
  return cv;
}

function draw_icon(ctx, name, px, py, ts, color, flip) {
  if (!ICON_SET[name]) name = "warn";
  var tmp_t = flip ? icon_flip(name, color) : icon_tint(name, color);
  if (!tmp_t) return;
  var pad = ts * 0.14;
  ctx.drawImage(tmp_t, px + pad, py + pad, ts - pad * 2, ts - pad * 2);
}

ICON_LIST.forEach((nm) => {
  ICON_SET[nm] = 1;
});
