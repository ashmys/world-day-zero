const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  page.on("console", (msg) => {
    if (msg.type() == "error") errors.push("console: " + msg.text());
  });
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
  const boot_state = await page.evaluate(() => ({
    phase: STATE.phase,
    version: GAME_VERSION,
    hero: STATE.hero ? STATE.hero.name : "",
  }));
  console.log("boot:", JSON.stringify(boot_state));

  await page.evaluate(() => {
    close_all_modals();
    if (typeof UI != "undefined" && UI.stack) UI.stack = [];
    const mask_el = elid("mask");
    if (mask_el) mask_el.innerHTML = "";
    const hero_ent = STATE.hero;
    const hx = hero_ent.pos.x;
    const hy = hero_ent.pos.y;
    for (var dy = -4; dy <= 4; dy++)
      for (var dx = -4; dx <= 4; dx++) {
        var tile_ch = tile_at(hx + dx, hy + dy);
        if (tile_ch == "~" || tile_ch == "#" || tile_ch == "T" || tile_ch == "M" || tile_ch == "H" || tile_ch == "b") set_tile(hx + dx, hy + dy, ".");
      }
    STATE.extra_objs[extra_obj_key(hx + 3, hy)] = "torch";
    obj_at_cache_bump();
    set_tile(hx - 2, hy + 2, "c");
    STATE.day = 5;
    STATE.time.clock = 0;
    REN.zoom = 26;
    REN.free = 0;
    REN.follow();
    player_act("move", 1, 0);
  });
  await page.waitForTimeout(900);

  const light_sampler = () => {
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
    const veil = Math.round(night_dark() * 0.94 * 255);
    return {
      veil: veil,
      hero_a: sample(hero_ent.pos.x, hero_ent.pos.y),
      torch_a: sample(hero_ent.pos.x + 3, hero_ent.pos.y),
      campfire_a: sample(hero_ent.pos.x - 2, hero_ent.pos.y + 2),
      cap_w: REN.light_cap_w,
      zoom: Math.round(REN.zoom),
    };
  };
  const before_cycle = await page.evaluate(light_sampler);
  console.log("light before zoom cycle:", JSON.stringify(before_cycle));

  await page.evaluate(() => {
    REN.zoom = 12;
    REN.draw();
  });
  await page.waitForTimeout(400);
  const cap_grown = await page.evaluate(() => ({ cap_w: REN.light_cap_w, zoom: Math.round(REN.zoom) }));
  await page.evaluate(() => {
    REN.zoom = 26;
    REN.follow();
    player_act("move", 0, 1);
  });
  await page.waitForTimeout(900);
  const after_cycle = await page.evaluate(light_sampler);
  console.log("cap after zoom out:", JSON.stringify(cap_grown));
  console.log("light after zoom cycle:", JSON.stringify(after_cycle));
  await page.screenshot({ path: "/tmp/unknown-world-shots/v149_night_after_zoom.png" });

  const chop_result = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    const hx = hero_ent.pos.x;
    const hy = hero_ent.pos.y;
    set_tile(hx + 1, hy, "E");
    DATA.tile_work.E.hp = 30;
    obj_at_cache_bump();
    fov();
    REN.tiles_dirty(null);
    hero_ent.gear.hand_r = { id: uid(), kind: "tool", name: "axe", tool: "chop", tier: 1, price: 12 };
    REN.draw();
    return { tree: tile_at(hx + 1, hy), hero: hx + "," + hy };
  });
  console.log("chop setup:", JSON.stringify(chop_result));
  await page.evaluate(() => {
    const hero_ent = STATE.hero;
    work_tile(hero_ent.pos.x + 1, hero_ent.pos.y);
  });
  await page.waitForTimeout(130);
  const mid_swing = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    const off = ent_lunge_off(hero_ent, hero_ent.pos.x, hero_ent.pos.y);
    const reach_cap = off ? Math.max(Math.abs(off.x), Math.abs(off.y)) : 0;
    return {
      off: off ? { x: Math.round(off.x * 100) / 100, y: Math.round(off.y * 100) / 100 } : null,
      reach_cap: Math.round(reach_cap * 100) / 100,
      turn: STATE.turn,
    };
  });
  console.log("mid swing offset:", JSON.stringify(mid_swing));
  await page.screenshot({ path: "/tmp/unknown-world-shots/v149_chop_mid.png" });
  await page.waitForTimeout(500);
  const after_swing = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    return {
      lunge_active: !!ent_lunge_off(hero_ent, hero_ent.pos.x, hero_ent.pos.y),
      tree_hp_left: Math.max(0, 30 - ((WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(hero_ent.pos.x + 1, hero_ent.pos.y)]) || 0)),
      pos: hero_ent.pos.x + "," + hero_ent.pos.y,
    };
  });
  console.log("after swing:", JSON.stringify(after_swing));

  const view_probe = await page.evaluate(() => {
    SET.view_rad = 14;
    REN.zoom = 10;
    REN.draw();
    const vr = view_range();
    const hero_ent = STATE.hero;
    var far = 0;
    VIS.forEach(function (v_flag, v_key) {
      var cut = v_key.indexOf(",");
      var vx = +v_key.slice(0, cut);
      var vy = +v_key.slice(cut + 1);
      var cheb = Math.max(Math.abs(vx - hero_ent.pos.x), Math.abs(vy - hero_ent.pos.y));
      if (cheb > far) far = cheb;
    });
    return { view_range: vr, vis_reach: far, zoom: Math.round(REN.zoom), vw: REN.vw, vh: REN.vh };
  });
  console.log("zoomed out view:", JSON.stringify(view_probe));
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/unknown-world-shots/v149_zoomed_out_view.png" });

  const checks = [
    ["carve present before zoom cycle", before_cycle.veil > 60 && before_cycle.hero_a < before_cycle.veil * 0.9 && before_cycle.torch_a < before_cycle.veil * 0.9],
    ["cap grew on zoom out", cap_grown.cap_w > 40],
    ["carve survives zoom round trip", after_cycle.hero_a < after_cycle.veil * 0.9 && after_cycle.torch_a < after_cycle.veil * 0.9],
    ["mid swing offset within 0.15 tiles", mid_swing.reach_cap <= 0.15 && mid_swing.turn > 0],
    ["lunge settles after the swing", !after_swing.lunge_active],
    ["tree survived the first hit for a real multi-hit swing", after_swing.tree_hp_left > 0],
    ["zoomed out view reaches the screen edge", view_probe.view_range >= 30 && view_probe.vis_reach >= 24],
    ["no page errors", errors.length == 0],
  ];
  var failed = 0;
  checks.forEach((chk) => {
    if (!chk[1]) failed++;
    console.log((chk[1] ? "OK  " : "FAIL") + " " + chk[0]);
  });
  console.log(failed == 0 ? "V149 CHECK OK" : "V149 CHECK FAILED: " + failed);
  await browser.close();
  process.exit(failed == 0 ? 0 : 1);
})();
