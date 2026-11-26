function npc_where_list(npc_ent) {
  var hero_ent = hero();
  var out = [];
  var used = {};
  WORLD.npcs.forEach((folk) => {
    if (folk.hp != null && folk.hp <= 0) return;
    if (used[folk.id]) return;
    var known = STATE.met[folk.id] || VIS.get(folk.x + "," + folk.y);
    if (!known) return;
    used[folk.id] = 1;
    out.push(folk);
  });
  out.sort(
    (tmp_a, tmp_b) =>
      dist(tmp_a.x, tmp_a.y, hero_ent.pos.x, hero_ent.pos.y) -
      dist(tmp_b.x, tmp_b.y, hero_ent.pos.x, hero_ent.pos.y),
  );
  return out.slice(0, 10);
}

function talk_head_line(npc_ent) {
  var tmp_b = npc_brief(npc_ent);
  return (
    tmp_b.role +
    " · " +
    tmp_b.fac +
    " (" +
    tmp_b.stance +
    ") · " +
    tmp_b.temper
  );
}

UI.interact = function (npc_ent, greet_line) {
  var body = elv("div", "talkbody");
  var head = elv("div", "li talkhead");
  head.title = "Tap the info row to show or hide this person's stats";
  var hrow = elv("div", "row");
  var role_icon = "comp";
  if (npc_ent.role == "merch" || npc_ent.role == "grocer") role_icon = "merch";
  hrow.appendChild(icon_el(role_icon, 18));
  hrow.appendChild(elv("span", "nm", npc_ent.name));
  hrow.appendChild(elv("span", "sp"));
  hrow.appendChild(elv("span", "mini", npc_brief(npc_ent).role));
  head.appendChild(hrow);
  head.appendChild(elv("div", "ds", talk_head_line(npc_ent)));
  body.appendChild(head);
  var stat_box = elv("div", "instats");
  stat_box.style.display = "none";
  stat_box.appendChild(elv("div", "ds", desc_npc(npc_ent)));
  ins_row(stat_box, "Faction", fac_label(npc_ent.fac) + " (" + stance_desc(stance(npc_ent.fac, "player")) + ")");
  stat_box.appendChild(elv("div", "ds", desc_fac(npc_ent.fac)));
  ins_row(stat_box, "Sex", npc_ent.sex || "unknown");
  ins_row(stat_box, "Age", age_text(npc_ent));
  ins_row(stat_box, "Class", ent_job_line(npc_ent));
  ins_row(stat_box, "HP", Math.max(0, npc_ent.hp == null ? 1 : npc_ent.hp) + "/" + (npc_ent.hp_max || 1));
  ins_row(stat_box, "Attack", npc_ent.atk == null ? "-" : npc_ent.atk);
  ins_row(stat_box, "Defense", npc_ent.def == null ? "-" : npc_ent.def);
  ins_row(stat_box, "Crit rating", ent_crit_rating(npc_ent));
  ins_row(stat_box, "Dodge rating", ent_dodge_rating(npc_ent));
  ins_row(stat_box, "Mood", (npc_ent.mood == null ? 50 : Math.round(npc_ent.mood)) + "/100");
  head.appendChild(stat_box);
  head.style.cursor = "pointer";
  head.onclick = () => {
    var open = stat_box.style.display != "none";
    if (open) stat_box.style.display = "none";
    else stat_box.style.display = "";
  };
  var say = elv("div", "li saysay");
  bb_fill(say, greet_line);
  body.appendChild(say);
  var acts = elv("div", "talkacts");
  body.appendChild(acts);
  modal("Talk — " + npc_ent.name, body, [{ t: "Farewell", pri: 1 }]);
  function show(line) {
    say.innerHTML = "";
    bb_fill(say, line);
    fx_say(npc_ent.x, npc_ent.y, line);
    log_talk(npc_ent.name, line);
    draw_acts();
  }
  function draw_acts() {
    acts.innerHTML = "";
    var b_chat = elv("button", null, "Chat");
    b_chat.onclick = () => show(npc_chat_line(npc_ent));
    acts.appendChild(b_chat);
    var b_ask = elv("button", null, "Ask around");
    b_ask.onclick = () => show(npc_ask_reply(npc_ent));
    acts.appendChild(b_ask);
    var b_where = elv("button", null, "Ask where someone is");
    b_where.onclick = () => draw_where_acts();
    acts.appendChild(b_where);
    draw_job_acts();
    draw_role_acts();
    if (stance(npc_ent.fac, "player") >= 0 && npc_ent.role != "merch" && npc_ent.role != "grocer" && typeof trade_open == "function") {
      var b_tr = elv("button", null, "Trade");
      b_tr.onclick = () => {
        close_modal();
        trade_open(npc_ent);
      };
      acts.appendChild(b_tr);
    }
  }
  function draw_where_acts() {
    acts.innerHTML = "";
    var folks = npc_where_list(npc_ent);
    var say_line = "Who do you mean? I know where these folk are:";
    if (!folks.length) say_line = "Nobody comes to mind — I have not seen anyone worth mentioning.";
    say.innerHTML = "";
    bb_fill(say, say_line);
    log_talk(npc_ent.name, say_line);
    folks.forEach((folk) => {
      var hero_ent = hero();
      var dv = dist(folk.x, folk.y, hero_ent.pos.x, hero_ent.pos.y);
      var label =
        talk_role_label(folk) +
        " " +
        folk.name +
        " — " +
        compass(folk.x - hero_ent.pos.x, folk.y - hero_ent.pos.y) +
        ", " +
        dv +
        " tiles";
      var bt = elv("button", null, label);
      bt.onclick = () => {
        rough_reveal(folk.x, folk.y);
        var line =
          folk.name +
          " should be " +
          compass(folk.x - hero_ent.pos.x, folk.y - hero_ent.pos.y) +
          " of here, about " +
          dv +
          " tiles out " +
          coords_text(folk.x, folk.y) +
          ". You mark the area on your map.";
        show(line);
      };
      acts.appendChild(bt);
    });
    var b_back = elv("button", null, "Back");
    b_back.onclick = () => draw_acts();
    acts.appendChild(b_back);
  }
  function draw_job_acts() {
    var task = npc_task_of(npc_ent);
    if (task && task.on) {
      if (npc_job_ready(npc_ent)) {
        var b_in = elv("button", "pri", "Deliver task (" + task.gold + "g)");
        b_in.onclick = () => show(npc_job_turn_in(npc_ent) || "Nothing to deliver yet.");
        acts.appendChild(b_in);
      } else {
        var b_st = elv("button", null, "About the task");
        b_st.onclick = () => show(say_fill(pick(TALK.job_progress), npc_ent));
        acts.appendChild(b_st);
      }
      return;
    }
    if (task && !task.on) {
      var b_ok = elv("button", "pri", "Task details");
      b_ok.onclick = () => job_detail_modal();
      acts.appendChild(b_ok);
      return;
    }
    var b_work = elv("button", null, "Ask for work");
    b_work.onclick = () => {
      var line = npc_job_offer(npc_ent);
      show(line);
      var fresh = npc_task_of(npc_ent);
      if (fresh && !fresh.on) job_detail_modal();
    };
    acts.appendChild(b_work);
  }
  function job_detail_modal() {
    var job = npc_task_of(npc_ent);
    if (!job) return;
    var detail = elv("div");
    var what = "Cull " + job.need + " hostile" + (job.need > 1 ? "s" : "") + " in the wilds.";
    if (job.kind == "gather")
      what = "Bring " + job.need + " " + (TALK.job_labels[job.item_kind] || job.item_kind) + (job.need > 1 ? "s" : "") + ".";
    detail.appendChild(elv("div", "li", what));
    var rw = elv("div", "li");
    rw.appendChild(elv("div", "nm", "Reward"));
    rw.appendChild(elv("div", "ds", job.gold + " gold · " + job.xp + " xp" + (job.fame ? " · " + job.fame + " fame" : "")));
    detail.appendChild(rw);
    var cur = npc_job_count(npc_ent);
    if (job.kind == "gather" && cur > 0) detail.appendChild(elv("div", "mini", "You already carry " + cur + " of " + job.need + "."));
    modal("Task from " + npc_ent.name, detail, [
      {
        t: "Accept task",
        pri: 1,
        fn: () => {
          show(npc_job_accept(npc_ent) || "The offer stands.");
        },
      },
      { t: "Not now" },
    ]);
  }
  function draw_role_acts() {
    var label = null;
    var fn = null;
    if (npc_ent.role == "merch") {
      label = "Trade (stock)";
      fn = () => {
        close_modal();
        trade_open(npc_ent);
      };
    }
    if (npc_ent.role == "grocer") {
      label = "Trade (food)";
      fn = () => {
        close_modal();
        trade_open(npc_ent);
      };
    }
    if (npc_ent.role == "smith") {
      label = "Repair gear";
      fn = () => {
        close_modal();
        UI.repair(npc_ent);
      };
    }
    if (npc_ent.role == "heal") {
      label = "Healing (" + npc_ent.price + "g)";
      fn = () => {
        close_modal();
        UI.heal(npc_ent);
      };
    }
    if (npc_ent.role == "guard") {
      label = "Town report";
      fn = () => {
        close_modal();
        talk_guard(npc_ent);
        refresh();
      };
    }
    if (npc_ent.role == "traveler") {
      label = "Ask the way";
      fn = () => {
        close_modal();
        talk_traveler(npc_ent);
        refresh();
      };
    }
    if (npc_ent.role == "hunter") {
      label = "Mark prey";
      fn = () => {
        close_modal();
        talk_hunter(npc_ent);
        refresh();
      };
    }
    if (npc_ent.role == "elder") {
      label = "Ask the elder";
      fn = () => {
        close_modal();
        talk_elder(npc_ent);
        refresh();
      };
    }
    if (npc_ent.role == "comp") {
      label = "Fight beside me";
      fn = () => {
        close_modal();
        talk_comp(npc_ent);
        refresh();
      };
    }
    if (!label) return;
    var elm = elv("button", null, label);
    elm.onclick = fn;
    acts.appendChild(elm);
  }
  draw_acts();
};
