const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
  var url = req.url.split("?")[0];
  if (url == "/") url = "/index.html";
  var text = path.join(ROOT, decodeURIComponent(url));
  fs.readFile(text, (err, data) => {
    if (err) { res.writeHead(404); res.end("nope"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(text)] || "text/plain" });
    res.end(data);
  });
});

(async () => {
  await new Promise((tmp_r) => server.listen(8941, tmp_r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:8941/index.html");
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "reborn", cls: "sword", race: "human", seed: "prof-cold-1",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
  });
  await page.waitForTimeout(300);

  const out = await page.evaluate(() => {
    var report = {};
    var t0 = performance.now();
    lod_build(3, 2, 1);
    report.lod_mid_64 = performance.now() - t0;
    t0 = performance.now();
    lod_build(3, 2, 2);
    report.lod_rough_32 = performance.now() - t0;
    t0 = performance.now();
    lod_build(4, 2, 2);
    report.lod_rough_32_b = performance.now() - t0;
    t0 = performance.now();
    sector_preview(3, 2);
    report.preview = performance.now() - t0;
    hero().pos = { x: 1500, y: 900 };
    REN.free = false;
    REN.follow();
    ensure_chunks(true);
    fov();
    REN.tile_cv = {};
    REN.tile_order = [];
    REN.bake_queue = [];
    REN.zoom = 6;
    REN.draw();
    var t1 = performance.now();
    REN.draw();
    report.warm_after = performance.now() - t1;
    REN.tile_cv = {};
    REN.tile_order = [];
    REN.bake_queue = [];
    var t2 = performance.now();
    REN.draw();
    report.cold_zoom6 = performance.now() - t2;
    REN.zoom = 2;
    REN.tile_cv = {};
    REN.tile_order = [];
    REN.bake_queue = [];
    var t3 = performance.now();
    REN.draw();
    report.cold_zoom2 = performance.now() - t3;
    for (var idx = 0; idx < 40; idx++) {
      REN.frame++;
      lod_process(4);
    }
    var t4 = performance.now();
    REN.draw();
    report.zoom2_after_lod_fill = performance.now() - t4;
    return report;
  });
  console.log(JSON.stringify(out, null, 1));
  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
  server.close();
  process.exit(0);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
