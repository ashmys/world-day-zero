var TOOL_NAMES = {
  chop: "axe",
  mine: "pickaxe",
  dig: "shovel",
};
var BLD = null;
var INTERACT_VERBS = ["sit", "open", "read", "admire"];

function verb_interacts(verb) {
  if (!verb) return false;
  return INTERACT_VERBS.indexOf(verb) >= 0;
}

function work_site(wx, wy) {
  var tmp_o = obj_at(wx, wy);
  if (tmp_o) {
    var tmp_d = DATA.objs[tmp_o.k];
    return {
      x: wx,
      y: wy,
      kind: "obj",
      o: tmp_o,
      name: tmp_d.name,
      icon: tmp_d.icon,
      tool: tmp_d.tool,
      verb: tmp_d.verb,
      hp: DATA.objs[tmp_o.k].hp,
      dmg: (WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(wx, wy)]) || 0,
      yield: tmp_d.yield || null,
      tile: null,
    };
  }
  var ch = tile_at(wx, wy);
  var tw = DATA.tile_work[ch];
  if (!tw) return null;
  return {
    x: wx,
    y: wy,
    kind: "tile",
    ch: ch,
    name: tw.obj ? DATA.objs[tw.obj].name : DATA.tile_idx[ch] ? DATA.tile_idx[ch].name : ch,
    icon: tw.obj ? DATA.objs[tw.obj].icon : DATA.tile_inspect[ch] || "warn",
    tool: tw.tool,
    verb: tw.verb,
    hp: tw.hp,
    dmg: (WORLD.obj_hp && WORLD.obj_hp[extra_obj_key(wx, wy)]) || 0,
    yield: tw.yield || null,
    tile: tw,
  };
}

function work_site_visible(text) {
  if (!text) return false;
  if (!WORLD.all_seen && !seen_at(text.x, text.y)) return false;
  return true;
}

function work_tool_name(kind) {
  return TOOL_NAMES[kind] || "tool";
}

function work_swing_anim(hero_ent, wx, wy, tmp_s) {
  if (typeof document == "undefined") return;
  if (typeof ent_lunge_start != "function") return;
  var hands = [];
  if (hero_ent.gear.hand_r) hands.push(hero_ent.gear.hand_r);
  if (hero_ent.gear.hand_l) hands.push(hero_ent.gear.hand_l);
  if (!hands.length) hands.push(null);
  var swing_ms = typeof anim_ms == "function" ? anim_ms(240) : 240;
  var snd = "dig";
  if (tmp_s.tool == "chop") snd = "chop";
  else if (tmp_s.tool == "mine") snd = "mine";
  hands.forEach((it, idx) => {
    var wkind = weapon_item_kind(it);
    var fire = () => {
      if (!STATE || STATE.phase != "play" || STATE.dying) return;
      ent_lunge_start(hero_ent, hero_ent.pos.x, hero_ent.pos.y, wx, wy, swing_ms + 80, 0.1);
      fx_attack(hero_ent.pos.x, hero_ent.pos.y, wx, wy, "melee", null, wkind);
      if (idx > 0) AUD.play2d(snd, wx, wy);
    };
    if (idx <= 0) fire();
    else setTimeout(fire, idx * swing_ms);
  });
}

function work_tile(wx, wy, use_verb, allow_bag) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  var hero_ent = hero();
  if (dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y) > 1) {
    log("Too far to work there — step closer.");
    return false;
  }
  var tmp_s = work_site(wx, wy);
  if (!tmp_s) {
    log("Nothing workable there.");
    return false;
  }
  var want_verb = false;
  if (use_verb) want_verb = true;
  if (tmp_s.tool == null) want_verb = true;
  if (tmp_s.kind == "obj") {
    var obj_def = DATA.objs[tmp_s.o.k];
    var interact_verb = null;
    if (obj_def && verb_interacts(obj_def.verb)) interact_verb = obj_def.verb;
    if (interact_verb && (want_verb || !tmp_s.tool)) {
      if (interact_verb == "sit") return work_sit();
      if (interact_verb == "open") return chest_open(wx, wy);
      if (interact_verb == "read") {
        log("You read the old skull a moment. Rest well, whoever you were.", "sys");
        end_turn();
        return true;
      }
      if (interact_verb == "admire") {
        log("You admire the little shrine lantern. It keeps the dark honest.", "sys");
        end_turn();
        return true;
      }
    }
  }
  if (tmp_s.tool == null) {
    log("You douse the " + tmp_s.name + ". The street is darker now.");
    obj_kill(wx, wy, tmp_s.o ? tmp_s.o.k : null);
    if (typeof ent_lunge_cancel == "function") ent_lunge_cancel(hero_ent);
    fx_hit_mark(wx, wy);
    AUD.play2d("break", wx, wy);
    end_turn();
    return true;
  }
  var tool = work_tool_for(hero_ent, tmp_s.tool, allow_bag);
  var hand_ok = false;
  if (!tool) {
    if (tmp_s.kind == "obj") hand_ok = true;
    else if (SET.act_tools == "hands") hand_ok = true;
  }
  if (!tool && !hand_ok) {
    if (has_tool(hero_ent, tmp_s.tool))
      log("You have a " + work_tool_name(tmp_s.tool) + " in your pack — equip it first, or work this tile from the inspect panel.", "warn");
    else log("You need a " + work_tool_name(tmp_s.tool) + " for that. Merchants sell them. You can still batter objects bare-handed, but tiles want tools.", "warn");
    return false;
  }
  var derived_w = calc_derived(hero_ent);
  var hand_dmg = 1 + Math.round((derived_w.atk || 1) * 0.2);
  var dmg = hand_dmg;
  if (tool) dmg = hand_dmg + 3 + (tool.tier || 1);
  if (rnd() < 0.35) dmg++;
  WORLD.obj_hp = WORLD.obj_hp || {};
  var key = extra_obj_key(wx, wy);
  WORLD.obj_hp[key] = (WORLD.obj_hp[key] || 0) + dmg;
  var left = tmp_s.hp - WORLD.obj_hp[key];
  fx_hit_mark(wx, wy);
  work_swing_anim(hero_ent, wx, wy, tmp_s);
  if (left > 0) {
    if (tool) log("You " + tmp_s.verb + " the " + tmp_s.name + " (" + left + "/" + tmp_s.hp + " left).");
    else log("You batter the " + tmp_s.name + " with bare hands (" + left + "/" + tmp_s.hp + " left) — a tool would be much faster.");
    end_turn();
    return true;
  }
  delete WORLD.obj_hp[key];
  var gains = [];
  if (tmp_s.yield) {
    for (var nm in tmp_s.yield) {
      var lo = tmp_s.yield[nm][0],
        hi = tmp_s.yield[nm][1];
      var roll_val = roll(lo, hi);
      if (roll_val <= 0) continue;
      WORLD.ground.push({ kind: "item", x: wx, y: wy, it: gen_mat(nm, roll_val) });
      gains.push(nm + " x" + roll_val);
    }
  }
  if (tmp_s.kind == "obj") obj_kill(wx, wy, tmp_s.o.k);
  else work_break_tile(wx, wy, tmp_s);
  if (typeof ent_lunge_cancel == "function") ent_lunge_cancel(hero_ent);
  log("You " + tmp_s.verb + " the " + tmp_s.name + " apart." + (gains.length ? " It drops " + gains.join(", ") + "." : ""), "good");
  fx_break(wx, wy);
  fx_shake(3, 180);
  AUD.play2d("break", wx, wy);
  ach_count();
  end_turn();
  return true;
}

function work_sit() {
  var hero_ent = hero();
  var derived = calc_derived(hero_ent);
  var was_stam = Math.round(hero_ent.stam || 0);
  hero_ent.stam = Math.min(derived.stam_max, (hero_ent.stam || 0) + 30);
  log("You rest on the chair for a moment. Stamina " + was_stam + " -> " + Math.round(hero_ent.stam) + ".");
  end_turn();
  return true;
}

function chest_loot(wx, wy) {
  var loot_n = 2 + Math.floor(cell_hash(wx, wy, 47) * 3);
  var made = [];
  for (var idx = 0; idx < loot_n; idx++) {
    var kind_roll = cell_hash(wx, wy, 48 + idx * 4);
    var it = null;
    if (kind_roll < 0.4) {
      var mat_name = "wood";
      if (cell_hash(wx, wy, 49 + idx * 4) >= 0.5) mat_name = "stone block";
      it = gen_mat(mat_name, 1 + Math.floor(cell_hash(wx, wy, 50 + idx * 4) * 3));
    } else {
      it = gen_item(1 + Math.floor(cell_hash(wx, wy, 51 + idx * 4) * 2));
    }
    if (it) made.push(it);
  }
  return made;
}

function chest_store(wx, wy) {
  var key = extra_obj_key(wx, wy);
  STATE.chest_store = STATE.chest_store || {};
  if (!STATE.chest_store[key]) {
    var seeded = STATE.chest_open && (STATE.chest_open[key] || (!WORLD.z && STATE.chest_open[wx + "," + wy]));
    STATE.chest_store[key] = seeded ? [] : chest_loot(wx, wy);
    STATE.chest_open = STATE.chest_open || {};
    STATE.chest_open[key] = 1;
  }
  return STATE.chest_store[key];
}

function chest_open(wx, wy) {
  var chest_key = extra_obj_key(wx, wy);
  var owner = typeof town_chest_owner_at == "function" ? town_chest_owner_at(chest_key) : null;
  if (owner) {
    log(owner.name + " keeps this chest locked — the key hangs at their belt.", "warn");
    AUD.play2d("thud", wx, wy);
    return true;
  }
  if (typeof container_open == "function") {
    var fresh = !(STATE.chest_store && STATE.chest_store[chest_key]) && !(STATE.chest_open && STATE.chest_open[chest_key]);
    chest_store(wx, wy);
    container_open(wx, wy, "chest");
    if (fresh) {
      end_turn();
      refresh();
    }
    return true;
  }
  var loot = chest_store(wx, wy);
  if (!loot.length) {
    log("The chest is empty.");
    end_turn();
    return true;
  }
  loot.forEach((lo) => {
    WORLD.ground.push({ kind: "chest", x: wx, y: wy, it: lo });
  });
  STATE.chest_store[extra_obj_key(wx, wy)] = [];
  log("You open the chest and lay out " + loot.length + " finds.", "good");
  AUD.play2d("pickup", wx, wy);
  end_turn();
  return true;
}

function work_break_tile(wx, wy, text) {
  var to = text.tile.to;
  if (to == "_wall") {
    var inside = false;
    for (var dy = -1; dy <= 1 && !inside; dy++)
      for (var dx = -1; dx <= 1 && !inside; dx++) {
        var nch = tile_at(wx + dx, wy + dy);
        if ("FEuD".indexOf(nch) >= 0) inside = true;
      }
    to = inside ? "F" : "t";
    var wild = true;
    for (var dy2 = -2; dy2 <= 2 && wild; dy2++)
      for (var dx2 = -2; dx2 <= 2 && wild; dx2++) {
        if (seen_at(wx + dx2, wy + dy2) && !is_wild(wx + dx2, wy + dy2)) wild = false;
      }
    if (inside) to = "F";
    else if (wild && "bHVLDO".indexOf(text.ch) >= 0) to = "g";
  }
  set_tile(wx, wy, to);
  if (typeof REN != "undefined") REN.tiles_dirty(wx, wy);
  if (typeof fog_touch == "function") fog_touch();
  if (text.ch == "P" && typeof rift_seal_credit == "function") rift_seal_credit(wx, wy);
  fov();
}

function obj_kill(wx, wy, kind) {
  var key = extra_obj_key(wx, wy);
  var was_kind = kind || null;
  if (!was_kind) {
    var tmp_o = obj_at(wx, wy);
    if (tmp_o) was_kind = tmp_o.k;
  }
  STATE.obj_dead[key] = 1;
  if (WORLD.obj_hp) delete WORLD.obj_hp[key];
  if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
  if (typeof obj_regrow_schedule == "function") obj_regrow_schedule(wx, wy, was_kind);
  if (typeof REN != "undefined") REN.tiles_dirty(wx, wy);
  fov();
}

function obj_shot_hit(wx, wy, dmg) {
  var tmp_o = obj_at(wx, wy);
  if (!tmp_o) return false;
  var def = DATA.objs[tmp_o.k];
  WORLD.obj_hp = WORLD.obj_hp || {};
  var key = extra_obj_key(wx, wy);
  WORLD.obj_hp[key] = (WORLD.obj_hp[key] || 0) + dmg;
  var left = def.hp - WORLD.obj_hp[key];
  fx_hit_mark(wx, wy);
  var shot_snd = "chop";
  if (def.tool == "mine") shot_snd = "mine";
  else if (def.tool == "dig") shot_snd = "dig";
  AUD.play2d(shot_snd, wx, wy);
  if (left > 0) {
    log("Your shot thuds into the " + def.name + " (" + Math.max(0, left) + "/" + def.hp + " left) and stops there.");
    return true;
  }
  delete WORLD.obj_hp[key];
  var gains = [];
  if (def.yield) {
    for (var nm in def.yield) {
      var roll_val = roll(def.yield[nm][0], def.yield[nm][1]);
      if (roll_val <= 0) continue;
      WORLD.ground.push({ kind: "item", x: wx, y: wy, it: gen_mat(nm, roll_val) });
      gains.push(nm + " x" + roll_val);
    }
  }
  obj_kill(wx, wy, tmp_o.k);
  log("Your shot breaks the " + def.name + " apart." + (gains.length ? " It drops " + gains.join(", ") + "." : ""), "good");
  fx_break(wx, wy);
  AUD.play2d("break", wx, wy);
  return true;
}

function tile_shot_hit(wx, wy, dmg) {
  var ch = tile_at(wx, wy);
  var tw = DATA.tile_work[ch];
  if (!tw) return false;
  var hp = tw.hp;
  if (!hp) return false;
  WORLD.obj_hp = WORLD.obj_hp || {};
  var key = extra_obj_key(wx, wy);
  WORLD.obj_hp[key] = (WORLD.obj_hp[key] || 0) + dmg;
  var left = hp - WORLD.obj_hp[key];
  fx_hit_mark(wx, wy);
  AUD.play2d("thud", wx, wy);
  if (left > 0) {
    log("Your shot splinters against the " + (DATA.tile_idx[ch] ? DATA.tile_idx[ch].name : ch) + " (" + Math.max(0, left) + "/" + hp + " left).");
    return true;
  }
  delete WORLD.obj_hp[key];
  var gains = [];
  if (tw.yield) {
    for (var nm2 in tw.yield) {
      var roll_val2 = roll(tw.yield[nm2][0], tw.yield[nm2][1]);
      if (roll_val2 <= 0) continue;
      WORLD.ground.push({ kind: "item", x: wx, y: wy, it: gen_mat(nm2, roll_val2) });
      gains.push(nm2 + " x" + roll_val2);
    }
  }
  work_break_tile(wx, wy, { ch: ch, tile: tw });
  log("Your shot brings the " + (DATA.tile_idx[ch] ? DATA.tile_idx[ch].name : ch) + " down." + (gains.length ? " It drops " + gains.join(", ") + "." : ""), "good");
  fx_break(wx, wy);
  AUD.play2d("break", wx, wy);
  return true;
}

function build_check(wx, wy, tmp_b) {
  var hero_ent = hero();
  if (wx == hero_ent.pos.x && wy == hero_ent.pos.y) return "Pick a tile next to you, not under your own feet.";
  if (dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y) > 1) return "Too far — pick a tile next to you.";
  if (mob_at(wx, wy) || npc_at(wx, wy)) return "Something is standing there.";
  if (obj_at(wx, wy)) return "An object already stands there — work it first.";
  if (ground_at(wx, wy)) return "Items on the tile — pick them up first.";
  for (var nm in tmp_b.cost) {
    if (count_mat(hero_ent, nm) < tmp_b.cost[nm]) return "Needs " + tmp_b.cost[nm] + " " + nm + ".";
  }
  if (tmp_b.tile) {
    var tile_ent = DATA.tile_idx[tmp_b.tile];
    var cur = DATA.tile_idx[tile_at(wx, wy)];
    if (tmp_b.tile == "O" || tmp_b.tile == "D" || tmp_b.tile == "E") {
      if (!cur || !cur.pass) return "That tile is blocked.";
    } else if (!cur || !cur.pass) return "That tile is blocked.";
  }
  return null;
}

function build_place(wx, wy, id) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return false;
  var tmp_b = null;
  DATA.builds.forEach((bb) => {
    if (bb.id == id) tmp_b = bb;
  });
  if (!tmp_b) return false;
  var err = build_check(wx, wy, tmp_b);
  if (err) {
    log("Build failed: " + err, "warn");
    return false;
  }
  var hero_ent = hero();
  for (var nm in tmp_b.cost) take_mat(hero_ent, nm, tmp_b.cost[nm]);
  if (tmp_b.tile) {
    set_tile(wx, wy, tmp_b.tile);
    if (typeof REN != "undefined") REN.tiles_dirty(wx, wy);
    if (typeof fog_touch == "function") fog_touch();
    fov();
  } else {
    STATE.extra_objs[extra_obj_key(wx, wy)] = tmp_b.obj || tmp_b.id;
    if (typeof obj_at_cache_bump == "function") obj_at_cache_bump();
    if (STATE.chest_open) delete STATE.chest_open[extra_obj_key(wx, wy)];
    if (typeof REN != "undefined") REN.tiles_dirty(wx, wy);
  }
  log("You build a " + tmp_b.name.toLowerCase() + ".", "good");
  fx_break(wx, wy);
  AUD.play2d("place", wx, wy);
  end_turn();
  return true;
}

function build_rows(body, wx, wy) {
  var hero_ent = hero();
  var any = false;
  var sec = elv("div", "li");
  sec.appendChild(elv("div", "nm", "Build here"));
  DATA.builds.forEach((tmp_b) => {
    var cost = [];
    var ok = true;
    for (var nm in tmp_b.cost) {
      cost.push(tmp_b.cost[nm] + " " + nm);
      if (count_mat(hero_ent, nm) < tmp_b.cost[nm]) ok = false;
    }
    if (build_check(wx, wy, tmp_b)) ok = false;
    any = true;
    var row = elv("div", "row");
    row.appendChild(icon_el(tmp_b.icon, 14));
    row.appendChild(elv("span", "nm", tmp_b.name + " (" + cost.join(" + ") + ")"));
    var bt = elv("button", ok ? "pri" : null, "Build");
    bt.disabled = !ok;
    bt.onclick = () => {
      close_modal();
      build_place(wx, wy, tmp_b.id);
      refresh();
    };
    row.appendChild(bt);
    tip_bind(bt, () => tmp_b.desc);
    sec.appendChild(row);
  });
  if (any) body.appendChild(sec);
}

function build_begin(id) {
  if (!STATE || STATE.phase != "play" || STATE.dying) return;
  var tmp_b = null;
  DATA.builds.forEach((bb) => {
    if (bb.id == id) tmp_b = bb;
  });
  if (!tmp_b) return;
  var hero_ent = hero();
  for (var nm in tmp_b.cost) {
    if (count_mat(hero_ent, nm) < tmp_b.cost[nm]) {
      log("Build failed: needs " + tmp_b.cost[nm] + " " + nm + ".", "warn");
      refresh();
      return;
    }
  }
  stop_walk();
  if (typeof TGT !== "undefined" && TGT) {
    TGT = null;
    tgt_chip_hide();
  }
  BLD = { id: id, def: tmp_b };
  if (typeof UI !== "undefined" && UI.panel_open) close_modal();
  if (typeof bld_chip_show == "function") bld_chip_show(tmp_b);
  notify(tmp_b.name + ": tap a highlighted tile — far tiles auto-walk you there first.");
  refresh();
}

function build_cancel(msg) {
  if (!BLD) return;
  BLD = null;
  if (typeof bld_chip_hide == "function") bld_chip_hide();
  if (msg) notify(msg);
  refresh();
}

function build_spot_for(wx, wy) {
  var hero_ent = hero();
  var best = null;
  var bd = 99;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      var ax = wx + dx,
        ay = wy + dy;
      if (!walkable(ax, ay) || mob_at(ax, ay) || npc_at(ax, ay)) continue;
      var d0 = dist(ax, ay, hero_ent.pos.x, hero_ent.pos.y);
      if (d0 < bd) {
        bd = d0;
        best = { x: ax, y: ay };
      }
    }
  return best;
}

function build_tap(wx, wy) {
  if (!BLD) return;
  var hero_ent = hero();
  var dist_val = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
  if (dist_val == 0) {
    notify("Pick a tile next to you, not under your own feet.");
    refresh();
    return;
  }
  if (dist_val <= 1) {
    var def = BLD.def;
    BLD = null;
    bld_chip_hide();
    build_place(wx, wy, def.id);
    refresh();
    return;
  }
  var spot = build_spot_for(wx, wy);
  if (!spot) {
    notify("No free tile to stand on next to there — pick another spot.");
    refresh();
    return;
  }
  start_walk(spot.x, spot.y);
  if (MAP.walk) MAP.walk.then_build = { id: BLD.id, tx: wx, ty: wy };
  notify("Walking to the build spot — " + BLD.def.name + " goes up when you arrive.");
  refresh();
}

function build_arrive(want_build) {
  if (!BLD || !want_build) return;
  var job = want_build;
  var def = BLD.def;
  BLD = null;
  bld_chip_hide();
  var hero_ent = hero();
  if (dist(job.tx, job.ty, hero_ent.pos.x, hero_ent.pos.y) <= 1) {
    build_place(job.tx, job.ty, def.id);
  } else {
    log("Build failed: never reached the spot next to the tile.", "warn");
  }
  refresh();
}

function act_work() {
  var hero_ent = hero();
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      var wx = hero_ent.pos.x + dx,
        wy = hero_ent.pos.y + dy;
      if (!dx && !dy) continue;
      var tmp_s = work_site(wx, wy);
      if (tmp_s && tmp_s.tool && work_tool_for(hero(), tmp_s.tool)) return work_tile(wx, wy);
    }
  return false;
}
