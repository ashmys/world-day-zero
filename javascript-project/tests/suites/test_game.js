var hero_ent = hero();
var foe = gen_mob(1, false);
var hp0 = foe.hp;
var g0 = foe.gold;
var boss = gen_mob(3, true);
var hero_ent = hero();
var f0 = hero_ent.feed,
  h0 = hero_ent.hydr;
var meat = gen_cooked_meat();
var feed0 = hero_ent.feed;
var caps = carry_caps(hero_ent);
var heavy = gen_mat("stone block", 4000);
var kg = bag_weight(hero_ent);
var bp1 = BP.get("mob", pick(POOLS.mobs.species[STATE.flavor_key]));
var spawn1 = BP.spawn("mob", bp1.id, { id: uid(), x: 0, y: 0, hp: 10, hp_max: 10, atk: 2, def: 0, xp: 1, gold: 1, danger: 1 });
var inv_n = spawn1.inv.length;
var spawn2 = BP.spawn("mob", bp1.id, { id: uid(), x: 0, y: 0, hp: 10, hp_max: 10, atk: 2, def: 0, xp: 1, gold: 1, danger: 1 });
var npc_bp = BP.get("npc", "elder");
var talk_npc = gen_npc("elder", 3, 4);
var log_n = LOG.lines.length;
var day0 = STATE.day;
var phase = day_phase();
var rp_hostile = [];
var rp_snap = {};
var rp_drifted = [];
var sheep1 = gen_animal("sheep", 0, 0);
var wild_pos = go_wild();
var shoo_spot = find_fauna_spot();
var shoo_mob_ent = null;
var shoo_dx = 0,
  shoo_dy = 0;
var prey_log0 = LOG.lines.length;
var flee_mob = null;
var fauna_table = typeof DATA.biome_fauna == "object" && DATA.biome_fauna ? DATA.biome_fauna : null;
var pop_cx = chunk_of_x(wild_pos.x),
  pop_cy = chunk_of_x(wild_pos.y);
var pop_done = false;
var old_sheep = add_mob(gen_animal("sheep", hero().pos.x + 2, hero().pos.y));
var corpse_spot = { x: old_sheep.x, y: old_sheep.y };
var buried = WORLD.ground.some(
  (tmp_g) =>
    tmp_g.kind == "item" &&
    tmp_g.x == corpse_spot.x &&
    tmp_g.y == corpse_spot.y &&
    /corpse/i.test(tmp_g.it.name),
);
var hero_age0 = hero().age;
var child_npc = add_npc(gen_npc("villager", hero().pos.x + 3, hero().pos.y));
var child_hp0 = child_npc.hp_max;
var bury_npc = add_npc(gen_npc("elder", hero().pos.x + 1, hero().pos.y));
var corpse_pile = { kind: "item", x: hero().pos.x + 2, y: hero().pos.y, it: gen_corpse("humanoid corpse") };
var piles_before = corpse_piles_at(corpse_spot.x, corpse_spot.y);
var piles_after = corpse_piles_at(corpse_spot.x, corpse_spot.y);
var ill_mob = add_mob(gen_animal("cow", hero().pos.x + 2, hero().pos.y));
var old_mob = add_mob(gen_animal("cow", hero().pos.x + 3, hero().pos.y));
var roll_hits = 0;
var roll_sev = 0;
var roll_hits2 = 0;
var dead_npc = add_npc(gen_npc("villager", hero().pos.x + 2, hero().pos.y));
var dead_spot = { x: dead_npc.x, y: dead_npc.y };
var npc_corpse = WORLD.ground.find(
  (tmp_g) =>
    tmp_g.kind == "item" && tmp_g.x == dead_spot.x && tmp_g.y == dead_spot.y && /corpse/i.test(tmp_g.it.name),
);
var fauna_mob = add_mob(gen_animal("chicken", hero().pos.x + 2, hero().pos.y));
var fauna_spot = { x: fauna_mob.x, y: fauna_mob.y };
var ghost_mob = gen_mob(3, false, "mist specter");
var ghost_spot = { x: ghost_mob.x, y: ghost_mob.y };
var bandit_mob = gen_mob(2, false, "bandit cutthroat");
var bandit_spot = { x: bandit_mob.x, y: bandit_mob.y };
var found_corpse = false;
var jmob = gen_mob(3, false);
var jnpc = gen_npc("guard", STATE.hero.pos.x + 1, STATE.hero.pos.y);
var jnpc2 = gen_npc("traveler", STATE.hero.pos.x + 2, STATE.hero.pos.y);
var jhero = gen_hero("reborn", "sword", "human", { job: "smith", age: 30 });
var fa = gen_animal("sheep", STATE.hero.pos.x, STATE.hero.pos.y - 2);

function fauna_spot_ok(hx, hy) {
  if (!mob_terrain(hx, hy)) return null;
  for (var ddy = -1; ddy <= 1; ddy++)
    for (var ddx = -1; ddx <= 1; ddx++) {
      if (!ddx && !ddy) continue;
      if (mob_terrain(hx + ddx, hy + ddy)) return { dx: ddx, dy: ddy };
    }
  return null;
}

function find_fauna_spot() {
  for (var rad = 0; rad < 20; rad++)
    for (var dy = -rad; dy <= rad; dy++)
      for (var dx = -rad; dx <= rad; dx++) {
        var hit = fauna_spot_ok(wild_pos.x + dx, wild_pos.y + dy);
        if (hit) {
          hit.x = wild_pos.x + dx;
          hit.y = wild_pos.y + dy;
          return hit;
        }
      }
  return null;
}

function flee_spot_open(sx, sy) {
  for (var fy = -1; fy <= 1; fy++)
    for (var fx = -1; fx <= 1; fx++) {
      if (!fx && !fy) continue;
      var nx = sx + fx,
        ny = sy + fy;
      if (STATE.hero.pos.x == nx && STATE.hero.pos.y == ny) continue;
      if (mob_terrain(nx, ny) && !mob_at(nx, ny) && !npc_at(nx, ny)) return true;
    }
  return false;
}

function corpse_piles_at(wx, wy) {
  return WORLD.ground.filter(
    (tmp_g) =>
      tmp_g.kind == "item" &&
      tmp_g.x == wx &&
      tmp_g.y == wy &&
      tmp_g.it &&
      /corpse/i.test(tmp_g.it.name),
  ).length;
}

function ill_clear_all() {
  hero().ill = 0;
  WORLD.mobs.forEach((mob_ent) => {
    mob_ent.ill = 0;
  });
  WORLD.npcs.forEach((npc_ent) => {
    npc_ent.ill = 0;
  });
}

suite("bot", "combat factions fauna needs ages");
sys_world("game-core-1");
section("factions and stances");
init_relations();
eq(stance("player", "bandit"), -1, "player hostile to bandits");
eq(stance("player", "undead"), -1, "player hostile to undead");
eq(stance("player", "beast"), 0, "player neutral to beasts");
eq(stance("town", "bandit"), -1, "townfolk hate bandits");
set_stance("player", "beast", -1);
eq(stance("player", "beast"), -1, "stance settable");
section("combat");
foe.x = hero_ent.pos.x + 1;
foe.y = hero_ent.pos.y;
add_mob(foe);
swing(foe);
lt(foe.hp, hp0, "swing damages foe");
mob_die(foe);
ok(!WORLD.mobs.some((wx) => wx.id == foe.id), "dead mob removed");
ok(boss.boss, "boss flagged");
gt(boss.hp, 10, "boss hp scaled");
section("needs");
sys_world("game-needs-1");
hero_ent = hero();
f0 = hero_ent.feed;
h0 = hero_ent.hydr;
end_turn();
lt(hero_ent.feed, f0, "feed decays per turn");
lt(hero_ent.hydr, h0, "hydrate decays per turn");
hero_ent.feed = 20;
feed0 = hero_ent.feed;
hero_ent.bag.push(meat);
use_item(hero_ent.bag.length - 1);
gt(hero_ent.feed, feed0, "cooked meat feeds");
section("carry and mass");
hero_ent.bag.push(heavy);
kg = bag_weight(hero_ent);
gt(kg, 50, "bag weight counts mats");
hero_ent.bag.pop();
section("blueprints");
bp_boot();
ok(bp1 && bp1.id, "mob bp resolves");
spawn1.inv.push({ name: "test" });
eq(spawn2.inv.length, inv_n, "per-spawn comps cloned, not shared");
ok(npc_bp && npc_bp.id, "npc bp resolves");
section("dialog and talk");
ok(TALK && Object.keys(TALK).length > 2, "talk tables exist");
talk_npc.name = "Ada";
chk("say_fill", function () {
  var filled = say_fill("Hi {name}.", talk_npc);
  ok(filled.indexOf("Ada") >= 0, "say_fill injects name");
  var filled2 = say_fill("Hello {player}.", talk_npc);
  ok(filled2.indexOf(entx(hero().name)) >= 0, "say_fill injects player");
});
section("chat and log");
log("Test line one.", "sys");
gt(LOG.lines.length, log_n, "log appends");
log_talk("Rustum", "Hello traveler");
ok(LOG.lines.length > log_n + 1, "talk logged");
ok(DEV_CMDS && DEV_CMDS.length > 0, "dev commands table");
section("mods");

var ls_backup = {};

for (var ls_k in localStorage._m) ls_backup[ls_k] = localStorage._m[ls_k];
localStorage.clear();
MODLIST = [];
global.MODS = {
  starter: {
    name: "Starter Content Pack",
    enemies: [{ name: "Coin Hoarder", danger: 2, hp: 30, atk: 7, gold: 60 }],
    items: [{ kind: "use", name: "Milk Bread", hp: 14, price: 6 }],
    classes: [],
    origins: [],
    biomes: [],
    events: [],
    names: {},
    races: [],
  },
};
mods_load();
build_pools();
ok(POOLS.custom_enemies.some((tmp_e) => tmp_e.name == "Coin Hoarder"), "starter mod enemy loaded");
ok(POOLS.custom_items.some((tmp_i) => tmp_i.name == "Milk Bread"), "starter mod item loaded");
for (var ls_k2 in localStorage._m) delete localStorage._m[ls_k2];
for (var ls_k3 in ls_backup) localStorage._m[ls_k3] = ls_backup[ls_k3];
section("quests");
ok(STATE.quests && STATE.quests.side, "quests initialized");
quest_tick();
ok(true, "quest tick runs");
section("time and day");
for (var idx = 0; idx < 5; idx++) end_turn();
gt(STATE.turn, 5, "turns advance");
ok(STATE.day >= day0, "day advances");
ok(phase, "day phase readable");
section("roleplay mode");
start_run({
  mode: "roleplay",
  size: 3,
  permadeath: false,
  endless: false,
  npcs_on: true,
  origin: "reborn",
  cls: "sword",
  race: "human",
  seed: "rp-mode-1",
  dials: { mob: 1, loot: 1, danger: 1 },
  flavor: { fan: 2, grim: 2, sys: 2 },
});
eq(STATE.roleplay, 1, "roleplay flag set");
for (var rfac in DATA.factions) {
  if (stance("player", rfac) < 0) rp_hostile.push(rfac);
}
eq(rp_hostile.length, 0, "roleplay: no faction hostile to player");
eq(stance("player", "town"), 1, "roleplay: town still allied");
for (var rfac2 in DATA.factions) rp_snap[rfac2] = stance("player", rfac2);
for (var ridx = 0; ridx < 200; ridx++) end_turn();
for (var rfac3 in DATA.factions) {
  if (stance("player", rfac3) != rp_snap[rfac3]) rp_drifted.push(rfac3);
}
eq(rp_drifted.length, 0, "roleplay: drift never changes player stances");
gt(STATE.turn, 195, "roleplay run survived 200 turns");
section("beast talk and shoo");
sys_world("beast-shoo-1");
ok(sheep1, "gen_animal builds");
eq(sheep1.prey, 1, "fauna has prey flag");
eq(sheep1.calm, 1, "fauna starts calm");
eq(sheep1.fac, "beast", "fauna is beast faction");
ok(sheep1.hp >= 6 && sheep1.hp <= 14, "fauna hp in 6..14 band");
ok(sheep1.atk >= 1 && sheep1.atk <= 3, "fauna atk in 1..3 band");
eq(sheep1.icon, "sheep", "fauna icon resolves");
ok(TALK.beast && TALK.beast.sheep.length > 0, "beast talk table exists");
chk("beast_say logs a talk line", function () {
  var talk_n0 = LOG.lines.length;
  beast_say(sheep1);
  ok(LOG.lines.length > talk_n0, "beast_say logged");
});
wild_pos = go_wild();
shoo_spot = find_fauna_spot();
pop_cx = chunk_of_x(wild_pos.x);
pop_cy = chunk_of_x(wild_pos.y);
ok(shoo_spot, "found wild spot pair for fauna tests");
if (shoo_spot) {
  STATE.hero.pos = { x: shoo_spot.x, y: shoo_spot.y };
  ensure_chunks();
  fov();
}
if (shoo_spot) {
  shoo_mob_ent = add_mob(gen_animal("cow", shoo_spot.x + shoo_spot.dx, shoo_spot.y + shoo_spot.dy));
  shoo_dx = shoo_spot.dx;
  shoo_dy = shoo_spot.dy;
}
ok(shoo_mob_ent, "fauna placed adjacent for shoo test");
if (shoo_mob_ent) {
  SET.act_beast = "shoo";
  var shoo_hp0 = shoo_mob_ent.hp;
  var shoo_x0 = shoo_mob_ent.x,
    shoo_y0 = shoo_mob_ent.y;
  var shoo_log0 = LOG.lines.length;
  move_player(shoo_dx, shoo_dy);
  eq(shoo_mob_ent.hp, shoo_hp0, "shoo: no swing, fauna unharmed");
  var shoo_moved = shoo_mob_ent.x != shoo_x0 || shoo_mob_ent.y != shoo_y0;
  var shoo_log_txt = LOG.lines.slice(shoo_log0).map((lx) => lx.base || lx.m).join(" ");
  ok(shoo_moved || /blocks the way/.test(shoo_log_txt), "shoo: fauna moved or blocked log");
}
section("prey flees");
(function place_prey() {
  var hx = STATE.hero.pos.x,
    hy = STATE.hero.pos.y;
  for (var rad = 1; rad <= 6 && !flee_mob; rad++)
    for (var dy = -rad; dy <= rad && !flee_mob; dy++)
      for (var dx = -rad; dx <= rad && !flee_mob; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) != rad) continue;
        var sx = hx + dx,
          sy = hy + dy;
        if (!mob_terrain(sx, sy) || mob_at(sx, sy) || npc_at(sx, sy)) continue;
        for (var ey = -1; ey <= 1; ey++)
          for (var ex = -1; ex <= 1; ex++) {
            if (!ex && !ey) continue;
            var enx = sx + ex,
              eny = sy + ey;
            if (hx == enx && hy == eny) continue;
            if (!mob_at(enx, eny) && !npc_at(enx, eny)) set_tile(enx, eny, "g");
          }
        flee_mob = add_mob(gen_animal("sheep", sx, sy));
        flee_mob.calm = 0;
      }
})();
ok(flee_mob !== null, "prey flee target placed");
if (flee_mob) {
  set_stance("player", "beast", -1);
  var fx0 = flee_mob.x,
    fy0 = flee_mob.y;
  mobs_act();
  mobs_act();
  var flee_moved = flee_mob.x != fx0 || flee_mob.y != fy0;
  ok(flee_moved, "prey flees from hostile player");
  var no_swing = !LOG.lines
    .slice(prey_log0)
    .some((lx) => /sheep hits player/.test(lx.base || lx.m || ""));
  ok(no_swing, "prey never initiated an attack");
  set_stance("player", "beast", 0);
}
section("fauna population");
if (fauna_table) {
  var gf = fauna_for_tile("g");
  eq(gf.join(","), (fauna_table.grass || []).join(","), "biome_fauna grass respected");
} else {
  eq(fauna_for_tile("g").join(","), "sheep,cow,chicken", "fauna fallback table used");
}
eq(fauna_for_tile("s").length, 0, "sand has no fauna");
for (var pdy = -1; pdy <= 1 && !pop_done; pdy++)
  for (var pdx = -1; pdx <= 1 && !pop_done; pdx++) {
    var pop_ck = WORLD.chunks[chunk_key(pop_cx + pdx, pop_cy + pdy)];
    if (!pop_ck || pop_ck.t.indexOf("g") < 0) continue;
    var pop_made = animal_pop(pop_cx + pdx, pop_cy + pdy, "g");
    var pop_made2 = animal_pop(pop_cx + pdx, pop_cy + pdy, "g");
    ok(pop_made <= 3, "animal_pop per-chunk spawn stays small");
    ok(pop_made2 <= pop_made, "animal_pop deterministic, no double spawn");
    pop_done = true;
  }
if (!pop_done) ok(true, "no grass chunk nearby to pop (skipped)");
fauna_spawn_tick();
ok(fauna_count_near(wild_pos, 40) <= 26, "fauna cap stays tight");
section("ages and burial");
sys_world("age-tick-1");
hero_ent = hero();
old_sheep.x = hero_ent.pos.x + 2;
old_sheep.y = hero_ent.pos.y;
child_npc.x = hero_ent.pos.x + 3;
child_npc.y = hero_ent.pos.y;
bury_npc.x = hero_ent.pos.x + 1;
bury_npc.y = hero_ent.pos.y;
ill_mob.x = hero_ent.pos.x + 2;
ill_mob.y = hero_ent.pos.y;
old_mob.x = hero_ent.pos.x + 3;
old_mob.y = hero_ent.pos.y;
corpse_pile.x = hero_ent.pos.x + 2;
corpse_pile.y = hero_ent.pos.y;
if (WORLD.mobs.indexOf(old_sheep) < 0) add_mob(old_sheep);
if (WORLD.npcs.indexOf(child_npc) < 0) add_npc(child_npc);
if (WORLD.npcs.indexOf(bury_npc) < 0) add_npc(bury_npc);
if (WORLD.mobs.indexOf(ill_mob) < 0) add_mob(ill_mob);
if (WORLD.mobs.indexOf(old_mob) < 0) add_mob(old_mob);
hero_age0 = hero().age;
corpse_spot = { x: old_sheep.x, y: old_sheep.y };
old_sheep.age = old_sheep.lifespan - 1;
needs_age_tick();
ok(!WORLD.mobs.some((wx) => wx.id == old_sheep.id), "entity at lifespan dies of old age");
buried = WORLD.ground.some(
  (tmp_g) =>
    tmp_g.kind == "item" &&
    tmp_g.x == corpse_spot.x &&
    tmp_g.y == corpse_spot.y &&
    /corpse/i.test(tmp_g.it.name),
);
ok(buried, "old age death leaves a corpse");
eq(hero().age, hero_age0 + 1, "hero ages one year per tick");
needs_age_tick();
child_npc.child = 1;
child_npc.age = 15;
child_npc.hp = 6;
child_npc.hp_max = 6;
child_hp0 = child_npc.hp_max;
needs_age_tick();
eq(child_npc.age, 16, "child reaches 16");
eq(child_npc.child, 0, "child flag cleared at 16");
eq(child_npc.hp_max, child_hp0 + 2, "adult upgrade adds 2 hp");
bury_npc.anchor = { x: bury_npc.x, y: bury_npc.y };
bury_npc.wander = 1;
piles_before = corpse_piles_at(corpse_spot.x, corpse_spot.y);
WORLD.ground.push(corpse_pile);
for (var bidx = 0; bidx < 8; bidx++) town_bury_tick();
piles_after = corpse_piles_at(corpse_spot.x, corpse_spot.y);
ok(piles_after < piles_before, "bury tick removes corpse piles");
eq(piles_after, 0, "bury tick clears the tile");
ok(LOG.lines.some((lx) => /bury their dead/.test(lx.base || lx.m || "")), "bury log line present");
section("illness");
eq(ill_chance_for(30), 0.002, "ill chance under 50");
eq(ill_chance_for(50), 0.008, "ill chance 50-69");
eq(ill_chance_for(69), 0.008, "ill chance late 60s");
eq(ill_chance_for(70), 0.025, "ill chance 70-84");
eq(ill_chance_for(85), 0.06, "ill chance 85 plus");
eq(ill_chance_for(null), 0.002, "ill chance null age defaults");
ill_mob.age = 30;
ill_mob.ill = 25;
ill_mob.hp = 10;
needs_ill_drip_tick();
eq(ill_mob.ill, 24, "ill counter decrements");
eq(ill_mob.hp, 9, "ill drip deals 1 damage per 25 turns");
old_mob.age = 90;
old_mob.ill = 8;
old_mob.hp = 10;
needs_ill_drip_tick();
eq(old_mob.hp, 9, "old ill drip scales to 1 per 8");
ok(cure_ill(old_mob), "cure_ill clears illness");
eq(old_mob.ill, 0, "ill zero after cure");
set_seed("ill-roll-1");
for (var ill_i = 0; ill_i < 2000; ill_i++) {
  ill_clear_all();
  needs_ill_roll_tick();
  if (hero().ill) {
    roll_hits++;
    if (!roll_sev) roll_sev = hero().ill;
  }
}
set_seed("ill-roll-1");
for (var ill_j = 0; ill_j < 2000; ill_j++) {
  ill_clear_all();
  needs_ill_roll_tick();
  if (hero().ill) roll_hits2++;
}
eq(roll_hits, roll_hits2, "disease rolls deterministic under pinned rng");
ok(roll_hits <= 40, "young hero illness rare over 2000 rolls");
ok(roll_sev == 0 || (roll_sev >= 200 && roll_sev < 400), "ill severity in 200..399 band under 85");
hero().ill = 0;
section("npc corpse");
sys_world("npc-corpse-1");
dead_npc.x = hero().pos.x + 2;
dead_npc.y = hero().pos.y;
if (WORLD.npcs.indexOf(dead_npc) < 0) add_npc(dead_npc);
dead_spot = { x: dead_npc.x, y: dead_npc.y };
npc_die(dead_npc, "test");
npc_corpse = WORLD.ground.find(
  (tmp_g) =>
    tmp_g.kind == "item" && tmp_g.x == dead_spot.x && tmp_g.y == dead_spot.y && /corpse/i.test(tmp_g.it.name),
);
ok(npc_corpse, "npc_die leaves a corpse item");
section("mode balance loop");
MODES.forEach((md) => {
  chk("mode " + md.id + " full pass", function () {
    start_run({
      mode: md.id,
      size: 3,
      permadeath: !!md.pd,
      endless: false,
      npcs_on: true,
      origin: "reborn",
      cls: "sword",
      race: "human",
      seed: "mode-" + md.id,
      dials: { mob: 1, loot: 1, danger: 1 },
      flavor: { fan: 2, grim: 2, sys: 2 },
    });
    eq(STATE.mode, md.id, md.id + " mode applied");
    ok(hero().age >= 18 && hero().age <= 90, md.id + " hero age in band");
    if (md.id == "easy") eq(STATE.dials.mob, 0.8, "easy mob dial");
    if (md.id == "hard") {
      eq(STATE.dials.mob, 1.35, "hard mob dial");
      eq(STATE.dials.loot, 1.2, "hard loot dial");
    }
    if (md.id == "nightmare") {
      eq(STATE.dials.mob, 1.8, "nightmare mob dial");
      eq(STATE.dials.loot, 0.9, "nightmare loot dial");
      ok(STATE.permadeath, "nightmare permadeath");
    }
    if (md.id == "normal" || md.id == "reborn" || md.id == "custom") {
      eq(STATE.dials.mob, 1, md.id + " mob dial default");
      eq(STATE.dials.loot, 1, md.id + " loot dial default");
    }
    if (md.id == "random") {
      ok(STATE.dials.mob >= 0.5 && STATE.dials.mob <= 2, "random mob dial in range");
    }
    if (md.id == "roleplay") {
      eq(STATE.roleplay, 1, "roleplay flag in mode loop");
      var loop_hostile = [];
      for (var lfac in DATA.factions) {
        if (stance("player", lfac) < 0) loop_hostile.push(lfac);
      }
      eq(loop_hostile.length, 0, "roleplay loop: no hostile factions");
    }
    chk(md.id + " headless death path", function () {
      hurt_hero(9999, "mode test death.");
    });
    if (md.pd) eq(STATE.phase, "dead", md.id + " permadeath ends run");
    else eq(STATE.phase, "play", md.id + " headless revive restores play");
  });
});
section("mob corpse variety");
sys_world("corpse-variety-1");
mob_die(fauna_mob, "test");
ok(
  WORLD.ground.some(
    (tmp_g) => tmp_g.kind == "item" && tmp_g.x == fauna_spot.x && tmp_g.y == fauna_spot.y && tmp_g.it.name == "beast corpse",
  ),
  "fauna death always leaves beast corpse",
);
ghost_mob.fac = "undead";
ghost_mob.x = hero().pos.x + 4;
ghost_mob.y = hero().pos.y;
add_mob(ghost_mob);
WORLD.ground = WORLD.ground.filter((tmp_g) => !(tmp_g.kind == "item" && tmp_g.x == ghost_spot.x && tmp_g.y == ghost_spot.y));
mob_die(ghost_mob, "test");
ok(
  !WORLD.ground.some((tmp_g) => tmp_g.kind == "item" && tmp_g.x == ghost_spot.x && tmp_g.y == ghost_spot.y && /corpse/i.test(tmp_g.it.name)),
  "undead leave no corpse",
);
bandit_mob.x = hero().pos.x + 3;
bandit_mob.y = hero().pos.y;
add_mob(bandit_mob);
for (var tries = 0; tries < 20 && !found_corpse; tries++) {
  WORLD.ground = WORLD.ground.filter((tmp_g) => !(tmp_g.kind == "item" && tmp_g.x == bandit_spot.x && tmp_g.y == bandit_spot.y && /corpse|meat/.test(tmp_g.it.name)));
  mob_die(bandit_mob, "test");
  found_corpse = WORLD.ground.some(
    (tmp_g) =>
      tmp_g.kind == "item" && tmp_g.x == bandit_spot.x && tmp_g.y == bandit_spot.y && /humanoid corpse|raw meat/.test(tmp_g.it.name),
  );
  if (!found_corpse) {
    bandit_mob = gen_mob(2, false, "bandit cutthroat");
    bandit_mob.x = bandit_spot.x;
    bandit_mob.y = bandit_spot.y;
    add_mob(bandit_mob);
  }
}
ok(found_corpse, "bandit death leaves corpse or meat");
section("entity ages and jobs");
ok(typeof jmob.age == "number" && jmob.age >= 0, "mob has age");
ok(typeof jmob.lifespan == "number" && jmob.lifespan > 40, "mob has lifespan");
ok(DATA.jobs[job_of(jmob)], "mob job resolves to DATA.jobs");
ok(typeof age_text(jmob) == "string" && / years$/.test(age_text(jmob)), "age_text formats years");
ok(jnpc.job == "guard", "guard role maps to guard job");
ok(DATA.jobs[jnpc2.job], "traveler gets a civilian job");
ok(typeof jnpc2.age == "number", "wander npc has age");
eq(jhero.job, "smith", "hero keeps chosen job");
ok(typeof job_flat(jhero, "atk") == "number", "job_flat runs for hero");
ok(job_skill(jnpc) && job_skill(jnpc).name, "job skill exposed");
ok(fa.job == "grazer", "fauna graze as grazers");
