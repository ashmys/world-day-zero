var AUD = {
  on: false,
  unlocked: false,
  ctx: null,
  master: null,
  active: 0,
  last_play: {},
  bgm_kind: null,
  amb_kind: null,
};

AUD.init = function () {
  if (AUD.on) return;
  AUD.on = true;
  if (typeof AudioContext == "undefined" && typeof webkitAudioContext == "undefined") {
    AUD.unlocked = true;
    return;
  }
  document.addEventListener("pointerdown", AUD.unlock, true);
  document.addEventListener("touchend", AUD.unlock, true);
  document.addEventListener("keydown", AUD.unlock, true);
  document.addEventListener("click", AUD.unlock, true);
};
AUD.unlock = function () {
  if (AUD.ctx && AUD.ctx.state == "running" && AUD.master) {
    AUD.unlocked = true;
    return;
  }
  if (typeof AudioContext == "undefined" && typeof webkitAudioContext == "undefined") {
    AUD.unlocked = true;
    return;
  }
  var AC = typeof AudioContext != "undefined" ? AudioContext : webkitAudioContext;
  if (!AC) {
    AUD.unlocked = true;
    return;
  }
  if (!AUD.ctx) {
    try {
      AUD.ctx = new AC();
      AUD.master = null;
    } catch (err) {
      AUD.ctx = null;
    }
  }
  if (AUD.ctx) {
    try {
      if (!AUD.master) {
        AUD.master = AUD.ctx.createGain();
        AUD.master.gain.value = AUD.master_dial();
        AUD.master.connect(AUD.ctx.destination);
      }
      if (AUD.ctx.state == "suspended" && AUD.ctx.resume) AUD.ctx.resume();
      if (AUD.ctx.state != "closed") AUD.unlocked = true;
      if (!AUD.state_hook) {
        AUD.state_hook = 1;
        AUD.ctx.onstatechange = function () {
          if (AUD.ctx && AUD.ctx.state == "running" && typeof MUS != "undefined" && MUS && AUD.bgm_kind) MUS.start(AUD.bgm_kind);
        };
      }
    } catch (err) {
      AUD.master = null;
    }
  }
  if (AUD.unlocked && typeof MUS != "undefined" && MUS && AUD.bgm_kind) MUS.start(AUD.bgm_kind);
};
AUD.enabled = function () {
  if (SET.snd === 0) return false;
  return AUD.master_dial() > 0 && AUD.sfx_dial() > 0;
};
AUD.master_dial = function () {
  var tmp_v = SET.vol_master;
  if (tmp_v == null) tmp_v = 1;
  return clamp(tmp_v, 0, 2);
};
AUD.sfx_dial = function () {
  var tmp_v = SET.vol;
  if (tmp_v == null) tmp_v = 1;
  return clamp(tmp_v, 0, 2);
};
AUD.mus_dial = function () {
  var tmp_v = SET.mus;
  if (tmp_v == null) tmp_v = 1;
  return clamp(tmp_v, 0, 2);
};
AUD.amb_dial = function () {
  var tmp_v = SET.vol_amb;
  if (tmp_v == null) tmp_v = 1;
  return clamp(tmp_v, 0, 2);
};
AUD.ent_dial = function () {
  var tmp_v = SET.vol_ent;
  if (tmp_v == null) tmp_v = 1;
  return clamp(tmp_v, 0, 2);
};
AUD.sfx_vol = function () {
  return clamp(AUD.sfx_dial(), 0, 2);
};
AUD.mus_vol = function () {
  return clamp(AUD.mus_dial(), 0, 2) * 0.5;
};
AUD.tone = function (freq0, freq1, dur, vol, when, type) {
  var ctx = AUD.ctx;
  var t0 = ctx.currentTime + (when || 0);
  var osc = ctx.createOscillator();
  var gain = ctx.createGain();
  osc.type = type || "square";
  osc.frequency.setValueAtTime(Math.max(20, freq0), t0);
  if (freq1 && freq1 != freq0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.012, dur * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(AUD.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
  AUD.active++;
  osc.onended = function () {
    AUD.active--;
  };
};
AUD.noise = function (dur, vol, when, freq0, freq1, q) {
  var ctx = AUD.ctx;
  var t0 = ctx.currentTime + (when || 0);
  var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  var buf = ctx.createBuffer(1, len, ctx.sampleRate);
  var data = buf.getChannelData(0);
  for (var idx = 0; idx < len; idx++) data[idx] = Math.random() * 2 - 1;
  var src = ctx.createBufferSource();
  src.buffer = buf;
  var bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(Math.max(40, freq0 || 900), t0);
  if (freq1 && freq1 != freq0) bp.frequency.exponentialRampToValueAtTime(Math.max(40, freq1), t0 + dur);
  bp.Q.value = q || 0.9;
  var gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.014, dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(bp);
  bp.connect(gain);
  gain.connect(AUD.master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
  AUD.active++;
  src.onended = function () {
    AUD.active--;
  };
};
AUD.play = function (name, vol, rate) {
  if (!AUD.on) AUD.init();
  if (!AUD.enabled() || !AUD.unlocked) return;
  if (AUD.ctx && AUD.ctx.state == "suspended" && AUD.ctx.resume) {
    try {
      AUD.ctx.resume();
    } catch (err) {}
  }
  var sfx_name = name;
  if (AUD.NAME_MAP[sfx_name] === null) return;
  if (AUD.NAME_MAP[sfx_name]) sfx_name = AUD.NAME_MAP[sfx_name];
  var voice = AUD.FX[sfx_name];
  if (!voice) return;
  var now = Date.now();
  if (AUD.last_play[sfx_name] && now - AUD.last_play[sfx_name] < 40) return;
  AUD.last_play[sfx_name] = now;
  if (AUD.active > 16) return;
  if (!AUD.ctx) return;
  var tmp_vol = AUD.sfx_vol();
  if (vol != null) tmp_vol = tmp_vol * vol;
  var tmp_rate = rate || AUD.RATE_MAP[name] || 1;
  try {
    voice(tmp_vol, tmp_rate);
  } catch (err) {}
};
AUD.play2d = function (name, wx, wy) {
  if (!STATE || !STATE.hero) return AUD.play(name);
  var tmp_d = dist(wx, wy, STATE.hero.pos.x, STATE.hero.pos.y);
  var clamped = clamp(1 - tmp_d / 14, 0, 1);
  if (clamped <= 0.02) return;
  AUD.play(name, clamped * clamped * AUD.ent_dial());
};
AUD.bgm = function (kind) {
  if (!AUD.on) AUD.init();
  if (AUD.bgm_kind == kind) return;
  AUD.bgm_kind = kind;
  if (typeof MUS != "undefined" && MUS) {
    if (kind) MUS.start(kind);
    else MUS.stop();
  }
};
AUD.ambient = function (kind) {
  if (!AUD.on) AUD.init();
  AUD.amb_kind = kind;
};
AUD.ambient_oneshot = function () {};
AUD.ambient_poll = function () {};
AUD.apply_vol = function () {
  if (AUD.ctx && AUD.master) {
    try {
      AUD.master.gain.value = AUD.master_dial();
    } catch (err) {}
  }
  if (typeof MUS != "undefined" && MUS) MUS.apply_vol();
};
