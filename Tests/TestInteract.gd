extends Node

var failures: int = 0

class FakeWalkNode:
	var path: Array = []
	var tgt: Variant = null
	var paused: bool = false

	func walk_set(p, t) -> void:
		path = p
		tgt = t
		paused = false

	func walk_clear() -> void:
		path = []
		tgt = null
		paused = false

	func walk_pause() -> void:
		paused = true

	func walk_active() -> bool:
		return not path.is_empty() and not paused

	func walk_path_get() -> Array:
		return path

	func walk_target() -> Variant:
		return tgt

func check(cond: bool, label: String) -> void:
	if cond:
		print("PASS: " + label)
	else:
		failures += 1
		print("FAIL: " + label)

func _ready() -> void:
	await get_tree().process_frame
	print("=== TESTINTERACT START ===")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "interact-seed-7"})
	check(STATE.state != null, "state created")
	check(STATE.hero() != null, "hero created")
	var h = STATE.hero()
	_clear_local_threats(h)
	_test_throw_item(h)
	_test_throw_gold(h)
	_test_build_targeting(h)
	_test_walk_build(h)
	_test_skill_targeting(h)
	_test_inspect(h)
	_test_overlay_state(h)
	print("=== TESTINTERACT DONE — failures: " + str(failures) + " ===")
	var exit_code := 0
	if failures > 0:
		exit_code = 1
	get_tree().quit(exit_code)

func _clear_local_threats(h: Dictionary) -> void:
	var keep := []
	for m in WORLD.world["mobs"]:
		if Rng.dist(int(m["x"]), int(m["y"]), int(h["pos"]["x"]), int(h["pos"]["y"])) <= 9:
			continue
		keep.append(m)
	WORLD.world["mobs"] = keep
	WORLD.ix_rebuild()

func _find_clear_tile(h: Dictionary, min_d: int, max_d: int) -> Variant:
	for dy in range(-max_d, max_d + 1):
		for dx in range(-max_d, max_d + 1):
			var dd := maxi(absi(dx), absi(dy))
			if dd < min_d or dd > max_d:
				continue
			var wx := int(h["pos"]["x"]) + dx
			var wy := int(h["pos"]["y"]) + dy
			if not Path.los_clear(int(h["pos"]["x"]), int(h["pos"]["y"]), wx, wy):
				continue
			if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
				continue
			if WORLD.obj_at(wx, wy) != null:
				continue
			return {"x": wx, "y": wy}
	return null

func _teleport(h: Dictionary, wx: int, wy: int) -> void:
	h["pos"] = {"x": wx, "y": wy, "z": int(h["pos"].get("z", 0))}
	WORLD.fov()
	WORLD.ensure_chunks()

func _bag_index_of(h: Dictionary, item_name: String) -> int:
	for i in range((h["bag"] as Array).size()):
		if str(h["bag"][i].get("name", "")) == item_name:
			return i
	return -1

func _test_throw_item(h: Dictionary) -> void:
	var spot: Variant = _find_clear_tile(h, 2, 4)
	if spot == null:
		check(false, "throw: found a clear tile in LOS")
		return
	var m := Ents.gen_mob(2, false, "")
	m["x"] = int(spot["x"])
	m["y"] = int(spot["y"])
	WORLD.add_mob(m)
	Items.bag_add(h, Items.gen_item(2, "weapon"))
	var widx := _bag_index_of(h, str(_find_bag_weapon(h).get("name", "")))
	check(widx >= 0, "throw: weapon in bag")
	var it: Dictionary = h["bag"][widx]
	var hp_before := int(m["hp"])
	var bag_size := (h["bag"] as Array).size()
	var turn_before := int(STATE.state["turn"])
	var ok := Items.throw_item(widx, int(spot["x"]), int(spot["y"]))
	check(ok, "throw: item throw returns true")
	check(int(m["hp"]) == hp_before - maxi(1, int(it.get("dmg", 1))) or int(m["hp"]) <= 0, "throw: mob took damage " + str(hp_before) + " -> " + str(m["hp"]))
	check(int(m.get("mark", 0)) > 0, "throw: mob marked")
	check((h["bag"] as Array).size() == bag_size - 1, "throw: item left the bag")
	check(int(STATE.state["turn"]) == turn_before + 1, "throw: turn ended")
	if int(m["hp"]) > 0:
		check(WORLD.ground_at(int(spot["x"]), int(spot["y"])) == null, "throw: no drop on hit")
	else:
		check(true, "throw: mob died")
	var far: Variant = _find_clear_tile(h, 5, 6)
	if far != null:
		Items.bag_add(h, Items.gen_mat("wood", 1))
		var bag_before := (h["bag"] as Array).size()
		check(not Items.throw_item(_bag_index_of(h, "wood"), int(far["x"]), int(far["y"])), "throw: beyond range 4 fails")
		check((h["bag"] as Array).size() == bag_before, "throw: bag untouched on range fail")
	var blocked := Vector2i(int(h["pos"]["x"]) + 1, int(h["pos"]["y"]))
	var behind := Vector2i(int(h["pos"]["x"]) + 2, int(h["pos"]["y"]))
	if WORLD.mob_at(behind.x, behind.y) == null and WORLD.npc_at(behind.x, behind.y) == null:
		var old_ch := WORLD.tile_at(blocked.x, blocked.y)
		WORLD.set_tile(blocked.x, blocked.y, "M")
		var los := Path.los_clear(int(h["pos"]["x"]), int(h["pos"]["y"]), behind.x, behind.y)
		check(not los, "throw: wall blocks LOS")
		if not los:
			Items.bag_add(h, Items.gen_mat("wood", 1))
			var bag_before2 := (h["bag"] as Array).size()
			check(not Items.throw_item(_bag_index_of(h, "wood"), behind.x, behind.y), "throw: blocked line fails")
			check((h["bag"] as Array).size() == bag_before2, "throw: bag untouched on blocked throw")
		WORLD.set_tile(blocked.x, blocked.y, old_ch)
	var land: Variant = _find_clear_tile(h, 2, 4)
	if land != null:
		Items.bag_add(h, Items.gen_mat("wood", 1))
		check(Items.throw_item(_bag_index_of(h, "wood"), int(land["x"]), int(land["y"])), "throw: miss throw returns true")
		var g2 = WORLD.ground_at(int(land["x"]), int(land["y"]))
		check(g2 != null and str(g2.get("kind", "")) == "item" and str(g2["it"].get("name", "")) == "wood", "throw: item lands on ground")
		Items.bag_add(h, Items.gen_mat("wood", 1))
		var armed := Items.throw_begin(_bag_index_of(h, "wood"))
		check(armed, "throw: arming works")
		check(Items.throw_active(), "throw: armed state visible")
		if armed:
			Items.throw_tap(int(land["x"]), int(land["y"]))
			check(not Items.throw_active(), "throw: tap consumes armed state")
			check(WORLD.ground_at(int(land["x"]), int(land["y"])) != null, "throw: armed tap dropped item")
	Items.throw_cancel()
	check(not Items.throw_active(), "throw: cancel clears state")

func _find_bag_weapon(h: Dictionary) -> Dictionary:
	for it in h["bag"]:
		if str(it.get("kind", "")) == "weapon":
			return it
	return {}

func _test_throw_gold(h: Dictionary) -> void:
	var spot: Variant = _find_clear_tile(h, 2, 4)
	if spot == null:
		check(false, "gold: found a clear tile in LOS")
		return
	var m := Ents.gen_mob(3, false, "")
	m["x"] = int(spot["x"])
	m["y"] = int(spot["y"])
	WORLD.add_mob(m)
	h["gold"] = int(h["gold"]) + 200
	var gold_before := int(h["gold"])
	var hp_before := int(m["hp"])
	var ok := Items.throw_gold(80, int(spot["x"]), int(spot["y"]))
	check(ok, "gold: throw returns true")
	check(int(h["gold"]) == gold_before - 80, "gold: coins deducted")
	var dm := maxi(1, int(round(80.0 / 40.0)))
	check(int(m["hp"]) == hp_before - dm or int(m["hp"]) <= 0, "gold: damage math " + str(hp_before) + " -> " + str(m["hp"]))
	var g = WORLD.ground_at(int(spot["x"]), int(spot["y"]))
	check(g != null and str(g.get("kind", "")) == "gold" and int(g.get("n", 0)) == 80, "gold: coins on the ground")
	check(not Items.throw_gold(0, int(spot["x"]), int(spot["y"])), "gold: zero amount fails")
	check(not Items.throw_gold(5, int(h["pos"]["x"]), int(h["pos"]["y"])), "gold: own tile fails range check")
	var far: Variant = _find_clear_tile(h, 5, 6)
	if far != null:
		check(not Items.throw_gold(5, int(far["x"]), int(far["y"])), "gold: far tile fails")
	var armed := Items.throw_gold_begin(10)
	check(armed, "gold: arming works")
	check(Items.throw_active(), "gold: armed state visible")
	var land: Variant = _find_clear_tile(h, 1, 4)
	if armed and land != null:
		var gb := int(h["gold"])
		Items.throw_tap(int(land["x"]), int(land["y"]))
		check(int(h["gold"]) == gb - 10, "gold: armed tap threw 10 coins")
	Items.throw_cancel()
	check(not Items.throw_active(), "gold: cancel clears state")

func _tile_buildable(wx: int, wy: int) -> bool:
	if not WORLD.walkable(wx, wy):
		return false
	if WORLD.obj_at(wx, wy) != null or WORLD.ground_at(wx, wy) != null:
		return false
	if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
		return false
	return true

func _find_build_area(h: Dictionary) -> Array:
	for dy in range(-6, 7):
		for dx in range(-6, 7):
			var wx := int(h["pos"]["x"]) + dx
			var wy := int(h["pos"]["y"]) + dy
			if not _tile_buildable(wx, wy):
				continue
			var adj := []
			for ddy in range(-1, 2):
				for ddx in range(-1, 2):
					if ddx == 0 and ddy == 0:
						continue
					if _tile_buildable(wx + ddx, wy + ddy):
						adj.append({"x": wx + ddx, "y": wy + ddy})
			if adj.size() >= 2:
				return [{"x": wx, "y": wy}, adj[0], adj[1]]
	return []

func _test_build_targeting(h: Dictionary) -> void:
	var area := _find_build_area(h)
	if area.is_empty():
		check(false, "build: found a clear area")
		return
	_teleport(h, int(area[0]["x"]), int(area[0]["y"]))
	_clear_local_threats(h)
	var target_a: Dictionary = area[1]
	var target_b: Dictionary = area[2]
	var camp_def: Variant = Act.build_def_by_id("campfire")
	check(camp_def != null, "build: campfire def found")
	Items.bag_add(h, Items.gen_mat("wood", 6))
	var err0: Variant = Act.build_check(int(h["pos"]["x"]), int(h["pos"]["y"]), camp_def)
	check(err0 != null and str(err0).find("not under your own feet") >= 0, "build: check own tile: " + str(err0))
	var err1: Variant = Act.build_check(int(target_a["x"]) + 5, int(target_a["y"]) + 5, camp_def)
	check(err1 != null and str(err1).find("Too far") >= 0, "build: check far tile: " + str(err1))
	Items.take_mat(h, "wood", 999)
	var err2: Variant = Act.build_check(int(target_a["x"]), int(target_a["y"]), camp_def)
	check(err2 != null and str(err2).find("Needs") >= 0, "build: check missing wood: " + str(err2))
	Items.bag_add(h, Items.gen_mat("wood", 6))
	Act.build_begin("campfire")
	check(Act.build_active(), "build: mode armed")
	var err3: Variant = Act.build_check(int(target_a["x"]), int(target_a["y"]), camp_def)
	check(err3 == null, "build: valid adjacent tile passes: " + str(err3))
	Act.build_tap(int(h["pos"]["x"]), int(h["pos"]["y"]))
	check(Act.build_active(), "build: own-tile tap keeps mode")
	var wood_before := Items.count_mat(h, "wood")
	Walk.tap_action(int(target_a["x"]), int(target_a["y"]))
	check(not Act.build_active(), "build: tap clears mode")
	check(WORLD.tile_at(int(target_a["x"]), int(target_a["y"])) == "c", "build: campfire tile placed")
	check(Items.count_mat(h, "wood") == wood_before - 2, "build: wood cost paid")
	Act.build_cancel("Build cancelled.")
	check(not Act.build_active(), "build: cancel clears mode")
	Act.build_begin("campfire")
	check(Act.build_active(), "build: re-arm works")
	Walk.tap_action(int(target_b["x"]), int(target_b["y"]))
	check(not Act.build_active(), "build: second tap clears mode")
	check(WORLD.tile_at(int(target_b["x"]), int(target_b["y"])) == "c", "build: second campfire placed")

func _test_walk_build(h: Dictionary) -> void:
	var node = STATE.node
	var fake := FakeWalkNode.new()
	STATE.node = fake
	var area := _find_build_area(h)
	if area.is_empty():
		check(false, "walkbuild: found a clear area")
		STATE.node = node
		return
	var from: Variant = null
	var pass_fn := func(wx: int, wy: int) -> bool:
		if not WORLD.walkable(wx, wy):
			return false
		if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
			return false
		return true
	for dy in range(-6, 7):
		for dx in range(-6, 7):
			var wx := int(area[0]["x"]) + dx
			var wy := int(area[0]["y"]) + dy
			if Rng.dist(wx, wy, int(area[0]["x"]), int(area[0]["y"])) < 3:
				continue
			if not _tile_buildable(wx, wy):
				continue
			var p = Path.path_find(wx, wy, int(area[0]["x"]), int(area[0]["y"]), pass_fn, 16000)
			if p != null and not p.is_empty():
				from = {"x": wx, "y": wy}
				break
		if from != null:
			break
	if from == null:
		check(false, "walkbuild: found a walk start")
		STATE.node = node
		return
	_teleport(h, int(from["x"]), int(from["y"]))
	_clear_local_threats(h)
	Items.bag_add(h, Items.gen_mat("wood", 6))
	Act.build_begin("campfire")
	check(Act.build_active(), "walkbuild: mode armed")
	Act.build_tap(int(area[0]["x"]), int(area[0]["y"]))
	if not fake.walk_active():
		for l in LOG.view("all").slice(maxi(0, LOG.view("all").size() - 8)):
			print("  LOG: " + str(l["m"]))
		print("  DBG hero=" + str(h["pos"]) + " spot=" + str(area[0]))
	check(fake.walk_active(), "walkbuild: walk started with build job")
	var guard := 0
	while fake.walk_active() and guard < 60:
		_clear_local_threats(h)
		Walk.walk_step(fake)
		guard += 1
	check(not fake.walk_active(), "walkbuild: walk finished")
	check(not Act.build_active(), "walkbuild: mode consumed on arrival")
	check(WORLD.tile_at(int(area[0]["x"]), int(area[0]["y"])) == "c", "walkbuild: campfire placed on arrival")
	Act.build_cancel("")
	STATE.node = node

func _test_skill_targeting(h: Dictionary) -> void:
	if not h["skill_ids"].has("bolt"):
		h["skill_ids"].append("bolt")
	var sk = Skills.skill_def("bolt")
	check(sk != null, "skill: bolt defined")
	h["mp"] = maxi(int(h["mp"]), 60)
	var spot: Variant = _find_clear_tile(h, 3, 4)
	if spot == null:
		check(false, "skill: found a clear tile in LOS")
		return
	var m := Ents.gen_mob(2, false, "")
	m["x"] = int(spot["x"])
	m["y"] = int(spot["y"])
	WORLD.add_mob(m)
	var tiles: Variant = Skills.tgt_tiles("bolt", int(spot["x"]), int(spot["y"]))
	check(tiles != null, "skill: bolt target valid on mob tile")
	var empty: Variant = null
	for dy in range(-4, 5):
		for dx in range(-4, 5):
			var wx := int(h["pos"]["x"]) + dx
			var wy := int(h["pos"]["y"]) + dy
			if Rng.dist(wx, wy, int(h["pos"]["x"]), int(h["pos"]["y"])) > 4:
				continue
			if not Path.attack_line(int(h["pos"]["x"]), int(h["pos"]["y"]), wx, wy):
				continue
			if WORLD.ent_any_at(wx, wy) != null or Skills.ranged_spot_block(wx, wy):
				continue
			empty = {"x": wx, "y": wy}
	check(empty != null, "skill: found an empty target candidate")
	if empty != null:
		check(Skills.tgt_tiles("bolt", int(empty["x"]), int(empty["y"])) == null, "skill: empty tile invalid for single")
	check(Skills.tgt_tiles("bolt", int(h["pos"]["x"]) + 7, int(h["pos"]["y"])) == null, "skill: out of reach invalid")
	var valid := Skills.tgt_valid_tiles("bolt")
	check(valid.size() > 0, "skill: valid tiles computed")
	var hot_hit := false
	for t in Skills.tgt_hot_tiles("bolt"):
		if int(t[0]) == int(m["x"]) and int(t[1]) == int(m["y"]):
			hot_hit = true
	check(hot_hit, "skill: mob tile is hot")
	Skills.tgt_begin("bolt")
	check(Skills.tgt_active(), "skill: mode armed")
	var mp_before := int(h["mp"])
	var hp_before := int(m["hp"])
	if empty != null:
		Skills.tgt_tap(int(empty["x"]), int(empty["y"]))
		check(Skills.tgt_active(), "skill: invalid tap keeps mode")
		Walk.tap_action(int(m["x"]), int(m["y"]))
		check(not Skills.tgt_active(), "skill: tap routing casts and clears mode")
		check(int(h["mp"]) < mp_before, "skill: mp spent")
		check(int(m["hp"]) < hp_before or int(m["hp"]) <= 0, "skill: bolt damaged mob")
	var adj_free: Variant = null
	for d in [[1, 0], [0, 1], [-1, 0], [0, -1]]:
		var ax := int(h["pos"]["x"]) + int(d[0])
		var ay := int(h["pos"]["y"]) + int(d[1])
		if WORLD.ent_any_at(ax, ay) == null and Path.melee_line(int(h["pos"]["x"]), int(h["pos"]["y"]), ax, ay):
			adj_free = {"x": ax, "y": ay}
	if adj_free != null:
		var m2 := Ents.gen_mob(1, false, "")
		m2["x"] = int(adj_free["x"])
		m2["y"] = int(adj_free["y"])
		WORLD.add_mob(m2)
		h["mp"] = maxi(int(h["mp"]), 60)
		Skills.tgt_begin("strike")
		check(Skills.tgt_active(), "skill: melee skill armed")
		check(Skills.tgt_tiles("strike", int(m2["x"]), int(m2["y"])) != null, "skill: adjacent mob valid for strike")
		check(Skills.tgt_tiles("strike", int(h["pos"]["x"]) + 3, int(h["pos"]["y"])) == null, "skill: strike cannot reach 3 tiles")
		Skills.tgt_cancel()
		check(not Skills.tgt_active(), "skill: cancel clears mode")
	Skills.tgt_cancel()

func _test_inspect(h: Dictionary) -> void:
	check(not UI.modal_open(), "inspect: no modal open at start")
	UiInspect.inspect_tile(int(h["pos"]["x"]), int(h["pos"]["y"]))
	check(UI.modal_open(), "inspect: hero tile modal opened")
	check(WorldRenderer.overlay_state.has("ins"), "inspect: overlay ins set")
	UiInspect.inspect_close()
	check(not UI.modal_open(), "inspect: close works")
	check(not WorldRenderer.overlay_state.has("ins"), "inspect: overlay ins cleared")
	var spot: Variant = _find_clear_tile(h, 2, 4)
	if spot != null:
		var m := Ents.gen_mob(1, false, "")
		m["x"] = int(spot["x"])
		m["y"] = int(spot["y"])
		m["mark"] = 5
		WORLD.add_mob(m)
		UiInspect.inspect_tile(int(spot["x"]), int(spot["y"]))
		check(UI.modal_open(), "inspect: mob tile modal opened")
		UiInspect.inspect_close()
	UiInspect.inspect_tile(int(h["pos"]["x"]) + 7, int(h["pos"]["y"]))
	check(UI.modal_open(), "inspect: far tile modal opened")
	UiInspect.inspect_close()

func _test_overlay_state(h: Dictionary) -> void:
	WorldRenderer.overlay_state.clear()
	check(WorldRenderer.overlay_state.is_empty(), "overlay: state starts empty")
	Items.bag_add(h, Items.gen_mat("wood", 4))
	Act.build_begin("campfire")
	check(WorldRenderer.overlay_state.has("bld"), "overlay: build key present")
	check(str(WorldRenderer.overlay_state["bld"]["id"]) == "campfire", "overlay: build id stored")
	Act.build_cancel("")
	check(not WorldRenderer.overlay_state.has("bld"), "overlay: build key cleared")
	h["mp"] = maxi(int(h["mp"]), 60)
	if not h["skill_ids"].has("bolt"):
		h["skill_ids"].append("bolt")
	Skills.tgt_begin("bolt")
	check(WorldRenderer.overlay_state.has("tgt"), "overlay: tgt key present")
	check(int(WorldRenderer.overlay_state["tgt"]["reach"]) == 4, "overlay: tgt reach stored")
	Skills.tgt_cancel()
	check(not WorldRenderer.overlay_state.has("bld") and not WorldRenderer.overlay_state.has("tgt") and not WorldRenderer.overlay_state.has("throw") and not WorldRenderer.overlay_state.has("ins"), "overlay: all modes cleared")
