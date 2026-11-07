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
  await new Promise((tmp_r) => server.listen(8957, tmp_r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto("http://127.0.0.1:8957/index.html");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "reborn", cls: "sword", race: "human", seed: "visual-check-1",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
    REN.zoom = 0.4;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(3000);
  const out = await page.evaluate(() => {
    var lines = [];
    var cam = REN.cam;
    var zoom = REN.zoom;
    var vw = REN.vw, vh = REN.vh;
    var probe_px = [
      [300, 150], [420, 180], [250, 260], [500, 300], [350, 220], [560, 200],
    ];
    probe_px.forEach((pt) => {
      var wx = cam.x + (pt[0] - vw / 2) / zoom;
      var wy = cam.y + (pt[1] - vh / 2) / zoom;
      var ch = terrain_char_at(Math.floor(wx), Math.floor(wy), biome_table_at(Math.floor(wx), Math.floor(wy)));
      var lod2 = lod_canvas(sec_of(Math.floor(wx)), sec_of(Math.floor(wy)), 2);
      var lv = null;
      if (lod2) {
        var ix = Math.floor((wx - sec_of(Math.floor(wx)) * TSEC) / 4);
        var iy = Math.floor((wy - sec_of(Math.floor(wy)) * TSEC) / 4);
        var dd = lod2.getContext("2d").getImageData(ix, iy, 1, 1).data;
        lv = dd[0] + "," + dd[1] + "," + dd[2];
      }
      lines.push("screen(" + pt[0] + "," + pt[1] + ") world(" + Math.floor(wx) + "," + Math.floor(wy) + ") tile='" + ch + "' col=" + (DATA.tile_idx[ch] ? DATA.tile_idx[ch].col : "?") + " lod2px=" + lv + " seen=" + sector_seen(sec_of(Math.floor(wx)), sec_of(Math.floor(wy))) + " rough=" + rough_sector_known(sec_of(Math.floor(wx)), sec_of(Math.floor(wy))));
    });
    var hx = STATE.hero.pos.x, hy = STATE.hero.pos.y;
    var snow_n = 0, tot = 0;
    for (var dy = -600; dy <= 600; dy += 12)
      for (var dx = -600; dx <= 600; dx += 12) {
        var wx2 = hx + dx, wy2 = hy + dy;
        var e2 = elev(wx2, wy2);
        if (e2 <= 0.36 || e2 >= 0.74) continue;
        tot++;
        var c2 = bio_cell_at(wx2, wy2);
        if (c2 == "n") snow_n++;
      }
    lines.push("land tiles sampled: " + tot + ", snow biome share: " + ((100 * snow_n) / Math.max(1, tot)).toFixed(1) + "%");
    return lines.join("\n");
  });
  console.log(out);
  await browser.close();
  server.close();
  process.exit(0);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
