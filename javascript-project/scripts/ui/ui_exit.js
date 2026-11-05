function exit_app() {
  var sure = window.confirm("Leave Unknown World? Your autosave is kept.");
  if (!sure) return;
  run_to_menu();
  try {
    window.close();
  } catch (err) {}
  show_exit_screen();
}

function show_exit_screen() {
  stop_walk();
  elid("game").classList.add("hide");
  elid("mask").classList.add("hide");
  var app = elid("app");
  app.classList.remove("hide");
  app.innerHTML = "";
  var elm = elv("div", "menu");
  elm.appendChild(icon_el("door", 40));
  elm.appendChild(elv("div", "sub", "App can be closed. Autosave is kept."));
  var elm_2 = elv("button", "pri", "Back to Menu");
  elm_2.onclick = render_menu;
  elm.appendChild(elm_2);
  app.appendChild(elm);
}

function menu_folder_prompt() {
  if (!vfs_supported() || VFS.mode == "fs") return;
  vfs_retry_init().then((ok) => {
    if (ok) render_menu();
  });
}
