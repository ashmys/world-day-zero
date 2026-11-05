const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = "/home/z/my-project/game";
const OUT = process.argv[2] || "/tmp/render";
const SEED = process.argv[3] || "vis-130-1";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
  let url_p = req.url.split("?")[0];
  if (url_p == "/") url_p = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url_p)), (err2, d) => {
    if (err2) { res.writeHead(404); res.end("nope"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url_p)] || "text/plain" });
    res.end(d);
  });
});
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(8971, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8971/index.html");
  await page.waitForTimeout(1200);
  await page.evaluate((seed) => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "cleric", race: "human", seed: seed, dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 5, grim: 0, sys: 0 } });
  }, SEED);
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    SET.zoom = 13;
    REN.zoom = 13;
  });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: OUT + "/v01_town_center_topbar.png" });
  await page.evaluate(() => {
    REN.cam = { x: STATE.hero.pos.x, y: STATE.hero.pos.y };
    REN.free = true;
    SET.zoom = 7;
    REN.zoom = 7;
    ensure_chunks(true);
  });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: OUT + "/v02_town_wide.png" });
  await page.evaluate(() => {
    var t0 = WORLD.towns[0];
    REN.cam = { x: t0.x, y: t0.y };
    REN.zoom = 9;
    SET.zoom = 9;
    ensure_chunks(true);
  });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: OUT + "/v03_town_fields.png" });
  await page.evaluate(() => {
    close_all_modals();
    panel_sheet("skills");
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + "/v04_skills_tab.png" });
  await page.evaluate(() => {
    close_all_modals();
    panel_sheet("equip");
    UI.gear_slot = null;
    UI.bag_filter = "acc";
    panel();
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/v05_gear_acc_filter.png" });
  await page.evaluate(() => {
    close_all_modals();
    auto_save();
  });
  await page.waitForTimeout(180);
  await page.screenshot({ path: OUT + "/v06_save_spin.png" });
  await page.evaluate(() => {
    close_all_modals();
    var bows = hero().bag.filter((w) => w.kind == "weapon");
    if (!bows.length) hero().bag.push(gen_item(2, "weapon"));
    var bow = hero().bag.find((w) => w.kind == "weapon");
    bow.range = 5;
    bow.ammo = "arrow";
    equip_item(hero(), bow, "hand_r");
    hero().bag.push(gen_ammo("arrow", 20));
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    close_all_modals();
    var foe = gen_mob(2, false);
    foe.fac = "bandit";
    for (var rr = 3; rr <= 5; rr++)
      for (var fy = -rr; fy <= rr; fy++)
        for (var fx = -rr; fx <= rr; fx++) {
          if (Math.max(Math.abs(fx), Math.abs(fy)) != rr) continue;
          var sx2 = hero().pos.x + fx, sy2 = hero().pos.y + fy;
          if (los_clear(hero().pos.x, hero().pos.y, sx2, sy2) && walkable(sx2, sy2) && !mob_at(sx2, sy2) && !npc_at(sx2, sy2)) { foe.x = sx2; foe.y = sy2; }
        }
    add_mob(foe);
    window.__foe = foe;
    STATE.time.clock = 1180;
    refresh();
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + "/v07_dusk_shoot.png" });
  await page.evaluate(() => {
    STATE.time.clock = 1230;
    STATE.day = 5;
    fov();
    if (typeof REN != "undefined" && REN.request_light) REN.request_light();
    refresh();
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + "/v08_newmoon_night.png" });
  await page.evaluate(() => {
    STATE.day = 1;
    refresh();
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + "/v09_fullmoon_night.png" });
  await page.evaluate(() => {
    var mouth = null;
    for (var rad = 4; rad < 80 && !mouth; rad++)
      for (var dy = -rad; dy <= rad && !mouth; dy++)
        for (var dx = -rad; dx <= rad && !mouth; dx++) {
          var wx = hero().pos.x + dx, wy = hero().pos.y + dy;
          if (tile_at(wx, wy) == "A") mouth = { x: wx, y: wy };
        }
    if (mouth) {
      STATE.hero.pos = { x: mouth.x, y: mouth.y, z: 0 };
      interact();
    }
    ensure_chunks(true);
    fov();
    refresh();
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + "/v10_cave_torches.png" });
  await page.evaluate(() => {
    for (var rad = 1; rad < 90; rad++)
      for (var dy = -rad; dy <= rad; dy++)
        for (var dx = -rad; dx <= rad; dx++) {
          var wx = hero().pos.x + dx, wy = hero().pos.y + dy;
          if (tile_at(wx, wy) == "Z") {
            STATE.hero.pos = { x: wx, y: wy, z: hero().pos.z };
            interact();
            rad = 99;
            dx = dy = rad;
          }
        }
    ensure_chunks(true);
    fov();
    refresh();
  });
  await page.waitForTimeout(1400);
  await page.screenshot({ path: OUT + "/v11_depth2.png" });
  await page.evaluate(() => {
    panel_sheet("equip");
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    hero_cause("Test doom while eating.");
    hurt_hero(999, "Test doom.", "the tester");
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + "/v12_death_top_layer.png" });
  await page.evaluate(() => {
    var try_open = panel_sheet("equip");
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: OUT + "/v12b_death_still_top.png" });
  await page.evaluate(() => {
    var btns = Array.from(document.querySelectorAll("#mask button"));
    var revive = btns.find((b) => /Restore|Revive|Wake|checkpoint/i.test(b.textContent));
    if (revive) revive.click();
  });
  await page.waitForTimeout(600);
  const layer_check = await page.evaluate(() => {
    return {
      mask_hidden: elid("mask").classList.contains("hide"),
      dying: STATE.dying,
      hp: hero().hp,
    };
  });
  console.log("after revive:", JSON.stringify(layer_check));
  const acc_check = await page.evaluate(() => {
    close_all_modals();
    UI.bag_filter = "acc";
    var rows = inv_rows();
    var bad = rows.filter((r) => !r.coin && item_slot(r) != "acc");
    UI.bag_filter = "all";
    return { rows: rows.length, bad: bad.length, names: bad.slice(0, 4).map((b) => b.name) };
  });
  console.log("acc filter check:", JSON.stringify(acc_check));
  console.log("page errors:", errors.length ? errors : "none");
  await browser.close();
  server.close();
})();
