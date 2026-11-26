var GP = { prev: {}, ax_t: 0, mx: 0, my: 0, raf: 0 };

function key_bind_rows(rebuild) {
  var km = key_map();
  var box = elv("div");
  KEY_ACTIONS.forEach((key) => {
    var row = elv("div", "optrow");
    var elm = elv("button");
    elm.appendChild(elv("span", "minttl", key[1]));
    elm.appendChild(elv("span", "tag", key_label(km[key[0]])));
    elm.onclick = () => {
      elm.classList.add("sel");
      elm.querySelector(".tag").textContent = "press a key";
      var cap = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        document.removeEventListener("keydown", cap, true);
        document.removeEventListener("pointerdown", drop, true);
        if (ev.key == "Escape") {
          rebuild();
          return;
        }
        km[key[0]] = ev.key.length == 1 ? ev.key.toLowerCase() : ev.key;
        set_save();
        rebuild();
      };
      var drop = () => {
        document.removeEventListener("keydown", cap, true);
        document.removeEventListener("pointerdown", drop, true);
        rebuild();
      };
      document.addEventListener("keydown", cap, true);
      document.addEventListener("pointerdown", drop, true);
    };
    row.appendChild(elm);
    box.appendChild(row);
  });
  return box;
}

function key_label(key) {
  if (key == " ") return "Space";
  return String(key);
}

function gp_bind_rows(rebuild) {
  var gm = gp_map();
  var box = elv("div");
  GP_ACTIONS.forEach((tmp_a) => {
    var row = elv("div", "optrow");
    var elm = elv("button");
    elm.appendChild(elv("span", "minttl", tmp_a[1]));
    elm.appendChild(elv("span", "tag", "B" + gm[tmp_a[0]]));
    elm.onclick = () => {
      elm.querySelector(".tag").textContent = "press a button";
      GP.bind_capture(tmp_a[0], (idx) => {
        gm[tmp_a[0]] = idx;
        set_save();
        rebuild();
      });
    };
    row.appendChild(elm);
    box.appendChild(row);
  });
  return box;
}

function keybinds_body(rebuild) {
  var elm = elv("div");
  elm.appendChild(elv("div", "mini", "Keyboard bindings. Click a row, then press the new key. Escape cancels."));
  elm.appendChild(key_bind_rows(rebuild));
  elm.appendChild(elv("h3", "sh", "Gamepad"));
  var gpon = elv("button", SET.gp_on ? "sel" : null, "Gamepad input: " + (SET.gp_on ? "On" : "Off"));
  gpon.onclick = () => {
    SET.gp_on = !SET.gp_on;
    set_save();
    if (SET.gp_on) GP.start();
    rebuild();
  };
  elm.appendChild(gpon);
  elm.appendChild(elv("div", "mini", "Left stick or d-pad moves. Bind action buttons below (A=0, B=1, X=2, Y=3, LB=4, RB=5, Back=8, Start=9)."));
  elm.appendChild(gp_bind_rows(rebuild));
  var rst = elv("button", null, "Reset all bindings");
  rst.onclick = () => {
    SET.keys = key_defaults();
    SET.gp_binds = gp_defaults();
    set_save();
    rebuild();
  };
  elm.appendChild(rst);
  return elm;
}

function keybinds_modal() {
  var wrap = () => {
    close_modal();
    keybinds_modal();
  };
  modal("Shortcuts", keybinds_body(wrap), [{ t: "Done", pri: 1 }]);
}

GP.poll = function () {
  if (!SET.gp_on || typeof navigator == "undefined" || !navigator.getGamepads) {
    GP.raf = 0;
    return;
  }
  var pads = navigator.getGamepads();
  var gp = null;
  for (var idx = 0; idx < pads.length; idx++) {
    if (pads[idx] && pads[idx].connected) {
      gp = pads[idx];
      break;
    }
  }
  if (gp && STATE && STATE.phase == "play") GP.handle(gp);
  GP.raf = requestAnimationFrame(GP.poll);
};
GP.start = function () {
  if (!GP.raf) GP.raf = requestAnimationFrame(GP.poll);
};
GP.btn_down = function (gp, idx) {
  var tmp_b = gp.buttons[idx];
  return !!tmp_b && (tmp_b.pressed || tmp_b.value > 0.5);
};
GP.handle = function (gp) {
  var binds = gp_map();
  GP_ACTIONS.forEach((tmp_a) => {
    var idx = binds[tmp_a[0]];
    if (idx == null) return;
    var down = GP.btn_down(gp, idx);
    var was = GP.prev[tmp_a[0]];
    GP.prev[tmp_a[0]] = down;
    if (down && !was && !mask_open()) {
      stop_walk();
      SHORTCUT_FN[tmp_a[0]]();
    }
  });
  var dx = 0,
    dy = 0;
  if (GP.btn_down(gp, 12)) dy = -1;
  if (GP.btn_down(gp, 13)) dy = 1;
  if (GP.btn_down(gp, 14)) dx = -1;
  if (GP.btn_down(gp, 15)) dx = 1;
  if (!dx && !dy && gp.axes.length >= 2) {
    var ax = gp.axes[0],
      ay = gp.axes[1];
    if (Math.abs(ax) > 0.55) dx = ax > 0 ? 1 : -1;
    if (Math.abs(ay) > 0.55) dy = ay > 0 ? 1 : -1;
  }
  var now = Date.now();
  if (dx || dy) {
    GP.mx = dx;
    GP.my = dy;
    if (!GP.move_t || now - GP.move_t >= Math.max(45, turn_ms_swim())) {
      GP.move_t = now;
      stop_walk();
      player_act("move", GP.mx, GP.my);
    }
  } else {
    GP.mx = 0;
    GP.my = 0;
    GP.move_t = 0;
  }
};
GP.bind_capture = function (action, done) {
  var step = function () {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var idx = 0; idx < pads.length; idx++) {
      var gp = pads[idx];
      if (!gp || !gp.connected) continue;
      for (var count = 0; count < gp.buttons.length; count++) {
        if (GP.btn_down(gp, count)) {
          done(count);
          return;
        }
      }
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
