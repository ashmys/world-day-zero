class_name Store
extends RefCounted

const SAVE_VERSION: int = 4

static func save_path(slot: String) -> String:
	return "user://saves/slot_" + slot + ".json"

static func list_slots() -> Array:
	var out := []
	var dir := DirAccess.open("user://saves")
	if dir == null:
		DirAccess.make_dir_recursive_absolute("user://saves")
		return out
	dir.list_dir_begin()
	var fname := dir.get_next()
	while fname != "":
		if fname.begins_with("slot_") and fname.ends_with(".json"):
			out.append(fname.trim_prefix("slot_").trim_suffix(".json"))
		fname = dir.get_next()
	out.sort()
	return out

static func auto_save() -> void:
	if STATE.state == null:
		return
	save_to("auto")

static func save_to(slot: String) -> bool:
	if STATE.state == null:
		return false
	DirAccess.make_dir_recursive_absolute("user://saves")
	var payload := {
		"v": SAVE_VERSION,
		"when": Time.get_unix_time_from_system(),
		"S": STATE.state,
		"W": pack_world(),
		"uid": STATE.uid_n,
		"ach": Ach.ach_snapshot(),
	}
	var txt := JSON.stringify(payload)
	if bool(SET.getv("enc_saves")):
		txt = "ENC1" + Marshalls.utf8_to_base64(txt)
	var f := FileAccess.open(save_path(slot), FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(txt)
	f.close()
	return true

static func delete_save(slot: String) -> void:
	DirAccess.remove_absolute(save_path(slot))

static func load_from(slot: String) -> bool:
	if not FileAccess.file_exists(save_path(slot)):
		return false
	var txt := FileAccess.get_file_as_string(save_path(slot))
	if txt.begins_with("ENC1"):
		txt = Marshalls.base64_to_utf8(txt.substr(4))
	var payload = JSON.parse_string(txt)
	if payload == null or not payload.has(&"S"):
		return false
	STATE.state = payload[&"S"]
	STATE.uid_n = int(payload.get(&"uid", 1))
	Ach.ach_merge(payload.get(&"ach", {}))
	STATE.rng.set_seed(str(STATE.state[&"seed_text"]))
	WorldGen.set_base_seed(int(STATE.state[&"seed_base"]))
	unpack_world(payload[&"W"])
	Turn.reset_sched()
	WORLD.fov()
	WORLD.ensure_chunks()
	return true

static func rle_pack(arr: PackedByteArray) -> String:
	var parts := PackedStringArray()
	var cur := 0
	var count := 0
	if arr.size() > 0:
		cur = arr[0]
	for idx in range(arr.size()):
		if arr[idx] == cur and count < 99999:
			count += 1
		else:
			var tag := "a"
			if cur == 1:
				tag = "b"
			parts.append(tag + str(count))
			cur = arr[idx]
			count = 1
	var tail := "a"
	if cur == 1:
		tail = "b"
	parts.append(tail + str(count))
	return "".join(parts)

static func rle_unpack(text: String, len_v: int) -> PackedByteArray:
	var out := PackedByteArray()
	out.resize(len_v)
	var idx := 0
	var count := 0
	while count < text.length() and idx < len_v:
		var bit := 0
		if text[count] == "b":
			bit = 1
		count += 1
		var num := ""
		while count < text.length() and text[count] >= "0" and text[count] <= "9":
			num += text[count]
			count += 1
		var n := 0
		if num != "":
			n = int(num)
		for c3 in range(n):
			if idx >= len_v:
				break
			out[idx] = bit
			idx += 1
	return out

static func pack_world() -> Dictionary:
	var arr := []
	for key in WORLD.world[&"chunks"].keys():
		var chunk: Dictionary = WORLD.world[&"chunks"][key]
		var visited_v := 0
		if chunk.get(&"visited", 0):
			visited_v = 1
		arr.append({
			"k": key,
			"v": visited_v,
			"s": rle_pack(chunk[&"seen"]),
			"t": chunk[&"t"],
		})
	arr = arr.slice(0, mini(arr.size(), 240))
	return {
		"z": int(WORLD.world.get(&"z", 0)),
		"pois": WORLD.world[&"pois"],
		"towns": WORLD.world[&"towns"],
		"mobs": WORLD.world[&"mobs"],
		"npcs": WORLD.world[&"npcs"],
		"ground": WORLD.world[&"ground"],
		"obj_hp": WORLD.world[&"obj_hp"],
		"chunks": arr,
		"layers": {},
	}

static func unpack_world(packed: Dictionary) -> void:
	WORLD.fresh_world()
	WORLD.world[&"z"] = int(packed.get(&"z", 0))
	WORLD.world[&"pois"] = packed.get(&"pois", [])
	WORLD.world[&"towns"] = packed.get(&"towns", [])
	WORLD.world[&"mobs"] = packed.get(&"mobs", [])
	WORLD.world[&"npcs"] = packed.get(&"npcs", [])
	WORLD.world[&"ground"] = packed.get(&"ground", [])
	WORLD.world[&"obj_hp"] = packed.get(&"obj_hp", {})
	for rec in packed.get(&"chunks", []):
		var parts: PackedStringArray = str(rec[&"k"]).split(",")
		var cx := int(parts[0])
		var cy := int(parts[1])
		var chunk := {
			"cx": cx, "cy": cy, "t": str(rec[&"t"]), "seen": rle_unpack(str(rec[&"s"]), DATA.CS * DATA.CS),
			"visited": int(rec.get(&"v", 0)), "pop": 1, "towns": [], "mobs": [], "npcs": [], "ground": [], "seen_n": 0,
		}
		for v in chunk[&"seen"]:
			if v == 1:
				chunk[&"seen_n"] = int(chunk[&"seen_n"]) + 1
		WORLD.world[&"chunks"][str(rec[&"k"])] = chunk
	WORLD.world[&"ix_dirty"] = true
	WORLD.obj_at_bump()
	WORLD.chunks_cache_clear()

static func set_checkpoint() -> void:
	if STATE.state == null:
		return
	STATE.state[&"checkpoint"] = {"S": Rng.clone(STATE.state), "W": null}

static func restore_checkpoint() -> void:
	var cp: Variant = STATE.state.get(&"checkpoint", null)
	if cp == null or cp.get(&"S", null) == null:
		respawn_fallback()
		return
	STATE.state = Rng.clone(cp[&"S"])
	STATE.state[&"dying"] = 0
	STATE.state[&"phase"] = "play"
	STATE.rng.set_seed(str(STATE.state[&"seed_text"]))
	WorldGen.set_base_seed(int(STATE.state[&"seed_base"]))
	unpack_world(pack_world())
	Turn.reset_sched()
	WORLD.fov()
	WORLD.ensure_chunks()
	auto_save()

static func respawn_fallback() -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	h[&"hp"] = int(derived[&"hp_max"])
	h[&"mp"] = int(derived[&"mp_max"])
	h[&"stam"] = int(derived[&"stam_max"])
	h[&"feed"] = 80.0
	h[&"hydr"] = 80.0
	h[&"poison"] = null
	h[&"buff"] = {}
	var t = WORLD.nearest_town()
	if t != null:
		h[&"pos"] = {"x": int(t[&"x"]), "y": int(t[&"y"]), "z": 0}
	WORLD.swap_world_layer(0)
	STATE.state[&"dying"] = 0
	STATE.state[&"phase"] = "play"
	Turn.reset_sched()
	WORLD.fov()
	auto_save()

static func start_run(obj: Dictionary) -> void:
	Turn.reset_sched()
	STATE.new_state(obj)
	Ach.note_run_start()
	WorldGen.set_base_seed(int(STATE.state[&"seed_base"]))
	var md: Variant = null
	for m in [
		{"id": "easy", "mob": 0.8, "need": 0.7},
		{"id": "normal", "mob": 0.0, "need": 0.0},
		{"id": "hard", "mob": 1.35, "loot": 1.2, "need": 1.3},
		{"id": "nightmare", "mob": 1.8, "loot": 0.9, "need": 1.6, "pd": true},
		{"id": "roleplay", "mob": 1.0},
	]:
		if m[&"id"] == str(STATE.state[&"mode"]):
			md = m
	if str(STATE.state[&"mode"]) == "nightmare":
		STATE.state[&"permadeath"] = true
	if md != null:
		if float(md.get(&"mob", 0)) > 0.0:
			STATE.state[&"dials"][&"mob"] = snappedf(float(STATE.state[&"dials"][&"mob"]) * float(md[&"mob"]), 0.01)
		if md.has(&"loot"):
			STATE.state[&"dials"][&"loot"] = snappedf(float(STATE.state[&"dials"][&"loot"]) * float(md[&"loot"]), 0.01)
		if md.has(&"need"):
			STATE.state[&"dials"][&"need"] = snappedf(float(STATE.state[&"dials"].get(&"need", 1.0)) * float(md[&"need"]), 0.01)
	if str(STATE.state[&"mode"]) == "roleplay":
		STATE.state[&"roleplay"] = 1
	STATE.state[&"flavor_key"] = STATE.flavor_key()
	Quests.gen_story()
	STATE.state[&"hero"] = Hero.gen_hero(
		str(obj.get(&"origin", "reborn")),
		str(obj.get(&"cls", "sword")),
		str(obj.get(&"race", "human")),
		obj.get(&"ex", {})
	)
	Plan.plan_world()
	STATE.state[&"lore"] = Quests.gen_lore()
	place_hero()
	Combat.init_relations()
	LOG.clear_all()
	LOG.log_line("Run started. World: " + str(STATE.state[&"world"][&"name"]) + ". Seed: " + str(STATE.state[&"seed_text"]) + ".", "sys")
	if STATE.state.get(&"wild_spawn", 0):
		LOG.log_line("You wake in the wilds, far from any town. The nearest settlement lies somewhere ahead.", "sys")
	set_checkpoint()
	auto_save()
	WORLD.fov()
	STATE.state_changed.emit()

static func place_hero() -> void:
	var h = STATE.hero()
	var t0 := Towns.town_pos(0, 0)
	var wild: bool = (not STATE.state.get(&"spawn_town", true)) and WorldGen.cell_hash(0, 0, 917) < 0.45
	var anchor := {"x": int(t0[&"x"]), "y": int(t0[&"y"])}
	if wild:
		var ha := WorldGen.cell_hash(0, 0, 919) * PI * 2.0
		var hr := 60.0 + WorldGen.cell_hash(0, 0, 921) * 110.0
		anchor = wild_spot_near(int(t0[&"x"]) + int(round(cos(ha) * hr)), int(t0[&"y"]) + int(round(sin(ha) * hr)))
	h[&"pos"] = {"x": int(anchor[&"x"]), "y": int(anchor[&"y"]), "z": 0}
	WORLD.ensure_chunks(true)
	var tmp_t = {"x": int(t0[&"x"]), "y": int(t0[&"y"])}
	if wild:
		tmp_t = anchor
	elif WORLD.world[&"towns"].size() > 0:
		tmp_t = WORLD.world[&"towns"][0]
	if not wild:
		STATE.state[&"seen_towns"].append(str(tmp_t.get(&"name", "town")))
	else:
		STATE.state[&"wild_spawn"] = 1
	var spot: Variant = null
	for count in range(4):
		if spot != null:
			break
		for dy in range(-count, count + 1):
			for dx in range(-count, count + 1):
				if spot != null:
					break
				var wx: int = int(tmp_t[&"x"]) + dx
				var wy: int = int(tmp_t[&"y"]) + dy
				if WORLD.passable(wx, wy) and WORLD.mob_at(wx, wy) == null and WORLD.npc_at(wx, wy) == null:
					spot = {"x": wx, "y": wy}
	if spot != null:
		h[&"pos"] = {"x": int(spot[&"x"]), "y": int(spot[&"y"]), "z": 0}
	WORLD.fov()

static func wild_spot_near(bx: int, by: int) -> Dictionary:
	for count in range(200):
		var jx := int(round((WorldGen.cell_hash(bx, by, 930 + count) * 2.0 - 1.0) * 30.0))
		var jy := int(round((WorldGen.cell_hash(bx, by, 1230 + count) * 2.0 - 1.0) * 30.0))
		var cx := bx + jx
		var cy := by + jy
		if not wild_open(cx, cy):
			continue
		if WORLD.town_edge_dist(cx, cy) < 5.0:
			continue
		if WorldGen.river_char(cx, cy, "g") != "":
			continue
		return {"x": cx, "y": cy}
	return {"x": bx, "y": by}

static func wild_open(wx: int, wy: int) -> bool:
	if not WorldGen.land_at(wx, wy):
		return false
	var open_n := 0
	for ny in range(-1, 2):
		for nx in range(-1, 2):
			if nx == 0 and ny == 0:
				continue
			var e := WorldGen.elev(wx + nx, wy + ny)
			if e > 0.36 and e < 0.8:
				open_n += 1
	return open_n >= 4
