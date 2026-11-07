class_name Act
extends RefCounted

# Port of game.js player actions + game_act.js interact + game_items.js pickup.

static func adj_npc() -> Variant:
	var h = STATE.hero()
	for wy in range(int(h["pos"]["y"]) - 1, int(h["pos"]["y"]) + 2):
		for wx in range(int(h["pos"]["x"]) - 1, int(h["pos"]["x"]) + 2):
			var n = WORLD.npc_at(wx, wy)
			if n != null:
				return n
	return null

static func adj_mob() -> Variant:
	var h = STATE.hero()
	for wy in range(int(h["pos"]["y"]) - 1, int(h["pos"]["y"]) + 2):
		for wx in range(int(h["pos"]["x"]) - 1, int(h["pos"]["x"]) + 2):
			var m = WORLD.mob_at(wx, wy)
			if m != null:
				return m
	return null

static func carry_locked() -> bool:
	var h = STATE.hero()
	var caps := Hero.carry_caps(h)
	return Items.bag_weight(h) >= float(caps["w_over"]) - 0.000001

static func tile_interactable(wx: int, wy: int) -> bool:
	var ch := WORLD.tile_at(wx, wy)
	if ch != "" and DATA.INTERACT_CHARS.find(ch) >= 0:
		return true
	var g = WORLD.ground_at(wx, wy)
	if g != null and g["kind"] == "chest":
		return true
	return false

static func move_player(dx: int, dy: int) -> bool:
	if STATE.state == null or STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
		return false
	var h = STATE.hero()
	if STATE.state.get("sleep", null) != null:
		Turn.sleep_move_break()
	if carry_locked():
		LOG.log_line("You are too weighed down to move — drop something from your pack first.", "warn")
		return false
	var nx: int = int(h["pos"]["x"]) + dx
	var ny: int = int(h["pos"]["y"]) + dy
	var from_x := int(h["pos"]["x"])
	var from_y := int(h["pos"]["y"])
	var m = WORLD.mob_at(nx, ny)
	if m != null:
		if Combat.stance(str(m["fac"]), "player") < 0 or m.get("player_aggressor", 0) or Combat.fac_aggro(m["fac"]):
			if not Path.melee_line(int(h["pos"]["x"]), int(h["pos"]["y"]), nx, ny):
				LOG.log_line("Move blocked: no clear line to strike " + str(m["name"]) + ".")
				return false
			Combat.swing(m)
			return true
		var bact := str(SET.getv("act_beast"))
		if bact == "attack" and Path.melee_line(int(h["pos"]["x"]), int(h["pos"]["y"]), nx, ny):
			Combat.swing(m)
			return true
		if bact == "swap":
			return swap_ent_tiles(m)
		Needs.shoo_mob(m)
		return true
	var n = WORLD.npc_at(nx, ny)
	if n != null:
		if Combat.stance(str(n["fac"]), "player") < 0 or n.get("player_aggressor", 0) or Combat.fac_aggro(n["fac"]):
			if not Path.melee_line(int(h["pos"]["x"]), int(h["pos"]["y"]), nx, ny):
				LOG.log_line("Move blocked: no clear line to strike " + str(n["name"]) + ".")
				return false
			Combat.swing_npc(n)
			return true
		LOG.log_line("Move blocked: " + str(n["name"]) + " occupies the tile. Tap them to talk.")
		return false
	if not WORLD.walkable(nx, ny):
		LOG.log_line("Move blocked: terrain not walkable.")
		return false
	h["pos"] = {"x": nx, "y": ny, "z": int(h["pos"].get("z", 0))}
	WORLD.door_close_behind(from_x, from_y)
	STATE.state["steps"] = int(STATE.state["steps"]) + 1
	Ach.counters["steps"] = int(STATE.state["steps"])
	tile_fx(nx, ny)
	swim_tick()
	if STATE.state["phase"] != "play":
		return true
	auto_pickup()
	WORLD.fov()
	WORLD.ensure_chunks()
	return true

static func swim_tick() -> void:
	var h = STATE.hero()
	if not WORLD.is_swim(int(h["pos"]["x"]), int(h["pos"]["y"])):
		return
	h["stam"] = int(h["stam"]) - 3
	if int(h["stam"]) > 0:
		LOG.log_line("Swim: stamina -3 (" + str(int(h["stam"])) + "/" + str(Hero.calc_derived(h)["stam_max"]) + ").")
		return
	h["stam"] = 0
	LOG.log_line("Stamina depleted: swimming drains 1 HP.", "bad")
	Combat.hero_cause("Drowned in open water.")
	Combat.add_hp(-1)

static func tile_fx(wx: int, wy: int) -> void:
	var td = WORLD.tile_def(WORLD.tile_at(wx, wy))
	if td == null:
		return
	var hz := 1.0
	for tw in STATE.state["twists"]:
		if tw.get("fx", {}).has("hazard"):
			hz += float(tw["fx"]["hazard"])
	var fx := str(td.get("fx", ""))
	if fx == "marsh" and STATE.rng.chance(0.1 * hz):
		STATE.hero()["poison"] = {"t": 3, "d": 2}
		LOG.log_line("Hazard marsh: you are poisoned (3 turns, 2 dmg/turn).", "bad")
	elif fx == "ash" and STATE.rng.chance(0.12 * hz):
		Combat.hurt_hero(STATE.rng.roll(1, 3), "Hot ash sears your boots.", "the burning ashland")
	elif fx == "cold" and STATE.rng.chance(0.08):
		Combat.hurt_hero(1, "The cold numbs your fingers.", "the killing cold")
	elif fx == "rift" and STATE.rng.chance(0.1):
		Combat.hurt_hero(STATE.rng.roll(1, 2), "Space pinches you as you pass.", "a rift anomaly")
	elif str(td["name"]) == "town" and not (STATE.state["seen_towns"] as Array).has(WORLD.town_at(wx, wy)):
		var tn := WORLD.town_at(wx, wy)
		STATE.state["seen_towns"].append(tn)
		Ach.counters["towns"] = (STATE.state["seen_towns"] as Array).size()
		LOG.log_line("You entered town: " + tn + ".", "good")
		STATE.hint("town", "Towns are safe: trade with merchants, sleep at an inn to set your checkpoint.")

# ---- Pickup ----

static func is_overweight() -> bool:
	var h = STATE.hero()
	var caps := Hero.carry_caps(h)
	return Items.bag_weight(h) >= float(caps["w"])

static func auto_pickup() -> void:
	var h = STATE.hero()
	if is_overweight():
		return
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) > 0 and Combat.ent_hostile(m) and Rng.dist(int(m["x"]), int(m["y"]), int(h["pos"]["x"]), int(h["pos"]["y"])) <= 6:
			return
	pickup_at(int(h["pos"]["x"]), int(h["pos"]["y"]))

static func pickup() -> bool:
	var h = STATE.hero()
	return pickup_at(int(h["pos"]["x"]), int(h["pos"]["y"]))

static func pickup_at(wx: int, wy: int) -> bool:
	var h = STATE.hero()
	var g = WORLD.ground_at(wx, wy)
	if g == null:
		if wx == int(h["pos"]["x"]) and wy == int(h["pos"]["y"]):
			LOG.log_line("There is nothing here to take.")
		return false
	if g["kind"] == "chest":
		return interact_at(wx, wy)
	if g["kind"] == "gold":
		var n := int(g["n"])
		h["gold"] = int(h["gold"]) + n
		WORLD.world["ground"].erase(g)
		WORLD.ground_clean()
		if WORLD.vis_has(wx, wy):
			LOG.log_line("You gather " + str(n) + " gold.", "good")
		return true
	var it = g["it"]
	if it == null:
		WORLD.world["ground"].erase(g)
		return false
	if is_overweight():
		if wx == int(h["pos"]["x"]) and wy == int(h["pos"]["y"]):
			LOG.log_line("You are too weighed down to pick anything up — drop something first.", "warn")
		return false
	Items.bag_add(h, it)
	WORLD.world["ground"].erase(g)
	WORLD.ground_clean()
	if WORLD.vis_has(wx, wy):
		LOG.log_line("You take " + str(it["name"]) + ".", "good")
	return true

# ---- Swap ----

static func swap_ent_tiles(ent: Dictionary) -> bool:
	var h = STATE.hero()
	if Combat.stance(str(ent["fac"]), "player") < 0:
		return false
	if carry_locked():
		LOG.log_line("You are too weighed down to move — drop something first.", "warn")
		return false
	if STATE.state.get("sleep", null) != null:
		Turn.sleep_move_break()
	var ox := int(h["pos"]["x"])
	var oy := int(h["pos"]["y"])
	var oz := int(h["pos"].get("z", 0))
	var ex := int(ent["x"])
	var ey := int(ent["y"])
	if Rng.dist(ex, ey, ox, oy) > 1:
		return false
	ent["x"] = ox
	ent["y"] = oy
	h["pos"] = {"x": ex, "y": ey, "z": oz}
	WORLD.door_close_behind(ox, oy)
	tile_fx(ex, ey)
	WORLD.fov()
	WORLD.ensure_chunks()
	LOG.log_line("Swapped places with " + str(ent["name"]) + ".")
	return true

# ---- Interact ----

static func interact_target() -> Variant:
	var h = STATE.hero()
	var tx := int(h["pos"]["x"])
	var ty := int(h["pos"]["y"])
	var here := WORLD.tile_at(tx, ty)
	var here_ok := here != "" and DATA.INTERACT_CHARS.find(here) >= 0
	var here_ground = WORLD.ground_at(tx, ty)
	if here_ok or here_ground != null:
		return {"x": tx, "y": ty}
	var best: Variant = null
	var bd := 99
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if dx == 0 and dy == 0:
				continue
			var nx := tx + dx
			var ny := ty + dy
			var nch := WORLD.tile_at(nx, ny)
			var n_ok := nch != "" and DATA.INTERACT_CHARS.find(nch) >= 0
			var n_ground = WORLD.ground_at(nx, ny)
			if not n_ok and n_ground == null:
				continue
			if not Path.melee_line(tx, ty, nx, ny):
				continue
			var d2 := Rng.dist(nx, ny, tx, ty)
			if d2 < bd:
				bd = d2
				best = {"x": nx, "y": ny}
	return best

static func interact() -> bool:
	var spot = interact_target()
	if spot == null:
		LOG.log_line("Nothing interactive here.")
		return false
	return interact_at(int(spot["x"]), int(spot["y"]))

static func interact_at(tx: int, ty: int) -> bool:
	var h = STATE.hero()
	if tx != int(h["pos"]["x"]) or ty != int(h["pos"]["y"]):
		var td = WORLD.tile_def(WORLD.tile_at(tx, ty))
		LOG.log_line("You reach out to the " + (str(td["name"]) if td != null else "thing") + " beside you.", "sys")
	var ch := WORLD.tile_at(tx, ty)
	if ch == "p":
		Turn.sleep_begin("inn")
		return true
	if ch == "E":
		Turn.sleep_begin("bed")
		return true
	if ch == "c":
		var raw_it: Variant = null
		for it in h["bag"]:
			if it is Dictionary and it.get("raw", 0):
				raw_it = it
				break
		if raw_it != null:
			var count: int = int(raw_it.get("cook_n", 1))
			for ck in range(count):
				Items.bag_add(h, Items.gen_cooked_meat())
			Items.bag_take_one(h, raw_it)
			LOG.log_line("You cook the " + str(raw_it["name"]) + " over the campfire. Got " + str(count) + " cooked meat.", "good")
			return true
		h["stam"] = mini(int(Hero.calc_derived(h)["stam_max"]), int(h["stam"]) + 8)
		Combat.add_hp(4)
		LOG.log_line("You warm your hands over the campfire. HP +4, stamina +8.", "good")
		return true
	if ch == "D":
		var was_closed := WORLD.door_state_closed(tx, ty)
		WORLD.door_toggle(tx, ty)
		if was_closed:
			LOG.log_line("You push the door open. It swings wide.", "sys")
		else:
			LOG.log_line("You pull the door shut. The way is barred.", "sys")
		WORLD.fov()
		return true
	if ch == "W":
		if float(h["hydr"]) < 95.0:
			h["hydr"] = minf(100.0, float(h["hydr"]) + 60.0)
			LOG.log_line("You haul up the well bucket and drink deep. Thirst +60.", "good")
		else:
			LOG.log_line("The well can wait — you are not thirsty.")
		return true
	if ch == "o" or ch == "w":
		if float(h["hydr"]) < 95.0:
			h["hydr"] = minf(100.0, float(h["hydr"]) + 35.0)
			LOG.log_line("You drink from the open water. Thirst +35.", "good")
		else:
			LOG.log_line("You are not thirsty right now.")
		return true
	if ch == "v":
		if float(h["hydr"]) < 95.0:
			h["hydr"] = minf(100.0, float(h["hydr"]) + 40.0)
			LOG.log_line("You cup fresh river water and drink. Thirst +40.", "good")
		else:
			LOG.log_line("The river keeps running — you are not thirsty.")
		return true
	if ch == "A" or ch == "Z":
		if tx != int(h["pos"]["x"]) or ty != int(h["pos"]["y"]):
			LOG.log_line("Step onto the passage first.", "warn")
			return false
		return descend_cave()
	if ch == "Y":
		if tx != int(h["pos"]["x"]) or ty != int(h["pos"]["y"]):
			LOG.log_line("Step onto the passage first.", "warn")
			return false
		return ascend_cave()
	var g = WORLD.ground_at(tx, ty)
	if g != null and g["kind"] == "chest":
		WORLD.world["ground"].erase(g)
		var got: bool = Items.bag_add(h, g["it"])
		if got:
			LOG.log_line("You open the chest: " + str(g["it"]["name"]) + ".", "good")
		if int(g.get("goal", 0)) == int(STATE.state["act"]):
			Quests.goal_done()
		Ach.ach_count()
		return true
	if g != null:
		return pickup_at(tx, ty)
	if ch == "P":
		var rp: Variant = null
		for p in WORLD.world["pois"]:
			if p["k"] == "rift" and Rng.dist(int(p["x"]), int(p["y"]), int(h["pos"]["x"]), int(h["pos"]["y"])) <= 2:
				rp = p
		if rp != null and rp.get("sealed", 0):
			LOG.log_line("The rift lies sealed — a smooth scar of fused stone.", "sys")
			return true
		var goal := Quests.goal_for()
		if str(goal["t"]) == "seal" and rp != null and int(rp.get("act", 0)) == int(STATE.state["act"]):
			seal_rift("gold" if int(h["gold"]) >= 20 else "free")
			return true
		LOG.log_line("Rift interaction skipped: no active seal goal for this rift.")
		return true
	if ch == "X" or ch == "d":
		do_find(tx, ty, "lair" if ch == "d" else "ruin")
		return true
	if ch == "r":
		LOG.log_line("Broken stones and old mortar — nothing worth digging here. Some ruins run deeper.")
		return true
	LOG.log_line("Nothing interactive here.")
	return false

static func descend_cave() -> bool:
	if STATE.state == null or STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
		return false
	var h = STATE.hero()
	var here_ch := WORLD.tile_at(int(h["pos"]["x"]), int(h["pos"]["y"]))
	if here_ch != "A" and here_ch != "Z":
		LOG.log_line("Step onto the passage first.", "warn")
		return false
	var target_z := int(h["pos"].get("z", 0)) + 1
	if target_z == 1:
		LOG.log_line("You climb down into the dark. The weight of the world closes overhead.", "sys")
	else:
		LOG.log_line("You take the passage down. Depth " + str(target_z) + " — the air grows colder and older.", "sys")
	h["pos"]["z"] = target_z
	WORLD.swap_world_layer(target_z)
	LOG.notify("Depth " + str(target_z) if target_z > 1 else "The Underworld — dark, cold, unmapped")
	return true

static func ascend_cave() -> bool:
	if STATE.state == null or STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
		return false
	var h = STATE.hero()
	if WORLD.tile_at(int(h["pos"]["x"]), int(h["pos"]["y"])) != "Y":
		LOG.log_line("Step onto the passage first.", "warn")
		return false
	var target_z := maxi(0, int(h["pos"].get("z", 0)) - 1)
	if target_z == int(h["pos"].get("z", 0)):
		LOG.log_line("There is no way up from here.")
		return false
	if target_z == 0:
		LOG.log_line("You climb back up into open air.", "sys")
	else:
		LOG.log_line("You climb the passage up to depth " + str(target_z) + ".", "sys")
	h["pos"]["z"] = target_z
	WORLD.swap_world_layer(target_z)
	return true

static func seal_rift(how: String) -> void:
	var h = STATE.hero()
	if how == "gold" and int(h["gold"]) >= 20:
		h["gold"] = int(h["gold"]) - 20
		LOG.log_line("Rift sealed. Cost: 20 gold.", "good")
	elif how == "free":
		LOG.log_line("Rift sealed. Cost: closing words (INT check passed).", "good")
	else:
		LOG.log_line("Seal failed: need 20 gold.")
		return
	var rp: Variant = null
	for p in WORLD.world["pois"]:
		if p["k"] == "rift" and Rng.dist(int(p["x"]), int(p["y"]), int(h["pos"]["x"]), int(h["pos"]["y"])) <= 3:
			rp = p
	if rp != null:
		rp["sealed"] = 1
		for dy in range(-2, 3):
			for dx in range(-2, 3):
				var wx: int = int(rp["x"]) + dx
				var wy: int = int(rp["y"]) + dy
				if not WORLD.chunk_ready(wx, wy):
					continue
				if WORLD.tile_at(wx, wy) != "P":
					continue
				WORLD.set_tile(wx, wy, "k")
	Combat.fame(1)
	LOG.log_line("The rift collapses into fused stone. Sealed for good.", "good")
	var goal := Quests.goal_for()
	if rp != null and int(rp.get("act", 0)) == int(STATE.state["act"]) and str(goal["t"]) == "seal":
		Quests.goal_done()

static func do_find(wx: int, wy: int, kind: String) -> void:
	if STATE.state["searched"].has(WORLD.extra_obj_key(wx, wy)):
		LOG.log_line("This ground has already given up what it had.")
		return
	STATE.state["searched"][WORLD.extra_obj_key(wx, wy)] = 1
	var found = STATE.rng.pick(DATA.world["finds"])
	LOG.log_line("You search the " + ("lair" if kind == "lair" else "ruin") + ": " + str(found) + ".", "good")
	var h = STATE.hero()
	if STATE.rng.chance(0.5):
		Items.bag_add(h, Items.gen_item(maxi(1, int(STATE.state["act"])), ""))
	elif STATE.rng.chance(0.6):
		h["gold"] = int(h["gold"]) + STATE.rng.roll(5, 18)
		LOG.log_line("Coins clink into your palm.", "good")
	else:
		Items.bag_add(h, Items.gen_food_item("g"))

static func spawn_near(m: Dictionary) -> void:
	var h = STATE.hero()
	for count in range(60):
		var rx: int = int(h["pos"]["x"]) + STATE.rng.roll(-9, 9)
		var ry: int = int(h["pos"]["y"]) + STATE.rng.roll(-9, 9)
		var dv := Rng.dist(rx, ry, int(h["pos"]["x"]), int(h["pos"]["y"]))
		if dv < 6 or dv > 11:
			continue
		if not WORLD.passable(rx, ry) or WORLD.mob_at(rx, ry) != null or WORLD.npc_at(rx, ry) != null:
			continue
		if WORLD.safe_zone_at(rx, ry):
			continue
		m["x"] = rx
		m["y"] = ry
		WORLD.add_mob(m)
		return
	for far in range(60):
		var fx: int = int(h["pos"]["x"]) + STATE.rng.roll(-16, 16)
		var fy: int = int(h["pos"]["y"]) + STATE.rng.roll(-16, 16)
		if not WORLD.chunk_ready(fx, fy):
			continue
		var dv2 := Rng.dist(fx, fy, int(h["pos"]["x"]), int(h["pos"]["y"]))
		if dv2 < 4 or dv2 > 20:
			continue
		if not WORLD.passable(fx, fy) or WORLD.mob_at(fx, fy) != null or WORLD.npc_at(fx, fy) != null:
			continue
		if WORLD.safe_zone_at(fx, fy):
			continue
		m["x"] = fx
		m["y"] = fy
		WORLD.add_mob(m)
		return

static func respawn_spot_near(hx: int, hy: int) -> Variant:
	if WORLD.passable(hx, hy) and WORLD.mob_at(hx, hy) == null and WORLD.npc_at(hx, hy) == null:
		return {"x": hx, "y": hy}
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if dx == 0 and dy == 0:
				continue
			var nx := hx + dx
			var ny := hy + dy
			if WORLD.passable(nx, ny) and WORLD.mob_at(nx, ny) == null and WORLD.npc_at(nx, ny) == null:
				return {"x": nx, "y": ny}
	return null

static func nudge_hero_toward(wx: int, wy: int) -> void:
	var h = STATE.hero()
	var dx := Rng.sgn(wx - int(h["pos"]["x"]))
	var dy := Rng.sgn(wy - int(h["pos"]["y"]))
	var nx := int(h["pos"]["x"]) + (dx / 4 if dx != 0 else 0)
	var ny := int(h["pos"]["y"]) + (dy / 4 if dy != 0 else 0)
	if WORLD.walkable(nx, ny) and WORLD.mob_at(nx, ny) == null and WORLD.npc_at(nx, ny) == null:
		h["pos"]["x"] = nx
		h["pos"]["y"] = ny

# ---- Context actions ----

static func act_context() -> void:
	if STATE.state == null or STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
		return
	Walk.stop_walk()
	var h = STATE.hero()
	var m: Variant = adj_mob()
	if m != null:
		if Combat.stance(str(m["fac"]), "player") < 0 or m.get("player_aggressor", 0):
			if Path.melee_line(int(h["pos"]["x"]), int(h["pos"]["y"]), int(m["x"]), int(m["y"])):
				Combat.swing(m)
				Turn.end_turn()
			else:
				LOG.log_line("Act failed: no clear line to " + str(m["name"]) + ".")
			return
		if Path.melee_line(int(h["pos"]["x"]), int(h["pos"]["y"]), int(m["x"]), int(m["y"])):
			Combat.swing(m)
			Turn.end_turn()
		else:
			Needs.shoo_mob(m)
		return
	var n: Variant = adj_npc()
	if n != null:
		if Combat.stance(str(n["fac"]), "player") < 0 or n.get("player_aggressor", 0):
			if Path.melee_line(int(h["pos"]["x"]), int(h["pos"]["y"]), int(n["x"]), int(n["y"])):
				Combat.swing_npc(n)
			else:
				LOG.log_line("Act failed: no clear line to " + str(n["name"]) + ".")
		else:
			Talk.interact_npc(n)
		return
	if WORLD.ground_at(int(h["pos"]["x"]), int(h["pos"]["y"])) != null:
		pickup()
		return
	if tile_interactable(int(h["pos"]["x"]), int(h["pos"]["y"])):
		interact()
		return
	if Tilework.work_tile(int(h["pos"]["x"]), int(h["pos"]["y"])):
		Turn.end_turn()
		return
	LOG.log_line("Nothing in reach. Step closer or tap a far tile to auto-walk.")

static func act_attack() -> void:
	if STATE.state == null or STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
		return
	Walk.stop_walk()
	var h = STATE.hero()
	var target: Variant = null
	for wy in range(int(h["pos"]["y"]) - 1, int(h["pos"]["y"]) + 2):
		for wx in range(int(h["pos"]["x"]) - 1, int(h["pos"]["x"]) + 2):
			if wx == int(h["pos"]["x"]) and wy == int(h["pos"]["y"]):
				continue
			var m = WORLD.mob_at(wx, wy)
			if m != null and Combat.ent_hostile(m):
				target = m
	for wy in range(int(h["pos"]["y"]) - 1, int(h["pos"]["y"]) + 2):
		for wx in range(int(h["pos"]["x"]) - 1, int(h["pos"]["x"]) + 2):
			if target != null:
				break
			if wx == int(h["pos"]["x"]) and wy == int(h["pos"]["y"]):
				continue
			var n = WORLD.npc_at(wx, wy)
			if n != null and Combat.ent_hostile(n):
				target = n
	if target == null:
		LOG.log_line("Attack failed: no hostile in reach. Step closer.")
		return
	if not Path.melee_line(int(h["pos"]["x"]), int(h["pos"]["y"]), int(target["x"]), int(target["y"])):
		LOG.log_line("Attack failed: no clear line to " + str(target["name"]) + ".")
		return
	if WORLD.npc_at(int(target["x"]), int(target["y"])) == target:
		Combat.swing_npc(target)
	else:
		Combat.swing(target)
	Turn.end_turn()

static func act_shoot() -> bool:
	if STATE.state == null or STATE.state["phase"] != "play":
		return false
	var h = STATE.hero()
	var w = Hero.ranged_weapon_of(h)
	if w == null:
		LOG.notify("No ranged weapon in hand.")
		return false
	var best: Variant = null
	var bd := 999
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) <= 0 or not Combat.ent_hostile(m):
			continue
		var d := Rng.dist(int(m["x"]), int(m["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
		if d < 1 or d > int(w["range"]):
			continue
		if not Path.los_clear(int(h["pos"]["x"]), int(h["pos"]["y"]), int(m["x"]), int(m["y"])):
			continue
		if d < bd:
			bd = d
			best = m
	for n in WORLD.world["npcs"]:
		if n.has("hp") and int(n["hp"]) <= 0:
			continue
		if not Combat.ent_hostile(n):
			continue
		var d2 := Rng.dist(int(n["x"]), int(n["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
		if d2 < 1 or d2 > int(w["range"]):
			continue
		if not Path.los_clear(int(h["pos"]["x"]), int(h["pos"]["y"]), int(n["x"]), int(n["y"])):
			continue
		if d2 < bd:
			bd = d2
			best = n
	if best == null:
		LOG.log_line("Shoot failed: no hostile in sight within " + str(w["range"]) + " tiles.", "warn")
		return false
	Combat.player_ranged_shot(best)
	return true

static func act_defend() -> void:
	var h = STATE.hero()
	var ddef := Hero.calc_derived(h)
	h["buff"]["def"] = {"v": 4 + int(round(float(ddef["def"]) * 0.1)), "t": 2}
	LOG.log_line("You brace: defense +" + str(h["buff"]["def"]["v"]) + " for 2 turns.", "good")

static func use_item(bag_idx: int) -> void:
	var h = STATE.hero()
	if bag_idx < 0 or bag_idx >= h["bag"].size():
		return
	var it: Dictionary = h["bag"][bag_idx]
	var kind := str(it.get("kind", ""))
	if kind == "weapon" or kind == "armor" or kind == "pack" or kind == "trinket":
		if Items.item_wearable(it):
			Hero.equip_item(h, it)
			Turn.end_turn()
		return
	if kind == "use":
		var healed := 0
		if int(it.get("hp", 0)) > 0:
			healed = mini(int(it["hp"]), int(Hero.calc_derived(h)["hp_max"]) - int(h["hp"]))
			Combat.add_hp(int(it["hp"]))
		if int(it.get("mp", 0)) > 0:
			h["mp"] = mini(int(Hero.calc_derived(h)["mp_max"]), int(h["mp"]) + int(it["mp"]))
		if float(it.get("feed", 0)) > 0.0:
			h["feed"] = minf(100.0, float(h["feed"]) + float(it["feed"]))
		if float(it.get("hydr", 0)) > 0.0:
			h["hydr"] = minf(100.0, float(h["hydr"]) + float(it["hydr"]))
		if it.get("cure", 0):
			h["poison"] = null
		if it.get("torch", 0):
			h["torch_on"] = 1
			LOG.log_line("You light a torch.", "good")
		if it.get("raw", 0) and STATE.rng.chance(0.35):
			STATE.hero()["poison"] = {"t": 3, "d": 2}
			LOG.log_line("The raw meat sits poorly. You feel sick.", "bad")
		var verb := "consume"
		if Items.is_food(it):
			verb = Items.food_verb(it)
		LOG.log_line("You " + verb + " " + str(it["name"]) + "." + (" Recovered " + str(healed) + " HP." if healed > 0 else ""), "good")
		Items.bag_take_one(h, it)
		Turn.end_turn()
		return
	LOG.log_line("You turn the " + str(it["name"]) + " over in your hands.", "sys")
