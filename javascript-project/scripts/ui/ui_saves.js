function saves_folder_section(tmp_b) {
  tmp_b.appendChild(elv("h3", "sh", "Saves folder"));
  var st = vfs_status();
  var mode_txt = "Browser memory — the same folder layout (saves/auto/save.save + chunks.json + run.json) kept under folder-style keys.";
  if (st.mode == "fs")
    mode_txt = "Linked folder: " + st.label + "/saves — each run gets its own subfolder (save.save + chunks.json + run.json).";
  else if (st.mode == "idb")
    mode_txt = "Browser database (transfer via Export/Import below).";
  tmp_b.appendChild(elv("div", "mini", mode_txt));
  var row = elv("div", "frow");
  if (st.supported) {
    var lb = elv("button", st.mode == "fs" ? null : "pri", st.mode == "fs" ? "Change folder" : "Link saves folder");
    lb.onclick = () => {
      vfs_pick_root().then((ok2) => {
        if (ok2) {
          vfs_push_all();
          notify("Saves folder linked — existing saves copied");
          render_menu();
        } else notify("Folder not linked");
        close_modal();
        saves_modal();
      });
    };
    row.appendChild(lb);
  }
  if (st.mode == "fs") {
    var ub = elv("button", "danger", "Unlink");
    ub.onclick = () => {
      vfs_unlink().then(() => {
        notify("Back to browser memory");
        close_modal();
        saves_modal();
      });
    };
    row.appendChild(ub);
  }
  tmp_b.appendChild(row);
  if (st.mode != "fs" && st.supported)
    tmp_b.appendChild(
      elv(
        "div",
        "ds",
        "Link once and every run lands in a real saves folder on disk as its own folder — the run save plus its world chunk cache. Copy that folder to another device to transfer progress.",
      ),
    );
  if (!st.supported)
    tmp_b.appendChild(
      elv(
        "div",
        "ds",
        "Folder linking needs a Chromium browser (Chrome/Edge) served over http(s) or localhost. Here, saves live in browser memory — use Export/Import for transfers.",
      ),
    );
}

function saves_refresh() {
  var board = elid("mask").querySelector(".savesboard");
  if (!board) return;
  saves_fill(board);
}

function saves_body() {
  var elm = elv("div", "savesboard");
  saves_fill(elm);
  return elm;
}

function saves_fill(elm) {
  elm.innerHTML = "";
  if (VFS.mode == "fs" && !UI.folder_pull_busy) {
    UI.folder_pull_busy = true;
    folder_pull_missing(() => {
      UI.folder_pull_busy = false;
      saves_refresh();
    });
  }
  if (STATE && STATE.world)
    elm.appendChild(
      elv(
        "div",
        "mini",
        "World: " +
          STATE.world.name +
          " · seed " +
          STATE.seed_text +
          " · turn " +
          STATE.turn +
          " · day " +
          STATE.day +
          " · act " +
          STATE.act +
          "/" +
          STATE.size +
          ". The world pauses while this menu is open.",
      ),
    );
  saves_folder_section(elm);
  elm.appendChild(
    elv(
      "div",
      "mini",
      "Saves are written as .save files" +
        (SET.enc_saves ? " (encrypted with your passphrase)." : " (plain, unencrypted).") +
        " Change this in Settings.",
    ),
  );
  elm.appendChild(elv("h3", "sh", "Slots — 100 available, 10 per page"));
  UI.save_page = UI.save_page || 0;
  var pages = 10;
  if (UI.save_page >= pages) UI.save_page = pages - 1;
  var nav = elv("div", "pagenav");
  var prev = elv("button", null, "Prev");
  prev.disabled = UI.save_page <= 0;
  prev.onclick = () => {
    UI.save_page--;
    saves_refresh();
  };
  nav.appendChild(prev);
  nav.appendChild(elv("span", "mini", "Page " + (UI.save_page + 1) + "/" + pages));
  var next = elv("button", null, "Next");
  next.disabled = UI.save_page >= pages - 1;
  next.onclick = () => {
    UI.save_page++;
    saves_refresh();
  };
  nav.appendChild(next);
  elm.appendChild(nav);
  var auto_row = save_row("auto");
  elm.appendChild(auto_row);
  var base = UI.save_page * 10;
  for (var tmp_s = base + 1; tmp_s <= base + 10; tmp_s++) elm.appendChild(save_row(String(tmp_s)));
  var ex_row = elv("div", "li");
  var exr = elv("div", "row");
  var dl = elv("button", "pri", "Download .save");
  dl.title = "Save the current run as a shareable .save file";
  dl.onclick = () => {
    if (!STATE) {
      notify("No run to export");
      return;
    }
    var txt = export_save_text();
    var nm = save_file_name();
    if (download_text(nm, txt)) notify("Downloaded " + nm);
    else {
      copy_text(txt);
      notify("Download failed — save text copied instead");
    }
  };
  exr.appendChild(dl);
  var cp = elv("button", null, "Copy text");
  cp.title = "Legacy text export (SAVE1|...)";
  cp.onclick = () => {
    if (!STATE) {
      notify("No run to export");
      return;
    }
    copy_text(export_str());
  };
  exr.appendChild(cp);
  ex_row.appendChild(exr);
  ex_row.appendChild(
    elv(
      "div",
      "ds",
      "The .save file carries the run, settings and mod toggles — drop it into a linked saves folder or import it on another device.",
    ),
  );
  elm.appendChild(elv("h3", "sh", "Export save (current run)"));
  elm.appendChild(ex_row);
  elm.appendChild(elv("h3", "sh", "Import save"));
  var imp = elv("textarea");
  imp.placeholder = "Paste save text here (SAVE1|... or a .save file)";
  var imp_row = elv("div", "frow");
  var pick = elv("button", null, "Pick .save file...");
  pick.onclick = () => {
    pick_file_text(".save,.json,text/plain", (txt) => {
      if (!txt) {
        notify("File empty or unreadable");
        return;
      }
      imp.value = txt;
      finish_import(imp.value);
    });
  };
  imp_row.appendChild(pick);
  var go_imp = elv("button", "pri", "Import pasted text");
  go_imp.onclick = () => {
    finish_import(imp.value);
  };
  imp_row.appendChild(go_imp);
  elm.appendChild(imp_row);
  elm.appendChild(imp);
}

function saves_modal() {
  modal("Saves", saves_body(), [{ t: "Close", pri: 1 }]);
}

function finish_import(txt) {
  var free = "1";
  for (var idx = 1; idx <= 100; idx++) {
    if (!slot_info(String(idx))) {
      free = String(idx);
      break;
    }
  }
  var ok2 = import_to_slot(txt, free);
  var import_msg = "Invalid save text or file";
  if (ok2) import_msg = "Imported to Slot " + free;
  notify(import_msg);
  if (ok2) saves_refresh();
  return ok2;
}

function save_file_name() {
  var tag = "run";
  if (STATE && STATE.hero) tag = STATE.hero.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "run";
  var tmp_d = new Date();
  var pad = (val) => (val < 10 ? "0" + val : "" + val);
  return (
    "unknown-world_" +
    tag +
    "_d" +
    (STATE ? STATE.day : 1) +
    "_" +
    tmp_d.getFullYear() +
    pad(tmp_d.getMonth() + 1) +
    pad(tmp_d.getDate()) +
    ".save"
  );
}

function save_row(slot) {
  var info = slot_info(slot);
  var li = elv("div", "li");
  var row = elv("div", "row");
  row.appendChild(elv("span", "nm", slot_name(slot)));
  row.appendChild(elv("span", "sp"));
  if (info) {
    var state = "";
    if (info.dead) state = " · DEAD";
    row.appendChild(
      elv(
        "span",
        "mini",
        info.name +
          " Lv" +
          info.lvl +
          " · Act " +
          info.act +
          "/" +
          info.size +
          " · " +
          info.world +
          state +
          " · " +
          save_when_text(info),
      ),
    );
    var lb = elv("button", null, "Load");
    if (info.dead && slot == "auto") lb.disabled = true;
    lb.onclick = () => {
      close_modal();
      run_load(slot);
    };
    row.appendChild(lb);
    var db = elv("button", "danger", "Del");
    db.title = "Delete this save from every storage location";
    db.onclick = () => {
      del_slot(slot);
      notify("Deleted: " + slot_name(slot));
      saves_refresh();
      menu_rerender_if_visible();
      if (typeof vfs_enqueue == "function")
        vfs_enqueue(() => {
          saves_refresh();
          return null;
        });
    };
    row.appendChild(db);
  } else row.appendChild(elv("span", "mini", "empty"));
  if (STATE && !info) {
    var sv = elv("button", "pri", "Save");
    sv.onclick = () => {
      save_to(slot);
      saves_refresh();
      menu_rerender_if_visible();
    };
    row.appendChild(sv);
  } else if (STATE && info) {
    var sv2 = elv("button", null, "Overwrite");
    sv2.onclick = () => {
      save_to(slot);
      saves_refresh();
      menu_rerender_if_visible();
    };
    row.appendChild(sv2);
  }
  li.appendChild(row);
  return li;
}
