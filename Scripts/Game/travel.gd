class_name Travel
extends RefCounted

const NON_NATURAL: String = "tRbHUDFuLVEOWcdpP"
const SECTOR_DIRS: Array = [[1, 0], [0, 1], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]

static var trv: Variant = null
static var trv_halted: Variant = null
static var chunk_cache: Dictionary = {}
static var sec_terrain_cache: Dictionary = {}

static func active() -> bool:
	return trv != null

static func halted_state() -> Variant:
	return trv_halted

static func cancel_if_active(msg: String) -> bool:
	if trv == null:
		return false
	travel_cancel(msg)
	return true

static func travel_char_open(ch: String) -> bool:
	var ent: Variant = DATA.tile_idx.get(ch, null)
	if ent == null:
		return false
	if int(ent.get(&"pass", 0)) == 1 or int(ent.get(&"swim", 0)) == 1:
		return true
	return false

static func chunk_town_near(cx: int, cy: int) -> bool:
	var s0: int = WorldStore.sec_of(cx * DATA.CS) - 1
	var s1: int = WorldStore.sec_of(cx * DATA.CS + DATA.CS - 1) + 1
	var t0: int = WorldStore.sec_of(cy * DATA.CS) - 1
	var t1: int = WorldStore.sec_of(cy * DATA.CS + DATA.CS - 1) + 1
	for sy in range(t0, t1 + 1):
		for sx in range(s0, s1 + 1):
			if not Towns.has_town(sx, sy):
				continue
			var tp := Towns.town_pos(sx, sy)
			var sh := Towns.town_shape(sx, sy)
			var marg: int = int(ceil(float(sh[&"r_max"]))) + 4
			if int(tp[&"x"]) + marg < cx * DATA.CS:
				continue
			if int(tp[&"x"]) - marg >= cx * DATA.CS + DATA.CS:
				continue
			if int(tp[&"y"]) + marg < cy * DATA.CS:
				continue
			if int(tp[&"y"]) - marg >= cy * DATA.CS + DATA.CS:
				continue
			return true
	return false

static func chunk_probe(cx: int, cy: int) -> Dictionary:
	var key := str(WORLD.z()) + "|" + str(STATE.state[&"seed_text"]) + "|" + str(cx) + "," + str(cy)
	var hit: Variant = chunk_cache.get(key, null)
	if hit != null:
		return hit
	if chunk_cache.size() > 4000:
		chunk_cache = {}
	var tally := {}
	var water := 0
	var blocked := 0
	var natural := 0
	for idx in range(25):
		var wx: int = cx * DATA.CS + int(floor(float(idx % 5) * float(DATA.CS) / 5.0 + float(DATA.CS) / 10.0))
		@warning_ignore("integer_division")
		var wy: int = cy * DATA.CS + int(floor(float(int(idx / 5)) * float(DATA.CS) / 5.0 + float(DATA.CS) / 10.0))
		var ch := WorldGen.terrain_char_at(wx, wy)
		if WORLD.chunk_ready(wx, wy):
			ch = WORLD.tile_at(wx, wy)
		tally[ch] = float(tally.get(ch, 0.0)) + 1.0
		if ch == "o" or ch == "w" or ch == "v":
			water += 1
		if NON_NATURAL.find(ch) >= 0:
			continue
		natural += 1
		if not travel_char_open(ch):
			blocked += 1
	var best := "g"
	var best_n := -1.0
	for ch2 in tally.keys():
		if float(tally[ch2]) > best_n:
			best_n = float(tally[ch2])
			best = str(ch2)
	var shut := 0
	for side in range(4):
		var sealed := true
		var side_natural := 0
		for step in range(12):
			var lx := 0
			var ly := 0
			if side < 2:
				lx = step * 2
				if side == 0:
					ly = 0
				else:
					ly = DATA.CS - 1
			else:
				if side == 2:
					lx = 0
				else:
					lx = DATA.CS - 1
				ly = step * 2
			var sx2 := cx * DATA.CS + lx
			var sy2 := cy * DATA.CS + ly
			var ech := WorldGen.terrain_char_at(sx2, sy2)
			if WORLD.chunk_ready(sx2, sy2):
				ech = WORLD.tile_at(sx2, sy2)
			if travel_char_open(ech):
				sealed = false
			if NON_NATURAL.find(ech) < 0:
				side_natural += 1
		if sealed and side_natural >= 6:
			shut += 1
	var out := {"ch": best, "water": water, "blocked": blocked, "natural": natural, "sides_closed": shut}
	@warning_ignore("integer_division")
	if WORLD.chunk_ready(cx * DATA.CS + DATA.CS / 2, cy * DATA.CS + DATA.CS / 2):
		chunk_cache[key] = out
	return out

static func chunk_danger(cx: int, cy: int) -> int:
	@warning_ignore("integer_division")
	return WORLD.danger_at(cx * DATA.CS + DATA.CS / 2, cy * DATA.CS + DATA.CS / 2)

static func chunk_impassable(cx: int, cy: int) -> bool:
	if WORLD.z() < 1 and chunk_town_near(cx, cy):
		return false
	var pr := chunk_probe(cx, cy)
	if int(pr[&"water"]) >= 16:
		return true
	if int(pr[&"blocked"]) >= 14 and int(pr[&"blocked"]) * 2 >= int(pr[&"natural"]):
		return true
	if int(pr[&"sides_closed"]) >= 4:
		return true
	return false

static func chunk_step_cost(cx: int, cy: int) -> float:
	var pr := chunk_probe(cx, cy)
	var cost := 0.75
	if str(pr[&"ch"]) == "M":
		cost = 1.05
	elif str(pr[&"ch"]) == "h" or str(pr[&"ch"]) == "m":
		cost = 0.9
	if int(pr[&"water"]) >= 10:
		cost = 1.35
	elif str(pr[&"ch"]) == "w":
		cost = 1.25
	cost += float(chunk_danger(cx, cy)) * 0.03
	return cost

static func chunk_route(cx0: int, cy0: int, cx1: int, cy1: int) -> Variant:
	var open_list: Array = [{"x": cx0, "y": cy0, "g": 0.0, "f": float(Rng.dist(cx0, cy0, cx1, cy1)), "e": 0.0}]
	var came := {}
	var best_g := {}
	best_g[str(cx0) + "," + str(cy0)] = 0.0
	var guard := 0
	while open_list.size() > 0 and guard < 6000:
		guard += 1
		var best_i := 0
		for idx in range(1, open_list.size()):
			if float(open_list[idx][&"f"]) < float(open_list[best_i][&"f"]):
				best_i = idx
			elif float(open_list[idx][&"f"]) == float(open_list[best_i][&"f"]) and float(open_list[idx][&"e"]) < float(open_list[best_i][&"e"]):
				best_i = idx
		var cur: Dictionary = open_list.pop_at(best_i)
		var cur_k := str(cur[&"x"]) + "," + str(cur[&"y"])
		if float(cur[&"g"]) > float(best_g[cur_k]):
			continue
		if int(cur[&"x"]) == cx1 and int(cur[&"y"]) == cy1:
			var out: Array = []
			var walk_k: Variant = cur_k
			while walk_k != null:
				var parts: PackedStringArray = str(walk_k).split(",")
				out.push_front([int(parts[0]), int(parts[1])])
				walk_k = came.get(walk_k, null)
			out.pop_front()
			return out
		for didx in range(SECTOR_DIRS.size()):
			var nx: int = int(cur[&"x"]) + int(SECTOR_DIRS[didx][0])
			var ny: int = int(cur[&"y"]) + int(SECTOR_DIRS[didx][1])
			var is_dst: bool = nx == cx1 and ny == cy1
			if is_dst and chunk_impassable(nx, ny):
				return null
			if not is_dst and chunk_impassable(nx, ny):
				continue
			var n_k := str(nx) + "," + str(ny)
			var next_g := float(cur[&"g"]) + chunk_step_cost(nx, ny)
			if best_g.has(n_k) and float(best_g[n_k]) <= next_g:
				continue
			best_g[n_k] = next_g
			came[n_k] = cur_k
			var nh := float(Rng.dist(nx, ny, cx1, cy1))
			var ne := sqrt(float((nx - cx1) * (nx - cx1) + (ny - cy1) * (ny - cy1)))
			open_list.append({"x": nx, "y": ny, "g": next_g, "f": next_g + nh, "e": ne})
	return null

static func sector_terrain_of(sx: int, sy: int) -> Dictionary:
	var key := str(WORLD.z()) + "|" + str(STATE.state[&"seed_text"]) + "|" + str(sx) + "," + str(sy)
	var hit: Variant = sec_terrain_cache.get(key, null)
	if hit != null:
		return hit
	var tally := {}
	var water := 0
	for idx in range(25):
		var wx: int = sx * DATA.TSEC + int(floor(float(idx % 5) * float(DATA.TSEC) / 5.0 + float(DATA.TSEC) / 10.0))
		@warning_ignore("integer_division")
		var wy: int = sy * DATA.TSEC + int(floor(float(int(idx / 5)) * float(DATA.TSEC) / 5.0 + float(DATA.TSEC) / 10.0))
		var ch := WorldGen.terrain_char_at(wx, wy)
		tally[ch] = float(tally.get(ch, 0.0)) + 1.0
		if ch == "o" or ch == "w" or ch == "v":
			water += 1
	var best := "g"
	var best_n := -1.0
	for ch2 in tally.keys():
		if float(tally[ch2]) > best_n:
			best_n = float(tally[ch2])
			best = str(ch2)
	var out := {"ch": best, "water": water}
	if sec_terrain_cache.size() > 4000:
		sec_terrain_cache = {}
	sec_terrain_cache[key] = out
	return out

static func sector_terrain_label(tt: Dictionary) -> String:
	var ent: Variant = DATA.tile_idx.get(str(tt[&"ch"]), null)
	if ent == null:
		return str(tt[&"ch"])
	return str(ent[&"name"])

static func sector_step_cost(sx: int, sy: int) -> float:
	var tt := sector_terrain_of(sx, sy)
	var cost := 0.75
	if str(tt[&"ch"]) == "M":
		cost = 1.05
	elif str(tt[&"ch"]) == "h" or str(tt[&"ch"]) == "m":
		cost = 0.9
	if int(tt[&"water"]) >= 13:
		cost = 1.35
	elif str(tt[&"ch"]) == "o":
		cost = 1.6
	elif str(tt[&"ch"]) == "w":
		cost = 1.25
	return cost

static func sector_impassable(sx: int, sy: int) -> bool:
	var tt := sector_terrain_of(sx, sy)
	if str(tt[&"ch"]) == "o":
		return true
	if int(tt[&"water"]) >= 13:
		return true
	return false

static func sector_turns(sx0: int, sy0: int, sx1: int, sy1: int) -> int:
	@warning_ignore("integer_division")
	var cx0: int = WorldStore.chunk_of_x(sx0 * DATA.TSEC + DATA.TSEC / 2)
	@warning_ignore("integer_division")
	var cy0: int = WorldStore.chunk_of_x(sy0 * DATA.TSEC + DATA.TSEC / 2)
	@warning_ignore("integer_division")
	var cx1: int = WorldStore.chunk_of_x(sx1 * DATA.TSEC + DATA.TSEC / 2)
	@warning_ignore("integer_division")
	var cy1: int = WorldStore.chunk_of_x(sy1 * DATA.TSEC + DATA.TSEC / 2)
	var dx := absi(cx1 - cx0)
	var dy := absi(cy1 - cy0)
	var mul := 1.0
	var tt := sector_terrain_of(sx1, sy1)
	if str(tt[&"ch"]) == "M":
		mul = 1.35
	elif int(tt[&"water"]) >= 13:
		mul = 1.6
	elif str(tt[&"ch"]) == "h" or str(tt[&"ch"]) == "m":
		mul = 1.15
	return maxi(6, int(round(sqrt(float(dx * dx + dy * dy)) * float(DATA.CS) * 0.75 * mul)))

static func travel_eta_text(turns: float) -> String:
	var t := maxi(0, int(round(turns)))
	@warning_ignore("integer_division")
	var hh := int(t / 60)
	var mm := t % 60
	if hh >= 24:
		@warning_ignore("integer_division")
		return str(int(hh / 24)) + "d " + str(hh % 24) + "h"
	if hh <= 0:
		return str(mm) + "m"
	var pad := ""
	if mm < 10:
		pad = "0"
	return str(hh) + "h " + pad + str(mm) + "m"

static func travel_probe_open(tx: int, ty: int) -> bool:
	for ring in range(4):
		for dy in range(-ring, ring + 1):
			for dx in range(-ring, ring + 1):
				if maxi(abs(dx), abs(dy)) != ring:
					continue
				if travel_char_open(WorldGen.terrain_char_at(tx + dx, ty + dy)):
					return true
	return false

static func travel_segs_build(from_x: int, from_y: int, route: Array, tx: int, ty: int) -> Array:
	var pts: Array = [[from_x, from_y]]
	for idx in range(route.size()):
		var wp: Array = route[idx]
		if idx == route.size() - 1:
			pts.append([tx, ty])
		else:
			@warning_ignore("integer_division")
			pts.append([int(wp[0]) * DATA.CS + DATA.CS / 2, int(wp[1]) * DATA.CS + DATA.CS / 2])
	var out: Array = []
	for idx2 in range(1, pts.size()):
		var ax := int(pts[idx2 - 1][0])
		var ay := int(pts[idx2 - 1][1])
		var bx := int(pts[idx2][0])
		var by := int(pts[idx2][1])
		var mul := chunk_step_cost(WorldStore.chunk_of_x(bx), WorldStore.chunk_of_x(by))
		var seg_turns := maxi(2, int(round(float(Rng.dist(ax, ay, bx, by)) * mul)))
		out.append({"x0": ax, "y0": ay, "x1": bx, "y1": by, "turns": seg_turns})
	return out

static func travel_turns_of(segs: Array) -> int:
	var total := 0
	for seg in segs:
		total += int(seg[&"turns"])
	return maxi(4, total)

static func route_danger(route: Variant) -> Dictionary:
	var peak := 0
	var total := 0
	var n := 0
	if route is Array:
		for wp in route:
			var d := chunk_danger(int(wp[0]), int(wp[1]))
			if d > peak:
				peak = d
			total += d
			n += 1
	var avg := 0
	if n > 0:
		avg = int(round(float(total) / float(n)))
	return {"avg": avg, "peak": peak}

static func coords_text(wx: int, wy: int) -> String:
	return "(" + str(wx) + ", " + str(wy) + ")"

static func region_name_at(wx: int, wy: int) -> String:
	var nm: String = str(WorldGen.region_theme_at(wx, wy)[&"name"])
	if nm == "":
		return "the wilds"
	return nm

static func place_where(wx: int, wy: int) -> String:
	var hero = STATE.hero()
	var dx: int = wx - int(hero[&"pos"][&"x"])
	var dy: int = wy - int(hero[&"pos"][&"y"])
	var d := Rng.dist(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"]), wx, wy)
	return "direction " + Rng.compass(dx, dy) + ", " + str(d) + " tiles away (x " + str(wx) + ", y " + str(wy) + ")"

static func carry_locked() -> bool:
	var hero = STATE.hero()
	if hero == null:
		return false
	var caps := Hero.carry_caps(hero)
	return Items.bag_weight(hero) >= float(caps[&"w_over"]) - 0.000001

static func walkable_near(tx: int, ty: int, max_r: int) -> Variant:
	var hero = STATE.hero()
	if hero == null:
		return null
	var best: Variant = null
	var best_d := 1000000000
	for ring in range(1, max_r + 1):
		for dy in range(-ring, ring + 1):
			for dx in range(-ring, ring + 1):
				if maxi(abs(dx), abs(dy)) != ring:
					continue
				var nx := tx + dx
				var ny := ty + dy
				if not WORLD.walkable(nx, ny) or WORLD.mob_at(nx, ny) != null or WORLD.npc_at(nx, ny) != null:
					continue
				var spot_d := Rng.dist(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"]), nx, ny)
				var score := ring * 1000 + spot_d
				if score < best_d:
					best_d = score
					best = {"x": nx, "y": ny}
	return best

static func travel_landing(tx: int, ty: int) -> Dictionary:
	for count in range(21):
		for dy in range(-count, count + 1):
			for dx in range(-count, count + 1):
				if maxi(abs(dx), abs(dy)) != count:
					continue
				var wx := tx + dx
				var wy := ty + dy
				if WORLD.passable(wx, wy) and WORLD.mob_at(wx, wy) == null and WORLD.npc_at(wx, wy) == null:
					return {"x": wx, "y": wy}
	var alt: Variant = walkable_near(tx, ty, 6)
	if alt != null:
		return alt
	return {"x": tx, "y": ty}

static func sector_tap(sx: int, sy: int) -> void:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return
	if WORLD.z() >= 1:
		LOG.notify("No roads down here — climb out first.")
		return
	var hero = STATE.hero()
	if hero == null:
		return
	var csx: int = WorldStore.sec_of(int(hero[&"pos"][&"x"]))
	var csy: int = WorldStore.sec_of(int(hero[&"pos"][&"y"]))
	if sx == csx and sy == csy:
		LOG.notify("You are here — the " + region_name_at(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"])) + " region " + coords_text(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"])))
		return
	if sector_impassable(sx, sy):
		var tt0 := sector_terrain_of(sx, sy)
		LOG.notify("No road crosses that " + sector_terrain_label(tt0) + " — travel hugs the land. Pick a landing on solid ground.")
		return
	@warning_ignore("integer_division")
	var probe_x: int = sx * DATA.TSEC + DATA.TSEC / 2
	@warning_ignore("integer_division")
	var probe_y: int = sy * DATA.TSEC + DATA.TSEC / 2
	if not travel_probe_open(probe_x, probe_y):
		LOG.log_line("Cannot travel there — no walkable ground near that landing.", "warn")
		LOG.notify("Cannot travel there.")
		return
	var dst_cx: int = WorldStore.chunk_of_x(probe_x)
	var dst_cy: int = WorldStore.chunk_of_x(probe_y)
	var cur_cx: int = WorldStore.chunk_of_x(int(hero[&"pos"][&"x"]))
	var cur_cy: int = WorldStore.chunk_of_x(int(hero[&"pos"][&"y"]))
	var route: Variant = chunk_route(cur_cx, cur_cy, dst_cx, dst_cy)
	var segs: Variant = null
	var turns := 0
	if route != null:
		segs = travel_segs_build(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"]), route, probe_x, probe_y)
		turns = travel_turns_of(segs)
	else:
		turns = sector_turns(csx, csy, sx, sy)
	var tt := sector_terrain_of(sx, sy)
	var pr := chunk_probe(dst_cx, dst_cy)
	var seal_note := ""
	if int(pr[&"sides_closed"]) >= 4:
		seal_note = " The chunk ahead reads as sealed off on all four sides."
	var m := UI._modal_base("Sector travel")
	UI._row(m[&"v"], "Set out toward " + region_name_at(probe_x, probe_y) + " — sector " + str(sx) + ", " + str(sy) + " at " + coords_text(probe_x, probe_y) + "?", Color(1.0, 0.9, 0.6))
	UI._row(m[&"v"], "Road time about " + travel_eta_text(float(turns)) + " (" + str(turns) + " turns), routed chunk by chunk. Terrain reads as " + sector_terrain_label(tt) + ", danger level " + str(chunk_danger(dst_cx, dst_cy)) + "." + seal_note + " Hunger and thirst keep ticking, and wild land can ambush you on the way.", Color(0.85, 0.85, 0.8))
	m[&"v"].add_child(UI._btn("Travel", func():
		UI.close_modal()
		start_travel(probe_x, probe_y, turns, segs)))
	m[&"v"].add_child(UI._btn("Not now", func():
		UI.close_modal()))

static func start_travel(tx: int, ty: int, turns: int, segs: Variant) -> void:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return
	Walk.stop_walk()
	if carry_locked():
		LOG.log_line("You are too weighed down to set out — drop something first.", "warn")
		UI.refresh()
		return
	trv_halted = null
	var hero = STATE.hero()
	var eff_turns := turns
	if eff_turns <= 0:
		eff_turns = 6
	trv = {
		"tx": tx, "ty": ty,
		"x0": int(hero[&"pos"][&"x"]), "y0": int(hero[&"pos"][&"y"]),
		"turns": maxi(4, eff_turns), "done": 0,
		"hp0": int(hero[&"hp"]),
		"sec": str(WorldStore.sec_of(int(hero[&"pos"][&"x"]))) + "," + str(WorldStore.sec_of(int(hero[&"pos"][&"y"]))),
		"segs": segs, "seg_i": 0, "seg_t": 0, "ignore": 0,
	}
	LOG.log_line("Player sets out toward " + region_name_at(tx, ty) + " — " + place_where(tx, ty) + ", about " + travel_eta_text(float(trv[&"turns"])) + " on the road.", "sys")
	UI.refresh()

static func step_batch() -> bool:
	if trv == null:
		return false
	if STATE.state == null:
		trv = null
		return false
	var hero = STATE.hero()
	if hero == null:
		trv = null
		return false
	var batch: int = clampi(int(ceil(float(int(trv[&"turns"])) / 60.0)), 1, 24)
	for idx in range(batch):
		if trv == null:
			return false
		if not _leg(hero):
			return false
		if Turn.turn_busy():
			return true
	if trv == null:
		return false
	if int(trv[&"done"]) >= int(trv[&"turns"]):
		travel_finish()
		return false
	return true

static func _leg(hero: Dictionary) -> bool:
	trv[&"done"] = int(trv[&"done"]) + 1
	var segs: Variant = trv[&"segs"]
	if segs is Array and (segs as Array).size() > 0:
		travel_advance(hero)
	else:
		var p := float(int(trv[&"done"])) / float(int(trv[&"turns"]))
		hero[&"pos"][&"x"] = int(round(float(int(trv[&"x0"])) + (float(int(trv[&"tx"])) - float(int(trv[&"x0"]))) * p))
		hero[&"pos"][&"y"] = int(round(float(int(trv[&"y0"])) + (float(int(trv[&"ty"])) - float(int(trv[&"y0"]))) * p))
	WORLD.ensure_chunks()
	WORLD.fov()
	Turn.end_turn()
	var sec_now := str(WorldStore.sec_of(int(hero[&"pos"][&"x"]))) + "," + str(WorldStore.sec_of(int(hero[&"pos"][&"y"])))
	if sec_now != str(trv[&"sec"]):
		trv[&"sec"] = sec_now
		LOG.log_line("You cross into " + region_name_at(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"])) + " " + coords_text(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"])) + ".", "sys")
	if _event_travel_roll(Turn.danger_now()):
		travel_halt()
		return false
	if int(hero[&"hp"]) < int(trv[&"hp0"]):
		if int(trv[&"ignore"]) > 0:
			LOG.log_line("You ignore the wounds and keep moving.", "warn")
			trv[&"hp0"] = int(hero[&"hp"])
		else:
			travel_halt()
			return false
	if str(STATE.state[&"phase"]) != "play":
		trv = null
		return false
	trv[&"hp0"] = mini(int(trv[&"hp0"]), int(hero[&"hp"]))
	return true

static func travel_advance(hero: Dictionary) -> void:
	var segs: Array = trv[&"segs"]
	var seg: Variant = segs[int(trv[&"seg_i"])]
	if seg == null:
		return
	var p := 1.0
	if int(seg[&"turns"]) > 0:
		p = float(int(trv[&"seg_t"])) / float(int(seg[&"turns"]))
	hero[&"pos"][&"x"] = int(round(float(int(seg[&"x0"])) + (float(int(seg[&"x1"])) - float(int(seg[&"x0"]))) * p))
	hero[&"pos"][&"y"] = int(round(float(int(seg[&"y0"])) + (float(int(seg[&"y1"])) - float(int(seg[&"y0"]))) * p))
	trv[&"seg_t"] = int(trv[&"seg_t"]) + 1
	if int(trv[&"seg_t"]) > int(seg[&"turns"]):
		trv[&"seg_i"] = int(trv[&"seg_i"]) + 1
		trv[&"seg_t"] = 0

static func travel_segs_left() -> Array:
	var out: Array = []
	var hero = STATE.hero()
	var segs: Array = trv[&"segs"]
	for idx in range(int(trv[&"seg_i"]), segs.size()):
		var seg: Dictionary = segs[idx]
		if idx == int(trv[&"seg_i"]):
			out.append({"x0": int(hero[&"pos"][&"x"]), "y0": int(hero[&"pos"][&"y"]), "x1": int(seg[&"x1"]), "y1": int(seg[&"y1"]), "turns": maxi(1, int(seg[&"turns"]) - int(trv[&"seg_t"]))})
		else:
			out.append({"x0": int(seg[&"x0"]), "y0": int(seg[&"y0"]), "x1": int(seg[&"x1"]), "y1": int(seg[&"y1"]), "turns": int(seg[&"turns"])})
	return out

static func travel_reland() -> void:
	var hero = STATE.hero()
	if hero == null:
		return
	if WORLD.passable(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"])):
		return
	var spot := travel_landing(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"]))
	hero[&"pos"][&"x"] = spot[&"x"]
	hero[&"pos"][&"y"] = spot[&"y"]
	WORLD.ensure_chunks()
	WORLD.fov()

static func travel_halt() -> void:
	if trv == null:
		return
	var left_turns := maxi(1, int(trv[&"turns"]) - int(trv[&"done"]))
	var ttx: int = int(trv[&"tx"])
	var tty: int = int(trv[&"ty"])
	var left_segs: Variant = null
	if trv[&"segs"] is Array:
		left_segs = travel_segs_left()
	trv = null
	travel_reland()
	LOG.log_line("A fight on the road halts the column — travel stopped.", "warn")
	LOG.notify("Travel halted.")
	trv_halted = {"tx": ttx, "ty": tty, "turns": left_turns, "segs": left_segs}

static func continue_halted() -> bool:
	if trv_halted == null:
		return false
	var halted: Dictionary = trv_halted
	trv_halted = null
	start_travel(int(halted[&"tx"]), int(halted[&"ty"]), int(halted[&"turns"]), halted[&"segs"])
	if trv != null:
		trv[&"ignore"] = 1
		LOG.log_line("You push on, ignoring attacks on the road.", "warn")
		return true
	return false

static func travel_finish() -> void:
	if trv == null:
		return
	var nm := region_name_at(int(trv[&"tx"]), int(trv[&"ty"]))
	var total := int(trv[&"turns"])
	var spot := travel_landing(int(trv[&"tx"]), int(trv[&"ty"]))
	if not WORLD.passable(int(spot[&"x"]), int(spot[&"y"])) or WORLD.mob_at(int(spot[&"x"]), int(spot[&"y"])) != null or WORLD.npc_at(int(spot[&"x"]), int(spot[&"y"])) != null:
		var safer: Variant = walkable_near(int(spot[&"x"]), int(spot[&"y"]), 8)
		if safer != null:
			spot = safer
	var hero = STATE.hero()
	hero[&"pos"] = {"x": int(spot[&"x"]), "y": int(spot[&"y"]), "z": int(hero[&"pos"].get(&"z", 0))}
	trv = null
	WORLD.ensure_chunks(true)
	WORLD.fov()
	if STATE.node != null and STATE.node.has_method("_snap_camera"):
		STATE.node._snap_camera()
	LOG.log_line("You reach " + region_name_at(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"])) + " " + coords_text(int(hero[&"pos"][&"x"]), int(hero[&"pos"][&"y"])) + " after " + travel_eta_text(float(total)) + " on the road.", "good")
	LOG.notify("Arrived: " + nm)
	UI.refresh()

static func travel_cancel(msg: String) -> void:
	if trv == null:
		return
	trv = null
	travel_reland()
	if msg != "":
		LOG.log_line(msg, "warn")
		LOG.notify(msg)
	UI.refresh()

static func _event_roll_done() -> bool:
	if int(STATE.state[&"ev_cd"]) > 0:
		STATE.state[&"ev_cd"] = int(STATE.state[&"ev_cd"]) - 1
		return true
	return false

static func _event_travel_roll(danger: int) -> bool:
	if _event_roll_done():
		return false
	if STATE.rng.chance(0.0025):
		return false
	if STATE.rng.chance(0.005 + float(danger) * 0.001):
		var pack := 1
		if danger > 3 and STATE.rng.chance(0.35):
			pack = 2
		for idx in range(pack):
			Act.spawn_near(Ents.gen_mob(danger, false, ""))
		LOG.log_line("Ambush on the road — hostiles close in!", "bad")
		STATE.state[&"ev_cd"] = 40
		return true
	if STATE.rng.chance(0.006):
		return false
	return false
