const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const OUT = "/tmp/render";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
  var url = req.url.split("?")[0];
  if (url == "/") url = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url)), (err, data) => {
    if (err) { res.writeHead(404); res.end("nope"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url)] || "text/plain" });
    res.end(data);
  });
});

var fails = [];
function ok(v, msg) {
  if (v) console.log("ok - " + msg);
  else {
    console.log("FAIL - " + msg);
    fails.push(msg);
  }
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((tmp_r) => server.listen(8952, tmp_r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8952/index.html");
  await page.waitForTimeout(1400);

  var menu_state = await page.evaluate(() => {
    var cb = document.querySelector(".stack button");
    return { disabled: cb.disabled, label: cb.textContent.trim().slice(0, 30) };
  });
  ok(menu_state.disabled == true, "continue button disabled on a fresh browser (label: " + menu_state.label + ")");

  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "reborn", cls: "sword", race: "human", seed: "ui-check-138",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
  });
  await page.waitForTimeout(900);

  var stat_state = await page.evaluate(() => {
    STATE.hero.stat_pts = 0;
    panel_sheet("hero");
    panel();
    var plus_n = document.querySelectorAll("#panelbody .statplus").length;
    STATE.hero.stat_pts = 3;
    panel();
    var plus_y = document.querySelectorAll("#panelbody .statplus").length;
    var hint = document.querySelector("#panelbody .ptshint");
    return { zero: plus_n, three: plus_y, hint: hint ? hint.textContent.slice(0, 24) : "" };
  });
  ok(stat_state.zero === 0, "stat plus buttons hidden at 0 points (got " + stat_state.zero + ")");
  ok(stat_state.three === 5, "stat plus buttons visible with points (got " + stat_state.three + ")");
  await page.screenshot({ path: OUT + "/u138_stats.png" });

  var mods_state = await page.evaluate(() => {
    close_all_modals();
    mods_modal();
    var names = Array.prototype.map.call(document.querySelectorAll(".modal .li .nm"), (n) => n.textContent);
    close_all_modals();
    return { names: names, user_n: mods_user_list().length, all_n: MODLIST.length };
  });
  ok(!mods_state.names.some((n) => /starter/i.test(n)), "starter pack absent from mods panel (list: " + mods_state.names.join("|") + ")");
  ok(mods_state.all_n >= mods_state.user_n, "builtin flagged out of the user list");

  var short_state = await page.evaluate(() => {
    settings_modal();
    UI.set_tab = "ui";
    settings_refresh();
    var grid = document.querySelector(".settingslot .shgrid");
    var order_btns = grid ? grid.querySelectorAll(".shorder button").length : 0;
    var before = shortcut_bar_list().join(",");
    var first_cell = grid ? grid.querySelector(".shcell button") : null;
    if (first_cell) first_cell.click();
    var after_toggle = shortcut_bar_list().join(",");
    var run_bar = STATE.shortcuts ? STATE.shortcuts.join(",") : "";
    return { order_btns: order_btns, before: before, after_toggle: after_toggle, run_bar: run_bar };
  });
  ok(short_state.order_btns > 0, "shortcut editor shows reorder buttons (" + short_state.order_btns + ")");
  ok(short_state.before != short_state.after_toggle, "toggling a shortcut edits the bar (" + short_state.before + " -> " + short_state.after_toggle + ")");
  ok(short_state.run_bar.indexOf("attack") >= 0 || short_state.run_bar.length > 0, "run keeps its own shortcut list in STATE");
  await page.evaluate(() => {
    var cells = document.querySelectorAll(".settingslot .shcell");
    var moved = false;
    cells.forEach((cell) => {
      var mv = cell.querySelector(".shorder button");
      if (mv && !moved) {
        moved = true;
        mv.click();
      }
    });
  });
  var moved_state = await page.evaluate(() => {
    close_all_modals();
    return shortcut_bar_list().join(",");
  });
  ok(moved_state.indexOf("skills,act,inv") >= 0, "reorder changed the bar order (now: " + moved_state + ")");
  await page.screenshot({ path: OUT + "/u138_settings.png" });

  var inv_state = await page.evaluate(() => {
    close_all_modals();
    for (var add_i = 0; add_i < 30; add_i++) {
      STATE.hero.bag.push({ id: uid(), kind: "use", name: "Probe Potion " + add_i, n: 1, price: 3, rar: 1, tier: 1, feed: 10 });
    }
    qpage_reset("inv");
    panel_sheet("equip");
    panel();
    var foot = document.querySelector("#panelbody .pagenav.pagefoot");
    var foot_bottom = foot ? foot.getBoundingClientRect().bottom : 0;
    var body_bottom = document.querySelector("#panelbody").getBoundingClientRect().bottom;
    var rows = document.querySelectorAll("#panelbody .listfill .itrow").length;
    var lbl = foot ? foot.querySelector(".mini").textContent : "";
    return { has_foot: !!foot, foot_bottom: Math.round(foot_bottom), body_bottom: Math.round(body_bottom), rows: rows, lbl: lbl };
  });
  ok(inv_state.has_foot, "inventory pagination footer exists");
  ok(Math.abs(inv_state.foot_bottom - inv_state.body_bottom) < 30, "pagination pinned near the panel bottom (" + inv_state.foot_bottom + " vs " + inv_state.body_bottom + ")");
  ok(inv_state.rows > 12, "page sized to fit the panel (" + inv_state.rows + " rows > old fixed 12)");
  ok(/Page \d+\/\d+/.test(inv_state.lbl), "footer shows page label: " + inv_state.lbl);
  await page.screenshot({ path: OUT + "/u138_inv.png" });

  var cont_state = await page.evaluate(() => {
    close_all_modals();
    var hx = hero().pos.x,
      hy = hero().pos.y;
    for (var add_i = 0; add_i < 16; add_i++) {
      STATE.hero.bag.push({ id: uid(), kind: "use", name: "Chest Probe " + add_i, n: 1, price: 2, rar: 1, tier: 1, feed: 5 });
    }
    var spot = null;
    for (var dy = -3; dy <= 3 && !spot; dy++)
      for (var dx = -3; dx <= 3 && !spot; dx++) {
        if (passable(hx + dx, hy + dy) && dist(hx + dx, hy + dy, hx, hy) == 2) spot = { x: hx + dx, y: hy + dy };
      }
    STATE.extra_objs[extra_obj_key(spot.x, spot.y)] = "chest";
    obj_at_cache_bump();
    container_open(spot.x, spot.y, "chest");
    var foot = document.querySelector(".contbody .pagenav.pagefoot");
    var cols = document.querySelectorAll(".contbody .colfill").length;
    var rows = document.querySelectorAll(".contbody .listfill .itrow").length;
    var lbl = foot ? foot.querySelector(".mini").textContent : "";
    return { has_foot: !!foot, cols: cols, rows: rows, lbl: lbl };
  });
  ok(cont_state.has_foot && cont_state.cols == 2, "container panel has bottom pagination on both columns");
  ok(cont_state.rows > 6, "container first paint fills the column (" + cont_state.rows + " rows, " + cont_state.lbl + ")");
  await page.screenshot({ path: OUT + "/u138_cont.png" });

  var zoom_state = await page.evaluate(() => {
    close_all_modals();
    REN.zoom = 26;
    REN.follow();
    REN.draw();
    REN.view_tween(8, null, null);
    var blocked = REN.view_anim != null;
    REN.zoom_at(1.2, 300, 300);
    var z1 = REN.zoom;
    var z0 = 26;
    return { blocked: blocked, zoomed_during_tween: z1 > 8 && z1 <= z0 * 1.25, z1: z1 };
  });
  ok(zoom_state.zoomed_during_tween, "wheel zoom takes over during a running tween (zoom " + zoom_state.z1.toFixed(1) + ")");
  var glide_state = await page.evaluate(() => {
    REN.zoom = 26;
    REN.draw();
    REN.zoom_glide(1.3, 300, 300);
    var anim = REN.view_anim != null;
    return { anim: anim };
  });
  await page.waitForTimeout(450);
  var glide_done = await page.evaluate(() => {
    return { anim: REN.view_anim == null, zoom: REN.zoom };
  });
  ok(glide_state.anim && glide_done.anim && glide_done.zoom > 26, "wheel glide animates smoothly and settles above start (" + glide_done.zoom.toFixed(1) + ")");

  var walk_state = await page.evaluate(() => {
    close_all_modals();
    var hero_pos = hero().pos;
    var target = null;
    for (var rad = 4; rad <= 9 && !target; rad++)
      for (var dy = -rad; dy <= rad && !target; dy++)
        for (var dx = -rad; dx <= rad && !target; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) != rad) continue;
          if (walkable(hero_pos.x + dx, hero_pos.y + dy) && !mob_at(hero_pos.x + dx, hero_pos.y + dy) && !npc_at(hero_pos.x + dx, hero_pos.y + dy)) target = { x: hero_pos.x + dx, y: hero_pos.y + dy };
        }
    stop_walk();
    start_walk(target.x, target.y);
    var guard = 0;
    while (MAP.walk && guard < 120) {
      walk_step();
      guard++;
    }
    return { landed: hero().pos.x == target.x && hero().pos.y == target.y, target: target, guard: guard };
  });
  ok(walk_state.landed, "tap-walk lands exactly on a far walkable tile in " + walk_state.guard + " steps");

  var tree_state = await page.evaluate(() => {
    var hero_pos = hero().pos;
    var spot = null;
    for (var dy = -4; dy <= 4 && !spot; dy++)
      for (var dx = -4; dx <= 4 && !spot; dx++) {
        if (passable(hero_pos.x + dx, hero_pos.y + dy) && dist(hero_pos.x + dx, hero_pos.y + dy, hero_pos.x, hero_pos.y) == 3) spot = { x: hero_pos.x + dx, y: hero_pos.y + dy };
      }
    delete STATE.obj_dead[extra_obj_key(spot.x, spot.y)];
    STATE.extra_objs[extra_obj_key(spot.x, spot.y)] = "tree";
    obj_at_cache_bump();
    stop_walk();
    start_walk(spot.x, spot.y);
    var guard = 0;
    while (MAP.walk && guard < 60) {
      walk_step();
      guard++;
    }
    var end_d = dist(hero().pos.x, hero().pos.y, spot.x, spot.y);
    delete STATE.extra_objs[extra_obj_key(spot.x, spot.y)];
    obj_at_cache_bump();
    return { dist: end_d };
  });
  ok(tree_state.dist == 1, "tap-walk onto an obstacle stops beside it (dist " + tree_state.dist + ")");

  console.log(errors.length ? "PAGE ERRORS:\n" + errors.join("\n") : "no page errors");
  if (errors.length) fails.push("page errors");
  await browser.close();
  server.close();
  console.log(fails.length ? "UI CHECK FAILED: " + fails.length : "ui check all green");
  process.exit(fails.length ? 1 : 0);
})().catch((err) => {
  console.error("check crashed:", err);
  process.exit(1);
});
