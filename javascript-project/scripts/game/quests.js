var QUEST_DEFS = [
  {
    id: "slay8",
    name: "Cull the Wilds",
    txt: "Put down 8 hostiles anywhere in the world.",
    goal: 8,
    stat: "kills",
    cur: () => ACH.counters.kills,
    reward: { gold: 30, xp: 15, fame: 1 },
  },
  {
    id: "towns3",
    name: "Wayfarer",
    txt: "Set foot in 3 different towns.",
    goal: 3,
    stat: "towns",
    cur: () => STATE.seen_towns.length,
    reward: { gold: 25, fame: 1 },
  },
  {
    id: "rifts3",
    name: "Below the Skin",
    txt: "Descend 3 rift floors in total.",
    goal: 3,
    stat: "floors",
    cur: () => STATE.floors,
    reward: { gold: 20, xp: 25 },
  },
  {
    id: "steps150",
    name: "Long Road",
    txt: "Walk 150 tiles.",
    goal: 150,
    stat: "steps",
    cur: () => STATE.steps,
    reward: { gold: 35 },
  },
  {
    id: "boss2",
    name: "Giant's Bane",
    txt: "Slay 2 boss-grade hostiles.",
    goal: 2,
    stat: "bosses",
    cur: () => ACH.counters.bosses,
    reward: { gold: 50, fame: 2 },
  },
  {
    id: "rich120",
    name: "Coin Collector",
    txt: "Hold 120 gold at once.",
    goal: 120,
    stat: "gold",
    cur: () => hero().gold,
    reward: { xp: 30, fame: 1 },
  },
  {
    id: "lvl5",
    name: "Shaped by Roads",
    txt: "Reach level 5.",
    goal: 5,
    stat: "lvl",
    cur: () => hero().lvl,
    reward: { gold: 40, fame: 1 },
  },
];
var QUEST_GIVERS = ["elder", "librarian", "teacher", "priest", "captain", "heal"];

function quest_def(id) {
  return QUEST_DEFS.find((tmp_q) => tmp_q.id == id);
}

function quests_norm() {
  if (!STATE.quests) STATE.quests = {};
  if (!STATE.quests.side) STATE.quests.side = [];
  if (!STATE.quests.done) STATE.quests.done = [];
  if (!STATE.quests.avail) STATE.quests.avail = [];
}

function init_quests() {
  quests_norm();
}

function quest_offer_open() {
  quests_norm();
  var active = STATE.quests.side.filter((tmp_q) => !tmp_q.done).length;
  return active < 3;
}

function quest_capable(npc_ent) {
  if (!npc_ent || !npc_ent.spec) return false;
  return QUEST_GIVERS.indexOf(npc_ent.role) >= 0;
}

function quest_work_pool() {
  quests_norm();
  var taken = {};
  STATE.quests.side.forEach((tmp_q) => {
    taken[tmp_q.id] = 1;
  });
  STATE.quests.avail.forEach((tmp_q) => {
    taken[tmp_q.id] = 1;
  });
  return QUEST_DEFS.filter((tmp_d) => !taken[tmp_d.id]);
}

function quest_names_line(defs) {
  var names = defs.map((tmp_d) => tmp_d.name);
  return names.join(", ");
}

function quest_work_listed() {
  quests_norm();
  var defs = [];
  STATE.quests.avail.forEach((tmp_q) => {
    var def = quest_def(tmp_q.id);
    if (def) defs.push(def);
  });
  return defs;
}

function quest_work_ask(npc_ent) {
  if (!quest_capable(npc_ent)) return null;
  quests_norm();
  if (npc_ent.quest_cd && STATE.turn < npc_ent.quest_cd) return null;
  var listed = quest_work_listed();
  if (listed.length) {
    return say_fill(pick(TALK.work_still), npc_ent).split("{jobs}").join(quest_names_line(listed));
  }
  if (!quest_offer_open()) {
    npc_ent.quest_cd = STATE.turn + 120;
    return null;
  }
  if (!chance(0.65)) {
    npc_ent.quest_cd = STATE.turn + 120;
    return null;
  }
  var pool = quest_work_pool();
  if (!pool.length) {
    npc_ent.quest_cd = STATE.turn + 240;
    return null;
  }
  var start = npc_ent.id % pool.length;
  var mark_n = Math.min(2, pool.length);
  var marked = [];
  for (var idx = 0; idx < mark_n; idx++) {
    var def = pool[(start + idx) % pool.length];
    STATE.quests.avail.push({ id: def.id });
    marked.push(def);
  }
  npc_ent.quest_cd = STATE.turn + 240;
  log(npc_ent.name + " points you to posted work: " + quest_names_line(marked) + ".", "sys", "player");
  notify("New work posted — see the task list");
  return say_fill(pick(TALK.work_post), npc_ent).split("{jobs}").join(quest_names_line(marked));
}

function quest_work_accept(qid) {
  quests_norm();
  var idx = STATE.quests.avail.findIndex((tmp_q) => tmp_q.id == qid);
  if (idx < 0) return false;
  var def = quest_def(qid);
  if (!def) {
    STATE.quests.avail.splice(idx, 1);
    return false;
  }
  if (!quest_offer_open()) {
    notify("Too many active quests — finish one first.");
    return false;
  }
  STATE.quests.avail.splice(idx, 1);
  STATE.quests.side.push({ id: def.id, goal: def.goal, base: def.cur(), done: 0, rewarded: 0 });
  log("Side quest accepted from the board: " + def.name + ". " + def.txt, "sys", "player");
  notify("Side quest accepted: " + def.name);
  return true;
}

function quest_work_dismiss(qid) {
  quests_norm();
  var idx = STATE.quests.avail.findIndex((tmp_q) => tmp_q.id == qid);
  if (idx < 0) return false;
  STATE.quests.avail.splice(idx, 1);
  var def = quest_def(qid);
  if (def) notify("Work passed: " + def.name);
  return true;
}

function npc_side_quest_offer(npc_ent) {
  if (!npc_ent.spec || QUEST_GIVERS.indexOf(npc_ent.role) < 0) return null;
  if (npc_ent.quest_cd && STATE.turn < npc_ent.quest_cd) return null;
  if (!quest_offer_open()) {
    npc_ent.quest_cd = STATE.turn + 120;
    return null;
  }
  if (!chance(0.65)) {
    npc_ent.quest_cd = STATE.turn + 120;
    return null;
  }
  var pool = quest_work_pool();
  if (!pool.length) {
    npc_ent.quest_cd = STATE.turn + 240;
    return null;
  }
  var def = pick(pool);
  quests_norm();
  STATE.quests.side.push({ id: def.id, goal: def.goal, base: def.cur(), done: 0, rewarded: 0 });
  npc_ent.quest_cd = STATE.turn + 240;
  var line = def.name + " — " + def.txt + " Reward: " + quest_reward_line({ id: def.id }) + ".";
  log(npc_ent.name + " trusts you with a task: " + line, "sys", "player");
  notify("New side quest: " + def.name);
  return line;
}

function quest_progress(tmp_q) {
  var def = quest_def(tmp_q.id);
  if (!def) return 0;
  return clamp(def.cur() - tmp_q.base, 0, tmp_q.goal);
}

function quest_reward_line(tmp_q) {
  var def = quest_def(tmp_q.id);
  if (!def) return "";
  var parts = [];
  if (def.reward.gold) parts.push(def.reward.gold + " gold");
  if (def.reward.xp) parts.push(def.reward.xp + " xp");
  if (def.reward.fame) parts.push(def.reward.fame + " fame");
  return parts.join(", ");
}

function quest_tick() {
  if (!STATE || !STATE.quests) return;
  quests_norm();
  if (typeof PROBE_SKIP_CAMP !== "undefined" && PROBE_SKIP_CAMP) {} else camp_stage_tick();
  var goal_now = goal_for();
  if (goal_now && goal_now.t == "find" && !STATE.flags["done" + STATE.act]) {
    var relic_in_bag = hero().bag.some((it) => it && it.relic == STATE.act);
    if (relic_in_bag) {
      log("The relic of " + STATE.world.name + " rests in your pack — the old ruins gave up their secret.", "good");
      goal_done();
    }
  }
  STATE.quests.side.forEach((tmp_q) => {
    if (tmp_q.done) return;
    var def = quest_def(tmp_q.id);
    if (!def) return;
    if (quest_progress(tmp_q) < tmp_q.goal) return;
    tmp_q.done = 1;
    var hero_ent = hero();
    if (def.reward.gold) hero_ent.gold += def.reward.gold;
    if (def.reward.xp) gain_xp(def.reward.xp);
    if (def.reward.fame) fame(def.reward.fame);
    AUD.play("quest", 0.6, 1.15);
    log(
      "Side quest complete: " +
        def.name +
        ". Reward: " +
        quest_reward_line(tmp_q) +
        ".",
      "sys",
      "player",
    );
    notify("Side quest complete: " + def.name);
  });
}

function quest_target_pos(tmp_q) {
  var def = quest_def(tmp_q.id);
  if (!def || tmp_q.done) return null;
  var hero_ent = hero();
  if (!hero_ent || !hero_ent.pos || !isFinite(hero_ent.pos.x) || !isFinite(hero_ent.pos.y)) return null;
  var best = null,
    best_d = 1e9;
  var consider = function (wx, wy) {
    if (!isFinite(wx) || !isFinite(wy)) return;
    var cand_d = dist(hero_ent.pos.x, hero_ent.pos.y, wx, wy);
    if (cand_d < best_d) {
      best_d = cand_d;
      best = { x: wx, y: wy };
    }
  };
  var poi_best = function (kind) {
    best = null;
    best_d = 1e9;
    WORLD.pois.forEach((tmp_p) => {
      if (tmp_p.k != kind || !sec_cell_seen(tmp_p.x, tmp_p.y)) return;
      consider(tmp_p.x, tmp_p.y);
    });
    return best;
  };
  if (def.stat == "kills" || def.stat == "bosses") return poi_best("lair");
  if (def.stat == "floors") return poi_best("rift");
  if (def.stat == "towns" || def.stat == "gold") {
    best = null;
    best_d = 1e9;
    WORLD.towns.forEach((tmp_t) => {
      if (!sec_cell_seen(tmp_t.x, tmp_t.y)) return;
      consider(tmp_t.x, tmp_t.y);
    });
    return best;
  }
  return null;
}
