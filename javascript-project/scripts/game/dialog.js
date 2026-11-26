var TALK = {
  role_names: {
    guard: "town guard",
    traveler: "traveler",
    hunter: "hunter",
    merch: "merchant",
    grocer: "food merchant",
    heal: "healer",
    elder: "village elder",
    comp: "companion",
    raider: "raider",
  },
  job_labels: {
    use: "remedies and rations",
    weapon: "a blade or spear",
    armor: "armor or sturdy garb",
    trinket: "a trinket or charm",
  },
  intro: {
    ally: [
      "You look capable. I am {name}, {role} of these parts. Ask if you need anything.",
      "{name} — {role}. Any friend of the road may call on me.",
      "Well met. {name}, {role}. The days are long but the work is honest.",
    ],
    neutral: [
      "{name}. {role}. That is all you need to know for now.",
      "People call me {name}. I keep to my {role} work and stay out of trouble.",
      "A stranger, out here? I am {name}, just a {role}. Mind the wilds, friend.",
    ],
  },
  greet: {
    sunny: {
      ally: [
        "{player}! Good to see a friendly face on the road.",
        "Ah, {player}. The sun feels warmer when allies walk by.",
        "Welcome back, {player}. What wind brings you here?",
      ],
      neutral: [
        "Hello there, traveler. Fine day for a walk, is it not?",
        "Well met, stranger. You keep good company, I hope.",
        "Hail. Roads are safer with more feet on them.",
      ],
    },
    steady: {
      ally: [
        "{player}. Good timing. All quiet for now.",
        "Hello again, {player}. Stay sharp out there.",
        "Good to see you standing, {player}.",
      ],
      neutral: [
        "Hello, stranger. Keep your distance and we are fine.",
        "Hm? Oh. A traveler. Hello.",
        "Well met. Speak your business.",
      ],
    },
    sour: {
      ally: [
        "You again. Make it quick, {player}.",
        "Hmph. {player}. The day has been long enough.",
        "What now? I have little patience left today.",
      ],
      neutral: [
        "What do you want, stranger?",
        "Talk fast. I am not in the mood for stories.",
        "Another wanderer. Trouble follows your kind.",
      ],
    },
  },
  greet_hurt: [
    "Easy... I took a beating recently. Keep your voice down.",
    "I am hurt, stranger. Say your piece and move along.",
    "Wounds do not heal on kind words alone. What is it?",
  ],
  greet_cruel: [
    "I heard about you, {player}. Cruel hands travel fast news.",
    "Stay where you are. Your reputation arrived before you did.",
    "So the cruel one graces us. What do you want?",
  ],
  greet_kind: [
    "Ah, {player}. Songs of your kindness reach even here.",
    "The kind one, in the flesh. Welcome.",
    "They say you help people, {player}. Glad to see it is true.",
  ],
  chat: {
    any: {
      sunny: [
        "Some days the whole world feels like it is waking up. Today is one of those.",
        "I found a coin on the road this morning. A good sign, I say.",
        "You have the look of someone going somewhere. I envy that.",
      ],
      steady: [
        "The roads change with the seasons. So do the people on them.",
        "Keep your pack light and your blade closer, that is what I say.",
        "There is work in this world for those willing to walk.",
      ],
      sour: [
        "Everything costs more these days. Everything.",
        "Do not trust quiet nights. They are never truly quiet.",
        "I stopped counting strangers the day bandits took the east road.",
      ],
    },
    guard: [
      "Walls hold when people hold. Remember that.",
      "I have stood this post through two bad winters and one war.",
      "If you see movement at dusk, you come tell me first.",
      "The gate closes at night. No exceptions, not even for heroes.",
    ],
    traveler: [
      "I walk from town to town. News is heavier than any pack.",
      "My feet ache, but the road is the only home I trust.",
      "They say a great beast dens past the hills. I say let it sleep.",
      "Towns grow where water and roads meet. This one did both.",
    ],
    hunter: [
      "Fresh tracks this morning. Something big circles the ridge.",
      "A hunter who chases two hares eats neither.",
      "I dress my own wounds. Cheaper than healers, kinder than pride.",
      "Marked prey always falls. It just takes patience.",
    ],
    merch: [
      "Prices rise when caravans burn. Buy now, thank me later.",
      "Everything I sell has a story. Most of them are true.",
      "Coin has no master, friend. But it does have a smell.",
      "I once traded a spoon for a horse. Bad week for both of us.",
    ],
    heal: [
      "Rest is a medicine no bottle can match.",
      "I have stitched soldiers and farmers. Flesh does not care about rank.",
      "Boil the water, clean the wound, say the small prayers.",
    ],
    elder: [
      "A town is a promise people make to strangers.",
      "I remember when this square was mud and hope. Now it is just mud.",
      "Listen more than you speak, and you will die wise, if poor.",
      "The young want glory. The old want rain on time.",
    ],
    comp: [
      "Stick with me and we will see the whole map.",
      "I left home to find something worth coming back for.",
      "You fight well. That is rarer than you would think.",
    ],
  },
  chat_hurt: [
    "Forgive me, I am not good company while wounded.",
    "Every turn of my head reminds me of that last fight.",
    "I need rest, not chatter. But speak, briefly.",
  ],
  ask: {
    guard: [
      "Hostiles within eight tiles: {hostiles}. The rest is quiet.",
      "Nothing crosses this gate on my watch. {hostiles} hostiles roam nearby though.",
    ],
    traveler: [
      "Nearest town? {town} — {town_where}.",
      "Head toward {town}. That is {town_dir} of here, and the road holds.",
    ],
    hunter: [
      "I marked what prowls in eight tiles. {count} shapes, no more.",
      "There is prey about. I marked {count} for you.",
    ],
    elder: [
      "These lands are called {region}. The roads remember more than I do.",
      "We endure, as ever. The young hunt, the old mend.",
    ],
    merch: [
      "Prices sit at {price} percent today. Caravan news, you understand.",
      "Buy or browse. Either way, your coin smells the same.",
    ],
    heal: [
      "You carry your wounds badly, {player}. I can fix that, for a fee.",
      "Sit if you bleed. Standing heroes fall faster.",
    ],
    comp: [
      "Where you go, I go. That was the deal.",
      "Ask me anything. You have earned that much.",
    ],
    any: [
      "Ask the wind, it knows more than me.",
      "I know my trade, not the world's business.",
      "Strange days. Even the birds keep their opinions to themselves.",
    ],
  },
  bye: [
    "Safe roads, {player}.",
    "Mind your step out there.",
    "Until next time.",
    "Go on then. The world will not wait.",
  ],
  job_need: {
    gather: [
      "Could you fetch {what}? {need} should do. I will pay {gold} gold.",
      "I am short on {what}. Bring {need} and I will owe you {gold} gold and some coin of experience.",
      "You look like you scavenge well. {need} of {what} earns {gold} gold from me.",
    ],
    cull: [
      "Something wicked prowls. Cull {need} hostiles and I will pay {gold} gold.",
      "We need fewer claws out there. Put down {need} hostiles, earn {gold} gold.",
      "Blood debt: {need} hostiles less in the world. I will pay {gold} gold for it.",
    ],
  },
  job_wait: [
    "Come back later. One task at a time.",
    "I have nothing for you right now. Ask again in a while.",
    "The last job barely cooled. Give it time.",
  ],
  job_accept: [
    "Good. I will not forget this.",
    "Deal. May your feet stay swift.",
    "Then it is settled. Go safely.",
  ],
  job_progress: [
    "Not yet done? Keep at it. The reward waits.",
    "Still out there, then. I believe in patience.",
    "Come back when it is finished.",
  ],
  job_ready: [
    "You are back. Let us settle the account.",
    "That was fast. Show me what you brought.",
    "Is it done? I have your coin ready.",
  ],
  job_done: [
    "Every coin promised, paid. You are good people, {player}.",
    "Deal closed. My door stays open to you.",
    "Well earned. Come find me when you are short again.",
  ],
  work_post: [
    "Work, you say? The board holds this: {jobs}. Take what suits you from the task list.",
    "Paying work, posted and signed: {jobs}. Accept it from the task list when you are ready.",
    "You look for work? {jobs}. The task list carries the details and the reward.",
  ],
  work_still: [
    "The posted work still waits: {jobs}. The task list holds the details.",
    "Still posted: {jobs}. Accept when you are ready.",
  ],
  job_none: [
    "No work for you today. Check again another time.",
    "Nothing needs doing. Enjoy the quiet while it lasts.",
    "I manage on my own for now.",
  ],
};

function talk_role_label(npc_ent) {
  var tmp_r = TALK.role_names[npc_ent.role];
  if (tmp_r) return tmp_r;
  return npc_ent.role || "local";
}

function say_fill(text, npc_ent) {
  var out = String(text).split("{name}").join(entx(npc_ent.name));
  out = out.split("{role}").join(talk_role_label(npc_ent));
  var hero_ent = hero();
  out = out.split("{player}").join(entx(hero_ent.name));
  out = out.split("{hostiles}").join(String(near_hostile_count()));
  out = out.split("{count}").join(String(near_hostile_count()));
  var tmp_t = nearest_town();
  var town_name = "nowhere near a town";
  var town_full = town_name;
  var town_dir = "the open wilds";
  var tells_town = text.indexOf("{town_where}") >= 0 || text.indexOf("{town_dir}") >= 0;
  if (tmp_t) {
    town_name = regx(tmp_t.name);
    town_full = regx(tmp_t.name) + ", " + place_where(tmp_t.x, tmp_t.y);
    town_dir = compass(tmp_t.x - hero_ent.pos.x, tmp_t.y - hero_ent.pos.y);
    if (tells_town) rough_reveal(tmp_t.x, tmp_t.y);
  }
  out = out.split("{town_where}").join(town_full);
  out = out.split("{town_dir}").join(town_dir);
  out = out.split("{town}").join(town_name);
  out = out.split("{region}").join(regx(region_at(hero_ent.pos.x, hero_ent.pos.y).name));
  out = out.split("{coords}").join(coords_text(hero_ent.pos.x, hero_ent.pos.y));
  out = out.split("{price}").join(String(Math.round(eff_price() * 100)));
  var task_e = npc_task_of(npc_ent);
  if (task_e) out = out.split("{what}").join(TALK.job_labels[task_e.item_kind] || task_e.item_kind);
  if (task_e) out = out.split("{need}").join(String(task_e.need));
  if (task_e) out = out.split("{gold}").join(numx(task_e.gold));
  return out;
}

function npc_mood_key(npc_ent) {
  var tmp_m = npc_ent.mood;
  if (tmp_m == null) tmp_m = 50;
  if (tmp_m >= 70) return "sunny";
  if (tmp_m >= 45) return "steady";
  return "sour";
}

function npc_mood_label(npc_ent) {
  var key = npc_mood_key(npc_ent);
  if (key == "sunny") return "cheerful";
  if (key == "sour") return "sour";
  return "composed";
}

function npc_cond_key(npc_ent) {
  if (npc_ent.hp == null) return "fine";
  var tmp_r = npc_ent.hp / Math.max(1, npc_ent.hp_max);
  if (tmp_r <= 0.4) return "hurt";
  if (tmp_r <= 0.75) return "worn";
  return "fine";
}

function npc_cond_label(npc_ent) {
  var key = npc_cond_key(npc_ent);
  if (key == "hurt") return "badly hurt";
  if (key == "worn") return "worn out";
  return "in good shape";
}

function npc_moral_key() {
  var hero_ent = hero().karma;
  if (hero_ent >= 1) return "kind";
  if (hero_ent <= -1) return "cruel";
  return "plain";
}

function npc_temper(npc_ent) {
  return npc_mood_label(npc_ent) + " · " + npc_cond_label(npc_ent);
}

function npc_greet_line(npc_ent) {
  var line;
  if (!npc_ent.intro) {
    npc_ent.intro = 1;
    var pool = TALK.intro.ally;
    if (stance(npc_ent.fac, "player") <= 0) pool = TALK.intro.neutral;
    line = say_fill(pick(pool), npc_ent);
    return line;
  }
  if (npc_moral_key() == "cruel" && chance(0.4)) return say_fill(pick(TALK.greet_cruel), npc_ent);
  if (npc_moral_key() == "kind" && chance(0.3)) return say_fill(pick(TALK.greet_kind), npc_ent);
  if (npc_cond_key(npc_ent) == "hurt" && chance(0.5)) return say_fill(pick(TALK.greet_hurt), npc_ent);
  var mood = npc_mood_key(npc_ent);
  var pool2 = TALK.greet[mood].neutral;
  if (stance(npc_ent.fac, "player") > 0) pool2 = TALK.greet[mood].ally;
  return say_fill(pick(pool2), npc_ent);
}

function npc_chat_line(npc_ent) {
  if (npc_cond_key(npc_ent) == "hurt" && chance(0.4)) return say_fill(pick(TALK.chat_hurt), npc_ent);
  var mood = npc_mood_key(npc_ent);
  var role_pool = TALK.chat[npc_ent.role];
  if (role_pool && chance(0.55)) return say_fill(pick(role_pool), npc_ent);
  return say_fill(pick(TALK.chat.any[mood]), npc_ent);
}

function npc_ask_reply(npc_ent) {
  var pool = TALK.ask[npc_ent.role];
  if (npc_ent.role == "hunter") {
    WORLD.mobs.forEach((mob_ent) => {
      if (mob_ent.hp > 0 && dist(mob_ent.x, mob_ent.y, hero().pos.x, hero().pos.y) <= 8) mob_ent.mark = 10;
    });
  }
  if (!pool) pool = TALK.ask.any;
  return say_fill(pick(pool), npc_ent);
}

function npc_bye_line(npc_ent) {
  return say_fill(pick(TALK.bye), npc_ent);
}

function near_hostile_count() {
  var hero_ent = hero();
  var count = 0;
  WORLD.mobs.forEach((mob_ent) => {
    if (mob_ent.hp > 0 && dist(mob_ent.x, mob_ent.y, hero_ent.pos.x, hero_ent.pos.y) <= 8) count++;
  });
  return count;
}

function npc_job_roll(npc_ent) {
  var act = STATE.act;
  var job = { on: 0, done: 0 };
  if (chance(0.55)) {
    job.kind = "gather";
    var kinds = ["use", "weapon", "armor", "trinket"];
    job.item_kind = pick(kinds);
    if (job.item_kind == "use") job.need = roll(2, 3 + Math.min(2, act));
    else job.need = roll(1, 2);
    job.gold = job.need * roll(7, 12) + act * 4;
    job.xp = job.need * roll(6, 9);
    job.base = 0;
  } else {
    job.kind = "cull";
    job.need = 2 + roll(0, Math.min(4, 1 + act));
    job.base = ACH.counters.kills;
    job.gold = job.need * roll(8, 13) + act * 4;
    job.xp = job.need * roll(7, 11);
    job.item_kind = null;
    if (chance(0.35)) job.fame = 1;
  }
  return job;
}

function npc_task_of(npc_ent) {
  if (!npc_ent) return null;
  if (npc_ent.task) return npc_ent.task;
  if (npc_ent.job && typeof npc_ent.job == "object") {
    npc_ent.task = npc_ent.job;
    delete npc_ent.job;
    return npc_ent.task;
  }
  return null;
}

function npc_job_offer(npc_ent) {
  var wline = quest_work_ask(npc_ent);
  if (wline) return wline;
  var live = npc_task_of(npc_ent);
  if (live && !live.done) {
    if (npc_job_ready(npc_ent)) return say_fill(pick(TALK.job_ready), npc_ent);
    return say_fill(pick(TALK.job_progress), npc_ent);
  }
  if (npc_ent.job_cd && STATE.turn < npc_ent.job_cd) return say_fill(pick(TALK.job_wait), npc_ent);
  if (chance(0.2)) return say_fill(pick(TALK.job_none), npc_ent);
  npc_ent.task = npc_job_roll(npc_ent);
  var line = say_fill(pick(TALK.job_need[npc_ent.task.kind]), npc_ent);
  return line;
}

function npc_job_accept(npc_ent) {
  var live = npc_task_of(npc_ent);
  if (!live || live.on) return null;
  live.on = 1;
  return say_fill(pick(TALK.job_accept), npc_ent);
}

function npc_job_count(npc_ent) {
  var live = npc_task_of(npc_ent);
  if (!live) return 0;
  var hero_ent = hero();
  if (live.kind == "gather") {
    var count = 0;
    hero_ent.bag.forEach((it) => {
      if (it.kind == live.item_kind) count++;
    });
    return count;
  }
  return clamp(ACH.counters.kills - live.base, 0, live.need);
}

function npc_job_ready(npc_ent) {
  var live = npc_task_of(npc_ent);
  if (!live) return false;
  return npc_job_count(npc_ent) >= live.need;
}

function npc_job_turn_in(npc_ent) {
  var live = npc_task_of(npc_ent);
  if (!live || !npc_job_ready(npc_ent)) return null;
  var hero_ent = hero();
  if (live.kind == "gather") {
    var left = live.need;
    while (left > 0) {
      var idx = hero_ent.bag.findIndex((it) => it.kind == live.item_kind);
      if (idx < 0) break;
      hero_ent.bag.splice(idx, 1);
      left--;
    }
  }
  hero_ent.gold += live.gold;
  gain_xp(live.xp);
  if (live.fame) fame(live.fame);
  npc_ent.jobs_done = (npc_ent.jobs_done || 0) + 1;
  npc_ent.task = null;
  npc_ent.job_cd = STATE.turn + roll(50, 90);
  var what_txt = " hostiles culled";
  if (live.kind == "gather") what_txt = " " + (TALK.job_labels[live.item_kind] || live.item_kind);
  var fame_txt = "";
  if (live.fame) fame_txt = ", 1 fame";
  log(
    "Task done for " +
      npc_ent.name +
      ": " +
      live.need +
      what_txt +
      ". Reward: " +
      live.gold +
      " gold, " +
      live.xp +
      " xp" +
      fame_txt +
      ".",
    "good",
    "player",
  );
  ach_count();
  return say_fill(pick(TALK.job_done), npc_ent);
}

function npc_brief(npc_ent) {
  var job = null;
  var live = npc_task_of(npc_ent);
  if (live && !live.done) {
    var what = "hostiles culled";
    if (live.kind == "gather") what = TALK.job_labels[live.item_kind] || live.item_kind;
    job = {
      kind: live.kind,
      what: what,
      need: live.need,
      count: npc_job_count(npc_ent),
      ready: npc_job_ready(npc_ent),
      on: !!live.on,
      gold: live.gold,
      xp: live.xp,
      fame: live.fame || 0,
    };
  }
  return {
    name: npc_ent.name,
    role: talk_role_label(npc_ent),
    fac: fac_label(npc_ent.fac),
    stance: stance_desc(stance(npc_ent.fac, "player")),
    mood: npc_mood_label(npc_ent),
    cond: npc_cond_label(npc_ent),
    temper: npc_temper(npc_ent),
    greet: npc_greet_line(npc_ent),
    task: job,
    cd: !!(npc_ent.job_cd && STATE.turn < npc_ent.job_cd),
    jobs_done: npc_ent.jobs_done || 0,
  };
}

function npc_jobs_all() {
  return WORLD.npcs.filter((npc_ent) => {
    var live = npc_task_of(npc_ent);
    return live && live.on && !live.done;
  });
}

function beast_line(mob_ent) {
  var kind = String(mob_ent.kind || "").toLowerCase();
  var pool = TALK.beast[kind];
  if (!pool) {
    var name_txt = String(mob_ent.name || "").toLowerCase();
    for (var key in TALK.beast) {
      if (key == "any") continue;
      if (name_txt.indexOf(key) >= 0) pool = TALK.beast[key];
    }
  }
  if (!pool) pool = TALK.beast.any;
  return pick(pool);
}

function beast_say(mob_ent) {
  var line = beast_line(mob_ent);
  if (typeof fx_say == "function") fx_say(mob_ent.x, mob_ent.y, line);
  log_talk(mob_ent.name, line);
}

TALK.beast = {
  sheep: [
    "Baa.",
    "The sheep bleats and shuffles its hooves.",
    "The sheep stares at you, calmly chewing.",
  ],
  cow: [
    "Moo.",
    "The cow moos softly at you.",
    "The cow flicks its tail and lows once.",
  ],
  chicken: [
    "Bok bok.",
    "The chicken pecks the ground and clucks.",
    "The chicken flutters up a step, then loses interest.",
  ],
  elk: [
    "The elk snorts and tosses its antlers.",
    "The elk watches you with wet dark eyes.",
  ],
  goat: [
    "The goat butts the air near your knee.",
    "The goat bleats, entirely unimpressed.",
  ],
  any: [
    "The beast sniffs the air and keeps its distance.",
    "The beast shuffles and keeps one eye on you.",
  ],
};
