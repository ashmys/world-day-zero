class_name UiMods
extends RefCounted

const GOLD: Color = Color(1.0, 0.9, 0.6)
const DIM: Color = Color(0.62, 0.62, 0.58)
const PART_KEYS: Array = ["enemies", "items", "classes", "origins", "races", "biomes", "events", "structures"]
const PART_LABELS: Dictionary = {
	"enemies": " enemies", "items": " items", "classes": " classes", "origins": " origins",
	"races": " races", "biomes": " biomes", "events": " events", "structures": " structures",
}

static func open_panel() -> void:
	if UI.modal_open():
		UI.close_modal()
	var m := UI._modal_base("Mods")
	fill(m["v"])

static func refresh() -> void:
	open_panel()

static func fill(v: VBoxContainer) -> void:
	for c in v.get_children():
		v.remove_child(c)
		c.queue_free()
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(440, 430)
	scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(scroll)
	var box := VBoxContainer.new()
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation", 6)
	scroll.add_child(box)
	UI._row(box, "Mods merge into world generation. Drop a folder with a mod.json into the mods/ folder and it loads on boot. The list shows your custom mods only; built-in packs stay active without cluttering it.", DIM)
	var ulist := Mods.user_list()
	for wx in ulist:
		build_mod_row(box, wx)
	if ulist.is_empty():
		UI._row(box, "No custom mods yet — the built-in starter pack is active in the background.", DIM)
	UI._row(box, "Folder mods live in mods/<folder>/mod.json and load on boot.", DIM)
	box.add_child(UI._btn("Open structure forge", func():
		UI.close_modal()
		UiForge.open_forge()))
	UI._row(box, "REGISTERED STRUCTURES", GOLD)
	var defs := Mods.structure_defs()
	if defs.is_empty():
		UI._row(box, "No structures registered from enabled mods.", DIM)
	for sidx in range(defs.size()):
		build_structure_row(box, defs[sidx], sidx)

static func _state_btn(on: bool, cb: Callable) -> Button:
	var label := "Off"
	if on:
		label = "On"
	var b := UI._btn(label, cb)
	if on:
		b.add_theme_color_override("font_color", Color(0.7, 1.0, 0.6))
	else:
		b.add_theme_color_override("font_color", Color(0.75, 0.75, 0.7))
	return b

static func build_mod_row(box: VBoxContainer, wx: Dictionary) -> void:
	var li := VBoxContainer.new()
	box.add_child(li)
	var row := HBoxContainer.new()
	li.add_child(row)
	var nm := UI._label(str(wx["name"]), 13)
	nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(nm)
	row.add_child(UI._label(str(wx["src"]), 11, DIM))
	var mid := str(wx["id"])
	row.add_child(_state_btn(bool(wx["on"]), func():
		Mods.toggle(mid)
		refresh()))
	if str(wx["src"]) == "user":
		row.add_child(UI._btn("Del", func():
			Mods.remove(mid)
			refresh()))
	var parts: Array = []
	var data: Variant = wx["data"]
	if data is Dictionary:
		for key in PART_KEYS:
			if data.get(key, null) is Array:
				parts.append(str((data[key] as Array).size()) + PART_LABELS[key])
	UI._row(li, " · ".join(parts), DIM)

static func build_structure_row(box: VBoxContainer, sd: Dictionary, sidx: int) -> void:
	var li := HBoxContainer.new()
	box.add_child(li)
	li.add_child(preview_grid(sd, 8))
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	li.add_child(col)
	UI._row(col, str(sd.get("name", "structure")))
	var where := "wild"
	var chance := 0.05
	var loot := 1
	var sp: Variant = sd.get("spawn", null)
	if sp is Dictionary:
		if sp.get("where", null) != null:
			where = str(sp["where"])
		if sp.get("chance", null) != null:
			chance = float(sp["chance"])
		if sp.get("loot", null) != null:
			loot = int(sp["loot"])
	UI._row(col, "spawns: " + where + " · " + str(int(round(chance * 100.0))) + "% per region · loot tier " + str(loot), DIM)
	UI._row(col, str(Mods.struct_width(sd)) + " x " + str(Mods.struct_height(sd)) + " tiles", DIM)
	var sid := sidx
	col.add_child(UI._btn("Stamp into world", func():
		UI.close_modal()
		UiForge.stamp_mode(sid)))

static func preview_grid(sd: Dictionary, cell_px: int) -> Control:
	var pal: Dictionary = {}
	if sd.get("pal", null) is Dictionary:
		pal = sd["pal"]
	var rows: Variant = sd.get("rows", [])
	var grid := GridContainer.new()
	var cols := 0
	if rows is Array:
		for row in rows:
			if row is String and row.length() > cols:
				cols = row.length()
	grid.columns = maxi(1, cols)
	grid.add_theme_constant_override("h_separation", 1)
	grid.add_theme_constant_override("v_separation", 1)
	if rows is Array:
		for row in rows:
			if not row is String:
				continue
			var line: String = row
			for pad in range(cols - line.length()):
				var pcell := ColorRect.new()
				pcell.custom_minimum_size = Vector2(cell_px, cell_px)
				pcell.color = Color(0.1, 0.11, 0.14)
				grid.add_child(pcell)
			for rx in range(line.length()):
				var sym := line.substr(rx, 1)
				var cr := ColorRect.new()
				cr.custom_minimum_size = Vector2(cell_px, cell_px)
				cr.color = _sym_color(sym, pal)
				grid.add_child(cr)
	return grid

static func _sym_color(sym: String, pal: Dictionary) -> Color:
	if sym == "$":
		return Color(0.85, 0.71, 0.3)
	var ch: Variant = pal.get(sym, null)
	if ch != null and str(ch) != "" and DATA.tile_idx.has(str(ch)):
		var tdef: Variant = DATA.tile_idx[str(ch)]
		if tdef != null and tdef.has("col"):
			return Color(str(tdef["col"]))
	return Color(0.125, 0.141, 0.18)
