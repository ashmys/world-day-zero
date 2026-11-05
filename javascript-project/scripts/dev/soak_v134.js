const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
  var url_path = req.url.split("?")[0];
  if (url_path == "/") url_path = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url_path)), (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url_path)] || "text/plain" });
    res.end(d);
  });
});
(async () => {
  await new Promise((r) => server.listen(8964, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8964/index.html");
  await page.waitForTimeout(1300);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "soak-134-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 }, spawn: "town" });
  });
  await page.waitForTimeout(700);
  const soak = await page.evaluate(() => {
    window.__errs = [];
    const hero_ent = hero();
    hero_ent.gear.hand_r = { id: uid(), kind: "weapon", name: "soak bow", slot: "hand", range: 5, ammo: "arrow", atk: 3, price: 10, rar: 1, tier: 1, cond: 100 };
    hero_ent.bag.push({ id: uid(), kind: "ammo", name: "arrow", n: 99, price: 1, rar: 1, tier: 1 });
    hero_ent.skill_ids.push("bolt", "fireball");
    hero_ent.mp = 200;
    hero_ent.bag.push({ id: uid(), kind: "use", name: "raw meat", tier: 1, rar: 1, raw: 1, cook_n: 2, feed: 6, price: 5 });
    hero_ent.god = 1;
    const acts = ["move", "wait", "pickup", "interact"];
    let door_toggles = 0;
    for (var turn = 0; turn < 1200; turn++) {
      if (STATE.phase != "play") break;
      var roll_v = Math.random();
      if (roll_v < 0.55) {
        var dir = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
        player_act("move", dir[0], dir[1]);
      } else if (roll_v < 0.65) {
        var fx = hero_ent.pos.x + Math.round(Math.random() * 6 - 3);
        var fy = hero_ent.pos.y + Math.round(Math.random() * 6 - 3);
        if (tile_at(fx, fy) == "D") {
          interact_at(fx, fy);
          end_turn();
          door_toggles++;
        } else player_act("wait");
      } else if (roll_v < 0.75) {
        SHOOT_TGT = { reach: 5 };
        shoot_tile(hero_ent.pos.x + 3, hero_ent.pos.y);
      } else if (roll_v < 0.85) {
        TGT = { id: "fireball", shape: "burst", reach: 5 };
        use_skill("fireball", { x: hero_ent.pos.x + 2, y: hero_ent.pos.y + 1 });
      } else if (roll_v < 0.92) {
        town_npc_tick();
        adv_spawn_tick();
        adv_stash_tick();
      } else {
        player_act("interact");
      }
      if (STATE.hero.hp <= 0) set_hp(20);
    }
    return {
      turn: STATE.turn,
      phase: STATE.phase,
      door_toggles: door_toggles,
      advs: WORLD.npcs.filter((n) => n.adv).length,
      arrivals: Object.keys(STATE.bed_claims || {}).length,
      campfires_cooked: LOG.lines.filter((l) => (l.base || l.m || "").indexOf("over the campfire") >= 0).length,
    };
  });
  console.log("soak:", JSON.stringify(soak));
  console.log(errors.length ? "ERRORS:\n" + errors.slice(0, 8).join("\n") : "no page errors");
  await browser.close();
  server.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => {
  console.error("SOAK FAIL: " + e.message);
  process.exit(1);
});
