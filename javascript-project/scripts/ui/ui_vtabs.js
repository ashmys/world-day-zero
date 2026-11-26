var VTABS = {
  defs: {},
  order: [],
  add: function (name, cfg) {
    if (!cfg || !cfg.tabs || !cfg.tabs.length) return null;
    cfg.id = name;
    this.defs[name] = cfg;
    if (this.order.indexOf(name) < 0) this.order.push(name);
    return name;
  },
  def: function (name) {
    return this.defs[name] || null;
  },
  tab_of: function (cfg) {
    var id = UI[cfg.key];
    var hit = cfg.tabs.find(function (tb) {
      return tb[0] == id;
    });
    if (hit) return hit;
    return cfg.tabs[0];
  },
};

function vtab_btn(tb, on) {
  var cls = "vtabbtn";
  if (on) cls += " on";
  var btn = elv("button", cls);
  btn.dataset.vtid = tb[0];
  if (tb[1]) btn.appendChild(icon_el(tb[1], 14));
  btn.appendChild(document.createTextNode(" " + tb[2]));
  return btn;
}

function vtab_mount(parent, name, body_cls) {
  var cfg = VTABS.def(name);
  if (!cfg) return null;
  var wrap = elv("div", "vtabwrap");
  var row = elv("div", "vtabrow");
  var body = elv("div", "vtabbody" + (body_cls || cfg.body_cls ? " " + (body_cls || cfg.body_cls) : ""));
  cfg.tabs.forEach(function (tb) {
    var btn = vtab_btn(tb, UI[cfg.key] == tb[0]);
    btn.onclick = function () {
      UI[cfg.key] = tb[0];
      vtab_rerender(parent, name);
    };
    row.appendChild(btn);
  });
  wrap.appendChild(row);
  wrap.appendChild(body);
  parent.appendChild(wrap);
  if (cfg.render) cfg.render(VTABS.tab_of(cfg)[0], body);
  return body;
}

function vtab_rerender(parent, name) {
  var cfg = VTABS.def(name);
  if (!cfg) return;
  var same_tab = cfg._last == UI[cfg.key];
  cfg._last = UI[cfg.key];
  var keep = parent.querySelector(".vtabbody");
  var top = same_tab && keep ? keep.scrollTop : 0;
  parent.innerHTML = "";
  vtab_mount(parent, name);
  var body = parent.querySelector(".vtabbody");
  if (body && top) body.scrollTop = top;
}

function vtab_sync_rail(root, name) {
  var cfg = VTABS.def(name);
  if (!cfg || !root) return;
  var btns = root.querySelectorAll(".vtabbtn");
  Array.prototype.forEach.call(btns, function (btn) {
    var on = btn.dataset.vtid == UI[cfg.key];
    btn.classList.toggle("on", on);
  });
}
