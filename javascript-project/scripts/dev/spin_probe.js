const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = "/home/z/my-project/game";
const OUT = "/tmp/render3";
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
  await new Promise((r) => server.listen(8977, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:8977/index.html");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "spin-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 5, grim: 0, sys: 0 } });
  });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    auto_save();
  });
  await page.waitForTimeout(120);
  const spin_state = await page.evaluate(() => {
    var chip = document.querySelector("#actbar .savechip");
    return { chip: !!chip, anim: chip ? getComputedStyle(chip.querySelector("canvas")).animationName : null };
  });
  await page.screenshot({ path: OUT + "/spin_lowbar.png", clip: { x: 380, y: 620, width: 520, height: 80 } });
  await page.waitForTimeout(900);
  const spin_gone = await page.evaluate(() => !document.querySelector("#actbar .savechip"));
  console.log("spin during save:", JSON.stringify(spin_state), "| chip removed after:", spin_gone, "| errors:", errors.length ? errors : "none");
  await browser.close();
  server.close();
})();
