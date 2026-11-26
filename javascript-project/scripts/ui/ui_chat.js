function chat_line_el(tmp_l) {
  var elm = elv("div", "ln talk");
  var idx = tmp_l.m.indexOf(": ");
  if (idx > 0) {
    elm.appendChild(elv("b", "who", tmp_l.m.slice(0, idx + 1)));
    elm.appendChild(document.createTextNode(" "));
    var body = document.createElement("span");
    bb_fill(body, tmp_l.m.slice(idx + 2));
    elm.appendChild(body);
  } else bb_fill(elm, tmp_l.m);
  if ((tmp_l.n || 1) > 1) elm.appendChild(elv("span", "lncount", "×" + tmp_l.n));
  return elm;
}

function chat_fill(container) {
  container.innerHTML = "";
  var lines = log_lines_for_view();
  if (!lines.length)
    container.appendChild(
      elv("div", "mini", "No lines in this filter yet. Try the All chip."),
    );
  lines.forEach((tmp_l) => {
    container.appendChild(log_line_el(tmp_l));
  });
  chat_scroll_end(container);
}

function chat_scroll_end(container) {
  requestAnimationFrame(() => {
    container.scrollTop = container.scrollHeight;
    var sc = container.closest(".vtabbody") || container.closest(".mb") || null;
    if (sc && sc.scrollHeight > sc.clientHeight) sc.scrollTop = sc.scrollHeight;
  });
}

function chat_refresh() {
  var tmp_v = elid("logv");
  if (tmp_v) chat_fill(tmp_v);
}

function chat_submit() {
  var inp = elid("chatinp");
  if (!inp) return;
  var txt = inp.value.trim();
  if (!txt) return;
  inp.value = "";
  if (txt.indexOf("/") == 0) dev_command(txt);
  else player_say(txt);
  chat_refresh();
  UI.log_strip();
}

function chat_panel(container) {
  var bar = log_filter_bar(() => {
    chat_refresh();
    UI.log_strip();
  });
  container.appendChild(bar);
  var elm = elv("div", "logv chatv");
  elm.id = "logv";
  chat_fill(elm);
  container.appendChild(elm);
  var row = elv("div", "chatrow");
  var inp = elv("input", "chatinp");
  inp.id = "chatinp";
  inp.type = "text";
  inp.maxLength = 240;
  inp.placeholder = "Say something nearby…";
  if (SET.dev_mode)
    inp.placeholder = "Say something nearby, or / for dev commands";
  var send = elv("button", "chatsend", "Send");
  send.onclick = () => chat_submit();
  inp.onkeydown = (ev) => {
    if (ev.key == "Enter") {
      ev.preventDefault();
      chat_submit();
    }
  };
  row.appendChild(inp);
  row.appendChild(send);
  container.appendChild(row);
  if (typeof IN != "undefined" && IN.is_touch && !IN.is_touch())
    requestAnimationFrame(() => inp.focus());
}
