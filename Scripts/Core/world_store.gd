class_name WorldStore
extends Node

var world: Variant = null
var vis: Dictionary = {}
var obj_at_epoch: int = 0
var obj_at_cache: Dictionary = {}
var obj_at_cache_state: Variant = null
var danger_zones_cache: Array = []
var danger_zone_turn: int = -1
var light_cache: Array = []
var light_source_grid: Dictionary = {}
var light_cache_turn: int = -1
var light_cache_z: int = -1
var light_at_cache: Dictionary = {}
var light_at_turn: int = -1
var light_at_z: int = -1
var town_edge_cache: Dictionary = {}
var town_edge_cache_order: Array[int] = []
var _town_edge_cache_state: Variant = null
var _town_edge_cache_z: int = -1
var _cc_world: Variant = null
var _cc_cx: int = -2147483647
var _cc_cy: int = -2147483647
var _cc_chunk: Variant = null
var _char_pool: Dictionary = {}
var _opq_by_code: Dictionary = {}
var _opq_lut: PackedByteArray = PackedByteArray()
var _pass_by_code: Dictionary = {}
var _swim_by_code: Dictionary = {}
var _door_code: int = -1
var _tables_built: bool = false
var _vis_grid: PackedByteArray = PackedByteArray()
var _vis_hx: int = 0
var _vis_hy: int = 0
var _vis_r: int = 0
var _dirty_batching: bool = false
var _dirty_queued: bool = false

signal tiles_dirty_sig(wx: int, wy: int)

func _ready() -> void:
	world = null

func chunks_cache_clear() -> void:
	_cc_world = null
	_cc_cx = -2147483647
	_cc_cy = -2147483647
	_cc_chunk = null

func fresh_world() -> void:
	world = {
		"chunks": {}, "pois": [], "towns": [], "all_seen": 0,
		"mobs": [], "ground": [], "npcs": [], "obj_hp": {},
		"z": 0, "layers": {"0": null, "1": null},
	}
	vis = {}
	chunks_cache_clear()
	obj_at_epoch += 1
	danger_zone_turn = -1
	light_cache_turn = -1
	town_edge_cache.clear()
	town_edge_cache_order.clear()
	_town_edge_cache_state = STATE.state
	_town_edge_cache_z = z()

func z() -> int:
	if world != null:
		return int(world.get(&"z", 0))
	return 0

static func chunk_of_x(val: int) -> int:
	if DATA.CS == 32:
		return val >> 5
	return int(floor(float(val) / DATA.CS))

static func chunk_key(cx: int, cy: int) -> String:
	return str(cx) + "," + str(cy)

static func gkey(wx: int, wy: int) -> int:
	return (wx + 32768) + (wy + 32768) * 65536

static func sec_of(wx: int) -> int:
	return int(floor(float(wx) / DATA.TSEC))

func extra_obj_key(wx: int, wy: int) -> String:
	var zv := z()
	if zv == 0:
		return str(wx) + "," + str(wy)
	return str(zv) + ":" + str(wx) + "," + str(wy)

func _chunk_nogen(wx: int, wy: int) -> Variant:
	var cx := chunk_of_x(wx)
	var cy := chunk_of_x(wy)
	if _cc_chunk != null and is_same(_cc_world, world) and _cc_cx == cx and _cc_cy == cy:
		return _cc_chunk
	var key := chunk_key(cx, cy)
	if world[&"chunks"].has(key):
		_cc_world = world
		_cc_cx = cx
		_cc_cy = cy
		_cc_chunk = world[&"chunks"][key]
		return _cc_chunk
	return null

func get_chunk(cx: int, cy: int):
	if _cc_chunk != null and is_same(_cc_world, world) and _cc_cx == cx and _cc_cy == cy:
		return _cc_chunk
	var key := chunk_key(cx, cy)
	if world[&"chunks"].has(key):
		_cc_world = world
		_cc_cx = cx
		_cc_cy = cy
		_cc_chunk = world[&"chunks"][key]
		return _cc_chunk
	var made = WorldGen.gen_chunk(cx, cy)
	_cc_world = world
	_cc_cx = cx
	_cc_cy = cy
	_cc_chunk = made
	return made

func chunk_ready(wx: int, wy: int) -> bool:
	var cx := chunk_of_x(wx)
	var cy := chunk_of_x(wy)
	if _cc_chunk != null and is_same(_cc_world, world) and _cc_cx == cx and _cc_cy == cy:
		return true
	return world[&"chunks"].has(chunk_key(cx, cy))

func _build_code_tables() -> void:
	_door_code = "D".unicode_at(0)
	for ch in DATA.tile_idx.keys():
		var td: Variant = DATA.tile_idx[ch]
		var code := str(ch).unicode_at(0)
		var opq_v := 0
		var pass_v := 0
		var swim_v := 0
		if td != null:
			if int(td.get(&"opq", 0)) == 1:
				opq_v = 1
			if int(td.get(&"pass", 0)) == 1:
				pass_v = 1
			if int(td.get(&"swim", 0)) == 1:
				swim_v = 1
		_opq_by_code[code] = opq_v
		_pass_by_code[code] = pass_v
		_swim_by_code[code] = swim_v
	if _opq_lut.size() != 128:
		_opq_lut.resize(128)
		_opq_lut.fill(0)
	for ch in DATA.tile_idx.keys():
		var code2 := str(ch).unicode_at(0)
		if code2 < 128:
			var td2: Variant = DATA.tile_idx[ch]
			var opq2 := 0
			if td2 != null and int(td2.get(&"opq", 0)) == 1:
				opq2 = 1
			_opq_lut[code2] = opq2
	_tables_built = true

func tile_at(wx: int, wy: int) -> String:
	var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy))
	var t: String = chunk[&"t"]
	var idx: int = (wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS)
	var code := t.unicode_at(idx)
	if _char_pool.has(code):
		return _char_pool[code]
	var ch := t.substr(idx, 1)
	_char_pool[code] = ch
	return ch

func set_tile(wx: int, wy: int, ch: String) -> void:
	var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy))
	var idx: int = (wy - chunk[&"cy"] * DATA.CS) * DATA.CS + (wx - chunk[&"cx"] * DATA.CS)
	chunk[&"t"] = chunk[&"t"].substr(0, idx) + ch + chunk[&"t"].substr(idx + 1)
	obj_at_bump()
	tiles_dirty_sig.emit(wx, wy)

static func set_chunk_tile(chunk: Dictionary, wx: int, wy: int, ch: String) -> void:
	var lx: int = wx - chunk[&"cx"] * DATA.CS
	var ly: int = wy - chunk[&"cy"] * DATA.CS
	if lx < 0 or ly < 0 or lx >= DATA.CS or ly >= DATA.CS:
		return
	var idx: int = ly * DATA.CS + lx
	chunk[&"t"] = chunk[&"t"].substr(0, idx) + ch + chunk[&"t"].substr(idx + 1)

static func tile_def(ch: String) -> Variant:
	if ch == "" or not DATA.tile_idx.has(ch):
		return null
	return DATA.tile_idx[ch]

func obj_blocks_at(wx: int, wy: int) -> bool:
	var o = obj_at(wx, wy)
	if o == null:
		return false
	var d: Variant = DATA.world[&"objs"].get(o[&"k"], null)
	if d == null:
		return false
	return d.get(&"block", 0) == 1

func passable(wx: int, wy: int) -> bool:
	if not _tables_built:
		_build_code_tables()
	var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy))
	var t: String = chunk[&"t"]
	var idx: int = (wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS)
	if int(_pass_by_code.get(t.unicode_at(idx), 0)) != 1:
		return false
	return not obj_blocks_at(wx, wy)

func walkable(wx: int, wy: int) -> bool:
	if not _tables_built:
		_build_code_tables()
	var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy))
	var t: String = chunk[&"t"]
	var idx: int = (wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS)
	var code := t.unicode_at(idx)
	if int(_pass_by_code.get(code, 0)) != 1 and int(_swim_by_code.get(code, 0)) != 1:
		return false
	return not obj_blocks_at(wx, wy)

func is_swim(wx: int, wy: int) -> bool:
	if not _tables_built:
		_build_code_tables()
	var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy))
	var t: String = chunk[&"t"]
	var idx: int = (wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS)
	return int(_swim_by_code.get(t.unicode_at(idx), 0)) == 1

func opq(wx: int, wy: int) -> bool:
	if not _tables_built:
		_build_code_tables()
	var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy))
	var t: String = chunk[&"t"]
	var idx: int = (wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS)
	var code := t.unicode_at(idx)
	if int(_opq_by_code.get(code, 0)) == 1:
		return true
	if code == _door_code and door_state_closed(wx, wy):
		return true
	return false

func is_wild(wx: int, wy: int) -> bool:
	var ch: String = tile_at(wx, wy)
	return "tRbHUDFuLVEOW".find(ch) < 0

func tile_tags(wx: int, wy: int) -> Dictionary:
	var td = tile_def(tile_at(wx, wy))
	if td == null:
		return {}
	return td.get(&"tags", {})

func seen_at(wx: int, wy: int) -> bool:
	if world != null and world.get(&"all_seen", 0) == 1:
		return true
	var chunk = _chunk_nogen(wx, wy)
	if chunk == null:
		return false
	var idx: int = (wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS)
	return chunk[&"seen"][idx] == 1

func danger_town_sec(wx: int, wy: int) -> int:
	var sx := int(round(float(wx - 48) / DATA.TSEC))
	var sy := int(round(float(wy - 48) / DATA.TSEC))
	var best := DATA.DL_TOWN_CAP
	for ring in range(0, DATA.DL_TOWN_CAP + 1):
		var found := false
		for dy in range(-ring, ring + 1):
			for dx in range(-ring, ring + 1):
				if max(abs(dx), abs(dy)) != ring:
					continue
				if Towns.has_town(sx + dx, sy + dy):
					best = ring
					found = true
					break
			if found:
				break
		if found:
			break
	return best

func danger_level(wx: int, wy: int, wz = null) -> int:
	var depth := 0
	if wz == null:
		depth = WORLD.z()
	else:
		depth = int(max(0, int(wz)))
	@warning_ignore("integer_division")
	var base := 2 + int(danger_town_sec(wx, wy) / DATA.DL_TOWN_STEP)
	var dl := base
	if depth <= 0:
		var bmod: Variant = DATA.DL_BIOME.get(WorldGen.sector_terrain(sec_of(wx), sec_of(wy))[&"ch"], null)
		if bmod != null:
			dl += int(bmod)
	var rgx := int(floor(float(wx) / WorldGen.REGION_GRID))
	var rgy := int(floor(float(wy) / WorldGen.REGION_GRID))
	dl += int(round((WorldGen.cell_hash(rgx, rgy, 178) - 0.5) * 4.0))
	dl += depth * 2
	var act_v := 1
	if STATE.state != null:
		act_v = int(STATE.state[&"act"])
	var dial_v: float = 0.0
	if STATE.state != null:
		dial_v = float(STATE.state[&"dials"].get(&"danger", 0.0))
	dl += int((act_v - 1) * 0.5 + dial_v)
	if depth <= 0:
		dl = int(dl * float(WorldGen.region_theme_at(wx, wy)[&"danger_mul"]))
	return clampi(int(round(dl)), 1, 19)

func danger_at(wx: int, wy: int) -> int:
	return danger_level(wx, wy, null)

func danger_zones() -> Array:
	if STATE.state == null:
		return []
	if danger_zone_turn == int(STATE.state[&"turn"]):
		return danger_zones_cache
	danger_zones_cache = []
	for p in world[&"pois"]:
		if p[&"k"] == "lair" or p[&"k"] == "rift":
			danger_zones_cache.append({"x": p[&"x"], "y": p[&"y"], "r": 7, "add": 1.4})
	danger_zone_turn = int(STATE.state[&"turn"])
	return danger_zones_cache

var _tc_cache: Dictionary = {}
var _tc_turn: int = -1

const MT_BLOCK_CODES: Dictionary = {
	116: 1, 98: 1, 72: 1, 85: 1, 68: 1, 70: 1, 117: 1, 111: 1
}
const MT_WATER_CODES: Dictionary = { 119: 1, 118: 1 }

func _code_at(chunk: Variant, wx: int, wy: int) -> int:
	var t: String = chunk[&"t"]
	return t.unicode_at((wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS))

func mob_pass_at(wx: int, wy: int) -> bool:
	var cx := chunk_of_x(wx)
	var cy := chunk_of_x(wy)
	if _cc_chunk == null or not is_same(_cc_world, world) or _cc_cx != cx or _cc_cy != cy:
		if not world[&"chunks"].has(chunk_key(cx, cy)):
			return false
	if not _tables_built:
		_build_code_tables()
	var chunk = get_chunk(cx, cy)
	var code := _code_at(chunk, wx, wy)
	if not MT_WATER_CODES.has(code):
		if int(_pass_by_code.get(code, 0)) != 1 or obj_blocks_at(wx, wy):
			return false
	if MT_BLOCK_CODES.has(code):
		return false
	if mob_at(wx, wy) != null or npc_at(wx, wy) != null:
		return false
	var h: Dictionary = STATE.hero()
	if int(h[&"pos"][&"x"]) == wx and int(h[&"pos"][&"y"]) == wy:
		return false
	return true

func npc_pass_at(wx: int, wy: int) -> bool:
	var cx := chunk_of_x(wx)
	var cy := chunk_of_x(wy)
	if not _tables_built:
		_build_code_tables()
	var chunk = get_chunk(cx, cy)
	var code := _code_at(chunk, wx, wy)
	if int(_pass_by_code.get(code, 0)) != 1 or obj_blocks_at(wx, wy):
		return false
	if mob_at(wx, wy) != null or npc_at(wx, wy) != null:
		return false
	var h: Dictionary = STATE.hero()
	if int(h[&"pos"][&"x"]) == wx and int(h[&"pos"][&"y"]) == wy:
		return false
	return true

func tile_cost_fast(wx: int, wy: int) -> float:
	if STATE.state == null:
		return tile_cost(wx, wy)
	var turn := int(STATE.state[&"turn"])
	if turn != _tc_turn:
		_tc_turn = turn
		_tc_cache.clear()
	var key := gkey(wx, wy)
	var got: Variant = _tc_cache.get(key, null)
	if got != null:
		return float(got)
	var v := tile_cost(wx, wy)
	_tc_cache[key] = v
	return v

func tile_cost(wx: int, wy: int) -> float:
	var td = tile_def(tile_at(wx, wy))
	if td == null:
		return 99.0
	var c := float(td.get(&"cost", 1.0))
	var tags: Dictionary = td.get(&"tags", {})
	if tags.get(&"danger", 0):
		c += 1.2
	if not tags.get(&"safe", 0) and not tags.get(&"road", 0) and STATE.night_dark() > 0.2:
		c += 0.25
	for zone in danger_zones():
		if Rng.dist(zone[&"x"], zone[&"y"], wx, wy) <= int(zone[&"r"]):
			c += float(zone[&"add"])
	return c

func obj_at_bump() -> void:
	obj_at_epoch += 1

func obj_at(wx: int, wy: int) -> Variant:
	if not is_same(obj_at_cache_state, STATE.state) or obj_at_cache.size() > 60000 or obj_at_cache.get(&"_epoch", -1) != obj_at_epoch:
		obj_at_cache = {"_epoch": obj_at_epoch}
		obj_at_cache_state = STATE.state
	var key := extra_obj_key(wx, wy)
	if obj_at_cache.has(key):
		return obj_at_cache[key]
	var o = obj_at_calc(wx, wy, key)
	obj_at_cache[key] = o
	return o

func obj_at_calc(wx: int, wy: int, key: String) -> Variant:
	if STATE.state[&"obj_dead"].has(key):
		return null
	var ex: Variant = STATE.state[&"extra_objs"].get(key, null)
	if ex != null and DATA.world[&"objs"].has(ex):
		return {"k": ex, "hp": int(DATA.world[&"objs"][ex].get(&"hp", 1))}
	var ch: String = tile_at(wx, wy)
	var def := ""
	var oc: Variant = DATA.world[&"tile_obj_chance"].get(ch, null)
	if oc != null and WorldGen.cell_hash(wx, wy, 77) < float(oc):
		if ch == "g":
			if WorldGen.cell_hash(wx, wy, 88) < 0.14:
				def = "tree"
			elif WorldGen.cell_hash(wx, wy, 78) < 0.18:
				def = "flower"
			else:
				def = "grass"
		elif ch == "f":
			if WorldGen.cell_hash(wx, wy, 79) < 0.14:
				def = "flower"
			elif WorldGen.cell_hash(wx, wy, 88) < 0.42:
				def = "tree"
		elif ch == "m":
			if WorldGen.cell_hash(wx, wy, 80) < 0.3:
				def = "rock"
			else:
				def = "flower"
		elif ch == "n":
			def = "flower"
		elif ch == "t":
			def = "torch"
		elif ch == "s":
			def = "shell"
		elif ch == "C":
			if WorldGen.cell_hash(wx, wy, 89) < 0.55:
				def = "torch"
			else:
				def = "rock"
		elif ch == "J":
			if WorldGen.cell_hash(wx, wy, 89) < 0.4:
				def = "torch"
			elif WorldGen.cell_hash(wx, wy, 78) < 0.5:
				def = "grass"
			else:
				def = "rock"
		elif ch == "j":
			if WorldGen.cell_hash(wx, wy, 89) < 0.45:
				def = "torch"
			elif WorldGen.cell_hash(wx, wy, 90) < 0.4:
				def = "skull"
			else:
				def = "rock"
		elif ch == "r":
			if WorldGen.cell_hash(wx, wy, 90) < 0.35:
				def = "skull"
			else:
				def = "rock"
		elif ch == "M":
			def = "rock"
		else:
			def = "rock"
	if def == "" and ch == "g" and Towns.orchard_tree_at(wx, wy):
		def = "tree"
	if def == "":
		return null
	return {"k": def, "hp": int(DATA.world[&"objs"][def].get(&"hp", 1))}

func obj_hp_left(wx: int, wy: int) -> int:
	var o = obj_at(wx, wy)
	if o == null:
		return 0
	var dmg := int(world[&"obj_hp"].get(extra_obj_key(wx, wy), 0))
	return maxi(0, int(DATA.world[&"objs"][o[&"k"]].get(&"hp", 1)) - dmg)

func door_state_closed(wx: int, wy: int) -> bool:
	if tile_at(wx, wy) != "D":
		return false
	var val: Variant = STATE.state[&"doors"].get(extra_obj_key(wx, wy), null)
	if val == 0:
		return false
	if mob_at(wx, wy) != null or npc_at(wx, wy) != null:
		return false
	var hero = STATE.hero()
	if hero != null and int(hero[&"pos"][&"x"]) == wx and int(hero[&"pos"][&"y"]) == wy:
		return false
	return true

func door_set(wx: int, wy: int, closed: bool) -> bool:
	if tile_at(wx, wy) != "D":
		return false
	STATE.state[&"doors"][extra_obj_key(wx, wy)] = 0
	if closed:
		STATE.state[&"doors"][extra_obj_key(wx, wy)] = 1
	tiles_dirty_sig.emit(wx, wy)
	light_cache_turn = -1
	return true

func door_toggle(wx: int, wy: int) -> bool:
	if tile_at(wx, wy) != "D":
		return false
	return door_set(wx, wy, not door_state_closed(wx, wy))

func door_close_behind(wx: int, wy: int) -> void:
	if tile_at(wx, wy) != "D":
		return
	if mob_at(wx, wy) != null or npc_at(wx, wy) != null:
		return
	var hero = STATE.hero()
	if hero != null and int(hero[&"pos"][&"x"]) == wx and int(hero[&"pos"][&"y"]) == wy:
		return
	if not STATE.state[&"doors"].has(extra_obj_key(wx, wy)):
		return
	if int(STATE.state[&"doors"][extra_obj_key(wx, wy)]) != 0:
		return
	door_set(wx, wy, true)

var dbg_ix_rebuilds: int = 0
var ent_pack_epoch: int = 0
var on_ent_moved: Callable = Callable()

func ix_rebuild() -> void:
	dbg_ix_rebuilds += 1
	world[&"ix"] = {"m": {}, "n": {}}
	for m in world[&"mobs"]:
		var k := gkey(m[&"x"], m[&"y"])
		if not world[&"ix"][&"m"].has(k):
			world[&"ix"][&"m"][k] = []
		world[&"ix"][&"m"][k].append(m)
	for n in world[&"npcs"]:
		var k2 := gkey(n[&"x"], n[&"y"])
		if not world[&"ix"][&"n"].has(k2):
			world[&"ix"][&"n"][k2] = []
		world[&"ix"][&"n"][k2].append(n)
	world[&"ix_dirty"] = false

static func _ix_bucket_take(b: Array, ent: Dictionary) -> bool:
	var i := b.size() - 1
	while i >= 0:
		if is_same(b[i], ent):
			b.remove_at(i)
			return true
		i -= 1
	return false

func ix_moved(ent: Dictionary, ox: int, oy: int) -> void:
	if world == null:
		return
	if world.get(&"ix", null) == null or bool(world.get(&"ix_dirty", true)):
		return
	var ok := gkey(ox, oy)
	var nk := gkey(ent[&"x"], ent[&"y"])
	if ok == nk:
		return
	var mm: Dictionary = world[&"ix"][&"m"]
	if mm.has(ok):
		var b: Array = mm[ok]
		if _ix_bucket_take(b, ent):
			if b.is_empty():
				mm.erase(ok)
			if not mm.has(nk):
				mm[nk] = []
			mm[nk].append(ent)
			if on_ent_moved.is_valid():
				on_ent_moved.call(ent, ox, oy)
			return
	var nn: Dictionary = world[&"ix"][&"n"]
	if nn.has(ok):
		var b2: Array = nn[ok]
		if _ix_bucket_take(b2, ent):
			if b2.is_empty():
				nn.erase(ok)
			if not nn.has(nk):
				nn[nk] = []
			nn[nk].append(ent)
			if on_ent_moved.is_valid():
				on_ent_moved.call(ent, ox, oy)
			return
	world[&"ix_dirty"] = true

func mob_at(wx: int, wy: int) -> Variant:
	if world == null:
		return null
	if world.get(&"ix", null) == null or world.get(&"ix_dirty", true):
		ix_rebuild()
	var b: Variant = world[&"ix"][&"m"].get(gkey(wx, wy), null)
	if b == null:
		return null
	for m in b:
		if int(m[&"hp"]) > 0:
			return m
	return null

func npc_at(wx: int, wy: int) -> Variant:
	if world == null:
		return null
	if world.get(&"ix", null) == null or world.get(&"ix_dirty", true):
		ix_rebuild()
	var b: Variant = world[&"ix"][&"n"].get(gkey(wx, wy), null)
	if b == null or b.is_empty():
		return null
	return b[0]

func ent_any_at(wx: int, wy: int) -> Variant:
	var m: Variant = mob_at(wx, wy)
	if m != null and int(m[&"hp"]) > 0:
		return m
	var n: Variant = npc_at(wx, wy)
	if n != null and (not n.has(&"hp") or int(n[&"hp"]) > 0):
		return n
	return null

func add_mob(m) -> void:
	world[&"mobs"].append(m)
	world[&"ix_dirty"] = true
	ent_pack_epoch += 1

func add_npc(n) -> void:
	world[&"npcs"].append(n)
	world[&"ix_dirty"] = true
	ent_pack_epoch += 1

func ix_zap(_ev) -> void:
	world[&"ix_dirty"] = true

func mob_near(wx: int, wy: int, r: int) -> bool:
	for m in world[&"mobs"]:
		if int(m[&"hp"]) <= 0:
			continue
		if Rng.dist(int(m[&"x"]), int(m[&"y"]), wx, wy) <= r:
			return true
	return false

func ground_rank(g: Dictionary) -> int:
	var kind_rank: Dictionary = {"chest": 0, "gold": 1, "plant": 2, "item": 3}
	var base: int = kind_rank.get(g[&"kind"], 4)
	var tie := 0
	if g.has(&"it") and g[&"it"] != null and g[&"it"].has(&"id"):
		tie = int(g[&"it"][&"id"]) % 100000
	elif g[&"kind"] == "gold" and g.has(&"n"):
		tie = 50000 - mini(49999, int(g[&"n"]))
	return base * 100000 + tie

func ground_at(wx: int, wy: int) -> Variant:
	var best: Variant = null
	for g in world[&"ground"]:
		if int(g[&"x"]) != wx or int(g[&"y"]) != wy:
			continue
		if best != null and ground_rank(best) <= ground_rank(g):
			continue
		best = g
	return best

func ground_clean() -> int:
	var before: int = world[&"ground"].size()
	var keep := []
	for g in world[&"ground"]:
		if g[&"kind"] == "gold":
			if int(g.get(&"n", 0)) > 0:
				keep.append(g)
		elif g[&"kind"] == "item" or g[&"kind"] == "plant":
			if g[&"it"] != null and (not g[&"it"].has(&"n") or int(g[&"it"].get(&"n", 1)) > 0):
				keep.append(g)
		elif g[&"kind"] == "chest":
			if g[&"it"] != null:
				keep.append(g)
		else:
			keep.append(g)
	world[&"ground"] = keep
	return before - keep.size()

func mark_vis(wx: int, wy: int) -> void:
	var gx := wx - _vis_hx + _vis_r + 1
	if gx < 0 or gx >= _vis_r * 2 + 3:
		return
	var gy := wy - _vis_hy + _vis_r + 1
	if gy < 0 or gy >= _vis_r * 2 + 3:
		return
	var gi := gy * (_vis_r * 2 + 3) + gx
	if _vis_grid[gi] == 1:
		return
	_vis_grid[gi] = 1
	var chunk = _chunk_nogen(wx, wy)
	if chunk != null:
		var idx: int = (wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS)
		if chunk[&"seen"][idx] != 1:
			chunk[&"seen_n"] = int(chunk.get(&"seen_n", 0)) + 1
			chunk[&"seen"][idx] = 1
			if _dirty_batching:
				_dirty_queued = true
			else:
				tiles_dirty_sig.emit(wx, wy)

func view_range() -> int:
	var base: int = clampi(int(SET.getv("view_rad")), 8, 72)
	var hero = STATE.hero()
	if hero != null:
		base += Skills.tree_rank(hero, "scout1") * 4
		if WORLD.z() >= 1 or STATE.night_dark() > 0.25:
			base += Skills.tree_rank(hero, "night_vision") * 4
	if WORLD.z() >= 1:
		return maxi(2, int(round(clampf(base * 0.4, 8.0, 16.0))))
	return maxi(2, mini(base, 72))

func tile_code_fast(wx: int, wy: int) -> int:
	var chunk = get_chunk(chunk_of_x(wx), chunk_of_x(wy))
	var t: String = chunk[&"t"]
	return t.unicode_at((wy - int(chunk[&"cy"]) * DATA.CS) * DATA.CS + (wx - int(chunk[&"cx"]) * DATA.CS))

func pass_flag_pub(code: int) -> int:
	if not _tables_built:
		_build_code_tables()
	return int(_pass_by_code.get(code, 0))

var _fov_active: bool = false
var _fov_queued: int = 0
var _fov_idx: int = 0
var _fov_nr: int = 0
var _fov_nrf: float = 0.0
var _fov_step: float = 0.5
var _fov_hxf: float = 0.0
var _fov_hyf: float = 0.0
var _fov_rf: float = 0.0
var _fc_chunk: Variant = null
var _fc_x: int = -2147483647
var _fc_y: int = -2147483647
var _fc_t: String = ""
var _fc_base: int = 0
var _vis_snap: PackedByteArray = PackedByteArray()
var _snap_hx: int = 0
var _snap_hy: int = 0
var _snap_r: int = 0

func fov() -> void:
	if STATE.state == null or STATE.hero() == null:
		return
	if _fov_active:
		_fov_queued += 1
		return
	_fov_begin()
	fov_pump(Turn.frame_deadline())

func fov_busy() -> bool:
	return _fov_active

func reset_fov_sched() -> void:
	_fov_active = false
	_fov_queued = 0
	_vis_snap.resize(0)
	_dirty_batching = false
	_dirty_queued = false

func fov_pump(deadline: int) -> void:
	while _fov_active:
		if not _fov_rays(deadline):
			return
		_fov_finish()
		if _fov_queued > 0 and STATE.state != null and STATE.hero() != null:
			_fov_queued -= 1
			_fov_begin()

func _fov_begin() -> void:
	_fov_active = true
	_fov_idx = 0
	var hero: Dictionary = STATE.hero()
	_vis_snap = _vis_grid.duplicate()
	_snap_hx = _vis_hx
	_snap_hy = _vis_hy
	_snap_r = _vis_r
	var r := view_range()
	_vis_hx = int(hero[&"pos"][&"x"])
	_vis_hy = int(hero[&"pos"][&"y"])
	_vis_r = r
	var side := r * 2 + 3
	_vis_grid.resize(side * side)
	_vis_grid.fill(0)
	_dirty_batching = true
	_dirty_queued = false
	if not _tables_built:
		_build_code_tables()
	mark_vis(_vis_hx, _vis_hy)
	_fov_nr = 72 + r * 6
	_fov_step = 0.5
	if r > 20:
		_fov_step = 1.0
	_fov_nrf = float(_fov_nr)
	_fov_hxf = float(_vis_hx)
	_fov_hyf = float(_vis_hy)
	_fov_rf = float(r)
	_fc_chunk = null
	_fc_x = -2147483647
	_fc_y = -2147483647
	_fc_t = ""
	_fc_base = 0

func _fov_finish() -> void:
	_fov_active = false
	_vis_snap.resize(0)
	_dirty_batching = false
	if _dirty_queued:
		_dirty_queued = false
		tiles_dirty_sig.emit(_vis_hx, _vis_hy)

func _fov_rays(deadline: int) -> bool:
	var cs := DATA.CS
	var side_w := _vis_r * 2 + 3
	while _fov_idx < _fov_nr:
		var a := float(_fov_idx) / _fov_nrf * TAU
		var dx := cos(a)
		var dy := sin(a)
		var t := 0.4
		while t <= _fov_rf:
			var tx := int(round(_fov_hxf + dx * t))
			var ty := int(round(_fov_hyf + dy * t))
			var cx := chunk_of_x(tx)
			var cy := chunk_of_x(ty)
			if cx != _fc_x or cy != _fc_y:
				_fc_chunk = get_chunk(cx, cy)
				_fc_t = _fc_chunk[&"t"]
				_fc_x = cx
				_fc_y = cy
				_fc_base = int(_fc_chunk[&"cy"]) * cs * cs + int(_fc_chunk[&"cx"]) * cs
			var ti := ty * cs + tx - _fc_base
			var code := _fc_t.unicode_at(ti)
			var gx := tx - _vis_hx + _vis_r + 1
			var gy := ty - _vis_hy + _vis_r + 1
			var gi := gy * side_w + gx
			if _vis_grid[gi] != 1:
				_vis_grid[gi] = 1
				if _fc_chunk[&"seen"][ti] != 1:
					_fc_chunk[&"seen_n"] = int(_fc_chunk.get(&"seen_n", 0)) + 1
					_fc_chunk[&"seen"][ti] = 1
					_dirty_queued = true
			var blocked := false
			if code < 128:
				if _opq_lut[code] == 1:
					blocked = true
			elif int(_opq_by_code.get(code, 0)) == 1:
				blocked = true
			elif code == _door_code and door_state_closed(tx, ty):
				blocked = true
			if blocked:
				break
			t += _fov_step
		_fov_idx += 1
		if Turn.deadline_hit(deadline):
			return false
	return true

func vis_has(wx: int, wy: int) -> bool:
	var hx := _vis_hx
	var hy := _vis_hy
	var r := _vis_r
	var grid := _vis_grid
	if _fov_active:
		hx = _snap_hx
		hy = _snap_hy
		r = _snap_r
		grid = _vis_snap
	var gx := wx - hx + r + 1
	if gx < 0 or gx >= r * 2 + 3:
		return false
	var gy := wy - hy + r + 1
	if gy < 0 or gy >= r * 2 + 3:
		return false
	return grid[gy * (r * 2 + 3) + gx] == 1

func light_sources() -> Array:
	if STATE.state == null:
		return []
	if light_cache_turn == int(STATE.state[&"turn"]) and light_cache_z == WORLD.z():
		return light_cache
	var out := []
	if WORLD.z() < 1:
		for t in world[&"towns"]:
			out.append({"x": t[&"x"], "y": t[&"y"], "r": 16, "l": 0.95})
		for p in world[&"pois"]:
			if p[&"k"] == "camp":
				out.append({"x": p[&"x"], "y": p[&"y"], "r": 6, "l": 0.85})
			elif p[&"k"] == "rift":
				out.append({"x": p[&"x"], "y": p[&"y"], "r": 9, "l": 0.7, "rift": 1})
	var hero = STATE.hero()
	if hero != null:
		var cx0 := chunk_of_x(int(hero[&"pos"][&"x"]))
		var cy0 := chunk_of_x(int(hero[&"pos"][&"y"]))
		var code_c: int = "c".unicode_at(0)
		var code_t: int = "t".unicode_at(0)
		var code_C: int = "C".unicode_at(0)
		var code_F: int = "F".unicode_at(0)
		var code_J: int = "J".unicode_at(0)
		for cy in range(cy0 - 1, cy0 + 2):
			for cx in range(cx0 - 1, cx0 + 2):
				var ck: Variant = world[&"chunks"].get(chunk_key(cx, cy), null)
				if ck == null:
					continue
				var ct: String = ck[&"t"]
				for idx in range(ct.length()):
					var code := ct.unicode_at(idx)
					var wx: int = cx * DATA.CS + (idx % DATA.CS)
					@warning_ignore("integer_division")
					var wy: int = cy * DATA.CS + idx / DATA.CS
					if code == code_c:
						out.append({"x": wx, "y": wy, "r": 11, "l": 0.9})
					elif code == code_t or code == code_C or code == code_F or code == code_J:
						var o = obj_at(wx, wy)
						if o != null and o[&"k"] == "torch":
							out.append({"x": wx, "y": wy, "r": 9, "l": 0.88, "torch": 1})
		for ok in STATE.state[&"extra_objs"].keys():
			var kind_v = STATE.state[&"extra_objs"][ok]
			if kind_v != "torch" and kind_v != "lantern":
				continue
			var zpos: int = ok.find(":")
			var key_z := 0
			if zpos >= 0:
				key_z = int(ok.substr(0, zpos))
			if key_z != WORLD.z():
				continue
			var xy: String = ok
			if zpos >= 0:
				xy = ok.substr(zpos + 1)
			var parts: PackedStringArray = xy.split(",")
			var ox := int(parts[0])
			var oy := int(parts[1])
			if abs(ox - int(hero[&"pos"][&"x"])) > 48 or abs(oy - int(hero[&"pos"][&"y"])) > 48:
				continue
			out.append({"x": ox, "y": oy, "r": 9, "l": 0.85, "torch": 1})
	light_cache = out
	light_cache_turn = int(STATE.state[&"turn"])
	light_cache_z = WORLD.z()
	light_source_grid = {}
	for source in out:
		var sx := int(source[&"x"])
		var sy := int(source[&"y"])
		var radius := int(source[&"r"])
		var bx0 := (sx - radius) >> 4
		var bx1 := (sx + radius) >> 4
		var by0 := (sy - radius) >> 4
		var by1 := (sy + radius) >> 4
		for by in range(by0, by1 + 1):
			for bx in range(bx0, bx1 + 1):
				var bucket_key := WorldStore.gkey(bx, by)
				if not light_source_grid.has(bucket_key):
					light_source_grid[bucket_key] = []
				light_source_grid[bucket_key].append(source)
	return out

static func light_falloff(l: float, r: float, d: float) -> float:
	if d >= r:
		return 0.0
	return l * (1.0 - d / r)

func hero_torch_lit() -> bool:
	var hero = STATE.hero()
	if hero == null or not hero.get(&"torch_on", 0):
		return false
	var found := false
	for it in hero[&"bag"]:
		if it is Dictionary and it.get(&"torch", 0):
			found = true
	for slot in DATA.HAND_SLOT_KEYS:
		var git: Variant = hero[&"gear"].get(slot, null)
		if git != null and git.get(&"torch", 0):
			found = true
	if not found:
		hero[&"torch_on"] = 0
	return found

const SEE_LIGHT: float = 0.3
const TORCH_R: float = 12.0

func light_at(wx: int, wy: int) -> float:
	var v := STATE.ambient_light()
	if v >= 1.0:
		return 1.0
	var t := 0
	if STATE.state != null:
		t = int(STATE.state[&"turn"])
	var zv := z()
	if t != light_at_turn or zv != light_at_z:
		light_at_cache.clear()
		light_at_turn = t
		light_at_z = zv
	var key := wx * 2097152 + (wy + 1048576)
	if light_at_cache.has(key):
		return light_at_cache[key]
	light_sources()
	var srcs: Array = light_source_grid.get(WorldStore.gkey(wx >> 4, wy >> 4), [])
	for s in srcs:
		if abs(wx - int(s[&"x"])) > int(s[&"r"]) or abs(wy - int(s[&"y"])) > int(s[&"r"]):
			continue
		var d := Rng.dist(wx, wy, int(s[&"x"]), int(s[&"y"]))
		if d > int(s[&"r"]):
			continue
		var l := light_falloff(float(s[&"l"]), float(s[&"r"]), float(d))
		if l > v:
			v = l
	if hero_torch_lit():
		var hero = STATE.hero()
		var td := Rng.dist(wx, wy, int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"]))
		if td <= int(TORCH_R):
			var tl := light_falloff(1.0, TORCH_R, float(td))
			if tl > v:
				v = tl
	light_at_cache[key] = v
	return v

func lit_here(wx: int, wy: int) -> bool:
	return light_at(wx, wy) >= SEE_LIGHT

func ensure_area(wx: int, wy: int) -> void:
	var cx := chunk_of_x(wx)
	var cy := chunk_of_x(wy)
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			get_chunk(cx + dx, cy + dy)

func ensure_line(x0: int, y0: int, x1: int, y1: int) -> void:
	var tmp_d := maxi(absi(x1 - x0), absi(y1 - y0))
	@warning_ignore("integer_division")
	var steps := int(ceil(float(tmp_d) / 14.0))
	for idx in range(steps + 1):
		var tmp_t: float = 0.0
		if steps > 0:
			tmp_t = float(idx) / float(steps)
		ensure_area(int(round(float(x0) + float(x1 - x0) * tmp_t)), int(round(float(y0) + float(y1 - y0) * tmp_t)))

func ensure_chunks(force_all: bool = false) -> void:
	if STATE.state == null or STATE.hero() == null:
		return
	var hero = STATE.hero()
	var cx := chunk_of_x(int(hero[&"pos"][&"x"]))
	var cy := chunk_of_x(int(hero[&"pos"][&"y"]))
	var cur = get_chunk(cx, cy)
	cur[&"visited"] = 1
	var pending := []
	for dy in range(-2, 3):
		for dx in range(-2, 3):
			var key := chunk_key(cx + dx, cy + dy)
			if world[&"chunks"].has(key):
				continue
			if force_all or max(abs(dx), abs(dy)) <= 1:
				get_chunk(cx + dx, cy + dy)
			else:
				pending.append([cx + dx, cy + dy])
	for count in range(mini(pending.size(), clampi(int(SET.getv("gen_budget")), 1, 8))):
		get_chunk(pending[count][0], pending[count][1])
	chunk_cull_radius(cx, cy)

func chunk_cull_radius(cx: int, cy: int) -> void:
	var keep_r := clampi(int(round(float(SET.getv("cull_rad")))), 3, 14)
	var dead := []
	for key in world[&"chunks"].keys():
		var c = world[&"chunks"][key]
		var dc := maxi(absi(int(c[&"cx"]) - cx), absi(int(c[&"cy"]) - cy))
		if dc <= keep_r:
			continue
		dead.append(key)
	for key in dead:
		var c2 = world[&"chunks"][key]
		prune_chunk_entities(c2)
		world[&"chunks"].erase(key)
	chunks_cache_clear()

func prune_chunk_entities(c: Dictionary) -> void:
	var x0: int = c[&"cx"] * DATA.CS
	var y0: int = c[&"cy"] * DATA.CS
	var keep_mobs := []
	for m in world[&"mobs"]:
		if int(m[&"x"]) < x0 or int(m[&"x"]) >= x0 + DATA.CS or int(m[&"y"]) < y0 or int(m[&"y"]) >= y0 + DATA.CS:
			keep_mobs.append(m)
		elif m.get(&"boss", false) or m.get(&"rival_mob", false) or m.get(&"goal", 0):
			keep_mobs.append(m)
	world[&"mobs"] = keep_mobs
	var keep_npcs := []
	for n in world[&"npcs"]:
		if int(n[&"x"]) < x0 or int(n[&"x"]) >= x0 + DATA.CS or int(n[&"y"]) < y0 or int(n[&"y"]) >= y0 + DATA.CS:
			keep_npcs.append(n)
		elif not n.get(&"wander", 0) or n.get(&"spec", 0) or n.get(&"anchor", null) != null:
			keep_npcs.append(n)
	world[&"npcs"] = keep_npcs
	world[&"ix_dirty"] = true

func swap_world_layer(new_z: int) -> void:
	if world == null or int(world.get(&"z", 0)) == new_z:
		return
	var old_z: int = int(world.get(&"z", 0))
	stash_layer(old_z)
	layer_stash_trim(new_z, -1)
	var next: Variant = world[&"layers"].get(str(new_z), null)
	if next == null:
		next = {"chunks": {}, "mobs": [], "npcs": [], "ground": []}
	world[&"layers"][str(new_z)] = null
	world[&"chunks"] = next[&"chunks"]
	world[&"mobs"] = next[&"mobs"]
	world[&"npcs"] = next[&"npcs"]
	world[&"ground"] = next[&"ground"]
	world[&"z"] = new_z
	chunks_cache_clear()
	var hero = STATE.hero()
	if hero != null:
		hero[&"pos"][&"z"] = new_z
	world[&"ix"] = null
	obj_at_bump()
	vis = {}
	light_cache_turn = -1
	ensure_chunks(true)
	fov()

func stash_layer(zv: int) -> void:
	var keep := {}
	var kept := 0
	var keys: Array = world[&"chunks"].keys()
	keys.sort_custom(func(a, b):
		var sa: int = world[&"chunks"][a].get(&"seen_n", 0)
		var sb: int = world[&"chunks"][b].get(&"seen_n", 0)
		return sa > sb)
	for key in keys:
		var c = world[&"chunks"][key]
		if kept >= 220 and int(c.get(&"seen_n", 0)) <= 0:
			continue
		if kept >= 260:
			continue
		keep[key] = c
		kept += 1
	world[&"layers"][str(zv)] = {"chunks": keep, "mobs": world[&"mobs"], "npcs": world[&"npcs"], "ground": world[&"ground"]}

func layer_stash_trim(keep_a: int, keep_b: int) -> void:
	var keys: Array = world[&"layers"].keys()
	if keys.size() <= 3:
		return
	var save := {}
	if keep_a >= 0:
		save[str(keep_a)] = 1
	if keep_b >= 0:
		save[str(keep_b)] = 1
	save["0"] = 1
	var kept_u := 0
	keys.sort_custom(func(a, b): return int(a) > int(b))
	for k in keys:
		if save.has(k):
			continue
		if k != "0" and kept_u < 2:
			kept_u += 1
			continue
		world[&"layers"].erase(k)

func town_edge_dist(wx: int, wy: int) -> float:
	var current_z := z()
	if not is_same(_town_edge_cache_state, STATE.state) or current_z != _town_edge_cache_z:
		town_edge_cache.clear()
		town_edge_cache_order.clear()
		_town_edge_cache_state = STATE.state
		_town_edge_cache_z = current_z
	var edge_key := wx * 2097152 + (wy + 1048576)
	if town_edge_cache.has(edge_key):
		return float(town_edge_cache[edge_key])
	var sx := int(round(float(wx - 48) / DATA.TSEC))
	var sy := int(round(float(wy - 48) / DATA.TSEC))
	var best := 99999.0
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if not Towns.has_town(sx + dx, sy + dy):
				continue
			var sh = Towns.town_shape(sx + dx, sy + dy)
			var p = Towns.town_pos(sx + dx, sy + dy)
			var d := Rng.fdist(float(p[&"x"]), float(p[&"y"]), float(wx), float(wy))
			var edge := d - float(sh[&"r_max"])
			if edge < best:
				best = edge
	if town_edge_cache.size() >= 16384:
		var old_edge_key: int = town_edge_cache_order.pop_front()
		town_edge_cache.erase(old_edge_key)
	town_edge_cache[edge_key] = best
	town_edge_cache_order.append(edge_key)
	return best

func town_dist(wx: int, wy: int) -> float:
	var sx := int(round(float(wx - 48) / DATA.TSEC))
	var sy := int(round(float(wy - 48) / DATA.TSEC))
	var best := 99999.0
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if not Towns.has_town(sx + dx, sy + dy):
				continue
			var p = Towns.town_pos(sx + dx, sy + dy)
			var d := Rng.fdist(float(p[&"x"]), float(p[&"y"]), float(wx), float(wy))
			if d < best:
				best = d
	return best

func safe_zone_at(wx: int, wy: int) -> bool:
	if world != null and int(world.get(&"z", 0)) != 0:
		return false
	return town_edge_dist(wx, wy) < 2.5

func nearest_town() -> Variant:
	var hero = STATE.hero()
	var best: Variant = null
	var bd := 99999
	for t in world[&"towns"]:
		var d := Rng.dist(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"]), int(t[&"x"]), int(t[&"y"]))
		if d < bd:
			bd = d
			best = t
	return best

func town_at(wx: int, wy: int) -> String:
	for t in world[&"towns"]:
		if Rng.dist(int(t[&"x"]), int(t[&"y"]), wx, wy) <= int(t.get(&"r", DATA.TOWN_R)):
			return t[&"name"]
	return "town"
