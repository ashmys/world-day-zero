const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  const url = "http://127.0.0.1:8901/index.html";
  await page.goto(url);
  await page.waitForTimeout(1200);
  const boot = await page.evaluate(() => ({
    version: GAME_VERSION,
    menu: !!document.querySelector(".menu"),
    throttle: SET.throttle,
    mem_cap: SET.mem_cap_mb,
  }));
  console.log("boot:", JSON.stringify(boot));
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal",
      size: 3,
      permadeath: false,
      endless: false,
      npcs_on: true,
      origin: "reborn",
      cls: "sword",
      race: "human",
      seed: "v146-visual-1",
      dials: { mob: 1, loot: 1, danger: 1 },
      flavor: { fan: 2, grim: 2, sys: 2 },
    });
  });
  await page.waitForTimeout(800);
  const light_probe = await page.evaluate(() => {
    STATE.time.clock = 23;
    STATE.hero.torch_on = 0;
    REN.zoom = REN.zmin;
    REN.follow();
    REN.draw();
    const t0 = performance.now();
    for (let idx = 0; idx < 20; idx++) REN.draw_light(night_dark(), performance.now() + idx * 40);
    const far_ms = (performance.now() - t0) / 20;
    REN.zoom = 26;
    REN.draw();
    light_grid_at(Math.floor(REN.cam.x), Math.floor(REN.cam.y));
    const grid_n = LIGHT_GRID ? LIGHT_GRID.size : -1;
    const t1 = performance.now();
    for (let idx = 0; idx < 20; idx++) REN.draw_light(night_dark(), performance.now() + idx * 40);
    const near_ms = (performance.now() - t1) / 20;
    return { grid_n: grid_n, far_ms: Math.round(far_ms * 1000) / 1000, near_ms: Math.round(near_ms * 100) / 100, dark: Math.round(night_dark() * 100) / 100 };
  });
  console.log("light probe:", JSON.stringify(light_probe));
  const sec_probe = await page.evaluate(() => {
    REN.zoom = REN.sec_stop;
    REN.follow();
    const t0 = performance.now();
    for (let idx = 0; idx < 5; idx++) REN.draw();
    const dt = (performance.now() - t0) / 5;
    return { mode: REN.mode, draw_ms: Math.round(dt * 100) / 100, comp_w: SEC_COMP.cv ? SEC_COMP.cv.width : 0 };
  });
  console.log("sector view:", JSON.stringify(sec_probe));
  const inv_probe = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    hero_ent.bag = [];
    const use_it = gen_item(1, "use");
    hero_ent.bag.push(use_it);
    panel_sheet("equip");
    UI.inv_side = "inv";
    panel();
    const body = document.getElementById("panelbody");
    return {
      rows: body.querySelectorAll(".invrow").length,
      qarows: body.querySelectorAll(".qarow").length,
      qbtns: Array.from(body.querySelectorAll(".qarow .qa")).map((b) => b.textContent),
    };
  });
  console.log("inventory quick acts:", JSON.stringify(inv_probe));
  const ruin_probe = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    const rx = hero_ent.pos.x + 1,
      ry = hero_ent.pos.y;
    set_tile(rx, ry, "X");
    tap_action(rx, ry);
    const found = LOG.lines.some((l) => /Search result/.test(l.base || l.m || ""));
    return { searched: Object.keys(STATE.searched || {}).length, found: found };
  });
  console.log("ruin click loot:", JSON.stringify(ruin_probe));
  const ranged_probe = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    hero_ent.gear.hand_r = null;
    hero_ent.gear.hand_l = null;
    hero_ent.gear.hand_r = { id: uid(), kind: "weapon", name: "hunting bow", atk: 3, range: 5, ammo: "arrow", rar: 1, price: 12, tier: 1 };
    hero_ent.bag.push(gen_ammo("arrow", 10));
    for (let dx = 1; dx <= 30; dx++) set_tile(hero_ent.pos.x + dx, hero_ent.pos.y, "g");
    SET.act_react = "all";
    const foe = gen_mob(1, false);
    foe.fac = "bandit";
    foe.calm = 0;
    foe.x = hero_ent.pos.x + 9;
    foe.y = hero_ent.pos.y;
    add_mob(foe);
    const shot_logged = () => LOG.lines.some((l) => /shoots/.test(l.base || l.m || ""));
    tap_action(foe.x, foe.y);
    const planned = !!(MAP.walk && MAP.walk.then_shoot);
    for (let round = 0; round < 4 && !shot_logged() && foe.hp > 0; round++) {
      for (let idx = 0; idx < 80 && MAP.walk; idx++) walk_step();
      if (!MAP.walk && !shot_logged()) tap_action(foe.x, foe.y);
    }
    return {
      planned: planned,
      shot: shot_logged(),
      walk_done: !MAP.walk,
      dist_end: dist(hero_ent.pos.x, hero_ent.pos.y, foe.x, foe.y),
      foe_hp: foe.hp,
      hero_hp: hero_ent.hp,
    };
  });
  console.log("ranged approach:", JSON.stringify(ranged_probe));
  await page.evaluate(() => {
    close_all_modals();
    REN.zoom = REN.sec_stop;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/unknown-world-shots/v146_sector.png" });
  await page.evaluate(() => {
    close_all_modals();
    REN.zoom = 24;
    STATE.time.clock = 23;
    REN.follow();
    REN.draw();
    REN.draw_light(night_dark(), performance.now());
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/unknown-world-shots/v146_night.png" });
  console.log("errors:", errors.length ? errors.slice(0, 5) : "none");
  await browser.close();
  const ok =
    boot.menu &&
    boot.version == "1.46.0" &&
    boot.throttle === true &&
    light_probe.grid_n > 0 &&
    light_probe.far_ms < 5 &&
    light_probe.near_ms < 25 &&
    sec_probe.mode == "sector" &&
    inv_probe.qarows >= 1 &&
    inv_probe.qbtns.indexOf("Drop 1") >= 0 &&
    ruin_probe.found &&
    ranged_probe.planned &&
    ranged_probe.shot &&
    errors.length == 0;
  console.log(ok ? "V146 CHECK OK" : "V146 CHECK FAIL");
  process.exit(ok ? 0 : 1);
})().catch((ev) => {
  console.error("V146 ERROR", ev.message);
  process.exit(1);
});
