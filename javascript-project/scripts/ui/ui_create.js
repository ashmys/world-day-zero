var CRE = null;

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
      chosen = md;
      var cards = car.querySelectorAll(".modecard");
      cards.forEach((wx) => wx.classList.remove("sel"));
      card.classList.add("sel");
      start_btn.classList.remove("hide");
      start_btn.firstChild.textContent = "Begin: " + md.name;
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
}

function create_screen(mode, tpl) {
  var md = mode_def(mode);
  CRE = {
    mode: mode,
    step: 0,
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
  out.push({ src: "Sex — " + sex_label(CRE.sex), mods: tmp_sex });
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
  var steps_bar = elv("div", "cresteps");
  steps.forEach((sd, si) => {
    var chip = elv("span", "crestep");
    if (si == CRE.step) chip.classList.add("on");
    else if (si < CRE.step) chip.classList.add("done");
    chip.appendChild(elv("span", "num", String(si + 1)));
    chip.appendChild(elv("span", "lbl", sd.name));
    steps_bar.appendChild(chip);
  });
  elm.appendChild(steps_bar);
  var h1 = elv("h1");
  h1.innerHTML = "CREATE <span>YOUR CHARACTER</span>";
  elm.appendChild(h1);
  var md = mode_def(CRE.mode);
  elm.appendChild(
    elv("div", "sub", stp.name + " — " + md.name + " mode. Step " + (CRE.step + 1) + " of " + steps.length + "."),
  );
  if (stp.id == "identity") create_step_identity(elm);
  if (stp.id == "blood") create_step_blood(elm);
  if (stp.id == "class") create_step_class(elm);
  if (stp.id == "attrs") create_step_attrs(elm);
  if (stp.id == "skills") create_step_skills(elm);
  if (stp.id == "world") create_step_world(elm);
  if (stp.id == "review") create_step_review(elm);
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
  elm.appendChild(elv("h3", "sh", "Sex"));
  var srow = elv("div", "nrow");
  ["female", "male"].forEach((sid) => {
    var sb = elv("button", "card");
    sb.style.minWidth = "120px";
    if (CRE.sex == sid) sb.classList.add("sel");
    sb.appendChild(elv("div", "cn", sex_label(sid)));
    sb.appendChild(elv("div", "cd", mods_text(DATA.sex_mods[sid])));
    sb.onclick = () => {
      CRE.sex = sid;
      create_render();
    };
    srow.appendChild(sb);
  });
  elm.appendChild(srow);
  elm.appendChild(elv("h3", "sh", "Age — 18 to 90 years"));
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
  elm.appendChild(arow);
  var band = age_band(CRE.age);
  elm.appendChild(elv("div", "mini", band.name + " years: " + band.txt + " Base stats: " + mods_text(band.mods) + "."));
  elm.appendChild(elv("h3", "sh", "Body type — sets your body weight"));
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
  elm.appendChild(bgrid);
  elm.appendChild(elv("div", "mini", DATA.bodies[CRE.body].txt));
  elm.appendChild(elv("h3", "sh", "Portrait"));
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
  elm.appendChild(pg);
}

function create_step_blood(elm) {
  elm.appendChild(elv("h3", "sh", "Race"));
  var rgrid = elv("div", "cgrid");
  POOLS.races.forEach((tmp_r) => {
    var rcard = elv("button", "card");
    if (tmp_r.id == CRE.race) rcard.classList.add("sel");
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
  var ogrid = elv("div", "cgrid");
  POOLS.origins.forEach((obj) => {
    var locked = obj.lock && un.indexOf(obj.lock) < 0 && !SET.dev_mode;
    var ocard = elv("button", "card");
    if (obj.id == CRE.org) ocard.classList.add("sel");
    if (locked) ocard.classList.add("lock");
    var oname = obj.name;
    if (locked) oname += " (locked)";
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
  elm.appendChild(elv("div", "mini", "One table now: every class carries its own passive talent and active skills. Pick the life your character led."));
  var cg = elv("div", "cgrid");
  POOLS.classes.forEach((tmp_c) => {
    if (tmp_c.hero == 0) return;
    var card = elv("button", "card");
    if (tmp_c.id == CRE.cls) card.classList.add("sel");
    var ce = elv("div", "ce");
    ce.appendChild(icon_el(tmp_c.icon || DATA.cls_icon[tmp_c.id] || "comp", 22));
    card.appendChild(ce);
    card.appendChild(elv("div", "cn", tmp_c.name));
    var pass = "";
    if (tmp_c.passive) pass = tmp_c.passive.name;
    var acts = (tmp_c.skills || []).map((text) => text.name).join(" · ");
    card.appendChild(elv("div", "cd", "Passive: " + pass));
    card.appendChild(elv("div", "cd", "Skills: " + acts));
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
    var info = elv("div", "li");
    if (sel_c.passive) info.appendChild(elv("div", "ds", sel_c.passive.name + ": " + sel_c.passive.desc));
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
  elm.appendChild(elv("h3", "sh", "Attribute Points (5 to add)"));
  elm.appendChild(
    elv(
      "div",
      "mini",
      "Base stats come locked from body, sex, age, class, race and origin — they cannot be spent. Only the added points below are yours.",
    ),
  );
  var notes = create_attr_notes();
  var nlist = elv("div", "li");
  notes.forEach((nt) => {
    nlist.appendChild(elv("div", "ds", nt.src + ": " + mods_text(nt.mods)));
  });
  elm.appendChild(nlist);
  var base = create_base();
  var prow = elv("div", "pts");
  var plbl = elv("div", "mini ptslbl", "Points left: " + CRE.left);
  [
    ["str", "STR"],
    ["agi", "AGI"],
    ["int", "INT"],
    ["vit", "VIT"],
    ["luk", "LUK"],
  ].forEach((pr) => {
    var fr = elv("div", "ptrow");
    fr.appendChild(elv("span", null, pr[1]));
    var minus = elv("button", null, "-");
    var val = elv("b", null, String(CRE.pts[pr[0]]));
    var plus = elv("button", null, "+");
    var tot = elv("span", "mini", "");
    var sync = () => {
      val.textContent = String(CRE.pts[pr[0]]);
      tot.textContent = "base " + base[pr[0]] + " + added " + CRE.pts[pr[0]] + " = " + (base[pr[0]] + CRE.pts[pr[0]]);
      plbl.textContent = "Points left: " + CRE.left;
    };
    minus.onclick = () => {
      if (CRE.pts[pr[0]] <= 0) return;
      CRE.pts[pr[0]]--;
      CRE.left++;
      sync();
    };
    plus.onclick = () => {
      if (CRE.left <= 0) return;
      CRE.pts[pr[0]]++;
      CRE.left--;
      sync();
    };
    fr.appendChild(minus);
    fr.appendChild(val);
    fr.appendChild(plus);
    fr.appendChild(tot);
    prow.appendChild(fr);
    sync();
  });
  elm.appendChild(prow);
  elm.appendChild(plbl);
}

function create_step_skills(elm) {
  var left = create_skill_left();
  elm.appendChild(elv("h3", "sh", "Starting Skills — " + left + " skill points"));
  elm.appendChild(
    elv(
      "div",
      "mini",
      "Positive skills cost skill points. Negative skills (drawbacks) grant skill points you can spend later in the skill tree. Your class already grants its own kit.",
    ),
  );
  var sel_c = POOLS.classes.find((wx) => wx.id == CRE.cls);
  var granted_ids = [];
  if (sel_c) {
    var names = (sel_c.skills || []).map((text) => text.name).join(" · ");
    var pass = "";
    if (sel_c.passive) pass = sel_c.passive.name;
    var kit_txt = names;
    if (pass) kit_txt = names + " + passive " + pass;
    elm.appendChild(elv("div", "mini", "Class kit: " + kit_txt));
    (sel_c.skills || []).forEach((gsk) => granted_ids.push(gsk.id));
    if (sel_c.passive) granted_ids.push(sel_c.passive.id);
  }
  var groups = [
    { kind: "active", title: "Active skills (cost points)" },
    { kind: "passive", title: "Passive talents (cost points)" },
    { kind: "negative", title: "Drawbacks (grant points)" },
  ];
  groups.forEach((grp) => {
    elm.appendChild(elv("h3", "sh", grp.title));
    var grid = elv("div", "cgrid");
    DATA.start_skills.forEach((sd) => {
      if (sd.kind != grp.kind) return;
      var granted = granted_ids.indexOf(sd.id) >= 0;
      var card = elv("button", "card");
      var on = CRE.skills.indexOf(sd.id) >= 0;
      if (on) card.classList.add("sel");
      if (granted) card.classList.add("off");
      var cost_txt = "";
      if (sd.cost < 0) cost_txt = "+" + -sd.cost + " points";
      else {
        var unit = "point";
        if (sd.cost != 1) unit = "points";
        cost_txt = sd.cost + " " + unit;
      }
      card.appendChild(elv("div", "cn", sd.name));
      card.appendChild(elv("div", "cd", sd.txt));
      if (granted) card.appendChild(elv("div", "cd", "Granted by your class"));
      else card.appendChild(elv("div", "cd", cost_txt));
      card.onclick = () => {
        if (granted) {
          notify("Already granted by your class.");
          return;
        }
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
      grid.appendChild(card);
    });
    elm.appendChild(grid);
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
  sum.appendChild(elv("div", "ds", "Sex: " + sex_label(CRE.sex) + " · Age: " + CRE.age + " (" + age_band(CRE.age).name + ")"));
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
  sum.appendChild(elv("div", "ds", "Class: " + cls_nm));
  if (tmp_c && tmp_c.passive) sum.appendChild(elv("div", "ds", "Class passive: " + tmp_c.passive.name + " — " + tmp_c.passive.desc));
  [
    ["str", "STR"],
    ["agi", "AGI"],
    ["int", "INT"],
    ["vit", "VIT"],
    ["luk", "LUK"],
  ].forEach((pr) => {
    sum.appendChild(
      elv("div", "ds", pr[1] + ": base " + base[pr[0]] + " + added " + CRE.pts[pr[0]] + " = " + (base[pr[0]] + CRE.pts[pr[0]])),
    );
  });
  var picked = CRE.skills.map((sid) => {
    var sd = start_skill_def(sid);
    if (!sd) return sid;
    var tag = sd.kind;
    if (sd.cost < 0) tag = "drawback";
    return sd.name + " (" + tag + ")";
  });
  var skill_txt = "none";
  if (picked.length) skill_txt = picked.join(", ");
  sum.appendChild(elv("div", "ds", "Starting skills: " + skill_txt));
  elm.appendChild(sum);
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
  var sel = sel_id || null;
  if (!tpls.some((row) => row.id == sel)) sel = tpls.length ? tpls[0].id : null;
  var elm = elv("div", "create create1 modewide");
  var h1 = elv("h1");
  h1.innerHTML = "CHOOSE <span>A CHARACTER</span>";
  elm.appendChild(h1);
  elm.appendChild(
    elv("div", "sub", "Run a character you already designed for " + md.name + " mode, or start a new design. Templates keep name, look, race, origin, class, stats and skills."),
  );
  var wall = elv("div", "modewall");
  tpls.forEach((tpl) => {
    var card = elv("button", "modecard tplcard");
    if (tpl.id == sel) card.classList.add("sel");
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
    card.onclick = () => template_screen(mode, tpl.id);
    wall.appendChild(card);
  });
  var new_card = elv("button", "modecard");
  var ntop = elv("div", "mctop");
  var nic = elv("div", "mcicon");
  nic.appendChild(icon_el("edit", 26));
  ntop.appendChild(nic);
  ntop.appendChild(elv("div", "mcname", "New character"));
  new_card.appendChild(ntop);
  new_card.appendChild(elv("div", "mcdesc", "Design a brand-new character from scratch for this run."));
  new_card.onclick = () => create_screen(mode);
  wall.appendChild(new_card);
  elm.appendChild(wall);
  var btnrow = elv("div", "btnrow modewidebtns");
  var back = elv("button", null, "Back");
  back.onclick = new_run_screen;
  btnrow.appendChild(back);
  var sel_tpl = null;
  if (sel) sel_tpl = tpls.find((row) => row.id == sel);
  if (sel_tpl) {
    var go = elv("button", "pri", "Begin: " + (sel_tpl.name || "Unnamed design"));
    go.onclick = () => template_begin(mode, sel_tpl);
    btnrow.appendChild(go);
  }
  elm.appendChild(btnrow);
  app.appendChild(elm);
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
