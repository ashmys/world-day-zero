const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const OUT = "/tmp/render";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => {
  var url = req.url.split("?")[0];
  if (url == "/") url = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url)), (err, data) => {
    if (err) { res.writeHead(404); res.end("nope"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url)] || "application/octet-stream" });
    res.end(data);
  });
});

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((res) => server.listen(8961, res));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8961/index.html");
  await page.waitForTimeout(3000);

  const icon_state = await page.evaluate(() => {
    return {
      icon_list: ICON_LIST.length,
      loaded: Object.keys(ICON_IMG).length,
      missing: Object.keys(ICON_MISSING || {}),
    };
  });
  console.log("[icons] list=" + icon_state.icon_list + " loaded=" + icon_state.loaded + " missing=" + JSON.stringify(icon_state.missing));
  await page.screenshot({ path: OUT + "/01_menu.png" });

  await page.evaluate(() => {
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "fallen", cls: "sword", race: "human", seed: "icon-check-1",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { REN.zoom = 2; REN.follow(); REN.draw(); });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: OUT + "/02_game.png" });

  await page.evaluate(() => {
    var hero_x = hero();
    if (hero_x && hero_x.bag && hero_x.bag.length) item_menu(hero_x.bag[0], "bag");
    else if (typeof UI != "undefined" && UI.open_inv) UI.open_inv();
    else panel();
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + "/03_inv.png" });

  const icon_state2 = await page.evaluate(() => {
    return { loaded: Object.keys(ICON_IMG).length, missing: Object.keys(ICON_MISSING || {}) };
  });
  console.log("[icons after run] loaded=" + icon_state2.loaded + " missing=" + JSON.stringify(icon_state2.missing));
  console.log("[errors] " + (errors.length ? errors.slice(0, 8).join(" | ") : "none"));
  await browser.close();
  server.close();
  process.exit(errors.length ? 1 : 0);
})();
