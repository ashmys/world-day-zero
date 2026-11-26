const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const OUT = "/tmp/render";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".ttf": "font/ttf" };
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
  await new Promise((res) => server.listen(8967, res));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push(ev.message));
  await page.goto("http://127.0.0.1:8967/index.html");
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "fallen", cls: "sword", race: "human", seed: "icon-check-4",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
    var hero_x = hero();
    ["sword", "axe", "pickaxe", "shovel", "torch", "flask", "bread"].forEach((nid) => {
      var it = gen_item(nid);
      if (it) add_item(it);
    });
    REN.zoom = 2;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(1000);
  await page.keyboard.press("4");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: OUT + "/04_inventory.png" });
  console.log("[errors] " + (errors.length ? errors.slice(0, 5).join(" | ") : "none"));
  await browser.close();
  server.close();
  process.exit(0);
})();
