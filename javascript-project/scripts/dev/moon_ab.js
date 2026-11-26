const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = "/home/z/my-project/game";
const OUT = "/tmp/render4";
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
  await new Promise((r) => server.listen(8979, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:8979/index.html");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "moon-ab-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 5, grim: 0, sys: 0 } });
    SET.zoom = 12;
    REN.zoom = 12;
  });
  await page.waitForTimeout(1500);
  for (var day of [1, 5]) {
    await page.evaluate((d2) => {
      ["topbar", "actbar", "logbar", "zoomer", "pad"].forEach((id) => {
        var elm = document.getElementById(id);
        if (elm) elm.classList.add("hide");
      });
      STATE.day = d2;
      STATE.time.clock = 1300;
      fov();
      if (REN.request_light) REN.request_light();
      refresh();
    }, day);
    await page.waitForTimeout(1100);
    await page.screenshot({ path: OUT + "/moon_" + (day == 1 ? "full" : "new") + ".png" });
  }
  console.log("moon shots done. errors:", errors.length ? errors : "none");
  await browser.close();
  server.close();
})();
