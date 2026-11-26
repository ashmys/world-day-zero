class_name DevConsole
extends CanvasLayer

const DEV_STATS: Array = ["str", "agi", "int", "vit", "luk"]
const DEV_BUFFS: Dictionary = {
	"def": {"v": 6, "t": 8},
	"shield": {"v": 12, "t": 8},
	"haul": {"t": 12},
	"pack": {"t": 12},
	"mp": {"t": 8},
	"echo": {"t": 8},
}
const CMDS: Array = ["help", "god", "heal", "tp", "give", "spawn", "buff", "debuff", "stat", "gold", "xp", "time", "day", "slay", "calm"]

var is_open: bool = false
var panel: PanelContainer
var input: LineEdit
var out: RichTextLabel

func _ready() -> void:
	layer = 40
	panel = PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = UiStore.C_BAR
	sb.border_color = UiStore.C_LINE
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(0)
	sb.set_content_margin_all(8)
	panel.add_theme_stylebox_override("panel", sb)
	panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	panel.offset_top = -260.0
	panel.offset_left = 8.0
	panel.offset_right = -8.0
	panel.visible = false
	var v := VBoxContainer.new()
	panel.add_child(v)
	out = RichTextLabel.new()
	out.bbcode_enabled = true
	out.scroll_following = true
	out.custom_minimum_size = Vector2(0, 190)
	out.add_theme_font_override("normal_font", load("res://Assets/fonts/JetBrainsMono-Regular.ttf"))
	out.add_theme_font_size_override("normal_font_size", 12)
	out.add_theme_color_override("default_color", UiStore.C_INK)
	v.add_child(out)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 6)
	v.add_child(row)
	input = LineEdit.new()
	input.placeholder_text = "Say something nearby, or / for dev commands (F10 toggles)"
	input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	input.add_theme_font_override("font", load("res://Assets/fonts/JetBrainsMono-Regular.ttf"))
	input.add_theme_font_size_override("font_size", 13)
	input.add_theme_color_override("font_color", UiStore.C_INK)
	var inp_sb := StyleBoxFlat.new()
	inp_sb.bg_color = UiStore.C_CARD2
	inp_sb.border_color = UiStore.C_LINE
	inp_sb.set_border_width_all(1)
	inp_sb.set_corner_radius_all(0)
	inp_sb.content_margin_left = 10
	inp_sb.content_margin_right = 10
	inp_sb.content_margin_top = 7
	inp_sb.content_margin_bottom = 7
	input.add_theme_stylebox_override("normal", inp_sb)
	var inp_foc := inp_sb.duplicate() as StyleBoxFlat
	inp_foc.border_color = UiStore.C_BLUE
	input.add_theme_stylebox_override("focus", inp_foc)
	input.text_submitted.connect(_on_submit)
	row.add_child(input)
	var send := UI._btn("Send", func(): _on_submit(input.text))
	row.add_child(send)
	add_child(panel)
	LOG.line_added.connect(_on_log)

func _on_log(txt: String, cls: String) -> void:
	if not is_open:
		return
	var col := "#e6e4df"
	if cls == "good":
		col = "#4cc07a"
	elif cls == "bad":
		col = "#e05656"
	elif cls == "sys":
		col = "#5b8cff"
	elif cls == "warn":
		col = "#dfa63f"
	elif cls == "" and txt.begins_with("Dev: "):
		col = "#9a6bd8"
	out.append_text("[color=" + col + "]" + txt.replace("[", "[[") + "[/color]\n")

func _unhandled_input(event: InputEvent) -> void:
	if not (event is InputEventKey and (event as InputEventKey).pressed):
		return
	var key := (event as InputEventKey).keycode
	if not (event as InputEventKey).echo and key == KEY_F10:
		toggle_console()
		get_viewport().set_input_as_handled()
		return
	if is_open:
		get_viewport().set_input_as_handled()

func toggle_console() -> void:
	if STATE.state == null:
		return
	is_open = not is_open
	panel.visible = is_open
	if is_open:
		out.clear()
		for l in LOG.view(""):
			_on_log(str(l["m"]), str(l["c"]))
		input.grab_focus()

func _on_submit(text: String) -> void:
	var t := text.strip_edges()
	input.text = ""
	if t == "":
		return
	if t.begins_with("/"):
		command(t)
		return
	say_line(t)

static func parse(text: String) -> Variant:
	var t := text.strip_edges()
	if not t.begins_with("/"):
		return null
	var words: Array = Array(t.substr(1).strip_edges().split(" ", false))
	if words.is_empty():
		return null
	return {"cmd": str(words[0]).to_lower(), "args": words.slice(1)}

static func reply(text: String) -> void:
	LOG.log_talk("Dev", text)

static func taint() -> void:
	if STATE.state == null:
		return
	if str(STATE.state.get("mode", "")) == "custom":
		return
	STATE.state["dev_run"] = 1

static func command(str_in: String) -> bool:
	var p: Variant = parse(str_in)
	if p == null:
		return false
	if not bool(SET.getv("dev_mode")):
		reply("Developer mode is off. Turn it on in Settings to use commands.")
		return true
	var cmd := str(p["cmd"])
	var args: Array = p["args"]
	if not CMDS.has(cmd):
		reply("Unknown command /" + cmd + ". Type /help for the list.")
		return true
	taint()
	match cmd:
		"help":
			cmd_help(args)
		"god":
			cmd_god(args)
		"heal":
			cmd_heal(args)
		"tp":
			cmd_tp(args)
		"give":
			cmd_give(args)
		"spawn":
			cmd_spawn(args)
		"buff":
			cmd_buff(args)
		"debuff":
			cmd_debuff(args)
		"stat":
			cmd_stat(args)
		"gold":
			cmd_gold(args)
		"xp":
			cmd_xp(args)
		"time":
			cmd_time(args)
		"day":
			cmd_day(args)
		"slay":
			cmd_slay(args)
		"calm":
			cmd_calm(args)
	if STATE.state != null:
		UI.refresh()
	return true

static func say_line(text: String) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	LOG.log_talk(str(h["name"]), text)
	var n: Variant = npc_near(4)
	if n == null:
		return
	LOG.log_talk(str(n["name"]), Talk.talk_line(n))

static func npc_near(r: int) -> Variant:
	var h: Variant = STATE.hero()
	if h == null:
		return null
	var best: Variant = null
	var bd := 999
	for n in WORLD.world["npcs"]:
		if n.get("hp", null) == null or int(n["hp"]) <= 0:
			continue
		if Combat.stance(str(n["fac"]), "player") < 0:
			continue
		var d := Rng.dist(int(n["x"]), int(n["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
		if d <= r and d < bd:
			best = n
			bd = d
	return best

static func parse_num(text: String) -> Variant:
	var t := text.strip_edges()
	if t.is_empty():
		return null
	var start := 0
	if t[0] == "-" or t[0] == "+":
		start = 1
	if start >= t.length():
		return null
	var dots := 0
	for i in range(start, t.length()):
		var c := t[i]
		if c == ".":
			dots += 1
			if dots > 1:
				return null
			continue
		if c < "0" or c > "9":
			return null
	return t.to_float()

static func num_arg(args: Array, idx: int, def: float) -> float:
	if idx >= args.size():
		return def
	var v: Variant = parse_num(str(args[idx]))
	if v == null:
		return def
	return float(v)

static func split_count(args: Array) -> Dictionary:
	if args.size() > 1:
		var last: Variant = parse_num(str(args[args.size() - 1]))
		if last != null:
			var nm := ""
			for i in range(args.size() - 1):
				if i > 0:
					nm += " "
				nm += str(args[i])
			return {"name": nm, "n": clampi(int(round(float(last))), 1, 20)}
	var nm2 := ""
	for j in range(args.size()):
		if j > 0:
			nm2 += " "
		nm2 += str(args[j])
	return {"name": nm2, "n": 1}

static func cmd_help(_args: Array) -> void:
	var names: Array = []
	for c in CMDS:
		names.append("/" + str(c))
	reply("Commands: " + " ".join(names))
	reply("Examples: /god  /heal  /tp 120 -44  /tp town  /give ration 5  /spawn wolf 3  /buff shield  /debuff poison  /stat str 30  /gold 500  /xp 400  /time 21:30  /day 4  /slay  /calm")

static func cmd_god(_args: Array) -> void:
	if STATE.state == null:
		return
	STATE.state["god"] = not STATE.state.get("god", 0)
	if bool(STATE.state["god"]):
		reply("Immortality ON. HP never drops below 1.")
	else:
		reply("Immortality OFF. Death works again.")

static func cmd_heal(_args: Array) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	var derived := Hero.calc_derived(h)
	Combat.set_hp(int(derived["hp_max"]))
	h["mp"] = int(derived["mp_max"])
	h["stam"] = int(derived["stam_max"])
	h["poison"] = null
	reply("Fully healed: HP " + str(derived["hp_max"]) + ", MP " + str(derived["mp_max"]) + ", stamina restored, poison cleared.")

static func passable_spot(wx: int, wy: int) -> Dictionary:
	if WORLD.passable(wx, wy):
		return {"x": wx, "y": wy}
	for r in range(1, 5):
		for dy in range(-r, r + 1):
			for dx in range(-r, r + 1):
				if WORLD.passable(wx + dx, wy + dy):
					return {"x": wx + dx, "y": wy + dy}
	return {"x": wx, "y": wy}

static func teleport(wx: int, wy: int) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	var spot := passable_spot(wx, wy)
	h["pos"] = {"x": int(spot["x"]), "y": int(spot["y"]), "z": int(h["pos"].get("z", 0))}
	WORLD.ensure_chunks()
	WORLD.fov()

static func cmd_tp(args: Array) -> void:
	if args.size() > 0 and str(args[0]).to_lower() == "town":
		var t: Variant = WORLD.nearest_town()
		if t == null:
			reply("No town known. Use /tp x y.")
			return
		teleport(int(t["x"]), int(t["y"]))
		reply("Teleported to town " + str(t["name"]) + " at " + str(t["x"]) + "," + str(t["y"]) + ".")
		return
	var wx: Variant = null
	if args.size() > 0:
		wx = parse_num(str(args[0]))
	var wy: Variant = null
	if args.size() > 1:
		wy = parse_num(str(args[1]))
	if wx == null or wy == null:
		reply("Usage: /tp x y  or  /tp town")
		return
	var rx := int(round(float(wx)))
	var ry := int(round(float(wy)))
	teleport(rx, ry)
	reply("Teleported to " + str(rx) + "," + str(ry) + ".")

static func find_item(item_name: String) -> Variant:
	var low := item_name.to_lower()
	for row in DATA.items["uses"]:
		if str(row["n"]).to_lower().contains(low):
			return Items.gen_use(row)
	for kind in ["weapon", "armor", "trinket", "pack"]:
		if low.contains(str(kind)):
			var lvl := 1
			var h: Variant = STATE.hero()
			if h != null:
				lvl = int(h["lvl"])
			return Items.gen_item(lvl, str(kind))
	return null

static func cmd_give(args: Array) -> void:
	if args.is_empty():
		reply("Usage: /give name [count] — tries use items first, then weapon/armor/trinket/pack.")
		return
	var h: Variant = STATE.hero()
	if h == null:
		return
	var p := split_count(args)
	var total := 0
	for i in range(int(p["n"])):
		var it: Variant = find_item(str(p["name"]))
		if it == null:
			break
		if not Items.bag_add(h, it):
			break
		total += 1
	if total == 0:
		reply("No item matches \"" + str(p["name"]) + "\". Try ration, water flask, weapon, armor, trinket, pack.")
		return
	reply("Gave " + str(total) + "x " + str(p["name"]) + ".")

static func find_species(species_name: String) -> Variant:
	var low := species_name.to_lower()
	for flav in DATA.mobs["species"].keys():
		for nm in DATA.mobs["species"][flav]:
			if str(nm).to_lower().contains(low):
				return nm
	return null

static func cmd_spawn(args: Array) -> void:
	if args.is_empty():
		reply("Usage: /spawn name [count] — name is a mob species or part of one.")
		return
	var h: Variant = STATE.hero()
	if h == null:
		return
	var p := split_count(args)
	var found: Variant = find_species(str(p["name"]))
	var danger := clampi(int(h["lvl"]) + 1, 1, 20)
	for i in range(int(p["n"])):
		var nm := ""
		if found != null:
			nm = str(found)
		Act.spawn_near(Ents.gen_mob(danger, false, nm))
	var shown := str(p["name"])
	if found != null:
		shown = str(found)
	reply("Spawned " + str(int(p["n"])) + "x " + shown + " at danger " + str(danger) + ".")

static func cmd_buff(args: Array) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	var text := ""
	if args.size() > 0:
		text = str(args[0]).to_lower()
	if not DEV_BUFFS.has(text):
		var names: Array = []
		for k in DEV_BUFFS.keys():
			names.append(str(k))
		reply("Buffs: " + ", ".join(names) + ". Usage: /buff name [turns]")
		return
	var b: Dictionary = Rng.clone(DEV_BUFFS[text])
	var t := int(round(num_arg(args, 1, float(b["t"]))))
	if t < 1:
		t = 1
	b["t"] = t
	h["buff"][text] = b
	reply("Buff " + text + " applied for " + str(t) + " turns.")

static func cmd_debuff(args: Array) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	var text := ""
	if args.size() > 0:
		text = str(args[0]).to_lower()
	if text != "poison":
		reply("Debuffs: poison. Usage: /debuff poison [turns]")
		return
	var t := int(round(num_arg(args, 1, 5.0)))
	if t < 1:
		t = 1
	var d := 3 + int(round(float(int(h["lvl"])) / 3.0))
	h["poison"] = {"d": d, "t": t}
	reply("Poison applied: " + str(d) + " damage per turn for " + str(t) + " turns.")

static func cmd_stat(args: Array) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	var text := ""
	if args.size() > 0:
		text = str(args[0]).to_lower()
	var v: Variant = null
	if args.size() > 1:
		v = parse_num(str(args[1]))
	if v == null or text == "":
		reply("Usage: /stat key value — keys: " + ", ".join(DEV_STATS) + ", hp, mp, stam, gold, xp, lvl, skill_pts, feed, hydr, fame, karma")
		return
	if DEV_STATS.has(text):
		h["stats"][text] = clampi(int(round(float(v))), 1, 99)
		reply("Stat " + text + " set to " + str(h["stats"][text]) + ".")
	elif text == "hp":
		Combat.set_hp(int(round(float(v))))
		reply("HP set to " + str(h["hp"]) + ".")
	elif text == "feed" or text == "hydr":
		h[text] = clampf(float(v), 0.0, 100.0)
		reply(text + " set to " + str(int(round(float(h[text])))) + ".")
	elif h.get(text, null) != null:
		h[text] = maxi(0, int(round(float(v))))
		reply(text + " set to " + str(h[text]) + ".")
	else:
		reply("Unknown stat key: " + text + ".")

static func cmd_gold(args: Array) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	var n := int(round(num_arg(args, 0, 100.0)))
	h["gold"] = maxi(0, int(h["gold"]) + n)
	var sign_txt := ""
	if n >= 0:
		sign_txt = "+"
	reply("Gold " + sign_txt + str(n) + " — total " + str(h["gold"]) + ".")

static func cmd_xp(args: Array) -> void:
	var n := int(round(num_arg(args, 0, 100.0)))
	var g := n
	if g < 0:
		g = 0
	Combat.gain_xp(g)
	reply("Granted " + str(g) + " xp.")

static func cmd_time(args: Array) -> void:
	var parts: Array = []
	if args.size() > 0:
		parts = Array(str(args[0]).split(":"))
	var hh: Variant = null
	if parts.size() > 0:
		hh = parse_num(str(parts[0]))
	var mm: Variant = null
	if parts.size() > 1:
		mm = parse_num(str(parts[1]))
	if mm == null:
		mm = 0.0
	if hh == null:
		reply("Usage: /time HH:MM")
		return
	if STATE.state == null:
		return
	STATE.state["time"]["clock"] = clampi(int(round(float(hh) * 60.0 + float(mm))), 0, 1439)
	reply("Clock set to " + STATE.day_time_text() + ".")

static func cmd_day(args: Array) -> void:
	if STATE.state == null:
		return
	var def := float(int(STATE.state["day"]))
	STATE.state["day"] = maxi(1, int(round(num_arg(args, 0, def))))
	reply("Day set to " + str(STATE.state["day"]) + ".")

static func cmd_slay(_args: Array) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	var targets: Array = []
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) > 0 and Rng.dist(int(m["x"]), int(m["y"]), int(h["pos"]["x"]), int(h["pos"]["y"])) <= 8:
			targets.append(m)
	for m in targets:
		m["hp"] = 0
		Combat.mob_die(m)
	reply("Slayed " + str(targets.size()) + " hostiles in 8 tile range.")

static func cmd_calm(_args: Array) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	var count := 0
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) > 0 and Rng.dist(int(m["x"]), int(m["y"]), int(h["pos"]["x"]), int(h["pos"]["y"])) <= 12:
			m["calm"] = 30
			count += 1
	reply("Calmed " + str(count) + " hostiles in 12 tile range for 30 turns.")
