const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const OUT = path.join(ROOT, "build", "panel_check");
const PORT = 8978;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => {
  let url_p = req.url.split("?")[0];
  if (url_p == "/") url_p = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url_p)), (err2, data) => {
    if (err2) { res.writeHead(404); res.end("nope"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url_p)] || "text/plain" });
    res.end(data);
  });
});

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((res) => server.listen(PORT, res));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 720 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:" + PORT + "/index.html");
  await page.waitForFunction(() => typeof window.mods_load == "function", null, { timeout: 20000 });
  await page.waitForTimeout(2200);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "panel-011", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
    ["topbar", "logbar", "boot"].forEach((id) => { var elm = document.getElementById(id); if (elm) elm.classList.add("hide"); });
    close_all_modals();
    STATE.hero.gold = 123;
    REN.draw();
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, "01-game.png") });
  await page.evaluate(() => {
    open_skills("use");
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "02-skills.png") });
  await page.evaluate(() => {
    close_all_modals();
    open_skills("learn");
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "03-learn.png") });
  await page.evaluate(() => {
    close_all_modals();
    open_equip("inv");
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "04-inv.png") });
  const checks = await page.evaluate(() => {
    var body = elid("panelbody") || elid("mask");
    var txt = body ? body.textContent : "";
    return {
      skills_has_use_pickup: /Pickup/.test(txt) && /Throw/.test(txt),
      gold_rows: Array.prototype.map.call(document.querySelectorAll(".coinrow"), function (rw) { return rw.textContent.slice(0, 80); }),
      drop_btns: document.querySelectorAll(".coinrow button").length,
    };
  });
  await page.evaluate(() => {
    close_all_modals();
    var cv = document.getElementById("map");
    REN.draw();
  });
  fs.writeFileSync(path.join(OUT, "verdict.json"), JSON.stringify({ checks: checks, errors: errors.slice(0, 10) }, null, 2));
  await browser.close();
  server.close();
  console.log(JSON.stringify({ checks: checks, errors: errors.slice(0, 8) }, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
