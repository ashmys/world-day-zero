class_name Pop
extends RefCounted

# Port of world_live.js chunk_pop + gen_fauna.js — entity & plant population of a fresh chunk.

static func local_towns(chunk: Dictionary) -> Array:
	var out := []
	var s0 := WORLD.chunk_of_x(int(chunk["cx"]) * DATA.CS) - 1
	var s1 := WORLD.chunk_of_x(int(chunk["cx"]) * DATA.CS + DATA.CS - 1) + 1
	var t0 := WORLD.chunk_of_x(int(chunk["cy"]) * DATA.CS) - 1
	var t1 := WORLD.chunk_of_x(int(chunk["cy"]) * DATA.CS + DATA.CS - 1) + 1
	for sy in range(t0, t1 + 1):
		for sx in range(s0, s1 + 1):
			if not Towns.has_town(sx, sy):
				continue
			var sh := Towns.town_shape(sx, sy)
			var p := Towns.town_pos(sx, sy)
			out.append({"x": int(p["x"]), "y": int(p["y"]), "r": float(sh["r_max"])})
	return out

static func chunk_mob_count(chunk: Dictionary) -> int:
	var x0: int = int(chunk["cx"]) * DATA.CS
	var y0: int = int(chunk["cy"]) * DATA.CS
	var count := 0
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) > 0 and int(m["x"]) >= x0 and int(m["x"]) < x0 + DATA.CS and int(m["y"]) >= y0 and int(m["y"]) < y0 + DATA.CS:
			count += 1
	return count

static func chunk_pop(chunk: Dictionary) -> void:
	var towns_l := local_towns(chunk)
	var mob_cnt := chunk_mob_count(chunk)
	var rng := STATE.rng
	for ly in range(0, DATA.CS, 2):
		for lx in range(0, DATA.CS, 2):
			var jx := int(WorldGen.cell_hash(int(chunk["cx"]) * DATA.CS + lx, int(chunk["cy"]) * DATA.CS + ly, 91) * 2.0)
			var jy := int(WorldGen.cell_hash(int(chunk["cx"]) * DATA.CS + lx, int(chunk["cy"]) * DATA.CS + ly, 92) * 2.0)
			var wx: int = int(chunk["cx"]) * DATA.CS + lx + jx
			var wy: int = int(chunk["cy"]) * DATA.CS + ly + jy
			var ch: String = chunk["t"][(ly + jy) * DATA.CS + (lx + jx)]
			var td = WORLD.tile_def(ch)
			if td == null or int(td.get("pass", 0)) != 1:
				continue
			if "tRbHUDFuLVEOW".find(ch) >= 0:
				continue
			var in_town := false
			for t in towns_l:
				if Rng.dist(int(t["x"]), int(t["y"]), wx, wy) < int(float(t.get("r", DATA.TOWN_R))) + 3:
					in_town = true
			if in_town or WORLD.safe_zone_at(wx, wy):
				continue
			if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
				continue
			if WORLD.obj_blocks_at(wx, wy):
				continue
			var spawn_mul: float = float(WorldGen.region_theme_at(wx, wy)["spawn_mul"])
			if mob_cnt < 4 and rng.chance(0.024 * STATE.eff_mob() * spawn_mul) and not WORLD.mob_near(wx, wy, 3):
				var mb := Ents.gen_mob(WORLD.danger_at(wx, wy), false, "")
				mb["x"] = wx
				mb["y"] = wy
				WORLD.add_mob(mb)
				mob_cnt += 1
				continue
			if WORLD.npc_at(wx, wy) != null or WORLD.mob_near(wx, wy, 2):
				continue
			if rng.chance(0.014):
				var wrole: String = rng.pick(DATA.WANDER_ROLES)
				if wrole == "raider" and WORLD.safe_zone_at(wx, wy):
					wrole = "traveler"
				var wn := Ents.gen_npc_wander(wrole, wx, wy)
				WORLD.add_npc(wn)
				continue
			if "gfm".find(ch) >= 0:
				var plant_p := 0.016
				if ch == "g":
					plant_p = 0.024
				if ch == "f":
					plant_p = 0.028
				if ch == "m":
					plant_p = 0.02
				if rng.chance(plant_p):
					WORLD.world["ground"].append({"kind": "plant", "x": wx, "y": wy, "it": Items.gen_food_item(ch)})
	animal_pop(int(chunk["cx"]), int(chunk["cy"]), ["g", "f", "h", "n"])

# ---- Fauna ----

static func fauna_for_tile(ch: String) -> Array:
	var biome_name: String = DATA.FAUNA_TILE_BIOMES.get(ch, "")
	if biome_name != "" and DATA.BIOME_FAUNA.has(biome_name):
		return (DATA.BIOME_FAUNA[biome_name] as Array).duplicate()
	return (DATA.FAUNA_TILES.get(ch, []) as Array).duplicate()

static func gen_animal(kind: String, wx: int, wy: int) -> Dictionary:
	var bp = DATA.bp_get("fauna", kind)
	if bp == null:
		bp = DATA.bp_get("fauna", "sheep")
	var st: Dictionary = bp["stats"]
	var a: Dictionary = DATA.bp_spawn("fauna", bp["id"], {
		"id": STATE.uid(), "kind": kind, "x": wx, "y": wy, "name": kind,
		"fac": "beast", "hp": int(st["hp"]), "hp_max": int(st["hp"]),
		"atk": int(st["atk"]), "def": int(st["def"]), "xp": 2, "gold": 0,
		"danger": 1, "range": 0, "ammo": 0, "prey": 1, "calm": 1, "icon": bp["icon"],
		"age": 1 + Rng.hash_str("aa" + str(STATE.uid())) % 6,
		"lifespan": 70 + Rng.hash_str("lf" + str(STATE.uid())) % 31,
	})
	Ents.ent_job_init(a)
	return a

static func animal_pop(cx: int, cy: int, tile_chars: Array) -> int:
	var spots := []
	for ch in tile_chars:
		var kinds := fauna_for_tile(ch)
		if kinds.is_empty():
			continue
		var ck = WORLD.world["chunks"].get(WORLD.chunk_key(cx, cy), null)
		if ck == null:
			continue
		for idx in range(ck["t"].length()):
			if ck["t"][idx] == ch:
				spots.append({"t_idx": idx, "kinds": kinds})
	if spots.is_empty():
		return 0
	var plan := []
	STATE.rng.with_rng(STATE.rng.seed_text + "fauna" + str(cx) + "_" + str(cy), func():
		var want := 1 + STATE.rng.roll(0, 2)
		for count in range(want):
			var si := STATE.rng.roll(0, spots.size() - 1)
			var spot: Dictionary = spots[si]
			plan.append({"t_idx": spot["t_idx"], "kind": STATE.rng.pick(spot["kinds"])})
	)
	var made := 0
	var mid_x: int = cx * DATA.CS + DATA.CS / 2
	var mid_y: int = cy * DATA.CS + DATA.CS / 2
	for p in plan:
		var wx: int = cx * DATA.CS + int(p["t_idx"]) % DATA.CS
		var wy: int = cy * DATA.CS + int(float(p["t_idx"]) / float(DATA.CS))
		if not WORLD.passable(wx, wy) or WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
			continue
		if fauna_count_near({"x": mid_x, "y": mid_y}, 48) >= 18:
			continue
		WORLD.add_mob(gen_animal(p["kind"], wx, wy))
		made += 1
	return made

static func fauna_count_near(pos: Dictionary, r: int) -> int:
	var count := 0
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) > 0 and m.get("prey", 0) and Rng.dist(int(m["x"]), int(m["y"]), int(pos["x"]), int(pos["y"])) <= r:
			count += 1
	return count

static func fauna_spawn_tick() -> void:
	var hero = STATE.hero()
	if fauna_count_near(hero["pos"], 40) >= 6:
		return
	if float(WorldGen.region_theme_at(int(hero["pos"]["x"]), int(hero["pos"]["y"]))["spawn_mul"]) < 0.5 and not STATE.rng.chance(0.5):
		return
	var want := 1 + STATE.rng.roll(0, 2)
	for count in range(20):
		if want <= 0:
			break
		var wx: int = int(hero["pos"]["x"]) + STATE.rng.roll(-14, 14)
		var wy: int = int(hero["pos"]["y"]) + STATE.rng.roll(-14, 14)
		var dv := Rng.dist(wx, wy, int(hero["pos"]["x"]), int(hero["pos"]["y"]))
		if dv < 6 or dv > 14:
			continue
		if not WORLD.chunk_ready(wx, wy) or not WORLD.passable(wx, wy):
			continue
		if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
			continue
		var kinds := fauna_for_tile(WORLD.tile_at(wx, wy))
		if kinds.is_empty():
			continue
		WORLD.add_mob(gen_animal(STATE.rng.pick(kinds), wx, wy))
		want -= 1

static func uchunk_pop(chunk: Dictionary) -> void:
	var depth: int = maxi(1, WORLD.z())
	var band := WorldGen.cave_band(depth)
	var danger := clampi(WORLD.danger_level(int(chunk["cx"]) * DATA.CS + 12, int(chunk["cy"]) * DATA.CS + 12, depth), 1, 19)
	var cap := 1 + STATE.rng.roll(0, 2) + mini(3, depth - 1)
	for attempt in range(10):
		if cap <= 0:
			break
		var lx := STATE.rng.roll(0, DATA.CS - 1)
		var ly := STATE.rng.roll(0, DATA.CS - 1)
		var wx: int = int(chunk["cx"]) * DATA.CS + lx
		var wy: int = int(chunk["cy"]) * DATA.CS + ly
		if WORLD.tile_at(wx, wy) != band["floor"]:
			continue
		if WORLD.mob_at(wx, wy) != null or WORLD.mob_near(wx, wy, 3):
			continue
		var gm := Ents.gen_mob(danger, false, "")
		gm["x"] = wx
		gm["y"] = wy
		WORLD.add_mob(gm)
		cap -= 1
