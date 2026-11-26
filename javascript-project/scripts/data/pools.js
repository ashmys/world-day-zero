var POOLS = null;

function build_pools() {
  POOLS = clone(DATA);
  POOLS.custom_enemies = [];
  POOLS.custom_items = [];
  POOLS.custom_structures = [];
  POOLS.custom_biomes = { fan: [], grim: [], sys: [] };
  MODLIST.forEach((mob_ent) => {
    if (!mob_ent.on) return;
    var tmp_d = mob_ent.data || {};
    if (tmp_d.enemies) POOLS.custom_enemies = POOLS.custom_enemies.concat(tmp_d.enemies);
    if (tmp_d.items) POOLS.custom_items = POOLS.custom_items.concat(tmp_d.items);
    if (tmp_d.classes) POOLS.classes = POOLS.classes.concat(tmp_d.classes);
    if (tmp_d.origins) POOLS.origins = POOLS.origins.concat(tmp_d.origins);
    if (tmp_d.races) POOLS.races = POOLS.races.concat(tmp_d.races);
    if (tmp_d.events) POOLS.dilemma = POOLS.dilemma.concat(tmp_d.events);
  if (tmp_d.structures) POOLS.custom_structures = POOLS.custom_structures.concat(tmp_d.structures);
    if (tmp_d.biomes)
      tmp_d.biomes.forEach((tmp_b) => {
        if (POOLS.custom_biomes[tmp_b.flav]) POOLS.custom_biomes[tmp_b.flav].push(tmp_b);
      });
    if (tmp_d.names)
      for (var tmp_f in tmp_d.names) {
        if (!POOLS.names[tmp_f]) POOLS.names[tmp_f] = { first: [], epi: [], rare: [] };
        if (tmp_d.names[tmp_f].first)
          POOLS.names[tmp_f].first = POOLS.names[tmp_f].first.concat(tmp_d.names[tmp_f].first);
        if (tmp_d.names[tmp_f].epi)
          POOLS.names[tmp_f].epi = POOLS.names[tmp_f].epi.concat(tmp_d.names[tmp_f].epi);
        if (tmp_d.names[tmp_f].rare)
          POOLS.names[tmp_f].rare = POOLS.names[tmp_f].rare.concat(tmp_d.names[tmp_f].rare);
      }
  });
  BP.defs = {};
  BP._booted = false;
  bp_boot();
}

function mod_item_to_item(ev) {
  var it = {
    id: uid(),
    kind: ev.kind,
    name: ev.name,
    rar: clamp(ev.rar || 1, 1, 4),
    tier: 1,
    text: ev.text || "",
  };
  if (ev.atk) it.atk = ev.atk;
  if (ev.def) it.def = ev.def;
  if (ev.hp) it.hp = ev.hp;
  if (ev.mp) it.mp = ev.mp;
  if (ev.dmg) it.dmg = ev.dmg;
  if (ev.esc) it.esc = 1;
  if (ev.cure) it.cure = 1;
  if (ev.feed) it.feed = ev.feed;
  if (ev.hydr) it.hydr = ev.hydr;
  it.price = ev.price || Math.round(12 + it.rar * 9);
  return it;
}
