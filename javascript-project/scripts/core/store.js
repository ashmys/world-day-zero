var LSP = "";
var LSP_LEGACY = "UW_";
var VFS_LEGACY = "UW_file_";
var LS_MEM = {};
var ACH = {
  earned: {},
  seen: {},
  endings: {},
  counters: {
    kills: 0,
    bosses: 0,
    gold: 0,
    buys: 0,
    floors: 0,
    steps: 0,
    towns: 0,
    lairs: 0,
    deaths: 0,
  },
  seeds: [],
  loaded: 0,
};

function ls_idb_pull(done) {
  if (typeof vfs_idb_op != "function") {
    if (done) done();
    return;
  }
  vfs_idb_op("files", "keys").then((keys) => {
    var hits = [];
    (keys || []).forEach((key) => {
      if (key.indexOf("slot_") == 0 || key.indexOf(LSP_LEGACY) == 0) hits.push(key);
    });
    var pulls = hits.map((key) =>
      vfs_idb_op("files", "get", key).then((val) => {
        if (typeof val == "string") LS_MEM[key] = val;
      }),
    );
    Promise.all(pulls).then(() => {
      if (done) done();
    });
  }).catch(() => {
    if (done) done();
  });
}

function storage_migrate() {
  try {
    var drop = [];
    for (var idx = 0; idx < localStorage.length; idx++) {
      var key = localStorage.key(idx);
      if (key.indexOf(VFS_LEGACY) == 0) {
        var path = key.slice(VFS_LEGACY.length);
        if (localStorage.getItem(path) == null) localStorage.setItem(path, localStorage.getItem(key));
        drop.push(key);
      } else if (key.indexOf(LSP_LEGACY) == 0) {
        var short_k = key.slice(LSP_LEGACY.length);
        if (localStorage.getItem(short_k) == null) localStorage.setItem(short_k, localStorage.getItem(key));
        drop.push(key);
      }
    }
    drop.forEach((key) => localStorage.removeItem(key));
  } catch (err) {}
}

function ls_get(key) {
  if (LS_MEM[key] != null) {
    try {
      return JSON.parse(LS_MEM[key]);
    } catch (err) {
      return null;
    }
  }
  try {
    var raw = localStorage.getItem(LSP + key);
    if (raw == null && LSP_LEGACY) raw = localStorage.getItem(LSP_LEGACY + key);
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

function ls_set(key, val) {
  var text = "";
  try {
    text = JSON.stringify(val);
  } catch (err) {
    return;
  }
  try {
    localStorage.setItem(LSP + key, text);
    delete LS_MEM[key];
  } catch (err) {
    LS_MEM[key] = text;
    if (typeof vfs_ls_idb_put == "function") vfs_ls_idb_put(LSP + key, text);
  }
}

function ls_del(key) {
  var del_keys = [LSP + key, LSP_LEGACY + key];
  del_keys.forEach((tmp_k) => {
    delete LS_MEM[tmp_k];
    try {
      localStorage.removeItem(tmp_k);
    } catch (err) {}
    if (typeof vfs_idb_op == "function") vfs_idb_op("files", "del", tmp_k);
  });
}

function ach_load() {
  var tmp_a = ls_get("ach");
  if (tmp_a) {
    ACH.earned = tmp_a.earned || {};
    ACH.seen = tmp_a.seen || {};
    ACH.endings = tmp_a.endings || {};
    ACH.counters = tmp_a.counters || ACH.counters;
    ACH.seeds = tmp_a.seeds || [];
    ACH.loaded = tmp_a.loaded || 0;
  }
}

function ach_save() {
  ls_set("ach", ACH);
}

function ach_blocked() {
  if (!STATE || !STATE.mode) return false;
  if (STATE.mode == "custom") return false;
  if (STATE.dev_run) return true;
  if (SET.dev_mode) return true;
  return false;
}

function ach_earn(id) {
  if (ACH.earned[id]) return;
  if (ach_blocked()) return;
  var tmp_d = DATA.achs.find((tmp_a) => tmp_a.id == id);
  if (!tmp_d) return;
  ACH.earned[id] = 1;
  notify("Achievement: " + tmp_d.name);
  ach_save();
  if (STATE && STATE.phase == "play" && STATE.hero && STATE.hero.hp > 0) auto_save();
}

function ach_count() {
  var tmp_c = ACH.counters;
  if (tmp_c.kills >= 10) ach_earn("slay10");
  if (tmp_c.kills >= 50) ach_earn("slay50");
  if (tmp_c.kills >= 200) ach_earn("slay200");
  if (tmp_c.bosses >= 5) ach_earn("boss5");
  if (tmp_c.buys >= 10) ach_earn("trader");
  if (tmp_c.steps >= 1000) ach_earn("walk1k");
  if (tmp_c.towns >= 5) ach_earn("town5");
  if (tmp_c.lairs >= 3) ach_earn("lair3");
  if (tmp_c.floors >= 10) ach_earn("deep10");
  if (STATE && STATE.hero) {
    if (STATE.hero.gold >= 500) ach_earn("rich");
    if (STATE.turn >= 100) ach_earn("surv100");
    if (STATE.act >= 5) ach_earn("act5");
    if (STATE.act >= 8) ach_earn("act8");
    if (STATE.hero.bag.length >= 10) ach_earn("cart");
    if (STATE.npcs.comps.some((npc_ent) => npc_ent.bond >= 5)) ach_earn("bond5");
  }
}

function ach_see_end(key) {
  if (ach_blocked()) return;
  ACH.seen[key] = 1;
  var names = Object.keys(ACH.seen).length;
  if (names >= 3) ach_earn("end3");
  if (names >= 8) ach_earn("end8");
  ach_save();
}

function ach_note_seed(text) {
  if (ach_blocked()) return;
  if (ACH.seeds.indexOf(text) < 0) ACH.seeds.push(text);
  if (ACH.seeds.length >= 3) ach_earn("seeds3");
  ach_save();
}

function ach_snapshot() {
  return {
    earned: clone(ACH.earned),
    seen: clone(ACH.seen),
    endings: clone(ACH.endings || {}),
    counters: clone(ACH.counters),
    seeds: ACH.seeds.slice(),
    loaded: ACH.loaded,
  };
}

function ach_merge(snap) {
  if (!snap) return 0;
  var add = 0;
  if (snap.earned)
    for (var key in snap.earned)
      if (!ACH.earned[key]) {
        ACH.earned[key] = 1;
        add++;
      }
  if (snap.seen)
    for (var k2 in snap.seen)
      if (!ACH.seen[k2]) {
        ACH.seen[k2] = snap.seen[k2];
        add++;
      }
  if (snap.counters)
    for (var tmp_c in snap.counters)
      ACH.counters[tmp_c] = Math.max(ACH.counters[tmp_c] || 0, snap.counters[tmp_c] || 0);
  if (snap.endings)
    for (var tmp_e in snap.endings)
      ACH.endings[tmp_e] = Math.max(ACH.endings[tmp_e] || 0, snap.endings[tmp_e] || 0);
  if (snap.seeds)
    snap.seeds.forEach((text) => {
      if (ACH.seeds.indexOf(text) < 0) ACH.seeds.push(text);
    });
  ACH.loaded = Math.max(ACH.loaded, snap.loaded || 0);
  ach_save();
  return add;
}

function perk_list() {
  var list = {};
  for (var id in ACH.earned) {
    var tmp_d = DATA.achs.find((tmp_a) => tmp_a.id == id);
    if (tmp_d && tmp_d.perk) for (var key in tmp_d.perk) list[key] = (list[key] || 0) + tmp_d.perk[key];
  }
  return list;
}

function unlock_list() {
  var list = [];
  if (ACH.earned.end3) list.push("fallen");
  if (ACH.earned.deep10) list.push("gatecrash");
  return list;
}

function pack_world() {
  var hero_ent = hero();
  var arr = [];
  for (var key in WORLD.chunks) {
    var chunk = WORLD.chunks[key];
    var vis = 0;
    if (chunk.visited) vis = 1;
    var seen_any = chunk.seen.some((val) => val) ? 1 : 0;
    arr.push({
      k: key,
      v: vis,
      s: seen_any,
      d: dist(chunk.cx, chunk.cy, chunk_of_x(hero_ent.pos.x), chunk_of_x(hero_ent.pos.y)),
      sr: rle_pack(chunk.seen),
      t: chunk.t,
    });
  }
  arr.sort((tmp_a, tmp_b) => tmp_b.s - tmp_a.s || tmp_b.v - tmp_a.v || tmp_a.d - tmp_b.d);
  arr = arr.slice(0, 240).map((tmp_c) => ({ k: tmp_c.k, v: tmp_c.v, s: tmp_c.sr, t: tmp_c.t }));
  var other_z = 1;
  if (WORLD.z >= 1) other_z = 0;
  var other = null;
  if (WORLD.layers && WORLD.layers[other_z]) {
    var stash = WORLD.layers[other_z];
    var oarr = [];
    for (var okey in stash.chunks) {
      var oc = stash.chunks[okey];
      oarr.push({
        k: okey,
        s: rle_pack(oc.seen),
        t: oc.t,
      });
    }
    oarr = oarr.slice(0, 110);
    other = {
      z: other_z,
      chunks: oarr,
      mobs: stash.mobs,
      npcs: stash.npcs,
      ground: stash.ground,
    };
  }
  return {
    cs: CS,
    chunks: arr,
    z: WORLD.z || 0,
    other: other,
    pois: WORLD.pois,
    towns: WORLD.towns,
    all: WORLD.all_seen || 0,
    mobs: WORLD.mobs,
    ground: WORLD.ground,
    npcs: WORLD.npcs,
  };
}

function chunk_grid_migrate(list) {
  var out = [];
  var parts = {};
  (list || []).forEach((tmp_c) => {
    if (!tmp_c || !tmp_c.t || !tmp_c.k) return;
    if (tmp_c.t.length == CS * CS) {
      out.push(tmp_c);
      return;
    }
    var key_xy = tmp_c.k.split(",");
    var ocx = +key_xy[0],
      ocy = +key_xy[1];
    if (isNaN(ocx) || isNaN(ocy)) return;
    var old_cs = Math.round(Math.sqrt(tmp_c.t.length));
    if (!old_cs || old_cs * old_cs != tmp_c.t.length || old_cs == CS) return;
    var old_seen = rle_unpack(tmp_c.s, old_cs * old_cs);
    for (var ly = 0; ly < old_cs; ly++)
      for (var lx = 0; lx < old_cs; lx++) {
        var idx = ly * old_cs + lx;
        var wx = ocx * old_cs + lx,
          wy = ocy * old_cs + ly;
        var ncx = Math.floor(wx / CS),
          ncy = Math.floor(wy / CS);
        var nk = ncx + "," + ncy;
        if (!parts[nk]) parts[nk] = { cells: {}, n: 0 };
        var slot = (wy - ncy * CS) * CS + (wx - ncx * CS);
        if (parts[nk].cells[slot]) continue;
        parts[nk].cells[slot] = { t: tmp_c.t[idx], s: old_seen[idx] || 0 };
        parts[nk].n++;
      }
  });
  for (var pk in parts) {
    var part = parts[pk];
    if (part.n < CS * CS) continue;
    var nt = "";
    var ns = new Uint8Array(CS * CS);
    var full = true;
    for (var slot2 = 0; slot2 < CS * CS; slot2++) {
      if (!part.cells[slot2]) {
        full = false;
        break;
      }
      nt += part.cells[slot2].t;
      ns[slot2] = part.cells[slot2].s;
    }
    if (!full) continue;
    out.push({ k: pk, v: 1, s: rle_pack(ns), t: nt });
  }
  return out;
}

function unpack_world(tmp_d) {
  if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
  WORLD = {
    chunks: {},
    pois: tmp_d.pois || [],
    towns: tmp_d.towns || [],
    all_seen: tmp_d.all || 0,
    mobs: tmp_d.mobs || [],
    ground: tmp_d.ground || [],
    npcs: tmp_d.npcs || [],
    obj_hp: {},
    z: tmp_d.z || 0,
    layers: {},
  };
  chunk_grid_migrate(tmp_d.chunks).forEach((tmp_c) => {
    var text = tmp_c.k.split(",");
    WORLD.chunks[tmp_c.k] = {
      cx: +text[0],
      cy: +text[1],
      t: tmp_c.t,
      seen: rle_unpack(tmp_c.s, CS * CS),
      visited: !!tmp_c.v,
      pop: 1,
    };
  });
  if (tmp_d.other && tmp_d.other.chunks) {
    var stash = { chunks: {}, mobs: tmp_d.other.mobs || [], npcs: tmp_d.other.npcs || [], ground: tmp_d.other.ground || [] };
    chunk_grid_migrate(tmp_d.other.chunks).forEach((tmp_c) => {
      var text2 = tmp_c.k.split(",");
      stash.chunks[tmp_c.k] = {
        cx: +text2[0],
        cy: +text2[1],
        t: tmp_c.t,
        seen: rle_unpack(tmp_c.s, CS * CS),
        visited: 0,
        pop: 1,
      };
    });
    WORLD.layers[tmp_d.other.z] = stash;
  }
  ix_rebuild();
  if (typeof REN != "undefined" && REN.tiles_dirty) REN.tiles_dirty(null);
  if (typeof sec_comp_reset == "function") sec_comp_reset();
  if (typeof lod_reset == "function") lod_reset();
}

function snap_state() {
  if (typeof pack_sec_masks == "function") pack_sec_masks();
  var tmp_s = clone(STATE);
  tmp_s.log_lines = LOG.lines.slice(-40);
  if (tmp_s.checkpoint) delete tmp_s.checkpoint.checkpoint;
  return tmp_s;
}

function state_migrate(st) {
  if (!st) return;
  if (!st.v || st.v < 4) {
    st.v = 4;
    if (st.time && st.time.clock != null) st.time.clock = st.time.clock * 6;
    if (st.hero) {
      if (st.hero.feed == null) st.hero.feed = 80;
      if (st.hero.hydr == null) st.hero.hydr = 75;
    }
  }
  if (!st.npc_rel) st.npc_rel = {};
  if (!st.fac_aggro) st.fac_aggro = {};
  if (!st.obj_dead) st.obj_dead = {};
  if (!st.extra_objs) st.extra_objs = {};
  if (!st.doors) st.doors = {};
  if (!st.bed_claims) st.bed_claims = {};
  if (!st.house_claims) st.house_claims = {};
  if (!st.chest_open) st.chest_open = {};
  if (!st.chest_store) st.chest_store = {};
  if (!st.town_chests) st.town_chests = {};
  if (!st.obj_regrow) st.obj_regrow = {};
  if (!st.grow_count) st.grow_count = {};
  st.sleep = null;
  if (!st.searched) st.searched = {};
  if (!st.hints) st.hints = {};
  if (st.intro_seen == null) st.intro_seen = 1;
  if (st.ev_cd == null) st.ev_cd = 0;
  if (!st.seen_sec) st.seen_sec = {};
  if (!st.sec_seen) st.sec_seen = {};
  if (!st.rough_known) st.rough_known = {};
  if (!st.dev_run) st.dev_run = 0;
  if (st.death_cause == null) st.death_cause = "";
  if (st.quests && !st.quests.avail) st.quests.avail = [];
  if (st.hero && st.hero.pos && st.hero.pos.z == null) st.hero.pos.z = 0;
  if (st.flavor && st.flavor.xia) {
    st.flavor.grim = st.flavor.xia;
    delete st.flavor.xia;
  }
  if (st.hero && st.hero.cls == "cultiv") st.hero.cls = "mystic";
  if (st.mode == "reborn") st.mode = "normal";
  if (st.hero) {
    if (st.hero.attr_spent == null) st.hero.attr_spent = 0;
    if (st.hero.stat_pts == null) st.hero.stat_pts = 0;
    if (st.hero.extra_passives == null) st.hero.extra_passives = [];
    if (st.hero.neg_skills == null) st.hero.neg_skills = [];
  }
  if (!st.shortcuts) st.shortcuts = null;
  if (!st.counter_debt) st.counter_debt = 0;
}

function slot_name(slot) {
  if (slot == "auto") return "Autosave";
  return "Slot " + slot;
}

function run_dir(slot) {
  if (slot == "auto") return "saves/auto";
  return "saves/slot_" + slot;
}

function run_save_file(slot) {
  return run_dir(slot) + "/save.save";
}

function run_cache_file(slot) {
  return run_dir(slot) + "/chunks.json";
}

function run_meta_file(slot) {
  return run_dir(slot) + "/run.json";
}

function run_meta_write(slot) {
  var info = slot_info(slot);
  if (!info) return null;
  return vfs_write(run_meta_file(slot), info);
}

function slot_file(slot) {
  if (slot == "auto") return "saves/autosave.save";
  return "saves/slot_" + slot + ".save";
}

function slot_file_legacy(slot) {
  if (slot == "auto") return "saves/autosave.json";
  return "saves/slot_" + slot + ".json";
}

function enc_key_bytes(key) {
  var out = [],
    tmp_n = hash(String(key) + "|uw-stream") || 1;
  for (var idx = 0; idx < 64; idx++) {
    tmp_n = Math.imul(tmp_n ^ (idx + 1), 2654435761) >>> 0;
    out.push(tmp_n & 255);
  }
  return out;
}

function save_cipher(text, key) {
  var key_2 = enc_key_bytes(key),
    out = "";
  for (var idx = 0; idx < text.length; idx++) {
    var tmp_c = text.charCodeAt(idx) ^ key_2[idx & 63] ^ ((idx * 31) & 255);
    out += String.fromCharCode(tmp_c);
  }
  return out;
}

function save_encode(payload) {
  var text;
  try {
    text = JSON.stringify(payload);
  } catch (err) {
    return null;
  }
  if (!SET.enc_saves) return text;
  var key = SET.save_key || "unknown-world-vault";
  try {
    return (
      "ENC1|" +
      btoa(unescape(encodeURIComponent(save_cipher(text, key))))
    );
  } catch (e2) {
    return text;
  }
}

function save_decode(str) {
  if (str == null) return null;
  if (typeof str == "object") return str;
  if (typeof str != "string") return null;
  if (str.indexOf("ENC1|") != 0) {
    try {
      return JSON.parse(str);
    } catch (err) {
      return null;
    }
  }
  var key = SET.save_key || "unknown-world-vault";
  try {
    var raw = decodeURIComponent(escape(atob(str.slice(5))));
    var text = save_cipher(raw, key);
    return JSON.parse(text);
  } catch (e2) {
    return null;
  }
}

function save_payload() {
  return {
    v: 7,
    when: Date.now(),
    slot: last_slot(),
    S: snap_state(),
    W: pack_world(),
    ach: ach_snapshot(),
    set: set_snapshot(),
    mods: mod_snapshot(),
  };
}

function last_slot() {
  return (STATE && STATE.slot) || "auto";
}

function slot_cache_payload() {
  if (!SET.world_cache || !CHUNK_CACHE.on) return null;
  return { v: 1, when: Date.now(), chunks: CHUNK_CACHE.chunks };
}

function save_to(slot, silent) {
  if (!STATE || STATE.phase == "dead") return;
  var t0 = performance.now();
  var payload = save_payload();
  var enc = save_encode(payload);
  if (!enc) return;
  ls_set("slot_" + slot, enc);
  if (typeof save_spin == "function") save_spin(true);
  var writes = [vfs_write(run_save_file(slot), enc)];
  writes.push(vfs_del(slot_file(slot)));
  writes.push(vfs_del(slot_file_legacy(slot)));
  var cache_pay = slot_cache_payload();
  if (cache_pay) writes.push(vfs_write(run_cache_file(slot), cache_pay));
  var meta_p = run_meta_write(slot);
  if (meta_p) writes.push(meta_p);
  Promise.all(
    writes.map((tmp_p) => tmp_p.catch(() => null)),
  ).then(
    () => {
      if (typeof save_spin == "function") save_spin(false);
    },
    () => {
      if (typeof save_spin == "function") save_spin(false);
    },
  );
  if (!silent) notify("Saved: " + slot_name(slot));
  dbg("save_to " + slot + " " + Math.round(performance.now() - t0) + "ms", "save");
}

function slot_pull(slot) {
  if (ls_get("slot_" + slot) != null) return Promise.resolve(true);
  return vfs_read(run_save_file(slot)).then((raw) => {
    if (raw == null) return false;
    ls_store_raw(slot, raw);
    return true;
  });
}

function folder_pull_missing(done) {
  if (VFS.mode != "fs") {
    if (done) done();
    return;
  }
  vfs_list("saves").then((names) => {
    var slots = ["auto"];
    for (var idx = 1; idx <= 100; idx++) slots.push(String(idx));
    var pulls = [];
    slots.forEach((slot) => {
      if (ls_get("slot_" + slot) != null) return;
      var file_name = run_save_file(slot).slice("saves/".length);
      if (names.indexOf(file_name) < 0) return;
      pulls.push(
        vfs_read(run_save_file(slot)).then((raw) => {
          if (raw != null) ls_store_raw(slot, raw);
        }),
      );
    });
    Promise.all(pulls).then(() => {
      if (done) done();
    });
  }).catch(() => {
    if (done) done();
  });
}

function auto_save() {
  save_to("auto", true);
}

function migrate_gear(hero_ent) {
  if (!hero_ent || !hero_ent.gear) return;
  var tmp_g = hero_ent.gear;
  ["weapon", "armor", "trinket"].forEach((key) => {
    if (!tmp_g[key]) return;
    var tmp_t = item_slot(tmp_g[key]);
    if (tmp_t == "hand") tmp_t = "hand_r";
    if (!tmp_g[tmp_t]) tmp_g[tmp_t] = tmp_g[key];
    else if (hero_ent.bag.length < 14) hero_ent.bag.push(tmp_g[key]);
    delete tmp_g[key];
  });
}

function migrate_hero(hero_ent) {
  if (!hero_ent) return;
  migrate_gear(hero_ent);
  if (hero_ent.gear) {
    if (hero_ent.gear.hand_b1 === undefined) hero_ent.gear.hand_b1 = null;
    if (hero_ent.gear.hand_b2 === undefined) hero_ent.gear.hand_b2 = null;
  }
  if (hero_ent.body == null) hero_ent.body = 1;
  if (!hero_ent.tree) hero_ent.tree = {};
  if (hero_ent.skill_pts == null) hero_ent.skill_pts = 0;
  if (hero_ent.age == null) hero_ent.age = 28;
  if (hero_ent.lifespan == null) hero_ent.lifespan = 90 + (hash("lf" + (hero_ent.id || 1)) % 21);
  hero_ent.bag.forEach((it) => {
    if (it && it.kg == null) item_mass(it);
  });
}

function load_from(slot) {
  var tmp_d = save_decode(ls_get("slot_" + slot));
  if (!tmp_d || !tmp_d.W || !tmp_d.W.cs) {
    notify("Save unreadable");
    return false;
  }
  set_seed(tmp_d.S.seed_text);
  STATE = tmp_d.S;
  STATE.slot = slot;
  BASE = STATE.seed_base;
  state_migrate(STATE);
  migrate_hero(STATE.hero);
  if (!STATE.met) STATE.met = {};
  if (!STATE.spot) STATE.spot = {};
  if (!STATE.rel_known) STATE.rel_known = {};
  if (!STATE.quests) init_quests();
  if (tmp_d.set) set_apply(tmp_d.set);
  if (tmp_d.mods) mod_apply(tmp_d.mods);
  unpack_world(tmp_d.W);
  if (typeof swap_world_layer == "function") swap_world_layer(STATE.hero.pos.z || 0);
  var uid_max = 0;
  var uid_scan = (list) => {
    (list || []).forEach((ent) => {
      if (ent && typeof ent.id == "number" && ent.id > uid_max) uid_max = ent.id;
    });
  };
  uid_scan(WORLD.mobs);
  uid_scan(WORLD.npcs);
  Object.keys(WORLD.layers || {}).forEach((lz) => {
    var lay = WORLD.layers[lz];
    if (!lay) return;
    uid_scan(lay.mobs);
    uid_scan(lay.npcs);
  });
  if (UID <= uid_max) UID = uid_max + 1;
  build_pools();
  ach_merge(tmp_d.ach);
  if (STATE.log_lines) LOG.lines = STATE.log_lines;
  STATE.phase = "play";
  enter_game(true);
  fov();
  refresh();
  return true;
}

function del_slot(slot) {
  ls_del("slot_" + slot);
  vfs_del(run_save_file(slot));
  vfs_del(run_cache_file(slot));
  vfs_del(run_meta_file(slot));
  vfs_del(slot_file(slot));
  vfs_del(slot_file_legacy(slot));
  vfs_del("saves/" + slot + ".save");
  vfs_del("saves/" + slot + ".json");
  vfs_rmdir(run_dir(slot));
  if (typeof LS_MEM != "undefined") {
    delete LS_MEM["slot_" + slot];
    delete LS_MEM["UW_slot_" + slot];
  }
}

function vfs_push_all() {
  var slots = ["auto"];
  for (var idx = 1; idx <= 100; idx++) slots.push(String(idx));
  slots.forEach((slot) => {
    var enc = ls_get("slot_" + slot);
    if (enc == null || enc === "") return;
    vfs_write(run_save_file(slot), enc);
    vfs_del(slot_file(slot));
    vfs_del(slot_file_legacy(slot));
    run_meta_write(slot);
  });
  if (CHUNK_CACHE.on && SET.world_cache && CHUNK_CACHE.dirty) cache_flush();
}

function ls_when(slot) {
  var tmp_d = save_decode(ls_get("slot_" + slot));
  return tmp_d && tmp_d.when ? tmp_d.when : 0;
}

function folder_sync_init(done) {
  vfs_init().then((mode) => {
    dbg("vfs mode " + mode, "vfs");
    if (mode != "fs") {
      if (done) done();
      return;
    }
    vfs_list("saves").then((names) => {
      var tracked =
        names.indexOf(".uw") >= 0 || names.indexOf(".savefolder") >= 0;
      var slots = ["auto"];
      for (var idx = 1; idx <= 100; idx++) slots.push(String(idx));
      var pulls = [];
      slots.forEach((slot) => {
        var new_name = run_save_file(slot).slice("saves/".length);
        var flat_name = slot_file(slot).slice("saves/".length);
        var legacy_name = slot_file_legacy(slot).slice("saves/".length);
        var has_new = names.indexOf(new_name) >= 0;
        var has_flat = names.indexOf(flat_name) >= 0;
        var has_legacy = names.indexOf(legacy_name) >= 0;
        if (!has_new && (has_flat || has_legacy)) {
          var old_path = has_flat ? slot_file(slot) : slot_file_legacy(slot);
          pulls.push(
            vfs_read(old_path).then((raw) => {
              var tmp_d = save_decode(raw);
              if (!tmp_d || !tmp_d.S) return;
              if (tmp_d.when > ls_when(slot)) ls_store_raw(slot, raw);
              vfs_write(run_save_file(slot), raw);
              vfs_del(old_path);
            }),
          );
          return;
        }
        if (!has_new) {
          if (tracked && ls_get("slot_" + slot)) ls_del("slot_" + slot);
          return;
        }
        pulls.push(
          vfs_read(run_save_file(slot)).then((raw) => {
            var tmp_d = save_decode(raw);
            if (!tmp_d || !tmp_d.S) return;
            if (tmp_d.when > ls_when(slot)) ls_store_raw(slot, raw);
          }),
        );
      });
      Promise.all(pulls).then(() => {
        if (typeof UI != "undefined" && STATE && STATE.phase == "play") refresh();
        if (done) done();
      });
    });
  });
}

function ls_store_raw(slot, raw) {
  if (typeof raw == "string") {
    try {
      ls_set("slot_" + slot, JSON.parse(raw));
      return;
    } catch (err) {}
    ls_set("slot_" + slot, raw);
    return;
  }
  ls_set("slot_" + slot, raw);
}

function slot_readable(slot) {
  var tmp_d = save_decode(ls_get("slot_" + slot));
  return !!tmp_d && !!tmp_d.S;
}

function slot_info(slot) {
  var tmp_d = save_decode(ls_get("slot_" + slot));
  if (!tmp_d || !tmp_d.S) return null;
  var hero_name = "?",
    hero_lvl = 1;
  if (tmp_d.S.hero) {
    hero_name = tmp_d.S.hero.name;
    hero_lvl = tmp_d.S.hero.lvl;
  }
  return {
    when: tmp_d.when,
    name: hero_name,
    lvl: hero_lvl,
    act: tmp_d.S.act,
    size: tmp_d.S.size,
    world: tmp_d.S.world.name,
    mode: tmp_d.S.mode,
    dead: tmp_d.S.phase == "dead",
    day: tmp_d.S.day || 1,
    seed: tmp_d.S.seed_text,
    clock: tmp_d.S.time && tmp_d.S.time.clock != null ? tmp_d.S.time.clock : 0,
  };
}

function save_clock_text(clock) {
  var hh = Math.floor(clock / 60);
  var mm = Math.round(clock % 60);
  var hs = "" + hh;
  var ms = "" + mm;
  if (hh < 10) hs = "0" + hh;
  if (mm < 10) ms = "0" + mm;
  return hs + ":" + ms;
}

function save_when_text(info) {
  var out = "Day " + (info.day || 1) + ", " + save_clock_text(info.clock || 0);
  if (info.when) out += " · saved " + new Date(info.when).toLocaleString();
  return out;
}

function export_save_text() {
  return save_encode(save_payload());
}

function export_str() {
  return (
    "SAVE1|" +
    btoa(
      unescape(
        encodeURIComponent(
          JSON.stringify({ S: snap_state(), W: pack_world(), ach: ach_snapshot() }),
        ),
      ),
    )
  );
}

function import_str(str) {
  try {
    if (str == null || typeof str != "string") return null;
    str = str.trim();
    if (!str) return null;
    if (str.indexOf("SAVE1|") == 0) str = "UW1|" + str.slice(6);
    if (str.indexOf("UW1|") == 0) {
      var list = JSON.parse(decodeURIComponent(escape(atob(str.slice(4)))));
      if (!list.S || !list.W || !list.W.cs) return null;
      return list;
    }
    var d2 = save_decode(str);
    if (d2 && d2.S && d2.W && d2.W.cs) return d2;
    return null;
  } catch (err) {
    return null;
  }
}

function import_to_slot(str, slot) {
  var tmp_d = import_str(str);
  if (!tmp_d) return false;
  migrate_hero(tmp_d.S.hero);
  if (!tmp_d.S.spot) tmp_d.S.spot = {};
  if (!tmp_d.S.rel_known) tmp_d.S.rel_known = {};
  var payload = { v: 7, when: Date.now(), slot: slot, S: tmp_d.S, W: tmp_d.W, ach: tmp_d.ach, set: tmp_d.set, mods: tmp_d.mods };
  var enc = save_encode(payload);
  if (!enc) return false;
  ls_set("slot_" + slot, enc);
  vfs_write(run_save_file(slot), enc);
  run_meta_write(slot);
  ACH.loaded = 1;
  ach_earn("loaded");
  ach_merge(tmp_d.ach);
  return true;
}

function set_checkpoint() {
  if (!STATE || !STATE.hero) return;
  var tmp_s = clone(STATE);
  tmp_s.log_lines = [];
  delete tmp_s.checkpoint;
  STATE.checkpoint = { S: tmp_s, W: pack_world() };
}

function respawn_fallback() {
  var hero_ent = calc_derived(STATE.hero);
  var tmp_t = nearest_town();
  if (tmp_t) STATE.hero.pos = { x: tmp_t.x, y: tmp_t.y, z: 0 };
  if (typeof swap_world_layer == "function") swap_world_layer(0);
  STATE.hero.hp = Math.max(1, Math.round(hero_ent.hp_max * 0.5));
  STATE.hero.stam = hero_ent.stam_max;
  STATE.hero.poison = null;
  STATE.hero.buff = {};
  STATE.phase = "play";
  ensure_chunks();
  fov();
  log("No checkpoint left. The world spits the player out at the nearest town, half alive.", "bad");
  refresh();
}

function restore_checkpoint() {
  if (!STATE.checkpoint) {
    respawn_fallback();
    return true;
  }
  var cp = STATE.checkpoint;
  set_seed(cp.S.seed_text);
  STATE = clone(cp.S);
  BASE = STATE.seed_base;
  migrate_gear(STATE.hero);
  if (STATE.hero.stat_pts == null) STATE.hero.stat_pts = 0;
  if (STATE.hero.skill_pts == null) STATE.hero.skill_pts = 0;
  STATE.checkpoint = { S: clone(cp.S), W: cp.W };
  unpack_world(cp.W);
  if (typeof swap_world_layer == "function") swap_world_layer(STATE.hero.pos.z || 0);
  var hero_ent = calc_derived(STATE.hero);
  if (STATE.hero.hp <= 0) STATE.hero.hp = Math.max(1, Math.round(hero_ent.hp_max * 0.5));
  STATE.hero.poison = null;
  STATE.hero.buff = {};
  STATE.phase = "play";
  fov();
  log("Time snaps back like a pulled thread.", "sys", "player");
  notify("Checkpoint restored");
  refresh();
  return true;
}
