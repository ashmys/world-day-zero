function bug_hooks() {
  window.addEventListener("error", (ev) => {
    if (ev && ev.message) bug_toast(ev.message + (ev.filename ? " @" + String(ev.lineno) : ""));
    else if (ev && ev.error) bug_toast(ev.error);
  });
  window.addEventListener("unhandledrejection", (ev) => {
    var tmp_r = ev && ev.reason;
    bug_toast(tmp_r && tmp_r.message ? tmp_r.message : String(tmp_r));
  });
}

function boot() {
  var failsafe = setTimeout(() => {
    try {
      boot_hide();
    } catch (tmp_err) {}
  }, 6000);
  bug_hooks();
  var wait_icons = null;
  try {
    fps_watch_init();
    boot_total(ICON_LIST.length + 4);
    storage_migrate();
    ach_load();
    mods_load();
    build_pools();
    set_load();
    if (typeof anim_css_sync == "function") anim_css_sync();
    perf_boot();
    set_theme(SET.theme);
    AUD.init();
    AUD.bgm("menu");
    boot_step("Preparing systems");
    REN.init();
    IN.init();
    icons_load();
    if (typeof perf_overlay_sync == "function") perf_overlay_sync();
    elid("logbar").onclick = () => {
      if (STATE && STATE.phase == "play") open_others("history");
      else log_full_modal();
    };
    build_actbar();
    render_menu();
    boot_step("Ready");
    ls_idb_pull(() => {
      render_menu();
    });
    folder_sync_init(() => {
      render_menu();
      menu_folder_prompt();
    });
    var folder_gesture = function () {
      document.removeEventListener("pointerdown", folder_gesture, true);
      document.removeEventListener("keydown", folder_gesture, true);
      menu_folder_prompt();
    };
    document.addEventListener("pointerdown", folder_gesture, true);
    document.addEventListener("keydown", folder_gesture, true);
    wait_icons = setInterval(() => {
      var done = 0;
      ICON_LIST.forEach((npc_ent) => {
        if (ICON_MISSING[npc_ent] || (ICON_IMG[npc_ent] && ICON_IMG[npc_ent].complete)) done++;
      });
      if (done >= ICON_LIST.length) {
        clearInterval(wait_icons);
        boot_step("Art ready");
        boot_hide();
      }
    }, 120);
  } catch (boot_err) {
    clearTimeout(failsafe);
    var tmp_stack = boot_err && boot_err.stack ? boot_err.stack : String(boot_err);
    boot_msg("Boot error — " + (boot_err && boot_err.message ? boot_err.message : String(boot_err)));
    bug_toast(tmp_stack);
    if (typeof dbg == "function") dbg("boot failed " + tmp_stack, "boot");
    return;
  }
  window.addEventListener("beforeunload", (ev) => {
    cache_flush();
    if (!STATE || STATE.phase != "play") return;
    auto_save();
    ev.preventDefault();
    ev.returnValue = "";
    return "";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cache_flush();
  });
}

function boot_available() {
  if (typeof document == "undefined") return false;
  if (typeof elid != "function") return false;
  return !!document.getElementById;
}

if (boot_available()) boot();
