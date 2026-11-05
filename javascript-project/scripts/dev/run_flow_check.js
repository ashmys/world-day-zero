const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const OUT = "/tmp/render";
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
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((tmp_r) => server.listen(8953, tmp_r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  const http_err = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  page.on("response", (rsp) => {
    if (rsp.status() >= 400) http_err.push("http " + rsp.status() + ": " + rsp.url());
  });
  await page.goto("http://127.0.0.1:8953/index.html");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + "/10_menu.png" });

  await page.click("button.pri:has-text('New Run')");
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/11_mode_pick.png" });

  await page.click(".modecard:has-text('Normal')");
  await page.waitForTimeout(200);
  const begin_btn = page.locator("button.pri:has-text('Begin: ')");
  if (await begin_btn.count()) {
    await begin_btn.first().click();
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(300);
  let create = await page.evaluate(() => ({
    screen: document.querySelector(".create2") ? "create2" : "none",
    jobs: Array.from(document.querySelectorAll(".cgrid .card .cn")).map((e2) => e2.textContent),
  }));
  await page.screenshot({ path: OUT + "/12_create_screen.png" });

  let gcount = 0;
  let selState = [];
  for (let step_i = 0; step_i < 8; step_i++) {
    const head = await page.evaluate(() => (document.querySelector(".create .sub") || {}).textContent || "");
    if (head.indexOf("Class") >= 0) {
      create = await page.evaluate(() => ({
        screen: document.querySelector(".create2") ? "create2" : "none",
        jobs: Array.from(document.querySelectorAll(".cgrid .card .cn")).map((e2) => e2.textContent),
      }));
      const guardCard = page.locator(".create2 .cgrid .card:has(.cn:text-is('Guard'))");
      gcount = await guardCard.count();
      if (gcount) {
        await guardCard.first().click();
        await page.waitForTimeout(200);
      }
      selState = await page.evaluate(() =>
        Array.from(document.querySelectorAll(".create2 .cgrid .card"))
          .map((c2) => ({
            n: c2.querySelector(".cn") ? c2.querySelector(".cn").textContent : "?",
            sel: c2.classList.contains("sel"),
          }))
          .filter((w) => w.sel),
      );
    }
    const nextBtn = page.locator("button.pri:has-text('Next')");
    if (!(await nextBtn.count())) break;
    await nextBtn.first().click();
    await page.waitForTimeout(250);
  }
  await page.fill(".create2 .seedin", "runflow-1");
  await page.screenshot({ path: OUT + "/13_create_filled.png" });

  await page.click("button.pri:has-text('Begin the Run')");
  await page.waitForTimeout(2500);
  const state = await page.evaluate(() => {
    if (typeof STATE == "undefined" || !STATE || !STATE.hero) return { started: false };
    return {
      started: true,
      hero: [STATE.hero.pos.x, STATE.hero.pos.y],
      job: STATE.hero.job || null,
      age: STATE.hero.age || null,
      turn: STATE.turn,
      modalOpen: !!document.querySelector(".modal"),
    };
  });
  await page.screenshot({ path: OUT + "/14_run_started.png" });

  for (let idx = 0; idx < 6; idx++) {
    await page.evaluate(() => player_act("move", 1, 0));
  }
  await page.evaluate(() => REN.draw());
  await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + "/15_after_moves.png" });
  console.log("create screen:", JSON.stringify(create));
  console.log("selected cards:", JSON.stringify(selState));
  console.log("guard card count:", gcount);
  console.log("http errors:", http_err.length ? http_err : "none");
  console.log("run state:", JSON.stringify(state));
  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
  server.close();
  const ok = state.started && state.job == "guard" && create.jobs.length >= 8 && errors.length == 0 && http_err.length == 0;
  console.log(ok ? "RUN FLOW OK" : "RUN FLOW FAIL");
  process.exit(ok ? 0 : 1);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
