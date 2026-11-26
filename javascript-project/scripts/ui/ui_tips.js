var TIP = { el: null, t: null, hover: null };

function tip_find(el) {
  var tmp_e = el;
  while (tmp_e) {
    if (tmp_e._tipfn) return tmp_e;
    tmp_e = tmp_e.parentElement;
  }
  return null;
}

function tip_bind(el, fn) {
  if (!el || !fn || typeof document == "undefined") return;
  el._tipfn = fn;
  el.addEventListener("mouseenter", () => {
    TIP.hover = el;
    TIP.t = setTimeout(() => tip_show(el), 450);
  });
  el.addEventListener("mouseleave", () => {
    if (TIP.hover == el) TIP.hover = null;
    tip_clear_timer();
    tip_hide();
  });
  el.addEventListener("mousedown", () => {
    tip_clear_timer();
  });
}

function tip_clear_timer() {
  if (TIP.t) {
    clearTimeout(TIP.t);
    TIP.t = null;
  }
}

function tip_show(el, px, py) {
  if (typeof document == "undefined") return;
  tip_clear_timer();
  tip_hide();
  if (!el || !el._tipfn) return;
  var txt = el._tipfn();
  if (!txt) return;
  var elm = document.createElement("div");
  elm.id = "tip";
  elm.textContent = txt;
  elm.onclick = () => tip_hide();
  document.body.appendChild(elm);
  TIP.el = elm;
  var tmp_r = el.getBoundingClientRect();
  var tw = elm.offsetWidth,
    th = elm.offsetHeight;
  var wx = (px != null ? px : tmp_r.left + tmp_r.width / 2) - tw / 2;
  var wy = (py != null ? py : tmp_r.top) - th - 8;
  if (wy < 4) wy = (py != null ? py + 20 : tmp_r.bottom + 8);
  wx = clamp(wx, 4, window.innerWidth - tw - 4);
  wy = clamp(wy, 4, window.innerHeight - th - 4);
  elm.style.left = Math.round(wx) + "px";
  elm.style.top = Math.round(wy) + "px";
}

function tip_hide() {
  if (TIP.el) {
    TIP.el.remove();
    TIP.el = null;
  }
}
