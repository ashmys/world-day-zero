class_name UiAch
extends RefCounted

const GOLD: Color = Color(1.0, 0.9, 0.6)
const DIM: Color = Color(0.62, 0.62, 0.58)
const ON_COL: Color = Color(0.7, 1.0, 0.6)
const OFF_COL: Color = Color(0.75, 0.75, 0.7)
const WARN_COL: Color = Color(0.85, 0.6, 0.4)

static func open_panel() -> void:
	if UI.modal_open():
		UI.close_modal()
	var m := UI._modal_base("Feats & Endings")
	fill(m["v"])

static func refresh() -> void:
	open_panel()

static func mode_locked(mode: String) -> Variant:
	var d: Variant = Ach.mode_def(mode)
	if d == null:
		return null
	if Ach.mode_unlocked(mode):
		return null
	var lock := str(d.get("lock", ""))
	if lock == "":
		return null
	var lock_ach := str(d.get("lock_ach", ""))
	if lock_ach != "":
		return lock_ach
	return lock

static func perk_line() -> String:
	var pk := Ach.perk_list()
	if pk.is_empty():
		return ""
	var parts := []
	for key in pk.keys():
		parts.append(str(key) + " +" + str(pk[key]))
	return "Active perks: " + " · ".join(parts)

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
	fill_perks(box)
	fill_achievements(box)
	fill_gallery(box)
	fill_modes(box)
	fill_origins(box)
	box.add_child(UI._btn("Close", func(): UI.close_modal()))

static func fill_perks(box: VBoxContainer) -> void:
	var line := perk_line()
	if line == "":
		UI._row(box, "Active perks: none yet — earn feats for permanent boons (applied when a run begins).", DIM)
	else:
		UI._row(box, line, ON_COL)

static func fill_achievements(box: VBoxContainer) -> void:
	UI._row(box, "FEATS", GOLD)
	for a in DATA.achs:
		var on: bool = Ach.earned.has(str(a["id"]))
		var desc := str(a["desc"])
		if a.has("perk"):
			var keys := []
			for key in a["perk"].keys():
				keys.append(str(key))
			desc += " (perk: " + ", ".join(keys) + ")"
		var tag := "locked"
		if on:
			tag = "earned"
		var col := OFF_COL
		if on:
			col = ON_COL
		UI._row(box, str(a["name"]) + " — " + desc + " [" + tag + "]", col)

static func fill_gallery(box: VBoxContainer) -> void:
	UI._row(box, "ENDINGS GALLERY", GOLD)
	var res_names := {}
	for r in DATA.story["resolutions"]:
		res_names[str(r["id"])] = str(r["name"])
	var found := 0
	for res in res_names.keys():
		for sign in ["g", "b"]:
			var key := str(res) + "_" + str(sign)
			var kind_label := "grim ending"
			if sign == "g":
				kind_label = "kind ending"
			if Ach.seen.has(key):
				found += 1
				UI._row(box, str(res_names[res]) + " — " + kind_label + ": discovered", ON_COL)
			else:
				UI._row(box, str(res_names[res]) + " — ??? (" + kind_label + ")", DIM)
	UI._row(box, "Discovered " + str(found) + " of " + str(res_names.size() * 2) + " endings. Endings record how you finished a run and the karma you carried.", DIM)

static func fill_modes(box: VBoxContainer) -> void:
	UI._row(box, "JOURNEYS", GOLD)
	for md in Ach.MODES:
		var mid := str(md["id"])
		var locked: Variant = mode_locked(mid)
		UI._row(box, str(md["name"]) + " — " + str(md["desc"]), DIM)
		if locked == null:
			UI._row(box, str(md["name"]) + " is open.", ON_COL)
		else:
			var ad: Variant = Ach.ach_def(str(locked))
			var ach_name := str(locked)
			if ad != null:
				ach_name = str(ad["name"])
			UI._row(box, str(md["name"]) + " is locked: " + Ach.mode_lock_txt(mid), WARN_COL)
			UI._row(box, "Unlocked by feat: " + ach_name, DIM)

static func fill_origins(box: VBoxContainer) -> void:
	var un := Ach.unlock_list()
	if un.is_empty():
		return
	UI._row(box, "Unlocked origins: " + ", ".join(un), ON_COL)
