function interact_npc(npc_ent) {
  if (!STATE || STATE.phase != "play") return;
  stop_walk();
  if (stance(npc_ent.fac, "player") < 0) {
    log("Talk failed: " + fac_label(npc_ent.fac) + " " + npc_ent.name + " is hostile to player.", "warn");
    fx_say(npc_ent.x, npc_ent.y, "Stay away, stranger!");
    refresh();
    return;
  }
  met_record(npc_ent);
  campaign_stage_talk(npc_ent);
  var line = npc_greet_line(npc_ent);
  fx_say(npc_ent.x, npc_ent.y, line);
  log_talk(npc_ent.name, line);
  if (typeof UI !== "undefined" && UI.interact) {
    UI.interact(npc_ent, line);
    return;
  }
  refresh();
}

function npc_service(npc_ent) {
  var hero_ent = hero();
  if (stance(npc_ent.fac, "player") < 0) {
    log("Talk failed: " + fac_label(npc_ent.fac) + " " + npc_ent.name + " is hostile to player.", "warn");
    fx_say(npc_ent.x, npc_ent.y, "Stay away, stranger!");
    return;
  }
  met_record(npc_ent);
  campaign_stage_talk(npc_ent);
  if (npc_ent.role == "guard") {
    talk_guard(npc_ent);
    return;
  }
  if (npc_ent.role == "traveler") {
    talk_traveler(npc_ent);
    return;
  }
  if (npc_ent.role == "hunter") {
    talk_hunter(npc_ent);
    return;
  }
  if (npc_ent.role == "merch") {
    fx_say(npc_ent.x, npc_ent.y, "Wares for sale, friend.");
    if (typeof trade_open == "function") {
      trade_open(npc_ent);
      return;
    }
    log("NPC " + npc_ent.name + " opened shop.");
  } else if (npc_ent.role == "grocer") {
    fx_say(npc_ent.x, npc_ent.y, "Fresh rations and drink, friend.");
    if (typeof trade_open == "function") {
      trade_open(npc_ent);
      return;
    }
    log("NPC " + npc_ent.name + " opened shop.");
  } else if (npc_ent.role == "smith") {
    fx_say(npc_ent.x, npc_ent.y, "Bring me what is bent or broken.");
    if (typeof UI !== "undefined" && UI.repair) {
      UI.repair(npc_ent);
      return;
    }
  } else if (npc_ent.role == "heal") {
    fx_say(npc_ent.x, npc_ent.y, "Healing for " + npc_ent.price + " gold.");
    if (typeof UI !== "undefined" && UI.heal) {
      UI.heal(npc_ent);
      return;
    }
    if (hero_ent.gold >= npc_ent.price) {
      hero_ent.gold -= npc_ent.price;
      sleep(true);
    } else log("Heal service cost: " + npc_ent.price + " gold. Player gold too low.", "warn");
  } else if (npc_ent.role == "elder") {
    talk_elder(npc_ent);
  } else if (npc_ent.role == "king" || npc_ent.role == "queen") {
    talk_royal(npc_ent);
  } else if (npc_ent.role == "comp") {
    talk_comp(npc_ent);
  }
}

function talk_guard(npc_ent) {
  var hero_ent = hero();
  var tmp_g = goal_for();
  if (tmp_g.t == "ally") {
    log("Guard " + entx(npc_ent.name) + " pledges town support. Goal advanced.", "good");
    fame(2);
    goal_done();
    return;
  }
  var tmp_p = site_for();
  var hostiles = 0;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 8) hostiles++;
  });
  log("Guard " + entx(npc_ent.name) + ": hostiles in 8 tile range: " + numx(hostiles) + ".");
  fx_say(npc_ent.x, npc_ent.y, "Hostiles near: " + hostiles + ". All quiet otherwise.");
  if (tmp_p)
    log(
      "Guard " +
        entx(npc_ent.name) +
        ": goal target " +
        objx(tmp_p.name) +
        ", " +
        place_where(tmp_p.x, tmp_p.y) +
        ".",
      "sys",
    );
  if (tmp_p) rough_reveal(tmp_p.x, tmp_p.y);
}

function talk_traveler(npc_ent) {
  var tmp_t = nearest_town();
  if (tmp_t) {
    log(
      "Traveler " +
        entx(npc_ent.name) +
        ": nearest town " +
        regx(tmp_t.name) +
        ", " +
        place_where(tmp_t.x, tmp_t.y) +
        ".",
    );
    fx_say(npc_ent.x, npc_ent.y, "Nearest town: " + tmp_t.name + ".");
    rough_reveal(tmp_t.x, tmp_t.y);
  }
}

function talk_hunter(npc_ent) {
  var cnt = 0;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && dist(mob_ent.x, mob_ent.y, hero().pos.x, hero().pos.y) <= 8) {
      mob_ent.mark = 10;
      cnt++;
    }
  });
  log("Hunter " + npc_ent.name + " marked hostiles in 8 tile range: " + cnt + ".");
  fx_say(npc_ent.x, npc_ent.y, "Marked " + cnt + " prey for you.");
}

function talk_elder(npc_ent) {
  var hero_ent = hero();
  var tmp_g = goal_for();
  if (tmp_g.t == "ally") {
    log("Elder " + npc_ent.name + " pledged town support. Goal advanced.", "good");
    fame(2);
    fx_say(npc_ent.x, npc_ent.y, "Town stands with you!");
    goal_done();
  } else if (tmp_g.t == "tribute") {
    if (hero_ent.gold >= 30) {
      hero_ent.gold -= 30;
      log("Tribute paid to elder " + npc_ent.name + ": 30 gold. Goal advanced.", "good");
      goal_done();
    } else log("Elder " + npc_ent.name + ": tribute cost is 30 gold. Player gold too low.", "warn");
  } else {
    var tmp_p = site_for();
    if (tmp_p) {
      var dx = tmp_p.x - hero_ent.pos.x,
        dy = tmp_p.y - hero_ent.pos.y;
      log(
        "Elder " +
          npc_ent.name +
          ": goal target " +
          tmp_p.name +
          ", direction " +
          compass(dx, dy) +
          ", distance " +
          Math.round(dist(hero_ent.pos.x, hero_ent.pos.y, tmp_p.x, tmp_p.y)) +
          ".",
        "sys",
      );
      rough_reveal(tmp_p.x, tmp_p.y);
    }
  }
}

function talk_royal(npc_ent) {
  var hero_ent = hero();
  var tmp_g = goal_for();
  var crown = npc_ent.role == "king" ? "King" : "Queen";
  if (tmp_g.t == "ally") {
    log(crown + " " + npc_ent.name + " pledges the city's support. Goal advanced.", "good");
    fame(2);
    fx_say(npc_ent.x, npc_ent.y, "The city marches with you!");
    goal_done();
  } else if (tmp_g.t == "tribute") {
    if (hero_ent.gold >= 30) {
      hero_ent.gold -= 30;
      log("Tribute paid to " + crown.toLowerCase() + " " + npc_ent.name + ": 30 gold. Goal advanced.", "good");
      goal_done();
    } else log(crown + " " + npc_ent.name + ": the covenant asks 30 gold. Player gold too low.", "warn");
  } else {
    var tmp_p = site_for();
    if (tmp_p) {
      var dx = tmp_p.x - hero_ent.pos.x,
        dy = tmp_p.y - hero_ent.pos.y;
      log(
        crown +
          " " +
          npc_ent.name +
          ": goal target " +
          tmp_p.name +
          ", direction " +
          compass(dx, dy) +
          ", distance " +
          Math.round(dist(hero_ent.pos.x, hero_ent.pos.y, tmp_p.x, tmp_p.y)) +
          ".",
        "sys",
      );
      rough_reveal(tmp_p.x, tmp_p.y);
    }
  }
}

function talk_comp(npc_ent) {
  var hero_ent = hero();
  var tmp_c = STATE.npcs.comps.find((wx) => wx.id == npc_ent.id);
  if (!tmp_c) {
    if (STATE.npcs.comps.length >= 2) {
      log("Recruit failed: party full (2 max). NPC: " + npc_ent.name + ".");
      return;
    }
    log("Companion recruited: " + npc_ent.name + " (" + npc_ent.cls + ").", "good");
    fx_say(npc_ent.x, npc_ent.y, "I will fight beside you.");
    STATE.npcs.comps.push({
      id: npc_ent.id,
      name: npc_ent.name,
      cls: npc_ent.cls,
      bond: npc_ent.bond || 0,
      secret: npc_ent.secret,
    });
    hero_ent.comps = STATE.npcs.comps.length;
    if (STATE.pre_met && !STATE.pre_met_used) {
      npc_ent.bond = 2;
      STATE.pre_met_used = 1;
    }
  } else {
    tmp_c.bond++;
    if (tmp_c.bond >= 5) ach_earn("bond5");
    if (tmp_c.bond >= 8 && !STATE.npcs.love) {
      STATE.npcs.love = tmp_c;
      ach_earn("love1");
      log("Romance started: " + tmp_c.name + ". Bond 8+.", "good");
    } else log("Companion bond +1: " + tmp_c.name + " (bond " + tmp_c.bond + ").");
  }
  refresh();
}
