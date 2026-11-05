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
  const boot = await page.evaluate(() => {
    return {
      icons: typeof ICON_LIST != "undefined" ? ICON_LIST.length : 0,
      version: typeof GAME_VERSION != "undefined" ? GAME_VERSION : null,
      menu: !!document.querySelector(".menu"),
    };
  });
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
      seed: "smoke-town-1",
      dials: { mob: 1, loot: 1, danger: 1 },
      flavor: { fan: 2, grim: 2, sys: 2 },
    });
  });
  await page.waitForTimeout(600);
  const state = await page.evaluate(() => {
    const hero_ent = STATE.hero;
    const tn = WORLD.towns[0];
    const near = WORLD.npcs.filter((npc_ent) => dist(npc_ent.x, npc_ent.y, tn.x, tn.y) < 14);
    return {
      hero: [hero_ent.pos.x, hero_ent.pos.y],
      town: [tn.x, tn.y],
      npcCount: near.length,
      roles: near.map((npc_ent) => npc_ent.role),
    };
  });
  console.log("town state:", JSON.stringify(state));
  await page.evaluate(() => {
    SET.ctl = "dpad";
    IN.build_pad();
  });
  await page.waitForTimeout(300);
  const pads = await page.evaluate(() => ({
    dpad: !!document.querySelector("#dpad"),
    dpad2: !!document.querySelector("#dpad2"),
    dpadButtons: document.querySelectorAll("#dpad button").length,
    dpad2Buttons: document.querySelectorAll("#dpad2 button").length,
    dpad2Labels: Array.from(document.querySelectorAll("#dpad2 button")).map(
      (tmp_b) => tmp_b.title || "edit",
    ),
  }));
  console.log("pads:", JSON.stringify(pads));
  for (let idx = 0; idx < 5; idx++) {
    await page.evaluate(() => player_act("move", 1, 0));
  }
  const after = await page.evaluate(() => {
    const tn = WORLD.towns[0];
    const near = WORLD.npcs.filter((npc_ent) => dist(npc_ent.x, npc_ent.y, tn.x, tn.y) < 14);
    return {
      hero: [STATE.hero.pos.x, STATE.hero.pos.y],
      npcCount: near.length,
      spec: near.filter((n) => n.spec).map((npc_ent) => npc_ent.role),
      turn: STATE.turn,
    };
  });
  console.log("after 5 moves:", JSON.stringify(after));
  await page.evaluate(() => {
    for (let idx = 0; idx < 260; idx++) player_act("wait");
  });
  const pruned = await page.evaluate(() => {
    for (let idx = 0; idx < 12; idx++) player_act("wait");
    const tn = WORLD.towns[0];
    const near = WORLD.npcs.filter((npc_ent) => dist(npc_ent.x, npc_ent.y, tn.x, tn.y) < 14);
    return {
      turn: STATE.turn,
      npcCount: near.length,
      spec: near.filter((n) => n.spec).map((npc_ent) => npc_ent.role),
      mobTotal: WORLD.mobs.length,
      npcTotal: WORLD.npcs.length,
    };
  });
  console.log("after 272 turns:", JSON.stringify(pruned));
  await page.screenshot({ path: "/tmp/unknown-world-shots/smoke_dpad.png" });
  await page.evaluate(() => {
    SET.ctl = "touch";
    IN.build_pad();
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: "/tmp/unknown-world-shots/smoke_touch.png" });
  console.log("errors:", errors.length ? errors.slice(0, 5) : "none");
  await browser.close();
  const ok =
    boot.menu &&
    state.npcCount >= 5 &&
    pads.dpad &&
    pads.dpad2 &&
    pads.dpad2Buttons >= 5 &&
    after.spec.length >= 3 &&
    pruned.spec.length >= 3;
  console.log(ok ? "SMOKE OK" : "SMOKE FAIL");
  process.exit(ok ? 0 : 1);
})().catch((ev) => {
  console.error("SMOKE ERROR", ev.message);
  process.exit(1);
});
