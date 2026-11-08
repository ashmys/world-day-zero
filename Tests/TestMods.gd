extends Node

var failures: int = 0

func check(cond: bool, label: String) -> void:
	if cond:
		print("PASS: " + label)
	else:
		failures += 1
		print("FAIL: " + label)

func _ready() -> void:
	await get_tree().process_frame
	print("=== MODS TEST START ===")
	Mods.load_mods()
	for wx in Mods.user_list().duplicate():
		Mods.remove(str(wx["id"]))
	var starter: Variant = Mods.find("file_starter")
	check(starter != null, "starter mod registered from res://mods")
	if starter != null:
		check(bool(starter["builtin"]), "starter is builtin")
		check(bool(starter["on"]), "starter enabled")
		check(str(starter["src"]) == "folder", "starter src is folder")
	var defs := Mods.structure_defs()
	check(defs.size() == 2, "starter structures registered: " + str(defs.size()))
	var w_def: Variant = null
	for sd in defs:
		if str(sd.get("name", "")) == "Old Watchtower":
			w_def = sd
	check(w_def != null, "Old Watchtower def found")
	if w_def != null:
		check(Mods.struct_width(w_def) == 4 and Mods.struct_height(w_def) == 5, "watchtower footprint 4x5")
		var sp: Variant = w_def["spawn"]
		check(str(sp["where"]) == "wild" and absf(float(sp["chance"]) - 0.04) < 0.0001, "watchtower spawn wild 0.04")
		check(int(sp["loot"]) == 2, "watchtower loot tier 2")
	var bad_pal := Mods.validate({"structures": [{"name": "Bad", "rows": ["zz"], "pal": {"z": "G"}}]})
	check(bad_pal.size() > 0, "unknown pal tile rejected")
	var bad_where := Mods.validate({"structures": [{"name": "Bad", "rows": ["bb"], "spawn": {"where": "lava"}}]})
	check(bad_where.size() > 0, "bad spawn.where rejected")
	var bad_chance := Mods.validate({"structures": [{"name": "Bad", "rows": ["bb"], "spawn": {"chance": 0.9}}]})
	check(bad_chance.size() > 0, "chance above 0.5 rejected")
	var bad_rows := Mods.validate({"structures": [{"name": "Bad", "rows": ["bb", 5]}]})
	check(bad_rows.size() > 0, "non-string row rejected")
	var good := Mods.validate({"structures": [{"name": "Ok", "rows": ["b$"], "pal": {"b": "b"}, "spawn": {"where": "wild", "chance": 0.05, "loot": 2}}]})
	check(good.is_empty(), "valid structure accepted")
	Mods.toggle("file_starter")
	check(Mods.structure_defs().is_empty(), "toggle off removes structures")
	Mods.toggle("file_starter")
	check(Mods.structure_defs().size() == 2, "toggle on restores structures")
	for wx in Mods.user_list().duplicate():
		Mods.remove(str(wx["id"]))
	var add_errs := Mods.add("Test Pack", {"name": "Test Pack", "structures": [{"name": "Hut", "rows": ["bFb", "bDb"], "pal": {"b": "b", "F": "F", "D": "D"}, "spawn": {"where": "wild", "chance": 0.5, "loot": 1}}]})
	check(add_errs.is_empty(), "user mod added")
	check(Mods.user_list().size() == 1, "user mod listed")
	check(Mods.structure_defs().size() == 3, "user structure merged: " + str(Mods.structure_defs().size()))
	Mods.save_mods()
	Mods.load_mods()
	check(Mods.user_list().size() == 1, "user mod persists in user://mods.cfg")
	var starter2: Variant = Mods.find("file_starter")
	check(starter2 != null and bool(starter2["on"]), "builtin stays on after reload")
	check(Mods.structure_defs().size() == 3, "structures restored after reload")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "mods-seed-1"})
	check(STATE.state != null, "state created")
	Mods.plan_structures()
	var ms := Mods.count_modstruct()
	print("INFO: modstruct pois planned: " + str(ms))
	check(ms <= 40 * Mods.structure_defs().size(), "placement respects per-mod cap")
	var spots_valid := true
	for p in WORLD.world["pois"]:
		if str(p.get("k", "")) != "modstruct":
			continue
		if not WorldGen.land_at(int(p["x"]), int(p["y"])):
			spots_valid = false
		if WORLD.town_edge_dist(int(p["x"]), int(p["y"])) < 8.0:
			spots_valid = false
	check(spots_valid, "planned modstruct spots are land away from towns")
	var h = STATE.hero()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	var chunk: Variant = WORLD.get_chunk(WorldStore.chunk_of_x(hx), WorldStore.chunk_of_x(hy))
	check(chunk != null, "hero chunk ready")
	var cx0: int = int(chunk["cx"]) * DATA.CS
	var cy0: int = int(chunk["cy"]) * DATA.CS
	var ground_before: int = (WORLD.world["ground"] as Array).size()
	var hut := {"name": "Test Hut", "rows": ["bFb", "bDb"], "pal": {"b": "b", "F": "F", "D": "D"}, "spawn": {"where": "wild", "chance": 0.05, "loot": 1}}
	Mods.stamp_structure(chunk, hut, cx0 + 4, cy0 + 4)
	check(str(WORLD.tile_at(cx0 + 4, cy0 + 4)) == "b", "stamp places wall")
	check(str(WORLD.tile_at(cx0 + 5, cy0 + 4)) == "F", "stamp places floor")
	check(str(WORLD.tile_at(cx0 + 5, cy0 + 5)) == "D", "stamp places door")
	check((WORLD.world["ground"] as Array).size() == ground_before, "no chest without $ cell")
	var vault := {"name": "Test Vault", "rows": ["F$"], "pal": {"F": "F"}, "spawn": {"where": "wild", "chance": 0.05, "loot": 3}}
	var vx := cx0 + 10
	var vy := cy0 + 10
	while Mods.ground_at_coords(vx, vy) or Mods.ground_at_coords(vx + 1, vy):
		vx += 1
	Mods.stamp_structure(chunk, vault, vx, vy)
	check(str(WORLD.tile_at(vx + 1, vy)) == "F", "$ cell becomes floor")
	check((WORLD.world["ground"] as Array).size() == ground_before + 1, "chest added for $ cell")
	var chest: Variant = null
	for g in WORLD.world["ground"]:
		if int(g["x"]) == vx + 1 and int(g["y"]) == vy and str(g["kind"]) == "chest":
			chest = g
	check(chest != null, "chest ground entry at $ cell")
	if chest != null:
		check(chest.has("it") and chest["it"] != null, "chest holds loot item")
	var hut_sid := -1
	var all_defs := Mods.structure_defs()
	for sidx in range(all_defs.size()):
		if str(all_defs[sidx].get("name", "")) == "Hut":
			hut_sid = sidx
	check(hut_sid >= 0, "Hut def slot found")
	if hut_sid >= 0:
		var sx := cx0 + 20
		var sy := cy0 + 20
		WORLD.world["pois"].append({"k": "modstruct", "sid": hut_sid, "x": sx, "y": sy, "name": "Hut"})
		Mods.maybe_spawn(chunk, sx, sy)
		check(str(WORLD.tile_at(sx, sy)) == "b", "maybe_spawn stamps poi wall")
		check(str(WORLD.tile_at(sx + 1, sy)) == "F", "maybe_spawn stamps poi floor")
	Mods.chunk_stamp(chunk)
	check(true, "chunk_stamp ran without errors")
	UiForge.sf = UiForge.sf_default()
	UiForge.resize(4, 5)
	check(UiForge.sf_grid().size() == 5 and (UiForge.sf_grid()[0] as Array).size() == 4, "forge resize clips to 4x5")
	UiForge.resize(1, 1)
	check(UiForge.sf_grid().size() == 3 and (UiForge.sf_grid()[0] as Array).size() == 3, "forge resize clamps to 3x3 minimum")
	UiForge.sf["grid"][0][0] = "b"
	UiForge.sf["grid"][0][1] = "$"
	var fdef := UiForge.sf_def()
	check((fdef["rows"] as Array)[0] == "b$.", "forge def rows joined")
	check(str(fdef["spawn"]["where"]) == "wild", "forge def spawn where")
	check(not (fdef["pal"] as Dictionary).has("."), "forge pal skips clear")
	check(not (fdef["pal"] as Dictionary).has("$"), "forge pal skips chest")
	var ferrs := Mods.validate({"structures": [fdef]})
	check(ferrs.is_empty(), "forge def validates")
	var vbox := VBoxContainer.new()
	add_child(vbox)
	UiMods.fill(vbox)
	check(vbox.get_children().size() > 0, "mods panel body builds")
	vbox.queue_free()
	var vbox2 := VBoxContainer.new()
	add_child(vbox2)
	UiForge.fill(vbox2)
	check(vbox2.get_children().size() > 0, "forge panel body builds")
	vbox2.queue_free()
	var console := DevConsole.new()
	add_child(console)
	check(not DevConsole.command("hello"), "non-command input rejected")
	check(not DevConsole.command("/"), "bare slash rejected")
	SET.setv("dev_mode", false)
	var god_before: Variant = STATE.state.get("god", 0)
	check(DevConsole.command("/god"), "dev-off command consumed")
	check(STATE.state.get("god", 0) == god_before, "dev-off command has no effect")
	SET.setv("dev_mode", true)
	check(DevConsole.command("/nope"), "unknown command consumed")
	var last: Dictionary = LOG.lines[LOG.lines.size() - 1]
	check(str(last["m"]).begins_with("Dev: Unknown command /nope"), "unknown reply logged")
	check(DevConsole.command("/god"), "god command runs")
	check(bool(STATE.state.get("god", 0)), "god flag set")
	check(DevConsole.command("/god"), "god command toggles")
	check(not bool(STATE.state.get("god", 0)), "god flag cleared")
	check(DevConsole.command("/heal"), "heal command runs")
	var derived := Hero.calc_derived(STATE.hero())
	check(int(STATE.hero()["hp"]) == int(derived["hp_max"]), "heal fills hp")
	var gold0 := int(STATE.hero()["gold"])
	check(DevConsole.command("/gold 500"), "gold command runs")
	check(int(STATE.hero()["gold"]) == gold0 + 500, "gold added")
	check(DevConsole.command("/tp 120 -44"), "tp command runs")
	check(absi(int(h["pos"]["x"]) - 120) <= 4 and absi(int(h["pos"]["y"]) + 44) <= 4, "tp moved hero near target")
	check(DevConsole.command("/stat str 30"), "stat command runs")
	check(int(STATE.hero()["stats"]["str"]) == 30, "stat value set")
	check(DevConsole.command("/buff shield 6"), "buff command runs")
	check(STATE.hero()["buff"].has("shield") and int(STATE.hero()["buff"]["shield"]["t"]) == 6, "buff applied")
	check(DevConsole.command("/debuff poison 4"), "debuff command runs")
	check(int(STATE.hero()["poison"]["t"]) == 4, "poison applied")
	check(DevConsole.command("/time 21:30"), "time command runs")
	check(int(STATE.state["time"]["clock"]) == 1290, "clock set to 21:30")
	check(DevConsole.command("/day 4"), "day command runs")
	check(int(STATE.state["day"]) == 4, "day set")
	check(DevConsole.command("/xp 40"), "xp command runs")
	check(int(STATE.hero()["xp"]) > 0, "xp gained")
	check(DevConsole.command("/spawn sheep 2"), "spawn command runs")
	check(DevConsole.command("/give ration 2"), "give command runs")
	var has_ration := false
	for it in STATE.hero()["bag"]:
		if str(it.get("name", "")) == "ration":
			has_ration = true
	check(has_ration, "ration in bag after give")
	check(DevConsole.command("/slay"), "slay command runs")
	check(DevConsole.command("/calm"), "calm command runs")
	check(DevConsole.command("/help"), "help command runs")
	check(int(STATE.state["dev_run"]) == 1, "dev taint recorded on run")
	Mods.remove("mod_" + str(Rng.hash_str("Test Pack")))
	Mods.save_mods()
	print("=== MODS TEST DONE — failures: " + str(failures) + " ===")
	var exit_code := 0
	if failures > 0:
		exit_code = 1
	get_tree().quit(exit_code)
