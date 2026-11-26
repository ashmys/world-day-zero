var MENU_TABS = [
  ["saves", "Saves"],
  ["mods", "Mods"],
  ["set", "Settings"],
  ["others", "Others"],
];
var SETTINGS_TABS = [
  ["ui", "Interface"],
  ["vis", "Visual"],
  ["gfx", "Graphics"],
  ["aud", "Audio"],
  ["ctl", "Controls"],
  ["oth", "Other"],
];
var SF = null;

function menu_modal() {
  if (!STATE) {
    render_menu();
    return;
  }
  stop_walk();
  UI.menu_tab = UI.menu_tab || "saves";
  UI.open_mask(false);
  var card = elv("div", "modal sheet menuboard");
  var tabs = elv("div", "tabsrow menutabs");
  var tabscroll = elv("div", "tabscroll");
  MENU_TABS.forEach((tmp_t) => {
    var cls = "tabbtn";
    if (UI.menu_tab == tmp_t[0]) cls += " on";
    var bt = elv("button", cls, tmp_t[1]);
    bt.onclick = () => {
      UI.menu_tab = tmp_t[0];
      menu_refresh();
    };
    tabscroll.appendChild(bt);
  });
  tabs.appendChild(tabscroll);
  var close_btn = elv("button", "tabclose");
  close_btn.appendChild(icon_el("close", 16));
  close_btn.title = "Close menu";
  close_btn.onclick = close_modal;
  tabs.appendChild(close_btn);
  card.appendChild(tabs);
  var body = elv("div", "menubody");
  card.appendChild(body);
  var mf = elv("div", "mf");
  var resume = elv("button", "pri", "Resume");
  resume.onclick = close_modal;
  mf.appendChild(resume);
  var exit = elv("button", "danger", "Exit to Menu");
  exit.onclick = () => {
    auto_save();
    UI.menu();
  };
  mf.appendChild(exit);
  card.appendChild(mf);
  elid("mask").appendChild(card);
  menu_body_fill(body);
}

function menu_body_stretch(body, on) {
  var disp = "";
  if (on) disp = "flex";
  var ovf = "";
  if (on) ovf = "hidden";
  body.style.display = disp;
  body.style.flexDirection = "column";
  body.style.overflowY = ovf;
}

function menu_body_fill(body) {
  scroll_keep(body, () => {
    menu_body_stretch(body, UI.menu_tab == "set" || UI.menu_tab == "others");
    body.innerHTML = "";
    if (UI.menu_tab == "saves") body.appendChild(saves_body());
    if (UI.menu_tab == "help") body.appendChild(help_body());
    if (UI.menu_tab == "ach") body.appendChild(achs_body());
    if (UI.menu_tab == "mods") body.appendChild(mods_body());
    if (UI.menu_tab == "others") vtab_mount(body, "menu_others");
    if (UI.menu_tab == "set") {
      var slot = elv("div", "settingslot");
      body.appendChild(slot);
      settings_board_fill(slot);
    }
  });
}

function menu_refresh() {
  var body = elid("mask").querySelector(".menubody");
  if (!body) return;
  var tabs = elid("mask").querySelector(".menutabs");
  if (tabs)
    Array.prototype.forEach.call(tabs.querySelectorAll(".tabbtn"), (bt, idx) => {
      var cls = "tabbtn";
      if (MENU_TABS[idx] && MENU_TABS[idx][0] == UI.menu_tab) cls += " on";
      bt.className = cls;
    });
  menu_body_fill(body);
}

function help_body() {
  var elm = elv("div");
  [
    "Move — WASD / arrows / QEZC diagonals, or tap a tile. Far tap starts auto-walk.",
    "Auto-walk — halts once when a hostile is near; tap the same target again to keep moving. Stops when player is attacked.",
    "Hold move — hold a d-pad button to move repeatedly; hold the Wait/Act/Get shortcuts on the low bar to repeat them. Keys 1-9 trigger low-bar buttons in order.",
    "Water — player can swim across water. Swimming drains stamina (slow entities cross at double turn cost); at 0 stamina it drains HP, but stamina trickles back even while swimming. Broken gear can be repaired at the town smith.",
    "Day/night — one day is 1440 turns (1 turn = 1 minute). Night lowers visibility for everyone; light is sight. Beds let you sleep until dawn.",
    "Factions — NPCs belong to factions (townfolk, wanderers, beasts, bandits, undead, riftspawn and more). Relations drift and decide who fights, ignores, or helps whom.",
    "Act (sword icon or F) — attacks a hostile beside you, shoots with a ranged weapon and ammo, attacks hostile NPCs, talks to NPCs, picks up loot, or searches the tile.",
    "Ranged — bows and slings need ammo (arrows, stones). When ammo runs out, wielders close in and fight melee.",
    "Cooking — raw meat from carcasses can sicken you. Use it while standing on a camp, town tile or house floor to cook it.",
    "Carrying — items have weight (kg). Walking onto a tile auto-picks everything that fits; pressing Get again overloads up to double your weight limit but slows every turn.",
    "Capacity — body weight sets the base (25% of body kg), STR raises it, and a backpack worn on the back adds a flat bonus of its own. The skill tree adds more through Hauling and Packing.",
    "Skill tree — each level grants 1 point. Basic actions (attack, defend, wait, sleep, use, pickup, throw, talk) are free; category skills need points.",
    "Talking — tap a non-hostile NPC to open the talk panel: chat, ask around, ask for work. Lines change with the NPC's mood, wounds and your karma. Jobs repeat after a cooldown and pay when you deliver.",
    "Gold — coins are items: they have weight, sit in the inventory list and can be dropped or thrown at a foe; heavier purses slow you down.",
    "Saves — .save files, 100 slots (10 per page). Encrypted by default; switch to plain saves in Settings > Other.",
    "Panels — bottom buttons open Chat / Stats / Gear / Inventory / Tree / Skills / Quests / Map / Folks / World tabs in one near-fullscreen panel; close with the X in the top-right corner.",
    "Map tab — drag to pan the world map, +/- to zoom, center button recenters on player. Only places you have discovered are shown.",
    "Chat — the 3-line strip above the bar opens the chat tab; L key also works. NPC talks land there too; type to say something to nearby folk, and with Developer mode on type / commands (try /help).",
    "Sleep at camps, beds and inns to heal and set a checkpoint. Permadeath runs skip checkpoints.",
    "Mods — put a folder with a mod.json file into the mods/ folder next to index.html; toggle or remove your custom mods in the Mods panel.",
  ].forEach((tmp_t) => elm.appendChild(elv("div", "li", tmp_t)));
  return elm;
}

function achs_body() {
  var elm = elv("div");
  var pk = perk_list();
  if (Object.keys(pk).length)
    elm.appendChild(
      elv(
        "div",
        "mini",
        "Active perks: " +
          Object.keys(pk)
            .map((key) => key + " +" + pk[key])
            .join(" · "),
      ),
    );
  var elm_2 = elv("div", "achg");
  DATA.achs.forEach((tmp_a) => {
    var on = !!ACH.earned[tmp_a.id];
    var box_cls = "ach";
    if (on) box_cls += " on";
    var elm_3 = elv("div", box_cls);
    elm_3.appendChild(elv("div", "nm", tmp_a.name));
    var desc = tmp_a.desc;
    if (tmp_a.perk) desc += " (perk: " + Object.keys(tmp_a.perk).join(", ") + ")";
    elm_3.appendChild(elv("div", "ds", desc));
    elm_2.appendChild(elm_3);
  });
  elm.appendChild(elm_2);
  var un = unlock_list();
  if (un.length)
    elm.appendChild(elv("div", "mini", "Unlocked origins: " + un.join(", ")));
  return elm;
}

function settings_modal() {
  UI.set_tab = UI.set_tab || "ui";
  UI.open_mask(false);
  var card = elv("div", "modal sheet setboard");
  var slot = elv("div", "settingslot");
  card.appendChild(slot);
  var mf = elv("div", "mf");
  var done = elv("button", "pri", "Done");
  done.onclick = close_modal;
  mf.appendChild(done);
  card.appendChild(mf);
  elid("mask").appendChild(card);
  settings_board_fill(slot);
}

function settings_tab_list() {
  var out = SETTINGS_TABS.slice();
  if (SET.dev_mode) out.push(["adv", "Advanced"]);
  return out;
}

function settings_tabs_sync() {
  var cfg = VTABS.def("settings");
  if (!cfg) return;
  cfg.tabs = settings_tab_list().map((tmp_t) => [tmp_t[0], null, tmp_t[1]]);
  if (UI.set_tab == "adv" && !SET.dev_mode) UI.set_tab = "ui";
}

function settings_board_fill(slot) {
  UI.set_tab = UI.set_tab || "ui";
  scroll_keep(slot, () => {
    slot.innerHTML = "";
    var cols = elv("div", "setcols");
    vtab_mount(cols, "settings");
    slot.appendChild(cols);
  });
}

function settings_refresh() {
  var slot = elid("mask").querySelector(".settingslot");
  if (!slot) {
    settings_modal();
    return;
  }
  settings_board_fill(slot);
}

function settings_tab_ui(tmp_b) {
  tmp_b.appendChild(
    opt_row(
      "Theme",
      [
        ["dark", "Dark"],
        ["light", "Light"],
      ].map((wx) => ({ id: wx[0], name: wx[1] })),
      get_theme(),
      (id) => {
        set_theme(id);
        settings_refresh();
        return true;
      },
    ),
  );
  var acc_row = elv("div", "frow");
  acc_row.appendChild(elv("label", null, "Accent color (UI highlight)"));
  var sw = elv("div", "opts");
  [
    ["", "Default"],
    ["#b7bec7", "Stone"],
    ["#8fa4c8", "Steel blue"],
    ["#7fd89a", "Moss"],
    ["#d8b45a", "Brass"],
    ["#c88f8f", "Clay"],
  ].forEach((tmp_p) => {
    var pb = elv("button", SET.acc == tmp_p[0] ? "sel" : null, tmp_p[1]);
    pb.onclick = () => {
      SET.acc = tmp_p[0];
      set_save();
      ui_apply_frame();
      settings_refresh();
    };
    sw.appendChild(pb);
  });
  acc_row.appendChild(sw);
  var cin = elv("input");
  cin.type = "color";
  cin.value = acc_hex() || "#b7bec7";
  cin.onchange = () => {
    SET.acc = cin.value;
    set_save();
    ui_apply_frame();
    settings_refresh();
  };
  acc_row.appendChild(cin);
  tmp_b.appendChild(acc_row);
  var srow = elv("div", "frow");
  srow.appendChild(elv("label", null, "UI size: " + Math.round((SET.ui_scale || 1) * 100) + "%"));
  var sr = elv("input");
  sr.type = "range";
  sr.min = "0.85";
  sr.max = "1.4";
  sr.step = "0.05";
  sr.value = String(SET.ui_scale || 1);
  sr.oninput = () => {
    SET.ui_scale = +sr.value;
    srow.querySelector("label").textContent = "UI size: " + Math.round(SET.ui_scale * 100) + "%";
    ui_apply_frame();
    set_save();
    if (typeof ui_abh_sync == "function") ui_abh_sync();
  };
  srow.appendChild(sr);
  tmp_b.appendChild(srow);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "UI size scales the top bar, log strip, action bar, zoom buttons and d-pad. Panels and the world canvas keep their own scale.",
    ),
  );
  var frow = elv("div", "frow");
  frow.appendChild(elv("label", null, "Font size: " + Math.round((SET.font_size || 1) * 100) + "%"));
  var fr = elv("input");
  fr.type = "range";
  fr.min = "0.8";
  fr.max = "1.6";
  fr.step = "0.05";
  fr.value = String(SET.font_size || 1);
  fr.oninput = () => {
    SET.font_size = +fr.value;
    frow.querySelector("label").textContent = "Font size: " + Math.round(SET.font_size * 100) + "%";
    if (typeof font_size_sync == "function") font_size_sync();
    set_save();
  };
  frow.appendChild(fr);
  tmp_b.appendChild(frow);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Font size scales every text in panels, bars and menus (80-160%). The world canvas is unaffected.",
    ),
  );
  var lkb = elv(
    "button",
    SET.lowbar_keep ? "sel" : null,
    "Keep action lowbar with d-pad: " + (SET.lowbar_keep ? "On" : "Off"),
  );
  lkb.onclick = () => {
    SET.lowbar_keep = !SET.lowbar_keep;
    set_save();
    IN.build_pad();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(lkb);
  var ccb = elv(
    "button",
    SET.show_coords ? "sel" : null,
    "Show coordinates: " + (SET.show_coords ? "On" : "Off"),
  );
  ccb.onclick = () => {
    SET.show_coords = !SET.show_coords;
    set_save();
    if (typeof refresh == "function") refresh();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(ccb);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Coordinates chip sits at the top-left of the world view and reads x, y plus the layer you are on. Turn it off for a cleaner screen.",
    ),
  );
  tmp_b.appendChild(elv("h3", "sh", "Action bar shortcuts"));
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Toggle a shortcut to put it on the bar — it jumps to the top. Drag a row to reorder. Every run can keep its own bar: while a run is active the layout is saved into that run, and you can keep it as the default for new runs.",
    ),
  );
  tmp_b.appendChild(shortcuts_body());
}

function settings_tab_vis(tmp_b) {
  tmp_b.appendChild(
    opt_row(
      "Turn speed",
      TURN_SPEEDS.map((wx) => ({ id: wx[0], name: wx[1] })),
      String(SET.turn_ms || 45),
      (id) => {
        SET.turn_ms = parseInt(id);
        set_save();
        if (typeof anim_css_sync == "function") anim_css_sync();
        settings_refresh();
        return true;
      },
    ),
  );
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Turn speed sets how fast auto-walk and held movement take each turn — and every world animation (glide, swings, popups) keeps pace with it.",
    ),
  );
  var fxm = elv(
    "button",
    SET.fx_move ? "sel" : null,
    "Movement animation: " + (SET.fx_move ? "On" : "Off"),
  );
  fxm.onclick = () => {
    SET.fx_move = !SET.fx_move;
    set_save();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(fxm);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Movement animation glides the hero, mobs and townsfolk between tiles instead of snapping. Off = entities teleport tile to tile, nothing eases.",
    ),
  );
  var fxf = elv(
    "button",
    SET.fx_fx ? "sel" : null,
    "Visual effects and popups: " + (SET.fx_fx ? "On" : "Off"),
  );
  fxf.onclick = () => {
    SET.fx_fx = !SET.fx_fx;
    set_save();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(fxf);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Weapon aftereffects (sword arcs, hammer slams, axe chops, spear thrusts, staff sparks) and the floating item popups above entities. Off = bare-bones picture, damage numbers stay.",
    ),
  );
  var pfo = elv(
    "button",
    SET.perf_overlay ? "sel" : null,
    "Performance overlay: " + (SET.perf_overlay ? "On" : "Off"),
  );
  pfo.onclick = () => {
    SET.perf_overlay = !SET.perf_overlay;
    set_save();
    if (typeof perf_overlay_sync == "function") perf_overlay_sync();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(pfo);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Performance overlay pins a readout under the log: FPS, frame time, main-thread CPU load, JS heap memory, canvas stats and per-system profiling (world draw, tiles, lighting, turn logic). Browsers do not expose GPU utilization, so the canvas row shows render resolution and quality instead.",
    ),
  );
}

function settings_tab_gfx(tmp_b) {
  tmp_b.appendChild(
    opt_row(
      "Device performance",
      [
        ["auto", "Auto detect"],
        ["high", "High"],
        ["mid", "Balanced"],
        ["low", "Low-end saver"],
      ].map((wx) => ({ id: wx[0], name: wx[1] })),
      SET.perf_mode || "auto",
      (id) => {
        SET.perf_mode = id;
        if (id == "auto") {
          var lvl = device_cap_detect();
          perf_apply(lvl, true);
          notify("Auto device profile: " + lvl);
        } else {
          perf_apply(id, false);
        }
        set_save();
        settings_refresh();
        return true;
      },
    ),
  );
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Auto detect reads device capability once at boot and applies a matching profile (render resolution, render distance, streaming budgets, effect caps), then eases settings down automatically if the device still runs slow or hot. Current profile: " +
        (SET.perf_level || "unset") +
        ".",
    ),
  );
  var thr_btn = elv("button", SET.throttle ? "sel" : null, "10x throttle: " + (SET.throttle ? "On" : "Off"));
  thr_btn.onclick = () => {
    SET.throttle = !SET.throttle;
    set_save();
    REN.resize();
    if (typeof ren_reset_light == "function") ren_reset_light();
    settings_refresh();
    notify(SET.throttle ? "10x throttle on: background work capped, render at 1x." : "10x throttle off.");
    return true;
  };
  tmp_b.appendChild(thr_btn);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "10x throttle cuts CPU and GPU work about tenfold: background streaming and lighting rebuild at ~6-10 fps, the light layer redraws every 330 ms and the world renders at 1x resolution. Interaction stays full speed; turn the throttle off for maximum smoothness.",
    ),
  );
  var dfps_btn = elv(
    "button",
    SET.dyn_fps ? "sel" : null,
    "Dynamic FPS saver: " + (SET.dyn_fps ? "On" : "Off"),
  );
  dfps_btn.onclick = () => {
    SET.dyn_fps = !SET.dyn_fps;
    set_save();
    if (typeof fps_kick == "function") fps_kick();
    settings_refresh();
    notify(SET.dyn_fps ? "Dynamic FPS saver on: rendering drops to ~1 fps while hidden or unfocused." : "Dynamic FPS saver off.");
    return true;
  };
  tmp_b.appendChild(dfps_btn);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Dynamic FPS saver drops rendering to about one frame per second while the tab is hidden or the window loses focus, to spare the battery. It is off by default because returning from a quick app switch can feel laggy while it is on.",
    ),
  );
  var mem_row = range_row(
    "Memory limit",
    "mem_cap_mb",
    192,
    1024,
    64,
    function () {},
    function (v) {
      return v + " MB heap";
    },
  );
  tmp_b.appendChild(mem_row);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Memory limit is the JS heap ceiling the game defends: past it, far-tile, sprite, LOD and canvas caches are trimmed until usage falls back under the cap. Browsers that do not expose heap size simply keep the built-in cache caps.",
    ),
  );
  tmp_b.appendChild(
    opt_row(
      "Texture filter",
      [
        ["nearest", "Nearest (crisp pixels)"],
        ["linear", "Linear (smooth)"],
      ].map((wx) => ({ id: wx[0], name: wx[1] })),
      SET.tex_filter || "nearest",
      (id) => {
        SET.tex_filter = id;
        set_save();
        settings_refresh();
        if (typeof REN != "undefined" && REN.request) REN.request();
        return true;
      },
    ),
  );
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Texture filter sets how the world resamples every texture and sprite. Nearest keeps blocky pixels crisp at any zoom; linear blends colors for a softer look.",
    ),
  );
  tmp_b.appendChild(
    opt_row(
      "Render quality",
      [
        ["fast", "Fast (1x)"],
        ["balanced", "Balanced (1.5x)"],
        ["high", "Sharp (2x)"],
      ].map((wx) => ({ id: wx[0], name: wx[1] })),
      SET.quality,
      (id) => {
        SET.quality = id;
        SET.quality_chosen = true;
        set_save();
        REN.resize();
        settings_refresh();
        return true;
      },
    ),
  );
  var rd = range_row(
    "Render distance",
    "view_rad",
    8,
    72,
    2,
    function () {
      if (typeof fog_touch == "function") fog_touch();
      fov();
      if (typeof REN != "undefined" && REN.request) REN.request();
    },
    function (v) {
      return v + " tiles";
    },
  );
  tmp_b.appendChild(rd);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Render distance is how far the hero reveals the world each turn, in tiles. The radius is fixed: it never grows or shrinks with zoom level, only this dial moves it. Shorter ranges keep fog thick and turns fast; longer ranges reveal more but cost more per step.",
    ),
  );
  var fu = range_row(
    "Unexplored fog",
    "fog_shade",
    0,
    100,
    1,
    function () {
      if (typeof fog_touch == "function") fog_touch();
      if (typeof REN != "undefined" && REN.request) REN.request();
    },
    function (v) {
      return v + "%";
    },
  );
  tmp_b.appendChild(fu);
  var fs = range_row(
    "Shadowed tiles",
    "fog_shadow",
    0,
    100,
    1,
    function () {
      if (typeof fog_touch == "function") fog_touch();
      if (typeof REN != "undefined" && REN.request) REN.request();
    },
    function (v) {
      return v + "%";
    },
  );
  tmp_b.appendChild(fs);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Unexplored fog dims tiles you have never seen; shadowed tiles are explored tiles outside your sight right now. Unexplored caves always stay pitch dark.",
    ),
  );
  var msim = elv("button", SET.menu_sim === false ? null : "sel", "Menu simulation: " + (SET.menu_sim === false ? "Off" : "On"));
  msim.onclick = () => {
    SET.menu_sim = SET.menu_sim === false;
    set_save();
    if (!SET.menu_sim && typeof menu_sim_stop == "function") menu_sim_stop();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(msim);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "The main menu can run a lightweight world simulation behind the title: one turn per second, the camera follows a random creature until it dies, then picks another. Turn it off to save battery; the menu then uses the plain backdrop.",
    ),
  );
  var fr = elv("div", "frow");
  fr.appendChild(elv("label", null, "Default zoom: " + REN.zoom + "px"));
  var elm = elv("input");
  elm.type = "range";
  elm.min = "14";
  elm.max = "64";
  elm.step = "2";
  elm.value = String(REN.zoom);
  elm.oninput = () => {
    REN.zoom = parseInt(elm.value);
    SET.zoom = REN.zoom;
    fr.querySelector("label").textContent = "Default zoom: " + REN.zoom + "px";
    REN.draw();
  };
  fr.appendChild(elm);
  tmp_b.appendChild(fr);
  var zrow = elv("div", "frow");
  var zspd = clamp(+(SET.zoom_speed || 1.5), 0.5, 4);
  zrow.appendChild(elv("label", null, "Zoom scroll speed: " + zspd + "x"));
  var zin = elv("input");
  zin.type = "range";
  zin.min = "0.5";
  zin.max = "4";
  zin.step = "0.25";
  zin.value = String(zspd);
  zin.oninput = () => {
    SET.zoom_speed = clamp(+zin.value, 0.5, 4);
    zrow.querySelector("label").textContent = "Zoom scroll speed: " + SET.zoom_speed + "x";
    set_save();
  };
  zrow.appendChild(zin);
  tmp_b.appendChild(zrow);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Zoom scroll speed scales how far each wheel notch zooms (default 1.5x ≈ 1.4 zoom per notch). Fast scrolling stacks notches, so higher values cross the map in fewer turns of the wheel.",
    ),
  );
  tmp_b.appendChild(
    opt_row(
      "Screen orientation",
      [
        ["auto", "Auto"],
        ["portrait", "Portrait"],
        ["landscape", "Landscape"],
      ].map((wx) => ({ id: wx[0], name: wx[1] })),
      SET.orient,
      (id) => {
        SET.orient = id;
        set_save();
        ui_apply_frame();
        settings_refresh();
        return true;
      },
    ),
  );
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Orientation lock applies where the browser allows it. World cache keeps generated chunks so returning to an area does not regenerate it.",
    ),
  );
  var cch = elv("button", SET.world_cache ? "sel" : null, "World cache: " + (SET.world_cache ? "On" : "Off"));
  cch.onclick = () => {
    SET.world_cache = !SET.world_cache;
    set_save();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(cch);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "World cache keeps generated chunks on disk so returning to an area does not regenerate it. Streaming and memory dials live in the Advanced tab (Developer mode).",
    ),
  );
}

function range_row(label, key, lo, hi, step, on_apply, fmt) {
  var row = elv("div", "frow");
  var val = clamp(Math.round(+SET[key] || lo), lo, hi);
  var show = function (v) {
    return label + ": " + (fmt ? fmt(v) : v);
  };
  row.appendChild(elv("label", null, show(val)));
  var inp = elv("input");
  inp.type = "range";
  inp.min = String(lo);
  inp.max = String(hi);
  inp.step = String(step);
  inp.value = String(val);
  inp.oninput = () => {
    var next = clamp(+inp.value, lo, hi);
    SET[key] = next;
    row.querySelector("label").textContent = show(next);
    set_save();
    if (on_apply) on_apply(next);
  };
  row.appendChild(inp);
  return row;
}

function stream_num_row(label, key, lo, hi, step) {
  var row = elv("div", "frow");
  var val = SET[key];
  if (!val) val = key == "gen_budget" ? 2 : key == "chunk_cap" ? 240 : 900;
  row.appendChild(elv("label", null, label + ": " + val));
  var minus = elv("button", null, "-");
  var plus = elv("button", null, "+");
  var apply = (dir) => {
    var next = clamp((SET[key] || val) + dir * step, lo, hi);
    SET[key] = next;
    set_save();
    row.querySelector("label").textContent = label + ": " + next;
  };
  minus.onclick = () => apply(-1);
  plus.onclick = () => apply(1);
  row.appendChild(minus);
  row.appendChild(plus);
  return row;
}

function settings_tab_ctl(tmp_b) {
  tmp_b.appendChild(
    opt_row(
      "Touch controls",
      [
        ["touch", "Tap & swipe"],
        ["dpad", "Dual d-pad"],
        ["stick", "Joystick"],
      ].map((wx) => ({ id: wx[0], name: wx[1] })),
      SET.ctl,
      (id) => {
        SET.ctl = id;
        set_save();
        IN.build_pad();
        settings_refresh();
        return true;
      },
    ),
  );
  tmp_b.appendChild(elv("h3", "sh", "Keyboard & gamepad bindings"));
  tmp_b.appendChild(keybinds_body(function () { settings_refresh(); }));
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Turn speed and the animation toggles live in the Visual tab. Keys 1-9 always trigger the low-bar shortcuts in order.",
    ),
  );
}

function settings_tab_audio(tmp_b) {
  var snd_btn = elv("button", SET.snd === 0 ? null : "sel", "Sound effects: " + (SET.snd === 0 ? "Off" : "On"));
  snd_btn.onclick = () => {
    SET.snd = SET.snd === 0 ? 1 : 0;
    set_save();
    AUD.init();
    AUD.apply_vol();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(snd_btn);
  var dial = function (label, key, note) {
    var row = elv("div", "frow");
    row.appendChild(elv("label", null, label));
    var inp = elv("input");
    inp.type = "range";
    inp.min = "0";
    inp.max = "200";
    inp.step = "5";
    var cur = SET[key] == null ? 1 : SET[key];
    inp.value = String(Math.round(cur * 100));
    var lab = elv("span", "mini", Math.round(cur * 100) + "%");
    inp.oninput = () => {
      var pct = +inp.value;
      SET[key] = pct / 100;
      lab.textContent = pct <= 0 ? "off" : pct + "%";
      AUD.init();
      AUD.apply_vol();
      set_save();
      if (key == "mus" && typeof MUS != "undefined" && MUS) {
        if (SET.mus > 0 && AUD.bgm_kind) MUS.start(AUD.bgm_kind);
        if (SET.mus <= 0) MUS.stop();
      }
    };
    row.appendChild(inp);
    row.appendChild(lab);
    tmp_b.appendChild(row);
    if (note) tmp_b.appendChild(elv("div", "mini", note));
  };
  dial("Master volume", "vol_master", "Master gates every voice. 0 turns all audio off; up to 200% boosts it.");
  dial("BGM volume", "mus", "Live-composed medieval background music.");
  dial("SFX volume", "vol", "Interface and action sounds.");
  dial("Ambient volume", "vol_amb", "Wind, rain and world ambience.");
  dial("Entity volume", "vol_ent", "Positional sounds from creatures and events around you.");
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "All audio is generated 8-bit style in the WebAudio synthesizer — no sound files. Voices: attack, shoot, hurt, death, heal, click, level up, step and UI hover. Music is composed live in medieval modes, so it never loops the same way twice.",
    ),
  );
}

function settings_tab_oth(tmp_b) {
  var aeb = elv(
    "button",
    SET.auto_eat ? "sel" : null,
    "Auto eat & drink: " + (SET.auto_eat ? "On" : "Off"),
  );
  aeb.onclick = () => {
    SET.auto_eat = !SET.auto_eat;
    set_save();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(aeb);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Auto eat & drink consumes safe food and drink from your pack when hunger or thirst run low.",
    ),
  );
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Debug log records engine events (generation, cache, saves) into a separate view. It costs nothing while off.",
    ),
  );
  var dbg_btn = elv("button", SET.debug_log ? "sel" : null, "Debug log: " + (SET.debug_log ? "On" : "Off"));
  dbg_btn.onclick = () => {
    SET.debug_log = !SET.debug_log;
    set_save();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(dbg_btn);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Error popups show a toast when the engine catches a bug. Turn it off for a quiet playthrough — bugs still land in the debug log and console.",
    ),
  );
  var errb = elv(
    "button",
    SET.err_popup === false ? null : "sel",
    "Error popups: " + (SET.err_popup === false ? "Off" : "On"),
  );
  errb.onclick = () => {
    SET.err_popup = SET.err_popup === false;
    set_save();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(errb);
  var dbg_view = elv("button", null, "View debug log");
  dbg_view.onclick = () => debug_modal();
  tmp_b.appendChild(dbg_view);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Developer mode unlocks every locked mode and origin, turns the Chat tab into a test console (/god, /heal, /tp, /give, /spawn, /buff, /debuff, /stat, /gold, /xp, /time, /day, /slay, /calm) and reveals the Advanced settings tab.",
    ),
  );
  var dev = elv(
    "button",
    SET.dev_mode ? "sel" : null,
    "Developer mode: " + (SET.dev_mode ? "On" : "Off"),
  );
  dev.onclick = () => {
    if (SET.dev_mode) dev_mode_disable();
    else dev_mode_confirm();
    return true;
  };
  tmp_b.appendChild(dev);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "While developer mode is on, achievements and endings earn nothing in regular modes (Custom stays clean). You will get a confirmation popup before it turns on.",
    ),
  );
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Save encryption writes .save files as ciphertext by default. Turn it off to keep plain-text saves you can read or edit by hand.",
    ),
  );
  var encb = elv(
    "button",
    SET.enc_saves ? "sel" : null,
    "Encrypt saves: " + (SET.enc_saves ? "On" : "Off"),
  );
  encb.onclick = () => {
    SET.enc_saves = !SET.enc_saves;
    set_save();
    settings_refresh();
    return true;
  };
  tmp_b.appendChild(encb);
  var krow = elv("div", "frow");
  krow.appendChild(elv("label", null, "Passphrase"));
  var kin = elv("input");
  kin.value = SET.save_key || "unknown-world-vault";
  kin.onchange = () => {
    SET.save_key = kin.value || "unknown-world-vault";
    set_save();
    notify("Save passphrase updated");
  };
  krow.appendChild(kin);
  tmp_b.appendChild(krow);
  tmp_b.appendChild(elv("div", "mini", "Game version: v" + GAME_VERSION + ". " + VERSION_NOTE + "."));
}

VTABS.add("settings", {
  key: "set_tab",
  tabs: settings_tab_list().map((tmp_t) => [tmp_t[0], null, tmp_t[1]]),
  render: function (tab_id, body) {
    if (tab_id == "ui") settings_tab_ui(body);
    if (tab_id == "vis") settings_tab_vis(body);
    if (tab_id == "gfx") settings_tab_gfx(body);
    if (tab_id == "aud") settings_tab_audio(body);
    if (tab_id == "ctl") settings_tab_ctl(body);
    if (tab_id == "oth") settings_tab_oth(body);
    if (tab_id == "adv") settings_tab_adv(body);
  },
});
UI.heal = function (npc) {
  modal("Healer", npc.name + " can mend you for " + npc.price + " gold.", [
    {
      t: "Rest (" + npc.price + "g)",
      pri: 1,
      fn: () => {
        if (STATE.hero.gold >= npc.price) {
          STATE.hero.gold -= npc.price;
          sleep(true);
        } else notify("Not enough gold");
      },
    },
    { t: "Not now" },
  ]);
};
UI.seal_modal = function (rp) {
  var hero_ent = calc_derived(STATE.hero);
  var elm = elv("div");
  elm.appendChild(
    elv(
      "div",
      null,
      "Rift seal options. Each option has a cost.",
    ),
  );
  var opts = [
    { t: "Pay 20 gold", fn: () => seal_rift("gold") },
    { t: "Pay in blood (10 HP)", fn: () => seal_rift("hp") },
  ];
  if (hero_ent.int >= 12)
    opts.push({
      t: "Speak the closing words (INT)",
      pri: 1,
      fn: () => seal_rift("free"),
    });
  modal("Seal the Rift", elm, opts.concat([{ t: "Not yet" }]));
};
UI.dilemma = function (ev) {
  var elm = elv("div");
  elm.appendChild(elv("div", null, ev.txt));
  var opts = ev.opts.map((obj, idx) => {
    var lbl = obj.t;
    if (obj.risk && STATE.known)
      lbl += " [" + obj.risk.stat.toUpperCase() + " DC " + obj.risk.dc + "]";
    return { t: lbl, fn: () => apply_dilemma(ev, idx) };
  });
  modal("A Choice", elm, opts);
};
UI.resolution = function () {
  var hero_ent = STATE.hero,
    derived = calc_derived(hero_ent);
  var elm = elv("div");
  elm.appendChild(
    elv(
      "div",
      null,
      "Before you " +
        STATE.threat.name +
        " lies broken but not ended. How does this age close?",
    ),
  );
  var opts = DATA.resolutions
    .filter((tmp_r) => {
      if (tmp_r.need == "comp") return STATE.npcs.comps.length > 0;
      if (tmp_r.need == "int") return derived.int >= 14;
      return true;
    })
    .map((tmp_r) => ({ t: tmp_r.name + " — " + tmp_r.txt, fn: () => finish_run(tmp_r.id) }));
  modal("The Final Choice", elm, opts, true);
};
UI.ending = function (ev) {
  var hero_ent = STATE.hero;
  var elm = elv("div", "endcard");
  elm.appendChild(elv("h2", null, ev.title));
  elm.appendChild(elv("div", "mini", "Resolution: " + ev.res));
  ev.paras.forEach((p2) => elm.appendChild(elv("div", "ep", p2)));
  elm.appendChild(
    elv(
      "div",
      "st",
      hero_ent.name +
        " · " +
        origin_name(hero_ent.origin) +
        " " +
        race_name(hero_ent.race) +
        " " +
        class_name(hero_ent.cls) +
        " Lv" +
        hero_ent.lvl +
        " · Karma " +
        hero_ent.karma +
        " · Fame " +
        hero_ent.fame +
        " · Kills " +
        ACH.counters.kills +
        " · Steps " +
        STATE.steps +
        " · Gold " +
        hero_ent.gold +
        " · Day " +
        STATE.day +
        " · " +
        STATE.world.name +
        " · seed " +
        STATE.seed_text,
    ),
  );
  var opts = [];
  if (STATE.endless_on)
    opts.push({
      t: "Descend further (endless rift)",
      pri: 1,
      fn: () => {
        STATE.phase = "play";
        log("The rifts open again. Deeper this time.", "sys");
        refresh();
      },
    });
  opts.push({
    t: "New Run",
    fn: () => {
      close_modal();
      new_run_screen();
      return true;
    },
  });
  opts.push({ t: "Main Menu", fn: () => UI.menu() });
  modal("The Story Ends", elm, opts, true);
};
UI.death = function () {
  close_all_modals();
  if (typeof stop_walk == "function") stop_walk();
  if (typeof tgt_chip_hide == "function" && typeof TGT != "undefined" && TGT) {
    TGT = null;
    tgt_chip_hide();
  }
  if (typeof SHOOT_TGT != "undefined" && SHOOT_TGT) {
    SHOOT_TGT = null;
    tgt_chip_hide();
  }
  if (typeof THROW != "undefined" && THROW) {
    THROW = null;
    tgt_chip_hide();
  }
  var hero_ent = STATE.hero;
  var elm = elv("div", "endcard");
  var h2 = elv("h2");
  h2.appendChild(icon_el("skull", 22));
  h2.appendChild(document.createTextNode(" Player died"));
  elm.appendChild(h2);
  var cause = STATE.death_cause || "Your wounds caught up with you.";
  elm.appendChild(elv("div", "deathcause", cause));
  var death_line = "The dark takes you. Choose what happens next.";
  if (STATE.permadeath)
    death_line = "Permadeath active: this run is final. The autosave was removed.";
  if (STATE.mode == "reborn")
    death_line = "Reborn mode: the world, tiles and dropped items stay exactly as they are.";
  if (STATE.mode == "easy")
    death_line = "Easy mode: wake at the last checkpoint keeping gear, stats and every tile you explored.";
  elm.appendChild(elv("div", "ep", death_line));
  elm.appendChild(
    elv(
      "div",
      "st",
      hero_ent.name +
        " Lv" +
        hero_ent.lvl +
        " · Act " +
        STATE.act +
        "/" +
        STATE.size +
        " · Turn " +
        STATE.turn +
        " · Day " +
        STATE.day +
        " · " +
        STATE.world.name,
    ),
  );
  var opts = [];
  if (STATE.permadeath) {
    opts.push({
      t: "Begin a New Run",
      pri: 1,
      fn: () => {
        close_modal();
        new_run_screen();
        return true;
      },
    });
  } else if (STATE.mode == "reborn") {
    opts.push({
      t: "Revive on the spot",
      pri: 1,
      fn: () => {
        STATE.dying = 0;
        reborn_revive();
      },
    });
  } else if (STATE.mode == "easy") {
    opts.push({
      t: "Wake at last checkpoint",
      pri: 1,
      fn: () => {
        STATE.dying = 0;
        easy_revive();
      },
    });
  } else {
    opts.push({
      t: "Restore last checkpoint",
      pri: 1,
      fn: () => {
        STATE.dying = 0;
        restore_checkpoint();
      },
    });
  }
  if (!STATE.permadeath)
    opts.push({
      t: "Main Menu",
      fn: () => {
        STATE.dying = 0;
        UI.menu();
      },
    });
  modal("", [elm], opts, true, true);
}
var SF_PAL = [
  [".", "clear (keep terrain)", null],
  ["b", "stone wall", "b"],
  ["H", "wood wall", "H"],
  ["O", "hollow wall", "O"],
  ["L", "low wall", "L"],
  ["F", "floor", "F"],
  ["t", "packed dirt", "t"],
  ["R", "road", "R"],
  ["D", "door", "D"],
  ["E", "bed", "E"],
  ["u", "furniture", "u"],
  ["W", "well", "W"],
  ["c", "campfire", "c"],
  ["r", "ruin ground", "r"],
  ["d", "lair ground", "d"],
  ["$", "chest with loot", "$"],
];
