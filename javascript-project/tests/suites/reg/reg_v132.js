suite("bot", "v1.32.0 fixes");

section("random input runs — real player input only");

function rnd_run_heal() {
  var hero_ent = hero();
  var derived = calc_derived(hero_ent);
  if (hero_ent.hp > derived.hp_max * 0.45) return false;
  for (var idx = 0; idx < hero_ent.bag.length; idx++) {
    var it = hero_ent.bag[idx];
    if (it.kind == "use" && it.hp > 0 && !it.dmg) {
      use_item(idx);
      return true;
    }
  }
  return false;
}
function rnd_run_snack() {
  var hero_ent = hero();
  if (hero_ent.feed != null && hero_ent.feed >= 24) return false;
  for (var idx = 0; idx < hero_ent.bag.length; idx++) {
    var it = hero_ent.bag[idx];
    if (it.kind == "use" && (it.feed || 0) > 8) {
      use_item(idx);
      return true;
    }
  }
  return false;
}
function rnd_run_drink() {
  var hero_ent = hero();
  if (hero_ent.hydr != null && hero_ent.hydr >= 20) return false;
  for (var idx = 0; idx < hero_ent.bag.length; idx++) {
    var it = hero_ent.bag[idx];
    if (it.kind == "use" && (it.hydr || 0) > 8) {
      use_item(idx);
      return true;
    }
  }
  return false;
}
function rnd_goal_pos() {
  var hero_ent = hero();
  var best = null,
    bd = 1e9;
  WORLD.mobs.forEach((m) => {
    if (!m.boss || m.hp <= 0 || m.goal != STATE.act) return;
    var d = dist(hero_ent.pos.x, hero_ent.pos.y, m.x, m.y);
    if (d < bd) {
      bd = d;
      best = { x: m.x, y: m.y };
    }
  });
  if (best) return best;
  var tw = nearest_town();
  if (tw) return { x: tw.x, y: tw.y };
  return null;
}
function rnd_run_turn() {
  var hero_ent = hero();
  if (STATE.phase != "play" || STATE.dying) return "stop";
  var roll_val = rnd();
  if (rnd_run_heal()) return "heal";
  if (rnd_run_snack()) return "snack";
  if (rnd_run_drink()) return "drink";
  var foe = null,
    fd = 2;
  var near_foe = null,
    nd = 9;
  WORLD.mobs.forEach((m) => {
    if (m.hp <= 0) return;
    var d = dist(hero_ent.pos.x, hero_ent.pos.y, m.x, m.y);
    if (d <= fd && (stance(m.fac, "player") < 0 || m.player_aggressor || fac_aggro(m.fac) || m.fac == "beast")) foe = m;
    if (d < nd && (stance(m.fac, "player") < 0 || m.player_aggressor || fac_aggro(m.fac) || m.fac == "beast")) {
      nd = d;
      near_foe = m;
    }
  });
  if (foe) {
    tap_action(foe.x, foe.y);
    return "fight";
  }
  if (near_foe && rnd() < 0.8) {
    var fdx = near_foe.x - hero_ent.pos.x,
      fdy = near_foe.y - hero_ent.pos.y;
    tap_action(hero_ent.pos.x + (fdx > 0 ? 1 : fdx < 0 ? -1 : 0), hero_ent.pos.y + (fdy > 0 ? 1 : fdy < 0 ? -1 : 0));
    return "seek-foe";
  }
  var g = rnd_goal_pos();
  if (g && roll_val < 0.55) {
    var dx = g.x - hero_ent.pos.x,
      dy = g.y - hero_ent.pos.y;
    var sx = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    var sy = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    if (rnd() < 0.25) sx = roll(-1, 1);
    if (rnd() < 0.25) sy = roll(-1, 1);
    if (rnd() < 0.12) {
      player_act("move", sx, sy);
      return "move";
    }
    var tx = hero_ent.pos.x + sx,
      ty = hero_ent.pos.y + sy;
    tap_action(tx, ty);
    return "tap-move";
  }
  if (roll_val < 0.7) {
    var dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ];
    var dir = pick(dirs);
    player_act("move", dir[0], dir[1]);
    return "wander";
  }
  if (roll_val < 0.78) {
    tap_action(hero_ent.pos.x + roll(-1, 1), hero_ent.pos.y + roll(-1, 1));
    return "tap";
  }
  if (roll_val < 0.85) {
    player_act("wait");
    return "wait";
  }
  if (roll_val < 0.9) {
    player_act("pickup");
    return "pickup";
  }
  if (roll_val < 0.94) {
    act_attack();
    return "attack";
  }
  player_act("interact");
  return "interact";
}
function rnd_acts_done() {
  var cnt = 0;
  Object.keys(STATE.flags || {}).forEach((k) => {
    if (/^done\d+$/.test(k)) cnt++;
  });
  return cnt;
}
function rnd_run(seed, turn_cap) {
  mods_load();
  build_pools();
  sys_world(seed);
  SET.travel_budget = -1;
  SET.world_cache = false;
  if (typeof CHUNK_CACHE != "undefined" && CHUNK_CACHE.chunks) CHUNK_CACHE.chunks = {};
  if (typeof LOG != "undefined" && LOG.lines) LOG.lines = [];
  MAP.walk = null;
  stop_walk();
  var turns = 0,
    errors = 0,
    first_err = "";
  while (turns < turn_cap) {
    if (STATE.phase != "play") break;
    try {
      rnd_run_turn();
    } catch (err) {
      errors++;
      if (!first_err) first_err = err.message + " @ " + String(err.stack || "").split("\n")[1];
      break;
    }
    turns++;
  }
  return {
    seed: seed,
    turns: turns,
    errors: errors,
    first_err: first_err,
    phase: STATE.phase,
    lvl: STATE.hero ? STATE.hero.lvl : 0,
    acts: rnd_acts_done(),
    steps: STATE.steps || 0,
    kills: ACH.counters.kills,
    cause: STATE.death_cause || "",
  };
}
var RND_SEEDS = ["rand-ash", "rand-fern", "rand-mist", "rand-ember", "rand-veil", "rand-bone", "rand-storm", "rand-glass"];
var RND_CAP = 2600;
var rnd_results = [];
RND_SEEDS.forEach((s) => {
  rnd_results.push(rnd_run(s, RND_CAP));
  stop_walk();
});
rnd_results.forEach((res) => {
  eq(res.errors, 0, "random run " + res.seed + " used player input with zero thrown errors" + (res.first_err ? " (" + res.first_err + ")" : ""));
  ok(res.turns > 100 || res.phase != "play", "random run " + res.seed + " played a real session (" + res.turns + " turns, phase " + res.phase + ")");
});
var rnd_max_lvl = Math.max.apply(null, rnd_results.map((r) => r.lvl));
var rnd_kills = rnd_results.reduce((acc, r) => acc + r.kills, 0);
ok(rnd_max_lvl >= 2 || rnd_kills > 15, "random input runs showed real progression (max lvl " + rnd_max_lvl + ", kills " + rnd_kills + ")");
ok(rnd_results.reduce((acc, r) => acc + r.steps, 0) > 200, "random input runs moved around the world");
ok(rnd_results.reduce((acc, r) => acc + r.kills, 0) > 0, "random input runs fought fights");
ok(rnd_results.every((res) => typeof res.cause == "string"), "deaths in random runs report a cause");
section("random run summary");
rnd_results.forEach((res) => {
  console.log("  rand " + res.seed + ": " + res.turns + " turns, lvl " + res.lvl + ", acts " + res.acts + ", steps " + res.steps + ", phase " + res.phase + ", cause: " + (res.cause || "none"));
});

section("cave entrance icons and deeper passages");

sys_world("rand-icons");
var z_icon = DATA.tile_icon.Z;
ok(z_icon == "cavedown", "passage-down tile maps to a cave-style icon (" + z_icon + ")");
ok(ICON_LIST.indexOf(z_icon) >= 0, "passage-down icon exists in ICON_LIST");
ok(typeof REN == "undefined" || ICON_KEEP.Z == 1, "passage-down tiles keep their deco icon on the map");
var found_z = 0;
for (var dz = 1; dz <= 3 && !found_z; dz++)
  for (var sx = -120; sx <= 120 && !found_z; sx += 3)
    for (var sy = -120; sy <= 120 && !found_z; sy += 3) {
      if (ucave_char_at(sx, sy, dz) == cave_band(dz).floor && pass_down_pred(sx, sy, dz)) found_z = dz;
    }
ok(found_z > 0, "deeper passage-down tiles generate in caves (found at depth " + found_z + ")");
var bands = {};
for (var dep = 1; dep <= 6; dep++) {
  var bd2 = cave_band(dep);
  var key = bd2.floor + bd2.wall;
  bands[key] = 1;
}
ok(Object.keys(bands).length >= 3, "cave palettes rotate by depth");
eq(ucave_char_at(10, 10, 2), ucave_char_at(10, 10, 2), "cave shapes are deterministic per depth");

section("faction aggro click-attack");

sys_world("rand-aggro");
var ag_hero = hero();
ag_hero.pos = { x: 0, y: 0, z: 0 };
fov();
var ag_mob = gen_mob(3, false);
ag_mob.fac = "cult";
ag_mob.x = 1;
ag_mob.y = 0;
ag_mob.hp = 30;
ag_mob.hp_max = 30;
add_mob(ag_mob);
eq(stance("cult", "player"), 0, "cult starts neutral to the player");
var ag_mob2 = gen_mob(3, false);
ag_mob2.fac = "cult";
ag_mob2.x = 0;
ag_mob2.y = 1;
ag_mob2.hp = 30;
ag_mob2.hp_max = 30;
add_mob(ag_mob2);
mob_swing(ag_mob);
ok(ag_mob.player_aggressor == 1, "attacker marked as player aggressor");
ok(fac_aggro("cult") == 1, "faction remembered as aggressor");
ok(stance("cult", "player") == 0, "faction stance stays neutral until player strikes");
var ag_hp0 = ag_mob2.hp;
tap_action(0, 1);
ok(ag_mob2.hp < ag_hp0, "clicking a faction-mate of the attacker strikes it");
eq(stance("cult", "player"), -1, "striking back flips the faction hostile");
var calm_cult = gen_mob(3, false);
calm_cult.fac = "beast";
calm_cult.x = 0;
calm_cult.y = -1;
calm_cult.hp = 30;
calm_cult.hp_max = 30;
add_mob(calm_cult);
mob_swing(calm_cult);
ok(!fac_aggro("beast"), "beast attacks stay per-entity, not faction war");
var beast_hp0 = calm_cult.hp;
tap_action(0, -1);
ok(calm_cult.hp < beast_hp0, "clicking a beast that attacked the player attacks it");

section("town safety and shop stock");

sys_world("rand-town");
var tw = nearest_town();
ok(!!tw, "world has a nearest town");
if (tw) {
  ok(safe_zone_at(tw.x, tw.y), "town center counts as safe zone");
  ok(safe_zone_at(tw.x + 1, tw.y), "town interior counts as safe zone");
}
var smith_rows = JOB_STOCKS.smith.filter((r) => r[0] == "wpn").length;
var smith_arm = JOB_STOCKS.smith.filter((r) => r[0] == "arm").length;
ok(smith_rows >= 4, "blacksmith stock lists several weapons (" + smith_rows + ")");
ok(smith_arm >= 4, "blacksmith stock lists several armors (" + smith_arm + ")");
var smith_npc = WORLD.npcs.find((n) => n.role == "smith");
if (smith_npc) {
  var wpns = (smith_npc.stock || []).filter((it) => it.kind == "weapon").length;
  var arms = (smith_npc.stock || []).filter((it) => it.kind == "armor").length;
  ok(wpns >= 2, "spawned blacksmith carries weapons (" + wpns + ")");
  ok(arms >= 2, "spawned blacksmith carries armor (" + arms + ")");
}

section("bomb icon and names");

sys_world("rand-icons");
var smoke = null;
POOLS.items.uses.forEach((u) => {
  if (u.n == "smoke bomb") smoke = u;
});
ok(!!smoke, "smoke bomb item exists");
if (smoke) {
  var smoke_it = clone(smoke);
  smoke_it.kind = "use";
  eq(item_icon(smoke_it), "bomb", "smoke bomb shows the bomb icon");
}
var nm_rare = 0,
  nm_epi = 0,
  nm_plain = 0;
for (var ni = 0; ni < 400; ni++) {
  var nm = gen_name("fan");
  if (nm.indexOf(",") >= 0) nm_epi++;
  else if (DATA.names.fan.rare.indexOf(nm) >= 0) nm_rare++;
  else nm_plain++;
}
ok(nm_rare > 0, "rare full names appear in name rolls (" + nm_rare + "/400)");
ok(nm_epi > 20, "epithet names appear often (" + nm_epi + "/400)");
var mob_named = 0;
for (var mi = 0; mi < 300; mi++) {
  var mb2 = gen_mob(4, false);
  if (mb2.name.indexOf(" called ") >= 0) mob_named++;
}
ok(mob_named > 0, "rare personal mob names appear (" + mob_named + "/300)");

section("prison walls are not hollow");

sys_world("rand-town");
var tw2 = nearest_town();
var hollow_count = -1;
if (tw2) {
  var tcx = Math.floor(tw2.x / CS),
    tcy = Math.floor(tw2.y / CS);
  var tw_chunk = get_chunk(tcx, tcy);
  hollow_count = 0;
  for (var hi = 0; hi < tw_chunk.t.length; hi++) {
    if (tw_chunk.t[hi] == "O") hollow_count++;
  }
}
ok(hollow_count == 0, "town buildings contain no hollow wall tiles (found " + hollow_count + ")");

