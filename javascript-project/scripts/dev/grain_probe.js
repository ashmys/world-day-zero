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
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto("http://127.0.0.1:8956/index.html");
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
    var hx = STATE.hero.pos.x, hy = STATE.hero.pos.y;
    var far_sx = sec_of(hx) + 5, far_sy = sec_of(hy) - 4;
    var cv2 = lod_build(far_sx, far_sy, 2);
    var d2 = cv2.getContext("2d").getImageData(0, 0, 32, 32).data;
    var tally = {};
    for (var px = 0; px < d2.length; px += 4) {
      var ck = d2[px] + "," + d2[px + 1] + "," + d2[px + 2];
      tally[ck] = (tally[ck] || 0) + 1;
    }
    var top = Object.keys(tally).sort((a, b) => tally[b] - tally[a]).slice(0, 8);
    lines.push("lod2 far sector " + far_sx + "," + far_sy + " top colors: " + top.map((ck) => ck + " x" + tally[ck]).join("  "));
    var tile_tally = {};
    for (var ty = 0; ty < 128; ty += 2)
      for (var tx = 0; tx < 128; tx += 2) {
        var wx = far_sx * TSEC + tx, wy = far_sy * TSEC + ty;
        var ch = terrain_char_at(wx, wy, biome_table_at(wx, wy));
        var rv = river_char(wx, wy, ch);
        if (rv) ch = rv;
        tile_tally[ch] = (tile_tally[ch] || 0) + 1;
      }
    lines.push("tile tally (64 samples): " + JSON.stringify(tile_tally));
    lines.push("palette: o=" + DATA.tile_idx.o.col + " w=" + DATA.tile_idx.w.col + " v=" + DATA.tile_idx.v.col + " g=" + DATA.tile_idx.g.col + " f=" + DATA.tile_idx.f.col + " h=" + DATA.tile_idx.h.col + " m=" + DATA.tile_idx.m.col + " n=" + DATA.tile_idx.n.col + " s=" + DATA.tile_idx.s.col + " k=" + DATA.tile_idx.k.col + " M=" + DATA.tile_idx.M.col);
    var cv1 = lod_build(far_sx, far_sy, 1);
    var d1 = cv1.getContext("2d").getImageData(0, 0, 64, 64).data;
    var t1 = {};
    for (var p1 = 0; p1 < d1.length; p1 += 4) {
      var k1 = d1[p1] + "," + d1[p1 + 1] + "," + d1[p1 + 2];
      t1[k1] = (t1[k1] || 0) + 1;
    }
    var top1 = Object.keys(t1).sort((a, b) => t1[b] - t1[a]).slice(0, 8);
    lines.push("lod1 far sector top colors: " + top1.map((k) => k + " x" + t1[k]).join("  "));
    return lines.join("\n");
  });
  console.log(out);
  await browser.close();
  server.close();
  process.exit(0);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
