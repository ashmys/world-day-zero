const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await page.goto("http://127.0.0.1:8901/index.html");
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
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
    ];
    template_screen("normal");
    const go_btn = Array.from(document.querySelectorAll(".modewidebtns button")).find((b) => b.classList.contains("pri"));
    go_btn.click();
  });
  await page.waitForTimeout(1600);

  const setup_night = () => {
    const hero_ent = STATE.hero;
    STATE.day = 5;
    STATE.time.clock = 0;
    STATE.extra_objs[extra_obj_key(hero_ent.pos.x + 2, hero_ent.pos.y)] = "torch";
    obj_at_cache_bump();
    REN.zoom = 26;
    REN.free = 0;
    REN.follow();
  };

  await page.evaluate(() => {
    close_all_modals();
    if (typeof UI != "undefined" && UI.stack) UI.stack = [];
    const mask_el = elid("mask");
    if (mask_el) mask_el.innerHTML = "";
    setup_night_stage1();
    function setup_night_stage1() {}
  });

  await page.evaluate(setup_night);
  await page.evaluate(() => {
    close_all_modals();
    player_act("move", 1, 0);
  });
  await page.waitForTimeout(700);

  const state_in = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    const ts = REN.zoom;
    const dpr_l = REN.dpr * (REN.light_scale || 0.5);
    const sample = (wx, wy) => {
      const sx = Math.round(((wx + 0.5 - REN.cam.x) * ts + REN.vw / 2) * dpr_l);
      const sy = Math.round(((wy + 0.5 - REN.cam.y) * ts + REN.vh / 2) * dpr_l);
      if (sx < 2 || sy < 2 || sx >= REN.light.width - 2 || sy >= REN.light.height - 2) return -1;
      const img = REN.light_ctx.getImageData(sx - 1, sy - 1, 3, 3);
      let sum = 0;
      for (var idx = 0; idx < img.data.length; idx += 4) sum += img.data[idx + 3];
      return Math.round(sum / 9);
    };
    return {
      cap_w: REN.light_cap_w,
      zoom: REN.zoom,
      hero_a: sample(hero_ent.pos.x, hero_ent.pos.y),
      torch_a: sample(hero_ent.pos.x + 2, hero_ent.pos.y),
      veil: Math.round(night_dark() * 0.94 * 255),
    };
  });
  console.log("BEFORE zoomout (cap==tw expected):", JSON.stringify(state_in));

  await page.evaluate(() => {
    REN.zoom = 12;
    REN.follow();
    REN.draw();
  });
  await page.waitForTimeout(500);
  const state_out = await page.evaluate(() => ({ cap_w: REN.light_cap_w, zoom: REN.zoom }));
  console.log("AFTER zoomout:", JSON.stringify(state_out));

  await page.evaluate(() => {
    REN.zoom = 26;
    REN.follow();
    player_act("move", 0, 1);
  });
  await page.waitForTimeout(700);

  const state_back = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    const ts = REN.zoom;
    const dpr_l = REN.dpr * (REN.light_scale || 0.5);
    const sample = (wx, wy) => {
      const sx = Math.round(((wx + 0.5 - REN.cam.x) * ts + REN.vw / 2) * dpr_l);
      const sy = Math.round(((wy + 0.5 - REN.cam.y) * ts + REN.vh / 2) * dpr_l);
      if (sx < 2 || sy < 2 || sx >= REN.light.width - 2 || sy >= REN.light.height - 2) return -1;
      const img = REN.light_ctx.getImageData(sx - 1, sy - 1, 3, 3);
      let sum = 0;
      for (var idx = 0; idx < img.data.length; idx += 4) sum += img.data[idx + 3];
      return Math.round(sum / 9);
    };
    return {
      cap_w: REN.light_cap_w,
      zoom: REN.zoom,
      hero_a: sample(hero_ent.pos.x, hero_ent.pos.y),
      torch_a: sample(hero_ent.pos.x + 2, hero_ent.pos.y),
      veil: Math.round(night_dark() * 0.94 * 255),
    };
  });
  console.log("AFTER zoom back in (cap>tw expected broken):", JSON.stringify(state_back));
  await page.screenshot({ path: "/tmp/unknown-world-shots/v149_zoom_bug.png" });
  console.log("errors:", JSON.stringify(errors));
  await browser.close();
})();
