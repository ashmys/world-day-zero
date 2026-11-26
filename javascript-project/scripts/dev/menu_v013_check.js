const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const OUT = path.join(ROOT, "build", "v013_check");
const PORT = 8979;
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
  const errors = [];
  const fail = [];
  const ok = (cond, msg) => { if (cond) console.log("ok  - " + msg); else { console.log("FAIL- " + msg); fail.push(msg); } };

  const page = await browser.newPage({ viewport: { width: 820, height: 380 } });
  page.on("pageerror", (err_ev) => errors.push("pageerror: " + err_ev.message));
  await page.goto("http://127.0.0.1:" + PORT + "/index.html");
  await page.waitForFunction(() => typeof window.mods_load == "function", null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    var bt = document.getElementById("boot");
    if (bt) { bt.classList.add("off"); bt.classList.add("hide"); }
  });
  await page.waitForTimeout(400);

  const menu = await page.evaluate(() => {
    var out = {};
    var mn = document.querySelector(".menu");
    out.menu_present = !!mn;
    if (mn) {
      var menu_r = mn.getBoundingClientRect();
      out.menu_rect = { x: Math.round(menu_r.x), y: Math.round(menu_r.y), w: Math.round(menu_r.width), h: Math.round(menu_r.height) };
      out.h1_left = Math.round(mn.querySelector("h1").getBoundingClientRect().x);
      out.stack_dir = getComputedStyle(mn.querySelector(".stack")).flexDirection;
      out.stack_children = mn.querySelectorAll(".stack button").length;
      out.ver_text = mn.querySelector(".ver") ? mn.querySelector(".ver").textContent : "";
      out.ver_bottom = mn.querySelector(".ver") ? Math.round(mn.querySelector(".ver").getBoundingClientRect().bottom) : 0;
      out.ver_right = mn.querySelector(".ver") ? Math.round(mn.querySelector(".ver").getBoundingClientRect().right) : 0;
      var dsc = mn.querySelector(".discordbtn");
      out.discord = !!dsc;
      if (dsc) {
        var dr = dsc.getBoundingClientRect();
        out.discord_above_ver = dr.bottom <= (mn.querySelector(".ver").getBoundingClientRect().top + 2);
        out.discord_title = dsc.title;
      }
    }
    out.sim_cv = !!document.querySelector("canvas.menusim");
    out.sim_size_ok = false;
    if (document.querySelector("canvas.menusim")) {
      var cv2 = document.querySelector("canvas.menusim");
      out.sim_size_ok = cv2.width >= window.innerWidth - 2 && cv2.height >= window.innerHeight - 2;
    }
    out.sim_turns = typeof MENU_SIM !== "undefined" ? MENU_SIM.turn : -1;
    out.sim_ents = typeof MENU_SIM !== "undefined" ? MENU_SIM.ents.length : -1;
    out.acc = getComputedStyle(document.documentElement).getPropertyValue("--acc").trim();
    return out;
  });
  console.log("menu:", JSON.stringify(menu));
  ok(menu.menu_present, "menu renders");
  ok(menu.menu_rect && menu.menu_rect.w >= 818 && menu.menu_rect.h >= 378, "menu fills the landscape viewport");
  ok(menu.h1_left <= 60, "title sits top-left");
  ok(menu.stack_dir === "column" && menu.stack_children >= 8, "menu buttons stack vertically below the title");
  ok(menu.ver_text == "v0.1.3" && menu.ver_bottom >= 366 && menu.ver_right >= 800, "version v0.1.3 sits bottom-right");
  ok(menu.discord && menu.discord_above_ver && menu.discord_title.indexOf("discord.gg/NKBkgNWGG") >= 0, "discord button sits above the version with the invite");
  ok(menu.sim_cv && menu.sim_size_ok, "menu sim canvas covers the screen");
  ok(menu.sim_ents >= 5, "menu sim spawned a cast (" + menu.sim_ents + ")");
  ok(menu.acc === "#3f6fb5", "dark blue accent is the default (--acc " + menu.acc + ")");
  await page.waitForTimeout(1300);
  const turns_after = await page.evaluate(() => MENU_SIM.turn);
  ok(turns_after >= 1, "menu sim ticks 1s per turn (" + turns_after + ")");
  await page.screenshot({ path: path.join(OUT, "01-menu-sim.png") });

  await page.evaluate(() => { window.open = function (u) { window.__open_url = u; }; });
  await page.click(".discordbtn");
  const opened = await page.evaluate(() => window.__open_url || "");
  ok(opened == "https://discord.gg/NKBkgNWGG", "discord button opens the invite link");

  await page.evaluate(() => { new_run_screen(); });
  await page.waitForTimeout(350);
  const picker = await page.evaluate(() => {
    var out = {};
    var box = document.querySelector(".create.modewide");
    if (box) {
      var box_r = box.getBoundingClientRect();
      out.full = box_r.width >= window.innerWidth - 2 && box_r.height >= window.innerHeight - 2;
      out.bar_below = window.getComputedStyle(box).paddingBottom;
    }
    out.sel_card = document.querySelector(".modecard.sel .mcname");
    out.sel_name = out.sel_card ? out.sel_card.textContent : "";
    var begin = Array.prototype.find.call(document.querySelectorAll(".modewidebtns button"), (b) => b.firstChild && /Begin/.test(b.textContent));
    out.begin_visible = !!begin && !begin.classList.contains("hide");
    out.begin_text = begin ? begin.textContent.trim() : "";
    var nav_r = document.querySelector(".modewidebtns").getBoundingClientRect();
    out.nav_style = getComputedStyle(document.querySelector(".modewidebtns")).backgroundColor;
    out.nav_box = { w: Math.round(nav_r.width), h: Math.round(nav_r.height), bottom: Math.round(nav_r.bottom) };
    return out;
  });
  console.log("picker:", JSON.stringify(picker));
  ok(picker.full, "mode picker uses the full landscape screen (no black bar)");
  ok(picker.sel_name == "Easy", "easy journey preselected (" + picker.sel_name + ")");
  ok(picker.begin_visible && picker.begin_text.indexOf("Begin: Easy") == 0, "Begin button visible with the preselected mode");
  ok(picker.nav_style.indexOf("rgba(0, 0, 0, 0)") == 0 || picker.nav_style === "transparent", "floating nav bar is transparent (no black bar)");
  await page.screenshot({ path: path.join(OUT, "02-picker.png") });

  await page.evaluate(() => {
    if (!Array.isArray(SET.templates)) SET.templates = [];
    if (!SET.templates.length) SET.templates.push({ id: "tpl_probe1", name: "Probe Hero", sex: "male", age: 30, body: 1, icon: "comp", cls: "sword", race: "human", org: "reborn", pts: { str: 2, agi: 0, int: 0, vit: 2, luk: 1 }, skills: [] });
    template_screen("easy");
  });
  await page.waitForTimeout(300);
  const chooser = await page.evaluate(() => {
    var out = {};
    out.sel_name = (document.querySelector(".modecard.sel .mcname") || {}).textContent || "";
    var cards = document.querySelectorAll(".modecard");
    out.cards = cards.length;
    if (cards[1]) { cards[1].click(); }
    out.sel_after_click = (document.querySelector(".modecard.sel .mcname") || {}).textContent || "";
    out.still_chooser = !!document.querySelector(".create.modewide") && document.querySelector(".create.modewide h1").textContent.indexOf("CHARACTER") >= 0;
    var begin = Array.prototype.find.call(document.querySelectorAll(".modewidebtns button"), (b) => b.firstChild && /Begin/.test(b.textContent));
    out.begin_text = begin ? begin.textContent.trim() : "";
    return out;
  });
  console.log("chooser:", JSON.stringify(chooser));
  ok(chooser.sel_name == "New character", "new character card selected by default");
  ok(chooser.still_chooser, "clicking a template card does not navigate away");
  ok(chooser.sel_after_click != "New character", "clicking a template card selects it (" + chooser.sel_after_click + ")");
  ok(chooser.begin_text.indexOf("Begin:") == 0, "begin label follows the selection (" + chooser.begin_text + ")");
  await page.screenshot({ path: path.join(OUT, "03-chooser.png") });

  await page.evaluate(() => { create_screen("easy"); });
  await page.waitForTimeout(300);
  const wizard = await page.evaluate(() => {
    var out = {};
    var box = document.querySelector(".create2");
    if (box) {
      var wiz_r = box.getBoundingClientRect();
      out.full = wiz_r.width >= window.innerWidth - 2 && wiz_r.height >= window.innerHeight - 2;
    }
    out.steps_under_title = true;
    var h1b = document.querySelector(".create2 h1").getBoundingClientRect();
    var stb = document.querySelector(".create2 .cresteps").getBoundingClientRect();
    out.steps_under_title = stb.top >= h1b.bottom - 2;
    out.chips_flat = Math.round(document.querySelector(".create2 .crestep").getBoundingClientRect().height) < 40;
    return out;
  });
  console.log("wizard:", JSON.stringify(wizard));
  ok(wizard.full, "character wizard uses the full landscape screen");
  ok(wizard.steps_under_title, "step chips sit under the title");
  await page.screenshot({ path: path.join(OUT, "04-wizard-identity.png") });

  const blood = await page.evaluate(() => {
    Array.prototype.forEach.call(document.querySelectorAll(".crestep"), () => {});
    var next_btn = document.querySelector(".create2 .crenav .pri");
    next_btn.click();
    var out = {};
    out.race_icons = document.querySelectorAll(".create2 .cgrid2 .card .ce canvas").length;
    out.race_cards = document.querySelectorAll(".create2 .cgrid2 .card").length;
    return out;
  });
  console.log("blood:", JSON.stringify(blood));
  ok(blood.race_icons >= 15, "race and origin cards render icons (" + blood.race_icons + " in " + blood.race_cards + " cards)");
  await page.screenshot({ path: path.join(OUT, "05-blood.png") });

  const skills = await page.evaluate(() => {
    var next_btn = document.querySelector(".create2 .crenav .pri");
    next_btn.click();
    next_btn = document.querySelector(".create2 .crenav .pri");
    next_btn.click();
    next_btn = document.querySelector(".create2 .crenav .pri");
    next_btn.click();
    var out = {};
    var grids = document.querySelectorAll(".create2 .collap .treegrid");
    out.grids = grids.length;
    out.cols = grids.length ? getComputedStyle(grids[0]).gridTemplateColumns.split(" ").length : 0;
    out.skill_icons = document.querySelectorAll(".create2 .collap .treegrid .treecell .row canvas").length;
    out.cells = document.querySelectorAll(".create2 .collap .treegrid .treecell").length;
    return out;
  });
  console.log("skills:", JSON.stringify(skills));
  ok(skills.grids >= 3 && skills.cols == 3, "skill groups render in 3 columns like the main panel");
  ok(skills.skill_icons >= 20, "skill rows carry real skill icons (" + skills.skill_icons + " in " + skills.cells + " rows)");
  await page.screenshot({ path: path.join(OUT, "06-skills-step.png") });

  const review = await page.evaluate(() => {
    var next_btn = document.querySelector(".create2 .crenav .pri");
    next_btn.click();
    next_btn = document.querySelector(".create2 .crenav .pri");
    next_btn.click();
    var txt = document.querySelector(".create2 .crebody").textContent;
    return {
      gender_line: txt.indexOf("Gender:") >= 0,
      no_sex_word: txt.indexOf("Sex:") < 0,
      active_tag: txt.indexOf("ACTIVE") >= 0,
    };
  });
  console.log("review:", JSON.stringify(review));
  ok(review.gender_line && review.no_sex_word, "review reads Gender, never Sex");
  await page.screenshot({ path: path.join(OUT, "07-review.png") });

  await page.evaluate(() => {
    start_run({ mode: "easy", size: 3, permadeath: false, endless: false, npcs_on: true, origin: "reborn", cls: "sword", race: "human", seed: "v012-visual", dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 } });
    ["topbar", "logbar", "boot"].forEach((id) => { var elm = document.getElementById(id); if (elm) elm.classList.add("hide"); });
    close_all_modals();
    REN.draw();
  });
  await page.waitForTimeout(700);
  const world = await page.evaluate(() => {
    var out = {};
    out.sim_stopped = typeof MENU_SIM !== "undefined" ? !MENU_SIM.on && !MENU_SIM.timer : false;
    out.no_sim_cv = !document.querySelector("canvas.menusim");
    out.zoom = REN.zoom;
    out.tile_dark_gone = SET.tile_dark === undefined;
    out.ring_neutral = stance_ring("wanderer").col;
    var cv = document.getElementById("map");
    var c2 = cv.getContext("2d");
    var cv_w = cv.width;
    var img = c2.getImageData(Math.round(cv_w / 2) - 40, Math.round(cv.height / 2) - 40, 80, 80).data;
    var dark = 0, total = 80 * 80;
    for (var idx = 3; idx < img.length; idx += 4) {
      var pix_r = img[idx - 3], pix_g = img[idx - 2], pix_b = img[idx - 1];
      if (pix_r + pix_g + pix_b < 120) dark++;
    }
    out.dark_ratio = Math.round((dark / total) * 100) / 100;
    return out;
  });
  console.log("world:", JSON.stringify(world));
  ok(world.sim_stopped && world.no_sim_cv, "entering the game tears down the menu sim");
  ok(world.tile_dark_gone, "tile darkness setting is gone");
  ok(world.ring_neutral === "#e8ecf2", "neutral entities outline white");
  ok(world.dark_ratio < 0.6, "the world view paints its full tile colors again (dark ratio " + world.dark_ratio + ")");
  await page.screenshot({ path: path.join(OUT, "08-game.png") });

  await page.evaluate(() => { open_skills("learn"); });
  await page.waitForTimeout(250);
  const learn = await page.evaluate(() => {
    var out = {};
    out.collapse_heads = document.querySelectorAll("#mask .colhead").length;
    var first = document.querySelector("#mask .colhead");
    if (first) first.click();
    return out;
  });
  await page.waitForTimeout(250);
  learn.toggled_hidden = await page.evaluate(() => {
    var body = document.querySelector("#mask .colhead");
    var bx = body ? body.nextElementSibling : null;
    var open_heads = document.querySelectorAll("#mask .colhead.on").length;
    return { hidden: bx ? bx.classList.contains("hide") : false, open_heads: open_heads };
  });
  learn.hidden = learn.toggled_hidden.hidden;
  learn.open_heads = learn.toggled_hidden.open_heads;
  console.log("learn:", JSON.stringify(learn));
  ok(learn.collapse_heads >= 4, "learn tree categories are collapsible (" + learn.collapse_heads + " heads)");
  ok(learn.hidden, "clicking a category header collapses it");
  await page.screenshot({ path: path.join(OUT, "09-learn.png") });

  fs.writeFileSync(path.join(OUT, "verdict.json"), JSON.stringify({ fail: fail, errors: errors.slice(0, 10) }, null, 2));
  console.log(fail.length ? "FAILURES: " + fail.length : "ALL PROBE CHECKS PASSED", errors.length ? "errors: " + errors.slice(0, 4).join(" | ") : "");
  await browser.close();
  server.close();
  if (fail.length || errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
