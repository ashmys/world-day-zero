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

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(8961, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8961/index.html");
  await page.waitForTimeout(1100);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({ mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "quest-probe-1", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 5, grim: 0, sys: 0 } });
  });
  await page.waitForTimeout(400);
  const out = await page.evaluate(() => {
    var report = { undefined_hits: [], talks: 0, jobs_made: 0 };
    var talkables = WORLD.npcs.filter((n) => n.wander && dist(n.x, n.y, hero().pos.x, hero().pos.y) < 30);
    talkables.slice(0, 14).forEach((n) => {
      STATE.hero.pos = { x: n.x + 1, y: n.y, z: 0 };
      interact_npc(n);
      report.talks++;
      for (var tries = 0; tries < 8; tries++) {
        var line = npc_job_offer(n);
        if (/undefined/.test(String(line))) report.undefined_hits.push("offer line: " + line);
        var task = npc_task_of(n);
        if (task && !task.on) {
          report.jobs_made++;
          var brief = npc_brief(n);
          if (brief.task && /undefined/.test(JSON.stringify(brief.task))) report.undefined_hits.push("brief: " + JSON.stringify(brief.task));
          var detail_what = "Cull " + task.need;
          if (task.kind == "gather") detail_what = "Bring " + task.need + " " + (TALK.job_labels[task.item_kind] || task.item_kind);
          if (/undefined/.test(detail_what)) report.undefined_hits.push("detail: " + detail_what);
          var reward = task.gold + " gold · " + task.xp + " xp" + (task.fame ? " · " + task.fame + " fame" : "");
          if (/undefined/.test(reward)) report.undefined_hits.push("reward: " + reward);
          task.on = 1;
          ACH.counters.kills += 50;
          npc_job_turn_in(n);
        }
      }
    });
    STATE.hero.pos.z = 0;
    return report;
  });
  console.log(JSON.stringify(out, null, 1));
  const greet_check = await page.evaluate(() => {
    var bad = [];
    WORLD.npcs.slice(0, 20).forEach((n) => {
      var brief_g = npc_brief(n);
      var greet_g = brief_g.greet;
      if (/undefined/.test(String(greet_g))) bad.push(n.role + ": " + greet_g);
    });
    return bad;
  });
  console.log("greet undefined:", JSON.stringify(greet_check));
  console.log("page errors:", errors.length ? errors : "none");
  await browser.close();
  server.close();
})();
