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
  await new Promise((tmp_r) => server.listen(8953, tmp_r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:8953/index.html");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "reborn", cls: "sword", race: "human", seed: "seam-probe-1",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
    REN.zoom = 0.4;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(3000);
  const report = await page.evaluate(() => {
    var hx = STATE.hero.pos.x;
    var hy = STATE.hero.pos.y;
    var hsx = sec_of(hx);
    var hsy = sec_of(hy);
    var lines = [];
    var t_all = performance.now();
    for (var sy = hsy - 2; sy <= hsy + 2; sy++)
      for (var sx = hsx - 2; sx <= hsx + 2; sx++) {
        var t0 = performance.now();
        var lod1 = lod_build(sx, sy, 1);
        var dt = performance.now() - t0;
        var c1 = lod1.getContext("2d").getImageData(0, 0, 64, 64).data;
        var edge_dark = 0;
        var opaque_bad = 0;
        for (var li2 = 0; li2 < 64; li2++) {
          var li = (li2 * 64 + 0) * 4;
          var ri = (li2 * 64 + 63) * 4;
          var ti = (0 * 64 + li2) * 4;
          var bi = (63 * 64 + li2) * 4;
          [li, ri, ti, bi].forEach((p) => {
            if (c1[p + 3] != 255) opaque_bad++;
            if (c1[p] + c1[p + 1] + c1[p + 2] < 45) edge_dark++;
          });
        }
        lines.push("lod1 " + sx + "," + sy + " ms=" + dt.toFixed(1) + " edgeDarkPx=" + edge_dark + " transparentPx=" + opaque_bad);
      }
    lines.push("lod total ms=" + (performance.now() - t_all).toFixed(1));
    var pv = sector_preview(hsx, hsy);
    var cp = pv.getContext("2d").getImageData(0, 0, 64, 64).data;
    var pv_transp = 0;
    for (var pa = 3; pa < cp.length; pa += 4) if (cp[pa] == 0) pv_transp++;
    lines.push("preview " + hsx + "," + hsy + " transparentPx=" + pv_transp + " / 4096");
    var pv_alpha_bad = 0;
    for (var p2 = 3; p2 < cp.length; p2 += 4) if (cp[p2] != 0 && cp[p2] != 255) pv_alpha_bad++;
    lines.push("preview partialAlphaPx=" + pv_alpha_bad);
    var mask = sec_mask_arr(hsx, hsy);
    lines.push("mask present=" + (mask ? "yes" : "no"));
    var col_l = [];
    for (var yy = 0; yy < 8; yy++) {
      var px4 = (yy * 64 + 0) * 4;
      col_l.push(cp[px4] + "," + cp[px4 + 1] + "," + cp[px4 + 2] + "," + cp[px4 + 3]);
    }
    lines.push("preview left col sample: " + col_l.join(" | "));
    return lines.join("\n");
  });
  console.log(report);
  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
  server.close();
  process.exit(0);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
