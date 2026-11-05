suite("regression", "v1.32.1 quest panel restore");
section("restored ui functions exist");
ok(typeof quest_side_card == "function", "quest_side_card restored");
ok(typeof quest_pick_target == "function", "quest_pick_target restored");
ok(typeof quest_goal_hint == "function", "quest_goal_hint restored");
ok(typeof log_fill == "function", "log_fill restored");
ok(typeof ren_reset_light == "function", "ren_reset_light restored");
section("dom stub for ui build");
function dom_el(tag) {
  return {
    tag: tag,
    children: [],
    className: "",
    textContent: "",
    title: "",
    dataset: {},
    innerHTML: "",
    scrollTop: 0,
    scrollHeight: 0,
    appendChild: function (c) {
      this.children.push(c);
      return c;
    },
    replaceChild: function (nw, old) {
      var idx = this.children.indexOf(old);
      if (idx >= 0) this.children.splice(idx, 1, nw);
      return nw;
    },
    remove: function () {},
    querySelector: function () {
      return null;
    },
    classList: {
      add: function () {},
      remove: function () {},
      contains: function () {
        return false;
      },
    },
  };
}
global.document = {
  createElement: function (tag) {
    return dom_el(tag);
  },
  createTextNode: function (txt) {
    return { text: String(txt) };
  },
  getElementById: function () {
    return null;
  },
};
var PANEL_CALLS = 0;
global.panel = function () {
  PANEL_CALLS++;
};
var TOAST_LOG = [];
global.toast = function (msg) {
  TOAST_LOG.push(String(msg));
};
section("quest side panel builds");
sys_world("reg1321-quest-ui-1");
var side_root = document.createElement("div");
chk("quest_map_side builds without throwing", function () {
  quest_map_side(side_root);
});
var act_rows = side_root.children.filter((elm) => String(elm.title).indexOf("Show act ") == 0);
eq(act_rows.length, 0, "quest panel keeps the act chain hidden");
var stage_rows_1321 = side_root.children.filter((elm) => String(elm.title).indexOf("Show the current stage") == 0);
var goal_rows_1321 = side_root.children.filter((elm) => String(elm.title).indexOf("Show the main goal") == 0);
var revealed_rows = stage_rows_1321.length + goal_rows_1321.length;
ok(revealed_rows == 1, "only one revealed main quest row renders (current stage or main goal)");
if (stage_rows_1321.length)
  ok(String(stage_rows_1321[0].children[0].children[2].textContent).indexOf("act " + STATE.act) >= 0, "current stage card shows its act");
section("side quest cards");
STATE.quests.side.push({ id: "towns3", goal: 3, base: STATE.seen_towns.length, done: 0, rewarded: 0 });
var active_card = quest_side_card(STATE.quests.side[0]);
ok(active_card && String(active_card.className).indexOf("li qpick") >= 0, "active card renders as clickable li");
eq(active_card.children[0].children[2].textContent, "0/3", "active card shows progress");
ok(typeof active_card.onclick == "function", "active card is clickable");
ok(!!quest_target_pos(STATE.quests.side[0]), "spawn town resolves as the wayfarer target");
active_card.onclick();
ok(!!UI.qmap_pick, "active card click picks the known map target");
UI.qmap_pick = null;
var done_card = quest_side_card({ id: "slay8", goal: 8, base: 0, done: 1, rewarded: 1 });
eq(done_card.children[0].children[2].textContent, "complete", "done card shows complete");
ok(done_card.onclick === undefined, "done card is not clickable");
eq(quest_side_card({ id: "missing_def", goal: 1, base: 0, done: 0, rewarded: 0 }), null, "unknown quest id renders nothing");
var hidden_card = quest_side_card({ id: "lvl5", goal: 5, base: 0, done: 0, rewarded: 0 });
var card_toasts_before = TOAST_LOG.length;
chk("card click without a known location notifies instead of crashing", function () {
  UI.qmap_pick = null;
  hidden_card.onclick();
});
ok(TOAST_LOG.length - card_toasts_before > 0, "unknown target path fires a notice toast");
section("quest pick target");
var pick_site = site_for();
UI.qmap_pick = null;
REN.mapv.follow = true;
REN.mapv.x = 0;
REN.mapv.y = 0;
var calls_before = PANEL_CALLS;
quest_pick_target(pick_site, "Main quest", "main");
eq(UI.qmap_pick.key, "main", "pick stores the given key");
eq(UI.qmap_pick.label, "Main quest", "pick stores the label");
eq(UI.qmap_pick.x, pick_site.x, "pick stores the x");
eq(UI.qmap_pick.y, pick_site.y, "pick stores the y");
eq(REN.mapv.follow, false, "pick releases map follow");
eq(REN.mapv.x, pick_site.x, "pick centers the map on x");
eq(REN.mapv.y, pick_site.y, "pick centers the map on y");
eq(PANEL_CALLS - calls_before, 1, "pick refreshes the panel");
quest_pick_target(pick_site, "Main quest", "main");
eq(UI.qmap_pick, null, "picking the same target again unpicks it");
var toasts_before = TOAST_LOG.length;
quest_pick_target(null, "Nowhere", "void");
eq(UI.qmap_pick, null, "missing target leaves the pick cleared");
eq(TOAST_LOG.length - toasts_before, 1, "missing target notifies the player");
eq(REN.mapv.x, pick_site.x, "missing target keeps the camera");
section("act chain stays hidden, stages archive below");
UI.qmap_pick = null;
var chain_side = document.createElement("div");
quest_map_side(chain_side);
var chain_txt = chain_side.children.map((elm) => elm.textContent || "").join(" ");
ok(chain_txt.indexOf("Act chain") < 0, "main quest shows no act chain");
ok(chain_txt.indexOf("ahead") < 0, "no future acts leak into the quest panel");
ok(chain_txt.indexOf("Archive — completed stages") >= 0 || STATE.camp_stages.list.every((st) => !st.done), "completed stages archive below the current stage");
var stage_rows = chain_side.children.filter((elm) => String(elm.title).indexOf("Show the current stage") == 0);
ok(stage_rows.length == 1, "exactly one current stage card renders");
section("log fill");
var saved_filter = SET.log_filter;
SET.log_filter = "all";
log("reg1321 log line one", "sys");
log("reg1321 log line two", "bad");
var log_box = document.createElement("div");
log_fill(log_box);
ok(log_box.children.length >= 2, "log fill renders the visible lines");
ok(String(log_box.children[0].className).indexOf("ln") == 0, "log fill rows use log line classes");
SET.log_filter = saved_filter;
section("ui call targets resolve");
function strip_js(src) {
  var out = "";
  var mode = "code";
  for (var i = 0; i < src.length; i++) {
    var c = src[i];
    var d = src[i + 1];
    if (mode == "code") {
      if (c == "/" && d == "/") {
        mode = "line";
        i++;
        continue;
      }
      if (c == "/" && d == "*") {
        mode = "block";
        i++;
        continue;
      }
      if (c == '"' || c == "'") {
        mode = c;
        out += " ";
        continue;
      }
      out += c;
      continue;
    }
    if (mode == "line") {
      if (c == "\n") {
        mode = "code";
        out += "\n";
      }
      continue;
    }
    if (mode == "block") {
      if (c == "*" && d == "/") {
        mode = "code";
        out += "  ";
        i++;
      } else if (c == "\n") out += "\n";
      continue;
    }
    if (c == "\\") {
      i++;
      out += " ";
      continue;
    }
    if (c == mode) {
      mode = "code";
      out += " ";
      continue;
    }
    out += " ";
  }
  return out;
}
var SCAN_KEYWORDS = {};
"if for while switch catch return typeof function do new delete void in of else var let const".split(" ").forEach((kw) => {
  SCAN_KEYWORDS[kw] = 1;
});
"setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame parseFloat parseInt isNaN isFinite btoa atob alert fetch structuredClone Image FileReader AudioContext ResizeObserver IntersectionObserver MutationObserver MouseEvent PointerEvent KeyboardEvent TouchEvent WheelEvent Event CustomEvent Uint8Array Int8Array Uint16Array Int16Array Uint32Array Int32Array Float32Array Float64Array XMLHttpRequest URL Blob String Date Promise WeakMap WeakSet Map Set Error TypeError RegExp Number Boolean Symbol ArrayBuffer unescape escape encodeURIComponent decodeURIComponent getComputedStyle".split(" ").forEach((br) => {
  SCAN_KEYWORDS[br] = 1;
});
var scan_defined = {};
var scan_srcs = [];
script_list().forEach(function (rel) {
  var src = strip_js(script_src(rel));
  scan_srcs.push([rel, src]);
  var m;
  var re_fn = /function\s+([A-Za-z_$][\w$]*)/g;
  while ((m = re_fn.exec(src))) scan_defined[m[1]] = 1;
  var re_var = /var\s+([A-Za-z_$][\w$]*)/g;
  while ((m = re_var.exec(src))) scan_defined[m[1]] = 1;
  var re_par = /function\s*[A-Za-z_$\w]*\s*\(([^()]*)\)/g;
  while ((m = re_par.exec(src)))
    m[1].split(",").forEach((p) => {
      var nm = p.trim().split(/[=\s]/)[0];
      if (nm) scan_defined[nm] = 1;
    });
  var re_ar = /\(([^()]*)\)\s*=>/g;
  while ((m = re_ar.exec(src)))
    m[1].split(",").forEach((p) => {
      var nm = p.trim().split(/[=\s]/)[0];
      if (nm && /^[A-Za-z_$][\w$]*$/.test(nm)) scan_defined[nm] = 1;
    });
  var re_ar2 = /[,(]\s*([A-Za-z_$][\w$]*)\s*=>/g;
  while ((m = re_ar2.exec(src))) scan_defined[m[1]] = 1;
});
var scan_bad = [];
scan_srcs.forEach(function (pair) {
  var re_call = /(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g;
  var m2;
  while ((m2 = re_call.exec(pair[1]))) {
    var nm2 = m2[1];
    if (scan_defined[nm2] || SCAN_KEYWORDS[nm2]) continue;
    scan_bad.push(nm2 + "@" + pair[0]);
  }
});
eq(scan_bad.join("; "), "", "every ui/game call target resolves to a declared name");
