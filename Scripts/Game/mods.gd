class_name Mods
extends RefCounted

const CFG_PATH: String = "user://mods.cfg"
const FALLBACK_FOLDERS: Array = ["starter"]
const BUILTIN_IDS: Array = ["file_starter", "file_starter_structures"]
const WHERES: Array = ["wild", "coast", "forest", "hills", "snow", "sand", "ash", "marsh"]
const ITEM_KINDS: Array = ["weapon", "armor", "trinket", "use"]
const MAX_PLACED: int = 40

static var modlist: Array = []

static func load_mods() -> void:
	modlist = []
	var cfg := ConfigFile.new()
	if cfg.load(CFG_PATH) == OK:
		var saved: Variant = cfg.get_value("mods", "list", [])
		if saved is Array:
			for rec in saved:
				if rec is Dictionary and str(rec.get("id", "")) != "":
					modlist.append(normalize_rec(rec))
	for wx in modlist:
		if BUILTIN_IDS.has(str(wx["id"])):
			wx["builtin"] = true
			wx["on"] = true
	load_folders()

static func normalize_rec(rec: Dictionary) -> Dictionary:
	return {
		"id": str(rec.get("id", "")),
		"name": str(rec.get("name", "")),
		"on": bool(rec.get("on", true)),
		"data": rec.get("data", {}),
		"src": str(rec.get("src", "user")),
		"builtin": bool(rec.get("builtin", false)),
	}

static func save_mods() -> void:
	var out: Array = []
	for wx in modlist:
		var rec := {
			"id": str(wx["id"]), "name": str(wx["name"]), "on": bool(wx["on"]),
			"src": str(wx["src"]), "builtin": bool(wx["builtin"]),
		}
		if str(wx["src"]) == "user":
			rec["data"] = wx["data"]
		out.append(rec)
	var cfg := ConfigFile.new()
	cfg.set_value("mods", "list", out)
	cfg.save(CFG_PATH)

static func load_folders() -> void:
	var names: Array = []
	var parsed: Variant = Vfs.read_json("res://mods/mods.json")
	if parsed is Array:
		names = parsed
	elif parsed is Dictionary and parsed.has("mods") and parsed["mods"] is Array:
		names = parsed["mods"]
	if names.is_empty():
		names = FALLBACK_FOLDERS
	for nm in names:
		if nm is String:
			fetch_folder(str(nm))

static func fetch_folder(folder_name: String) -> void:
	var data: Variant = Vfs.read_json("res://mods/" + folder_name + "/mod.json")
	if data == null or not data is Dictionary:
		return
	register(folder_name, data, FALLBACK_FOLDERS.has(folder_name))

static func register(folder_name: String, data: Dictionary, builtin: bool) -> bool:
	if folder_name.is_empty():
		return false
	var errs := validate(data)
	if errs.size() > 0:
		return false
	var mod_id := "file_" + folder_name
	var nm := folder_name
	if str(data.get("name", "")) != "":
		nm = str(data["name"])
	var existing: Variant = find(mod_id)
	if existing != null:
		existing["name"] = nm
		existing["data"] = data
		existing["src"] = "folder"
		existing["builtin"] = builtin
		if builtin:
			existing["on"] = true
		return true
	modlist.append({"id": mod_id, "name": nm, "on": true, "data": data, "src": "folder", "builtin": builtin})
	return true

static func find(id: String) -> Variant:
	for wx in modlist:
		if str(wx["id"]) == id:
			return wx
	return null

static func user_list() -> Array:
	var out: Array = []
	for wx in modlist:
		if not bool(wx["builtin"]):
			out.append(wx)
	return out

static func toggle(id: String) -> void:
	var wx: Variant = find(id)
	if wx == null:
		return
	wx["on"] = not bool(wx["on"])
	save_mods()

static func remove(id: String) -> void:
	for wx in modlist.duplicate():
		if str(wx["id"]) == id:
			modlist.erase(wx)
	save_mods()

static func add(name: String, data: Dictionary) -> Array:
	var errs := validate(data)
	if errs.size() > 0:
		return errs
	var nm := name
	if nm == "":
		nm = "Unnamed Mod"
		if str(data.get("name", "")) != "":
			nm = str(data["name"])
	var mod_id := "mod_" + str(Rng.hash_str(nm))
	var existing: Variant = find(mod_id)
	if existing != null:
		existing["name"] = nm
		existing["data"] = data
		save_mods()
		Ach.ach_earn("mod1")
		return []
	modlist.append({"id": mod_id, "name": nm, "on": true, "data": data, "src": "user", "builtin": false})
	save_mods()
	Ach.ach_earn("mod1")
	return []

static func _is_num(v: Variant) -> bool:
	return v is float or v is int

static func validate(data: Variant) -> Array:
	var errs: Array = []
	if data == null or not data is Dictionary:
		errs.append("mod must be an object")
		return errs
	if data.has("enemies"):
		if not data["enemies"] is Array:
			errs.append("enemies must be an array")
		else:
			for idx in range((data["enemies"] as Array).size()):
				var ev: Variant = data["enemies"][idx]
				if ev == null or not ev is Dictionary or not ev.has("name"):
					errs.append("enemies[" + str(idx) + "] needs name")
				else:
					if not _is_num(ev.get("danger", null)) or float(ev["danger"]) == 0.0:
						errs.append("enemies[" + str(idx) + "].danger must be a number")
					if not _is_num(ev.get("hp", null)) or float(ev["hp"]) == 0.0:
						errs.append("enemies[" + str(idx) + "].hp must be a number")
					if not _is_num(ev.get("atk", null)) or float(ev["atk"]) == 0.0:
						errs.append("enemies[" + str(idx) + "].atk must be a number")
	if data.has("items"):
		if not data["items"] is Array:
			errs.append("items must be an array")
		else:
			for idx in range((data["items"] as Array).size()):
				var ev: Variant = data["items"][idx]
				if ev == null or not ev is Dictionary or not ev.has("name"):
					errs.append("items[" + str(idx) + "] needs name")
				if ev == null or not ev is Dictionary or not ITEM_KINDS.has(str(ev.get("kind", ""))):
					errs.append("items[" + str(idx) + "].kind must be weapon/armor/trinket/use")
	if data.has("classes"):
		if not data["classes"] is Array:
			errs.append("classes must be an array")
		else:
			for idx in range((data["classes"] as Array).size()):
				var ev: Variant = data["classes"][idx]
				if ev == null or not ev is Dictionary or not ev.has("name") or ev.get("mods", null) == null:
					errs.append("classes[" + str(idx) + "] needs name and mods")
	if data.has("origins"):
		if not data["origins"] is Array:
			errs.append("origins must be an array")
		else:
			for idx in range((data["origins"] as Array).size()):
				var ev: Variant = data["origins"][idx]
				if ev == null or not ev is Dictionary or not ev.has("name") or not ev.has("txt"):
					errs.append("origins[" + str(idx) + "] needs name and txt")
	if data.has("races"):
		if not data["races"] is Array:
			errs.append("races must be an array")
		else:
			for idx in range((data["races"] as Array).size()):
				var ev: Variant = data["races"][idx]
				if ev == null or not ev is Dictionary or not ev.has("id") or not ev.has("name"):
					errs.append("races[" + str(idx) + "] needs id and name")
	if data.has("biomes"):
		if not data["biomes"] is Array:
			errs.append("biomes must be an array")
		else:
			for idx in range((data["biomes"] as Array).size()):
				var ev: Variant = data["biomes"][idx]
				if ev == null or not ev is Dictionary or not ev.has("name"):
					errs.append("biomes[" + str(idx) + "] needs name")
				elif str(ev.get("flav", "")) != "fan" and str(ev.get("flav", "")) != "grim" and str(ev.get("flav", "")) != "sys":
					errs.append("biomes[" + str(idx) + "].flav must be fan/grim/sys")
	if data.has("events"):
		if not data["events"] is Array:
			errs.append("events must be an array")
		else:
			for idx in range((data["events"] as Array).size()):
				var ev: Variant = data["events"][idx]
				var opts_ok := false
				if ev is Dictionary and ev.get("opts", null) is Array:
					opts_ok = not (ev["opts"] as Array).is_empty()
				if ev == null or not ev is Dictionary or str(ev.get("txt", "")) == "" or not opts_ok:
					errs.append("events[" + str(idx) + "] needs txt and opts array")
	if data.has("names"):
		if not data["names"] is Dictionary:
			errs.append("names must be an object")
	if data.has("structures"):
		if not data["structures"] is Array:
			errs.append("structures must be an array")
		else:
			for idx in range((data["structures"] as Array).size()):
				validate_structure(data["structures"][idx], idx, errs)
	return errs

static func validate_structure(ev: Variant, idx: int, errs: Array) -> void:
	if ev == null or not ev is Dictionary or not ev.has("name"):
		errs.append("structures[" + str(idx) + "] needs name")
	if ev == null or not ev is Dictionary:
		return
	var rows: Variant = ev.get("rows", null)
	if rows == null or not rows is Array or (rows as Array).is_empty():
		errs.append("structures[" + str(idx) + "] needs rows (array of strings)")
		return
	for ry in range((rows as Array).size()):
		if not rows[ry] is String:
			errs.append("structures[" + str(idx) + "].rows[" + str(ry) + "] must be a string")
	var pal: Variant = ev.get("pal", null)
	if pal != null:
		if not pal is Dictionary:
			errs.append("structures[" + str(idx) + "].pal must be an object")
		else:
			for sym in (pal as Dictionary).keys():
				var ch: Variant = pal[sym]
				if ch == null or str(ch) == "":
					continue
				if not DATA.tile_idx.has(str(ch)):
					errs.append("structures[" + str(idx) + "].pal." + str(sym) + " maps to unknown tile '" + str(ch) + "'")
	var sp: Variant = ev.get("spawn", null)
	if sp != null:
		if not sp is Dictionary:
			errs.append("structures[" + str(idx) + "].spawn must be an object")
		else:
			if sp.get("chance", null) != null:
				if not _is_num(sp["chance"]) or float(sp["chance"]) <= 0.0 or float(sp["chance"]) > 0.5:
					errs.append("structures[" + str(idx) + "].spawn.chance must be 0 < n <= 0.5")
			if sp.get("where", null) != null:
				if not WHERES.has(str(sp["where"])):
					errs.append("structures[" + str(idx) + "].spawn.where must be " + "/".join(WHERES))
			if sp.get("loot", null) != null:
				if not _is_num(sp["loot"]) or float(sp["loot"]) < 1.0 or float(sp["loot"]) > 6.0:
					errs.append("structures[" + str(idx) + "].spawn.loot must be 1..6")

static func structure_defs() -> Array:
	var out: Array = []
	for wx in modlist:
		if not bool(wx["on"]):
			continue
		var data: Variant = wx["data"]
		if data is Dictionary and data.get("structures", null) is Array:
			for sd in data["structures"]:
				out.append(sd)
	return out

static func structure_def(sid: int) -> Variant:
	var defs := structure_defs()
	if sid < 0 or sid >= defs.size():
		return null
	return defs[sid]

static func struct_width(sd: Dictionary) -> int:
	var wide := 0
	for row in sd.get("rows", []):
		if row is String and row.length() > wide:
			wide = row.length()
	return wide

static func struct_height(sd: Dictionary) -> int:
	var rows: Variant = sd.get("rows", [])
	if rows is Array:
		return (rows as Array).size()
	return 0

static func where_ok(where: String, wx: int, wy: int) -> bool:
	if not WorldGen.land_at(wx, wy):
		return false
	if where == "wild":
		return true
	var ch := WorldGen.terrain_char_at(wx, wy)
	if where == "coast":
		for dy in range(-3, 4, 2):
			for dx in range(-3, 4, 2):
				var ch2 := WorldGen.terrain_char_at(wx + dx, wy + dy)
				if ch2 == "o" or ch2 == "w":
					return true
		return false
	if where == "forest":
		return ch == "f"
	if where == "hills":
		return ch == "h"
	if where == "snow":
		return ch == "n"
	if where == "sand":
		return ch == "s"
	if where == "ash":
		return ch == "a"
	if where == "marsh":
		return ch == "m"
	return true

static func plan_structures() -> void:
	if STATE.state == null:
		return
	var defs := structure_defs()
	var span := Plan.world_span()
	for sidx in range(defs.size()):
		plan_one(defs[sidx], sidx, span)

static func plan_one(sd: Dictionary, sidx: int, span: int) -> void:
	var chance := 0.05
	var where := "wild"
	var sp: Variant = sd.get("spawn", null)
	if sp != null and sp is Dictionary:
		if sp.get("chance", null) != null:
			chance = clampf(float(sp["chance"]), 0.005, 0.5)
		if sp.get("where", null) != null:
			where = str(sp["where"])
	var srad := maxi(2, int(round(float(span) / float(DATA.TSEC))))
	var placed := 0
	for sy2 in range(-srad, srad + 1):
		for sx2 in range(-srad, srad + 1):
			if placed >= MAX_PLACED:
				return
			if WorldGen.cell_hash(sx2 * 5 + sidx, sy2 * 9 - sidx, 311 + sidx) >= chance:
				continue
			var bx: int = sx2 * DATA.TSEC + 64 + int(WorldGen.cell_hash(sx2, sy2, 321 + sidx) * 60.0) - 30
			var by: int = sy2 * DATA.TSEC + 64 + int(WorldGen.cell_hash(sx2, sy2, 331 + sidx) * 60.0) - 30
			if not where_ok(where, bx, by):
				continue
			if WORLD.town_edge_dist(bx, by) < 8.0:
				continue
			var dup := false
			for p in WORLD.world["pois"]:
				if str(p.get("k", "")) == "modstruct" and int(p.get("sid", -1)) == sidx and Rng.dist(int(p["x"]), int(p["y"]), bx, by) < 34:
					dup = true
			if dup:
				continue
			var nm := "Strange Structure"
			if str(sd.get("name", "")) != "":
				nm = str(sd["name"])
			WORLD.world["pois"].append({"k": "modstruct", "sid": sidx, "x": bx, "y": by, "name": nm})
			placed += 1

static func ground_at_coords(wx: int, wy: int) -> bool:
	if WORLD.world == null:
		return false
	for g in WORLD.world["ground"]:
		if int(g["x"]) == wx and int(g["y"]) == wy:
			return true
	return false

static func stamp_structure(chunk: Dictionary, sd: Dictionary, ox: int, oy: int) -> void:
	var pal: Dictionary = {}
	if sd.get("pal", null) is Dictionary:
		pal = sd["pal"]
	var rows: Variant = sd.get("rows", [])
	if rows == null or not rows is Array:
		return
	var tier := 1
	var sp: Variant = sd.get("spawn", null)
	if sp != null and sp is Dictionary and sp.get("loot", null) != null:
		tier = clampi(int(round(float(sp["loot"]))), 1, 6)
	var x0: int = int(chunk["cx"]) * DATA.CS
	var y0: int = int(chunk["cy"]) * DATA.CS
	for ry in range((rows as Array).size()):
		if not rows[ry] is String:
			continue
		var row: String = rows[ry]
		var wy: int = oy + ry
		if wy < y0 or wy >= y0 + DATA.CS:
			continue
		for rx in range(row.length()):
			var wx: int = ox + rx
			if wx < x0 or wx >= x0 + DATA.CS:
				continue
			var sym := row.substr(rx, 1)
			if sym == "$":
				WorldStore.set_chunk_tile(chunk, wx, wy, "F")
				if not ground_at_coords(wx, wy):
					WORLD.world["ground"].append({"kind": "chest", "x": wx, "y": wy, "it": Items.gen_item(tier, "")})
				continue
			var ch: Variant = pal.get(sym, null)
			if ch == null or str(ch) == "":
				continue
			if not DATA.tile_idx.has(str(ch)):
				continue
			WorldStore.set_chunk_tile(chunk, wx, wy, str(ch))

static func chunk_stamp(chunk: Dictionary) -> void:
	var x0: int = int(chunk["cx"]) * DATA.CS
	var y0: int = int(chunk["cy"]) * DATA.CS
	for p in WORLD.world["pois"]:
		if str(p.get("k", "")) != "modstruct":
			continue
		var sd: Variant = structure_def(int(p.get("sid", -1)))
		if sd == null:
			continue
		var stw := struct_width(sd)
		var sth := struct_height(sd)
		if int(p["x"]) + stw < x0 or int(p["x"]) >= x0 + DATA.CS:
			continue
		if int(p["y"]) + sth < y0 or int(p["y"]) >= y0 + DATA.CS:
			continue
		stamp_structure(chunk, sd, int(p["x"]), int(p["y"]))

static func maybe_spawn(chunk: Dictionary, x: int, y: int) -> void:
	if STATE.state == null:
		return
	for p in WORLD.world["pois"]:
		if str(p.get("k", "")) != "modstruct":
			continue
		if int(p["x"]) != x or int(p["y"]) != y:
			continue
		var sd: Variant = structure_def(int(p.get("sid", -1)))
		if sd == null:
			continue
		stamp_structure(chunk, sd, x, y)

static func place_at(sd: Dictionary, wx: int, wy: int) -> bool:
	if STATE.state == null:
		return false
	var errs := validate({"structures": [sd]})
	if errs.size() > 0:
		LOG.notify("Structure invalid: " + str(errs[0]))
		return false
	var tn := WORLD.town_at(wx, wy)
	if tn != "":
		LOG.notify("Cannot stamp inside " + tn + ".")
		return false
	if not WorldGen.land_at(wx, wy):
		LOG.notify("That spot is not dry land.")
		return false
	var stw := struct_width(sd)
	var sth := struct_height(sd)
	if stw <= 0 or sth <= 0:
		LOG.notify("Structure has no rows.")
		return false
	var cx0 := WorldStore.chunk_of_x(wx)
	var cy0 := WorldStore.chunk_of_x(wy)
	var cx1 := WorldStore.chunk_of_x(wx + stw - 1)
	var cy1 := WorldStore.chunk_of_x(wy + sth - 1)
	var stamped := false
	for cy in range(cy0, cy1 + 1):
		for cx in range(cx0, cx1 + 1):
			var chunk: Variant = WORLD.get_chunk(cx, cy)
			if chunk == null:
				continue
			stamp_structure(chunk, sd, wx, wy)
			stamped = true
			WORLD.tiles_dirty_sig.emit(cx * DATA.CS, cy * DATA.CS)
	WORLD.obj_at_bump()
	if stamped:
		LOG.log_line("Stamped structure '" + str(sd.get("name", "structure")) + "' at " + str(wx) + "," + str(wy) + ".", "good")
	else:
		LOG.notify("Nothing stamped.")
	return stamped

static func count_modstruct() -> int:
	var n := 0
	if STATE.state == null:
		return n
	for p in WORLD.world["pois"]:
		if str(p.get("k", "")) == "modstruct":
			n += 1
	return n
