var SLEEP_TURNS = 480;

function gain_xp(npc_ent) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  hero_ent.xp += Math.round(npc_ent * hero_ent.xp_mul);
  var ups = 0;
  while (hero_ent.xp >= derived.xp_need) {
    hero_ent.xp -= derived.xp_need;
    hero_ent.lvl++;
    ups++;
    hero_ent.skill_pts = (hero_ent.skill_pts || 0) + 1;
    hero_ent.stat_pts = (hero_ent.stat_pts || 0) + 1;
    hint("skill", "Level up: you earned a skill point — open Skills > Learn tree to spend it.");
    var tmp_c = DATA.classes.find((wx) => wx.id == hero_ent.cls);
    for (var key in tmp_c.grows) hero_ent.stats[key] += tmp_c.grows[key];
    var d2 = calc_derived(hero_ent);
    add_hp(Math.round(d2.hp_max * 0.5));
    hero_ent.mp = d2.mp_max;
    AUD.play("level");
    fx_shake(1.5, 220);
    log(
      "Player level up: level " +
        hero_ent.lvl +
        ". Stats increased, HP/MP restored, 1 skill point and 1 free stat point earned (Stats panel).",
      "sys",
    );
    derived = d2;
  }
  if (ups > 0 && STATE.phase == "play") auto_save();
}

function fame(npc_ent) {
  hero().fame += npc_ent + (hero().fame_bonus || 0);
}

function on_death() {
  var hero_ent = hero();
  if (STATE.phase != "play") return;
  if (STATE.dying) return;
  if (!STATE.death_cause) STATE.death_cause = "Your wounds caught up with you.";
  AUD.play("death");
  ach_earn("death1");
  if (STATE.turn < 10) ach_earn("flat");
  ACH.counters.deaths++;
  stop_walk();
  if (typeof bar_hold_stop == "function") bar_hold_stop();
  if (typeof pad_stop == "function") pad_stop();
  if (STATE.permadeath) {
    STATE.phase = "dead";
    ls_del("auto");
    log("Player died. HP 0. Cause: " + STATE.death_cause + " Permadeath run ends.", "bad");
    if (typeof UI !== "undefined" && UI.death) {
      UI.death();
      refresh();
    }
    return;
  }
  if (typeof UI !== "undefined" && UI.death) {
    STATE.dying = 1;
    log("Player died. HP 0. Cause: " + STATE.death_cause, "bad");
    UI.death();
    refresh();
    return;
  }
  if (STATE.mode == "reborn") {
    reborn_revive();
    return;
  }
  if (STATE.mode == "easy") {
    easy_revive();
    return;
  }
  log("Player died. HP 0. Checkpoint restore queued.", "bad");
  restore_checkpoint();
}

function sleep_where_txt(kind) {
  if (kind == "bed") return "on a real bed";
  if (kind == "inn") return "in a warm inn bed";
  return "by the campfire";
}

function sleep_regen_pct(kind) {
  if (kind == "bed") return 0.1;
  if (kind == "inn") return 0.06;
  return 0.05;
}

function sleep_begin(kind) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  if (typeof TRV != "undefined" && TRV) travel_cancel("Travel cancelled.");
  if (typeof stop_walk == "function") stop_walk();
  var hero_ent = hero();
  if (hero_ent.hp <= 0) return false;
  STATE.sleep = { kind: kind, left: SLEEP_TURNS, hp0: hero_ent.hp, done: 0 };
  log("You settle down " + sleep_where_txt(kind) + " — eight hours of drifting off. Any wound snaps you awake.", "sys");
  sleep_chip_show();
  sleep_chip_update();
  if (typeof fov == "function") fov();
  if (typeof fog_touch == "function") fog_touch();
  if (typeof ren_reset_light == "function") ren_reset_light();
  sleep_schedule();
  refresh();
  return true;
}

function sleep(town) {
  return sleep_begin(town ? "inn" : "camp");
}

function sleep_bed() {
  return sleep_begin("bed");
}

function sleep_schedule() {
  if (!STATE || !STATE.sleep || STATE.sleep.raf) return;
  if (typeof requestAnimationFrame != "function") return;
  STATE.sleep.raf = true;
  requestAnimationFrame(() => {
    if (STATE && STATE.sleep) STATE.sleep.raf = false;
    sleep_step();
  });
}

function sleep_batch() {
  return clamp(Math.ceil(SLEEP_TURNS / 60), 1, 24);
}

function sleep_step() {
  if (!STATE || !STATE.sleep) return;
  var hero_ent = hero();
  var t0 = performance.now();
  var budget_ms = 6;
  if (SET.travel_budget != null) budget_ms = SET.travel_budget;
  var batch = sleep_batch();
  for (var idx = 0; idx < batch; idx++) {
    if (!STATE.sleep) return;
    if (idx > 0 && budget_ms >= 0 && performance.now() - t0 > budget_ms) break;
    STATE.sleep.left--;
    STATE.sleep.done++;
    end_turn();
    if (STATE.phase != "play" || STATE.dying) {
      STATE.sleep = null;
      sleep_chip_hide();
      return;
    }
    if (STATE.sleep.wound || hero_ent.hp < STATE.sleep.hp0) {
      sleep_interrupt();
      return;
    }
    STATE.sleep.hp0 = Math.min(STATE.sleep.hp0, hero_ent.hp);
    if (STATE.turn % 60 == 0) {
      var derived = calc_derived(hero_ent);
      var hp_pct = sleep_regen_pct(STATE.sleep.kind);
      set_hp(Math.min(derived.hp_max, hero_ent.hp + Math.max(1, Math.round(derived.hp_max * hp_pct))));
      hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + Math.max(1, Math.round(derived.mp_max * (hp_pct + 0.01))));
      hero_ent.stam = Math.min(derived.stam_max, hero_ent.stam + Math.round(derived.stam_max * 0.2));
    }
    if (STATE.sleep.left <= 0) {
      sleep_finish();
      return;
    }
  }
  sleep_chip_update();
  if (typeof REN != "undefined" && REN.request) REN.request();
  sleep_schedule();
}

function sleep_interrupt() {
  var kind = STATE.sleep ? STATE.sleep.kind : "camp";
  STATE.sleep = null;
  sleep_chip_hide();
  log("Pain tears you out of your sleep — you are awake, and it found you.", "bad");
  notify("Sleep interrupted");
  if (kind == "camp" && chance(0.5)) {
    var roll_val = roll(1, 2) + Math.floor(danger_now() / 5);
    for (var idx = 0; idx < roll_val; idx++) spawn_near(gen_mob(danger_now(), false));
  }
  fov();
  if (typeof fog_touch == "function") fog_touch();
  if (typeof ren_reset_light == "function") ren_reset_light();
  refresh();
}

function sleep_finish() {
  var kind = STATE.sleep ? STATE.sleep.kind : "camp";
  var hours = Math.round((STATE.sleep ? STATE.sleep.done : SLEEP_TURNS) / 60);
  STATE.sleep = null;
  sleep_chip_hide();
  var hero_ent = hero();
  var derived = calc_derived(hero_ent);
  hero_ent.stam = derived.stam_max;
  var end_pct = 0.15;
  if (kind == "bed") end_pct = 0.25;
  set_hp(Math.min(derived.hp_max, hero_ent.hp + Math.round(derived.hp_max * end_pct)));
  hero_ent.mp = Math.min(derived.mp_max, hero_ent.mp + Math.round(derived.mp_max * end_pct));
  if (kind == "inn" || kind == "bed") healer_cure_ills();
  log("You slept about " + hours + " hours " + sleep_where_txt(kind) + ". Stamina restored, wounds knit, day " + STATE.day + ", " + day_time_text() + ".", "good");
  mobs_respawn();
  set_checkpoint();
  auto_save();
  fov();
  if (typeof fog_touch == "function") fog_touch();
  if (typeof ren_reset_light == "function") ren_reset_light();
  refresh();
}

function sleep_chip_el() {
  if (typeof document == "undefined") return null;
  return document.getElementById("sleepchip");
}

function sleep_chip_show() {
  if (typeof document == "undefined") return;
  sleep_chip_hide();
  var bar = elv("div", "tgtchip");
  bar.id = "sleepchip";
  var sp = elv("span");
  bar.appendChild(sp);
  var wk = elv("button", "pbtn", "Wake");
  wk.onclick = () => sleep_wake();
  bar.appendChild(wk);
  bar._span = sp;
  var elm = document.getElementById("game");
  if (elm) elm.appendChild(bar);
}

function sleep_chip_hide() {
  var bar = sleep_chip_el();
  if (bar) bar.remove();
}

function sleep_chip_update() {
  var bar = sleep_chip_el();
  if (!bar || !STATE.sleep || !bar._span) return;
  var left_h = Math.floor(STATE.sleep.left / 60),
    left_m = STATE.sleep.left % 60;
  bar._span.textContent = "Sleeping — " + left_h + "h " + (left_m < 10 ? "0" : "") + left_m + "m of rest left";
}

function sleep_wake() {
  if (!STATE || !STATE.sleep) return;
  STATE.sleep = null;
  sleep_chip_hide();
  log("You stretch and get up before the hours run out.", "sys");
  fov();
  refresh();
}

function sleep_move_break() {
  if (!STATE || !STATE.sleep) return false;
  STATE.sleep = null;
  sleep_chip_hide();
  log("You move, so the sleep ends — you are up and about.", "sys");
  fov();
  refresh();
  return true;
}

function mobs_respawn() {
  var hero_ent = hero(),
    roll_val = roll(1, 2);
  for (var idx = 0; idx < roll_val; idx++) {
    for (var count = 0; count < 30; count++) {
      var roll_val_2 = hero_ent.pos.x + roll(-20, 20),
        roll_val_3 = hero_ent.pos.y + roll(-20, 20);
      if (!passable(roll_val_2, roll_val_3) || !is_wild(roll_val_2, roll_val_3) || mob_at(roll_val_2, roll_val_3) || npc_at(roll_val_2, roll_val_3)) continue;
      if (safe_zone_at(roll_val_2, roll_val_3)) continue;
      if (dist(roll_val_2, roll_val_3, hero_ent.pos.x, hero_ent.pos.y) < 15) continue;
      if (mob_near(roll_val_2, roll_val_3, 4)) continue;
      var mob_ent = gen_mob(danger_at(roll_val_2, roll_val_3), false);
      mob_ent.x = roll_val_2;
      mob_ent.y = roll_val_3;
      add_mob(mob_ent);
      break;
    }
  }
}
