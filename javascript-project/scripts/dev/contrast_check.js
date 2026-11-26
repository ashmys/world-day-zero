const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const OUT = path.join(ROOT, "build", "contrast_check");
const PORT = 8977;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".ttf": "font/ttf" };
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
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:" + PORT + "/index.html");
  await page.waitForFunction(() => typeof window.mods_load == "function", null, { timeout: 20000 });
  await page.waitForTimeout(2200);
  const info = await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "contrast-011", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
    ["topbar", "logbar", "boot"].forEach((id) => { var elm = document.getElementById(id); if (elm) elm.classList.add("hide"); });
    close_all_modals();
    return { hero: { x: STATE.hero.pos.x, y: STATE.hero.pos.y } };
  });
  const shot_pair = async (name) => {
    await page.screenshot({ path: path.join(OUT, name + ".png") });
    await page.evaluate(() => { document.documentElement.style.filter = "grayscale(1) contrast(1.1)"; });
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(OUT, name + "_gray.png") });
    await page.evaluate(() => { document.documentElement.style.filter = ""; });
  };
  await page.evaluate(() => { REN.draw(); });
  await page.waitForTimeout(600);
  await shot_pair("01-surface");
  await page.evaluate(async () => {
    var spot = find_wild(STATE.hero.pos.x + 18, STATE.hero.pos.y + 18, 40);
    var mouth = null;
    for (var radius = 1; radius <= 40 && !mouth; radius++) {
      for (var dy = -radius; dy <= radius && !mouth; dy++)
        for (var dx = -radius; dx <= radius && !mouth; dx++) {
          var tx = spot.x + dx, ty = spot.y + dy;
          if (cave_mouth_at(tx, ty)) mouth = { x: tx, y: ty };
        }
    }
    if (!mouth) mouth = { x: spot.x, y: spot.y };
    STATE.hero.pos = { x: mouth.x + 1, y: mouth.y, z: 0 };
    ensure_chunks();
    fov();
    REN.tiles_dirty(null);
    REN.draw();
  });
  await page.waitForTimeout(700);
  await shot_pair("02-cave-mouth");
  await page.evaluate(() => {
    swap_world_layer(1);
    var hero_ent = STATE.hero;
    var spot = null;
    for (var radius = 0; radius <= 24 && !spot; radius++)
      for (var dy = -radius; dy <= radius && !spot; dy++)
        for (var dx = -radius; dx <= radius && !spot; dx++) {
          var tx = hero_ent.pos.x + dx, ty = hero_ent.pos.y + dy;
          if (passable(tx, ty) && tile_at(tx, ty) != "Y") spot = { x: tx, y: ty };
        }
    if (spot) hero_ent.pos = { x: spot.x, y: spot.y, z: 1 };
    ensure_chunks();
    fov();
    REN.tiles_dirty(null);
    STATE.time.clock = 1200;
    REN.draw();
  });
  await page.waitForTimeout(700);
  await shot_pair("03-cave-inside");
  await page.evaluate(() => {
    swap_world_layer(0);
    STATE.hero.pos = { x: STATE.hero.pos.x, y: STATE.hero.pos.y, z: 0 };
    ensure_chunks();
    fov();
    STATE.time.clock = 720;
    REN.zoom = 0.9;
    REN.draw();
  });
  await page.waitForTimeout(700);
  await shot_pair("04-sector-view");
  await page.evaluate(() => {
    REN.zoom = 26;
    REN.recenter();
    REN.draw();
  });
  var luminance = await page.evaluate(() => {
    var cv = document.getElementById("map");
    var ctx = cv.getContext("2d");
    var img = ctx.getImageData(Math.round(cv.width / 2) - 40, Math.round(cv.height / 2) - 40, 80, 80);
    var sum = 0;
    for (var idx = 0; idx < img.data.length; idx += 4) sum += 0.2126 * img.data[idx] + 0.7152 * img.data[idx + 1] + 0.0722 * img.data[idx + 2];
    return Math.round(sum / (img.data.length / 4));
  });
  fs.writeFileSync(path.join(OUT, "verdict.json"), JSON.stringify({ hero: info.hero, center_luma_0_255: luminance, errors: errors.slice(0, 10) }, null, 2));
  await browser.close();
  server.close();
  console.log(JSON.stringify({ center_luma: luminance, errors: errors.slice(0, 8) }, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
