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
  await new Promise((tmp_r) => server.listen(8931, tmp_r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:8931/index.html");
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "reborn", cls: "sword", race: "human", seed: "prof-render-1",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
    hero().pos = { x: 90, y: 90 };
    ensure_chunks(true);
    fov();
    REN.free = false;
    REN.follow();
  });
  await page.waitForTimeout(300);
  const ZOOMS = [0.4, 1.0, 2.0, 2.6, 3.2, 4.0, 5.0, 6.0];
  for (const tmp_z of ZOOMS) {
    const out = await page.evaluate(([zoom, frames]) => {
      REN.zoom = zoom;
      REN.follow();
      REN.tile_rebuilt = 0;
      REN.fog_built = 0;
      REN.tile_cv = {};
      REN.tile_order = [];
      REN.draw();
      var times = [];
      for (var idx = 0; idx < frames; idx++) {
        var t0 = performance.now();
        REN.draw();
        times.push(performance.now() - t0);
      }
      times.sort((tmp_a, tmp_b) => tmp_a - tmp_b);
      var total = 0;
      times.forEach((tmp_t) => (total += tmp_t));
      return {
        avg: total / frames,
        p95: times[Math.floor(times.length * 0.95)],
        rebuilds: REN.tile_rebuilt / frames,
        fog: REN.fog_built / frames,
        cached: Object.keys(REN.tile_cv).length,
        cap: REN.tile_cap,
      };
    }, [tmp_z, 40]);
    console.log(
      "zoom " + String(tmp_z).padEnd(5) +
      " avg " + out.avg.toFixed(2).padStart(7) + "ms" +
      " p95 " + out.p95.toFixed(2).padStart(7) +
      " rebuild/f " + out.rebuilds.toFixed(1) +
      " fog/f " + out.fog.toFixed(1) +
      " cached " + out.cached + "/" + out.cap
    );
  }
  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
  server.close();
  process.exit(0);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
