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
  }));
  console.log("boot:", JSON.stringify(boot));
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
  const run_probe = await page.evaluate(() => ({
    phase: STATE.phase,
    name: STATE.hero ? STATE.hero.name : "",
  }));
  console.log("template run:", JSON.stringify(run_probe));

  const night_setup = await page.evaluate(() => {
    close_all_modals();
    if (typeof UI != "undefined" && UI.stack) UI.stack = [];
    const mask_el = elid("mask");
    if (mask_el) mask_el.innerHTML = "";
    STATE.day = 5;
    STATE.time.clock = 0;
    const hero_ent = STATE.hero;
    hero_ent.bag.push({ id: uid(), kind: "use", name: "torch", tier: 1, torch: 1, price: 4 });
    hero_ent.torch_on = 1;
    REN.zoom = 26;
    REN.follow();
    fov();
    fog_touch();
    light_grid_reset();
    ensure_area(hero_ent.pos.x + 16, hero_ent.pos.y);
    REN.draw();
    return { dark: Math.round(night_dark() * 100) / 100, pos: { x: hero_ent.pos.x, y: hero_ent.pos.y } };
  });
  console.log("night setup:", JSON.stringify(night_setup));
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    REN.draw();
    REN.draw_light(night_dark(), performance.now());
  });
  await page.screenshot({ path: "/tmp/unknown-world-shots/v148_night_torch.png" });

  const light_probe = await page.evaluate(() => {
    REN.draw();
    REN.draw_light(night_dark(), performance.now());
    const hero_ent = STATE.hero;
    const ts = REN.zoom;
    const vw = REN.vw;
    const vh = REN.vh;
    const base_alpha = Math.round(night_dark() * 0.94 * 255);
    function tile_alpha(wx, wy) {
      const sx = Math.round((wx - REN.cam.x) * ts + vw / 2) * (REN.light.width / vw);
      const sy = Math.round((wy - REN.cam.y) * ts + vh / 2) * (REN.light.height / vh);
      if (sx < 0 || sy < 0 || sx >= REN.light.width || sy >= REN.light.height) return -1;
      const px_data = REN.light_ctx.getImageData(sx, sy, 1, 1).data;
      return px_data[3];
    }
    function tile_seen(wx, wy) {
      const ck = WORLD.chunks[chunk_key(chunk_of_x(wx), chunk_of_x(wy))];
      return !!(WORLD.all_seen || (ck && ck.seen[(wy - ck.cy * CS) * CS + (wx - ck.cx * CS)]));
    }
    const row = [];
    const row_seen = [];
    for (let dx = -13; dx <= 13; dx++) {
      row.push(tile_alpha(hero_ent.pos.x + dx, hero_ent.pos.y));
      row_seen.push(tile_seen(hero_ent.pos.x + dx, hero_ent.pos.y));
    }
    let max_step = 0;
    for (let ri = 1; ri < row.length; ri++) {
      if (!row_seen[ri] || !row_seen[ri - 1]) continue;
      const a0 = row[ri - 1] < 0 ? 0 : row[ri - 1];
      const a1 = row[ri] < 0 ? 0 : row[ri];
      const st = Math.abs(a1 - a0);
      if (st > max_step) max_step = st;
    }
    const visible_lit = row.filter((a) => a >= 0 && a < base_alpha - 20).length;
    const seen_col = [];
    for (let dx = 7; dx <= 13; dx++) {
      const wx = hero_ent.pos.x + dx;
      const wy = hero_ent.pos.y;
      seen_col.push({ dx: dx, seen: tile_seen(wx, wy), alpha: tile_alpha(wx, wy) });
    }
    const cap_w = REN.light_cap_w;
    const cap_h = REN.light_cap_h;
    const tx0 = Math.floor(REN.cam.x - vw / (2 * ts)) - 2;
    const ty0 = Math.floor(REN.cam.y - vh / (2 * ts)) - 2;
    const tw = Math.ceil(REN.cam.x + vw / (2 * ts)) + 2 - tx0 + 1;
    const th = Math.ceil(REN.cam.y + vh / (2 * ts)) + 2 - ty0 + 1;
    let stale_out = 0;
    for (let cy = 0; cy < Math.min(th, cap_h); cy++)
      for (let cx = tw; cx < cap_w; cx++) {
        if (REN.light_img.data[(cy * cap_w + cx) * 4 + 3] != 0) stale_out++;
      }
    return {
      base_alpha: base_alpha,
      max_step: max_step,
      visible_lit: visible_lit,
      seen_col: seen_col,
      stale_out: stale_out,
      cap_w: cap_w,
      tw: tw,
      row: row,
      row_seen: row_seen,
      light_w: REN.light.width,
      light_h: REN.light.height,
    };
  });
  console.log("light probe:", JSON.stringify(light_probe));
  await page.evaluate(() => {
    const hero_ent = STATE.hero;
    hero_ent.torch_on = 0;
    light_grid_reset();
    REN.draw();
    REN.draw_light(night_dark(), performance.now());
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/unknown-world-shots/v148_night_dark.png" });

  const lunge_probe = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    ent_lunge_start(hero_ent, hero_ent.pos.x, hero_ent.pos.y, hero_ent.pos.x + 1, hero_ent.pos.y, 900);
    const rec = LUNGE.anim.get(hero_ent);
    const capped = rec ? rec.dur : null;
    ent_lunge_cancel(hero_ent);
    const gone = !LUNGE.anim.get(hero_ent);
    ent_lunge_start(hero_ent, hero_ent.pos.x, hero_ent.pos.y, hero_ent.pos.x + 1, hero_ent.pos.y, 200);
    const rec2 = LUNGE.anim.get(hero_ent);
    const kept = rec2 ? rec2.dur : null;
    ent_mov_start(hero_ent, hero_ent.pos.x + 1, hero_ent.pos.y);
    const moved_gone = !LUNGE.anim.get(hero_ent);
    ent_mov_start(hero_ent, hero_ent.pos.x, hero_ent.pos.y);
    return { capped: capped, gone: gone, kept: kept, moved_gone: moved_gone };
  });
  console.log("lunge probe:", JSON.stringify(lunge_probe));

  const path_probe = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    stop_walk();
    var tx = hero_ent.pos.x + 10;
    var ty = hero_ent.pos.y;
    for (var rad = 0; rad <= 6 && !walkable(tx, ty); rad++) ty = hero_ent.pos.y + rad;
    start_walk(tx, ty);
    var path = MAP.walk ? MAP.walk.path : null;
    var len = path ? path.length : 0;
    var cheb = Math.max(Math.abs(tx - hero_ent.pos.x), Math.abs(ty - hero_ent.pos.y));
    var zigzag = 0;
    if (path) {
      var prev_dx = 0;
      var prev_dy = 0;
      for (var pi = 0; pi < path.length; pi++) {
        var fdx = Math.sign(path[pi][0] - (pi ? path[pi - 1][0] : hero_ent.pos.x));
        var fdy = Math.sign(path[pi][1] - (pi ? path[pi - 1][1] : hero_ent.pos.y));
        if (pi && fdx && fdy) continue;
        if (pi && prev_dx && fdy && !fdx) zigzag++;
        if (pi && prev_dy && fdx && !fdy) zigzag++;
        if (fdx) prev_dx = fdx;
        if (fdy) prev_dy = fdy;
      }
    }
    stop_walk();
    return { started: len > 0, len: len, cheb: cheb, near_opt: len <= cheb + 3, zigzag: zigzag };
  });
  console.log("path probe:", JSON.stringify(path_probe));

  const adv_probe = await page.evaluate(() => {
    SET.dev_mode = true;
    settings_tabs_sync();
    settings_modal();
    UI.set_tab = "adv";
    settings_refresh();
    const slot = elid("mask").querySelector(".settingslot");
    const body_txt = slot ? slot.textContent : "";
    const has_dial = body_txt.indexOf("Entity sight radius") >= 0;
    const inp = slot ? slot.querySelector('input[type="range"][step="0.1"]') : null;
    let dial_works = false;
    if (inp) {
      inp.value = "2.4";
      inp.dispatchEvent(new Event("input"));
      dial_works = SET.ent_sight_mul == 2.4;
    }
    return { has_dial: has_dial, dial_works: dial_works, sight_now: SET.ent_sight_mul };
  });
  console.log("advanced tab:", JSON.stringify(adv_probe));
  await page.screenshot({ path: "/tmp/unknown-world-shots/v148_advanced.png" });

  const sight_probe = await page.evaluate(() => {
    close_all_modals();
    SET.ent_sight_mul = 2;
    var mob5 = { sight: 5 };
    return { mob_sight_5_at_2x: mob_sight(mob5), npc_sight_6_at_2x: npc_sight({ sight: 6 }) };
  });
  console.log("sight probe:", JSON.stringify(sight_probe));
  await page.evaluate(() => {
    SET.dev_mode = false;
    SET.ent_sight_mul = 1.4;
    settings_tabs_sync();
    STATE.time.clock = 720;
    REN.follow();
    REN.draw();
    var toast_el = document.querySelector(".toast");
    if (toast_el) toast_el.remove();
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/unknown-world-shots/v148_day.png" });
  console.log("errors:", errors.length ? errors.slice(0, 5) : "none");
  await browser.close();
  const ok =
    boot.version == "1.48.0" &&
    run_probe.phase == "play" &&
    light_probe.max_step < 30 &&
    light_probe.visible_lit > 4 &&
    light_probe.stale_out == 0 &&
    light_probe.seen_col.every((c) => (c.seen ? true : Math.abs(c.alpha - light_probe.base_alpha) <= 1)) &&
    light_probe.seen_col.some((c) => c.seen && c.alpha < light_probe.base_alpha - 10) &&
    lunge_probe.capped == 260 &&
    lunge_probe.gone &&
    lunge_probe.kept == 200 &&
    lunge_probe.moved_gone &&
    path_probe.started &&
    path_probe.near_opt &&
    adv_probe.has_dial &&
    adv_probe.dial_works &&
    sight_probe.mob_sight_5_at_2x == 10 &&
    sight_probe.npc_sight_6_at_2x == 12 &&
    errors.length == 0;
  console.log(ok ? "V148 CHECK OK" : "V148 CHECK FAIL");
  process.exit(ok ? 0 : 1);
})().catch((ev) => {
  console.error("V148 ERROR", ev.message);
  process.exit(1);
});
