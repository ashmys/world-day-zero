class_name Tilework
extends RefCounted

static func obj_regrow_schedule(wx: int, wy: int, was_kind: String) -> void:
	var key := WORLD.extra_obj_key(wx, wy)
	if not DATA.world[&"objs"].get(was_kind, {}).get(&"grow", 0):
		return
	STATE.state[&"obj_regrow"][key] = {"k": was_kind, "t": int(STATE.state[&"turn"]) + 2880 + int(WorldGen.cell_hash(wx, wy, 91) * 2880.0)}

static func obj_regrow_tick() -> void:
	var ready := []
	for key in STATE.state[&"obj_regrow"].keys():
		var rec: Dictionary = STATE.state[&"obj_regrow"][key]
		if int(STATE.state[&"turn"]) >= int(rec[&"t"]):
			ready.append(key)
	for key in ready:
		var rec: Dictionary = STATE.state[&"obj_regrow"][key]
		STATE.state[&"obj_regrow"].erase(key)
		if STATE.state[&"obj_dead"].has(key):
			continue
		STATE.state[&"extra_objs"][key] = rec[&"k"]
		WORLD.obj_at_bump()

static func terrain_growth_tick() -> void:
	if WORLD.z() >= 1:
		return
	var h = STATE.hero()
	var count := 0
	for attempt in range(6):
		if count >= 2:
			break
		var wx: int = int(h[&"pos"][&"x"]) + STATE.rng.roll(-24, 24)
		var wy: int = int(h[&"pos"][&"y"]) + STATE.rng.roll(-24, 24)
		if not WORLD.chunk_ready(wx, wy):
			continue
		var ch := WORLD.tile_at(wx, wy)
		if ch != "g" and ch != "s":
			continue
		if WORLD.obj_at(wx, wy) != null:
			continue
		if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
			continue
		if int(h[&"pos"][&"x"]) == wx and int(h[&"pos"][&"y"]) == wy:
			continue
		if not STATE.rng.chance(0.06):
			continue
		var key := WORLD.extra_obj_key(wx, wy)
		STATE.state[&"extra_objs"][key] = "shell"
		if ch == "g":
			STATE.state[&"extra_objs"][key] = "tree"
		WORLD.obj_at_bump()
		count += 1

static func obj_kill(wx: int, wy: int, was_kind: String) -> void:
	var key := WORLD.extra_obj_key(wx, wy)
	STATE.state[&"obj_dead"][key] = 1
	WORLD.world[&"obj_hp"].erase(key)
	WORLD.obj_at_bump()
	obj_regrow_schedule(wx, wy, was_kind)
	WORLD.tiles_dirty_sig.emit(wx, wy)
	WORLD.fov()

static func obj_shot_hit(wx: int, wy: int, dmg: int) -> bool:
	var o = WORLD.obj_at(wx, wy)
	if o == null:
		return false
	var def: Dictionary = DATA.world[&"objs"][o[&"k"]]
	var key := WORLD.extra_obj_key(wx, wy)
	WORLD.world[&"obj_hp"][key] = int(WORLD.world[&"obj_hp"].get(key, 0)) + dmg
	var left: int = int(def[&"hp"]) - int(WORLD.world[&"obj_hp"][key])
	if left > 0:
		LOG.log_line("Your shot thuds into the " + str(def[&"name"]) + " (" + str(maxi(0, left)) + "/" + str(def[&"hp"]) + " left) and stops there.")
		return true
	WORLD.world[&"obj_hp"].erase(key)
	var gains := []
	if def.has(&"yield"):
		for nm in def[&"yield"].keys():
			var n := STATE.rng.roll(int(def[&"yield"][nm][0]), int(def[&"yield"][nm][1]))
			if n <= 0:
				continue
			WORLD.world[&"ground"].append({"kind": "item", "x": wx, "y": wy, "it": Items.gen_mat(nm, n)})
			gains.append(str(nm) + " x" + str(n))
	obj_kill(wx, wy, str(o[&"k"]))
	var drop_txt := ""
	if gains.size() > 0:
		drop_txt = ". It drops " + ", ".join(gains) + "."
	LOG.log_line("Your shot breaks the " + str(def[&"name"]) + " apart." + drop_txt, "good")
	return true

static func tile_shot_hit(wx: int, wy: int, dmg: int) -> bool:
	var ch := WORLD.tile_at(wx, wy)
	var tw: Variant = DATA.world[&"tile_work"].get(ch, null)
	if tw == null:
		return false
	var hp := int(tw[&"hp"])
	if hp <= 0:
		return false
	var key := WORLD.extra_obj_key(wx, wy)
	WORLD.world[&"obj_hp"][key] = int(WORLD.world[&"obj_hp"].get(key, 0)) + dmg
	var left := hp - int(WORLD.world[&"obj_hp"][key])
	if left > 0:
		LOG.log_line("Your shot splinters against the " + str(WorldStore.tile_def(ch).get(&"name", ch)) + " (" + str(maxi(0, left)) + "/" + str(hp) + " left).")
		return true
	WORLD.world[&"obj_hp"].erase(key)
	var gains := []
	if tw.has(&"yield"):
		for nm in tw[&"yield"].keys():
			var n := STATE.rng.roll(int(tw[&"yield"][nm][0]), int(tw[&"yield"][nm][1]))
			if n <= 0:
				continue
			WORLD.world[&"ground"].append({"kind": "item", "x": wx, "y": wy, "it": Items.gen_mat(nm, n)})
			gains.append(str(nm) + " x" + str(n))
	var to: String = tw.get(&"to", "F")
	if to == "_wall":
		WORLD.set_tile(wx, wy, "_wall")
	else:
		WORLD.set_tile(wx, wy, to)
	if to == "_wall":
		WORLD.set_tile(wx, wy, "k")
	var drop_txt := ""
	if gains.size() > 0:
		drop_txt = ". It drops " + ", ".join(gains) + "."
	LOG.log_line("Your shot breaks the tile apart." + drop_txt, "good")
	return true

static func work_tile(wx: int, wy: int) -> bool:
	var h = STATE.hero()
	var o = WORLD.obj_at(wx, wy)
	var tool_kind := ""
	var hp := 1
	var verb := "work"
	var yield_map := {}
	var is_obj := false
	var obj_kind := ""
	if o != null:
		var def: Dictionary = DATA.world[&"objs"][o[&"k"]]
		tool_kind = ""
		if def.get(&"tool", null) != null:
			tool_kind = str(def.get(&"tool", ""))
		hp = int(o[&"hp"])
		verb = str(def.get(&"verb", "work"))
		yield_map = def.get(&"yield", {})
		is_obj = true
		obj_kind = str(o[&"k"])
		if def.get(&"tool", null) == null:
			LOG.log_line("The " + str(def[&"name"]) + " resists tools. Interact with it instead.")
			return false
	else:
		var ch := WORLD.tile_at(wx, wy)
		var tw: Variant = DATA.world[&"tile_work"].get(ch, null)
		if tw == null:
			LOG.log_line("Nothing here to work.")
			return false
		tool_kind = str(tw[&"tool"])
		hp = int(tw[&"hp"])
		verb = str(tw[&"verb"])
		yield_map = tw.get(&"yield", {})
	var it = Items.work_tool_for(h, tool_kind, true)
	if it == null:
		LOG.log_line("You need the right tool in hand or pack (" + str(tool_kind) + ").", "warn")
		return false
	var key := WORLD.extra_obj_key(wx, wy)
	var dmg := STATE.rng.roll(2, 4)
	WORLD.world[&"obj_hp"][key] = int(WORLD.world[&"obj_hp"].get(key, 0)) + dmg
	var left := hp - int(WORLD.world[&"obj_hp"][key])
	h[&"job_hit_t"] = int(STATE.state[&"turn"])
	if left > 0:
		var thing_name := str(WorldStore.tile_def(WORLD.tile_at(wx, wy))[&"name"])
		if is_obj:
			thing_name = str(DATA.world[&"objs"][obj_kind][&"name"])
		LOG.log_line("You " + str(verb) + " the " + thing_name + " (" + str(maxi(0, left)) + "/" + str(hp) + " left).")
		Act.nudge_hero_toward(wx, wy)
		return true
	WORLD.world[&"obj_hp"].erase(key)
	var gains := []
	if yield_map.size() > 0:
		for nm in yield_map.keys():
			var n := STATE.rng.roll(int(yield_map[nm][0]), int(yield_map[nm][1]))
			if n <= 0:
				continue
			Items.bag_add(h, Items.gen_mat(nm, n))
			gains.append(str(nm) + " x" + str(n))
	if is_obj:
		obj_kill(wx, wy, obj_kind)
	else:
		var to: String = str(DATA.world[&"tile_work"][WORLD.tile_at(wx, wy)][&"to"])
		if to == "_wall":
			WORLD.set_tile(wx, wy, "O")
		else:
			WORLD.set_tile(wx, wy, to)
		WORLD.obj_at_bump()
	if gains.size() > 0:
		LOG.log_line("You " + str(verb) + " it apart. Got " + ", ".join(gains) + ".", "good")
	else:
		LOG.log_line("You " + str(verb) + " it away.", "good")
	SFX.play_at(_work_sfx(tool_kind), wx, wy)
	Act.nudge_hero_toward(wx, wy)
	return true

static func _work_sfx(tool_kind: String) -> String:
	if tool_kind == "chop":
		return "chop"
	if tool_kind == "mine":
		return "mine"
	return "dig"

static func build_defs() -> Array:
	return DATA.world[&"builds"]

static func build_place(build_id: String, wx: int, wy: int) -> bool:
	var def: Variant = null
	for b in DATA.world[&"builds"]:
		if b[&"id"] == build_id:
			def = b
			break
	if def == null:
		return false
	var h = STATE.hero()
	for nm in def[&"cost"].keys():
		if Items.count_mat(h, nm) < int(def[&"cost"][nm]):
			LOG.notify("Need " + str(def[&"cost"][nm]) + " " + str(nm) + ".")
			return false
	if not WORLD.passable(wx, wy) and def.get(&"tile", null) != null:
		LOG.notify("That spot is blocked.")
		return false
	for nm in def[&"cost"].keys():
		Items.take_mat(h, nm, int(def[&"cost"][nm]))
	if def.get(&"tile", null) != null:
		WORLD.set_tile(wx, wy, str(def[&"tile"]))
	if def.get(&"obj", null) != null:
		STATE.state[&"extra_objs"][WORLD.extra_obj_key(wx, wy)] = str(def[&"obj"])
		WORLD.obj_at_bump()
	if def.get(&"tile", null) == null and def.get(&"obj", null) == null:
		var torch_key := WORLD.extra_obj_key(wx, wy)
		STATE.state[&"extra_objs"][torch_key] = "torch"
		WORLD.obj_at_bump()
	WORLD.light_cache_turn = -1
	SFX.play("place")
	LOG.log_line("You build the " + str(def[&"name"]) + ".", "good")
	return true
