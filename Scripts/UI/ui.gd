class_name UiStore
extends CanvasLayer

var root: Control
var top_bar_panel: PanelContainer
var top_bar_box: HBoxContainer
var hud_box: Control
var bars: Dictionary = {}
var info_line: Label
var gold_line: Label
var clock_line: Label
var depth_line: Label
var log_panel: PanelContainer
var log_label: RichTextLabel
var act_bar_panel: PanelContainer
var act_bar: HBoxContainer
var zoom_box: VBoxContainer
var sheet: PanelContainer
var sheet_tabs: HBoxContainer
var sheet_body: ScrollContainer
var current_tab: String = ""
var last_sheet_sig: int = -1
var modal_stack: Array = []
var toasts_box: VBoxContainer
var toast_list: Array = []

const PANEL_TABS: Array = [["hero", "Stats"], ["equip", "Gear"], ["skills", "Skills"], ["quests", "Quests"], ["folks", "Folks"], ["others", "Others"]]

func _ready() -> void:
	layer = 20
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	_build_hud()
	_build_log()
	_build_act_bar()
	_build_zoomer()
	_build_sheet()
	STATE.state_changed.connect(refresh)
	LOG.toast_added.connect(_on_toast)
	LOG.line_added.connect(func(_t, _c): _refresh_log())
	_refresh_log()
	refresh()

func _panel_style(bg: Color = Color(0.08, 0.08, 0.1, 0.92)) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = Color(0.35, 0.3, 0.22)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(4)
	sb.set_content_margin_all(8)
	return sb

func _btn(label: String, cb: Callable, tip: String = "") -> Button:
	var b := Button.new()
	b.text = label
	b.tooltip_text = tip
	b.focus_mode = Control.FOCUS_NONE
	b.pressed.connect(cb)
	return b

func _label(txt: String, size: int = 13, col: Color = Color(0.92, 0.9, 0.82)) -> Label:
	var l := Label.new()
	l.text = txt
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	return l

func _make_bar(label: String, col: Color) -> ProgressBar:
	var box := HBoxContainer.new()
	box.add_theme_constant_override("separation", 2)
	var lbl := _label(label, 10, col)
	lbl.custom_minimum_size = Vector2(16, 0)
	box.add_child(lbl)
	var bar := ProgressBar.new()
	bar.min_value = 0
	bar.max_value = 100
	bar.value = 100
	bar.show_percentage = false
	bar.custom_minimum_size = Vector2(50, 11)
	bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var fill := StyleBoxFlat.new()
	fill.bg_color = col
	fill.set_corner_radius_all(2)
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.15, 0.15, 0.16)
	bg.set_corner_radius_all(2)
	bar.add_theme_stylebox_override("fill", fill)
	bar.add_theme_stylebox_override("background", bg)
	box.add_child(bar)
	bars[label] = bar
	top_bar_box.add_child(box)
	return bar

func _build_hud() -> void:
	top_bar_panel = PanelContainer.new()
	top_bar_panel.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top_bar_panel.offset_left = 4
	top_bar_panel.offset_right = -4
	top_bar_panel.offset_top = 4
	top_bar_panel.offset_bottom = 36
	top_bar_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.06, 0.06, 0.08, 0.94)))
	root.add_child(top_bar_panel)
	top_bar_box = HBoxContainer.new()
	top_bar_box.add_theme_constant_override("separation", 8)
	top_bar_panel.add_child(top_bar_box)
	hud_box = top_bar_box
	info_line = _label("", 12, Color(1.0, 0.95, 0.75))
	top_bar_box.add_child(info_line)
	_make_bar("HP", Color(0.82, 0.25, 0.25))
	_make_bar("MP", Color(0.28, 0.52, 0.9))
	_make_bar("ST", Color(0.82, 0.65, 0.28))
	_make_bar("HU", Color(0.55, 0.45, 0.25))
	_make_bar("TH", Color(0.32, 0.65, 0.78))
	_make_bar("WT", Color(0.65, 0.65, 0.7))
	gold_line = _label("", 12, Color(0.95, 0.82, 0.35))
	top_bar_box.add_child(gold_line)
	clock_line = _label("", 11, Color(0.8, 0.82, 0.85))
	top_bar_box.add_child(clock_line)
	depth_line = _label("", 11, Color(0.75, 0.75, 0.8))
	top_bar_box.add_child(depth_line)
	var sp := Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_bar_box.add_child(sp)
	var map_btn := _btn("Map [N]", func():
		if STATE.node != null and STATE.node.minimap != null:
			STATE.node.minimap.toggle_map())
	top_bar_box.add_child(map_btn)
	var menu_btn := _btn("Menu [Esc]", func():
		show_pause())
	top_bar_box.add_child(menu_btn)
	toasts_box = VBoxContainer.new()
	toasts_box.set_anchors_preset(Control.PRESET_CENTER_TOP)
	toasts_box.offset_top = 42
	toasts_box.offset_left = -220
	toasts_box.offset_right = 220
	toasts_box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	toasts_box.alignment = BoxContainer.ALIGNMENT_CENTER
	toasts_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(toasts_box)

func _build_log() -> void:
	log_panel = PanelContainer.new()
	log_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	log_panel.offset_left = 6
	log_panel.offset_right = -6
	log_panel.offset_top = -124
	log_panel.offset_bottom = -44
	log_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.06, 0.06, 0.08, 0.88)))
	log_label = RichTextLabel.new()
	log_label.bbcode_enabled = true
	log_label.scroll_following = true
	log_label.add_theme_font_size_override("normal_font_size", 11)
	log_panel.add_child(log_label)
	root.add_child(log_panel)

func _build_act_bar() -> void:
	act_bar_panel = PanelContainer.new()
	act_bar_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	act_bar_panel.offset_left = 6
	act_bar_panel.offset_right = -6
	act_bar_panel.offset_top = -40
	act_bar_panel.offset_bottom = -4
	act_bar_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.08, 0.08, 0.1, 0.94)))
	act_bar = HBoxContainer.new()
	act_bar.add_theme_constant_override("separation", 4)
	act_bar_panel.add_child(act_bar)
	root.add_child(act_bar_panel)
	_rebuild_act_bar()

func _rebuild_act_bar() -> void:
	for c in act_bar.get_children():
		c.queue_free()
	var hero: Variant = STATE.hero()
	if hero == null:
		return
	var btns: Array = [
		["Wait [Space]", func(): Main.act("wait")],
		["Act [F]", func(): Main.act("act")],
		["Attack [R]", func(): Main.act("attack")],
		["Shoot [V]", func(): Main.act("shoot")],
		["Get [G]", func(): Main.act("get")],
		["Interact [X]", func(): Main.act("interact")],
		["Talk [T]", func(): Main.act("talk")],
		["Sleep", func(): Act.interact()],
		["Stats [U]", func(): open_sheet("hero")],
		["Gear [I]", func(): open_sheet("equip")],
		["Skills [K]", func(): open_sheet("skills")],
		["Quests [M]", func(): open_sheet("quests")],
	]
	for item in btns:
		var b := _btn(item[0], item[1])
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		act_bar.add_child(b)

func _build_zoomer() -> void:
	zoom_box = VBoxContainer.new()
	zoom_box.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	zoom_box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	zoom_box.grow_vertical = Control.GROW_DIRECTION_BEGIN
	zoom_box.offset_left = -46
	zoom_box.offset_right = -10
	zoom_box.offset_top = -224
	zoom_box.offset_bottom = -130
	zoom_box.add_theme_constant_override("separation", 4)
	var zin := _btn("+", func():
		if STATE.node != null:
			STATE.node.zoom_in(), "Zoom In [=]")
	zin.custom_minimum_size = Vector2(32, 28)
	zoom_box.add_child(zin)
	var zout := _btn("-", func():
		if STATE.node != null:
			STATE.node.zoom_out(), "Zoom Out [-]")
	zout.custom_minimum_size = Vector2(32, 28)
	zoom_box.add_child(zout)
	var zrst := _btn("⌖", func():
		if STATE.node != null:
			STATE.node.zoom_reset(), "Reset Zoom [0]")
	zrst.custom_minimum_size = Vector2(32, 28)
	zoom_box.add_child(zrst)
	root.add_child(zoom_box)

func _build_sheet() -> void:
	sheet = PanelContainer.new()
	sheet.set_anchors_preset(Control.PRESET_RIGHT_WIDE)
	sheet.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	sheet.offset_left = -420
	sheet.offset_right = -6
	sheet.offset_top = 40
	sheet.offset_bottom = -44
	sheet.add_theme_stylebox_override("panel", _panel_style())
	sheet.visible = false
	var v := VBoxContainer.new()
	sheet.add_child(v)
	var top := HBoxContainer.new()
	v.add_child(top)
	sheet_tabs = HBoxContainer.new()
	sheet_tabs.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(sheet_tabs)
	var close := _btn("X", close_sheet)
	close.size_flags_horizontal = Control.SIZE_SHRINK_END
	top.add_child(close)
	sheet_body = ScrollContainer.new()
	sheet_body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sheet_body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_child(sheet_body)
	root.add_child(sheet)
	_rebuild_tabs()

func _rebuild_tabs() -> void:
	for c in sheet_tabs.get_children():
		c.queue_free()
	for tab in PANEL_TABS:
		var b := _btn(tab[1], func(): open_sheet(tab[0]))
		if tab[0] == current_tab:
			b.disabled = true
		sheet_tabs.add_child(b)

func sheet_open() -> bool:
	return sheet.visible

func _sheet_sig(hero: Dictionary) -> int:
	var sig := int(hero[&"gold"]) + (hero[&"bag"] as Array).size() * 977 + int(hero[&"lvl"]) * 31
	sig += int(hero.get(&"skill_pts", 0)) * 7 + int(hero.get(&"stat_pts", 0)) * 13
	return sig

func open_sheet(tab: String) -> void:
	current_tab = tab
	sheet.visible = true
	last_sheet_sig = -1
	_rebuild_tabs()
	_render_tab()

func close_sheet() -> void:
	sheet.visible = false
	current_tab = ""

func _clear_body() -> void:
	for c in sheet_body.get_children():
		sheet_body.remove_child(c)
		c.queue_free()

func _render_tab() -> void:
	_clear_body()
	var hero: Variant = STATE.hero()
	if hero == null:
		return
	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sheet_body.add_child(v)
	match current_tab:
		"hero":
			_tab_hero(v, hero)
		"equip":
			_tab_equip(v, hero)
		"skills":
			_tab_skills(v, hero)
		"quests":
			_tab_quests(v, hero)
		"folks":
			_tab_folks(v, hero)
		"others":
			_tab_others(v, hero)

func _row(parent: Control, txt: String, col: Color = Color(0.92, 0.9, 0.82)) -> Label:
	var l := _label(txt, 13, col)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	parent.add_child(l)
	return l

func _tab_hero(v: VBoxContainer, hero: Dictionary) -> void:
	var derived := Hero.calc_derived(hero)
	_row(v, str(hero["name"]) + " — level " + str(hero["lvl"]) + " " + str(Hero.class_def(str(hero["cls"]))["name"]), Color(1.0, 0.9, 0.6))
	_row(v, "XP " + str(hero["xp"]) + " / " + str(derived["xp_need"]) + "    Gold " + str(hero["gold"]) + "    Fame " + str(hero["fame"]))
	_row(v, "STR " + str(derived["str"]) + "  AGI " + str(derived["agi"]) + "  INT " + str(derived["int"]) + "  VIT " + str(derived["vit"]) + "  LUK " + str(hero["stats"].get("luk", 5)))
	_row(v, "ATK " + str(derived["atk"]) + "  DEF " + str(derived["def"]) + "  Crit " + str(derived["crit"]) + "%  Dodge " + str(derived["dodge"]) + "%")
	_row(v, "Age " + str(hero["age"]) + " / " + str(hero["lifespan"]) + "    Hunger " + str(int(hero["feed"])) + "  Thirst " + str(int(hero["hydr"])))
	_row(v, "Points: " + str(int(hero.get("stat_pts", 0))) + " stat, " + str(int(hero.get("skill_pts", 0))) + " skill", Color(0.8, 0.9, 0.6))
	if int(hero.get("stat_pts", 0)) > 0:
		var row := HBoxContainer.new()
		v.add_child(row)
		for stat in ["str", "agi", "int", "vit", "luk"]:
			row.add_child(_btn("+ " + stat, func():
				hero["stats"][stat] = int(hero["stats"][stat]) + 1
				hero["stat_pts"] = int(hero["stat_pts"]) - 1
				STATE.state_changed.emit()))
	_row(v, "Carry: " + Items.fmt_kg(Items.bag_weight(hero)) + " / " + str(Hero.carry_caps(hero)["w"]) + " kg")
	var lore: Dictionary = STATE.state.get("lore", {})
	if lore.has("world"):
		_row(v, str(lore["world"]), Color(0.7, 0.7, 0.65))
		_row(v, str(lore["origin"]), Color(0.7, 0.7, 0.65))
		_row(v, str(lore["threat"]), Color(0.7, 0.7, 0.65))
	_row(v, "Goal: " + Quests.goal_text(), Color(0.9, 0.8, 0.55))
	_row(v, "World: " + str(STATE.state["world"]["name"]) + " — seed " + str(STATE.state["seed_text"]) + ", day " + str(STATE.state["day"]) + ", act " + str(STATE.state["act"]) + "/" + str(STATE.state["size"]))

func _tab_equip(v: VBoxContainer, hero: Dictionary) -> void:
	_row(v, "GEAR", Color(1.0, 0.9, 0.6))
	for slot in DATA.GEAR_SLOTS:
		var it: Variant = hero["gear"].get(slot, null)
		var item_desc := "—"
		if it != null:
			item_desc = str(it["name"]) + " (atk " + str(it.get("atk", 0)) + " def " + str(it.get("def", 0))
			if it.has("cond"):
				item_desc += ", cond " + str(int(it["cond"])) + "%"
			item_desc += ")"
		var txt := Items.slot_label(slot) + ": " + item_desc
		var row := HBoxContainer.new()
		v.add_child(row)
		var l := _label(txt, 13)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(l)
		if it != null:
			row.add_child(_btn("Stow", func():
				Hero.unequip(hero, slot)))
	_row(v, "PACK (" + Items.fmt_kg(Items.bag_weight(hero)) + ")", Color(1.0, 0.9, 0.6))
	var idx := 0
	for it in hero["bag"]:
		var bag_idx := idx
		var n: int = int(it.get("n", 1))
		var count_suffix := ""
		if n > 1:
			count_suffix = " x" + str(n)
		var txt := str(it["name"]) + count_suffix + " (" + Items.fmt_kg(float(it.get("kg", 0))) + ")"
		var row := HBoxContainer.new()
		v.add_child(row)
		var l := _label(txt, 12)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(l)
		var kind := str(it.get("kind", ""))
		if kind == "weapon" or kind == "armor" or kind == "pack" or kind == "trinket":
			row.add_child(_btn("Equip", func():
				Act.use_item(bag_idx)
				_render_tab()))
		elif kind == "use":
			row.add_child(_btn("Use", func():
				Act.use_item(bag_idx)
				_render_tab()))
		if kind != "ammo":
			row.add_child(_btn("Throw", func():
				Items.throw_begin(bag_idx)
				close_sheet()
				LOG.notify("Throw armed — click a tile within 4.")))
		row.add_child(_btn("Drop", func():
			Items.bag_take_one(hero, it)
			WORLD.world["ground"].append({"kind": "item", "x": int(hero["pos"]["x"]), "y": int(hero["pos"]["y"]), "it": it})
			STATE.state_changed.emit()
			_render_tab()))
		idx += 1

func _tab_skills(v: VBoxContainer, hero: Dictionary) -> void:
	_row(v, "Skill points: " + str(int(hero.get("skill_pts", 0))), Color(0.8, 0.9, 0.6))
	_row(v, "KNOWN SKILLS", Color(1.0, 0.9, 0.6))
	for sid in hero["skill_ids"]:
		var sk: Variant = Skills.skill_def(str(sid))
		if sk == null:
			continue
		_row(v, str(sk["name"]) + " (" + str(sk["mp"]) + " MP): " + str(sk["txt"]))
		var row := HBoxContainer.new()
		v.add_child(row)
		row.add_child(_btn("Use", func():
			Skills.use_skill(str(sid), null)))
	_row(v, "LEARN TREE", Color(1.0, 0.9, 0.6))
	for cat in DATA.tree["tree"]["cats"]:
		_row(v, str(cat["name"]), Color(0.7, 0.85, 0.7))
		for node in cat["nodes"]:
			var rank := int(hero["tree"].get(node["id"], 0))
			var txt := str(node["name"]) + " [" + str(rank) + "/" + str(node.get("max", 1)) + "] — " + str(node["txt"])
			var nrow := HBoxContainer.new()
			v.add_child(nrow)
			var l := _label(txt, 12)
			l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			nrow.add_child(l)
			if rank < int(node.get("max", 1)):
				var nid := str(node["id"])
				nrow.add_child(_btn("Learn", func():
					Skills.tree_learn(nid)
					_render_tab()))

func _skill_target(_sid: String) -> Dictionary:
	var h: Variant = STATE.hero()
	for dy in range(-3, 4):
		for dx in range(-3, 4):
			var e: Variant = WORLD.ent_any_at(int(h["pos"]["x"]) + dx, int(h["pos"]["y"]) + dy)
			if e != null and Combat.ent_hostile(e):
				return {"x": int(e["x"]), "y": int(e["y"])}
	return {"x": int(h["pos"]["x"]), "y": int(h["pos"]["y"])}

func _tab_quests(v: VBoxContainer, hero: Dictionary) -> void:
	_row(v, "MAIN GOAL — Act " + str(STATE.state["act"]) + "/" + str(STATE.state["size"]), Color(1.0, 0.9, 0.6))
	var stage: Variant = Quests.camp_stage_cur()
	if stage != null:
		_row(v, "STAGE: " + Quests.camp_stage_title(stage), Color(0.9, 0.85, 0.6))
		_row(v, Quests.camp_stage_text(stage), Color(0.75, 0.8, 0.65))
	_row(v, Quests.goal_text())
	var site: Variant = Quests.site_for()
	if site != null:
		var d := Rng.dist(int(site["x"]), int(site["y"]), int(hero["pos"]["x"]), int(hero["pos"]["y"]))
		_row(v, "Objective at (" + str(site["x"]) + ", " + str(site["y"]) + ") — " + Rng.compass(int(site["x"]) - int(hero["pos"]["x"]), int(site["y"]) - int(hero["pos"]["y"])) + ", " + str(d) + " tiles", Color(0.75, 0.8, 0.6))
	_row(v, "SIDE QUESTS", Color(1.0, 0.9, 0.6))
	var any := false
	for q in STATE.state["quests"]["side"]:
		if q.get("done", 0):
			continue
		any = true
		var def: Variant = Quests.quest_def(str(q["id"]))
		_row(v, str(def["name"]) + " (" + str(Quests.quest_progress(q)) + "/" + str(q["goal"]) + "): " + str(def["txt"]))
	if not any:
		_row(v, "None yet — ask an elder, teacher, librarian, priest, captain or healer.", Color(0.6, 0.6, 0.55))

func _tab_folks(v: VBoxContainer, _hero: Dictionary) -> void:
	_row(v, "FACTIONS", Color(1.0, 0.9, 0.6))
	for fac in DATA.world["factions"].keys():
		var s := Combat.stance("player", str(fac))
		var known: bool = STATE.state["rel_known"].has(Combat.rel_key("player", str(fac)))
		var col := Color(0.85, 0.8, 0.55)
		if s < 0:
			col = Color(0.85, 0.5, 0.4)
		elif s > 0:
			col = Color(0.5, 0.85, 0.5)
		var stance_txt := ": unknown"
		if known:
			stance_txt = ": " + Combat.stance_desc(s)
		_row(v, str(DATA.world["fac_names"][fac]) + stance_txt, col)
		_row(v, str(DATA.world["fac_desc"][fac]), Color(0.62, 0.62, 0.58))
	_row(v, "COMPANIONS", Color(1.0, 0.9, 0.6))
	if (STATE.state["npcs"]["comps"] as Array).is_empty():
		_row(v, "No companions yet — win the trust of a companion NPC in towns.", Color(0.6, 0.6, 0.55))
	for c in STATE.state["npcs"]["comps"]:
		_row(v, str(c["name"]) + " (bond " + str(c["bond"]) + "/10)")
	if int(STATE.state["npcs"].get("married", 0)) == 1:
		_row(v, "Married: " + str(STATE.state["npcs"].get("love", "")), Color(0.9, 0.75, 0.8))
	if STATE.state["npcs"].get("rival", null) != null:
		_row(v, "Rival: " + str(STATE.state["npcs"]["rival"]), Color(0.85, 0.6, 0.55))

func _tab_others(v: VBoxContainer, _hero: Dictionary) -> void:
	_row(v, "HISTORY", Color(1.0, 0.9, 0.6))
	for l in LOG.lines.slice(maxi(0, LOG.lines.size() - 30)):
		var n: String = str(l["m"])
		if int(l.get("n", 1)) > 1:
			n += " (x" + str(l["n"]) + ")"
		_row(v, n, Color(0.75, 0.75, 0.7))

func _refresh_log() -> void:
	if log_label == null:
		return
	var bb := ""
	for l in LOG.lines.slice(maxi(0, LOG.lines.size() - 9)):
		var col := "#c8c4b8"
		match str(l["c"]):
			"good":
				col = "#a5d6a7"
			"bad":
				col = "#ef9a9a"
			"sys":
				col = "#90caf9"
			"warn":
				col = "#ffe082"
		var n: String = str(l["m"])
		if int(l.get("n", 1)) > 1:
			n += " (x" + str(l["n"]) + ")"
		bb += "[color=" + col + "]" + n.replace("[", "[lb]") + "[/color]\n"
	log_label.text = bb.replace("[lb]", "[")

func refresh() -> void:
	var hero: Variant = STATE.hero()
	if hero == null:
		if top_bar_panel != null:
			top_bar_panel.visible = false
		if act_bar_panel != null:
			act_bar_panel.visible = false
		if log_panel != null:
			log_panel.visible = false
		if zoom_box != null:
			zoom_box.visible = false
		return
	if top_bar_panel != null:
		top_bar_panel.visible = true
	if act_bar_panel != null:
		act_bar_panel.visible = true
	if log_panel != null:
		log_panel.visible = true
	if zoom_box != null:
		zoom_box.visible = true
	var derived := Hero.calc_derived(hero)
	bars["HP"].max_value = derived["hp_max"]
	bars["HP"].value = hero["hp"]
	bars["MP"].max_value = derived["mp_max"]
	bars["MP"].value = hero["mp"]
	bars["ST"].max_value = derived["stam_max"]
	bars["ST"].value = hero["stam"]
	bars["HU"].value = hero["feed"]
	bars["TH"].value = hero["hydr"]
	if bars.has("WT"):
		var caps: Dictionary = Hero.carry_caps(hero)
		bars["WT"].max_value = maxf(1.0, float(caps.get("w", 100.0)))
		bars["WT"].value = Items.bag_weight(hero)
	info_line.text = str(hero["name"]) + " Lv " + str(hero["lvl"])
	if gold_line != null:
		gold_line.text = "Gold " + str(hero["gold"])
	var depth := WORLD.z()
	if depth_line != null:
		if depth >= 1:
			depth_line.text = "Depth " + str(depth)
		else:
			depth_line.text = "Danger " + str(Turn.danger_now())
	clock_line.text = "Day " + str(STATE.state["day"]) + " " + STATE.day_time_text() + " (" + STATE.moon_name() + ")"
	if sheet.visible:
		var sig := _sheet_sig(hero)
		if sig != last_sheet_sig:
			last_sheet_sig = sig
			_render_tab()

func _process(delta: float) -> void:
	for t in toast_list.duplicate():
		t["t"] = float(t["t"]) - delta
		if float(t["t"]) <= 0.0:
			if t.has("label") and is_instance_valid(t["label"]):
				t["label"].queue_free()
			toast_list.erase(t)

func _on_toast(txt: String) -> void:
	var lbl := Label.new()
	lbl.text = str(txt)
	lbl.add_theme_font_size_override("font_size", 12)
	lbl.add_theme_color_override("font_color", Color(0.95, 0.93, 0.82))
	toasts_box.add_child(lbl)
	toast_list.append({"label": lbl, "t": 3.0})

func _modal_base(title: String) -> Dictionary:
	var mask := ColorRect.new()
	mask.color = Color(0, 0, 0, 0.6)
	mask.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(mask)
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _panel_style(Color(0.1, 0.1, 0.12, 0.98)))
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.custom_minimum_size = Vector2(440, 0)
	mask.add_child(panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	panel.add_child(v)
	v.add_child(_label(title, 18, Color(1.0, 0.9, 0.6)))
	modal_stack.append({"mask": mask, "v": v})
	return {"mask": mask, "v": v}

func close_modal() -> void:
	if modal_stack.is_empty():
		return
	var m: Dictionary = modal_stack.pop_back()
	m["mask"].queue_free()

func modal_open() -> bool:
	return not modal_stack.is_empty()

func _show_simple(title: String, lines: Array, buttons: Array) -> void:
	if modal_open():
		close_modal()
	var m := _modal_base(title)
	for txt in lines:
		_row(m["v"], str(txt), Color(0.85, 0.85, 0.8))
	var row := HBoxContainer.new()
	m["v"].add_child(row)
	for b in buttons:
		row.add_child(_btn(b[0], b[1]))

func show_death() -> void:
	var cause := str(STATE.state.get("death_cause", "Your wounds caught up with you."))
	var permadeath: bool = STATE.state.get("permadeath", false)
	var buttons := []
	if not permadeath:
		buttons.append(["Wake at checkpoint", func():
			close_modal()
			STATE.state["dying"] = 0
			Store.restore_checkpoint()
			refresh()])
	buttons.append(["End run (menu)", func():
		close_modal()
		STATE.state["dying"] = 0
		STATE.state["phase"] = "menu"
		show_title()])
	var lines: Array = ["Permadeath — this life is over.", "Cause: " + cause]
	if not permadeath:
		lines = ["Cause: " + cause, "Day " + str(STATE.state["day"]) + ", turn " + str(STATE.state["turn"]) + "."]
	_show_simple("YOU DIED", lines, buttons)

func show_resolution() -> void:
	var m := _modal_base("THE THREAT FALLS")
	_row(m["v"], str(STATE.state["threat"]["name"]) + " is beaten. How does the story end?", Color(0.85, 0.85, 0.8))
	for res in DATA.story["resolutions"]:
		var rid := str(res["id"])
		_row(m["v"], str(res["name"]) + " — " + str(res["txt"]), Color(0.7, 0.7, 0.65))
		m["v"].add_child(_btn("Choose: " + str(res["name"]), func():
			close_modal()
			Quests.finish_run(rid)))

func show_ending(ending: Dictionary) -> void:
	var m := _modal_base(str(ending["title"]))
	for p in ending["paras"]:
		_row(m["v"], str(p), Color(0.85, 0.85, 0.8))
	m["v"].add_child(_btn("Return to menu", func():
		close_modal()
		show_title()))

func show_dilemma(ev: Dictionary) -> void:
	var m := _modal_base("A moment of choice")
	_row(m["v"], str(ev["txt"]), Color(0.85, 0.85, 0.8))
	var idx := 0
	for o in ev["opts"]:
		var oi := idx
		m["v"].add_child(_btn(str(o["t"]), func():
			close_modal()
			Quests.apply_dilemma(ev, oi)
			refresh()))
		idx += 1

func show_pause() -> void:
	if sheet.visible:
		close_sheet()
	if modal_open():
		close_modal()
		return
	var m := _modal_base("Paused")
	m["v"].add_child(_btn("Resume", func(): close_modal()))
	m["v"].add_child(_btn("Mods", func():
		close_modal()
		UiMods.open_panel()))
	m["v"].add_child(_btn("Feats", func():
		close_modal()
		UiAch.open_panel()))
	m["v"].add_child(_btn("Save now", func():
		Store.auto_save()
		LOG.notify("Saved to auto slot.")))
	m["v"].add_child(_btn("Load autosave", func():
		close_modal()
		if Store.load_from("auto"):
			LOG.log_line("Autosave loaded.", "sys")
			STATE.state_changed.emit()
		else:
			LOG.notify("No autosave found.")))
	m["v"].add_child(_btn("Settings", func():
		close_modal()
		show_settings()))
	m["v"].add_child(_btn("Quit to menu", func():
		Store.auto_save()
		close_modal()
		show_title()))

func show_settings() -> void:
	var m := _modal_base("Settings")
	for key in [["view_rad", "Render distance", 8, 72], ["fog_shade", "Unexplored fog %", 0, 100], ["fog_shadow", "Shadowed tiles %", 0, 100], ["turn_ms", "Turn speed ms", 22, 140]]:
		var row := HBoxContainer.new()
		m["v"].add_child(row)
		var lbl := _label(str(key[1]) + ": " + str(SET.getv(key[0])), 12)
		row.add_child(lbl)
		var s := HSlider.new()
		s.min_value = key[2]
		s.max_value = key[3]
		s.value = int(SET.getv(key[0]))
		s.custom_minimum_size = Vector2(240, 16)
		s.value_changed.connect(func(v):
			SET.setv(key[0], int(v))
			lbl.text = str(key[1]) + ": " + str(int(v)))
		row.add_child(s)
	var auto_label := "OFF"
	if bool(SET.getv("auto_eat")):
		auto_label = "ON"
	var auto := _btn("Auto-eat: " + auto_label, func():
		SET.setv("auto_eat", not bool(SET.getv("auto_eat")))
		close_modal()
		show_settings())
	m["v"].add_child(auto)
	m["v"].add_child(_btn("Close", func(): close_modal()))

func show_npc_panel(n: Dictionary, is_companion: bool) -> void:
	if modal_open():
		close_modal()
	var m := _modal_base(str(n["name"]) + " — " + str(DATA.world["fac_names"].get(str(n["fac"]), str(n["fac"]))))
	Talk.met_record(n)
	Quests.campaign_stage_talk(n)
	_row(m["v"], Talk.talk_line(n), Color(0.85, 0.9, 0.8))
	_row(m["v"], "Mood " + str(int(n.get("mood", 50))) + " · HP " + str(n.get("hp", "?")) + "/" + str(n.get("hp_max", "?")), Color(0.6, 0.6, 0.55))
	m["v"].add_child(_btn("Talk more", func():
		for c in m["v"].get_children():
			if c is Label:
				c.queue_free()
		_row(m["v"], Talk.talk_line(n), Color(0.85, 0.9, 0.8))))
	if n.has("stock") and n["stock"].size() > 0:
		m["v"].add_child(_btn("Trade", func():
			close_modal()
			show_trade(n)))
	if str(n.get("role", "")) == "heal":
		m["v"].add_child(_btn("Ask for healing (" + str(int(n.get("price", 12))) + " gold)", func():
			Talk.heal_offer(n)
			close_modal()
			Turn.end_turn()
			refresh()))
	if str(n.get("cls", "")) != "" and not is_companion:
		m["v"].add_child(_btn("Invite along", func():
			Talk.recruit(n)
			close_modal()
			refresh()))
	if is_companion:
		m["v"].add_child(_btn("Fight beside me", func():
			Talk.talk_comp(n)
			close_modal()
			refresh()))
	if Talk.love_of(n) != null:
		m["v"].add_child(_btn("Flirt", func():
			Talk.flirt(n)
			close_modal()
			refresh()))
	if Talk.propose_available(n):
		m["v"].add_child(_btn("Propose", func():
			Talk.propose(n)
			close_modal()
			refresh()))
	if Talk.rival_of(n) != null:
		m["v"].add_child(_btn("Rival", func():
			_row(m["v"], Talk.rival_line(n), Color(0.85, 0.6, 0.55))))
	var q: Variant = Quests.quest_offer_for(n)
	if q != null:
		_row(m["v"], str(q), Color(0.9, 0.85, 0.6))
	m["v"].add_child(_btn("Leave", func():
		close_modal()
		Turn.end_turn()
		refresh()))

func show_trade(n: Dictionary) -> void:
	var m := _modal_base("Trade — " + str(n["name"]) + " (your gold: " + str(STATE.hero()["gold"]) + ")")
	_row(m["v"], "STOCK", Color(1.0, 0.9, 0.6))
	var sidx := 0
	for it in n.get("stock", []):
		if it == null:
			continue
		var price: int = maxi(1, int(round(float(it.get("price", 5)) * STATE.eff_price())))
		var sold: bool = it.get("sold_t", 0) != 0
		var row := HBoxContainer.new()
		m["v"].add_child(row)
		var count_suffix := ""
		if int(it.get("n", 1)) > 1:
			count_suffix = " x" + str(it.get("n", 1))
		var sold_suffix := ""
		if sold:
			sold_suffix = " (sold out)"
		var l := _label(str(it["name"]) + count_suffix + " — " + str(price) + "g" + sold_suffix, 12)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(l)
		if not sold:
			var si := sidx
			row.add_child(_btn("Buy", func():
				Talk.buy_from(n, si)
				close_modal()
				show_trade(n)))
		sidx += 1
	_row(m["v"], "YOUR PACK", Color(1.0, 0.9, 0.6))
	var bidx := 0
	for it in STATE.hero()["bag"]:
		var price2: int = maxi(1, int(round(float(it.get("price", 2)) * 0.5 * STATE.eff_price())))
		var row2 := HBoxContainer.new()
		m["v"].add_child(row2)
		var l2 := _label(str(it["name"]) + " — sells for " + str(price2) + "g", 12)
		l2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row2.add_child(l2)
		var bi := bidx
		row2.add_child(_btn("Sell", func():
			Talk.sell_to(n, bi)
			close_modal()
			show_trade(n)))
		bidx += 1
	m["v"].add_child(_btn("Done", func():
		close_modal()
		refresh()))

func show_title() -> void:
	if STATE.state != null and STATE.state["phase"] == "play":
		STATE.state["phase"] = "menu"
	if modal_open():
		close_modal()
	BGM.set_kind("menu")
	var m := _modal_base("WORLD DAY ZERO")
	_row(m["v"], "You die on Earth and wake up somewhere else. Nobody explains the rules.", Color(0.8, 0.8, 0.75))
	m["v"].add_child(_btn("New Run", func():
		close_modal()
		show_mode_select()))
	if Store.list_slots().has("auto") and FileAccess.file_exists(Store.save_path("auto")):
		m["v"].add_child(_btn("Continue (autosave)", func():
			close_modal()
			if Store.load_from("auto"):
				STATE.state["phase"] = "play"
				STATE.state_changed.emit()
				enter_game()
			else:
				LOG.notify("Autosave failed to load.")))
	m["v"].add_child(_btn("Quit", func(): get_tree().quit()))

var pending_seed: String = ""
var creator_ex: Dictionary = {}
var creator_cls_label: Label
var creator_org_label: Label

func _pick_class(cid: String) -> void:
	creator_ex["cls"] = cid
	for c in DATA.classes["classes"]:
		if c["id"] == cid:
			creator_cls_label.text = str(c["name"])

func _pick_origin(oid: String) -> void:
	creator_ex["org"] = oid
	for o in DATA.classes["origins"]:
		if o["id"] == oid:
			creator_org_label.text = str(o["name"])

func show_mode_select() -> void:
	if modal_open():
		close_modal()
	var m := _modal_base("Choose your journey")
	var modes := [
		["easy", "Easy — forgiving needs, weaker foes, wake at checkpoint on death."],
		["normal", "Normal — the standard journey; death rolls back to the last checkpoint."],
		["hard", "Hard — enemies x1.35, needs drain x1.3, richer loot."],
		["nightmare", "Nightmare — enemies x1.8, permadeath."],
		["roleplay", "Roleplay — everyone starts neutral or friendly; talk-first runs."],
	]
	for mode in modes:
		var mid: String = mode[0]
		if Ach.mode_unlocked(mid):
			m["v"].add_child(_btn(str(mode[1]), func(): _pick_mode(mid)))
		else:
			m["v"].add_child(_label(str(mode[1]) + " — locked: " + Ach.mode_lock_txt(mid), 12, Color(0.6, 0.6, 0.55)))
	var seed_row := HBoxContainer.new()
	m["v"].add_child(seed_row)
	seed_row.add_child(_label("Seed (optional): ", 12))
	var seed_edit := LineEdit.new()
	seed_edit.placeholder_text = "random"
	seed_edit.custom_minimum_size = Vector2(200, 0)
	seed_row.add_child(seed_edit)
	seed_edit.text_changed.connect(func(t): pending_seed = t)

func _pick_mode(mid: String) -> void:
	close_modal()
	show_creator(mid)

func show_creator(mode: String) -> void:
	if modal_open():
		close_modal()
	var m := _modal_base("Shape your wanderer — " + mode)
	creator_ex = {"name": "", "cls": "sword", "race": "human", "org": "reborn", "body": 1, "age": "28", "sex": "male", "pts": {}}
	_row(m["v"], "Name", Color(1.0, 0.9, 0.6))
	var name_edit := LineEdit.new()
	name_edit.placeholder_text = "Leave blank for a world name"
	m["v"].add_child(name_edit)
	_row(m["v"], "Class", Color(1.0, 0.9, 0.6))
	var cls_row := HBoxContainer.new()
	cls_row.add_theme_constant_override("separation", 4)
	m["v"].add_child(cls_row)
	creator_cls_label = _label("Blade Adept", 12)
	for c in DATA.classes["classes"]:
		if int(c.get("hero", 0)) != 1:
			continue
		var cid := str(c["id"])
		cls_row.add_child(_btn(str(c["name"]), func(): _pick_class(cid)))
	m["v"].add_child(creator_cls_label)
	_row(m["v"], "Origin", Color(1.0, 0.9, 0.6))
	var org_row := HBoxContainer.new()
	m["v"].add_child(org_row)
	creator_org_label = _label("Reborn", 12)
	for o in DATA.classes["origins"]:
		if o.has("lock"):
			continue
		var oid := str(o["id"])
		org_row.add_child(_btn(str(o["name"]), func(): _pick_origin(oid)))
	m["v"].add_child(creator_org_label)
	_row(m["v"], "Body", Color(1.0, 0.9, 0.6))
	var body_row := HBoxContainer.new()
	m["v"].add_child(body_row)
	for bi in range(DATA.tree["bodies"].size()):
		var b: Dictionary = DATA.tree["bodies"][bi]
		var body_idx := bi
		body_row.add_child(_btn(str(b["name"]), func(): creator_ex["body"] = body_idx))
	_row(m["v"], "Age (18-90)", Color(1.0, 0.9, 0.6))
	var age_edit := LineEdit.new()
	age_edit.text = "28"
	m["v"].add_child(age_edit)
	var ne := name_edit
	var ae := age_edit
	var mode_v := mode
	m["v"].add_child(_btn("BEGIN", func(): _begin_run(mode_v, ne.text, ae.text)))

func _begin_run(mode: String, hero_name: String, hero_age: String) -> void:
	creator_ex["name"] = hero_name
	creator_ex["age"] = hero_age
	close_modal()
	Store.start_run({"mode": mode, "origin": str(creator_ex["org"]), "cls": str(creator_ex["cls"]), "race": str(creator_ex["race"]), "ex": Rng.clone(creator_ex), "seed": pending_seed})
	pending_seed = ""
	enter_game()

func enter_game() -> void:
	close_sheet()
	refresh()
	_rebuild_act_bar()
	WORLD.fov()
	BGM.set_kind("game")
	refresh()
