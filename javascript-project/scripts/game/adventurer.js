var ADV_DIVE_MIN = 50;
var ADV_DIVE_MAX = 130;
var ADV_GROUP_NEAR_CAP = 6;
var ENT_CARRY_KG = 30;

function adv_sites_near(wx, wy, max_r) {
  var out = [];
  WORLD.pois.forEach((tmp_p) => {
    if (tmp_p.k != "dungeon") return;
    if (dist(tmp_p.x, tmp_p.y, wx, wy) > max_r) return;
    out.push({ x: tmp_p.x, y: tmp_p.y, name: tmp_p.name || "a dungeon" });
  });
  for (var ring = 3; ring <= max_r && out.length < 3; ring += 3) {
    for (var idx = 0; idx < 16; idx++) {
      var ang = (idx / 16) * Math.PI * 2 + ring * 0.7;
      var cx = Math.round(wx + Math.cos(ang) * ring);
      var cy = Math.round(wy + Math.sin(ang) * ring);
      if (!chunk_ready(cx, cy)) continue;
      if (cave_mouth_at(cx, cy)) {
        out.push({ x: cx, y: cy, name: "a cave mouth" });
        if (out.length >= 3) break;
      }
    }
  }
  return out;
}

function adv_group_ids() {
  var out = {};
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.adv && npc_ent.adv_gid) out[npc_ent.adv_gid] = 1;
  });
  Object.keys(WORLD.layers || {}).forEach((lz) => {
    var lay = WORLD.layers[lz];
    if (!lay || !lay.npcs) return;
    lay.npcs.forEach((npc_ent) => {
      if (npc_ent.adv && npc_ent.adv_gid) out[npc_ent.adv_gid] = 1;
    });
  });
  return Object.keys(out);
}

function adv_count_near(pos, tmp_r) {
  var count = 0;
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.adv && npc_ent.hp > 0 && dist(npc_ent.x, npc_ent.y, pos.x, pos.y) <= tmp_r) count++;
  });
  Object.keys(WORLD.layers || {}).forEach((lz) => {
    var lay = WORLD.layers[lz];
    if (!lay || !lay.npcs) return;
    lay.npcs.forEach((npc_ent) => {
      if (npc_ent.adv && npc_ent.hp > 0 && dist(npc_ent.x, npc_ent.y, pos.x, pos.y) <= tmp_r) count++;
    });
  });
  return count;
}

function adv_spawn_group(bx, by) {
  var sites = adv_sites_near(bx, by, 45);
  if (!sites.length) return 0;
  var site = sites[roll(0, sites.length - 1)];
  var size = 2 + roll(0, 2);
  var gid = uid();
  var made = 0;
  for (var idx = 0; idx < size; idx++) {
    var sx = bx + roll(-2, 2),
      sy = by + roll(-2, 2);
    if (!passable(sx, sy) || mob_at(sx, sy) || npc_at(sx, sy)) continue;
    var adv = gen_npc_wander("adventurer", sx, sy);
    adv.adv = 1;
    adv.adv_gid = gid;
    adv.adv_state = "to_site";
    adv.adv_site = { x: site.x, y: site.y };
    adv.adv_home = { x: sx, y: sy };
    adv.anchor = { x: sx, y: sy };
    adv.anchor_r = 12;
    adv.dive_t = 0;
    adv.adv_z = 0;
    if (!adv.range && chance(0.5)) {
      adv.range = 3;
      adv.ammo = roll(4, 8);
      adv.inv.push(gen_ammo("arrow", adv.ammo));
    }
    add_npc(adv);
    made++;
  }
  if (made) log("A band of adventurers strikes out for " + site.name + ".", "sys");
  return made;
}

function adv_spawn_tick() {
  if (!STATE || STATE.phase != "play" || WORLD.z) return;
  var hero_ent = hero();
  if (adv_count_near(hero_ent.pos, 80) >= ADV_GROUP_NEAR_CAP) return;
  for (var count = 0; count < 24; count++) {
    var wx = hero_ent.pos.x + roll(-18, 18),
      wy = hero_ent.pos.y + roll(-18, 18);
    var dv = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
    if (dv < 10 || dv > 18) continue;
    if (!chunk_ready(wx, wy) || !passable(wx, wy)) continue;
    if (mob_at(wx, wy) || npc_at(wx, wy)) continue;
    if (town_edge_dist(wx, wy) < 3) continue;
    if (safe_zone_at(wx, wy)) continue;
    if (!adv_sites_near(wx, wy, 45).length) continue;
    adv_spawn_group(wx, wy);
    return;
  }
}

function adv_stash_layer(z) {
  WORLD.layers = WORLD.layers || {};
  var lay = WORLD.layers[z];
  if (!lay) lay = WORLD.layers[z] = { chunks: {}, mobs: [], npcs: [], ground: [] };
  if (!lay.npcs) lay.npcs = [];
  if (!lay.mobs) lay.mobs = [];
  if (!lay.ground) lay.ground = [];
  return lay;
}

function adv_enter_depth(npc_ent) {
  var site = npc_ent.adv_site;
  var lay = adv_stash_layer(1);
  ix_zap(npc_ent);
  WORLD.npcs = WORLD.npcs.filter((w) => w !== npc_ent);
  lay.npcs.push(npc_ent);
  npc_ent.adv_z = 1;
  npc_ent.adv_state = "dive";
  npc_ent.dive_t = roll(ADV_DIVE_MIN, ADV_DIVE_MAX);
  npc_ent.dive_due = STATE.turn + npc_ent.dive_t;
  npc_ent.x = site.x;
  npc_ent.y = site.y;
  if (VIS.get(site.x + "," + site.y))
    log(npc_ent.name + " disappears down into " + (npc_ent.adv_site_name || "the dark") + ".", "sys");
  ix_dirty();
}

function adv_stash_tick() {
  if (!STATE || !WORLD || WORLD.z) return;
  Object.keys(WORLD.layers || {}).forEach((lz) => {
    var lay = WORLD.layers[lz];
    if (!lay || !lay.npcs || !lay.npcs.length) return;
    var out = [];
    lay.npcs.forEach((npc_ent) => {
      if (npc_ent.adv && npc_ent.adv_z && STATE.turn >= (npc_ent.dive_due || 0)) {
        npc_ent.x = npc_ent.adv_site.x;
        npc_ent.y = npc_ent.adv_site.y;
        npc_ent.adv_z = 0;
        npc_ent.adv_state = "return";
        out.push(npc_ent);
        if (VIS.get(npc_ent.x + "," + npc_ent.y))
          log(npc_ent.name + " climbs back out of " + (npc_ent.adv_site_name || "the deep") + ".", "sys");
      }
    });
    if (!out.length) return;
    lay.npcs = lay.npcs.filter((w) => out.indexOf(w) < 0);
    out.forEach((npc_ent) => {
      WORLD.npcs.push(npc_ent);
      ix_add(npc_ent, true);
    });
  });
}

function adv_exit_depth(npc_ent) {
  var site = npc_ent.adv_site;
  ix_zap(npc_ent);
  npc_ent.x = site.x;
  npc_ent.y = site.y;
  npc_ent.adv_z = 0;
  npc_ent.adv_state = "return";
  WORLD.npcs.push(npc_ent);
  ix_add(npc_ent, true);
  if (VIS.get(site.x + "," + site.y)) {
    var loot_names = (npc_ent.inv || [])
      .slice(0, 3)
      .map((wx) => wx.name)
      .join(", ");
    log(
      npc_ent.name + " climbs back out of " + (npc_ent.adv_site_name || "the deep") + (loot_names ? ", laden with " + loot_names + "." : "."),
      "sys",
    );
  }
}

function ent_carry_kg(npc_ent) {
  var total = 0;
  (npc_ent.inv || []).forEach((it) => {
    if (!it) return;
    total += item_mass(it).kg || 0;
  });
  return total;
}

function ent_item_kg(it) {
  if (!it) return 1;
  return item_mass(it).kg || 1;
}

function ent_overweight_drop(npc_ent) {
  if (!npc_ent || !npc_ent.inv || !npc_ent.inv.length) return 0;
  var carry = ent_carry_kg(npc_ent);
  if (carry <= ENT_CARRY_KG) return 0;
  var dropped = 0;
  while (ent_carry_kg(npc_ent) > ENT_CARRY_KG && npc_ent.inv.length) {
    var worst = null;
    npc_ent.inv.forEach((it) => {
      if (!worst || (it.price || 0) < (worst.price || 0)) worst = it;
    });
    if (!worst) break;
    var idx = npc_ent.inv.indexOf(worst);
    npc_ent.inv.splice(idx, 1);
    worst.loot_of = npc_ent.id;
    WORLD.ground.push({ kind: "item", x: npc_ent.x, y: npc_ent.y, it: worst });
    dropped++;
    if (VIS.get(npc_ent.x + "," + npc_ent.y))
      log(npc_ent.name + " is too weighed down and drops " + worst.name + ".", "sys");
    if (dropped >= 3) break;
  }
  return dropped;
}

function adv_loot_pick(npc_ent) {
  var taken = 0;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      var wx = npc_ent.x + dx,
        wy = npc_ent.y + dy;
      var hit = null;
      WORLD.ground.forEach((tmp_g) => {
        if (hit) return;
        if (tmp_g.x != wx || tmp_g.y != wy) return;
        if (tmp_g.kind == "item" || tmp_g.kind == "gold") hit = tmp_g;
      });
      if (!hit) continue;
      if (hit.goal) continue;
      if (hit.kind == "gold") {
        npc_ent.gold = (npc_ent.gold || 0) + hit.n;
      } else {
        if (ent_carry_kg(npc_ent) + ent_item_kg(hit.it) > ENT_CARRY_KG) {
          ent_overweight_drop(npc_ent);
          continue;
        }
        hit.it.loot_of = npc_ent.id;
        npc_ent.inv.push(hit.it);
      }
      WORLD.ground = WORLD.ground.filter((tmp_g) => tmp_g !== hit);
      taken++;
      if (VIS.get(wx + "," + wy))
        log(npc_ent.name + " pockets " + (hit.kind == "gold" ? hit.n + " gold" : hit.it.name) + ".", "sys");
      if (taken >= 2) return;
    }
}

function adv_act(npc_ent) {
  if (!npc_ent.adv) return;
  var hero_ent = hero();
  if (dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y) > 40) return;
  var site = npc_ent.adv_site;
  if (!site || (npc_ent.hp != null && npc_ent.hp < npc_ent.hp_max * 0.3)) {
    if (npc_ent.adv_z) {
      adv_exit_depth(npc_ent);
      return;
    }
    npc_ent.adv_state = "return";
  }
  if (npc_ent.adv_z) {
    adv_loot_pick(npc_ent);
    if (STATE.turn >= (npc_ent.dive_due || 0)) adv_exit_depth(npc_ent);
    return;
  }
  if (is_night()) {
    if (npc_ent.adv_state == "to_site") npc_ent.adv_state = "return";
    if (npc_ent.adv_state == "return") {
      var home = npc_ent.adv_home || npc_ent.anchor;
      if (home && dist(npc_ent.x, npc_ent.y, home.x, home.y) > 1) {
        if (chance(0.6)) step_toward(npc_ent, home);
        else npc_wander(npc_ent);
        return;
      }
      npc_ent.adv_state = "camp";
    }
    if (chance(0.3)) npc_wander(npc_ent);
    return;
  }
  if (npc_ent.adv_state == "camp" || npc_ent.adv_state == "return") {
    npc_ent.adv_state = "to_site";
    npc_ent.dive_t = 0;
  }
  if (npc_ent.adv_state == "to_site") {
    if (!site) {
      var sites = adv_sites_near(npc_ent.x, npc_ent.y, 45);
      if (!sites.length) {
        npc_wander(npc_ent);
        return;
      }
      var pick_s = sites[roll(0, sites.length - 1)];
      npc_ent.adv_site = { x: pick_s.x, y: pick_s.y };
      npc_ent.adv_site_name = pick_s.name;
      site = npc_ent.adv_site;
    }
    var leader = adv_group_leader(npc_ent);
    if (leader && leader !== npc_ent && dist(npc_ent.x, npc_ent.y, leader.x, leader.y) > 3) {
      step_toward(npc_ent, leader);
      return;
    }
    if (dist(npc_ent.x, npc_ent.y, site.x, site.y) <= 1) {
      if (!npc_ent.adv_z) adv_enter_depth(npc_ent);
      return;
    }
    step_toward(npc_ent, site);
    return;
  }
  npc_wander(npc_ent);
}

function adv_group_leader(npc_ent) {
  var best = null;
  WORLD.npcs.forEach((npc_ent2) => {
    if (!npc_ent2.adv || npc_ent2.adv_gid != npc_ent.adv_gid) return;
    if (npc_ent2.hp != null && npc_ent2.hp <= 0) return;
    if (npc_ent2.adv_z) return;
    if (!best || npc_ent2.id < best.id) best = npc_ent2;
  });
  return best;
}
