var CRE = null;

function create_collapse(title, key, render_fn) {
  UI.cre_c[key] = UI.cre_c[key] !== false;
  var wrap = elv("div", "collap");
  var head_cls = "colhead";
  var chev = "▸";
  var body_cls = "colbody hide";
  if (UI.cre_c[key]) {
    head_cls = "colhead on";
    chev = "▾";
    body_cls = "colbody";
  }
  var head = elv("button", head_cls);
  head.appendChild(elv("span", null, title));
  head.appendChild(elv("span", "sp"));
  head.appendChild(elv("span", "chev", chev));
  var body = elv("div", body_cls);
  head.onclick = () => {
    UI.cre_c[key] = !UI.cre_c[key];
    render_fn();
  };
  wrap.appendChild(head);
  wrap.appendChild(body);
  return { wrap: wrap, body: body, head: head };
}

function new_run_screen() {
  var app = elid("app");
  app.innerHTML = "";
  var elm = elv("div", "create create1 modewide");
  var h1 = elv("h1");
  h1.innerHTML = "CHOOSE <span>A JOURNEY</span>";
  elm.appendChild(h1);
  elm.appendChild(
    elv("div", "sub", "Pick a game mode — the wall fills the screen, tap a journey card to select it."),
  );
  var chosen = null;
  var car = elv("div", "modewall");
  var start_btn = null;
  var pick_mode = (md, card) => {
    chosen = md;
    var cards = car.querySelectorAll(".modecard");
    cards.forEach((wx) => wx.classList.remove("sel"));
    if (card) card.classList.add("sel");
    start_btn.classList.remove("hide");
    start_btn.firstChild.textContent = "Begin: " + md.name;
  };
  MODES.forEach((md) => {
    var locked = !mode_unlocked(md.id);
    var card = elv("button", "modecard");
    if (locked) card.classList.add("lock");
    var top = elv("div", "mctop");
    var ic = elv("div", "mcicon");
    ic.appendChild(icon_el(md.icon, 26));
    top.appendChild(ic);
    top.appendChild(elv("div", "mcname", md.name));
    if (locked) {
      var lk = elv("div", "mclock");
      lk.appendChild(icon_el("lock", 15));
      top.appendChild(lk);
    }
    card.appendChild(top);
    card.appendChild(elv("div", "mcdesc", md.desc));
    if (locked) card.appendChild(elv("div", "mcdesc mclocktxt", mode_lock_txt(md.id)));
    card.onclick = () => {
      if (locked) {
        notify(mode_lock_txt(md.id));
        return;
      }
      pick_mode(md, card);
    };
    car.appendChild(card);
  });
  elm.appendChild(car);
  var btnrow = elv("div", "btnrow modewidebtns");
  var back = elv("button", null, "Back");
  back.onclick = render_menu;
  btnrow.appendChild(back);
  start_btn = elv("button", "pri hide");
  var stxt = elv("span", null, "Begin");
  start_btn.appendChild(stxt);
  start_btn.onclick = () => {
    if (!chosen) {
      notify("Tap a journey card first.");
      return;
    }
    if (chosen.id == "random") {
      run_begin(random_run_opts(null));
      return;
    }
    template_screen(chosen.id);
  };
  btnrow.appendChild(start_btn);
  elm.appendChild(btnrow);
  app.appendChild(elm);
  MODES.some((md) => {
    if (!mode_unlocked(md.id)) return false;
    var first_card = car.querySelectorAll(".modecard")[MODES.indexOf(md)];
    pick_mode(md, first_card);
    return true;
  });
}

function create_screen(mode, tpl) {
  var md = mode_def(mode);
  CRE = {
    mode: mode,
    step: 0,
    max_step: 0,
    name: "",
    sex: "male",
    age: 28,
    body: 1,
    icon: "comp",
    cls: "sword",
    race: "human",
    org: "reborn",
    pts: { str: 0, agi: 0, int: 0, vit: 0, luk: 0 },
    left: 5,
    skills: [],
    dials: { mob: 1, loot: 1, danger: 1 },
    flav: "mixall",
    size: 5,
    pd: false,
    en: false,
    np: true,
    tpl_id: null,
  };
  if (tpl) {
    var keys = ["name", "sex", "age", "body", "icon", "cls", "race", "org", "skills", "tpl_id"];
    keys.forEach((key) => {
      if (tpl[key] == null) return;
      if (key == "skills") CRE.skills = tpl.skills.slice();
      else CRE[key] = tpl[key];
    });
    CRE.max_step = steps_last_id();
    if (tpl.pts) CRE.pts = { str: tpl.pts.str || 0, agi: tpl.pts.agi || 0, int: tpl.pts.int || 0, vit: tpl.pts.vit || 0, luk: tpl.pts.luk || 0 };
    var spent = 0;
    ["str", "agi", "int", "vit", "luk"].forEach((key) => (spent += CRE.pts[key]));
    CRE.left = Math.max(0, 5 - spent);
  }
  if (md && md.name) CRE.mode_name = md.name;
  create_render();
}

function create_steps() {
  var list = [
    { id: "identity", name: "Identity" },
    { id: "blood", name: "Race & Origin" },
    { id: "class", name: "Class" },
    { id: "attrs", name: "Attributes" },
    { id: "skills", name: "Starting Skills" },
  ];
  if (CRE.mode == "custom") list.push({ id: "world", name: "World Rules" });
  list.push({ id: "review", name: "Review" });
  return list;
}

function steps_last_id() {
  return create_steps().length - 1;
}

function create_step_valid(stp) {
  if (stp.id == "identity") {
    var age_val = parseInt(CRE.age, 10);
    return age_val >= 18 && age_val <= 90;
  }
  return true;
}

function create_skill_left() {
  var left = start_skill_budget();
  CRE.skills.forEach((sid) => {
    var sd = start_skill_def(sid);
    if (!sd) return;
    if (sd.cost < 0) left += -sd.cost;
    else left -= sd.cost;
  });
  return left;
}

function create_base() {
  return create_base_stats({ sex: CRE.sex, body: CRE.body, age: CRE.age, cls: CRE.cls, race: CRE.race, org: CRE.org });
}

function create_attr_notes() {
  var out = [];
  var tmp_r = POOLS.races.find((wx) => wx.id == CRE.race);
  var tmp_c = POOLS.classes.find((wx) => wx.id == CRE.cls);
  var tmp_o = POOLS.origins.find((wx) => wx.id == CRE.org);
  var tmp_b = DATA.bodies[CRE.body] || DATA.bodies[1];
  var tmp_band = age_band(CRE.age);
  var tmp_sex = DATA.sex_mods[CRE.sex] || {};
  out.push({ src: "Body — " + tmp_b.name, mods: tmp_b.mods || {} });
  out.push({ src: "Gender — " + sex_label(CRE.sex), mods: tmp_sex });
  out.push({ src: "Age — " + tmp_band.name + " (" + CRE.age + ")", mods: tmp_band.mods });
  if (tmp_r) out.push({ src: "Race — " + tmp_r.name, mods: tmp_r.mods || {} });
  if (tmp_c) out.push({ src: "Class — " + tmp_c.name, mods: tmp_c.mods || {} });
  if (tmp_o) out.push({ src: "Origin — " + tmp_o.name, mods: tmp_o.mods || {} });
  return out;
}

function sex_label(sex) {
  var out = "Female";
  if (sex == "male") out = "Male";
  return out;
}

function mods_text(mods) {
  var parts = [];
  var names = { str: "STR", agi: "AGI", int: "INT", vit: "VIT", luk: "LUK", def: "DEF" };
  for (var key in mods) {
    var val = mods[key];
    var sign = "+";
    if (val < 0) sign = "";
    parts.push((names[key] || key) + " " + sign + val);
  }
  if (!parts.length) return "no stat change";
  return parts.join(", ");
}

function create_render() {
  var app = elid("app");
  app.innerHTML = "";
  var steps = create_steps();
  var stp = steps[CRE.step];
  var elm = elv("div", "create create2");
  var h1 = elv("h1");
  h1.innerHTML = "CREATE <span>YOUR CHARACTER</span>";
  elm.appendChild(h1);
  var steps_bar = elv("div", "cresteps");
  steps.forEach((sd, si) => {
    var chip = elv("button", "crestep");
    if (si == CRE.step) chip.classList.add("on");
    else if (si < CRE.step) chip.classList.add("done");
    chip.appendChild(elv("span", "num", String(si + 1)));
    chip.appendChild(elv("span", "lbl", sd.name));
    chip.disabled = si > CRE.max_step;
    chip.onclick = () => {
      if (si > CRE.max_step || si == CRE.step) return;
      CRE.step = si;
      create_render();
    };
    steps_bar.appendChild(chip);
  });
  elm.appendChild(steps_bar);
  var md = mode_def(CRE.mode);
  elm.appendChild(
    elv("div", "sub", stp.name + " — " + md.name + " mode. Step " + (CRE.step + 1) + " of " + steps.length + "."),
  );
  var body = elv("div", "crebody");
  if (stp.id == "identity") create_step_identity(body);
  if (stp.id == "blood") create_step_blood(body);
  if (stp.id == "class") create_step_class(body);
  if (stp.id == "attrs") create_step_attrs(body);
  if (stp.id == "skills") create_step_skills(body);
  if (stp.id == "world") create_step_world(body);
  if (stp.id == "review") create_step_review(body);
  elm.appendChild(body);
  var nav = elv("div", "btnrow crenav");
  var back = elv("button", null, "Back");
  back.onclick = () => {
    if (CRE.step > 0) {
      CRE.step--;
      create_render();
      return;
    }
    template_screen(CRE.mode);
  };
  nav.appendChild(back);
  var valid = create_step_valid(stp);
  if (CRE.step < steps.length - 1) {
    var next = elv("button", "pri", "Next");
    if (!valid) next.disabled = true;
    next.onclick = () => {
      if (!create_step_valid(steps[CRE.step])) return;
      if (CRE.step + 1 > CRE.max_step) CRE.max_step = CRE.step + 1;
      CRE.step++;
      create_render();
    };
    nav.appendChild(next);
  } else {
    var go = elv("button", "pri", "Begin the Run");
    go.onclick = create_begin;
    nav.appendChild(go);
  }
  elm.appendChild(nav);
  app.appendChild(elm);
  body.scrollTop = 0;
}

function create_step_identity(elm) {
  elm.appendChild(elv("h3", "sh", "Name"));
  var nrow = elv("div", "nrow");
  var name = elv("input");
  name.placeholder = "leave blank for a generated name";
  name.value = CRE.name;
  name.oninput = () => {
    CRE.name = name.value;
  };
  nrow.appendChild(name);
  var dice = elv("button", "pbtn");
  dice.appendChild(icon_el("dice", 16));
  dice.title = "Random name";
  dice.onclick = () => {
    set_seed("name" + (Date.now() % 99999));
    name.value = gen_name("fan");
    CRE.name = name.value;
  };
  nrow.appendChild(dice);
  elm.appendChild(nrow);
  var cols = elv("div", "crecols");
  var col_a = elv("div", "crecol");
  var col_b = elv("div", "crecol");
  cols.appendChild(col_a);
  cols.appendChild(col_b);
  col_a.appendChild(elv("h3", "sh", "Gender"));
  var srow = elv("div", "nrow");
  ["male", "female"].forEach((sid) => {
    var sb = elv("button", "card");
    if (CRE.sex == sid) sb.classList.add("sel");
    sb.appendChild(elv("div", "cn", sex_label(sid)));
    sb.appendChild(elv("div", "cd", mods_text(DATA.sex_mods[sid])));
    sb.onclick = () => {
      CRE.sex = sid;
      create_render();
    };
    srow.appendChild(sb);
  });
  col_a.appendChild(srow);
  col_a.appendChild(elv("h3", "sh", "Age — 18 to 90 years"));
  var arow = elv("div", "nrow");
  var agein = elv("input");
  agein.type = "number";
  agein.min = "18";
  agein.max = "90";
  agein.value = String(CRE.age);
  agein.oninput = () => {
    CRE.age = agein.value;
  };
  arow.appendChild(agein);
  var adice = elv("button", "pbtn");
  adice.appendChild(icon_el("dice", 16));
  adice.title = "Random age";
  adice.onclick = () => {
    set_seed("age" + (Date.now() % 99999));
    agein.value = String(18 + roll(0, 72));
    CRE.age = agein.value;
  };
  arow.appendChild(adice);
  col_a.appendChild(arow);
  var band = age_band(CRE.age);
  col_a.appendChild(elv("div", "mini", band.name + " years: " + band.txt + " Base stats: " + mods_text(band.mods) + "."));
  col_a.appendChild(elv("h3", "sh", "Body type — sets your body weight"));
  var bgrid = elv("div", "bgrid");
  DATA.bodies.forEach((bd, bi) => {
    var bcard = elv("button", "card");
    if (bi == CRE.body) bcard.classList.add("sel");
    var ce = elv("div", "ce");
    ce.appendChild(icon_el(bd.icon, 24));
    bcard.appendChild(ce);
    bcard.appendChild(elv("div", "cn", bd.name));
    bcard.appendChild(elv("div", "cd", bd.kg + " kg · " + mods_text(bd.mods || {})));
    bcard.onclick = () => {
      CRE.body = bi;
      create_render();
    };
    bgrid.appendChild(bcard);
  });
  col_a.appendChild(bgrid);
  col_a.appendChild(elv("div", "mini", DATA.bodies[CRE.body].txt));
  col_b.appendChild(elv("h3", "sh", "Portrait"));
  var pg = elv("div", "pgrid");
  DATA.portraits.forEach((e2) => {
    var pb = elv("button", "pbtn");
    pb.appendChild(icon_el(e2, 18));
    if (e2 == CRE.icon) pb.classList.add("sel");
    pb.dataset.icon = e2;
    pb.onclick = () => {
      CRE.icon = e2;
      create_render();
    };
    pg.appendChild(pb);
  });
  col_b.appendChild(pg);
  elm.appendChild(cols);
}

function create_step_blood(elm) {
  elm.appendChild(elv("h3", "sh", "Race"));
  var rgrid = elv("div", "cgrid2");
  POOLS.races.forEach((tmp_r) => {
    var rcard = elv("button", "card");
    if (tmp_r.id == CRE.race) rcard.classList.add("sel");
    var rce = elv("div", "ce");
    rce.appendChild(icon_el(tmp_r.icon || "figure", 22));
    rcard.appendChild(rce);
    rcard.appendChild(elv("div", "cn", tmp_r.name));
    rcard.appendChild(elv("div", "cd", (tmp_r.txt || "") + " · " + mods_text(tmp_r.mods || {})));
    rcard.onclick = () => {
      CRE.race = tmp_r.id;
      create_render();
    };
    rgrid.appendChild(rcard);
  });
  elm.appendChild(rgrid);
  elm.appendChild(elv("h3", "sh", "Origin"));
  var un = unlock_list();
  var ogrid = elv("div", "cgrid2");
  POOLS.origins.forEach((obj) => {
    var locked = obj.lock && un.indexOf(obj.lock) < 0 && !SET.dev_mode;
    var ocard = elv("button", "card");
    if (obj.id == CRE.org) ocard.classList.add("sel");
    if (locked) ocard.classList.add("lock");
    var oname = obj.name;
    if (locked) oname += " (locked)";
    var oce = elv("div", "ce");
    oce.appendChild(icon_el(obj.icon || "comp", 22));
    ocard.appendChild(oce);
    ocard.appendChild(elv("div", "cn", oname));
    ocard.appendChild(elv("div", "cd", obj.txt + " · " + mods_text(obj.mods || {})));
    ocard.onclick = () => {
      if (locked) {
        notify("Locked origins unlock through achievements.");
        return;
      }
      CRE.org = obj.id;
      create_render();
    };
    ogrid.appendChild(ocard);
  });
  elm.appendChild(ogrid);
  elm.appendChild(elv("div", "mini locknote", "Locked origins unlock through achievements."));
}

function create_step_class(elm) {
  elm.appendChild(elv("div", "mini", "One table now: every class carries one active skill and its own passive talent. Pick the life your character led."));
  var cg = elv("div", "cgrid");
  POOLS.classes.forEach((tmp_c) => {
    if (tmp_c.hero == 0) return;
    var card = elv("button", "card");
    if (tmp_c.id == CRE.cls) card.classList.add("sel");
    var ce = elv("div", "ce");
    ce.appendChild(icon_el(tmp_c.icon || DATA.cls_icon[tmp_c.id] || "comp", 22));
    card.appendChild(ce);
    card.appendChild(elv("div", "cn", tmp_c.name));
    var act_n = (tmp_c.skills || []).length;
    var unit = " active skills";
    if (act_n == 1) unit = " active skill";
    var kit = act_n + unit;
    if (tmp_c.passive) kit += " · 1 passive";
    card.appendChild(elv("div", "cd", kit));
    card.appendChild(elv("div", "cd", mods_text(tmp_c.mods || {})));
    card.onclick = () => {
      CRE.cls = tmp_c.id;
      create_drop_granted_skills();
      create_render();
    };
    cg.appendChild(card);
  });
  elm.appendChild(cg);
  var sel_c = POOLS.classes.find((wx) => wx.id == CRE.cls);
  if (sel_c) {
    elm.appendChild(elv("h3", "sh", "Class kit — " + sel_c.name));
    var info = elv("div", "li classkit");
    (sel_c.skills || []).forEach((gsk) => {
      info.appendChild(elv("div", "ds", "Active skill: " + gsk.name + " (" + gsk.mp + " mp) — " + gsk.txt));
    });
    if (sel_c.passive)
      info.appendChild(elv("div", "ds", "Passive: " + sel_c.passive.name + " — " + sel_c.passive.desc));
    info.appendChild(elv("div", "ds", "Grows on level up: " + mods_text(sel_c.grows || {})));
    elm.appendChild(info);
  }
}

function create_drop_granted_skills() {
  var own_c = POOLS.classes.find((wx) => wx.id == CRE.cls);
  if (!own_c) return;
  var ids = [];
  (own_c.skills || []).forEach((gsk) => ids.push(gsk.id));
  if (own_c.passive) ids.push(own_c.passive.id);
  CRE.skills = CRE.skills.filter((sid) => ids.indexOf(sid) < 0);
}

function create_step_attrs(elm) {
  elm.appendChild(elv("h3", "sh", "Attribute Points"));
  elm.appendChild(
    elv(
      "div",
      "mini",
      "Base stats come locked from body, gender, age, class, race and origin — they cannot be spent. Only the added points below are yours.",
    ),
  );
  elm.appendChild(
    elv("div", "mini ptslbl", create_pts_text()),
  );
  var notes = create_attr_notes();
  var notes_box = create_collapse("Where the base stats come from", "attrs_notes", create_render);
  notes.forEach((nt) => {
    notes_box.body.appendChild(elv("div", "ds", nt.src + ": " + mods_text(nt.mods)));
  });
  elm.appendChild(notes_box.wrap);
  var base = create_base();
  var stat_grid = elv("div", "statg");
  [
    ["str", "STR"],
    ["agi", "AGI"],
    ["int", "INT"],
    ["vit", "VIT"],
    ["luk", "LUK"],
  ].forEach((pr) => {
    stat_grid.appendChild(create_attr_row(pr[0], pr[1], base[pr[0]]));
  });
  elm.appendChild(stat_grid);
}

function create_pts_text() {
  var out = "Free stat points: " + CRE.left + " — all spent.";
  if (CRE.left > 0) out = "Free stat points: " + CRE.left + " — tap the + beside a stat below.";
  return out;
}

function create_attr_row(skey, lbl, base_val) {
  var li = elv("div", "li statli");
  var row = elv("div", "row");
  row.appendChild(elv("span", "nm", lbl));
  row.appendChild(elv("span", "sp"));
  row.appendChild(elv("span", "mini", "base " + base_val + " + added " + CRE.pts[skey] + " = " + (base_val + CRE.pts[skey])));
  var minus = elv("button", "statplus", "−");
  minus.title = "Remove an added point from " + lbl;
  var val = elv("b", "attradd", String(CRE.pts[skey]));
  var plus = elv("button", "statplus pri", "+");
  plus.title = "Add a point to " + lbl;
  var sync = () => {
    val.textContent = String(CRE.pts[skey]);
    row.children[2].textContent = "base " + base_val + " + added " + CRE.pts[skey] + " = " + (base_val + CRE.pts[skey]);
    minus.disabled = CRE.pts[skey] <= 0;
    plus.disabled = CRE.left <= 0;
    var lbl_el = document.querySelector(".create .ptslbl");
    if (lbl_el) lbl_el.textContent = create_pts_text();
  };
  minus.onclick = () => {
    if (CRE.pts[skey] <= 0) return;
    CRE.pts[skey]--;
    CRE.left++;
    sync();
  };
  plus.onclick = () => {
    if (CRE.left <= 0) return;
    CRE.pts[skey]++;
    CRE.left--;
    sync();
  };
  row.appendChild(minus);
  row.appendChild(val);
  row.appendChild(plus);
  li.appendChild(row);
  sync();
  return li;
}

function create_skill_row(sd, mode) {
  var li = elv("div", "li treecell");
  var row = elv("div", "row");
  var ic = ["warn", "#dfa63f"];
  if (sd.kind != "negative") ic = skill_icon(sd.id);
  row.appendChild(icon_el(ic[0], 15, ic[1]));
  row.appendChild(elv("span", "nm", sd.name));
  row.appendChild(elv("span", "sp"));
  var kind_txt = "DRAWBACK";
  if (sd.kind == "active") kind_txt = "ACTIVE";
  else if (sd.kind == "passive") kind_txt = "PASSIVE";
  var kind_tag = elv("span", "tag", kind_txt);
  row.appendChild(kind_tag);
  var taken = mode == "taken" || CRE.skills.indexOf(sd.id) >= 0;
  var bt_cls = null;
  if (taken) bt_cls = "pri";
  var bt_txt = "Take";
  if (mode == "granted") bt_txt = "Granted";
  else if (taken) bt_txt = "Taken";
  var bt = elv("button", bt_cls, bt_txt);
  if (mode == "granted" || mode == "taken") bt.disabled = true;
  bt.onclick = () => {
    var idx = CRE.skills.indexOf(sd.id);
    if (idx >= 0) {
      CRE.skills.splice(idx, 1);
      create_render();
      return;
    }
    if (sd.cost > 0 && create_skill_left() < sd.cost) {
      notify("Not enough skill points — pick a drawback to gain more.");
      return;
    }
    CRE.skills.push(sd.id);
    create_render();
  };
  row.appendChild(bt);
  li.appendChild(row);
  var cost_txt = "";
  var point_unit = " skill point";
  if (sd.cost != 1) point_unit = " skill points";
  if (mode == "granted") cost_txt = "Granted by your class.";
  else if (sd.cost < 0) cost_txt = "Grants +" + -sd.cost + " skill points.";
  else cost_txt = "Costs " + sd.cost + point_unit + ".";
  li.appendChild(elv("div", "ds", cost_txt + " " + sd.txt));
  return li;
}

function create_step_skills(elm) {
  var left = create_skill_left();
  elm.appendChild(elv("h3", "sh", "Starting Skills — " + left + " skill points"));
  elm.appendChild(
    elv(
      "div",
      "mini",
      "Active skills cost skill points and can be cast in battle. Passives work forever once taken. Drawbacks grant extra skill points you can spend later in the skill tree. Your class already grants its own kit.",
    ),
  );
  var sel_c = POOLS.classes.find((wx) => wx.id == CRE.cls);
  var granted_ids = [];
  if (sel_c) {
    (sel_c.skills || []).forEach((gsk) => granted_ids.push(gsk.id));
    if (sel_c.passive) granted_ids.push(sel_c.passive.id);
    var names = (sel_c.skills || []).map((text) => text.name).join(" · ");
    var kit_txt = "Active: " + (names || "none");
    if (sel_c.passive) kit_txt += " · Passive: " + sel_c.passive.name;
    elm.appendChild(elv("div", "mini", "Class kit: " + kit_txt));
  }
  var groups = [
    { kind: "active", title: "Active skills (cost points)", key: "skills_active" },
    { kind: "passive", title: "Passive talents (cost points)", key: "skills_passive" },
    { kind: "negative", title: "Drawbacks (grant points)", key: "skills_negative" },
  ];
  groups.forEach((grp) => {
    var rows = [];
    DATA.start_skills.forEach((sd) => {
      if (sd.kind != grp.kind) return;
      rows.push(create_skill_row(sd, "pick"));
    });
    if (!rows.length) return;
    var box = create_collapse(grp.title, grp.key, create_render);
    var grid = elv("div", "treegrid");
    rows.forEach((rw) => grid.appendChild(rw));
    box.body.appendChild(grid);
    elm.appendChild(box.wrap);
  });
}

function create_step_world(elm) {
  elm.appendChild(elv("h3", "sh", "World rules"));
  [
    ["Enemy power", "mob"],
    ["Loot", "loot"],
    ["World danger", "danger"],
  ].forEach((text) => {
    var fr = elv("div", "frow");
    var lb = elv("label", null, text[0] + " x" + CRE.dials[text[1]].toFixed(2));
    var slider = elv("input");
    slider.type = "range";
    slider.min = "0.5";
    slider.max = "2";
    slider.step = "0.1";
    slider.value = String(CRE.dials[text[1]]);
    slider.oninput = () => {
      CRE.dials[text[1]] = parseFloat(slider.value);
      lb.textContent = text[0] + " x" + slider.value;
    };
    fr.appendChild(lb);
    fr.appendChild(slider);
    elm.appendChild(fr);
  });
  elm.appendChild(
    opt_row(
      "World Flavor",
      DATA.flavors.map((tmp_f) => ({ id: tmp_f.id, name: tmp_f.name })),
      CRE.flav,
      (id) => {
        CRE.flav = id;
      },
    ),
  );
  elm.appendChild(
    opt_row(
      "Run Length",
      [
        ["3", "Short (3 acts)"],
        ["5", "Standard (5 acts)"],
        ["8", "Long (8 acts)"],
      ].map((wx) => ({ id: wx[0], name: wx[1] })),
      String(CRE.size),
      (id) => {
        CRE.size = parseInt(id);
      },
    ),
  );
  var checks = elv("div", "frow checks");
  [
    [
      "Permadeath (death is final)",
      () => CRE.pd,
      () => {
        CRE.pd = !CRE.pd;
      },
    ],
    [
      "Endless rift after victory",
      () => CRE.en,
      () => {
        CRE.en = !CRE.en;
      },
    ],
    [
      "Unique NPCs (companions, romance)",
      () => CRE.np,
      () => {
        CRE.np = !CRE.np;
      },
    ],
  ].forEach((tmp_c) => {
    var cb2 = elv("input");
    cb2.type = "checkbox";
    cb2.checked = tmp_c[1]();
    cb2.onchange = tmp_c[2];
    var lab = elv("label", null);
    lab.style.display = "inline-flex";
    lab.style.gap = "6px";
    lab.style.alignItems = "center";
    lab.style.marginRight = "14px";
    lab.appendChild(cb2);
    lab.appendChild(document.createTextNode(tmp_c[0]));
    checks.appendChild(lab);
  });
  elm.appendChild(checks);
}

function create_step_review(elm) {
  var base = create_base();
  var sum = elv("div", "li");
  sum.appendChild(elv("div", "ds", "Name: " + ((CRE.name || "").trim() || "generated at run start")));
  sum.appendChild(elv("div", "ds", "Gender: " + sex_label(CRE.sex) + " · Age: " + CRE.age + " (" + age_band(CRE.age).name + ")"));
  sum.appendChild(elv("div", "ds", "Body: " + DATA.bodies[CRE.body].name + " (" + DATA.bodies[CRE.body].kg + " kg) · Portrait: " + CRE.icon));
  var tmp_r = POOLS.races.find((wx) => wx.id == CRE.race);
  var tmp_c = POOLS.classes.find((wx) => wx.id == CRE.cls);
  var tmp_o = POOLS.origins.find((wx) => wx.id == CRE.org);
  var race_nm = CRE.race;
  if (tmp_r) race_nm = tmp_r.name;
  var org_nm = CRE.org;
  if (tmp_o) org_nm = tmp_o.name;
  var cls_nm = CRE.cls;
  if (tmp_c) cls_nm = tmp_c.name;
  sum.appendChild(elv("div", "ds", "Race: " + race_nm + " · Origin: " + org_nm));
  elm.appendChild(sum);
  elm.appendChild(elv("h3", "sh", "Attributes"));
  var stat_grid = elv("div", "statg");
  [
    ["str", "STR"],
    ["agi", "AGI"],
    ["int", "INT"],
    ["vit", "VIT"],
    ["luk", "LUK"],
  ].forEach((pr) => {
    var li = elv("div", "li statli");
    var row = elv("div", "row");
    row.appendChild(elv("span", "nm", pr[1]));
    row.appendChild(elv("span", "sp"));
    row.appendChild(
      elv("b", null, String(base[pr[0]] + CRE.pts[pr[0]])),
    );
    li.appendChild(row);
    li.appendChild(
      elv("div", "ds", "base " + base[pr[0]] + " + added " + CRE.pts[pr[0]]),
    );
    stat_grid.appendChild(li);
  });
  elm.appendChild(stat_grid);
  elm.appendChild(elv("h3", "sh", "Class kit"));
  var kit_box = elv("div", "li");
  if (tmp_c) {
    (tmp_c.skills || []).forEach((gsk) => {
      kit_box.appendChild(elv("div", "ds", "Active skill: " + gsk.name + " (" + gsk.mp + " mp) — " + gsk.txt));
    });
    if (tmp_c.passive)
      kit_box.appendChild(elv("div", "ds", "Passive: " + tmp_c.passive.name + " — " + tmp_c.passive.desc));
  }
  elm.appendChild(kit_box);
  elm.appendChild(elv("h3", "sh", "Starting skills"));
  var sk_box = elv("div", "treegrid");
  var picked = [];
  CRE.skills.forEach((sid) => {
    var sd = start_skill_def(sid);
    if (!sd) return;
    picked.push(sd);
    sk_box.appendChild(create_skill_row(sd, "taken"));
  });
  if (tmp_c) {
    (tmp_c.skills || []).forEach((gsk) => {
      var fake = { id: gsk.id, name: gsk.name, kind: "active", cost: 0, txt: gsk.txt + " (mp " + gsk.mp + ")" };
      sk_box.appendChild(create_skill_row(fake, "granted"));
    });
  }
  if (!sk_box.children.length)
    elm.appendChild(elv("div", "mini", "No extra starting skills — your class kit carries the run."));
  else elm.appendChild(sk_box);
  elm.appendChild(elv("h3", "sh", "World seed (optional)"));
  var seed = elv("input");
  seed.placeholder = "leave blank for random";
  seed.className = "seedin";
  elm.appendChild(seed);
  elm.appendChild(elv("div", "mini", "The seed shapes the whole world. Leave it blank unless you want a specific one."));
  elm.appendChild(elv("div", "mini", "Darkness falls from 18:00; first light shows at 05:00."));
  elm.appendChild(elv("h3", "sh", "Character template"));
  var tpl_row = elv("div", "tplrow");
  var tpl_bt = elv("button", null, CRE.tpl_id ? "Update saved template" : "Save as template");
  tpl_bt.onclick = () => {
    template_save();
    create_render();
  };
  tpl_row.appendChild(tpl_bt);
  if (CRE.tpl_id) {
    var tpl_fresh = elv("button", null, "Save as new copy");
    tpl_fresh.onclick = () => {
      CRE.tpl_id = null;
      template_save();
      create_render();
    };
    tpl_row.appendChild(tpl_fresh);
  }
  elm.appendChild(tpl_row);
  elm.appendChild(
    elv("div", "mini", "Saving is optional — a template keeps the name, look, race, origin, class, stat points and starting skills so the next run can begin from it. Skip it and nothing is stored."),
  );
}

function template_list() {
  if (!Array.isArray(SET.templates)) SET.templates = [];
  return SET.templates;
}

function template_screen(mode, sel_id) {
  var app = elid("app");
  app.innerHTML = "";
  var tpls = template_list();
  var md = mode_def(mode);
  var sel = sel_id || "new";
  if (sel != "new" && !tpls.some((row) => row.id == sel)) {
    sel = "new";
    if (tpls.length) sel = tpls[0].id;
  }
  var elm = elv("div", "create create1 modewide");
  var h1 = elv("h1");
  h1.innerHTML = "CHOOSE <span>A CHARACTER</span>";
  elm.appendChild(h1);
  elm.appendChild(
    elv("div", "sub", "Run a character you already designed for " + md.name + " mode, or start a new design. Templates keep name, look, race, origin, class, stats and skills."),
  );
  var wall = elv("div", "modewall");
  var new_card = elv("button", "modecard");
  var ntop = elv("div", "mctop");
  var nic = elv("div", "mcicon");
  nic.appendChild(icon_el("edit", 26));
  ntop.appendChild(nic);
  ntop.appendChild(elv("div", "mcname", "New character"));
  new_card.appendChild(ntop);
  new_card.appendChild(elv("div", "mcdesc", "Design a brand-new character from scratch for this run."));
  wall.appendChild(new_card);
  tpls.forEach((tpl) => {
    var card = elv("button", "modecard tplcard");
    var top = elv("div", "mctop");
    var ic = elv("div", "mcicon");
    ic.appendChild(icon_el(tpl.icon || "comp", 26));
    top.appendChild(ic);
    top.appendChild(elv("div", "mcname", tpl.name || "Unnamed design"));
    card.appendChild(top);
    var cls_c = POOLS.classes.find((wx) => wx.id == tpl.cls);
    var race_c = POOLS.races.find((wx) => wx.id == tpl.race);
    card.appendChild(
      elv("div", "mcdesc", (cls_c ? cls_c.name : tpl.cls) + " · " + (race_c ? race_c.name : tpl.race) + " · " + sex_label(tpl.sex) + ", " + (tpl.age || 28)),
    );
    var act_row = elv("div", "tplact");
    var edit = elv("div", "mcdesc mclocktxt tpled", "Edit in creator");
    edit.onclick = (ev) => {
      ev.stopPropagation();
      create_screen(mode, tpl);
    };
    act_row.appendChild(edit);
    var del = elv("div", "mcdesc mclocktxt tpldel", "Delete this template");
    del.onclick = (ev) => {
      ev.stopPropagation();
      SET.templates = template_list().filter((row) => row.id != tpl.id);
      set_save();
      notify("Template deleted.");
      template_screen(mode);
    };
    act_row.appendChild(del);
    card.appendChild(act_row);
    wall.appendChild(card);
  });
  elm.appendChild(wall);
  var btnrow = elv("div", "btnrow modewidebtns");
  var back = elv("button", null, "Back");
  back.onclick = new_run_screen;
  btnrow.appendChild(back);
  var sel_tpl = null;
  if (sel != "new") sel_tpl = tpls.find((row) => row.id == sel);
  var go = elv("button", "pri");
  go.appendChild(elv("span", null, "Begin"));
  var set_sel = (id) => {
    sel = id;
    sel_tpl = sel == "new" ? null : tpls.find((row) => row.id == sel);
    var cards = wall.querySelectorAll(".modecard");
    cards.forEach((wx) => wx.classList.remove("sel"));
    var hit = new_card;
    if (sel_tpl) hit = cards[tpls.indexOf(sel_tpl) + 1];
    if (hit) hit.classList.add("sel");
    var go_txt = "Begin: New character";
    if (sel_tpl) go_txt = "Begin: " + (sel_tpl.name || "Unnamed design");
    go.firstChild.textContent = go_txt;
  };
  new_card.onclick = () => set_sel("new");
  Array.prototype.forEach.call(wall.querySelectorAll(".modecard.tplcard"), (card, ci) => {
    card.onclick = () => set_sel(tpls[ci] ? tpls[ci].id : "new");
  });
  go.onclick = () => {
    if (sel_tpl) template_begin(mode, sel_tpl);
    else create_screen(mode);
  };
  btnrow.appendChild(go);
  elm.appendChild(btnrow);
  app.appendChild(elm);
  set_sel(sel);
}

function template_begin(mode, tpl) {
  var pts = { str: 0, agi: 0, int: 0, vit: 0, luk: 0 };
  if (tpl.pts) {
    ["str", "agi", "int", "vit", "luk"].forEach((key) => (pts[key] = tpl.pts[key] || 0));
  }
  var spent = 0;
  ["str", "agi", "int", "vit", "luk"].forEach((key) => (spent += pts[key]));
  var run_pd = false;
  if (mode == "nightmare") run_pd = true;
  run_begin({
    mode: mode,
    size: 5,
    permadeath: run_pd,
    endless: false,
    npcs_on: true,
    origin: tpl.org,
    cls: tpl.cls,
    race: tpl.race,
    seed: null,
    dials: { mob: 1, loot: 1, danger: 1 },
    flavor: (DATA.flavors.find((tmp_f) => tmp_f.id == "mixall") || DATA.flavors[6]).mix,
    ex: {
      icon: tpl.icon,
      name: tpl.name,
      pts: pts,
      pts_left: Math.max(0, 5 - spent),
      body: tpl.body,
      age: clamp(parseInt(tpl.age, 10) || 28, 18, 90),
      sex: tpl.sex,
      skills: (tpl.skills || []).slice(),
    },
  });
}

function template_save() {
  if (!CRE) return;
  var tpls = template_list();
  var row = {
    id: CRE.tpl_id || "tpl_" + Date.now(),
    name: (CRE.name || "").trim() || "Design " + (tpls.length + 1),
    sex: CRE.sex,
    age: CRE.age,
    body: CRE.body,
    icon: CRE.icon,
    cls: CRE.cls,
    race: CRE.race,
    org: CRE.org,
    pts: Object.assign({}, CRE.pts),
    skills: CRE.skills.slice(),
  };
  var at = tpls.findIndex((row2) => row2.id == row.id);
  if (at >= 0) tpls[at] = row;
  else tpls.push(row);
  if (tpls.length > 12) tpls.shift();
  SET.templates = tpls;
  set_save();
  CRE.tpl_id = row.id;
  notify("Template saved: " + row.name);
}

function create_seed_value(seedin) {
  if (!seedin) return null;
  if (!seedin.value) return null;
  return seedin.value;
}

function create_begin() {
  create_drop_granted_skills();
  var mix = (DATA.flavors.find((tmp_f) => tmp_f.id == "mixall") || DATA.flavors[6]).mix;
  var run_dials = { mob: 1, loot: 1, danger: 1 };
  if (CRE.mode == "custom") {
    run_dials = CRE.dials;
    mix = (DATA.flavors.find((tmp_f) => tmp_f.id == CRE.flav) || DATA.flavors[6]).mix;
  }
  var run_pd = false;
  if (CRE.mode == "nightmare") run_pd = true;
  if (CRE.mode == "custom") run_pd = CRE.pd;
  var seedin = elid("app").querySelector(".seedin");
  run_begin({
    mode: CRE.mode,
    size: CRE.size,
    permadeath: run_pd,
    endless: CRE.en,
    npcs_on: CRE.np,
    origin: CRE.org,
    cls: CRE.cls,
    race: CRE.race,
    seed: create_seed_value(seedin),
    dials: run_dials,
    flavor: mix,
    ex: {
      icon: CRE.icon,
      name: CRE.name,
      pts: CRE.pts,
      pts_left: CRE.left,
      body: CRE.body,
      age: clamp(parseInt(CRE.age, 10) || 28, 18, 90),
      sex: CRE.sex,
      skills: CRE.skills.slice(),
    },
  });
}

function random_run_opts(seed_val) {
  set_seed("chaos" + (Date.now() % 999999));
  var r_cls = pick(POOLS.classes.filter((wx) => wx.hero != 0)).id;
  var r_race = pick(POOLS.races).id;
  var r_org = pick(POOLS.origins).id;
  var r_icon = pick(DATA.portraits);
  var r_body = roll(0, 2);
  var r_age = 18 + roll(0, 72);
  var r_sex = "female";
  if (chance(0.5)) r_sex = "male";
  var keys = ["str", "agi", "int", "vit", "luk"];
  var r_pts = { str: 0, agi: 0, int: 0, vit: 0, luk: 0 };
  for (var idx = 0; idx < 5; idx++) r_pts[pick(keys)]++;
  var act_pool = DATA.start_skills.filter((sd) => sd.kind == "active" && sd.cost <= 3);
  var neg_pool = DATA.start_skills.filter((sd) => sd.kind == "negative");
  var r_skills = [pick(act_pool).id, pick(neg_pool).id];
  return {
    mode: "random",
    size: 5,
    permadeath: false,
    endless: false,
    npcs_on: true,
    origin: r_org,
    cls: r_cls,
    race: r_race,
    seed: seed_val || null,
    dials: { mob: 1, loot: 1, danger: 1 },
    flavor: null,
    ex: { icon: r_icon, name: "", pts: r_pts, body: r_body, age: r_age, sex: r_sex, skills: r_skills },
  };
}

UI.cre_c = {
  attrs_notes: false,
  skills_active: true,
  skills_passive: true,
  skills_negative: true,
  kit: true,
};
