var DISCORD_URL = "https://discord.gg/NKBkgNWGG";
var MENU_SIM = {
  timer: null,
  cv: null,
  ctx: null,
  ts: 16,
  ox: 0,
  oy: 0,
  ents: [],
  focus: -1,
  turn: 0,
  on: false,
  resize_hook: false,
};
var MENU_SIM_HOST_ICONS = ["fang", "spider", "imp", "ogre", "raider", "ghost", "skull", "dragon"];
var MENU_SIM_FR_ICONS = ["folks", "guard", "monk", "elder", "maid", "priest", "merch"];
var MENU_SIM_NEU_ICONS = ["traveler", "adventurer", "hunter", "figure", "comp"];
var MENU_SIM_HOST_FACS = ["beast", "bandit", "undead", "riftspawn"];
var MENU_SIM_TINTS = { host: "#d99a86", fr: "#a9c8a4", neu: "#c9c4b4" };

function menu_save_status() {
  var st = vfs_status();
  if (!st.supported)
    return "Saves: browser memory only — this browser cannot write to a saves folder.";
  if (st.mode == "fs")
    return 'Saves: writing to linked folder "' + st.label + '/saves" on disk.';
  return "Saves: browser memory only — open Saves to link a saves folder on disk.";
}

function render_menu() {
  menu_sim_stop();
  var app = elid("app");
  app.innerHTML = "";
  var elm = elv("div", "menu menuwide");
  var h1 = elv("h1");
  h1.innerHTML = "UNKNOWN <span>WORLD</span>";
  elm.appendChild(h1);
  elm.appendChild(elv("div", "saveinfo", menu_save_status()));
  var stack = elv("div", "stack");
  var au = slot_info("auto");
  var playable = au && !au.dead;
  var cb = elv("button");
  var cmain = elv("div", "clabel", "Continue");
  var cwhen = elv("small", "cwhen", "No autosave yet — start a run first");
  if (playable) {
    cmain.textContent =
      "Continue — " + au.name + " (Lv " + au.lvl + ", Act " + au.act + "/" + au.size + ")";
    cwhen.textContent = save_when_text(au);
  } else if (au) {
    cmain.textContent = "Continue";
    cwhen.textContent = save_when_text(au) + " — run ended";
  }
  cb.appendChild(cmain);
  cb.appendChild(cwhen);
  cb.disabled = !playable;
  cb.onclick = () => run_load("auto");
  stack.appendChild(cb);
  var nb = elv("button", "pri", "New Run");
  nb.onclick = new_run_screen;
  stack.appendChild(nb);
  var sb = elv("button", null, "Saves");
  sb.onclick = saves_modal;
  stack.appendChild(sb);
  var ab = elv(
    "button",
    null,
    "Achievements (" +
      Object.keys(ACH.earned).length +
      "/" +
      DATA.achs.length +
      ")",
  );
  ab.onclick = achs_modal;
  stack.appendChild(ab);
  var mb = elv("button", null, "Mods (" + mods_user_list().length + ")");
  mb.onclick = mods_modal;
  stack.appendChild(mb);
  var hb = elv("button", null, "Help");
  hb.onclick = help_menu_modal;
  stack.appendChild(hb);
  var st = elv("button", null, "Settings");
  st.onclick = settings_modal;
  stack.appendChild(st);
  var ex = elv("button", null, "Exit");
  ex.onclick = exit_app;
  stack.appendChild(ex);
  elm.appendChild(stack);
  var dsc = elv("button", "discordbtn");
  dsc.appendChild(icon_el("discord", 18));
  dsc.title = "Join the Discord — " + DISCORD_URL;
  dsc.onclick = () => {
    window.open(DISCORD_URL, "_blank");
  };
  elm.appendChild(dsc);
  var ver = elv("div", "ver", "v" + GAME_VERSION);
  ver.title = VERSION_NOTE;
  elm.appendChild(ver);
  app.appendChild(elm);
  if (SET.menu_sim === false) return;
  menu_sim_start();
}

function menu_sim_terrain(wx, wy) {
  var tmp_e = v_noise(wx, wy, 18, 1) * 0.78 + v_noise(wx, wy, 9, 2) * 0.22;
  if (tmp_e < 0.3) return "o";
  if (tmp_e < 0.36) return "w";
  if (tmp_e > 0.8) {
    if (v_noise(wx, wy, 9, 17) < 0.42) return "k";
    return "M";
  }
  if (tmp_e > 0.74) return "h";
  if (Math.abs(v_noise(wx, wy, 38, 60) - 0.5) < 0.011) return "v";
  if (Math.abs(v_noise(wx, wy, 23, 61) - 0.5) < 0.007) return "v";
  if (!POOLS || !POOLS.biomes || !POOLS.biomes.fan) return "g";
  return w_pick(POOLS.biomes.fan, cell_hash(wx, wy, 55), 0.5);
}

function menu_sim_pass(ch) {
  return "ofwM".indexOf(ch) < 0;
}

function menu_sim_kind(fac) {
  if (MENU_SIM_HOST_FACS.indexOf(fac) >= 0) return "host";
  if (fac == "town") return "fr";
  return "neu";
}

function menu_sim_ring(ent) {
  if (typeof stance_ring == "function" && typeof STATE != "undefined" && STATE && STATE.rel)
    return stance_ring(ent.fac).col;
  if (ent.kind == "host") return "#ff5a4a";
  if (ent.kind == "fr") return "#7fd89a";
  return "#e8ecf2";
}

function menu_sim_spawn_one(cx, cy, rad) {
  var kind_pick = roll(0, 2);
  var pool = MENU_SIM_NEU_ICONS;
  var fac = "wanderer";
  if (kind_pick == 0) {
    pool = MENU_SIM_HOST_ICONS;
    fac = MENU_SIM_HOST_FACS[roll(0, MENU_SIM_HOST_FACS.length - 1)];
  } else if (kind_pick == 1) {
    pool = MENU_SIM_FR_ICONS;
    fac = "town";
  }
  for (var tries = 0; tries < 24; tries++) {
    var wx = cx + roll(-rad, rad),
      wy = cy + roll(-rad, rad);
    if (!menu_sim_pass(menu_sim_terrain(wx, wy))) continue;
    var busy = false;
    MENU_SIM.ents.forEach((ent) => {
      if (ent.x == wx && ent.y == wy) busy = true;
    });
    if (busy) continue;
    var hp_max = roll(6, 14);
    return {
      x: wx,
      y: wy,
      hp: hp_max,
      hp_max: hp_max,
      fac: fac,
      kind: menu_sim_kind(fac),
      icon: pool[roll(0, pool.length - 1)],
    };
  }
  return null;
}

function menu_sim_populate(cx, cy) {
  var want = 9 - MENU_SIM.ents.length;
  for (var idx = 0; idx < want; idx++) {
    var ent = menu_sim_spawn_one(cx, cy, 14);
    if (ent) MENU_SIM.ents.push(ent);
  }
}

function menu_sim_pick_focus() {
  var alive = [];
  MENU_SIM.ents.forEach((ent) => {
    if (ent.hp > 0) alive.push(ent);
  });
  if (!alive.length) return -1;
  return MENU_SIM.ents.indexOf(alive[Math.floor(Math.random() * alive.length)]);
}

function menu_sim_enemy_near(ent, rad) {
  var best = null,
    best_d = 0;
  MENU_SIM.ents.forEach((other) => {
    if (other == ent || other.hp <= 0) return;
    if (other.kind == ent.kind) return;
    var step_d = Math.abs(other.x - ent.x) + Math.abs(other.y - ent.y);
    if (step_d > rad) return;
    if (best == null || step_d < best_d) {
      best = other;
      best_d = step_d;
    }
  });
  return best;
}

function menu_sim_step(ent, dx, dy) {
  var nx = ent.x + dx,
    ny = ent.y + dy;
  if (!menu_sim_pass(menu_sim_terrain(nx, ny))) return false;
  var busy = false;
  MENU_SIM.ents.forEach((other) => {
    if (other != ent && other.hp > 0 && other.x == nx && other.y == ny) busy = true;
  });
  if (busy) return false;
  ent.x = nx;
  ent.y = ny;
  return true;
}

function menu_sim_tick() {
  if (typeof document != "undefined" && document.hidden) return;
  MENU_SIM.turn++;
  MENU_SIM.ents.forEach((ent) => {
    if (ent.hp <= 0) return;
    var foe = menu_sim_enemy_near(ent, 7);
    if (foe) {
      var dx = foe.x - ent.x,
        dy = foe.y - ent.y;
      if (Math.abs(dx) + Math.abs(dy) <= 1) {
        foe.hp -= roll(1, 3);
        return;
      }
      var step_x = 0,
        step_y = 0;
      if (Math.abs(dx) > Math.abs(dy)) step_x = dx > 0 ? 1 : -1;
      else step_y = dy > 0 ? 1 : -1;
      if (menu_sim_step(ent, step_x, step_y)) return;
      menu_sim_step(ent, dx > 0 ? 1 : dx < 0 ? -1 : 0, dy > 0 ? 1 : dy < 0 ? -1 : 0);
      return;
    }
    var dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    var dir = dirs[roll(0, dirs.length - 1)];
    menu_sim_step(ent, dir[0], dir[1]);
  });
  var dead = MENU_SIM.ents.filter((ent) => ent.hp <= 0);
  if (dead.length) MENU_SIM.ents = MENU_SIM.ents.filter((ent) => ent.hp > 0);
  if (MENU_SIM.focus < 0 || MENU_SIM.focus >= MENU_SIM.ents.length) MENU_SIM.focus = menu_sim_pick_focus();
  if (MENU_SIM.ents.length < 7)
    menu_sim_populate(MENU_SIM.ox + Math.round(MENU_SIM.turn / 4), MENU_SIM.oy);
}

function menu_sim_draw() {
  var c2 = MENU_SIM.ctx;
  if (!c2) return;
  var ts = MENU_SIM.ts;
  var cv = MENU_SIM.cv;
  var cols = Math.ceil(cv.width / ts) + 2,
    rows = Math.ceil(cv.height / ts) + 2;
  if (MENU_SIM.focus < 0 || MENU_SIM.focus >= MENU_SIM.ents.length) MENU_SIM.focus = menu_sim_pick_focus();
  var focus_ent = MENU_SIM.focus >= 0 ? MENU_SIM.ents[MENU_SIM.focus] : null;
  if (!focus_ent) focus_ent = { x: MENU_SIM.ox, y: MENU_SIM.oy };
  c2.fillStyle = "#0c0d10";
  c2.fillRect(0, 0, cv.width, cv.height);
  for (var ry = 0; ry < rows; ry++)
    for (var rx = 0; rx < cols; rx++) {
      var wx = focus_ent.x + rx - Math.floor(cols / 2),
        wy = focus_ent.y + ry - Math.floor(rows / 2);
      var ch = menu_sim_terrain(wx, wy);
      var tile_ent = DATA.tile_idx[ch];
      if (!tile_ent) continue;
      c2.fillStyle = tile_ent.col;
      c2.fillRect((rx - 1) * ts, (ry - 1) * ts, ts + 1, ts + 1);
    }
  MENU_SIM.ents.forEach((ent) => {
    if (ent.hp <= 0) return;
    var px = (ent.x - focus_ent.x + Math.floor(cols / 2) - 1) * ts + ts / 2,
      py = (ent.y - focus_ent.y + Math.floor(rows / 2) - 1) * ts + ts / 2;
    if (px < -ts || py < -ts || px > cv.width + ts || py > cv.height + ts) return;
    var tint = MENU_SIM_TINTS[ent.kind] || MENU_SIM_TINTS.neu;
    var spr = ent_sprite(ent.icon, tint, { col: menu_sim_ring(ent), w: 2, a: 1 });
    var side = ts * 0.8;
    c2.drawImage(spr, px - side / 2, py - side / 2, side, side);
    if (ent.hp < ent.hp_max) ren_hp_bar(c2, px - ts / 2, py - ts / 2, ts, ent.hp, ent.hp_max);
  });
}

function menu_sim_start() {
  menu_sim_stop();
  if (typeof document == "undefined") return;
  MENU_SIM.on = true;
  MENU_SIM.turn = 0;
  MENU_SIM.ox = roll(-400, 400);
  MENU_SIM.oy = roll(-400, 400);
  MENU_SIM.ents = [];
  MENU_SIM.focus = -1;
  menu_sim_populate(MENU_SIM.ox, MENU_SIM.oy);
  MENU_SIM.focus = menu_sim_pick_focus();
  var cv = document.createElement("canvas");
  cv.className = "menusim";
  cv.width = window.innerWidth;
  cv.height = window.innerHeight;
  elid("app").appendChild(cv);
  MENU_SIM.cv = cv;
  MENU_SIM.ctx = cv.getContext("2d");
  menu_sim_draw();
  MENU_SIM.timer = setInterval(() => {
    menu_sim_tick();
    menu_sim_draw();
  }, 1000);
  if (!MENU_SIM.resize_hook) {
    MENU_SIM.resize_hook = true;
    window.addEventListener("resize", () => {
      if (!MENU_SIM.on || !MENU_SIM.cv) return;
      MENU_SIM.cv.width = window.innerWidth;
      MENU_SIM.cv.height = window.innerHeight;
      menu_sim_draw();
    });
  }
}

function menu_sim_stop() {
  MENU_SIM.on = false;
  if (MENU_SIM.timer) {
    clearInterval(MENU_SIM.timer);
    MENU_SIM.timer = null;
  }
  if (MENU_SIM.cv && MENU_SIM.cv.parentNode) MENU_SIM.cv.parentNode.removeChild(MENU_SIM.cv);
  MENU_SIM.cv = null;
  MENU_SIM.ctx = null;
  MENU_SIM.ents = [];
  MENU_SIM.focus = -1;
}
