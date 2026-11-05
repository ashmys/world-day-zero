const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
  await page.goto("http://127.0.0.1:8901/index.html");
  await page.waitForTimeout(1000);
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
      seed: "v135-ui-1",
      dials: { mob: 1, loot: 1, danger: 1 },
      flavor: { fan: 2, grim: 2, sys: 2 },
    });
  });
  await page.waitForTimeout(600);
  const out = {};
  out.version = await page.evaluate(() => GAME_VERSION);

  out.container = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    hero_ent.bag.push({ id: uid(), kind: "use", name: "ui bread", feed: 10, price: 3, n: 2 });
    container_open(hero_ent.pos.x, hero_ent.pos.y, "ground");
    const body = document.querySelector(".contbody");
    const take_btns = body ? Array.from(body.querySelectorAll("button")).filter((b) => b.textContent == "Take").length : -1;
    const put_btns = body ? Array.from(body.querySelectorAll("button")).filter((b) => b.textContent == "Put").length : -1;
    const tags = body ? body.querySelectorAll(".qftags button").length : -1;
    const search = body ? !!body.querySelector("input[data-qf='cont']") : false;
    close_modal();
    return { modal_open: !!body, take_btns, put_btns, tags, search };
  });

  out.campfire = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    set_tile(hero_ent.pos.x + 1, hero_ent.pos.y, "c");
    fov();
    inspect_tile(hero_ent.pos.x + 1, hero_ent.pos.y);
    const btns = Array.from(document.querySelectorAll("#mask button")).map((b) => b.textContent);
    close_modal();
    return { has_open_items: btns.indexOf("Open campfire items") >= 0 };
  });

  out.cook_button = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    hero_ent.bag.push({ id: uid(), kind: "use", name: "ui raw chop", feed: 8, price: 3, raw: 1, n: 1 });
    const idx = hero_ent.bag.findIndex((it) => it.name == "ui raw chop");
    item_menu(idx);
    const acts = Array.from(document.querySelectorAll("#mask button")).map((b) => b.textContent);
    close_modal();
    return { has_cook: acts.indexOf("Cook it") >= 0 };
  });

  out.filters = await page.evaluate(() => {
    open_equip("inv");
    const body = document.getElementById("panelbody");
    const search = !!body.querySelector("input[data-qf='inv']");
    const tag_count = body.querySelectorAll(".qftags button").length;
    UI.qf.inv.tag = "food";
    panel();
    const body2 = document.getElementById("panelbody");
    const rows_after = body2.querySelectorAll(".invrow").length;
    UI.qf.inv.tag = "all";
    UI.qf.inv.q = "";
    close_modal();
    return { search, tag_count, rows_after };
  });

  out.expand = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    for (var add_i = 0; add_i < 20; add_i++)
      hero_ent.bag.push({ id: uid(), kind: "use", name: "filler " + add_i, feed: 3, price: 1, n: 1 });
    open_equip("inv");
    var body = document.getElementById("panelbody");
    var rows0 = body.querySelectorAll(".invrow").length;
    var more = Array.from(body.querySelectorAll("button")).find((b) => b.textContent.indexOf("Show more") == 0);
    if (more) more.click();
    var body2 = document.getElementById("panelbody");
    var rows1 = body2.querySelectorAll(".invrow").length;
    UI.qf.inv.tag = "all";
    UI.qf.inv.q = "";
    qpage_reset("inv");
    close_modal();
    return { rows0, rows1, grew: rows1 > rows0 };
  });

  out.shortcuts_grid = await page.evaluate(() => {
    shortcuts_modal();
    const grid = document.querySelector("#mask .shgrid");
    const cells = grid ? grid.querySelectorAll(".shcell").length : 0;
    close_modal();
    return { grid: !!grid, cells };
  });

  out.tree_grid = await page.evaluate(() => {
    open_skills("learn");
    const grids = document.querySelectorAll("#panelbody .treegrid");
    var cells = 0;
    grids.forEach((g) => (cells += g.querySelectorAll(".treecell").length));
    close_modal();
    return { grids: grids.length, cells };
  });

  out.sleep = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    WORLD.mobs = [];
    WORLD.npcs = WORLD.npcs.filter((n) => stance(n.fac, "player") >= 0);
    ix_dirty();
    hero_ent.feed = 95;
    hero_ent.hydr = 95;
    set_hp(calc_derived(hero_ent).hp_max);
    var t0 = STATE.turn;
    sleep_begin("camp");
    var chip = !!document.getElementById("sleepchip");
    var chip_txt = chip ? document.getElementById("sleepchip").textContent : "";
    for (var sl_i = 0; sl_i < 4 && STATE.sleep; sl_i++) sleep_step();
    var advanced = STATE.turn > t0;
    var wake_btn = document.querySelector("#sleepchip button");
    if (wake_btn) wake_btn.click();
    var awake = !STATE.sleep && !document.getElementById("sleepchip");
    return { began: !!chip, chip_txt, advanced, awake };
  });

  out.trade_filter = await page.evaluate(() => {
    var npc = WORLD.npcs.find((n) => n.role == "merch");
    if (!npc) {
      npc = gen_npc("merch", STATE.hero.pos.x + 2, STATE.hero.pos.y);
      npc.job = "merchant";
      delete npc.stock;
      npc_stock_fill(npc);
      npc.x = STATE.hero.pos.x + 1;
      npc.y = STATE.hero.pos.y;
      add_npc(npc);
    }
    trade_open(npc);
    const body = document.querySelector(".tradebody");
    const search = !!body.querySelector("input[data-qf='trade']");
    const tags = body.querySelectorAll(".qftags button").length;
    const pack_row = body.textContent.indexOf("pack") >= 0 || body.textContent.indexOf("rucksack") >= 0 || body.textContent.indexOf("Backpack") >= 0;
    close_modal();
    return { search, tags, pack_row };
  });

  out.perf = await page.evaluate(() => {
    return {
      perf_mode: SET.perf_mode,
      perf_level: SET.perf_level,
      quality: SET.quality,
      fx_cap: FX.cap,
      has_detect: typeof device_cap_detect == "function",
    };
  });

  out.door_default = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    var dx = hero_ent.pos.x + 2,
      dy = hero_ent.pos.y + 2;
    set_tile(dx, dy, "D");
    var closed0 = door_state_closed(dx, dy);
    door_set(dx, dy, false);
    move_player(0, 0);
    var px = hero_ent.pos.x,
      py = hero_ent.pos.y;
    hero_ent.pos = { x: dx, y: dy, z: 0 };
    hero_ent.pos = { x: dx + 1, y: dy, z: 0 };
    if (typeof door_close_behind == "function") door_close_behind(dx, dy);
    var closed_after = door_state_closed(dx, dy);
    fov();
    return { closed0, closed_after };
  });

  console.log("RESULTS " + JSON.stringify(out, null, 1));
  console.log(errors.length ? "UI ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
