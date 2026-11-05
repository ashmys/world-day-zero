const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const OUT = "/tmp/render";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
const server = http.createServer((req, res) => {
  var url_path = req.url.split("?")[0];
  if (url_path == "/") url_path = "/index.html";
  fs.readFile(path.join(ROOT, decodeURIComponent(url_path)), (e, file_data) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(url_path)] || "text/plain" });
    res.end(file_data);
  });
});
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(8963, r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8963/index.html");
  await page.waitForTimeout(1400);
  await page.click("button.pri:has-text('New Run')");
  await page.waitForTimeout(500);
  const wall = await page.evaluate(() => {
    const el = document.querySelector(".modewall");
    const host = document.querySelector(".modewide");
    return {
      wall: !!el,
      host_w: host ? host.offsetWidth : 0,
      host_h: host ? host.offsetHeight : 0,
      vw: window.innerWidth,
      vh: window.innerHeight,
      cards: document.querySelectorAll(".modewall .modecard").length,
      card_w: el && el.firstElementChild ? el.firstElementChild.offsetWidth : 0,
    };
  });
  console.log("mode wall:", JSON.stringify(wall));
  await page.screenshot({ path: OUT + "/v134_01_modewall.png" });
  await page.click(".modecard:has-text('Normal')");
  await page.waitForTimeout(200);
  await page.click("button.pri:has-text('Begin: Normal')");
  await page.waitForTimeout(300);
  for (let step_i = 0; step_i < 8; step_i++) {
    const nxt = page.locator("button.pri:has-text('Next')");
    if (!(await nxt.count())) break;
    await nxt.first().click();
    await page.waitForTimeout(180);
  }
  await page.click("button.pri:has-text('Begin the Run')");
  await page.waitForTimeout(2600);
  const setout = page.locator("button.pri:has-text('Set out')");
  if (await setout.count()) {
    await setout.first().click();
    await page.waitForTimeout(400);
  }
  const ach = page.locator(".toast");
  if (await ach.count()) await ach.first().click();
  const door_info = await page.evaluate(() => {
    const hero_ent = hero();
    const sx = hero_ent.pos.x + 2,
      sy = hero_ent.pos.y;
    set_tile(sx, sy, "D");
    set_tile(hero_ent.pos.x + 1, sy, "F");
    set_tile(hero_ent.pos.x + 3, sy, "F");
    set_tile(hero_ent.pos.x + 4, sy, "f");
    set_tile(hero_ent.pos.x + 5, sy, "f");
    hero_ent.pos.x = sx - 2;
    ensure_area(sx, sy);
    fov();
    REN.tiles_dirty(sx, sy);
    REN.tiles_dirty(sx - 1, sy);
    REN.tiles_dirty(sx + 1, sy);
    REN.follow();
    REN.draw();
    REN.draw();
    window.__door_pos = [sx, sy];
    window.__door_ts = REN.zoom;
    return { hero: [hero_ent.pos.x, hero_ent.pos.y], door: [sx, sy], ts: REN.zoom };
  });
  console.log("door setup:", JSON.stringify(door_info));
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + "/v134_02_door_open.png" });
  await page.evaluate(() => {
    const door_pos_v = window.__door_pos;
    door_toggle(door_pos_v[0], door_pos_v[1]);
    fov();
    REN.draw();
    REN.draw();
  });
  await page.waitForTimeout(300);
  const fog = await page.evaluate(() => {
    const door_pos_v = window.__door_pos;
    return { closed: door_state_closed(door_pos_v[0], door_pos_v[1]), opq: opq(door_pos_v[0], door_pos_v[1]) };
  });
  console.log("door closed state:", JSON.stringify(fog));
  await page.screenshot({ path: OUT + "/v134_03_door_closed.png" });
  const folks = await page.evaluate(() => {
    panel_sheet("folks");
    return true;
  });
  await page.waitForTimeout(400);
  const folks_info = await page.evaluate(() => ({
    vtabs: Array.from(document.querySelectorAll(".vtabbtn")).map((b) => b.textContent.trim()),
    on: (document.querySelector(".vtabbtn.on") || {}).textContent,
  }));
  console.log("folks tabs:", JSON.stringify(folks_info));
  await page.screenshot({ path: OUT + "/v134_04_folks.png" });
  await page.evaluate(() => close_all_modals());
  const gear = await page.evaluate(() => {
    UI.equip_tab = "gear";
    panel_sheet("equip");
    return true;
  });
  await page.waitForTimeout(400);
  const gear_info = await page.evaluate(() => {
    const boxes = Array.from(document.querySelectorAll(".gearside .slotbox"));
    return {
      slots: boxes.length,
      backup: boxes.filter((b) => b.classList.contains("backupslotbox")).map((b) => b.querySelector(".slotlbl").textContent),
    };
  });
  console.log("gear slots:", JSON.stringify(gear_info));
  await page.screenshot({ path: OUT + "/v134_05_gear.png" });
  await page.evaluate(() => close_all_modals());
  const fps = await page.evaluate(async () => {
    const before = fps_low();
    window.dispatchEvent(new Event("blur"));
    const blurred = fps_low();
    window.dispatchEvent(new Event("focus"));
    const back = fps_low();
    return { before, blurred, back };
  });
  console.log("fps governor:", JSON.stringify(fps));
  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
  server.close();
  process.exit(errors.length ? 1 : 0);
})().catch((e) => {
  console.error("VISUAL FAIL: " + e.message);
  process.exit(1);
});
