extends Node

# LOG autoload — merged message log (port of core.js log/log_cat/log_find_merge).

const LOG_MERGE_WINDOW: int = 25
const LOG_MAX: int = 240

var lines: Array = []
var toasts: Array = []
var dirty: bool = false

signal line_added(txt: String, cls: String)
signal toast_added(txt: String)

func clear_all() -> void:
	lines = []
	toasts = []
	dirty = true

func log_cat(msg: String, cls: String) -> String:
	if cls == "sys":
		return "sys"
	var re_player := RegEx.new()
	re_player.compile("player")
	if re_player.search(msg):
		return "player"
	var re_combat := RegEx.new()
	re_combat.compile("hit |hits |crits |shoots |dodged|dies|died|kill|attack|shot |strike|ambush")
	if re_combat.search(msg):
		return "combat"
	if cls == "good" or cls == "bad":
		return "combat"
	return "world"

func _find_merge(msg: String, cat: String, safe_cls: String) -> Variant:
	for idx in range(lines.size() - 1, maxi(-1, lines.size() - LOG_MERGE_WINDOW - 1), -1):
		var l: Dictionary = lines[idx] if idx < lines.size() else {}
		if l["base"] == msg and l["c"] == safe_cls and l.get("cat", "world") == cat:
			return l
	return null

func log_line(msg: String, cls: String = "", cat_override: String = "") -> void:
	var safe_cls := cls
	var cat := cat_override if cat_override != "" else log_cat(msg, safe_cls)
	var turn_v := 0
	if STATE.state != null:
		turn_v = int(STATE.state["turn"])
	var prev: Variant = _find_merge(msg, cat, safe_cls)
	if prev != null:
		prev["n"] = int(prev.get("n", 1)) + 1
		prev["m"] = prev["base"]
		prev["at"] = turn_v
		lines.erase(prev)
		lines.append(prev)
	else:
		lines.append({
			"m": msg, "base": msg, "n": 1, "c": safe_cls,
			"cat": cat, "at": turn_v,
		})
	if lines.size() > LOG_MAX:
		lines = lines.slice(60)
	dirty = true
	line_added.emit(msg, safe_cls)

func log_talk(who: String, text: String) -> void:
	log_line(who + ": " + text, "", "talk")

func notify(msg: String) -> void:
	toasts.append({"m": msg, "t": 3.0})
	toast_added.emit(msg)

func view(f: String = "all") -> Array:
	if f == "" or f == "all":
		return lines.slice(maxi(0, lines.size() - 140))
	var out := []
	for l in lines:
		if l.get("cat", "world") == f:
			out.append(l)
	return out.slice(maxi(0, out.size() - 140))
