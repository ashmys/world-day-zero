function mods_body() {
  var elm = elv("div");
  elm.appendChild(
    elv(
      "div",
      "mini",
      "Mods merge into the content pools. Drop a folder with a mod.json into the mods/ folder next to index.html and it loads on boot — locally, on http hosting and on itch.io. The list below shows your custom mods only; built-in packs stay active without cluttering it.",
    ),
  );
  var user_list = mods_user_list();
  user_list.forEach((mob_ent) => {
    var li = elv("div", "li");
    var row = elv("div", "row");
    row.appendChild(elv("span", "nm", mob_ent.name));
    row.appendChild(elv("span", "tag", mob_ent.src));
    row.appendChild(elv("span", "sp"));
    var on_cls = null;
    var on_label = "Off";
    if (mob_ent.on) {
      on_cls = "pri";
      on_label = "On";
    }
    var tb = elv("button", on_cls, on_label);
    tb.onclick = () => {
      mod_toggle(mob_ent.id);
      mods_refresh();
    };
    row.appendChild(tb);
    if (mob_ent.src == "user") {
      var rb = elv("button", "danger", "Del");
      rb.onclick = () => {
        mod_remove(mob_ent.id);
        mods_refresh();
      };
      row.appendChild(rb);
    }
    li.appendChild(row);
    var parts = [];
    if (mob_ent.data.enemies) parts.push(mob_ent.data.enemies.length + " enemies");
    if (mob_ent.data.items) parts.push(mob_ent.data.items.length + " items");
    if (mob_ent.data.classes) parts.push(mob_ent.data.classes.length + " classes");
    if (mob_ent.data.origins) parts.push(mob_ent.data.origins.length + " origins");
    if (mob_ent.data.races) parts.push(mob_ent.data.races.length + " races");
    if (mob_ent.data.biomes) parts.push(mob_ent.data.biomes.length + " biomes");
    if (mob_ent.data.events) parts.push(mob_ent.data.events.length + " events");
    if (mob_ent.data.structures) parts.push(mob_ent.data.structures.length + " structures");
    li.appendChild(elv("div", "ds", parts.join(" · ")));
    elm.appendChild(li);
  });
  if (!user_list.length)
    elm.appendChild(elv("div", "mini", "No custom mods yet — the built-in starter pack is active in the background."));
  elm.appendChild(elv("div", "mini", "Folder mods live in mods/<folder>/mod.json next to index.html and load on boot."));
  var forge = elv("button", "pri", "Open structure forge");
  forge.onclick = () => {
    close_modal();
    structure_forge_modal();
  };
  elm.appendChild(forge);
  elm.appendChild(
    elv("div", "mini", "The structure forge lets you paint a map block by block, set where and how often it spawns, save it as a local mod or export it as a data script."),
  );
  return elm;
}

function mods_modal() {
  modal("", mods_body(), [{ t: "Close", pri: 1 }]);
}

function mods_refresh() {
  if (elid("mask").querySelector(".menubody")) {
    menu_refresh();
    return;
  }
  close_modal();
  mods_modal();
}

function sf_default() {
  return {
    name: "My Structure",
    w: 9,
    h: 7,
    grid: null,
    cur: "b",
    where: "wild",
    chance: 0.05,
    loot: 2,
  };
}

function sf_grid() {
  if (!SF) return null;
  if (!SF.grid) {
    SF.grid = [];
    for (var ry = 0; ry < SF.h; ry++) {
      var row = [];
      for (var rx = 0; rx < SF.w; rx++) row.push(".");
      SF.grid.push(row);
    }
  }
  return SF.grid;
}

function sf_def() {
  var rows = [];
  var grid = sf_grid();
  grid.forEach((row) => {
    rows.push(row.join(""));
  });
  var pal = {};
  SF_PAL.forEach((pr) => {
    if (pr[0] == "." || pr[0] == "$") return;
    pal[pr[0]] = pr[2];
  });
  return {
    name: SF.name || "My Structure",
    rows: rows,
    pal: pal,
    spawn: { where: SF.where, chance: SF.chance, loot: SF.loot },
  };
}

function structure_forge_modal() {
  if (!SF) SF = sf_default();
  UI.open_mask(false);
  var card = elv("div", "modal sheet setboard");
  var slot = elv("div", "settingslot");
  card.appendChild(slot);
  var mf = elv("div", "mf");
  var done = elv("button", "pri", "Done");
  done.onclick = close_modal;
  mf.appendChild(done);
  card.appendChild(mf);
  elid("mask").appendChild(card);
  sf_fill(slot);
}

function sf_refresh() {
  var slot = elid("mask").querySelector(".settingslot");
  if (!slot) {
    structure_forge_modal();
    return;
  }
  sf_fill(slot);
}

function sf_fill(slot) {
  slot.innerHTML = "";
  var cols = elv("div", "setcols");
  var body = elv("div", "setbody");
  var rail = elv("div", "vtabcol");
  rail.appendChild(elv("div", "mini", "STRUCTURE FORGE"));
  SF_PAL.forEach((pr) => {
    var cls = "vtabbtn";
    if (SF.cur == pr[0]) cls += " on";
    var bt = elv("button", cls, pr[0] + " — " + pr[1]);
    bt.onclick = () => {
      SF.cur = pr[0];
      sf_refresh();
    };
    rail.appendChild(bt);
  });
  var nrow = elv("div", "frow");
  nrow.appendChild(elv("label", null, "Name"));
  var nin = elv("input");
  nin.value = SF.name;
  nin.onchange = () => {
    SF.name = nin.value || "My Structure";
  };
  nrow.appendChild(nin);
  body.appendChild(nrow);
  var srow = elv("div", "frow");
  srow.appendChild(elv("label", null, "Size: " + SF.w + " x " + SF.h));
  var minus = elv("button", null, "-");
  var plus = elv("button", null, "+");
  var wminus = elv("button", null, "W-");
  var wplus = elv("button", null, "W+");
  wminus.onclick = () => sf_resize(SF.w - 1, SF.h);
  wplus.onclick = () => sf_resize(SF.w + 1, SF.h);
  minus.onclick = () => sf_resize(SF.w, SF.h - 1);
  plus.onclick = () => sf_resize(SF.w, SF.h + 1);
  srow.appendChild(wminus);
  srow.appendChild(wplus);
  srow.appendChild(minus);
  srow.appendChild(plus);
  body.appendChild(srow);
  body.appendChild(
    elv("div", "mini", "Pick a block on the left, then click or drag on the map to place it. The map is your structure's footprint, top-left corner is where it anchors in the world."),
  );
  var cv = elv("canvas", "sfgrid");
  sf_draw_grid(cv);
  cv.addEventListener("pointerdown", sf_paint_start(cv));
  body.appendChild(cv);
  var where_row = elv("div", "frow");
  where_row.appendChild(elv("label", null, "Spawn on"));
  var win = elv("select");
  ["wild", "coast", "forest", "hills", "snow", "sand", "ash", "marsh"].forEach((w2) => {
    var op = elv("option", null, w2);
    op.value = w2;
    if (w2 == SF.where) op.selected = true;
    win.appendChild(op);
  });
  win.onchange = () => {
    SF.where = win.value;
  };
  where_row.appendChild(win);
  body.appendChild(where_row);
  var crow = elv("div", "frow");
  crow.appendChild(elv("label", null, "Spawn chance: " + Math.round(SF.chance * 100) + "% per region"));
  var cin = elv("input");
  cin.type = "range";
  cin.min = "0.005";
  cin.max = "0.4";
  cin.step = "0.005";
  cin.value = String(SF.chance);
  cin.oninput = () => {
    SF.chance = +cin.value;
    crow.querySelector("label").textContent = "Spawn chance: " + Math.round(SF.chance * 100) + "% per region";
  };
  crow.appendChild(cin);
  body.appendChild(crow);
  var lrow = elv("div", "frow");
  lrow.appendChild(elv("label", null, "Chest loot tier: " + SF.loot));
  var lin = elv("input");
  lin.type = "range";
  lin.min = "1";
  lin.max = "6";
  lin.step = "1";
  lin.value = String(SF.loot);
  lin.oninput = () => {
    SF.loot = parseInt(lin.value);
    lrow.querySelector("label").textContent = "Chest loot tier: " + SF.loot;
  };
  lrow.appendChild(lin);
  body.appendChild(lrow);
  var btns = elv("div", "frow");
  var clr = elv("button", null, "Clear map");
  clr.onclick = () => {
    SF.grid = null;
    sf_refresh();
  };
  btns.appendChild(clr);
  var save = elv("button", "pri", "Save as mod");
  save.onclick = () => {
    var def = sf_def();
    var errs = mod_validate({ structures: [def] });
    if (errs.length) {
      notify("Structure invalid: " + errs[0]);
      return;
    }
    var res = mod_add("Structures: " + def.name, { name: "Structures: " + def.name, structures: [def] });
    if (res.length) {
      notify("Structure invalid: " + res[0]);
      return;
    }
    notify("Saved mod with structure '" + def.name + "'. New worlds will spawn it.");
  };
  btns.appendChild(save);
  var exp = elv("button", null, "Export data script");
  exp.onclick = () => sf_export_modal();
  btns.appendChild(exp);
  body.appendChild(btns);
  body.appendChild(
    elv(
      "div",
      "mini",
      "Saved mods persist in this browser and merge into world generation: each region rolls your spawn chance, picks land matching the spawn surface, and stamps the map there. $ cells become chests with the chosen loot tier. Structures roll when a world is created — start a new run to see them.",
    ),
  );
  cols.appendChild(rail);
  cols.appendChild(body);
  slot.appendChild(cols);
}

function sf_resize(w2, h2) {
  var old = sf_grid();
  SF.w = clamp(w2, 3, 48);
  SF.h = clamp(h2, 3, 48);
  var ng = [];
  for (var ry = 0; ry < SF.h; ry++) {
    var row = [];
    for (var rx = 0; rx < SF.w; rx++) row.push(old[ry] && old[ry][rx] != null ? old[ry][rx] : ".");
    ng.push(row);
  }
  SF.grid = ng;
  sf_refresh();
}

function sf_cell_px() {
  return 18;
}

function sf_draw_grid(cv) {
  var grid = sf_grid();
  var px = sf_cell_px();
  cv.width = SF.w * px;
  cv.height = SF.h * px;
  var c2 = cv.getContext("2d");
  c2.fillStyle = "#14161c";
  c2.fillRect(0, 0, cv.width, cv.height);
  for (var ry = 0; ry < SF.h; ry++)
    for (var rx = 0; rx < SF.w; rx++) {
      var sym = grid[ry][rx];
      var ch = sym == "$" ? "$" : (SF_PAL.find((pr) => pr[0] == sym) || [])[2];
      var col = "#20242e";
      if (ch && DATA.tile_idx[ch] && DATA.tile_idx[ch].col) col = DATA.tile_idx[ch].col;
      c2.fillStyle = col;
      c2.fillRect(rx * px, ry * px, px - 1, px - 1);
      if (sym != ".") {
        c2.fillStyle = "#f2f0ea";
        c2.font = "10px " + (typeof UI_FONT != "undefined" ? UI_FONT : "monospace");
        c2.textAlign = "center";
        c2.fillText(sym, rx * px + px / 2, ry * px + px / 2 + 4);
      }
    }
}

function sf_paint_start(cv) {
  var painting = false;
  var paint = (ev) => {
    var rect = cv.getBoundingClientRect();
    var px = sf_cell_px();
    var rx = Math.floor((ev.clientX - rect.left) / px);
    var ry = Math.floor((ev.clientY - rect.top) / px);
    if (rx < 0 || ry < 0 || rx >= SF.w || ry >= SF.h) return;
    sf_grid()[ry][rx] = SF.cur;
    sf_draw_grid(cv);
  };
  return (ev) => {
    painting = true;
    paint(ev);
    var up = () => {
      painting = false;
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointermove", move);
    };
    var move = (ev2) => {
      if (painting) paint(ev2);
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointermove", move);
  };
}

function sf_export_modal() {
  var def = sf_def();
  var errs = mod_validate({ structures: [def] });
  if (errs.length) {
    notify("Structure invalid: " + errs[0]);
    return;
  }
  var id = def.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "custom_structure";
  var script = 'window.MODS = window.MODS || {};\nwindow.MODS["' + id + '"] = ' + JSON.stringify({ name: "Structures: " + def.name, structures: [def] }, null, 1) + ";\n";
  var json_only = JSON.stringify(def, null, 1);
  var elm = elv("div");
  elm.appendChild(elv("div", "mini", "Data script — drop it in a .js file loaded after the game (or paste in the browser console) and it registers as a mod:"));
  var ta = elv("textarea");
  ta.value = script;
  ta.style.width = "100%";
  ta.style.height = "160px";
  elm.appendChild(ta);
  var row = elv("div", "frow");
  var copy = elv("button", "pri", "Copy script");
  copy.onclick = () => {
    ta.select();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value);
    notify("Structure script copied");
  };
  row.appendChild(copy);
  var dl = elv("button", null, "Download .js");
  dl.onclick = () => {
    var blob = new Blob([ta.value], { type: "text/javascript" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = id + ".structure.js";
    link.click();
    URL.revokeObjectURL(a.href);
  };
  row.appendChild(dl);
  elm.appendChild(row);
  elm.appendChild(elv("div", "mini", "Raw JSON of the structure definition:"));
  var ta2 = elv("textarea");
  ta2.value = json_only;
  ta2.style.width = "100%";
  ta2.style.height = "120px";
  elm.appendChild(ta2);
  modal("Export structure", elm, [{ t: "Close", pri: 1 }]);
}
