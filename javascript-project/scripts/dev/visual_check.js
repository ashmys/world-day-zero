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

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((tmp_r) => server.listen(8951, tmp_r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8951/index.html");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "reborn", cls: "sword", race: "human", seed: "visual-check-1",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + "/01_main_view.png" });

  await page.evaluate(() => {
    REN.zoom = 2;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: OUT + "/02_zoom2_blend.png" });

  await page.evaluate(() => {
    REN.zoom = 0.4;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: OUT + "/03_continent_view.png" });

  await page.evaluate(() => {
    var drops = [
      { kind: "sword", x: hero().pos.x + 1, y: hero().pos.y, it: { name: "Sword" } },
      { kind: "pack", x: hero().pos.x + 2, y: hero().pos.y + 1, it: { name: "Pack" } },
      { kind: "flask", x: hero().pos.x + 4, y: hero().pos.y + 3, it: { name: "Flask" } },
    ];
    drops.forEach((tmp_d) => {
      WORLD.ground.push({ x: tmp_d.x, y: tmp_d.y, kind: tmp_d.kind, it: tmp_d.it, id: 9000 + WORLD.ground.length });
    });
    STATE.time.clock = 1000;
    STATE.day = 3;
    fov();
    REN.zoom = 26;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + "/04_night_items.png" });

  await page.evaluate(() => {
    STATE.time.clock = 500;
    fov();
    REN.draw();
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/05_day_items.png" });

  await page.evaluate(() => {
    panel_sheet("quests");
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + "/06_map_tab.png" });

  await page.evaluate(() => {
    panel_sheet("equip");
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/08_equip_tab.png" });

  await page.evaluate(() => {
    panel_sheet("skills");
    UI.skills_tab = "learn";
    panel();
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/09_skills_tab.png" });

  await page.evaluate(() => {
    close_all_modals();
    REN.zoom = 0.4;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: OUT + "/07_world_sector_view.png" });

  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
  server.close();
  process.exit(0);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
