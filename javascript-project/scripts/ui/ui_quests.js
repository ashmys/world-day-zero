function poi_kind_desc(kind) {
  var map = {
    dungeon: "A barrow-deep entrance. Adventurers dive it; the deep below holds richer chests and worse things.",
    lair: "The den of the act's keeper. End what lives here to move the main quest on.",
    rift: "A tear in the world. Sealing it needs the right act goal — or brave hands.",
    ruin: "Old stones of a fallen age. Searching them turns up finds.",
    mega: "A megastructure ruin of the advanced magic civilization, guarded by undead.",
    cave: "A cave mouth. It climbs down into the underground layers.",
  };
  return map[kind] || "A place of interest marked on your map.";
}

function qmap_targets() {
  var quests = [];
  var pois = [];
  var st = camp_stage_cur();
  var site = site_for();
  var site_used = false;
  if (st) {
    var spos = camp_stage_target(st);
    if (spos) {
      var is_act_stage = st.kind == "act";
      if (site && spos.x == site.x && spos.y == site.y) site_used = true;
      if (is_act_stage) site_used = true;
      quests.push({
        x: spos.x,
        y: spos.y,
        label: (is_act_stage ? "Main goal — " : "Stage — ") + camp_stage_title(st),
        key: "stage" + st.id,
        desc: camp_stage_text(st) + (is_act_stage ? " " + quest_goal_hint() : ""),
      });
    }
  }
  if (site && !site_used) {
    quests.push({ x: site.x, y: site.y, label: "Main goal — " + (site.name || "objective"), key: "main", desc: goal_text() + " " + quest_goal_hint() });
  }
  var quest_at = (qx, qy) => quests.some((qt) => qt.x == qx && qt.y == qy);
  WORLD.towns.forEach((tmp_t) => {
    if (!poi_seen(tmp_t.x, tmp_t.y)) return;
    if (quest_at(tmp_t.x, tmp_t.y)) return;
    pois.push({ x: tmp_t.x, y: tmp_t.y, label: tmp_t.name, key: "town" + tmp_t.sx + "_" + tmp_t.sy, desc: "A " + (tmp_t.label || "settlement") + " — trade, rest, take work and hear the news." });
  });
  WORLD.pois.forEach((tmp_p) => {
    if (!poi_seen(tmp_p.x, tmp_p.y)) return;
    if (tmp_p.k == "camp") return;
    if (tmp_p.k == "rift" && tmp_p.sealed) return;
    if (quest_at(tmp_p.x, tmp_p.y)) return;
    pois.push({ x: tmp_p.x, y: tmp_p.y, label: tmp_p.name || tmp_p.k, key: "poi" + tmp_p.x + "_" + tmp_p.y, desc: poi_kind_desc(tmp_p.k) });
  });
  return { quests: quests, pois: pois };
}

function quest_target_row(side, t) {
  var cls = "qmaprow";
  if (UI.qmap_pick && UI.qmap_pick.key == t.key) cls += " on";
  var btn = elv("button", cls);
  var top = elv("span");
  top.appendChild(elv("span", null, t.label));
  top.appendChild(elv("span", "qdist", qmap_dist_text(t)));
  btn.appendChild(top);
  if (t.desc) btn.appendChild(elv("span", "qdesc", t.desc));
  btn.onclick = () => {
    if (UI.qmap_pick && UI.qmap_pick.key == t.key) UI.qmap_pick = null;
    else {
      UI.qmap_pick = t;
      REN.mapv.follow = false;
      REN.mapv.x = t.x;
      REN.mapv.y = t.y;
    }
    panel();
  };
  side.appendChild(btn);
}

function qmap_dist_text(t) {
  var hero_ent = STATE.hero;
  var dist_val = Math.round(dist(hero_ent.pos.x, hero_ent.pos.y, t.x, t.y));
  return compass(t.x - hero_ent.pos.x, t.y - hero_ent.pos.y) + " · " + dist_val + " m";
}

function quest_pick_target(pos, label, key) {
  if (!pos) {
    notify("No known location yet — explore or ask around town.");
    return;
  }
  var pick_key = key || "pick" + Math.round(pos.x) + "_" + Math.round(pos.y);
  if (UI.qmap_pick && UI.qmap_pick.key == pick_key) {
    UI.qmap_pick = null;
    panel();
    return;
  }
  UI.qmap_pick = { x: pos.x, y: pos.y, label: label || "objective", key: pick_key };
  REN.mapv.follow = false;
  REN.mapv.x = pos.x;
  REN.mapv.y = pos.y;
  panel();
}

function quest_goal_hint(tmp_a) {
  var tmp_g = goal_for(tmp_a);
  if (!tmp_g) return "The road ahead keeps its own counsel.";
  if (tmp_g.t == "slay") return "End the keeper of a lair to move on.";
  if (tmp_g.t == "find") return "Recover what the old ruins hide.";
  if (tmp_g.t == "seal") return "Seal the rift before it widens.";
  if (tmp_g.t == "ally") return "Rally aid from a town elder.";
  if (tmp_g.t == "tribute") return "Pay a toll at a town to pass.";
  return "The road ahead keeps its own counsel.";
}

function quest_side_card(tmp_q) {
  var def = quest_def(tmp_q.id);
  if (!def) return null;
  var card = elv("div", "li qpick");
  var row = elv("div", "row");
  row.appendChild(elv("span", "nm", def.name));
  row.appendChild(elv("span", "sp"));
  if (tmp_q.done) row.appendChild(elv("span", "mini", "complete"));
  else row.appendChild(elv("span", "mini", quest_progress(tmp_q) + "/" + tmp_q.goal));
  card.appendChild(row);
  card.appendChild(elv("div", "ds", def.txt + " · reward " + quest_reward_line(tmp_q)));
  if (!tmp_q.done) {
    card.title = "Show " + def.name + " on the world map";
    card.onclick = () => {
      var pos = quest_target_pos(tmp_q);
      if (!pos) {
        notify(def.name + ": no known location yet — explore or ask around.");
        return;
      }
      quest_pick_target(pos, def.name, "side" + tmp_q.id);
    };
  }
  return card;
}

function quest_stage_card(side) {
  var st = camp_stage_cur();
  if (!st) {
    var li0 = elv("div", "li qpick");
    li0.title = "Show the main goal on the world map";
    li0.onclick = () => {
      quest_pick_target(site_for(), "Main quest", "main");
    };
    li0.appendChild(elv("div", null, goal_text()));
    li0.appendChild(elv("div", "ds", quest_goal_hint()));
    side.appendChild(li0);
    return;
  }
  var card = elv("div", "li qpick");
  card.title = "Show the current stage on the world map";
  var row = elv("div", "row");
  row.appendChild(elv("span", "nm", "Stage — " + camp_stage_title(st)));
  row.appendChild(elv("span", "sp"));
  row.appendChild(elv("span", "mini", "act " + st.act));
  card.appendChild(row);
  card.appendChild(elv("div", "ds", camp_stage_text(st)));
  card.onclick = () => {
    var pos = camp_stage_target(st);
    if (!pos) {
      notify("The stage target is not on any map yet — keep exploring.");
      return;
    }
    quest_pick_target(pos, camp_stage_title(st), "stage" + st.id);
  };
  side.appendChild(card);
}

function quest_stage_done_side(side) {
  var cs = STATE.camp_stages;
  if (!cs || !cs.list) return;
  var dones = cs.list.filter((st) => st.done);
  if (!dones.length) return;
  if (UI.qarch == null) UI.qarch = {};
  var open = !!UI.qarch.stages;
  var wrap = elv("div", "collap");
  var head = elv("button", "colhead" + (open ? " on" : ""));
  head.appendChild(elv("span", null, "Archive — completed stages (" + dones.length + ")"));
  head.appendChild(elv("span", "sp"));
  head.appendChild(elv("span", "chev", open ? "▾" : "▸"));
  head.onclick = () => {
    UI.qarch.stages = !UI.qarch.stages;
    panel();
  };
  var body = elv("div", "colbody" + (open ? "" : " hide"));
  dones.forEach((st) => {
    var li = elv("div", "li");
    var row = elv("div", "row");
    row.appendChild(elv("span", "nm", camp_stage_title(st)));
    row.appendChild(elv("span", "sp"));
    row.appendChild(elv("span", "mini", "act " + st.act));
    li.appendChild(row);
    li.appendChild(elv("div", "ds", camp_stage_text(st)));
    body.appendChild(li);
  });
  wrap.appendChild(head);
  wrap.appendChild(body);
  side.appendChild(wrap);
}

function quest_work_side(side) {
  side.appendChild(elv("h3", "sh", "Available work"));
  quests_norm();
  if (!STATE.quests.avail.length) {
    side.appendChild(
      elv("div", "mini", "No posted work yet. Talk to townsfolk and ask for work — jobs you hear about land here."),
    );
    return;
  }
  STATE.quests.avail.forEach((tmp_q) => {
    var def = quest_def(tmp_q.id);
    if (!def) return;
    var card = elv("div", "li");
    var row = elv("div", "row");
    row.appendChild(elv("span", "nm", def.name));
    row.appendChild(elv("span", "sp"));
    row.appendChild(elv("span", "mini", quest_reward_line(tmp_q) || "posted work"));
    card.appendChild(row);
    card.appendChild(elv("div", "ds", def.txt));
    var acts = elv("div", "row");
    var b_ok = elv("button", "pri", "Accept");
    b_ok.onclick = () => {
      quest_work_accept(def.id);
      panel();
    };
    acts.appendChild(b_ok);
    var b_no = elv("button", null, "Pass");
    b_no.onclick = () => {
      quest_work_dismiss(def.id);
      panel();
    };
    acts.appendChild(b_no);
    card.appendChild(acts);
    side.appendChild(card);
  });
}

function quest_map_side(side) {
  side.appendChild(elv("h3", "sh", "Main quest — Act " + STATE.act + " of " + STATE.size));
  quest_stage_card(side);
  quest_stage_done_side(side);
  var targets = qmap_targets();
  if (targets.quests.length)
    side.appendChild(
      elv("div", "mini", "Tap a quest card above to pin its target on the map — the target line, distance and description live on the quest itself."),
    );
  side.appendChild(elv("h3", "sh", "Points of interest"));
  targets.pois.forEach((t) => quest_target_row(side, t));
  if (!targets.pois.length) side.appendChild(elv("div", "mini", "No known places yet — explore to uncover the map."));
  side.appendChild(elv("h3", "sh", "Side quests"));
  var any = false;
  STATE.quests.side.forEach((tmp_q) => {
    var card = quest_side_card(tmp_q);
    if (card && !tmp_q.done) {
      side.appendChild(card);
      any = true;
    }
  });
  if (!any) side.appendChild(elv("div", "mini", "All side quests complete."));
  var dones = STATE.quests.side.filter((tmp_q) => tmp_q.done);
  if (dones.length) {
    if (UI.qarch == null) UI.qarch = {};
    var open = !!UI.qarch.sides;
    var wrap = elv("div", "collap");
    var head = elv("button", "colhead" + (open ? " on" : ""));
    head.appendChild(elv("span", null, "Completed (" + dones.length + ")"));
    head.appendChild(elv("span", "sp"));
    head.appendChild(elv("span", "chev", open ? "▾" : "▸"));
    head.onclick = () => {
      UI.qarch.sides = !UI.qarch.sides;
      panel();
    };
    var body = elv("div", "colbody" + (open ? "" : " hide"));
    dones.forEach((tmp_q) => {
      var card2 = quest_side_card(tmp_q);
      if (card2) body.appendChild(card2);
    });
    wrap.appendChild(head);
    wrap.appendChild(body);
    side.appendChild(wrap);
  }
  quest_work_side(side);
  side.appendChild(elv("h3", "sh", "NPC tasks"));
  var jobs = npc_jobs_all();
  if (!jobs.length)
    side.appendChild(
      elv(
        "div",
        "mini",
        "No tasks taken yet. Tap a townsfolk and ask for work — gathering and culling jobs repeat over time.",
      ),
    );
  jobs.forEach((npc_ent) => {
    var tmp_b = npc_brief(npc_ent);
    var li2 = elv("div", "li qpick");
    li2.title = "Show " + npc_ent.name + " on the world map";
    li2.onclick = () => {
      quest_pick_target({ x: npc_ent.x, y: npc_ent.y }, npc_ent.name + " (task)", "task" + npc_ent.id);
    };
    var row = elv("div", "row");
    row.appendChild(elv("span", "nm", npc_ent.name));
    row.appendChild(elv("span", "sp"));
    if (tmp_b.task.ready) row.appendChild(elv("span", "mini", "ready to deliver"));
    else row.appendChild(elv("span", "mini", tmp_b.task.count + "/" + tmp_b.task.need));
    li2.appendChild(row);
    li2.appendChild(
      elv(
        "div",
        "ds",
        tmp_b.task.what + " · reward " + tmp_b.task.gold + " gold, " + tmp_b.task.xp + " xp",
      ),
    );
    side.appendChild(li2);
  });
}

function quest_map_panel(tmp_p) {
  var wrap = elv("div", "qmapwrap");
  var side = elv("div", "qmapside");
  var main = elv("div", "qmapmain");
  wrap.appendChild(side);
  wrap.appendChild(main);
  tmp_p.appendChild(wrap);
  quest_map_side(side);
  map_panel(main);
}
