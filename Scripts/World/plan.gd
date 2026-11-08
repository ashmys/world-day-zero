class_name Plan
extends RefCounted

static func find_wild_open(wx: int, wy: int) -> bool:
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

static func find_wild(bx: int, by: int, _salt: int) -> Dictionary:
	for count in range(270):
		var rad := 14
		if count >= 180:
			rad = 110
		elif count >= 90:
			rad = 54
		var rx: int = bx + STATE.rng.roll(-rad, rad)
		var ry: int = by + STATE.rng.roll(-rad, rad)
		if not find_wild_open(rx, ry):
			continue
		if WORLD.town_edge_dist(rx, ry) < 5.0:
			continue
		if WorldGen.river_char(rx, ry, "g") != "":
			continue
		return {"x": rx, "y": ry}
	return {"x": bx, "y": by}

static func spaced_spot(spot: Dictionary, min_d: int) -> Dictionary:
	var out := spot
	for count in range(10):
		var ok := true
		for p in WORLD.world["pois"]:
			if Rng.dist(int(p["x"]), int(p["y"]), int(out["x"]), int(out["y"])) < min_d:
				ok = false
		if ok:
			return out
		var nxt := find_wild(int(out["x"]) + STATE.rng.roll(-30, 30), int(out["y"]) + STATE.rng.roll(-30, 30), 700 + count)
		out = nxt
	return out

static func world_span() -> int:
	return 240 + int(STATE.state["size"]) * 120

static func plan_world() -> void:
	WorldGen.reset_caches()
	Towns.town_caches_reset()
	WORLD.fresh_world()
	var rng := STATE.rng
	var size := int(STATE.state["size"])
	for act in range(1, size + 1):
		var ang := float(Rng.hash_str(str(STATE.state["seed_text"]) + "ang" + str(act)) % 3600) / 3600.0 * PI * 2.0
		var rad := 40 + act * 42
		var spot := spaced_spot(find_wild(int(round(cos(ang) * float(rad))), int(round(sin(ang) * float(rad))), act), 26)
		var is_final := act == size
		var bosses: Array = STATE.state["act_bosses"]
		var bname: String = ""
		if act - 1 < bosses.size():
			bname = str(bosses[act - 1])
		var lair_name := "Lair of " + bname
		if is_final:
			bname = STATE.state["threat"]["name"]
			lair_name = STATE.state["threat"]["lair_txt"]
		var boss := Ents.gen_mob(Quests.danger_for(act), true, bname)
		WORLD.world["pois"].append({
			"k": "lair", "act": act, "x": spot["x"], "y": spot["y"],
			"name": lair_name, "final": is_final, "boss": boss,
		})
	for idx in range(STATE.state["act_goals"].size()):
		var goal: Dictionary = STATE.state["act_goals"][idx]
		var act := idx + 1
		if goal["t"] == "find":
			var sp := spaced_spot(find_wild(40 + act * 34, -24 - act * 12, act * 7 + 1), 26)
			var relic := Items.gen_item(act, "trinket")
			relic["name"] = "Relic of " + STATE.state["world"]["name"]
			relic["relic"] = act
			relic["icon"] = "star"
			WORLD.world["pois"].append({"k": "ruin", "act": act, "x": sp["x"], "y": sp["y"], "name": "Old Ruins", "ground": [{"kind": "chest", "goal": act, "it": relic}]})
		if goal["t"] == "seal":
			var sp2 := spaced_spot(find_wild(-32 - act * 14, 40 + act * 17, act * 13 + 5), 26)
			WORLD.world["pois"].append({"k": "rift", "act": act, "x": sp2["x"], "y": sp2["y"], "name": "Rift"})
	var span := world_span()
	var rift_count := 0
	for p in WORLD.world["pois"]:
		if p["k"] == "rift":
			rift_count += 1
	for idx in range(rift_count, 2 + int(size / 3.0)):
		var spot_rift := spaced_spot(find_wild(rng.roll(-span, span), rng.roll(-span, span), 100 + idx), 30)
		WORLD.world["pois"].append({"k": "rift", "x": spot_rift["x"], "y": spot_rift["y"], "name": "Rift"})
	var ruin_count := 0
	for p in WORLD.world["pois"]:
		if p["k"] == "ruin":
			ruin_count += 1
	for jdx in range(ruin_count, 3 + size):
		var spot_ruin := spaced_spot(find_wild(rng.roll(-span, span), rng.roll(-span, span), 200 + jdx), 30)
		WORLD.world["pois"].append({"k": "ruin", "x": spot_ruin["x"], "y": spot_ruin["y"], "name": "Ruins", "ground": [{"kind": "chest", "it": Items.gen_item(rng.roll(1, 2), "")}]})
	for camp in range(4 + size):
		var spot_camp := spaced_spot(find_wild(rng.roll(-span, span), rng.roll(-span, span), 300 + camp), 24)
		WORLD.world["pois"].append({"k": "camp", "x": spot_camp["x"], "y": spot_camp["y"], "name": "Waycamp"})
	var dg_count := 2 + size
	for dg in range(dg_count):
		var spot_dg := spaced_spot(find_wild(rng.roll(-span, span), rng.roll(-span, span), 400 + dg), 40)
		WORLD.world["pois"].append({"k": "dungeon", "x": spot_dg["x"], "y": spot_dg["y"], "name": DATA.DUNGEON_NAMES[dg % DATA.DUNGEON_NAMES.size()]})
	plan_megastructures(span)
	Mods.plan_structures()
	WORLD.world["z"] = 0

static func plan_megastructures(span: int) -> void:
	var mega_n := 2 + int(int(STATE.state["size"]) / 2.0)
	for mg in range(mega_n):
		var spot_mg := spaced_spot(find_wild(STATE.rng.roll(-span, span), STATE.rng.roll(-span, span), 800 + mg), 60)
		WORLD.world["pois"].append({
			"k": "mega", "x": spot_mg["x"], "y": spot_mg["y"],
			"name": DATA.MEGA_NAMES[mg % DATA.MEGA_NAMES.size()],
			"act": mini(int(STATE.state["size"]), 1 + int((mg + 1) / 2.0)),
		})

static func carve_road_tile(chunk: Dictionary, wx: int, wy: int) -> void:
	var lx: int = wx - int(chunk["cx"]) * DATA.CS
	var ly: int = wy - int(chunk["cy"]) * DATA.CS
	if lx < 0 or ly < 0 or lx >= DATA.CS or ly >= DATA.CS:
		return
	var ch: String = chunk["t"][ly * DATA.CS + lx]
	if "tRbHUDFLVEOW".find(ch) >= 0:
		return
	WorldStore.set_chunk_tile(chunk, wx, wy, "R")

static func carve_road(chunk: Dictionary, x1: int, y1: int, x2: int, y2: int) -> void:
	for wx in range(mini(x1, x2), maxi(x1, x2) + 1):
		for off in range(-1, 2):
			carve_road_tile(chunk, wx, y1 + off)
	for wy in range(mini(y1, y2), maxi(y1, y2) + 1):
		for off2 in range(-1, 2):
			carve_road_tile(chunk, x2 + off2, wy)

static func chunk_roads(chunk: Dictionary) -> void:
	var s0 := WorldStore.chunk_of_x(int(chunk["cx"]) * DATA.CS) - 1
	var s1 := WorldStore.chunk_of_x(int(chunk["cx"]) * DATA.CS + DATA.CS - 1) + 1
	var t0 := WorldStore.chunk_of_x(int(chunk["cy"]) * DATA.CS) - 1
	var t1 := WorldStore.chunk_of_x(int(chunk["cy"]) * DATA.CS + DATA.CS - 1) + 1
	for sy in range(t0, t1 + 1):
		for sx in range(s0, s1 + 1):
			if not Towns.has_town(sx, sy):
				continue
			var a := Towns.town_pos(sx, sy)
			if Towns.has_town(sx + 1, sy):
				var east := Towns.town_pos(sx + 1, sy)
				carve_road(chunk, int(a["x"]), int(a["y"]), int(east["x"]), int(a["y"]))
				carve_road(chunk, int(east["x"]), int(a["y"]), int(east["x"]), int(east["y"]))
			if Towns.has_town(sx, sy + 1):
				var south := Towns.town_pos(sx, sy + 1)
				carve_road(chunk, int(a["x"]), int(a["y"]), int(a["x"]), int(south["y"]))
				carve_road(chunk, int(a["x"]), int(south["y"]), int(south["x"]), int(south["y"]))

static func chunk_pois(chunk: Dictionary) -> void:
	for p in WORLD.world["pois"]:
		if WorldStore.chunk_of_x(int(p["x"])) != int(chunk["cx"]) or WorldStore.chunk_of_x(int(p["y"])) != int(chunk["cy"]):
			continue
		if p["k"] == "lair":
			carve_lair(chunk, p)
			var has_boss := false
			for m in WORLD.world["mobs"]:
				if m.get("boss", false) and int(m["x"]) == int(p["x"]) and int(m["y"]) == int(p["y"]):
					has_boss = true
			if not has_boss:
				var b: Dictionary = Rng.clone(p["boss"])
				b["x"] = int(p["x"])
				b["y"] = int(p["y"])
				b["goal"] = int(p["act"])
				b["final"] = p.get("final", false)
				WORLD.add_mob(b)
			var guard_n := STATE.rng.roll(3, 5)
			for idx in range(guard_n):
				var gx: int = int(p["x"]) + STATE.rng.roll(-4, 4)
				var gy: int = int(p["y"]) + STATE.rng.roll(-4, 4)
				if Rng.dist(gx, gy, int(p["x"]), int(p["y"])) < 2:
					continue
				if not WORLD.passable(gx, gy) or not WORLD.is_wild(gx, gy) or WORLD.mob_at(gx, gy) != null or WORLD.npc_at(gx, gy) != null:
					continue
				if WORLD.mob_near(gx, gy, 2):
					continue
				var gm := Ents.gen_mob(Quests.danger_for(int(p["act"])) + 1, false, "")
				gm["x"] = gx
				gm["y"] = gy
				WORLD.add_mob(gm)
		elif p["k"] == "ruin":
			carve_ruin(chunk, p)
			for g in p.get("ground", []):
				var exists := false
				for gg in WORLD.world["ground"]:
					if int(gg["x"]) == int(p["x"]) and int(gg["y"]) == int(p["y"]):
						exists = true
				if not exists:
					WORLD.world["ground"].append({"kind": g["kind"], "x": int(p["x"]), "y": int(p["y"]), "it": g["it"], "goal": g.get("goal", 0)})
		elif p["k"] == "rift":
			carve_rift(chunk, p)
		elif p["k"] == "camp":
			WorldGen.carve_patch(chunk, int(p["x"]), int(p["y"]), 2, "p")
		elif p["k"] == "mega":
			mega_spawn_guardians(p)

static func mega_r(p: Dictionary) -> int:
	return 11 + int(WorldGen.cell_hash(int(p["x"]), int(p["y"]), 141) * 4.0)

static func mega_char_at(wx: int, wy: int, p: Dictionary) -> Variant:
	var dx: int = wx - int(p["x"])
	var dy: int = wy - int(p["y"])
	var dr := sqrt(float(dx * dx + dy * dy))
	var rad_m := mega_r(p)
	if dr > rad_m:
		return null
	if dr >= rad_m - 1:
		if WorldGen.cell_hash(wx, wy, 121) < 0.3:
			return "r"
		return "b"
	var tower := false
	for ti in range(4):
		var ang := float(ti) * PI / 2.0 + PI / 4.0
		var gx := int(round(cos(ang) * float(rad_m - 3)))
		var gy := int(round(sin(ang) * float(rad_m - 3)))
		var tdx: int = dx - gx
		var tdy: int = dy - gy
		var td := tdx * tdx + tdy * tdy
		if td <= 5:
			if td >= 3:
				return "b"
			if td == 0:
				return "u"
			return "F"
		if abs(tdx) <= 1 and abs(tdy) <= 1:
			tower = true
	var sd := dx * dx + dy * dy
	if sd <= 9:
		if sd >= 6:
			return "b"
		return "F"
	if sd <= 12 and tower:
		return "r"
	if WorldGen.cell_hash(wx, wy, 122) < 0.1:
		return "d"
	return "r"

static func carve_mega_patch(chunk: Dictionary, p: Dictionary) -> void:
	var rad_m := mega_r(p)
	var x0: int = maxi(int(p["x"]) - rad_m - 3, int(chunk["cx"]) * DATA.CS)
	var x1: int = mini(int(p["x"]) + rad_m + 3, int(chunk["cx"]) * DATA.CS + DATA.CS - 1)
	var y0: int = maxi(int(p["y"]) - rad_m - 3, int(chunk["cy"]) * DATA.CS)
	var y1: int = mini(int(p["y"]) + rad_m + 3, int(chunk["cy"]) * DATA.CS + DATA.CS - 1)
	for wy in range(y0, y1 + 1):
		for wx in range(x0, x1 + 1):
			var ch = mega_char_at(wx, wy, p)
			if ch != null:
				WorldStore.set_chunk_tile(chunk, wx, wy, ch)
	var gate_dy := rad_m
	WorldStore.set_chunk_tile(chunk, int(p["x"]), int(p["y"]) + gate_dy, "r")
	WorldStore.set_chunk_tile(chunk, int(p["x"]), int(p["y"]) + gate_dy - 1, "r")
	WorldStore.set_chunk_tile(chunk, int(p["x"]), int(p["y"]) + 3, "r")

static func mega_spawn_guardians(p: Dictionary) -> void:
	var home_key := str(p["x"]) + "," + str(p["y"])
	for m in WORLD.world["mobs"]:
		if m.get("mega_home", "") == home_key:
			return
	var act: int = int(p.get("act", 2))
	STATE.rng.with_rng(str(STATE.state["seed_text"]) + "megag" + str(p["x"]) + "_" + str(p["y"]), func():
		var rad_m := mega_r(p)
		var count_n := STATE.rng.roll(5, 8)
		for idx in range(count_n):
			var ang := STATE.rng.rnd() * PI * 2.0
			var rad := 3.0 + STATE.rng.rnd() * float(rad_m - 5)
			var gx := int(p["x"]) + int(round(cos(ang) * rad))
			var gy := int(p["y"]) + int(round(sin(ang) * rad))
			if not WORLD.passable(gx, gy) or WORLD.mob_at(gx, gy) != null or WORLD.npc_at(gx, gy) != null:
				continue
			var gm := Ents.gen_mob(Quests.danger_for(act) + 1, false, DATA.MEGA_GUARDS[idx % DATA.MEGA_GUARDS.size()])
			gm["x"] = gx
			gm["y"] = gy
			gm["mega_home"] = str(p["x"]) + "," + str(p["y"])
			WORLD.add_mob(gm)
		var boss_tile := {"x": int(p["x"]), "y": int(p["y"]) - 1}
		if WORLD.passable(int(boss_tile["x"]), int(boss_tile["y"])) and WORLD.mob_at(int(boss_tile["x"]), int(boss_tile["y"])) == null:
			var bt := Ents.gen_mob(Quests.danger_for(act) + 3, true, "Arcane Warden")
			bt["x"] = int(boss_tile["x"])
			bt["y"] = int(boss_tile["y"])
			bt["mega_home"] = str(p["x"]) + "," + str(p["y"])
			WORLD.add_mob(bt)
		for ci in range(2):
			var cxg: int = int(p["x"]) + STATE.rng.roll(-rad_m + 3, rad_m - 3)
			var cyg: int = int(p["y"]) + STATE.rng.roll(-rad_m + 3, rad_m - 3)
			if not WORLD.passable(cxg, cyg):
				continue
			var has_g := false
			for g in WORLD.world["ground"]:
				if int(g["x"]) == cxg and int(g["y"]) == cyg:
					has_g = true
			if has_g:
				continue
			WORLD.world["ground"].append({"kind": "chest", "x": cxg, "y": cyg, "it": Items.gen_item(act + 1, "")})
	)

static func carve_rift(chunk: Dictionary, p: Dictionary) -> void:
	var count_box := [0]
	STATE.rng.with_rng(str(STATE.state["seed_text"]) + "rift" + str(p["x"]) + "_" + str(p["y"]), func():
		count_box[0] = STATE.rng.roll(0, 2)
	)
	var count: int = count_box[0]
	for dy in range(-count, count + 1):
		for dx in range(-count, count + 1):
			if Rng.dist(0, 0, dx, dy) > count:
				continue
			if count > 0 and abs(dx) == count and abs(dy) == count and WorldGen.cell_hash(int(p["x"]) + dx, int(p["y"]) + dy, 63) < 0.4:
				continue
			WorldStore.set_chunk_tile(chunk, int(p["x"]) + dx, int(p["y"]) + dy, "P")

static func carve_lair(chunk: Dictionary, p: Dictionary) -> void:
	STATE.rng.with_rng(str(STATE.state["seed_text"]) + "lair" + str(p["x"]) + "_" + str(p["y"]), func():
		WorldGen.carve_patch(chunk, int(p["x"]), int(p["y"]), 3, "d")
		var rooms := 2 + STATE.rng.roll(0, 1)
		var placed := []
		for idx in range(rooms * 6):
			if placed.size() >= rooms:
				break
			var ang := STATE.rng.rnd() * PI * 2.0
			var rad := 4.0 + STATE.rng.rnd() * 4.0
			var rx := int(p["x"]) + int(round(cos(ang) * rad))
			var ry := int(p["y"]) + int(round(sin(ang) * rad))
			if Rng.dist(rx, ry, int(p["x"]), int(p["y"])) < 4:
				continue
			var dup := false
			for q in placed:
				if Rng.dist(rx, ry, int(q[0]), int(q[1])) < 5:
					dup = true
			if dup:
				continue
			placed.append([rx, ry])
			WorldGen.carve_patch(chunk, rx, ry, 1, "d")
			WorldGen.carve_corridor(chunk, int(p["x"]), int(p["y"]), rx, ry, "d")
		for qi in range(placed.size()):
			if qi > 0:
				continue
			if WorldStore.chunk_of_x(int(placed[qi][0])) != int(chunk["cx"]) or WorldStore.chunk_of_x(int(placed[qi][1])) != int(chunk["cy"]):
				continue
			var has_g := false
			for g in WORLD.world["ground"]:
				if int(g["x"]) == int(placed[qi][0]) and int(g["y"]) == int(placed[qi][1]):
					has_g = true
			if has_g:
				continue
			WORLD.world["ground"].append({
				"kind": "chest", "x": int(placed[qi][0]), "y": int(placed[qi][1]),
				"it": Items.gen_item(maxi(1, int(p.get("act", int(STATE.state["act"])))), ""),
			})
	)

static func carve_ruin(chunk: Dictionary, p: Dictionary) -> void:
	STATE.rng.with_rng(str(STATE.state["seed_text"]) + "ruin" + str(p["x"]) + "_" + str(p["y"]), func():
		for dy in range(-2, 3):
			for dx in range(-2, 3):
				var edge := maxi(absi(dx), absi(dy))
				var ch := "X"
				if edge == 2:
					ch = "b"
					if WorldGen.cell_hash(int(p["x"]) + dx, int(p["y"]) + dy, 67) < 0.3:
						ch = "X"
				WorldStore.set_chunk_tile(chunk, int(p["x"]) + dx, int(p["y"]) + dy, ch)
		var gap := STATE.rng.roll(0, 3)
		var gx := int(p["x"])
		var gy := int(p["y"])
		if gap == 0:
			gy = int(p["y"]) - 2
		if gap == 1:
			gy = int(p["y"]) + 2
		if gap == 2:
			gx = int(p["x"]) - 2
		if gap == 3:
			gx = int(p["x"]) + 2
		WorldStore.set_chunk_tile(chunk, gx, gy, "X")
		var rx := 0
		if gap < 2:
			rx = STATE.rng.roll(-1, 1)
		var ry := 0
		if gap >= 2:
			ry = STATE.rng.roll(-1, 1)
		WorldStore.set_chunk_tile(chunk, gx + rx, gy + ry, "X")
	)

static func uchunk_pois(chunk: Dictionary) -> void:
	for p in WORLD.world["pois"]:
		if p["k"] != "dungeon":
			continue
		if WorldStore.chunk_of_x(int(p["x"])) != int(chunk["cx"]) or WorldStore.chunk_of_x(int(p["y"])) != int(chunk["cy"]):
			continue
		carve_dungeon(chunk, p)

static func carve_dungeon(chunk: Dictionary, p: Dictionary) -> void:
	STATE.rng.with_rng(str(STATE.state["seed_text"]) + "dg" + str(p["x"]) + "_" + str(p["y"]), func():
		var depth: int = maxi(1, WORLD.z())
		var band := WorldGen.cave_band(depth)
		var rooms := 3 + STATE.rng.roll(0, 2) + mini(5, depth - 1)
		var placed := [[int(p["x"]), int(p["y"])]]
		for idx in range(rooms * 8):
			if placed.size() >= rooms:
				break
			var ang := STATE.rng.rnd() * PI * 2.0
			var rad := 5.0 + STATE.rng.rnd() * 9.0
			var rx := int(p["x"]) + int(round(cos(ang) * rad))
			var ry := int(p["y"]) + int(round(sin(ang) * rad))
			var dup := false
			for q in placed:
				if Rng.dist(rx, ry, int(q[0]), int(q[1])) < 6:
					dup = true
			if dup:
				continue
			placed.append([rx, ry])
			carve_ucave_room(chunk, rx, ry, 1 + STATE.rng.roll(0, 1), band["floor"])
			carve_ucorridor(chunk, int(p["x"]), int(p["y"]), rx, ry, band["floor"])
		for qi in range(placed.size()):
			if qi == 0:
				continue
			if WorldStore.chunk_of_x(int(placed[qi][0])) != int(chunk["cx"]) or WorldStore.chunk_of_x(int(placed[qi][1])) != int(chunk["cy"]):
				continue
			var has_g := false
			for g in WORLD.world["ground"]:
				if int(g["x"]) == int(placed[qi][0]) and int(g["y"]) == int(placed[qi][1]):
					has_g = true
			if has_g:
				continue
			if WorldGen.cell_hash(int(placed[qi][0]), int(placed[qi][1]), 49) < 0.55:
				WORLD.world["ground"].append({
					"kind": "chest", "x": int(placed[qi][0]), "y": int(placed[qi][1]),
					"it": Items.gen_item(clampi(maxi(1, int(STATE.state["act"])) + int((depth - 1) / 2.0), 1, 8), ""),
				})
	)

static func carve_ucave_room(chunk: Dictionary, cx0: int, cy0: int, rad: int, floor_ch: String) -> void:
	for dy in range(-rad, rad + 1):
		for dx in range(-rad, rad + 1):
			if Rng.dist(0, 0, dx, dy) > rad:
				continue
			WorldStore.set_chunk_tile(chunk, cx0 + dx, cy0 + dy, floor_ch)

static func carve_ucorridor(chunk: Dictionary, x1: int, y1: int, x2: int, y2: int, floor_ch: String) -> void:
	var wx := x1
	var wy := y1
	var guard := 0
	while (wx != x2 or wy != y2) and guard < 80:
		guard += 1
		if wx != x2 and (wy == y2 or WorldGen.cell_hash(wx, wy, 68) < 0.5):
			wx += Rng.sgn(x2 - wx)
		elif wy != y2:
			wy += Rng.sgn(y2 - wy)
		else:
			wx += Rng.sgn(x2 - wx)
		WorldStore.set_chunk_tile(chunk, wx, wy, floor_ch)
		if WorldGen.cell_hash(wx, wy, 69) < 0.5:
			WorldStore.set_chunk_tile(chunk, wx + 1, wy, floor_ch)
