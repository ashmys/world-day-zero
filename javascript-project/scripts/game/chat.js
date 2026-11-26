var DEV_STATS = ["str", "agi", "int", "vit", "luk"];
var DEV_BUFFS = {
  def: { v: 6, t: 8 },
  shield: { v: 12, t: 8 },
  haul: { t: 12 },
  pack: { t: 12 },
  mp: { t: 8 },
  echo: { t: 8 },
};
var DEV_CMDS = [
  { cmd: "help", fn: dev_cmd_help },
  { cmd: "god", fn: dev_cmd_god },
  { cmd: "heal", fn: dev_cmd_heal },
  { cmd: "tp", fn: dev_cmd_tp },
  { cmd: "give", fn: dev_cmd_give },
  { cmd: "spawn", fn: dev_cmd_spawn },
  { cmd: "buff", fn: dev_cmd_buff },
  { cmd: "debuff", fn: dev_cmd_debuff },
  { cmd: "stat", fn: dev_cmd_stat },
  { cmd: "gold", fn: dev_cmd_gold },
  { cmd: "xp", fn: dev_cmd_xp },
  { cmd: "time", fn: dev_cmd_time },
  { cmd: "day", fn: dev_cmd_day },
  { cmd: "slay", fn: dev_cmd_slay },
  { cmd: "calm", fn: dev_cmd_calm },
];

function dev_parse(str) {
  var text = String(str || "").trim();
  if (text.indexOf("/") != 0) return null;
  var words = text.slice(1).trim().split(/\s+/).filter((tmp_w) => tmp_w);
  if (!words.length) return null;
  return { cmd: words.shift().toLowerCase(), rest: words };
}

function dev_reply(text) {
  log_talk("Dev", text);
}

function dev_num(args, idx, def) {
  var tmp_v = parseFloat(args[idx]);
  if (isNaN(tmp_v)) return def;
  return tmp_v;
}

function dev_split_count(args) {
  var last = parseFloat(args[args.length - 1]);
  if (args.length > 1 && !isNaN(last))
    return {
      name: args.slice(0, -1).join(" "),
      n: clamp(Math.round(last), 1, 20),
    };
  return { name: args.join(" "), n: 1 };
}

function npc_near_player(tmp_r) {
  var hero_ent = hero();
  var best = null,
    bd = 999;
  WORLD.npcs.forEach((npc_ent) => {
    if (npc_ent.hp == null || npc_ent.hp <= 0) return;
    if (stance(npc_ent.fac, "player") < 0) return;
    var dist_val = dist(npc_ent.x, npc_ent.y, hero_ent.pos.x, hero_ent.pos.y);
    if (dist_val <= tmp_r && dist_val < bd) {
      best = npc_ent;
      bd = dist_val;
    }
  });
  return best;
}

function player_say(text) {
  var hero_ent = hero();
  log_talk(hero_ent.name, text);
  if (typeof fx_say == "function") fx_say(hero_ent.pos.x, hero_ent.pos.y, text);
  var tmp_n = npc_near_player(4);
  if (!tmp_n) return;
  var line = npc_chat_line(tmp_n);
  log_talk(tmp_n.name, line);
  if (typeof fx_say == "function") fx_say(tmp_n.x, tmp_n.y, line);
}

function dev_use_item(def) {
  var it = {
    id: uid(),
    kind: "use",
    name: def.n,
    tier: 1,
    rar: 1,
    hp: def.hp || 0,
    mp: def.mp || 0,
    dmg: def.dmg || 0,
    esc: def.esc || 0,
    cure: def.cure || 0,
    luk_up: def.luk || 0,
    torch: def.torch || 0,
    feed: def.feed || 0,
    hydr: def.hydr || 0,
    price: def.price,
  };
  item_mass(it);
  return it;
}

function dev_find_item(name) {
  var low = name.toLowerCase();
  var text = POOLS.items.uses.find((wx) => wx.n.toLowerCase().indexOf(low) >= 0);
  if (text) return dev_use_item(text);
  var text_2 = POOLS.custom_items.find((wx) => wx.name.toLowerCase().indexOf(low) >= 0);
  if (text_2) return mod_item_to_item(text_2);
  var kinds = ["weapon", "armor", "trinket", "pack"];
  for (var idx = 0; idx < kinds.length; idx++) {
    if (low.indexOf(kinds[idx]) >= 0) return gen_item(hero().lvl, kinds[idx]);
  }
  return null;
}

function dev_find_species(name) {
  var low = name.toLowerCase();
  var flavs = POOLS.mobs.species;
  for (var tmp_f in flavs) {
    for (var idx = 0; idx < flavs[tmp_f].length; idx++) {
      if (flavs[tmp_f][idx].toLowerCase().indexOf(low) >= 0) return flavs[tmp_f][idx];
    }
  }
  return null;
}

function dev_passable_spot(wx, wy) {
  if (passable(wx, wy)) return { x: wx, y: wy };
  for (var tmp_r = 1; tmp_r <= 4; tmp_r++) {
    for (var dy = -tmp_r; dy <= tmp_r; dy++) {
      for (var dx = -tmp_r; dx <= tmp_r; dx++) {
        if (passable(wx + dx, wy + dy)) return { x: wx + dx, y: wy + dy };
      }
    }
  }
  return { x: wx, y: wy };
}

function dev_teleport(wx, wy) {
  var hero_ent = hero();
  var spot = dev_passable_spot(Math.round(wx), Math.round(wy));
  hero_ent.pos = { x: spot.x, y: spot.y, z: hero_ent.pos.z || 0 };
  ensure_chunks();
  fov();
  refresh();
}

function dev_cmd_help(args) {
  dev_reply("Commands: " + DEV_CMDS.map((tmp_c) => "/" + tmp_c.cmd).join(" "));
  dev_reply(
    "Examples: /god  /heal  /tp 120 -44  /tp town  /give ration 5  /spawn wolf 3  /buff shield  /debuff poison  /stat str 30  /gold 500  /xp 400  /time 21:30  /day 4  /slay  /calm",
  );
}

function dev_cmd_god(args) {
  STATE.god = !STATE.god;
  if (STATE.god) dev_reply("Immortality ON. HP never drops below 1.");
  else dev_reply("Immortality OFF. Death works again.");
}

function dev_cmd_heal(args) {
  var hero_ent = hero(),
    derived = calc_derived(hero_ent);
  set_hp(derived.hp_max);
  hero_ent.mp = derived.mp_max;
  hero_ent.stam = derived.stam_max;
  hero_ent.poison = null;
  dev_reply("Fully healed: HP " + derived.hp_max + ", MP " + derived.mp_max + ", stamina restored, poison cleared.");
}

function dev_cmd_tp(args) {
  if (args[0] == "town") {
    var tmp_t = nearest_town();
    if (!tmp_t) {
      dev_reply("No town known. Use /tp x y.");
      return;
    }
    dev_teleport(tmp_t.x, tmp_t.y);
    dev_reply("Teleported to town " + tmp_t.name + " at " + tmp_t.x + "," + tmp_t.y + ".");
    return;
  }
  var wx = dev_num(args, 0, NaN),
    wy = dev_num(args, 1, NaN);
  if (isNaN(wx) || isNaN(wy)) {
    dev_reply("Usage: /tp x y  or  /tp town");
    return;
  }
  dev_teleport(wx, wy);
  dev_reply("Teleported to " + Math.round(wx) + "," + Math.round(wy) + ".");
}

function dev_cmd_give(args) {
  if (!args.length) {
    dev_reply("Usage: /give name [count] — tries use items first, then weapon/armor/trinket/pack.");
    return;
  }
  var tmp_p = dev_split_count(args);
  var total = 0;
  for (var idx = 0; idx < tmp_p.n; idx++) {
    var it = dev_find_item(tmp_p.name);
    if (!it) break;
    if (!add_item(it)) break;
    total++;
  }
  if (!total) {
    dev_reply("No item matches \"" + tmp_p.name + "\". Try ration, water flask, weapon, armor, trinket, pack.");
    return;
  }
  dev_reply("Gave " + total + "x " + tmp_p.name + ".");
}

function dev_cmd_spawn(args) {
  if (!args.length) {
    dev_reply("Usage: /spawn name [count] — name is a mob species or part of one.");
    return;
  }
  var tmp_p = dev_split_count(args);
  var found = dev_find_species(tmp_p.name);
  var danger = clamp(hero().lvl + 1, 1, 20);
  var total = 0;
  for (var idx = 0; idx < tmp_p.n; idx++) {
    spawn_near(gen_mob(danger, false, found));
    total++;
  }
  dev_reply("Spawned " + total + "x " + (found || tmp_p.name) + " at danger " + danger + ".");
}

function dev_cmd_buff(args) {
  var text = (args[0] || "").toLowerCase();
  if (!DEV_BUFFS[text]) {
    dev_reply("Buffs: " + Object.keys(DEV_BUFFS).join(", ") + ". Usage: /buff name [turns]");
    return;
  }
  var tmp_b = clone(DEV_BUFFS[text]);
  tmp_b.t = Math.max(1, Math.round(dev_num(args, 1, tmp_b.t)));
  hero().buff[text] = tmp_b;
  dev_reply("Buff " + text + " applied for " + tmp_b.t + " turns.");
}

function dev_cmd_debuff(args) {
  var text = (args[0] || "").toLowerCase();
  if (text != "poison") {
    dev_reply("Debuffs: poison. Usage: /debuff poison [turns]");
    return;
  }
  var tmp_t = Math.max(1, Math.round(dev_num(args, 1, 5)));
  hero().poison = { d: 3 + Math.round(hero().lvl / 3), t: tmp_t };
  dev_reply("Poison applied: " + hero().poison.d + " damage per turn for " + tmp_t + " turns.");
}

function dev_cmd_stat(args) {
  var text = (args[0] || "").toLowerCase();
  var tmp_v = dev_num(args, 1, NaN);
  if (isNaN(tmp_v) || !text) {
    dev_reply("Usage: /stat key value — keys: " + DEV_STATS.join(", ") + ", hp, mp, stam, gold, xp, lvl, skill_pts, feed, hydr, fame, karma");
    return;
  }
  var hero_ent = hero();
  if (DEV_STATS.indexOf(text) >= 0) {
    hero_ent.stats[text] = clamp(Math.round(tmp_v), 1, 99);
    dev_reply("Stat " + text + " set to " + hero_ent.stats[text] + ".");
  } else if (text == "hp") {
    set_hp(Math.round(tmp_v));
    dev_reply("HP set to " + hero_ent.hp + ".");
  } else if (text == "feed" || text == "hydr") {
    hero_ent[text] = clamp(tmp_v, 0, 100);
    dev_reply(text + " set to " + Math.round(hero_ent[text]) + ".");
  } else if (hero_ent[text] != null) {
    hero_ent[text] = Math.max(0, Math.round(tmp_v));
    dev_reply(text + " set to " + hero_ent[text] + ".");
  } else {
    dev_reply("Unknown stat key: " + text + ".");
  }
}

function dev_cmd_gold(args) {
  var tmp_n = Math.round(dev_num(args, 0, 100));
  hero().gold = Math.max(0, hero().gold + tmp_n);
  dev_reply("Gold " + (tmp_n >= 0 ? "+" : "") + tmp_n + " — total " + hero().gold + ".");
}

function dev_cmd_xp(args) {
  var tmp_n = Math.round(dev_num(args, 0, 100));
  gain_xp(Math.max(0, tmp_n));
  dev_reply("Granted " + Math.max(0, tmp_n) + " xp.");
}

function dev_cmd_time(args) {
  var parts = String(args[0] || "").split(":");
  var hh = parseFloat(parts[0]),
    mm = parseFloat(parts[1] || "0");
  if (isNaN(hh)) {
    dev_reply("Usage: /time HH:MM");
    return;
  }
  STATE.time.clock = clamp(Math.round(hh * 60 + (isNaN(mm) ? 0 : mm)), 0, 1439);
  dev_reply("Clock set to " + save_clock_text(STATE.time.clock) + ".");
}

function dev_cmd_day(args) {
  STATE.day = Math.max(1, Math.round(dev_num(args, 0, STATE.day)));
  dev_reply("Day set to " + STATE.day + ".");
}

function dev_cmd_slay(args) {
  var hero_ent = hero();
  var targets = [];
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 8) targets.push(mob_ent);
  });
  targets.forEach((mob_ent) => {
    mob_ent.hp = 0;
    mob_die(mob_ent);
  });
  dev_reply("Slayed " + targets.length + " hostiles in 8 tile range.");
}

function dev_cmd_calm(args) {
  var hero_ent = hero();
  var count = 0;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 12) {
      mob_ent.calm = 30;
      count++;
    }
  });
  dev_reply("Calmed " + count + " hostiles in 12 tile range for 30 turns.");
}

function dev_command(str) {
  var tmp_p = dev_parse(str);
  if (!tmp_p) return false;
  if (!SET.dev_mode) {
    dev_reply("Developer mode is off. Turn it on in Settings to use commands.");
    return true;
  }
  var tmp_c = DEV_CMDS.find((wx) => wx.cmd == tmp_p.cmd);
  if (!tmp_c) {
    dev_reply("Unknown command /" + tmp_p.cmd + ". Type /help for the list.");
    return true;
  }
  tmp_c.fn(tmp_p.rest);
  if (typeof refresh == "function") refresh();
  return true;
}
