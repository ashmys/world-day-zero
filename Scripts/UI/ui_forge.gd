class_name UiForge
extends RefCounted

const GOLD: Color = Color(1.0, 0.9, 0.6)
const DIM: Color = Color(0.62, 0.62, 0.58)
const CELL_PX: int = 18
const SF_PAL: Array = [
	[".", "clear (keep terrain)", ""],
	["b", "stone wall", "b"],
	["H", "wood wall", "H"],
	["O", "hollow wall", "O"],
	["L", "low wall", "L"],
	["F", "floor", "F"],
	["t", "packed dirt", "t"],
	["R", "road", "R"],
	["D", "door", "D"],
	["E", "bed", "E"],
	["u", "furniture", "u"],
	["W", "well", "W"],
	["c", "campfire", "c"],
	["r", "ruin ground", "r"],
	["d", "lair ground", "d"],
	["$", "chest with loot", "$"],
]

static var sf: Variant = null

static func sf_default() -> Dictionary:
	return {"name": "My Structure", "w": 9, "h": 7, "grid": [], "cur": "b", "where": "wild", "chance": 0.05, "loot": 2}

static func sf_grid() -> Array:
	if sf == null:
		sf = sf_default()
	if not (sf["grid"] is Array) or (sf["grid"] as Array).is_empty():
		var g: Array = []
		for ry in range(int(sf["h"])):
			var row: Array = []
			for rx in range(int(sf["w"])):
				row.append(".")
			g.append(row)
		sf["grid"] = g
	return sf["grid"]

static func sf_def() -> Dictionary:
	var rows: Array = []
	for row in sf_grid():
		var line := ""
		for cellv in row:
			line += str(cellv)
		rows.append(line)
	var pal := {}
	for pr in SF_PAL:
		if str(pr[0]) == "." or str(pr[0]) == "$":
			continue
		pal[str(pr[0])] = pr[2]
	var nm := "My Structure"
	if str(sf["name"]) != "":
		nm = str(sf["name"])
	return {"name": nm, "rows": rows, "pal": pal, "spawn": {"where": sf["where"], "chance": sf["chance"], "loot": sf["loot"]}}

static func resize(w2: int, h2: int) -> void:
	var old := sf_grid()
	var nw := clampi(w2, 3, 48)
	var nh := clampi(h2, 3, 48)
	var ng: Array = []
	for ry in range(nh):
		var row: Array = []
		for rx in range(nw):
			var v := "."
			if ry < old.size() and (old[ry] is Array) and rx < (old[ry] as Array).size():
				v = str(old[ry][rx])
			row.append(v)
		ng.append(row)
	sf["w"] = nw
	sf["h"] = nh
	sf["grid"] = ng

static func open_forge() -> void:
	if sf == null:
		sf = sf_default()
	if UI.modal_open():
		UI.close_modal()
	var m := UI._modal_base("Structure forge")
	fill(m["v"])

static func refresh() -> void:
	open_forge()

static func fill(v: VBoxContainer) -> void:
	if sf == null:
		sf = sf_default()
	sf_grid()
	for c in v.get_children():
		v.remove_child(c)
		c.queue_free()
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(470, 430)
	scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(scroll)
	var cols := HBoxContainer.new()
	cols.add_theme_constant_override("separation", 12)
	scroll.add_child(cols)
	var rail := VBoxContainer.new()
	rail.add_theme_constant_override("separation", 2)
	cols.add_child(rail)
	UI._row(rail, "STRUCTURE FORGE", GOLD)
	for pr in SF_PAL:
		var sym := str(pr[0])
		var bt := UI._btn(sym + " — " + str(pr[1]), func():
			sf["cur"] = sym
			refresh())
		if str(sf["cur"]) == sym:
			bt.disabled = true
		rail.add_child(bt)
	var body := VBoxContainer.new()
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 6)
	cols.add_child(body)
	var nrow := HBoxContainer.new()
	body.add_child(nrow)
	nrow.add_child(UI._label("Name", 13))
	var nin := LineEdit.new()
	nin.text = str(sf["name"])
	nin.custom_minimum_size = Vector2(190, 0)
	nin.text_changed.connect(func(t): sf["name"] = t)
	nrow.add_child(nin)
	var srow := HBoxContainer.new()
	body.add_child(srow)
	srow.add_child(UI._label("Size: " + str(sf["w"]) + " x " + str(sf["h"]), 13))
	srow.add_child(UI._btn("W-", func():
		resize(int(sf["w"]) - 1, int(sf["h"]))
		refresh()))
	srow.add_child(UI._btn("W+", func():
		resize(int(sf["w"]) + 1, int(sf["h"]))
		refresh()))
	srow.add_child(UI._btn("-", func():
		resize(int(sf["w"]), int(sf["h"]) - 1)
		refresh()))
	srow.add_child(UI._btn("+", func():
		resize(int(sf["w"]), int(sf["h"]) + 1)
		refresh()))
	UI._row(body, "Pick a block on the left, then click or drag on the map to place it. The map is your structure's footprint; the top-left corner is where it anchors in the world.", DIM)
	body.add_child(build_paint_grid())
	var where_row := HBoxContainer.new()
	body.add_child(where_row)
	where_row.add_child(UI._label("Spawn on", 13))
	var win := OptionButton.new()
	for w2 in Mods.WHERES:
		win.add_item(str(w2))
		if str(w2) == str(sf["where"]):
			win.select(win.item_count - 1)
	win.item_selected.connect(func(i): sf["where"] = Mods.WHERES[i])
	where_row.add_child(win)
	var crow := HBoxContainer.new()
	body.add_child(crow)
	var clab := UI._label("Spawn chance: " + str(int(round(float(sf["chance"]) * 100.0))) + "% per region", 13)
	crow.add_child(clab)
	var cin := HSlider.new()
	cin.min_value = 0.005
	cin.max_value = 0.4
	cin.step = 0.005
	cin.value = float(sf["chance"])
	cin.custom_minimum_size = Vector2(190, 16)
	cin.value_changed.connect(func(val):
		sf["chance"] = val
		clab.text = "Spawn chance: " + str(int(round(float(val) * 100.0))) + "% per region")
	crow.add_child(cin)
	var lrow := HBoxContainer.new()
	body.add_child(lrow)
	var llab := UI._label("Chest loot tier: " + str(int(sf["loot"])), 13)
	lrow.add_child(llab)
	var lin := HSlider.new()
	lin.min_value = 1
	lin.max_value = 6
	lin.step = 1
	lin.value = int(sf["loot"])
	lin.custom_minimum_size = Vector2(190, 16)
	lin.value_changed.connect(func(val):
		sf["loot"] = int(val)
		llab.text = "Chest loot tier: " + str(int(val)))
	lrow.add_child(lin)
	var btns := HBoxContainer.new()
	body.add_child(btns)
	btns.add_child(UI._btn("Clear map", func():
		sf["grid"] = []
		refresh()))
	btns.add_child(UI._btn("Save as mod", func():
		save_as_mod()))
	btns.add_child(UI._btn("Export JSON", func():
		export_modal()))
	btns.add_child(UI._btn("Done", func():
		UI.close_modal()))
	UI._row(body, "Saved mods persist locally and merge into world generation: each region rolls your spawn chance, picks land matching the spawn surface, and stamps the map there. $ cells become chests with the chosen loot tier. Structures roll when a world is created — start a new run to see them.", DIM)
	build_stamp_section(body)

static func build_stamp_section(body: VBoxContainer) -> void:
	var defs := Mods.structure_defs()
	if defs.is_empty():
		return
	UI._row(body, "STAMP REGISTERED STRUCTURE", GOLD)
	var prow := HBoxContainer.new()
	body.add_child(prow)
	var pob := OptionButton.new()
	for sd in defs:
		pob.add_item(str(sd.get("name", "structure")))
	pob.select(0)
	prow.add_child(pob)
	prow.add_child(UI._btn("Pick tiles", func():
		UI.close_modal()
		stamp_mode(pob.selected)))
	UI._row(body, "Pick tiles closes this panel; left-click a world tile to stamp the chosen structure there, right-click or Esc to finish.", DIM)

static func build_paint_grid() -> Control:
	var grid := sf_grid()
	var gc := GridContainer.new()
	gc.columns = int(sf["w"])
	gc.add_theme_constant_override("h_separation", 1)
	gc.add_theme_constant_override("v_separation", 1)
	for ry in range(int(sf["h"])):
		for rx in range(int(sf["w"])):
			gc.add_child(make_cell(rx, ry))
	return gc

static func _cell_color(sym: String) -> Color:
	if sym == "$":
		return Color(0.85, 0.71, 0.3)
	for pr in SF_PAL:
		if str(pr[0]) == sym and str(pr[2]) != "":
			var tdef: Variant = DATA.tile_idx.get(str(pr[2]), null)
			if tdef != null and tdef.has("col"):
				return Color(str(tdef["col"]))
	if sym == ".":
		return Color(0.125, 0.141, 0.18)
	return Color(0.2, 0.22, 0.28)

static func make_cell(rx: int, ry: int) -> Button:
	var b := Button.new()
	b.custom_minimum_size = Vector2(CELL_PX, CELL_PX)
	b.focus_mode = Control.FOCUS_NONE
	var sym := str(sf_grid()[ry][rx])
	_apply_cell_style(b, sym)
	b.gui_input.connect(func(ev):
		if ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed and (ev as InputEventMouseButton).button_index == MOUSE_BUTTON_LEFT:
			paint_cell(rx, ry, b)
		elif ev is InputEventMouseMotion and ((ev as InputEventMouseMotion).button_mask & MOUSE_BUTTON_MASK_LEFT) != 0:
			paint_cell(rx, ry, b))
	return b

static func _apply_cell_style(b: Button, sym: String) -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = _cell_color(sym)
	b.add_theme_stylebox_override("normal", sb)
	b.add_theme_stylebox_override("hover", sb)
	b.add_theme_stylebox_override("pressed", sb)
	b.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	b.text = sym
	if sym == ".":
		b.text = ""

static func paint_cell(rx: int, ry: int, b: Button) -> void:
	sf_grid()[ry][rx] = str(sf["cur"])
	_apply_cell_style(b, str(sf["cur"]))

static func save_as_mod() -> void:
	var def := sf_def()
	var errs := Mods.validate({"structures": [def]})
	if errs.size() > 0:
		LOG.notify("Structure invalid: " + str(errs[0]))
		return
	var nm := "Structures: " + str(def["name"])
	var added := Mods.add(nm, {"name": nm, "structures": [def]})
	if added.size() > 0:
		LOG.notify("Structure invalid: " + str(added[0]))
		return
	LOG.notify("Saved mod with structure '" + str(def["name"]) + "'. New worlds will spawn it.")

static func export_modal() -> void:
	var def := sf_def()
	var errs := Mods.validate({"structures": [def]})
	if errs.size() > 0:
		LOG.notify("Structure invalid: " + str(errs[0]))
		return
	if UI.modal_open():
		UI.close_modal()
	var m := UI._modal_base("Export structure")
	var ta := TextEdit.new()
	ta.text = JSON.stringify(def, "  ", false)
	ta.custom_minimum_size = Vector2(430, 300)
	m["v"].add_child(ta)
	m["v"].add_child(UI._btn("Copy JSON", func():
		DisplayServer.clipboard_set(ta.text)
		LOG.notify("Structure JSON copied")))
	m["v"].add_child(UI._btn("Close", func():
		UI.close_modal()))

static func stamp_mode(sid: int) -> void:
	var sd: Variant = Mods.structure_def(sid)
	if sd == null:
		LOG.notify("No structure registered under that slot.")
		return
	if UI.modal_open():
		UI.close_modal()
	var picker := Picker.new()
	picker.sd = sd
	UI.root.add_child(picker)

class Picker extends Control:

	var sd: Dictionary = {}
	var hover: Variant = null
	var stamped_n: int = 0

	func _ready() -> void:
		set_anchors_preset(Control.PRESET_FULL_RECT)
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		LOG.log_line("Forge stamp: left-click a tile to place '" + str(sd.get("name", "structure")) + "'. Right-click or Esc to finish. Placed: " + str(stamped_n) + ".", "sys")

	func _unhandled_input(event: InputEvent) -> void:
		if event is InputEventKey and (event as InputEventKey).pressed and not (event as InputEventKey).echo:
			if (event as InputEventKey).keycode == KEY_ESCAPE:
				finish()
				get_viewport().set_input_as_handled()
			return
		if event is InputEventMouseButton:
			var mb := event as InputEventMouseButton
			var t: Variant = tile_at(mb.position)
			if mb.button_index == MOUSE_BUTTON_RIGHT and mb.pressed:
				finish()
				get_viewport().set_input_as_handled()
				return
			if mb.button_index == MOUSE_BUTTON_LEFT and mb.pressed and t != null:
				if STATE.state != null and str(STATE.state.get("phase", "")) == "play":
					Mods.place_at(sd, int(t["x"]), int(t["y"]))
					stamped_n += 1
				queue_redraw()
				get_viewport().set_input_as_handled()
		elif event is InputEventMouseMotion:
			hover = tile_at((event as InputEventMouseMotion).position)
			queue_redraw()

	func tile_at(screen_pos: Vector2) -> Variant:
		var main: Variant = STATE.node
		if main == null or main.renderer == null:
			return null
		var inv: Transform2D = main.renderer.get_global_transform_with_canvas().affine_inverse()
		var wp: Vector2 = inv * screen_pos
		return {"x": int(floor(wp.x / float(main.renderer.TILE))), "y": int(floor(wp.y / float(main.renderer.TILE)))}

	func spot_ok(wx: int, wy: int) -> bool:
		if STATE.state == null:
			return false
		if WORLD.town_at(wx, wy) != "":
			return false
		return WorldGen.land_at(wx, wy)

	func _draw() -> void:
		var t: Variant = hover
		if t == null:
			return
		var main: Variant = STATE.node
		if main == null or main.renderer == null:
			return
		var tr: Transform2D = main.renderer.get_global_transform_with_canvas()
		var tile := float(main.renderer.TILE)
		var col := Color(0.4, 0.9, 0.4, 0.32)
		if not spot_ok(int(t["x"]), int(t["y"])):
			col = Color(0.9, 0.3, 0.3, 0.32)
		for ry in range(Mods.struct_height(sd)):
			for rx in range(Mods.struct_width(sd)):
				var wp := Vector2(float(int(t["x"]) + rx) * tile, float(int(t["y"]) + ry) * tile)
				draw_rect(Rect2(tr * wp, Vector2(tile, tile)), col, true)

	func finish() -> void:
		LOG.log_line("Forge stamp finished. Placed " + str(stamped_n) + " structure(s).", "sys")
		queue_free()
