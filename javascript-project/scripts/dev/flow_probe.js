const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const PORT = 8975;
const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
  ".ttf": "font/ttf",
};
const server = http.createServer((req, res) => {
  let url_p = req.url.split("?")[0];
  if (url_p == "/") url_p = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url_p)), (err2, data) => {
    if (err2) {
      res.writeHead(404);
      res.end("nope");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url_p)] || "text/plain" });
    res.end(data);
  });
});

(async () => {
  const OUT = path.join(ROOT, "build", "flow_probe");
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((res) => server.listen(PORT, res));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
  const missing = [];
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("response", (ev) => {
    if (ev.status() >= 400) missing.push(ev.status() + " " + ev.url());
  });
  await page.goto("http://127.0.0.1:" + PORT + "/index.html");
  await page.waitForFunction(() => typeof window.mods_load == "function", null, { timeout: 20000 });
  await page.waitForTimeout(2500);
  const verdict = await page.evaluate(() => {
    var out = {};
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "flow-probe-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
    var hero_ent = STATE.hero;
    out.hero_pos = { x: hero_ent.pos.x, y: hero_ent.pos.y, z: hero_ent.pos.z || 0 };
    out.cam = { x: REN.cam.x, y: REN.cam.y };
    out.cam_free = REN.free;
    out.follow_diff = Math.abs(REN.cam.x - (hero_ent.pos.x + 0.5)) + Math.abs(REN.cam.y - (hero_ent.pos.y + 0.5));
    out.zoom = REN.zoom;
    out.vw = REN.vw;
    out.vh = REN.vh;
    out.icons_missing = Object.keys(ICON_MISSING);
    out.icon_total = ICON_LIST.length;
    var drawn = 0;
    ICON_LIST.forEach(function (nm) {
      var img = ICON_IMG[nm];
      if (img && img.complete && img.naturalWidth) drawn++;
    });
    out.icons_loaded = drawn;
    out.atlas_ready = !!ICON_ATLAS;
    return out;
  });
  fs.writeFileSync(path.join(OUT, "verdict.json"), JSON.stringify({ verdict: verdict, missing: missing, errors: errors }, null, 2));
  await browser.close();
  server.close();
  console.log(JSON.stringify({ verdict: verdict, missing: missing.slice(0, 12), errors: errors.slice(0, 8) }, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
