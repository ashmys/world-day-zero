const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = "/home/z/my-project/game";
const OUT = path.join(ROOT, "build", "v012_mouth");
const PORT = 8995;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ttf": "font/ttf" };
const server = http.createServer((req, res) => {
  let url_p = req.url.split("?")[0];
  if (url_p == "/") url_p = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url_p)), (err2, data) => {
    if (err2) { res.writeHead(404); res.end("nope"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url_p)] || "text/plain" });
    res.end(data);
  });
});

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((res) => server.listen(PORT, res));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push(ev.message));
  await page.goto("http://127.0.0.1:" + PORT + "/index.html");
  await page.waitForFunction(() => typeof window.mods_load == "function", null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    var bt = document.getElementById("boot");
    if (bt) { bt.classList.add("off"); bt.classList.add("hide"); }
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "mouth-v012", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
    ["topbar", "logbar", "boot"].forEach((id) => { var elm = document.getElementById(id); if (elm) elm.classList.add("hide"); });
    close_all_modals();
    var hx = STATE.hero.pos.x, hy = STATE.hero.pos.y;
    set_tile(hx + 3, hy, "A");
    set_tile(hx + 5, hy, "A");
    STATE.hero.pos = { x: hx + 1, y: hy, z: 0 };
    ensure_chunks();
    fov();
    REN.tiles_dirty(null);
    REN.draw();
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, "01-mouth-surface.png") });
  await page.evaluate(() => {
    var hx = STATE.hero.pos.x, hy = STATE.hero.pos.y;
    var got = null;
    for (var dy = -6; dy <= 6 && !got; dy++)
      for (var dx = -6; dx <= 6 && !got; dx++) {
        if (tile_at(hx + dx, hy + dy) == "A") got = { x: hx + dx, y: hy + dy };
      }

    STATE.hero.pos = { x: got.x, y: got.y, z: 0 };
    ensure_chunks();
    fov();
    descend_cave();

  });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    var hero_ent = STATE.hero;
    var spot = null;
    for (var radius = 0; radius <= 20 && !spot; radius++)
      for (var dy = -radius; dy <= radius && !spot; dy++)
        for (var dx = -radius; dx <= radius && !spot; dx++) {
          var tx = hero_ent.pos.x + dx, ty = hero_ent.pos.y + dy;
          if (passable(tx, ty) && tile_at(tx, ty) == "C") spot = { x: tx, y: ty };
        }
    if (spot) hero_ent.pos = { x: spot.x, y: spot.y, z: 1 };
    var zx = null;
    for (var radius = 0; radius <= 24 && !zx; radius++)
      for (var dy = -radius; dy <= radius && !zx; dy++)
        for (var dx = -radius; dx <= radius && !zx; dx++) {
          var tx = hero_ent.pos.x + dx, ty = hero_ent.pos.y + dy;
          if (chunk_ready(tx, ty) && tile_at(tx, ty) == "Z") zx = { x: tx, y: ty };
        }
    if (zx) set_tile(zx.x, zx.y, "Z");
    ensure_chunks();
    fov();
    REN.tiles_dirty(null);
    STATE.time.clock = 1200;
    REN.draw();
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, "02-cave-inside.png") });
  console.log(JSON.stringify({ errors: errors.slice(0, 5) }));
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
