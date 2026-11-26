var MUS = {
  kind: null,
  timer: null,
  next_bar: 0,
  bar_idx: 0,
  gain: null,
  noise_buf: null,
  last_prog: "",
  root: 0,
  tempo: 96,
  run_id: 0,
};

MUS.SCALES = {
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
MUS.PROGS = [
  [0, 5, 3, 6],
  [0, 3, 5, 6],
  [0, 6, 5, 4],
  [0, 4, 5, 3],
  [0, 2, 5, 6],
  [0, 5, 6, 4],
];
MUS.DRONE_ROOTS = [0, 2, 3, 5];
MUS.base_freq = function (step) {
  return 146.83 * Math.pow(2, step / 12);
};
MUS.scale_note = function (mode, deg) {
  var sc = MUS.SCALES[mode] || MUS.SCALES.aeolian;
  var oct = Math.floor(deg / 7);
  var idx = deg % 7;
  if (idx < 0) idx += 7;
  return sc[idx] + 12 * oct;
};
MUS.mus_vol_now = function () {
  var tmp_v = SET.mus;
  if (tmp_v == null) tmp_v = 0.55;
  return clamp(tmp_v, 0, 1) * 0.85;
};
MUS.start = function (kind) {
  MUS.kind = kind || null;
  if (MUS.timer) {
    clearInterval(MUS.timer);
    MUS.timer = null;
  }
  if (!AUD.ctx || !AUD.unlocked || !MUS.kind || !SET.mus) return;
  if (!MUS.gain) {
    MUS.gain = AUD.ctx.createGain();
    MUS.gain.connect(AUD.master);
  }
  MUS.gain.gain.value = MUS.mus_vol_now();
  if (!MUS.noise_buf) {
    var len = Math.floor(AUD.ctx.sampleRate * 0.4);
    MUS.noise_buf = AUD.ctx.createBuffer(1, len, AUD.ctx.sampleRate);
    var tmp_d = MUS.noise_buf.getChannelData(0);
    for (var idx = 0; idx < len; idx++) tmp_d[idx] = Math.random() * 2 - 1;
  }
  MUS.run_id++;
  MUS.bar_idx = 0;
  MUS.last_prog = "";
  MUS.tempo = MUS.kind == "menu" ? 68 : 96;
  MUS.next_bar = AUD.ctx.currentTime + 0.12;
  MUS.timer = setInterval(MUS.tick, 110);
};
MUS.stop = function () {
  if (MUS.timer) {
    clearInterval(MUS.timer);
    MUS.timer = null;
  }
  MUS.kind = null;
};
MUS.apply_vol = function () {
  if (MUS.gain) MUS.gain.gain.value = MUS.mus_vol_now();
};
MUS.tick = function () {
  if (!AUD.ctx || !MUS.kind) return;
  if (!SET.mus) return;
  var ahead = AUD.ctx.currentTime + 0.85;
  var guard = 0;
  while (MUS.next_bar < ahead && guard < 4) {
    guard++;
    MUS.schedule_bar(MUS.next_bar);
    var beat = 60 / MUS.tempo;
    MUS.next_bar += beat * 4;
    MUS.bar_idx++;
  }
};
MUS.rng_for = function () {
  var base = (STATE && STATE.seed_text) || "unknown-world";
  return hash(base + "|bgm|" + MUS.kind + "|" + MUS.run_id + "|" + MUS.bar_idx);
};
MUS.pick_section = function (tmp_r) {
  var mode = "aeolian";
  var roll_m = (tmp_r % 1000) / 1000;
  if (roll_m < 0.34) mode = "dorian";
  else if (roll_m < 0.62) mode = "aeolian";
  else if (roll_m < 0.85) mode = "ionian";
  else mode = "mixolydian";
  if (MUS.kind == "menu" && roll_m > 0.72) mode = "dorian";
  var prog_idx = Math.floor(((tmp_r >>> 10) % 1000) / 1000 * MUS.PROGS.length);
  var prog = MUS.PROGS[prog_idx] || MUS.PROGS[0];
  var key = prog.join(",");
  if (key == MUS.last_prog) {
    prog_idx = (prog_idx + 1 + Math.floor(((tmp_r >>> 14) % 997) / 997 * (MUS.PROGS.length - 1))) % MUS.PROGS.length;
    prog = MUS.PROGS[prog_idx];
    key = prog.join(",");
  }
  MUS.last_prog = key;
  var drone = MUS.DRONE_ROOTS[Math.floor(((tmp_r >>> 18) % 991) / 991 * MUS.DRONE_ROOTS.length)] || 0;
  return { mode: mode, prog: prog, drone: drone };
};
MUS.schedule_bar = function (t0) {
  var tmp_r = MUS.rng_for();
  var sec = MUS.pick_section(tmp_r);
  var beat = 60 / MUS.tempo;
  var sixteenth = beat / 4;
  var root_step = MUS.root + sec.drone;
  if (MUS.kind == "menu") MUS.schedule_menu(t0, sec, root_step, beat, tmp_r);
  else MUS.schedule_game(t0, sec, root_step, beat, tmp_r);
};
MUS.schedule_drone = function (t0, root_step, beat, vol) {
  var f0 = MUS.base_freq(root_step - 12);
  MUS.note(t0, f0, beat * 4 * 0.98, vol, "triangle");
  MUS.note(t0, f0 * 1.5, beat * 4 * 0.98, vol * 0.5, "triangle");
};
MUS.schedule_bass = function (t0, sec, root_step, beat, tmp_r) {
  var pat = Math.floor(((tmp_r >>> 22) % 997) / 997 * 3);
  for (var bt = 0; bt < 4; bt++) {
    var deg = sec.prog[bt % sec.prog.length];
    var bf = MUS.base_freq(MUS.root + MUS.scale_note(sec.mode, deg - 7));
    if (pat == 0) {
      MUS.note(t0 + bt * beat, bf, beat * 0.85, 0.16, "triangle");
    } else if (pat == 1) {
      MUS.note(t0 + bt * beat, bf, beat * 0.4, 0.15, "triangle");
      MUS.note(t0 + bt * beat + beat * 0.5, bf * 1.5, beat * 0.35, 0.11, "triangle");
    } else {
      if (bt % 2 == 0) MUS.note(t0 + bt * beat, bf, beat * 0.9, 0.16, "triangle");
    }
  }
};
MUS.motif = function (sec, tmp_r) {
  var out = [];
  var deg = 0;
  var steps_n = 4 + Math.floor(((tmp_r >>> 26) % 991) / 991 * 3);
  for (var idx = 0; idx < steps_n; idx++) {
    var mv = ((tmp_r >>> (idx * 3 + 2)) % 977) / 977;
    if (mv < 0.3) deg += 1;
    else if (mv < 0.55) deg += 2;
    else if (mv < 0.75) deg -= 1;
    else if (mv < 0.88) deg += 4;
    else deg -= 2;
    if (deg > 9) deg -= 7;
    if (deg < -3) deg += 7;
    var dur_idx = Math.floor(((tmp_r >>> (idx * 2 + 9)) % 877) / 877 * 3);
    var durs = [1, 0.5, 1.5];
    out.push({ deg: deg, dur: durs[dur_idx] });
  }
  return out;
};
MUS.schedule_lead = function (t0, sec, root_step, beat, tmp_r, vol, harmonize) {
  var mot = MUS.motif(sec, tmp_r);
  var lead_t = t0;
  var total = beat * 4;
  var idx = 0;
  var guard = 0;
  while (lead_t < t0 + total - 0.01 && guard < 24) {
    guard++;
    var nm = mot[idx % mot.length];
    var dur = nm.dur * beat;
    if (lead_t + dur > t0 + total) dur = t0 + total - lead_t;
    var rest = ((tmp_r >>> (idx + 5)) % 977) / 977 < 0.12;
    if (!rest) {
      var deg = nm.deg + (idx >= mot.length ? 1 : 0);
      var fq = MUS.base_freq(root_step + MUS.scale_note(sec.mode, deg));
      MUS.note(lead_t, fq, dur * 0.92, vol, "square");
      if (harmonize && idx % 2 == 0)
        MUS.note(lead_t, MUS.base_freq(root_step + MUS.scale_note(sec.mode, deg - 2)), dur * 0.9, vol * 0.4, "square");
    }
    lead_t += dur;
    idx++;
  }
};
MUS.schedule_perc = function (t0, beat, tmp_r, heavy) {
  var pat = Math.floor(((tmp_r >>> 30) % 887) / 887 * 2);
  for (var bt = 0; bt < 4; bt++) {
    if (bt % 2 == 0) MUS.drum(t0 + bt * beat, 0.16, 90);
    else if (heavy) MUS.drum(t0 + bt * beat, 0.09, 1400);
    if (heavy && pat == 1) MUS.drum(t0 + bt * beat + beat * 0.5, 0.05, 1400);
  }
};
MUS.schedule_menu = function (t0, sec, root_step, beat, tmp_r) {
  MUS.schedule_drone(t0, root_step, beat, 0.1);
  MUS.schedule_bass(t0, sec, root_step, beat, tmp_r);
  MUS.schedule_lead(t0, sec, root_step, beat, tmp_r, 0.075, true);
  MUS.drum(t0, 0.05, 90);
  if (((tmp_r >>> 34) % 977) / 977 < 0.4) MUS.drum(t0 + beat * 2, 0.04, 90);
};
MUS.schedule_game = function (t0, sec, root_step, beat, tmp_r) {
  MUS.schedule_bass(t0, sec, root_step, beat, tmp_r);
  MUS.schedule_lead(t0, sec, root_step, beat, tmp_r, 0.09, ((tmp_r >>> 38) % 977) / 977 < 0.5);
  MUS.schedule_perc(t0, beat, tmp_r, true);
  if (((tmp_r >>> 40) % 977) / 977 < 0.3) MUS.schedule_drone(t0, root_step, beat, 0.06);
};
MUS.note = function (t0, fq, dur, vol, type) {
  var ctx = AUD.ctx;
  var osc = ctx.createOscillator();
  var gain = ctx.createGain();
  osc.type = type || "square";
  osc.frequency.setValueAtTime(Math.max(20, fq), t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.05, dur));
  osc.connect(gain);
  gain.connect(MUS.gain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
};
MUS.drum = function (t0, vol, cutoff) {
  var ctx = AUD.ctx;
  var src = ctx.createBufferSource();
  src.buffer = MUS.noise_buf;
  var flt = ctx.createBiquadFilter();
  flt.type = "lowpass";
  flt.frequency.value = cutoff;
  var gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.0002, vol), t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
  src.connect(flt);
  flt.connect(gain);
  gain.connect(MUS.gain);
  src.start(t0);
  src.stop(t0 + 0.15);
};
