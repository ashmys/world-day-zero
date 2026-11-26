var EVENT_DEFS = [
  { id: "camp_find", name: "abandoned camp", w: 10, foe: 0.15, run: ev_camp_run },
  { id: "ruin_find", name: "crumbled ruin", w: 6, foe: 0.35, run: ev_ruin_run },
  { id: "cache_find", name: "buried cache", w: 8, foe: 0, run: ev_cache_run },
  { id: "shrine_find", name: "roadside shrine", w: 7, foe: 0, run: ev_shrine_run },
  { id: "merchant_meet", name: "traveling merchant", w: 6, foe: 0, run: ev_merchant_run },
  { id: "hurt_traveler", name: "wounded traveler", w: 6, foe: 0, run: ev_traveler_run },
  { id: "dead_rest", name: "dead man's rest", w: 6, foe: 0.3, run: ev_dead_run },
];

function event_spot(max_r) {
  var hero_ent = hero();
  for (var count = 1; count <= max_r; count++)
    for (var dy = -count; dy <= count; dy++)
      for (var dx = -count; dx <= count; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != count) continue;
        var wx = hero_ent.pos.x + dx,
          wy = hero_ent.pos.y + dy;
        if (!chunk_ready(wx, wy)) continue;
        if (!passable(wx, wy)) continue;
        if (!is_wild(wx, wy)) continue;
        if (dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y) < 1) continue;
        return { x: wx, y: wy };
      }
  return null;
}

function event_ground(wx, wy, it, kind) {
  var rec = { kind: kind || "item", x: wx, y: wy, it: it };
  WORLD.ground.push(rec);
  return rec;
}

function event_tile(spot, ch) {
  set_tile(spot.x, spot.y, ch);
  fov();
}

function event_ring_tile(spot, ch) {
  var dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  var spot_r = null;
  for (var idx = 0; idx < dirs.length; idx++) {
    var wx = spot.x + dirs[idx][0],
      wy = spot.y + dirs[idx][1];
    if (!passable(wx, wy) || !is_wild(wx, wy)) continue;
    spot_r = { x: wx, y: wy };
    break;
  }
  if (spot_r) set_tile(spot_r.x, spot_r.y, ch);
}

function ev_patch(spot, ch, tmp_r) {
  for (var dy = -tmp_r; dy <= tmp_r; dy++)
    for (var dx = -tmp_r; dx <= tmp_r; dx++) {
      if (dist(dx, dy, 0, 0) > tmp_r + 0.2) continue;
      var wx = spot.x + dx,
        wy = spot.y + dy;
      if (dist(wx, wy, hero().pos.x, hero().pos.y) < 1) continue;
      if (!passable(wx, wy)) continue;
      set_tile(wx, wy, ch);
    }
}

function ev_camp_run(spot) {
  event_tile(spot, "p");
  var torch_spot = { x: spot.x + 1, y: spot.y };
  if (passable(torch_spot.x, torch_spot.y) && !obj_at(torch_spot.x, torch_spot.y))
    STATE.extra_objs[extra_obj_key(torch_spot.x, torch_spot.y)] = "torch";
    if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
  event_ground(spot.x, spot.y - 1, gen_raw_meat(), "item");
  event_ground(spot.x - 1, spot.y, gen_mat("wood", roll(2, 4)), "item");
  log("You find an abandoned camp — a leaning tent and a cold torch ring.", "good");
  if (chance(0.15)) {
    spawn_near(gen_mob(danger_now(), false));
    log("Something was waiting inside the camp.", "bad");
    return true;
  }
  return false;
}

function ev_ruin_run(spot) {
  ev_patch(spot, "X", 2);
  var chest_spot = spot;
  var done = WORLD.ground.some((tmp_g) => tmp_g.x == chest_spot.x && tmp_g.y == chest_spot.y);
  if (!done) WORLD.ground.push({ kind: "chest", x: chest_spot.x, y: chest_spot.y, it: gen_item(Math.max(1, danger_now())) });
  log("Old ruins surface from the wild — cracked walls around a chest that outlived its owners.", "good");
  if (chance(0.35)) {
    spawn_near(gen_mob(danger_now() + 1, false));
    log("A guardian stirs among the broken stones.", "bad");
    return true;
  }
  return false;
}

function ev_cache_run(spot) {
  event_tile(spot, "u");
  event_ground(spot.x, spot.y, gen_item(clamp(Math.round(danger_now() / 2) + 1, 1, 6)), "chest");
  log("A buried cache — a supply chest stashed off the road.", "good");
  return false;
}

function ev_shrine_run(spot) {
  var key = extra_obj_key(spot.x, spot.y);
  STATE.extra_objs[key] = "lantern";
  if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
  var hero_ent = hero();
  var derived = calc_derived(hero_ent);
  var heal_n = Math.max(2, Math.round(derived.hp_max * 0.12));
  set_hp(hero_ent.hp + heal_n);
  log("A roadside shrine with a lantern still burning. You rest a moment (+" + heal_n + " HP).", "good");
  return false;
}

function ev_merchant_run(spot) {
  var npc_ent = gen_npc_wander("merch", spot.x, spot.y);
  npc_ent.hp_max = Math.max(1, npc_ent.hp_max);
  add_npc(npc_ent);
  log("A traveling merchant has set up stall right on the road.", "good");
  notify("Merchant nearby — tap to trade");
  return false;
}

function ev_traveler_run(spot) {
  var npc_ent = gen_npc_wander("traveler", spot.x, spot.y);
  npc_ent.hp = Math.max(1, Math.round(npc_ent.hp_max * 0.3));
  add_npc(npc_ent);
  log("A wounded traveler limps along the trail — they could use help, or company.", "good");
  notify("Wounded traveler nearby");
  return false;
}

function ev_dead_run(spot) {
  event_tile(spot, "d");
  event_ground(spot.x, spot.y, gen_corpse(gen_name(flavor_key())), "item");
  log("A dead adventurer rests under a cairn of skulls. Their pack is still here.", "warn");
  if (chance(0.3)) {
    spawn_near(gen_mob(Math.max(1, danger_now() - 1), false));
    log("The dead do not appreciate visitors.", "bad");
    return true;
  }
  return false;
}

function roll_event_def() {
  var total = 0;
  EVENT_DEFS.forEach((tmp_d) => (total += tmp_d.w));
  var roll_val = rnd() * total;
  for (var idx = 0; idx < EVENT_DEFS.length; idx++) {
    roll_val -= EVENT_DEFS[idx].w;
    if (roll_val <= 0) return EVENT_DEFS[idx];
  }
  return EVENT_DEFS[0];
}

function event_fire(def) {
  var spot = event_spot(3);
  if (!spot) return false;
  var halted = def.run(spot);
  if (def.foe > 0 && !halted && chance(def.foe)) {
    spawn_near(gen_mob(danger_now(), false));
    log("An ambush was waiting at the " + def.name + ".", "bad");
    halted = true;
  }
  STATE.ev_cd = 60;
  ach_count();
  return halted;
}

function event_ambush() {
  var danger = danger_now();
  var pack = 1;
  if (danger > 3 && chance(0.35)) pack = 2;
  for (var idx = 0; idx < pack; idx++) spawn_near(gen_mob(danger, false));
  log("Ambush on the road — hostiles close in!", "bad");
  if (typeof AUD != "undefined" && AUD.play) AUD.play("thud");
  STATE.ev_cd = 40;
  return true;
}

function event_roll_done() {
  if (STATE.ev_cd > 0) {
    STATE.ev_cd--;
    return true;
  }
  return false;
}

function event_travel_roll(danger) {
  if (event_roll_done()) return false;
  if (chance(0.0025)) return event_fire({ id: "ruin_travel", name: "ruins", w: 0, foe: 0.3, run: ev_ruin_run });
  if (chance(0.005 + danger * 0.001)) return event_ambush();
  if (chance(0.006)) return event_fire(roll_event_def());
  return false;
}
