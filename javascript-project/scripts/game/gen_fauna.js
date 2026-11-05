function fauna_for_tile(ch) {
  var biome_name = FAUNA_TILE_BIOMES[ch];
  var table = typeof DATA.biome_fauna == "object" && DATA.biome_fauna ? DATA.biome_fauna : null;
  if (table && biome_name && table[biome_name]) return table[biome_name].slice();
  return (FAUNA_TILES[ch] || []).slice();
}

function gen_animal(kind, wx, wy) {
  bp_boot();
  var bp = BP.get("fauna", kind) || BP.get("fauna", "sheep");
  var st = bp.stats;
  var tmp_a = BP.spawn("fauna", bp.id, {
    id: uid(),
    kind: kind,
    x: wx,
    y: wy,
    name: kind,
    fac: "beast",
    hp: st.hp,
    hp_max: st.hp,
    atk: st.atk,
    def: st.def,
    xp: 2,
    gold: 0,
    danger: 1,
    range: 0,
    ammo: 0,
    prey: 1,
    calm: 1,
    icon: bp.icon,
    age: 1 + (hash("aa" + uid()) % 6),
    lifespan: 70 + (hash("lf" + uid()) % 31),
  });
  ent_job_init(tmp_a);
  return tmp_a;
}

function animal_pop(cx, cy, tile_char) {
  var chars = [tile_char];
  if (Array.isArray(tile_char)) chars = tile_char;
  var spots = [];
  chars.forEach((ch) => {
    var kinds = fauna_for_tile(ch);
    if (!kinds.length) return;
    var ck = WORLD.chunks[chunk_key(cx, cy)];
    if (!ck || typeof ck.t != "string") return;
    for (var idx = 0; idx < ck.t.length; idx++) {
      if (ck.t[idx] == ch) spots.push({ t_idx: idx, kinds: kinds });
    }
  });
  if (!spots.length) return 0;
  var plan = [];
  with_rng(seed_text + "fauna" + cx + "_" + cy, function () {
    var want = 1 + roll(0, 2);
    for (var count = 0; count < want; count++) {
      var si = roll(0, spots.length - 1);
      var spot = spots[si];
      plan.push({ t_idx: spot.t_idx, kind: pick(spot.kinds) });
    }
  });
  var made = 0;
  var mid_x = cx * CS + CS / 2,
    mid_y = cy * CS + CS / 2;
  plan.forEach((tmp_p) => {
    var wx = cx * CS + (tmp_p.t_idx % CS);
    var wy = cy * CS + Math.floor(tmp_p.t_idx / CS);
    if (!passable(wx, wy) || mob_at(wx, wy) || npc_at(wx, wy)) return;
    if (fauna_count_near({ x: mid_x, y: mid_y }, 48) >= 18) return;
    add_mob(gen_animal(tmp_p.kind, wx, wy));
    made++;
  });
  return made;
}

function fauna_count_near(pos, tmp_r) {
  var count = 0;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && mob_ent.prey && dist(mob_ent.x, mob_ent.y, pos.x, pos.y) <= tmp_r) count++;
  });
  return count;
}

function fauna_spawn_tick() {
  var hero_ent = hero();
  if (fauna_count_near(hero_ent.pos, 40) >= 6) return;
  if (region_at(hero_ent.pos.x, hero_ent.pos.y).spawn_mul < 0.5 && !chance(0.5)) return;
  var want = 1 + roll(0, 2);
  for (var count = 0; count < 20 && want > 0; count++) {
    var wx = hero_ent.pos.x + roll(-14, 14),
      wy = hero_ent.pos.y + roll(-14, 14);
    var dv = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
    if (dv < 6 || dv > 14) continue;
    if (!chunk_ready(wx, wy) || !passable(wx, wy)) continue;
    if (mob_at(wx, wy) || npc_at(wx, wy)) continue;
    var kinds = fauna_for_tile(tile_at(wx, wy));
    if (!kinds.length) continue;
    add_mob(gen_animal(pick(kinds), wx, wy));
    want--;
  }
}
