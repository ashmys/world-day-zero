var BB_STYLES = {
  sys: "bb-sys",
  item: "bb-item",
  obj: "bb-obj",
  ent: "bb-ent",
  reg: "bb-reg",
  eff: "bb-eff",
  good: "bb-good",
  bad: "bb-bad",
  warn: "bb-warn",
  b: "bb-b",
  glint: "bb-glint",
};

function bb_parse(text) {
  var out = [],
    buf = "",
    stack = [],
    src = text == null ? "" : text;
  var tmp_s = String(src);
  var flush = () => {
    if (!buf) return;
    var open = "";
    if (stack.length) open = stack[stack.length - 1];
    out.push({ t: buf, tag: open });
    buf = "";
  };
  for (var idx = 0; idx < tmp_s.length; idx++) {
    var ch = tmp_s[idx];
    if (ch != "[") {
      buf += ch;
      continue;
    }
    var end = tmp_s.indexOf("]", idx);
    if (end < 0) {
      buf += ch;
      continue;
    }
    var inner = tmp_s.slice(idx + 1, end);
    if (inner.charAt(0) == "/") {
      var closing = inner.slice(1);
      var top = "";
      if (stack.length) top = stack[stack.length - 1];
      if (stack.length && (closing == top || closing == "")) {
        flush();
        stack.pop();
        idx = end;
        continue;
      }
      buf += ch;
      continue;
    }
    if (!BB_STYLES[inner]) {
      buf += ch;
      continue;
    }
    flush();
    stack.push(inner);
    idx = end;
  }
  flush();
  while (stack.length) {
    out.push({ t: "", tag: "close" });
    stack.pop();
  }
  return out;
}

function bb_plain(text) {
  var out = "";
  bb_parse(text).forEach((seg) => {
    out += seg.t;
  });
  return out;
}

function bb_fill(root, text) {
  if (typeof document == "undefined") return root;
  var cur = null;
  bb_parse(text).forEach((seg) => {
    if (!seg.t) return;
    if (!seg.tag || !BB_STYLES[seg.tag]) {
      cur = null;
      root.appendChild(document.createTextNode(seg.t));
      return;
    }
    if (!cur || cur._tag != seg.tag) {
      cur = document.createElement("span");
      cur.className = BB_STYLES[seg.tag];
      cur._tag = seg.tag;
      root.appendChild(cur);
    }
    cur.appendChild(document.createTextNode(seg.t));
  });
  return root;
}

function bb_span(text) {
  if (typeof document == "undefined") return null;
  var root = document.createElement("span");
  var cur = null;
  var segs = bb_parse(text);
  var has_style = false;
  segs.forEach((seg) => {
    if (!seg.t) return;
    if (!seg.tag) {
      cur = null;
      root.appendChild(document.createTextNode(seg.t));
      return;
    }
    has_style = true;
    if (!cur || cur._tag != seg.tag) {
      cur = document.createElement("span");
      cur.className = BB_STYLES[seg.tag] || "";
      cur._tag = seg.tag;
      root.appendChild(cur);
    }
    cur.appendChild(document.createTextNode(seg.t));
  });
  if (!has_style) {
    root.textContent = root.textContent;
  }
  return root;
}

function tag_wrap(tag, text) {
  return "[" + tag + "]" + text + "[/]";
}

function itx(name) {
  return tag_wrap("item", name);
}

function entx(name) {
  return tag_wrap("ent", name);
}

function regx(name) {
  return tag_wrap("reg", name);
}

function objx(name) {
  return tag_wrap("obj", name);
}

function effx(text) {
  return tag_wrap("eff", text);
}

function numx(text) {
  return tag_wrap("b", text);
}
