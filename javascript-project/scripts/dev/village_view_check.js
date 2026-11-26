const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = require("path").join(__dirname, "..", "..");
const OUT = "/tmp/render2";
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
  await new Promise((r) => server.listen(8959, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8959/index.html");
  await page.waitForTimeout(1100);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "village-view-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
  });
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    SET.zoom = 14;
    REN.zoom = 14;
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: OUT + "/v1_town_center.png" });
  await page.evaluate(() => {
    SET.zoom = 7;
    REN.zoom = 7;
    REN.cam = { x: STATE.hero.pos.x, y: STATE.hero.pos.y - 6 };
    REN.free = true;
    ensure_chunks(true);
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: OUT + "/v2_town_wide.png" });
  await page.evaluate(() => {
    open_others("history");
    log_talk("Mira", "Stay close.");
    log_talk("Mira", "Stay close.");
    UI.log_strip();
    chat_refresh();
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + "/v3_others_history.png" });
  await page.evaluate(() => { close_all_modals(); settings_modal(); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/v4_settings.png" });
  await page.evaluate(() => { close_all_modals(); panel_sheet("equip"); UI.gear_slot = "hand_r"; panel(); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/v5_gear_filter.png" });
  await page.evaluate(() => {
    close_all_modals();
    var it = STATE.hero.bag.find((w) => w.kind == "use");
    if (it) item_menu(STATE.hero.bag.indexOf(it));
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + "/v6_item_inspect.png" });
  console.log("errors:", errors.length ? errors : "none");
  await browser.close();
  server.close();
})();
