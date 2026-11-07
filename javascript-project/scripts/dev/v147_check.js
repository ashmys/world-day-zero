const { chromium } = require("playwright");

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
  }));
  console.log("boot:", JSON.stringify(boot));
  const tpl_probe = await page.evaluate(() => {
    SET.templates = [
      {
        id: "tpl_a",
        name: "Alpha",
        sex: "male",
        age: 30,
        body: 1,
        icon: "comp",
        cls: "sword",
        race: "human",
        org: "reborn",
        pts: { str: 5, agi: 0, int: 0, vit: 0, luk: 0 },
        skills: [],
      },
      {
        id: "tpl_b",
        name: "Beta",
        sex: "female",
        age: 22,
        body: 2,
        icon: "hood",
        cls: "scout",
        race: "human",
        org: "reborn",
        pts: { str: 0, agi: 5, int: 0, vit: 0, luk: 0 },
        skills: [],
      },
    ];
    template_screen("normal");
    const cards = Array.from(document.querySelectorAll(".tplcard"));
    const sel_card = document.querySelector(".tplcard.sel");
    const btns = Array.from(document.querySelectorAll(".modewidebtns button"));
    const go_btn = btns.find((b) => b.classList.contains("pri"));
    const edit_links = document.querySelectorAll(".tpled").length;
    return {
      cards: cards.length,
      first_sel: !!sel_card && sel_card.textContent.indexOf("Alpha") >= 0,
      go_txt: go_btn ? go_btn.textContent : "",
      edit_links: edit_links,
    };
  });
  console.log("template screen:", JSON.stringify(tpl_probe));
  await page.evaluate(() => {
    const go_btn = Array.from(document.querySelectorAll(".modewidebtns button")).find((b) =>
      b.classList.contains("pri"),
    );
    go_btn.click();
  });
  await page.waitForTimeout(1600);
  const run_probe = await page.evaluate(() => ({
    phase: STATE.phase,
    name: STATE.hero ? STATE.hero.name : "",
    mode: STATE.mode,
  }));
  console.log("template run:", JSON.stringify(run_probe));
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
    REN.follow();
    REN.draw();
    light_grid_at(Math.floor(REN.cam.x), Math.floor(REN.cam.y));
    const grid_n = LIGHT_N;
    const t1 = performance.now();
    for (let idx = 0; idx < 20; idx++) REN.draw_light(night_dark(), performance.now() + idx * 40);
    const near_ms = (performance.now() - t1) / 20;
    const grad = REN.light_ctx.getImageData(0, Math.floor(REN.light.height / 2), REN.light.width, 1).data;
    let max_step = 0;
    let lo = 255;
    let hi = 0;
    for (let px = 4; px < grad.length; px += 4) {
      const step = Math.abs(grad[px] - grad[px - 4]);
      if (step > max_step) max_step = step;
      if (grad[px] < lo) lo = grad[px];
      if (grad[px] > hi) hi = grad[px];
    }
    return {
      grid_n: grid_n,
      far_ms: Math.round(far_ms * 1000) / 1000,
      near_ms: Math.round(near_ms * 100) / 100,
      dark: Math.round(night_dark() * 100) / 100,
      max_step: max_step,
      lo: lo,
      hi: hi,
      cap_w: REN.light_cap_w,
      scr_alive: !!REN.light_scr,
    };
  });
  console.log("light probe:", JSON.stringify(light_probe));
  const zoom_probe = await page.evaluate(() => {
    REN.zoom_at(0.5, 620, 300);
    REN.follow();
    REN.draw();
    const mouse_focus_sync = REN.light_cam ? REN.light_cam.zoom == REN.zoom : false;
    const mx = REN.light_cam ? Math.round(REN.light_cam.x * 100) / 100 : 0;
    const cx = Math.round(REN.cam.x * 100) / 100;
    REN.zoom_tween(1.8);
    REN.follow();
    REN.draw();
    const center_sync = REN.light_cam ? REN.light_cam.zoom == REN.zoom : false;
    REN.zoom_snap();
    return { mouse_focus_sync: mouse_focus_sync, cam_match: mx == cx, center_sync: center_sync };
  });
  console.log("zoom focus sync:", JSON.stringify(zoom_probe));
  const inv_probe = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    hero_ent.bag = [];
    hero_ent.bag.push(gen_item(1, "use"));
    hero_ent.bag.push(gen_ammo("arrow", 7));
    hero_ent.bag.push(gen_mat("stone block", 3));
    panel_sheet("equip");
    UI.inv_side = "inv";
    panel();
    const body = document.getElementById("panelbody");
    const rows = Array.from(body.querySelectorAll(".invrow:not(.coinrow)"));
    const detail = rows.map((row) => {
      const line = row.querySelector(".invline");
      const acts = row.querySelector(".qarow");
      const last_ok = !!acts && line && line.lastElementChild === acts;
      const btns = acts ? Array.from(acts.querySelectorAll(".qa")).map((b) => b.textContent) : [];
      const in_line = !!acts && !!acts.closest(".invline");
      return { btns: btns, inline: in_line, rightmost: last_ok };
    });
    return { rows: rows.length, detail: detail };
  });
  console.log("inventory quick acts:", JSON.stringify(inv_probe));
  await page.evaluate(() => {
    close_all_modals();
    REN.zoom = 24;
    STATE.time.clock = 23;
    REN.follow();
    REN.draw();
    REN.draw_light(night_dark(), performance.now());
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: "/tmp/unknown-world-shots/v147_night.png" });
  await page.evaluate(() => {
    panel_sheet("equip");
    UI.inv_side = "inv";
    panel();
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/unknown-world-shots/v147_inventory.png" });
  console.log("errors:", errors.length ? errors.slice(0, 5) : "none");
  await browser.close();
  const ok =
    boot.menu &&
    boot.version == "1.47.0" &&
    tpl_probe.cards == 2 &&
    tpl_probe.first_sel &&
    tpl_probe.go_txt == "Begin: Alpha" &&
    tpl_probe.edit_links == 2 &&
    run_probe.phase == "play" &&
    run_probe.name == "Alpha" &&
    light_probe.grid_n > 0 &&
    light_probe.far_ms < 5 &&
    light_probe.near_ms < 25 &&
    light_probe.max_step < 25 &&
    light_probe.hi > light_probe.lo &&
    zoom_probe.mouse_focus_sync &&
    zoom_probe.cam_match &&
    zoom_probe.center_sync &&
    inv_probe.rows == 3 &&
    inv_probe.detail.every((row) => row.inline && row.rightmost) &&
    inv_probe.detail.every((row) => row.btns.indexOf("Info") < 0) &&
    inv_probe.detail.filter((row) => row.btns.join("|") == "Use|Apply to...|Drop 1").length == 1 &&
    inv_probe.detail.filter((row) => row.btns.join("|") == "Drop 1").length == 2 &&
    errors.length == 0;
  console.log(ok ? "V147 CHECK OK" : "V147 CHECK FAIL");
  process.exit(ok ? 0 : 1);
})().catch((ev) => {
  console.error("V147 ERROR", ev.message);
  process.exit(1);
});
