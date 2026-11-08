class_name TownLife
extends RefCounted

const LOVE_TICK_CHANCE: float = 0.5

static func spouse_housing(n: Dictionary) -> void:
	if n.get("wed_bed", "") != "":
		return
	var love: Variant = STATE.state["npcs"].get("love", null)
	if love == null:
		return
	var h = STATE.hero()
	var reg: Variant = null
	var bd := 99999
	for t in WORLD.world["towns"]:
		var d := Rng.dist(int(t["x"]), int(t["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
		if d < bd:
			bd = d
			reg = t
	if reg == null:
		LOG.log_line("You and " + str(love["name"]) + " have no town to wed-settle in — the road is your house for now.", "sys")
		return
	var free_beds := town_free_beds(reg)
	if free_beds.is_empty():
		LOG.log_line("No free bed in " + str(reg["name"]) + " — you and " + str(love["name"]) + " keep house on the road for now.", "sys")
		return
	var bed: Dictionary = free_beds[0]
	STATE.state["bed_claims"][bed["key"]] = int(n["id"])
	n["wed_bed"] = str(bed["key"])
	n["anchor"] = {"x": int(bed["x"]), "y": int(bed["y"])}
	n["anchor_r"] = 3
	n["move_tgt"] = {"x": int(bed["x"]), "y": int(bed["y"])}
	n["wed_town"] = str(reg["name"])
	town_chest_place(n)
	LOG.log_line("You and " + str(love["name"]) + " settle into a home in " + str(reg["name"]) + " — the townfolk call it the hero's house.", "good")

static func marriage_love_tick() -> void:
	var npcs: Dictionary = STATE.state["npcs"]
	if int(npcs.get("married", 0)) != 1:
		return
	var love: Variant = npcs.get("love", null)
	if love == null:
		return
	var spouse: Variant = Companion.ent_of(love)
	if spouse == null:
		return
	if spouse.has("hp") and int(spouse["hp"]) <= 0:
		return
	if int(love.get("bond", 0)) < Companion.BOND_CAP and STATE.rng.chance(LOVE_TICK_CHANCE):
		love["bond"] = int(love.get("bond", 0)) + 1
	if int(love.get("bond", 0)) >= Companion.BOND_CAP and WORLD.vis_has(int(spouse["x"]), int(spouse["y"])):
		LOG.log_line(str(love["name"]) + " sits beside you at the fire — a quiet, settled happiness.", "sys")
	var wed_t := int(npcs.get("married_t", 0))
	var wed_len := int(STATE.state["turn"]) - wed_t
	if wed_len > 0 and wed_len % 1440 == 0:
		@warning_ignore("integer_division")
		LOG.log_line("You and " + str(love["name"]) + " have been wed " + str(int(wed_len / 1440)) + " day(s) now.", "sys")
	if str(spouse.get("wed_bed", "")) == "":
		spouse_housing(spouse)

static func town_food_count(reg: Dictionary) -> int:
	var count := 0
	for g in WORLD.world["ground"]:
		if Rng.dist(int(g["x"]), int(g["y"]), int(reg["x"]), int(reg["y"])) > int(reg.get("r", DATA.TOWN_R)) + 2:
			continue
		if g["kind"] == "plant" or (g["kind"] == "item" and Items.is_food(g["it"])):
			count += 1
	return count

static func town_free_beds(reg: Dictionary) -> Array:
	var claimed: Dictionary = STATE.state.get("bed_claims", {})
	var out := []
	var r := int(ceil(float(reg.get("r", DATA.TOWN_R))))
	for dy in range(-r, r + 1):
		for dx in range(-r, r + 1):
			var wx: int = int(reg["x"]) + dx
			var wy: int = int(reg["y"]) + dy
			if not WORLD.chunk_ready(wx, wy):
				continue
			if WORLD.tile_at(wx, wy) != "E":
				continue
			var key := WORLD.extra_obj_key(wx, wy)
			if claimed.has(key):
				continue
			out.append({"x": wx, "y": wy, "key": key})
	return out

static func town_arrival_tick(reg: Dictionary) -> void:
	var prefix := str(reg["sx"]) + "_" + str(reg["sy"]) + "_"
	var folks := 0
	for n in WORLD.world["npcs"]:
		if str(n.get("tn", "")).find(prefix) == 0 and (not n.has("hp") or int(n["hp"]) > 0):
			folks += 1
	if folks >= int(reg.get("beds", 4)):
		return
	if town_food_count(reg) < folks + 2:
		return
	if not STATE.rng.chance(0.12):
		return
	var free_beds := town_free_beds(reg)
	if free_beds.is_empty():
		return
	var arrival: Variant = null
	var near := []
	for n in WORLD.world["npcs"]:
		if n.get("wander", 0) and str(n.get("tn", "")) == "" and not n.get("spec", 0) and int(n["hp"]) > 0 and (str(n["fac"]) == "wanderer" or str(n["fac"]) == "drifter") and Rng.dist(int(n["x"]), int(n["y"]), int(reg["x"]), int(reg["y"])) <= 30:
			near.append(n)
	if not near.is_empty():
		near.sort_custom(func(a, b): return Rng.dist(int(a["x"]), int(a["y"]), int(reg["x"]), int(reg["y"])) < Rng.dist(int(b["x"]), int(b["y"]), int(reg["x"]), int(reg["y"])))
		arrival = near[0]
	else:
		for count in range(16):
			if arrival != null:
				break
			var ang := STATE.rng.rnd() * PI * 2.0
			var rr := float(reg.get("r", DATA.TOWN_R)) + 3.0 + float(STATE.rng.roll(0, 3))
			var cx := int(reg["x"]) + int(round(cos(ang) * rr))
			var cy := int(reg["y"]) + int(round(sin(ang) * rr))
			if not WORLD.passable(cx, cy) or WORLD.mob_at(cx, cy) != null or WORLD.npc_at(cx, cy) != null:
				continue
			arrival = Ents.gen_npc_wander("traveler", cx, cy)
			WORLD.add_npc(arrival)
	if arrival == null:
		return
	var bed: Dictionary = free_beds[STATE.rng.roll(0, free_beds.size() - 1)]
	STATE.state["bed_claims"][bed["key"]] = int(arrival["id"])
	arrival["tn"] = prefix + "m" + str(STATE.state["turn"])
	arrival["fac"] = "town"
	arrival["anchor"] = {"x": bed["x"], "y": bed["y"]}
	arrival["anchor_r"] = 7
	arrival["move_tgt"] = {"x": bed["x"], "y": bed["y"]}
	town_chest_place(arrival)
	if WORLD.vis_has(int(arrival["x"]), int(arrival["y"])) or STATE.state["met"].has(str(arrival["id"])):
		LOG.log_line(str(arrival["name"]) + " settles in " + str(reg["name"]) + " — a foreigner come to claim an empty bed.", "good")

static func town_birth_tick(reg: Dictionary) -> void:
	var prefix := str(reg["sx"]) + "_" + str(reg["sy"]) + "_"
	var folks := 0
	for n in WORLD.world["npcs"]:
		if str(n.get("tn", "")).find(prefix) == 0 and not n.get("child", 0) and (not n.has("hp") or int(n["hp"]) > 0):
			folks += 1
	if folks < 3:
		return
	if folks >= int(reg.get("beds", 4)) + 2:
		return
	if town_food_count(reg) < folks + 3:
		return
	if not STATE.rng.chance(0.04):
		return
	var free_beds := town_free_beds(reg)
	var anchor: Variant = null
	if not free_beds.is_empty():
		var bed: Dictionary = free_beds[STATE.rng.roll(0, free_beds.size() - 1)]
		STATE.state["bed_claims"][bed["key"]] = "born_" + str(STATE.uid())
		anchor = {"x": bed["x"], "y": bed["y"]}
	var spot: Variant = null
	for count in range(12):
		if spot != null:
			break
		var ax: int = int(reg["x"])
		if anchor != null:
			ax = int(anchor["x"])
		var px: int = ax + STATE.rng.roll(-2, 2)
		var ay: int = int(reg["y"])
		if anchor != null:
			ay = int(anchor["y"])
		var py: int = ay + STATE.rng.roll(-2, 2)
		if not WORLD.passable(px, py) or WORLD.mob_at(px, py) != null or WORLD.npc_at(px, py) != null:
			continue
		spot = {"x": px, "y": py}
	if spot == null:
		return
	var child := Ents.gen_npc("villager", int(spot["x"]), int(spot["y"]))
	child["child"] = 1
	child["age"] = 4 + Rng.hash_str("cb" + str(child["id"])) % 9
	child["fac"] = "town"
	child["tn"] = prefix + "b" + str(STATE.state["turn"])
	child["anchor"] = spot
	if anchor != null:
		child["anchor"] = anchor
	child["anchor_r"] = 5
	WORLD.add_npc(child)
	if WORLD.vis_has(int(spot["x"]), int(spot["y"])):
		LOG.log_line("A child is born in " + str(reg["name"]) + " — beds and food made it possible.", "good")

static func town_chest_spot(n: Dictionary) -> Variant:
	var house = town_resident_house(n)
	var in_spots := []
	if house != null and WORLD.chunk_ready(int(n["x"]), int(n["y"])):
		for fy in range(-int(house["hh"]), int(house["hh"]) + 1):
			for fx in range(-int(house["hw"]), int(house["hw"]) + 1):
				var hx: int = int(house["x"]) + fx
				var hy: int = int(house["y"]) + fy
				if not WORLD.passable(hx, hy) or WORLD.obj_at(hx, hy) != null:
					continue
				if WORLD.ground_at(hx, hy) != null or WORLD.mob_at(hx, hy) != null or WORLD.npc_at(hx, hy) != null:
					continue
				if WORLD.tile_at(hx, hy) == "D":
					continue
				in_spots.append({"x": hx, "y": hy})
		if not in_spots.is_empty():
			return in_spots[Rng.hash_str("tc" + str(n["id"])) % in_spots.size()]
	var ox: int = int(n["x"])
	if n.has("anchor") and n["anchor"] != null:
		ox = int(n["anchor"]["x"])
	var oy: int = int(n["y"])
	if n.has("anchor") and n["anchor"] != null:
		oy = int(n["anchor"]["y"])
	var spots := []
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if dx == 0 and dy == 0:
				continue
			var wx := ox + dx
			var wy := oy + dy
			if not WORLD.passable(wx, wy) or WORLD.obj_at(wx, wy) != null:
				continue
			if WORLD.ground_at(wx, wy) != null or WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
				continue
			if WORLD.tile_at(wx, wy) == "D":
				continue
			spots.append({"x": wx, "y": wy})
	if spots.is_empty():
		return null
	return spots[Rng.hash_str("tc" + str(n["id"])) % spots.size()]

static func town_resident_house(n: Dictionary) -> Variant:
	if n.get("house", null) != null:
		return n["house"]
	if str(n.get("tn", "")) == "":
		return null
	var bits := str(n["tn"]).split("_")
	if bits.size() < 2:
		return null
	var reg: Variant = null
	for t in WORLD.world["towns"]:
		if int(t["sx"]) == int(bits[0]) and int(t["sy"]) == int(bits[1]):
			reg = t
			break
	if reg == null:
		return null
	var spots: Array = Towns.town_shape(int(reg["sx"]), int(reg["sy"]))["spots"]
	var hit: Variant = null
	if n.get("anchor", null) != null:
		for sl in spots:
			if hit != null:
				break
			if abs(int(n["anchor"]["x"]) - int(sl["x"])) <= int(sl["hw"]) and abs(int(n["anchor"]["y"]) - int(sl["y"])) <= int(sl["hh"]):
				hit = sl
	if hit == null and n.get("role", "") != "":
		var by_kind := {}
		for sl in spots:
			if not sl.has("kind"):
				continue
			if not by_kind.has(sl["kind"]):
				by_kind[sl["kind"]] = []
			by_kind[sl["kind"]].append(sl)
		hit = Towns.town_role_bld(str(n["role"]), by_kind)
	return hit

static func town_chest_fill(n: Dictionary, key: String) -> void:
	var loot := []
	var act_v := int(n.get("act", 1))
	var count := 1 + Rng.hash_str("cn" + str(n["id"])) % 3
	for idx in range(count):
		var kind_roll := Rng.hash_str("ck" + str(n["id"]) + "_" + str(idx)) % 10
		var made: Variant = null
		if kind_roll < 4:
			made = Items.gen_item(act_v, "trinket")
		elif kind_roll < 7:
			made = Items.gen_item(act_v, "use")
		elif kind_roll < 9:
			made = Items.gen_item(act_v, "armor")
		else:
			made = Items.gen_item(act_v, "weapon")
		loot.append(made)
	STATE.state["chest_store"][key] = loot

static func town_chest_place(n: Dictionary) -> void:
	if STATE.state == null or n.is_empty() or str(n.get("fac", "")) != "town" or n.get("child", 0):
		return
	if n.get("adv", 0) or str(n.get("role", "")) == "raider":
		return
	if n.get("chest_key", "") != "" and STATE.state["chest_store"].has(n["chest_key"]):
		return
	if str(n.get("chest_key", "")) == "":
		for key in STATE.state["chest_store"].keys():
			if not STATE.state["chest_store"].has(key):
				continue
			if int(STATE.state["chest_store"].get(key, {}).get("owner", -1)) == int(n["id"]):
				n["chest_key"] = key
				return
	if not WORLD.chunk_ready(int(n["x"]), int(n["y"])):
		return
	var spot = town_chest_spot(n)
	if spot == null:
		return
	var key := WORLD.extra_obj_key(int(spot["x"]), int(spot["y"]))
	STATE.state["extra_objs"][key] = "chest"
	WORLD.obj_at_bump()
	STATE.state["chest_store"].erase(key)
	town_chest_fill(n, key)
	STATE.state["chest_store"][key] = {"items": STATE.state["chest_store"].get(key, []), "owner": int(n["id"]), "name": str(n["name"]), "tn": str(n.get("tn", ""))}
	n["chest_key"] = key
	WORLD.tiles_dirty_sig.emit(int(spot["x"]), int(spot["y"]))
