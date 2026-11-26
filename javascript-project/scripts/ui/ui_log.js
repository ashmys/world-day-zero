function log_lines_for_view() {
  return log_view(SET.log_filter || "all");
}

function log_line_el(tmp_l) {
  if ((tmp_l.cat || "world") == "talk" && typeof chat_line_el == "function")
    return chat_line_el(tmp_l);
  var elm = elv("div", log_class(tmp_l.c));
  elm.appendChild(elv("span", "pfx", "> "));
  bb_fill(elm, tmp_l.m);
  if ((tmp_l.n || 1) > 1) elm.appendChild(elv("span", "lncount", "×" + tmp_l.n));
  return elm;
}

function log_fill(box) {
  box.innerHTML = "";
  log_lines_for_view().forEach((tmp_l) => box.appendChild(log_line_el(tmp_l)));
  box.scrollTop = box.scrollHeight;
  var sc = box.closest ? box.closest(".mb") : null;
  if (sc) sc.scrollTop = sc.scrollHeight;
}

function log_filter_bar(on_pick) {
  var bar = elv("div", "logbar2");
  LOG_FILTERS.forEach((tmp_f) => {
    var cls = null;
    if ((SET.log_filter || "player") == tmp_f[0]) cls = "sel";
    var elm = elv("button", cls, tmp_f[1]);
    elm.onclick = () => {
      SET.log_filter = tmp_f[0];
      set_save();
      on_pick();
    };
    bar.appendChild(elm);
  });
  var sp = elv("span", "sp");
  bar.appendChild(sp);
  var cp = elv("button", null, "Copy");
  cp.title = "Copy visible log lines";
  cp.onclick = () => {
    var lines = log_lines_for_view().map((tmp_l) => {
      var tmp_t = bb_plain(tmp_l.m);
      if ((tmp_l.n || 1) > 1) tmp_t += " ×" + tmp_l.n;
      return tmp_t;
    });
    copy_text(lines.join("\n"));
  };
  bar.appendChild(cp);
  var db = elv("button", SET.debug_log ? "sel" : null, "Debug");
  db.title = "Toggle debug log";
  db.onclick = () => {
    SET.debug_log = !SET.debug_log;
    set_save();
    notify("Debug log " + (SET.debug_log ? "on" : "off"));
    on_pick();
  };
  bar.appendChild(db);
  if (SET.debug_log) {
    var dv = elv("button", null, "View");
    dv.title = "Open debug log";
    dv.onclick = () => debug_modal();
    bar.appendChild(dv);
  }
  return bar;
}

function debug_modal() {
  var elm = elv("div");
  elm.appendChild(
    elv(
      "div",
      "mini",
      "Debug log for testing. It only records while enabled, so performance stays clean when off. Tags: boot, cache, vfs, save, perf, sys.",
    ),
  );
  var tags = dbg_tags();
  if (tags.length > 1) {
    var trow = elv("div", "qftags");
    var cur = UI.dbg_tag || "all";
    var mk = (id, lbl) => {
      var bt = elv("button", cur == id ? "sel" : null, lbl);
      bt.onclick = () => {
        UI.dbg_tag = id;
        debug_modal();
      };
      trow.appendChild(bt);
    };
    mk("all", "All");
    tags.forEach((tg) => mk(tg, tg));
    elm.appendChild(trow);
  }
  var elm_2 = elv("div", "logv dbg");
  var shown = DBG.lines.filter((tmp_l) => !UI.dbg_tag || UI.dbg_tag == "all" || tmp_l.tag == UI.dbg_tag);
  if (!shown.length) elm.appendChild(elv("div", "mini", "No debug lines yet."));
  shown.forEach((tmp_l) => {
    elm_2.appendChild(elv("div", "ln", "T" + tmp_l.turn + " [" + (tmp_l.tag || "sys") + "] " + tmp_l.m));
  });
  elm.appendChild(elm_2);
  var acts = [
    {
      t: "Copy",
      fn: () => {
        copy_text(shown.map((tmp_l) => "T" + tmp_l.turn + " [" + (tmp_l.tag || "sys") + "] " + tmp_l.m).join("\n"));
        return true;
      },
    },
    {
      t: "Clear",
      fn: () => {
        dbg_clear();
        UI.dbg_tag = "all";
        debug_modal();
        return true;
      },
    },
    { t: "Close", pri: 1 },
  ];
  modal("Debug log (" + shown.length + ")", elm, acts);
}

function copy_fallback(txt) {
  var ta = document.createElement("textarea");
  ta.value = txt;
  ta.style.position = "fixed";
  ta.style.left = "-999px";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  var ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (err) {}
  ta.remove();
  notify(ok ? "Copied" : "Copy failed — select the text manually");
  return ok;
}

function copy_text(txt) {
  if (!txt) {
    notify("Nothing to copy");
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(txt)
      .then(() => notify("Copied"))
      .catch(() => copy_fallback(txt));
    return;
  }
  copy_fallback(txt);
}
