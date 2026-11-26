const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = "/home/z/my-project/game";
const OUT = "/tmp/render";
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

async function town_shots(page, seed, tag) {
  await page.evaluate((sd) => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 5, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "cleric", race: "human", seed: sd, dials: { mob: 0.5, loot: 1, danger: 0.5 }, flavor: { fan: 5, grim: 0, sys: 0 } });
  }, seed);
  await page.waitForTimeout(600);
  const info = await page.evaluate(() => {
    reveal_all();
    SET.fog_shadow = 0;
    SET.fog_shade = 0;
    fog_touch();
    var found = [];
    for (var sy = -8; sy <= 8 && found.length < 9; sy++)
      for (var sx = -8; sx <= 8 && found.length < 9; sx++) {
        if (!has_town(sx, sy)) continue;
        var tp = town_pos(sx, sy);
        var sh = town_shape(sx, sy);
        found.push({ x: tp.x, y: tp.y, r: Math.round(sh.r_max), tier: sh.tier, name: "S" + sx + "_" + sy, sx: sx, sy: sy });
      }
    found.sort((a, b) => a.tier - b.tier);
    var picks = [];
    [0, 1, 2, 3].forEach((tier) => {
      var hit = found.find((t) => t.tier == tier && t.sx >= -4 && t.sx <= 4 && t.sy >= -4 && t.sy <= 4);
      if (!hit) hit = found.find((t) => t.tier == tier);
      if (hit) picks.push(hit);
    });
    if (!picks.length) picks = found.slice(0, 3);
    return { towns: picks, hero: { x: hero().pos.x, y: hero().pos.y } };
  });
  await page.waitForTimeout(400);
  for (var ti = 0; ti < Math.min(4, info.towns.length); ti++) {
    var tw = info.towns[ti];
    var span = (tw.r + 15) * 2;
    var vw = 1280, vh = 860;
    var zoom = Math.min(15, Math.max(4, Math.floor(Math.min(vw, vh) / span * 10) / 10));
    await page.evaluate((p2) => {
      var tw = p2.t, zoom = p2.zoom;
      ["topbar", "actbar", "logbar", "zoomer", "pad"].forEach((id) => {
        var elm = document.getElementById(id);
        if (elm) elm.classList.add("hide");
      });
      REN.cam = { x: tw.x, y: tw.y };
      REN.free = true;
      REN.zoom = zoom;
      SET.zoom = zoom;
      ensure_chunks(true);
    }, { t: tw, zoom: zoom });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: OUT + "/town_" + tag + "_" + ti + "_t" + tw.tier + ".png" });
    await page.evaluate(() => {
      STATE.time.clock = 700;
      refresh();
    });
    await page.waitForTimeout(600);
  }
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(8973, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:8973/index.html");
  await page.waitForTimeout(1200);
  await town_shots(page, "compare-meadow-3", "a");
  await town_shots(page, "compare-highland-9", "b");
  console.log("errors:", errors.length ? errors : "none");
  await browser.close();
  server.close();
})();
