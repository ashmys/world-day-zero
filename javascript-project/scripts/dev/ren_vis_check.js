const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const OUT = path.join(ROOT, "build", "ren_vis");
const PORT = 8974;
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
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((res) => server.listen(PORT, res));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:" + PORT + "/index.html");
  await page.waitForFunction(() => typeof window.mods_load == "function", null, { timeout: 20000 });
  await page.waitForTimeout(3000);
  const verdict = await page.evaluate(() => {
    var out = {};
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "ren-vis-141", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
    STATE.time.clock = 720;
    var spot = find_wild(STATE.hero.pos.x + 30, STATE.hero.pos.y + 30, 55);
    STATE.hero.pos = { x: spot.x, y: spot.y };
    ensure_chunks();
    fov();
    ["topbar", "logbar"].forEach((id) => {
      var elm = document.getElementById(id);
      if (elm) elm.classList.add("hide");
    });
    ENT_SPRITE = {};
    REN.draw();
    var cv = document.getElementById("map");
    var ctx = cv.getContext("2d");
    function ent_center(wx, wy) {
      return {
        x: Math.round((wx - REN.cam.x) * REN.zoom + REN.vw / 2),
        y: Math.round((wy - REN.cam.y) * REN.zoom + REN.vh / 2),
      };
    }
    function grab(c) {
      var grab_data = ctx.getImageData(c.x - 13, c.y - 13, 26, 26).data;
      return Array.prototype.slice.call(grab_data);
    }
    function diff(a, b) {
      var diff_n = 0;
      for (var diff_i = 0; diff_i < a.length; diff_i++) if (Math.abs(a[diff_i] - b[diff_i]) > 12) diff_n++;
      return diff_n;
    }
    var hero_c = ent_center(STATE.hero.pos.x, STATE.hero.pos.y);
    var with_hero = grab(hero_c);
    var orig_hero = window.ren_draw_hero;
    window.ren_draw_hero = function () {};
    REN.draw();
    var without_hero = grab(hero_c);
    window.ren_draw_hero = orig_hero;
    REN.draw();
    out.hero_diff = diff(with_hero, without_hero);
    var alive = WORLD.mobs.filter(function (m) { return m.hp > 0; });
    var mob_adj = alive[0];
    mob_adj.mark = 0;
    mob_adj.x = STATE.hero.pos.x + 2;
    mob_adj.y = STATE.hero.pos.y;
    fov();
    ENT_SPRITE = {};
    REN.draw();
    var adj_c = ent_center(mob_adj.x, mob_adj.y);
    var with_adj = grab(adj_c);
    var orig_mob = window.ren_draw_mob;
    window.ren_draw_mob = function () {};
    REN.draw();
    var without_adj = grab(adj_c);
    window.ren_draw_mob = orig_mob;
    REN.draw();
    out.adjacent_diff = diff(with_adj, without_adj);
    for (var wy = STATE.hero.pos.y - 3; wy <= STATE.hero.pos.y + 3; wy++) {
      set_tile(STATE.hero.pos.x + 8, wy, "M");
      set_tile(STATE.hero.pos.x + 9, wy, "M");
    }
    var pocket_x = STATE.hero.pos.x + 11,
      pocket_y = STATE.hero.pos.y;
    set_tile(pocket_x, pocket_y, "g");
    obj_at_cache_bump();
    ensure_chunks(true);
    fov();
    var mob_far = alive[1] || alive[0];
    mob_far.mark = 0;
    mob_far.x = pocket_x;
    mob_far.y = pocket_y;
    out.pocket_vis = !!VIS.get(pocket_x + "," + pocket_y);
    out.gate_blocks_far = !!(mob_far.mark <= 0 && !ent_is_visible(mob_far));
    fov();
    ENT_SPRITE = {};
    REN.draw();
    var far_c = ent_center(mob_far.x, mob_far.y);
    var with_far = grab(far_c);
    window.ren_draw_mob = function () {};
    REN.draw();
    var without_far = grab(far_c);
    window.ren_draw_mob = orig_mob;
    REN.draw();
    out.far_diff = diff(with_far, without_far);
    out.far_mob_hidden = out.far_diff < 12;
    return out;
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + "/final_state.png" });
  verdict.all_pass =
    verdict.hero_diff > 12 &&
    verdict.adjacent_diff > 60 &&
    verdict.far_diff < 12 &&
    verdict.far_mob_hidden &&
    !verdict.pocket_vis &&
    verdict.gate_blocks_far &&
    errors.length == 0;
  console.log(JSON.stringify(verdict, null, 1));
  console.log("errors:", errors.length ? errors : "none");
  await browser.close();
  server.close();
  process.exit(verdict.all_pass ? 0 : 1);
})();
