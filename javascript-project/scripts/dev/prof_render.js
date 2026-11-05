const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
};
const server = http.createServer((req, res) => {
  var url = req.url.split("?")[0];
  if (url == "/") url = "/index.html";
  var text = path.join(ROOT, decodeURIComponent(url));
  if (!text.startsWith(ROOT)) {
    res.writeHead(403);
    res.end();
    return;
  }
  fs.readFile(text, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("nope");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(text)] || "text/plain" });
    res.end(data);
  });
});

const ZOOMS = [6, 10, 17, 26, 48];
const RATES = [
  [1, "high-end"],
  [4, "mid-range"],
  [10, "low-end"],
];
const FRAMES = 50;

(async () => {
  await new Promise((tmp_r) => server.listen(8903, tmp_r));
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (mob_ent) => {
    if (mob_ent.type() == "error") errors.push("console: " + mob_ent.text());
  });
  await page.goto("http://127.0.0.1:8903/index.html");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal",
      size: 3,
      permadeath: false,
      endless: false,
      npcs_on: true,
      origin: "reborn",
      cls: "sword",
      race: "human",
      seed: "prof-render-1",
      dials: { mob: 1, loot: 1, danger: 1 },
      flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
    SET.view = "far";
    hero().pos = { x: 90, y: 90 };
    ensure_chunks(true);
    fov();
    REN.free = false;
    REN.follow();
  });
  await page.waitForTimeout(400);

  console.log("=== Unknown World render profile (far vs zoomed camera) ===");
  console.log("viewport 1280x800, dpr 1, CPU throttle tiers low..high end");
  console.log("");
  console.log(
    "tier       zoom   avg ms   p95 ms   fps_ok   chunks   rebuild/f   fog/f   verdict",
  );
  console.log("--------------------------------------------------------------------------");
  var worst = null;
  var far_avg = null;
  var near_avg = null;
  for (var ri = 0; ri < RATES.length; ri++) {
    var rate = RATES[ri][0],
      tier = RATES[ri][1];
    const client = await page.context().newCDPSession(page);
    await client.send("Emulation.setCPUThrottlingRate", { rate: rate });
    for (var zi = 0; zi < ZOOMS.length; zi++) {
      var tmp_z = ZOOMS[zi];
      var out = await page.evaluate(
        ([zoom, frames]) => {
          REN.zoom = zoom;
          REN.follow();
          REN.tile_rebuilt = 0;
          REN.fog_built = 0;
          REN.draw();
          var times = [];
          for (var idx = 0; idx < frames; idx++) {
            var t0 = performance.now();
            REN.draw();
            times.push(performance.now() - t0);
          }
          times.sort(function (tmp_a, tmp_b) {
            return tmp_a - tmp_b;
          });
          var total = 0;
          times.forEach((tmp_t) => (total += tmp_t));
          var p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
          var visible = 0;
          var ts = REN.zoom;
          var x0 = Math.floor(REN.cam.x - REN.vw / 2 / ts) - 1,
            x1 = Math.ceil(REN.cam.x + REN.vw / 2 / ts) + 1;
          var y0 = Math.floor(REN.cam.y - REN.vh / 2 / ts) - 1,
            y1 = Math.ceil(REN.cam.y + REN.vh / 2 / ts) + 1;
          visible =
            (Math.ceil((x1 - x0 + 1) / CS) + 1) *
            (Math.ceil((y1 - y0 + 1) / CS) + 1);
          return {
            avg: total / frames,
            p95: p95,
            chunks: visible,
            rebuilds: REN.tile_rebuilt / frames,
            fog: REN.fog_built / frames,
          };
        },
        [tmp_z, FRAMES],
      );
      var fps_ok = "yes";
      if (out.avg > 1000 / 30) fps_ok = "NO";
      var verdict = "";
      if (out.avg > 33) verdict = "over 30fps budget";
      else if (out.avg > 16.7) verdict = "over 60fps budget";
      else verdict = "ok";
      console.log(
        tier.padEnd(10) +
          String(tmp_z).padStart(5) +
          out.avg.toFixed(2).padStart(9) +
          out.p95.toFixed(2).padStart(9) +
          fps_ok.padStart(8) +
          String(out.chunks).padStart(9) +
          out.rebuilds.toFixed(1).padStart(10) +
          out.fog.toFixed(1).padStart(8) +
          "   " +
          verdict,
      );
      if (tmp_z == 6 && ri == 0) far_avg = out.avg;
      if (tmp_z == 26 && ri == 0) near_avg = out.avg;
      if (!worst || out.avg > worst.avg)
        worst = { avg: out.avg, z: tmp_z, tier: tier };
    }
    console.log("--------------------------------------------------------------------------");
    await client.detach();
  }
  console.log("");
  if (far_avg != null && near_avg != null) {
    var ratio = far_avg / near_avg;
    console.log(
      "far(6px)/zoomed(26px) frame cost ratio at full speed: " +
        ratio.toFixed(2) +
        "x",
    );
    if (ratio > 2)
      console.log("[warn] far camera costs over 2x the zoomed camera");
    else console.log("[ok] far camera within 2x of zoomed camera");
  }
  console.log(
    "worst frame: " +
      worst.z +
      "px on " +
      worst.tier +
      " at " +
      worst.avg.toFixed(2) +
      " ms",
  );
  if (errors.length) {
    console.log("");
    console.log("PAGE ERRORS:");
    errors.forEach((ev) => console.log("  " + ev));
  } else {
    console.log("");
    console.log("no page errors");
  }
  await browser.close();
  server.close();
  process.exit(errors.length ? 1 : 0);
})().catch((ev) => {
  console.error("prof_render failed: " + ev.message);
  process.exit(1);
});
