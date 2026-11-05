function folks_panel(tmp_p) {
  vtab_mount(tmp_p, "folks");
}

function folks_factions_body(tmp_p) {
  tmp_p.appendChild(
    elv(
      "div",
      "mini",
      "People of the world. Names are learned by talking, stories or items. Quest intel lives in the Quests tab.",
    ),
  );
  tmp_p.appendChild(elv("h3", "sh", "Faction relations"));
  faction_list(tmp_p);
}

function folks_comps_body(tmp_p) {
  tmp_p.appendChild(elv("h3", "sh", "Companions"));
  if (!STATE.npcs.comps.length) {
    var empty_line = "Unique NPCs disabled in this run.";
    if (STATE.npcs_on)
      empty_line = "No companions yet. Talk to comp NPCs in towns to recruit.";
    tmp_p.appendChild(elv("div", "mini", empty_line));
  }
  STATE.npcs.comps.forEach((tmp_c) => {
    var li2 = elv("div", "li");
    li2.appendChild(elv("div", "nm", tmp_c.name + " — " + tmp_c.cls));
    var bond_line = "Bond " + tmp_c.bond + "/10";
    if (tmp_c.bond >= 8) bond_line += " · romance";
    bond_line += " · Secret: " + tmp_c.secret;
    li2.appendChild(elv("div", "ds", bond_line));
    tmp_p.appendChild(li2);
  });
  if (STATE.npcs.love) tmp_p.appendChild(elv("div", "li", "Romance: " + STATE.npcs.love.name));
  var met_keys = Object.keys(STATE.met);
  var kb = collapse_box("Known NPCs — " + met_keys.length, UI.folks_c.known, "known");
  tmp_p.appendChild(kb.wrap);
  if (!met_keys.length)
    kb.body.appendChild(
      elv("div", "mini", "No one met yet. Talk to people in towns and on roads."),
    );
  paged_nav(kb.body, met_keys, 8, "known", (key) => {
    var mm = STATE.met[key];
    var li3 = elv("div", "li");
    li3.appendChild(elv("div", "nm", mm.name));
    var bond = npc_rel_of(key);
    var ds3 = elv("div", "ds");
    ds3.appendChild(fac_label_span(mm.fac));
    ds3.appendChild(
      document.createTextNode(
        " · " +
          mm.role +
          " · " +
          stance_desc(stance(mm.fac, "player")) +
          (bond ? " · fought beside you (bond " + bond + ")" : ""),
      ),
    );
    li3.appendChild(ds3);
    kb.body.appendChild(li3);
  });
}

function folks_unknown_body(tmp_p) {
  var spot_keys = Object.keys(STATE.spot || {}).filter((key) => !STATE.met[key]);
  var sb = collapse_box(
    "Spotted — unknown (" + spot_keys.length + ")",
    UI.folks_c.spot,
    "spot",
  );
  tmp_p.appendChild(sb.wrap);
  if (!spot_keys.length)
    sb.body.appendChild(
      elv("div", "mini", "Nobody unidentified nearby. Walk around to spot people."),
    );
  paged_nav(sb.body, spot_keys, 8, "spot", (key) => {
    var ss = STATE.spot[key];
    var li4 = elv("div", "li");
    li4.appendChild(elv("div", "nm", "Unknown figure"));
    li4.appendChild(
      elv(
        "div",
        "ds",
        fac_label(ss.fac) + " · " + ss.role + " · talk to them to learn their name",
      ),
    );
    sb.body.appendChild(li4);
  });
}

function mode_label(mob_ent) {
  if (mob_ent == "reborn") return "Reborn";
  return mob_ent.charAt(0).toUpperCase() + mob_ent.slice(1);
}

function death_rule_line() {
  if (STATE.permadeath) return "permadeath — run ends";
  if (STATE.mode == "reborn") return "reborn in place — world and items kept";
  if (STATE.mode == "roleplay") return "checkpoint rollback — peaceful start, no drift hostility";
  return "checkpoint rollback";
}

function flavor_label() {
  var tmp_f = DATA.flavors.find((wx) => wx.id == STATE.flavor_key);
  if (tmp_f) return tmp_f.name;
  return STATE.flavor_key || "mixed";
}

function game_panel(tmp_p) {
  var hero_ent = STATE.hero;
  tmp_p.appendChild(elv("h3", "sh", "Run"));
  var run = elv("div", "li");
  run.appendChild(kv_line("World", STATE.world.name));
  run.appendChild(kv_line("Seed", STATE.seed_text));
  run.appendChild(kv_line("Mode", mode_label(STATE.mode)));
  run.appendChild(kv_line("On death", death_rule_line()));
  run.appendChild(
    kv_line(
      "Config",
      "enemy x" +
        STATE.dials.mob +
        " · loot x" +
        STATE.dials.loot +
        " · danger x" +
        STATE.dials.danger,
    ),
  );
  run.appendChild(kv_line("World flavor", flavor_label()));
  run.appendChild(kv_line("Unique NPCs", STATE.npcs_on ? "on" : "off"));
  run.appendChild(
    kv_line("Endless rift", STATE.endless || STATE.endless_on ? "on" : "off"),
  );
  run.appendChild(kv_line("Act", STATE.act + "/" + STATE.size));
  run.appendChild(kv_line("Turn", STATE.turn));
  run.appendChild(kv_line("Day", STATE.day + " · " + day_time_text() + " (1 turn = 1 min)"));
  var time_lbl = day_phase();
  if (is_night()) {
    time_lbl += " (moon: ";
    if (full_moon()) time_lbl += "full";
    else time_lbl += "thin";
    time_lbl += ")";
  }
  run.appendChild(kv_line("Time", time_lbl));
  run.appendChild(kv_line("Steps", STATE.steps));
  run.appendChild(kv_line("Danger here", Math.round(danger_now())));
  tmp_p.appendChild(run);
  tmp_p.appendChild(elv("h3", "sh", "Active twists"));
  var tw = "None";
  if (STATE.twists.length) tw = STATE.twists.map((tmp_t) => tmp_t.name).join(", ");
  tmp_p.appendChild(elv("div", "li", tw));
  tmp_p.appendChild(elv("h3", "sh", "Known towns (" + STATE.seen_towns.length + ")"));
  var town_list = "None yet";
  if (STATE.seen_towns.length) town_list = STATE.seen_towns.join(", ");
  tmp_p.appendChild(elv("div", "mini", town_list));
  tmp_p.appendChild(elv("h3", "sh", "Village layouts"));
  WORLD.towns.forEach((tmp_t) => {
    if (STATE.seen_towns.indexOf(tmp_t.name) < 0) return;
    if (tmp_t.beds == null) tmp_t.beds = town_beds(tmp_t);
    var tier_lbl = tmp_t.label || "Settlement";
    var li = elv("div", "li");
    li.appendChild(elv("div", "nm", tmp_t.name + " — " + tier_lbl));
    li.appendChild(
      elv(
        "div",
        "ds",
        "Walls out to " +
          (tmp_t.r || TOWN_R) +
          " tiles · about " +
          (tmp_t.area || 0) +
          " tiles of ground · " +
          tmp_t.beds +
          " beds · " +
          coords_text(tmp_t.x, tmp_t.y),
      ),
    );
    tmp_p.appendChild(li);
  });
}

function equip_panel(tmp_p) {
  var wrap = elv("div", "equipcols wideinv");
  var gear_side = elv("div", "gearside");
  var inv_side = elv("div", "invside");
  wrap.appendChild(gear_side);
  wrap.appendChild(inv_side);
  tmp_p.appendChild(wrap);
  gear_panel(gear_side);
  inv_panel(inv_side);
  equip_filter_hook();
}

function skills_tab_panel(tmp_p) {
  vtab_mount(tmp_p, "skills");
}

function others_panel(tmp_p) {
  vtab_mount(tmp_p, "others");
}
