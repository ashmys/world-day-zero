const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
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
  await new Promise((tmp_r) => server.listen(8956, tmp_r));
  const browser = await chromium.launch({ args: ["--js-flags=--expose-gc"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto("http://127.0.0.1:8956/index.html");
  await page.waitForTimeout(1400);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "reborn", cls: "sword", race: "human", seed: "throttle-1",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
  });
  await page.waitForTimeout(700);
  const snap = () => page.evaluate(() => {
    if (window.gc) window.gc();
    var per = {};
    var walk = (elm, key) => {
      per[key] = (per[key] || 0) + elm.querySelectorAll("*").length + 1;
    };
    walk(document.getElementById("app"), "app");
    walk(document.getElementById("game"), "game");
    walk(document.getElementById("mask"), "mask");
    walk(document.head, "head");
    walk(document.body, "body_total");
    return per;
  });
  console.log("baseline:", JSON.stringify(await snap()));
  for (var round = 0; round < 4; round++) {
    await page.evaluate((rnd) => {
      hero().pos = { x: 400 + rnd * 210, y: 0 - rnd * 170, z: 0 };
      ensure_chunks(true);
      fov();
      REN.follow();
      REN.draw();
    }, round);
    await page.waitForTimeout(450);
    console.log("after teleport " + (round + 1) + ":", JSON.stringify(await snap()));
  }
  for (var round2 = 0; round2 < 2; round2++) {
    await page.evaluate(() => {
      panel_sheet("map");
      close_all_modals();
    });
    await page.waitForTimeout(350);
    console.log("after map open/close " + (round2 + 1) + ":", JSON.stringify(await snap()));
  }
  const headKids = await page.evaluate(() => ({
    styleCount: document.head.querySelectorAll("style").length,
    canvasCount: document.querySelectorAll("canvas").length,
    maskKids: document.getElementById("mask").children.length,
  }));
  console.log("detail:", JSON.stringify(headKids));
  await browser.close();
  server.close();
  process.exit(0);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
