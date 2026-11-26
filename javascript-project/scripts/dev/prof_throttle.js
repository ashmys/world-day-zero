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
const fails = [];
const SCEN = [
  ["near", 26],
  ["far", 6],
  ["sector", 1.35],
  ["maxzoom", 0.125],
  ["midzoom", 0.3],
];

function check(label, ok, detail) {
  console.log((ok ? "[ok]   " : "[FAIL] ") + label + "  " + detail);
  if (!ok) fails.push(label + " " + detail);
}

async function boot_run(page) {
  await page.goto("http://127.0.0.1:8955/index.html");
  await page.waitForTimeout(1400);
  await page.evaluate(() => {
    mods_load();
    build_pools();
    start_run({
      mode: "normal", size: 3, permadeath: false, endless: false, npcs_on: true,
      origin: "reborn", cls: "sword", race: "human", seed: "throttle-1",
      dials: { mob: 1, loot: 1, danger: 1 }, flavor: { fan: 2, grim: 2, sys: 2 },
    });
    close_all_modals();
    SET.view = "far";
    REN.free = false;
    REN.follow();
  });
  await page.waitForTimeout(700);
}

async function drain(page) {
  await page.evaluate(() => {
    REN.draw();
    for (var idx = 0; idx < 4000; idx++) {
      if (!LOD_QUEUE.length && !PREVIEW_QUEUE.length) break;
      if (LOD_QUEUE.length) lod_process(8);
      if (PREVIEW_QUEUE.length) preview_pump();
      REN.draw();
    }
    REN.draw();
  });
}

async function set_zoom(page, zoom) {
  await page.evaluate((zoom_v) => {
    REN.zoom = zoom_v;
    REN.follow();
  }, zoom);
  await drain(page);
}

async function measure_draw(page, zoom, frames) {
  return page.evaluate(([zoom_v, frames_n]) => {
    REN.zoom = zoom_v;
    REN.follow();
    REN.draw();
    var times = [];
    for (var idx = 0; idx < frames_n; idx++) {
      var t0 = performance.now();
      REN.draw();
      times.push(performance.now() - t0);
    }
    times.sort(function (tmp_a, tmp_b) { return tmp_a - tmp_b; });
    var d_avg = 0, d_p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
    times.forEach((tmp_t) => (d_avg += tmp_t));
    return { draw_avg: d_avg / frames_n, draw_p95: d_p95 };
  }, [zoom, frames]);
}

async function measure_turns(page, count) {
  return page.evaluate((turns_n) => {
    var turns = [];
    for (var idx2 = 0; idx2 < turns_n; idx2++) {
      var t1 = performance.now();
      end_turn();
      turns.push(performance.now() - t1);
    }
    turns.sort(function (tmp_a, tmp_b) { return tmp_a - tmp_b; });
    var t_avg = 0, t_p95 = turns[Math.min(turns.length - 1, Math.floor(turns.length * 0.95))];
    turns.forEach((tmp_t) => (t_avg += tmp_t));
    return { turn_avg: t_avg / turns_n, turn_p95: t_p95 };
  }, count);
}

async function measure_pan(page, zoom, frames) {
  return page.evaluate(([zoom_v, frames_n]) => {
    REN.zoom = zoom_v;
    REN.follow();
    REN.draw();
    var step_px = 3;
    var times = [];
    for (var idx = 0; idx < frames_n; idx++) {
      REN.cam.x += step_px / zoom_v;
      REN.cam.y += (idx % 2 ? step_px : -step_px) / zoom_v;
      var t0 = performance.now();
      REN.draw();
      times.push(performance.now() - t0);
    }
    REN.follow();
    times.sort(function (tmp_a, tmp_b) { return tmp_a - tmp_b; });
    var d_avg = 0, d_p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
    times.forEach((tmp_t) => (d_avg += tmp_t));
    return { draw_avg: d_avg / frames_n, draw_p95: d_p95 };
  }, [zoom, frames]);
}

async function measure_under(page, zoom, frames) {
  return page.evaluate(([zoom_v, frames_n]) => {
    swap_world_layer(1);
    ensure_chunks(true);
    fov();
    REN.zoom = zoom_v;
    REN.follow();
    REN.draw();
    for (var idx0 = 0; idx0 < 4000; idx0++) {
      if (!LOD_QUEUE.length && !PREVIEW_QUEUE.length) break;
      if (LOD_QUEUE.length) lod_process(8);
      if (PREVIEW_QUEUE.length) preview_pump();
      REN.draw();
    }
    REN.draw();
    var times = [];
    for (var idx = 0; idx < frames_n; idx++) {
      var t0 = performance.now();
      REN.draw();
      times.push(performance.now() - t0);
    }
    times.sort(function (tmp_a, tmp_b) { return tmp_a - tmp_b; });
    var d_avg = 0, d_p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
    times.forEach((tmp_t) => (d_avg += tmp_t));
    swap_world_layer(0);
    ensure_chunks(true);
    fov();
    REN.draw();
    return { draw_avg: d_avg / frames_n, draw_p95: d_p95 };
  }, [zoom, frames]);
}

async function cache_counts(page) {
  return page.evaluate(() => ({
    tile_cv: Object.keys(REN.tile_cv).length,
    lod: typeof LOD_CACHE != "undefined" ? Object.keys(LOD_CACHE).length : 0,
    lod_cv: Object.keys(LOD_CANVAS).length,
    preview: typeof SEC_PREVIEW != "undefined" ? Object.keys(SEC_PREVIEW).length : 0,
    sprites: typeof ENT_SPRITE != "undefined" ? Object.keys(ENT_SPRITE).length : 0,
    chunks: Object.keys(WORLD.chunks).length,
    chunk_cache: typeof CHUNK_CACHE != "undefined" ? Object.keys(CHUNK_CACHE).length : 0,
    region_ids: Object.keys(REGION_SEC_ID).length,
    town_data: Object.keys(SEC_TOWN_DATA).length,
    rough_known: Object.keys(ROUGH_KNOWN_CACHE).length,
  }));
}

async function dom_count(page) {
  return page.evaluate(() => document.querySelectorAll("*").length);
}

async function heap_metrics(page) {
  const client = await page.context().newCDPSession(page);
  await client.send("Performance.enable");
  var out = await client.send("Performance.getMetrics");
  await client.detach();
  var pick = {};
  out.metrics.forEach((m2) => {
    if (["Documents", "Nodes", "JSEventListeners", "JSHeapUsedSize", "JSHeapTotalSize"].indexOf(m2.name) >= 0) pick[m2.name] = m2.value;
  });
  return pick;
}

function rep(tag, out) {
  console.log(tag + ": draw " + out.draw_avg.toFixed(2) + "ms p95 " + out.draw_p95.toFixed(2) + (out.turn_avg != null ? "  turn " + out.turn_avg.toFixed(2) + "ms p95 " + out.turn_p95.toFixed(2) : ""));
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise((tmp_r) => server.listen(8955, tmp_r));
  console.log("=== Unknown World throttle + memory profile ===");

  const browser = await chromium.launch({ args: ["--js-flags=--expose-gc"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (ev) => errors.push("pageerror: " + ev.message));
  await boot_run(page);

  var turn1 = await measure_turns(page, 30);
  console.log("cpu 1x   turns    : turn " + turn1.turn_avg.toFixed(2) + "ms p95 " + turn1.turn_p95.toFixed(2));
  check("1x end_turn < 3ms", turn1.turn_avg < 3, turn1.turn_avg.toFixed(2));

  for (var si = 0; si < SCEN.length; si++) {
    await set_zoom(page, SCEN[si][1]);
    var out1 = await measure_draw(page, SCEN[si][1], 40);
    rep("cpu 1x   " + SCEN[si][0].padEnd(8), out1);
    check("1x draw " + SCEN[si][0] + " < 3ms", out1.draw_avg < 3, out1.draw_avg.toFixed(2));
  }
  await set_zoom(page, 0.125);
  var pan1 = await measure_pan(page, 0.125, 40);
  rep("cpu 1x   pan maxz ", pan1);
  check("1x draw pan < 3ms", pan1.draw_avg < 3, pan1.draw_avg.toFixed(2));
  var under1 = await measure_under(page, 0.125, 40);
  rep("cpu 1x   under mz ", under1);
  check("1x draw under < 3ms", under1.draw_avg < 3, under1.draw_avg.toFixed(2));
  await page.screenshot({ path: OUT + "/20_base_maxzoom.png" });

  var mem0 = await heap_metrics(page);
  await page.evaluate(() => {
    if (window.gc) window.gc();
  });
  var mem_warm = await heap_metrics(page);
  const stops = [
    [400, 0], [0, 400], [-400, -400], [800, 300], [-900, 200], [500, -800],
    [1200, 1200], [-1300, -500], [1500, -300], [-200, 1400], [2000, 0], [-2000, -1600],
  ];
  for (var mi = 0; mi < stops.length; mi++) {
    await page.evaluate(([sx, sy]) => {
      hero().pos = { x: sx, y: sy, z: 0 };
      ensure_chunks(true);
      fov();
      REN.follow();
      sec_comp_dirty();
      REN.draw();
      panel_sheet("map");
      close_all_modals();
    }, stops[mi]);
    await page.waitForTimeout(450);
  }
  await page.evaluate(() => {
    menu_modal();
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    close_all_modals();
  });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    if (window.gc) window.gc();
  });
  var mem1 = await heap_metrics(page);
  var dom0 = await dom_count(page);
  var counts = await cache_counts(page);
  await page.screenshot({ path: OUT + "/23_mem_loop_maxzoom.png" });
  var grow = (mem1.JSHeapUsedSize - mem_warm.JSHeapUsedSize) / 1048576;
  console.log("heap warm: " + (mem_warm.JSHeapUsedSize / 1048576).toFixed(1) + "MB  after loop: " + (mem1.JSHeapUsedSize / 1048576).toFixed(1) + "MB  growth: " + grow.toFixed(1) + "MB");
  console.log("documents " + mem_warm.Documents + " -> " + mem1.Documents + "  cdp-nodes " + Math.round(mem_warm.Nodes) + " -> " + Math.round(mem1.Nodes) + " (internal, informational)  listeners " + Math.round(mem_warm.JSEventListeners) + " -> " + Math.round(mem1.JSEventListeners));
  console.log("caches: tile_cv " + counts.tile_cv + "/240  chunks " + counts.chunks + "  lod_cv " + counts.lod_cv + "/2600  previews " + counts.preview + "/360  sprites " + counts.sprites + "/500  chunk_cache " + counts.chunk_cache + "/900  region_ids " + counts.region_ids + "/8192  town_data " + counts.town_data + "/64  rough_known " + counts.rough_known + "/3000");
  check("heap < 400MB", mem1.JSHeapUsedSize / 1048576 < 400, (mem1.JSHeapUsedSize / 1048576).toFixed(1));
  check("heap growth after gc < 40MB", grow < 40, grow.toFixed(1));
  check("documents stable", mem1.Documents <= mem_warm.Documents + 1, mem_warm.Documents + "->" + mem1.Documents);
  var dom_growth = dom0 - 202;
  check("attached dom stable", dom0 < 400 && dom_growth < 60, "attached " + dom0 + " (baseline 202)");
  check("tile_cv within chunk_cap", counts.tile_cv <= 240, String(counts.tile_cv));
  check("lod cache within cap", counts.lod <= 1600 && counts.lod_cv <= 2600, counts.lod + "/" + counts.lod_cv);
  check("previews within cap", counts.preview <= 360, String(counts.preview));
  check("sprites within cap", counts.sprites <= 500, String(counts.sprites));
  check("region id cache within cap", counts.region_ids <= 8192, String(counts.region_ids));
  check("town data cache within cap", counts.town_data <= 64, String(counts.town_data));
  check("rough known cache within cap", counts.rough_known <= 3000, String(counts.rough_known));
  await page.close();

  const page10 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page10.on("pageerror", (ev) => errors.push("pageerror(10x): " + ev.message));
  await boot_run(page10);
  const client = await page10.context().newCDPSession(page10);
  await client.send("Emulation.setCPUThrottlingRate", { rate: 10 });
  var turn10 = await measure_turns(page10, 30);
  console.log("cpu 10x  turns    : turn " + turn10.turn_avg.toFixed(2) + "ms p95 " + turn10.turn_p95.toFixed(2));
  check("10x end_turn < 30ms (3ms real)", turn10.turn_avg < 30, turn10.turn_avg.toFixed(2));
  var worst_draw = 0;
  for (var si2 = 0; si2 < SCEN.length; si2++) {
    await set_zoom(page10, SCEN[si2][1]);
    var out10 = await measure_draw(page10, SCEN[si2][1], 40);
    rep("cpu 10x  " + SCEN[si2][0].padEnd(8), out10);
    check("10x draw " + SCEN[si2][0] + " < 10ms (1ms real)", out10.draw_avg < 10, out10.draw_avg.toFixed(2));
    check("10x draw " + SCEN[si2][0] + " p95 < 40ms (bake frames)", out10.draw_p95 < 40, out10.draw_p95.toFixed(2));
    if (out10.draw_avg > worst_draw) worst_draw = out10.draw_avg;
  }
  await set_zoom(page10, 0.125);
  var pan10 = await measure_pan(page10, 0.125, 40);
  rep("cpu 10x  pan maxz ", pan10);
  check("10x draw pan < 10ms (1ms real)", pan10.draw_avg < 10, pan10.draw_avg.toFixed(2));
  check("10x draw pan p95 < 15ms", pan10.draw_p95 < 15, pan10.draw_p95.toFixed(2));
  var under10 = await measure_under(page10, 0.125, 40);
  rep("cpu 10x  under mz ", under10);
  check("10x draw under < 10ms (1ms real)", under10.draw_avg < 10, under10.draw_avg.toFixed(2));
  await page10.screenshot({ path: OUT + "/22_cpu10_maxzoom.png" });
  await client.detach();
  await page10.close();
  await browser.close();

  const sw = await chromium.launch({ args: ["--disable-gpu", "--js-flags=--expose-gc"] });
  const page2 = await sw.newPage({ viewport: { width: 1280, height: 800 } });
  page2.on("pageerror", (ev) => errors.push("pageerror(sw): " + ev.message));
  await boot_run(page2);
  for (var wi = 0; wi < SCEN.length; wi++) {
    await set_zoom(page2, SCEN[wi][1]);
    var sw_out = await measure_draw(page2, SCEN[wi][1], 40);
    rep("gpu sw   " + SCEN[wi][0].padEnd(8), sw_out);
    check("sw-gpu draw " + SCEN[wi][0] + " < 3ms", sw_out.draw_avg < 3, sw_out.draw_avg.toFixed(2));
  }
  await set_zoom(page2, 0.125);
  var sw_pan = await measure_pan(page2, 0.125, 40);
  rep("gpu sw   pan maxz ", sw_pan);
  check("sw-gpu draw pan < 3ms", sw_pan.draw_avg < 3, sw_pan.draw_avg.toFixed(2));
  await page2.screenshot({ path: OUT + "/24_gpu_sw_maxzoom.png" });
  const c2 = await page2.context().newCDPSession(page2);
  await c2.send("Emulation.setCPUThrottlingRate", { rate: 10 });
  await set_zoom(page2, 26);
  var sw10 = await measure_draw(page2, 26, 40);
  rep("gpu sw + cpu 10x near", sw10);
  check("sw-gpu + 10x cpu draw < 10ms (1ms real)", sw10.draw_avg < 10, sw10.draw_avg.toFixed(2));
  await set_zoom(page2, 0.125);
  var sw10z = await measure_draw(page2, 0.125, 40);
  rep("gpu sw + cpu 10x maxz ", sw10z);
  check("sw-gpu + 10x cpu maxzoom < 12ms", sw10z.draw_avg < 12, sw10z.draw_avg.toFixed(2));
  var sw10t = await measure_turns(page2, 30);
  console.log("gpu sw + cpu 10x turns: turn " + sw10t.turn_avg.toFixed(2) + "ms p95 " + sw10t.turn_p95.toFixed(2));
  check("sw-gpu + 10x cpu end_turn < 30ms", sw10t.turn_avg < 30, sw10t.turn_avg.toFixed(2));
  await c2.detach();
  await sw.close();
  server.close();
  console.log("");
  if (errors.length) {
    console.log("PAGE ERRORS:");
    errors.forEach((ev) => console.log("  " + ev));
    fails.push("page errors");
  }
  if (fails.length) {
    console.log("THROTTLE/MEMORY FAIL: " + fails.length + " breached");
    fails.forEach((tmp_f) => console.log("  - " + tmp_f));
    process.exit(1);
  }
  console.log("THROTTLE/MEMORY OK: draws hold 1ms real at 10x cpu, end_turn holds 3ms real, plus software gpu and combined");
  process.exit(0);
})().catch((ev) => { console.error("fail: " + ev.message); process.exit(1); });
