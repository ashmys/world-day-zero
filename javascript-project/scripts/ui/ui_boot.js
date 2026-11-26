var BOOT = { n: 0, total: 0, flow: false };

function boot_msg(mob_ent) {
  var el = elid("bootmsg");
  if (el) el.textContent = mob_ent;
}

function boot_total(npc_ent) {
  BOOT.total = npc_ent;
  boot_progress(null);
}

function boot_step(msg) {
  BOOT.n++;
  boot_progress(msg);
  boot_note(msg);
}

function boot_note(msg) {
  if (!msg) return;
  var list = elid("bootlist");
  if (!list) return;
  var line = elv("div", "bootline", msg);
  list.appendChild(line);
  while (list.children.length > 60) list.removeChild(list.firstChild);
  list.scrollTop = list.scrollHeight;
}

function boot_progress(msg) {
  var pct = BOOT.total ? Math.min(100, Math.round((100 * BOOT.n) / BOOT.total)) : 0;
  var tmp_f = elid("bootfill");
  if (tmp_f) tmp_f.style.width = pct + "%";
  if (msg) boot_msg(msg);
}

function boot_show(msg) {
  var tmp_b = elid("boot");
  if (!tmp_b) return;
  tmp_b.classList.remove("hide");
  tmp_b.classList.remove("off");
  BOOT.n = 0;
  BOOT.flow = true;
  var list = elid("bootlist");
  if (list) list.innerHTML = "";
  if (msg) {
    boot_msg(msg);
    boot_note(msg);
  }
  boot_progress(null);
}

function boot_hide() {
  var tmp_b = elid("boot");
  if (!tmp_b) return;
  BOOT.flow = false;
  tmp_b.classList.add("off");
  setTimeout(() => {
    if (!BOOT.flow) tmp_b.classList.add("hide");
  }, 500);
}

function boot_after_paint(fn) {
  requestAnimationFrame(() => setTimeout(fn, 20));
}

function run_begin(obj) {
  boot_show("Shaping the world");
  boot_after_paint(() => {
    var t0 = performance.now();
    boot_step("World seed " + (obj.seed || "random"));
    boot_step("Mode " + (obj.mode || "normal") + ", flavor mixed");
    try {
      start_run(obj);
    } catch (err) {
      boot_hide();
      throw err;
    }
    boot_step("Continent raised: " + STATE.world.name);
    boot_step("Story: " + STATE.threat.name + ", " + STATE.size + " acts");
    boot_step("Hero: " + STATE.hero.name + ", level 1");
    cache_load();
    boot_step("Chunk cache linked");
    dbg("start_run " + Math.round(performance.now() - t0) + "ms", "boot");
    boot_hide();
    intro_show();
  });
}

function intro_show() {
  if (!STATE || STATE.intro_seen || !STATE.lore) return;
  STATE.intro_seen = 1;
  var body = elv("div", "introcard");
  body.appendChild(elv("h2", null, STATE.world.name));
  body.appendChild(elv("div", "ep", STATE.lore.world));
  body.appendChild(elv("div", "ep", STATE.lore.origin));
  body.appendChild(elv("div", "ep", STATE.lore.threat));
  var quest_box = elv("div", "li qpick");
  quest_box.appendChild(elv("div", "nm", "Main quest — Act 1 of " + STATE.size));
  quest_box.appendChild(elv("div", "ds", goal_text()));
  quest_box.title = "Show the main goal on the world map later";
  body.appendChild(quest_box);
  body.appendChild(
    elv(
      "div",
      "mini",
      "No side quests yet — elders, priests, teachers and healers will trust you with their tasks once you meet them.",
    ),
  );
  body.appendChild(
    elv(
      "div",
      "mini",
      "Tap a tile to move, long-press anything to inspect it. The low bar holds Attack, Interact, Skills and Inventory.",
    ),
  );
  modal("Your story begins", body, [
    {
      t: "Set out",
      pri: 1,
      fn: () => {
        hint("first_steps", "Walk to the road and watch your hunger and thirst bars — the Act sword button acts on whatever is beside you.");
        refresh();
      },
    },
  ]);
}

function menu_rerender_if_visible() {
  if (typeof document == "undefined" || typeof render_menu != "function") return;
  var app = elid("app");
  if (!app || app.classList.contains("hide")) return;
  if (STATE && STATE.phase == "play") return;
  render_menu();
}

function run_load(slot) {
  boot_show("Restoring the world");
  boot_after_paint(() => {
    boot_step("Reading save slot " + slot);
    slot_pull(slot).then(() => {
      var t0 = performance.now();
      var ok = false;
      if (!slot_readable(slot)) {
        boot_hide();
        stop_walk();
        notify("No save in that slot yet — start a new run first.");
        menu_rerender_if_visible();
        return;
      }
      try {
        ok = load_from(slot);
      } finally {
        if (ok) {
          boot_step("State restored: day " + STATE.day + ", turn " + STATE.turn);
          boot_step("Hero: " + STATE.hero.name + ", level " + STATE.hero.lvl);
          cache_load();
          boot_step("Chunk cache linked");
        } else {
          notify("Save unreadable — the slot is empty or from an incompatible version.");
          menu_rerender_if_visible();
        }
        dbg("load_from " + slot + " " + Math.round(performance.now() - t0) + "ms", "save");
        boot_hide();
      }
    });
  });
}
