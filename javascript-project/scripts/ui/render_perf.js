var PERF = {
  on: false,
  box: null,
  hooked: false,
  last_t: 0,
  win_t0: 0,
  frames: 0,
  fps: 0,
  frame_ms: 0,
  frame_max: 0,
  busy_ms: 0,
  cpu: 0,
  draw_calls: 0,
  draw_ps: 0,
  ents: 0,
  ents_ps: 0,
  draw_ms: 0,
  draw_n: 0,
  draw_avg: 0,
  draw_max: 0,
  tiles_ms: 0,
  tiles_n: 0,
  tiles_avg: 0,
  light_ms: 0,
  light_n: 0,
  light_avg: 0,
  turn_acc: 0,
  turn_n: 0,
  turn_avg: 0,
  turn_ps: 0,
};

function perf_hook() {
  if (PERF.hooked) return;
  PERF.hooked = true;
  if (typeof REN != "undefined" && REN && typeof REN.draw == "function") {
    var orig_draw = REN.draw;
    REN.draw = function () {
      var t0 = performance.now();
      PERF.draw_calls++;
      orig_draw();
      var dt = performance.now() - t0;
      PERF.draw_ms += dt;
      PERF.draw_n++;
      if (dt > PERF.draw_max) PERF.draw_max = dt;
      PERF.busy_ms += dt;
    };
  }
  if (typeof REN != "undefined" && REN && typeof REN.draw_tiles == "function") {
    var orig_tiles = REN.draw_tiles;
    REN.draw_tiles = function () {
      var t0 = performance.now();
      orig_tiles();
      var dt = performance.now() - t0;
      PERF.tiles_ms += dt;
      PERF.tiles_n++;
      PERF.busy_ms += dt;
    };
  }
  if (typeof REN != "undefined" && REN && typeof REN.draw_light == "function") {
    var orig_light = REN.draw_light;
    REN.draw_light = function (dark, tmp_t) {
      var t0 = performance.now();
      orig_light(dark, tmp_t);
      var dt = performance.now() - t0;
      PERF.light_ms += dt;
      PERF.light_n++;
      PERF.busy_ms += dt;
    };
  }
  if (typeof ren_ent_draw == "function") {
    var orig_ent = ren_ent_draw;
    ren_ent_draw = function () {
      PERF.ents++;
      return orig_ent.apply(this, arguments);
    };
  }
  if (typeof end_turn == "function") {
    var orig_turn = end_turn;
    end_turn = function () {
      var t0 = performance.now();
      orig_turn();
      var dt = performance.now() - t0;
      PERF.turn_acc += dt;
      PERF.turn_n++;
      PERF.busy_ms += dt;
    };
  }
}

function perf_mb(val) {
  return Math.round((val / 1048576) * 10) / 10;
}

function perf_overlay_sync() {
  if (typeof document == "undefined") return;
  perf_hook();
  var want = !!SET.perf_overlay;
  if (want && !PERF.box) {
    PERF.box = document.createElement("div");
    PERF.box.id = "perfbox";
    var wrap = document.getElementById("mapwrap");
    if (wrap) wrap.appendChild(PERF.box);
    else document.body.appendChild(PERF.box);
    PERF.box.textContent = "perf booting...";
    var now = performance.now();
    PERF.last_t = now;
    PERF.win_t0 = now;
    PERF.frames = 0;
    PERF.busy_ms = 0;
    perf_loop();
  } else if (!want && PERF.box) {
    if (PERF.box.parentNode) PERF.box.parentNode.removeChild(PERF.box);
    PERF.box = null;
  }
}

function perf_loop() {
  if (!PERF.box) return;
  var now = performance.now();
  var dt = now - PERF.last_t;
  PERF.last_t = now;
  if (dt > 0 && dt < 1000) {
    PERF.frames++;
    if (PERF.frame_ms == 0) PERF.frame_ms = dt;
    else PERF.frame_ms = PERF.frame_ms * 0.9 + dt * 0.1;
    if (dt > PERF.frame_max) PERF.frame_max = dt;
  }
  if (now - PERF.win_t0 >= 500) {
    var win_ms = now - PERF.win_t0;
    var secs = win_ms / 1000;
    PERF.fps = Math.round(PERF.frames / secs);
    PERF.cpu = Math.round(clamp((PERF.busy_ms / win_ms) * 100, 0, 100));
    PERF.draw_ps = Math.round(PERF.draw_calls / secs);
    PERF.ents_ps = Math.round(PERF.ents / secs);
    if (PERF.draw_n) PERF.draw_avg = PERF.draw_ms / PERF.draw_n;
    if (PERF.tiles_n) PERF.tiles_avg = PERF.tiles_ms / PERF.tiles_n;
    if (PERF.light_n) PERF.light_avg = PERF.light_ms / PERF.light_n;
    if (PERF.turn_n) PERF.turn_avg = PERF.turn_acc / PERF.turn_n;
    PERF.turn_ps = Math.round(PERF.turn_n / secs);
    PERF.win_t0 = now;
    PERF.frames = 0;
    PERF.busy_ms = 0;
    PERF.draw_calls = 0;
    PERF.ents = 0;
    PERF.draw_ms = 0;
    PERF.draw_n = 0;
    PERF.draw_max = 0;
    PERF.tiles_ms = 0;
    PERF.tiles_n = 0;
    PERF.light_ms = 0;
    PERF.light_n = 0;
    PERF.turn_acc = 0;
    PERF.turn_n = 0;
    perf_paint();
  }
  frame_sched(perf_loop);
}

function perf_paint() {
  if (!PERF.box) return;
  var mem_txt = "n/a";
  if (typeof performance != "undefined" && performance.memory) {
    mem_txt = perf_mb(performance.memory.usedJSHeapSize) + " MB used";
    if (performance.memory.jsHeapSizeLimit)
      mem_txt += " / " + perf_mb(performance.memory.jsHeapSizeLimit) + " cap";
  }
  var cv_txt = "n/a";
  if (typeof REN != "undefined" && REN && REN.cv) {
    cv_txt = REN.cv.width + "x" + REN.cv.height + " @dpr " + REN.dpr.toFixed(1);
  }
  var turn_txt = "idle";
  if (PERF.turn_avg > 0) turn_txt = PERF.turn_avg.toFixed(2) + " ms x" + PERF.turn_ps + "/s";
  var lines = [];
  lines.push(
    "PERF" + (SET.throttle ? " [10x throttle]" : "") + " fps " + PERF.fps + "  frame " + PERF.frame_ms.toFixed(1) + " ms (max " + PERF.frame_max.toFixed(0) + ")",
  );
  lines.push("CPU (main thread) " + PERF.cpu + "%");
  var heap_used = mem_heap_mb();
  if (heap_used) mem_txt += " · limit " + SET.mem_cap_mb + " MB";
  lines.push("MEM " + mem_txt);
  lines.push("CANVAS " + cv_txt + " · " + (SET.quality || "high") + " · canvas2d (GPU usage not exposed by browsers)");
  lines.push("REN " + PERF.draw_ps + " draws/s · " + PERF.ents_ps + " ents/s");
  lines.push(
    "PROF draw " + PERF.draw_avg.toFixed(2) + " ms · tiles " + PERF.tiles_avg.toFixed(2) + " ms · light " + PERF.light_avg.toFixed(2) + " ms",
  );
  lines.push("TURN " + turn_txt);
  PERF.box.textContent = lines.join("\n");
}
