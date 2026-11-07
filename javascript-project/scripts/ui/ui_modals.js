function dev_mode_confirm() {
  var txt = elv("div");
  txt.appendChild(
    elv(
      "div",
      null,
      "Developer mode unlocks cheat commands (/god, /tp, /give...), every locked mode and origin, and the Advanced settings tab with engine dials.",
    ),
  );
  txt.appendChild(
    elv(
      "div",
      null,
      "While it is on, achievements, endings and mode unlocks earn nothing in regular modes. Custom mode stays clean. The current run stays tainted even after you turn it off.",
    ),
  );
  if (STATE && STATE.phase == "play" && STATE.mode != "custom" && !STATE.dev_run)
    txt.appendChild(
      elv(
        "div",
        null,
        "This is a regular run right now: enabling developer mode invalidates its achievements immediately.",
      ),
    );
  modal("Enable developer mode?", txt, [{ t: "Cancel" }, { t: "Enable developer mode", pri: 1, fn: dev_mode_enable }]);
}

function dev_mode_enable() {
  SET.dev_mode = true;
  set_save();
  if (STATE && STATE.phase == "play" && STATE.mode != "custom") {
    if (!STATE.dev_run) notify("Achievements disabled for this run");
    STATE.dev_run = 1;
  }
  settings_tabs_sync();
  settings_refresh();
}

function dev_mode_disable() {
  SET.dev_mode = false;
  set_save();
  settings_tabs_sync();
  settings_refresh();
  notify("Developer mode off. Tainted runs still earn no achievements.");
  return true;
}

function settings_tab_adv(tmp_b) {
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Developer-only engine dials. Nothing here is needed for a normal playthrough — the defaults ship tuned for balance and performance.",
    ),
  );
  var rr = range_row(
    "Rough sector radius",
    "rough_sec_rad",
    1,
    78,
    1,
    function () {
      rough_rad_sync();
      ROUGH_KNOWN_CACHE = {};
      if (typeof fog_touch == "function") fog_touch();
      if (typeof LOD_CANVAS != "undefined") {
        LOD_DIRTY = true;
        if (typeof REN != "undefined" && REN.request) REN.request();
      }
    },
    function (v) {
      return v + " sectors (~" + Math.round((v * TSEC) / 10) / 100 + " km)";
    },
  );
  tmp_b.appendChild(rr);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "How many sectors (1 sector = 128 m) around the hero generate rough chunk previews for zoomed-out views. Default 8 keeps streaming tight; the old 10 km circle was 78 sectors wide.",
    ),
  );
  var cr = range_row(
    "Chunk keep radius",
    "cull_rad",
    3,
    14,
    1,
    function () {
      ensure_chunks();
      if (typeof REN != "undefined" && REN.request) REN.request();
    },
    function (v) {
      return v + " chunks";
    },
  );
  tmp_b.appendChild(cr);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Chunks beyond this radius around the hero and camera are pruned from memory (canvas caches recycled, entities parked). Far sectors still render from rough LOD previews, so the map never goes blank.",
    ),
  );
  tmp_b.appendChild(elv("h3", "sh", "Entities"));
  var sight_row = elv("div", "frow");
  var sight_val = clamp(+SET.ent_sight_mul || 1.4, 1, 3);
  sight_row.appendChild(elv("label", null, "Entity sight radius: " + sight_val.toFixed(1) + "x base"));
  var sight_inp = elv("input");
  sight_inp.type = "range";
  sight_inp.min = "1";
  sight_inp.max = "3";
  sight_inp.step = "0.1";
  sight_inp.value = String(sight_val);
  sight_inp.oninput = () => {
    SET.ent_sight_mul = clamp(+sight_inp.value, 1, 3);
    sight_row.querySelector("label").textContent = "Entity sight radius: " + SET.ent_sight_mul.toFixed(1) + "x base";
    set_save();
  };
  sight_row.appendChild(sight_inp);
  tmp_b.appendChild(sight_row);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Multiplies how far mobs, townsfolk and beasts see: aggro checks, hunts and wildlife spotting all use it. Default 1.4x — values above 2 make the wilderness much deadlier at night.",
    ),
  );
  tmp_b.appendChild(elv("h3", "sh", "Streaming & memory"));
  tmp_b.appendChild(stream_num_row("Chunk gen per turn", "gen_budget", 1, 8, 1));
  tmp_b.appendChild(stream_num_row("Live chunk cap", "chunk_cap", 120, 600, 20));
  tmp_b.appendChild(stream_num_row("World cache size", "cache_cap", 320, 4000, 60));
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Chunk gen per turn bounds how many new chunks stream in each step. Live chunk cap is how many chunks stay resident around you before pruning. World cache size is the stored chunk pool kept on disk.",
    ),
  );
  var cclr = elv("button", null, "Clear world cache");
  cclr.onclick = () => {
    CHUNK_CACHE.chunks = {};
    CHUNK_CACHE.dirty = false;
    vfs_del(cache_file());
    vfs_del(cache_file_legacy());
    notify("World cache cleared — chunks regenerate as you play");
  };
  tmp_b.appendChild(cclr);
  tmp_b.appendChild(elv("h3", "sh", "Dev info"));
  var rev = elv("button", null, "Reveal rough map (this run)");
  rev.onclick = () => {
    if (STATE && STATE.hero) {
      var revealed = rough_reveal_area(STATE.hero.pos.x, STATE.hero.pos.y, 40);
      notify("Rough map revealed: " + revealed + " sectors");
    }
    if (typeof REN != "undefined" && REN.request) REN.request();
  };
  tmp_b.appendChild(rev);
  tmp_b.appendChild(
    elv(
      "div",
      "mini",
      "Rough reveals from world info stay permanent: rough_reveal(x, y) marks sectors so sector view draws their rough terrain. Dev commands live in the Chat tab when developer mode is on.",
    ),
  );
}

function help_modal() {
  modal("", help_body(), [{ t: "Close", pri: 1 }]);
}

function log_full_modal() {
  UI.open_mask(false);
  var card = elv("div", "modal sheet");
  var mh = elv("div", "mh");
  var elm = elv("button", "x pbtn");
  elm.appendChild(icon_el("close", 16));
  elm.onclick = close_modal;
  mh.appendChild(elm);
  card.appendChild(mh);
  var mb = elv("div", "mb");
  mb.appendChild(log_filter_bar(refill));
  var elm_2 = elv("div");
  elm_2.id = "logv";
  elm_2.className = "logv";
  mb.appendChild(elm_2);
  refill();
  card.appendChild(mb);
  var mf = elv("div", "mf");
  var cl = elv("button", "pri", "Close");
  cl.onclick = close_modal;
  mf.appendChild(cl);
  card.appendChild(mf);
  elid("mask").appendChild(card);
  function refill() {
    log_fill(elm_2);
    UI.log_strip();
    var new_bar = log_filter_bar(refill);
    mb.replaceChild(new_bar, mb.firstChild);
  }
}

function achs_modal() {
  modal("", achs_body(), [{ t: "Close", pri: 1 }]);
}
