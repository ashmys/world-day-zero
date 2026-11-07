class_name AI
extends RefCounted

static var dbg_step_toward: int = 0
static var dbg_chase_step: int = 0

static func ent_sight_mul() -> float:
	return clampf(float(SET.getv("ent_sight_mul")), 1.0, 3.0)

static func mob_sight(m: Dictionary) -> int:
	return maxi(1, int(round(float(m.get("sight", 1)) * ent_sight_mul())))

static func npc_sight(n: Dictionary) -> int:
	return maxi(1, int(round(float(n.get("sight", 1)) * ent_sight_mul())))

static func can_see_foe(d: int, wx: int, wy: int) -> bool:
	if d > 2 and not WORLD.lit_here(wx, wy):
		return false
	return true

static func mob_terrain(wx: int, wy: int) -> bool:
	if not WORLD.chunk_ready(wx, wy):
		return false
	var ch := WORLD.tile_at(wx, wy)
	if not WORLD.passable(wx, wy) and ch != "w" and ch != "v":
		return false
	if "tbHUDFu".find(ch) >= 0:
		return false
	if ch == "o":
		return false
	return true

static func mob_pass(wx: int, wy: int) -> bool:
	if not mob_terrain(wx, wy):
		return false
	if WORLD.mob_at(wx, wy) != null:
		return false
	if WORLD.npc_at(wx, wy) != null:
		return false
	var h = STATE.hero()
	if int(h["pos"]["x"]) == wx and int(h["pos"]["y"]) == wy:
		return false
	return true

static func npc_pass(wx: int, wy: int) -> bool:
	if not WORLD.passable(wx, wy):
		return false
	if WORLD.mob_at(wx, wy) != null:
		return false
	if WORLD.npc_at(wx, wy) != null:
		return false
	var h = STATE.hero()
	if int(h["pos"]["x"]) == wx and int(h["pos"]["y"]) == wy:
		return false
	return true

const WATER_SLOW_SPD: int = 11

static func water_slow_apply(ent: Dictionary) -> void:
	if not WORLD.is_swim(int(ent["x"]), int(ent["y"])):
		return
	var spd: int = int(ent.get("spd", 10))
	if spd >= WATER_SLOW_SPD:
		return
	if spd < 9:
		ent["wet_slow"] = 2
	else:
		ent["wet_slow"] = 1

static func chase_safe_blocked(ent: Dictionary, nx: int, ny: int) -> bool:
	if not WORLD.safe_zone_at(nx, ny):
		return false
	if Combat.stance(str(ent["fac"]), "player") < 0:
		return true
	return ent.get("player_aggressor", 0) != 0

static func step_move_ent(ent: Dictionary, move_d: Array) -> void:
	ent["x"] = int(ent["x"]) + int(move_d[0])
	ent["y"] = int(ent["y"]) + int(move_d[1])
	WORLD.world["ix_dirty"] = true
	water_slow_apply(ent)

static func step_greedy_pick(ent: Dictionary, pos: Dictionary) -> Variant:
	var dx := Rng.sgn(int(pos["x"]) - int(ent["x"]))
	var dy := Rng.sgn(int(pos["y"]) - int(ent["y"]))
	var opts := [[dx, dy], [dx, 0], [0, dy]]
	if abs(int(pos["x"]) - int(ent["x"])) < abs(int(pos["y"]) - int(ent["y"])):
		opts = [[dx, dy], [0, dy], [dx, 0]]
	var best_i := -1
	var best_c := 1e9
	for idx in range(opts.size()):
		var nx: int = int(ent["x"]) + int(opts[idx][0])
		var ny: int = int(ent["y"]) + int(opts[idx][1])
		if not mob_pass(nx, ny):
			continue
		if chase_safe_blocked(ent, nx, ny):
			continue
		var dv := WORLD.tile_cost(nx, ny) + float(Rng.dist(nx, ny, int(pos["x"]), int(pos["y"]))) * 0.1
		if dv < best_c:
			best_c = dv
			best_i = idx
	if best_i < 0:
		return null
	return opts[best_i]

static func chase_stuck_track(ent: Dictionary, pos: Dictionary, d0: int) -> void:
	if int(ent.get("chase_tk_x", -99999)) != int(pos["x"]) or int(ent.get("chase_tk_y", -99999)) != int(pos["y"]):
		ent["chase_tk_x"] = int(pos["x"])
		ent["chase_tk_y"] = int(pos["y"])
		ent["chase_stuck"] = 0
		return
	var d1 := Rng.dist(int(ent["x"]), int(ent["y"]), int(pos["x"]), int(pos["y"]))
	if d1 >= int(float(d0) - 0.25):
		ent["chase_stuck"] = int(ent.get("chase_stuck", 0)) + 1
	else:
		ent["chase_stuck"] = 0

static func step_toward(ent: Dictionary, pos: Dictionary) -> void:
	dbg_step_toward += 1
	var far_step := Rng.dist(int(ent["x"]), int(ent["y"]), int(pos["x"]), int(pos["y"])) > 12
	var cc = ent.get("chase_cc", null)
	if cc != null and far_step == cc.get("far", false) and int(cc.get("tx", 0)) == int(pos["x"]) and int(cc.get("ty", 0)) == int(pos["y"]) and int(cc.get("left", 0)) > 0:
		var cdx: int = int(cc.get("dx", 0))
		var cdy: int = int(cc.get("dy", 0))
		if mob_pass(int(ent["x"]) + cdx, int(ent["y"]) + cdy) and not chase_safe_blocked(ent, int(ent["x"]) + cdx, int(ent["y"]) + cdy):
			cc["left"] = int(cc["left"]) - 1
			step_move_ent(ent, [cdx, cdy])
			return
		ent["chase_cc"] = null
	if far_step:
		var d0 := Rng.dist(int(ent["x"]), int(ent["y"]), int(pos["x"]), int(pos["y"]))
		if int(ent.get("chase_stuck", 0)) < 3:
			var greedy = step_greedy_pick(ent, pos)
			if greedy != null:
				step_move_ent(ent, greedy)
				chase_stuck_track(ent, pos, d0)
				return
		dbg_chase_step += 1
		var stuck_step = Path.chase_step(int(ent["x"]), int(ent["y"]), int(pos["x"]), int(pos["y"]), mob_pass, 220)
		if stuck_step != null and not chase_safe_blocked(ent, int(ent["x"]) + int(stuck_step[0]), int(ent["y"]) + int(stuck_step[1])):
			ent["chase_cc"] = {"tx": int(pos["x"]), "ty": int(pos["y"]), "dx": int(stuck_step[0]), "dy": int(stuck_step[1]), "left": 2, "far": true}
			step_move_ent(ent, stuck_step)
		else:
			ent["chase_cc"] = null
		chase_stuck_track(ent, pos, d0)
		return
	var step = Path.chase_step(int(ent["x"]), int(ent["y"]), int(pos["x"]), int(pos["y"]), mob_pass, 260)
	if step != null and chase_safe_blocked(ent, int(ent["x"]) + int(step[0]), int(ent["y"]) + int(step[1])):
		step = null
	if step != null:
		ent["chase_cc"] = {"tx": int(pos["x"]), "ty": int(pos["y"]), "dx": int(step[0]), "dy": int(step[1]), "left": 2, "far": false}
		step_move_ent(ent, step)
		return
	ent["chase_cc"] = null
	var greedy_near = step_greedy_pick(ent, pos)
	if greedy_near != null:
		step_move_ent(ent, greedy_near)

static func wander_mob(m: Dictionary) -> void:
	var dx := STATE.rng.roll(-1, 1)
	var dy := STATE.rng.roll(-1, 1)
	if mob_pass(int(m["x"]) + dx, int(m["y"]) + dy):
		if str(m["fac"]) != "beast" and WORLD.safe_zone_at(int(m["x"]) + dx, int(m["y"]) + dy):
			return
		m["x"] = int(m["x"]) + dx
		m["y"] = int(m["y"]) + dy
		WORLD.world["ix_dirty"] = true
		water_slow_apply(m)

static func grudge_foe(m: Dictionary) -> Variant:
	if STATE.state == null:
		return null
	if not m.has("grudge_id") or int(STATE.state["turn"]) - int(m.get("grudge_t", 0)) > 40:
		return null
	var t: Variant = null
	var kind := str(m.get("grudge_kind", ""))
	if kind == "mob":
		for other in WORLD.world["mobs"]:
			if int(other["id"]) == int(m["grudge_id"]) and int(other["hp"]) > 0:
				t = other
				break
	elif kind == "npc":
		for other in WORLD.world["npcs"]:
			if int(other["id"]) == int(m["grudge_id"]) and (not other.has("hp") or int(other["hp"]) > 0):
				t = other
				break
	elif kind == "player":
		var h = STATE.hero()
		if int(h["hp"]) > 0:
			t = h
	if t == null:
		return null
	var pos := Combat.ent_pos(t)
	var d := Rng.dist(int(m["x"]), int(m["y"]), int(pos["x"]), int(pos["y"]))
	if d > mob_sight(m) * 2 + 2:
		return null
	return {"kind": kind, "ent": t, "pos": pos}

static func weak_foe(m: Dictionary) -> Variant:
	var best: Variant = null
	var h = STATE.hero()
	var sight := mob_sight(m)
	var mfac := str(m["fac"])
	var mx := int(m["x"])
	var my := int(m["y"])
	for other in WORLD.world["mobs"]:
		if other == m or int(other["hp"]) <= 0:
			continue
		if not other.has("hp") or not other.has("hp_max"):
			continue
		if int(other["hp"]) >= int(float(other["hp_max"]) * 0.35):
			continue
		var dx := mx - int(other["x"])
		var dy := my - int(other["y"])
		if absi(dx) > sight or absi(dy) > sight:
			continue
		if Combat.stance(mfac, str(other["fac"])) >= 0:
			continue
		var dv := Rng.dist(mx, my, int(other["x"]), int(other["y"]))
		if dv > sight:
			continue
		if not can_see_foe(dv, int(other["x"]), int(other["y"])):
			continue
		if best == null or float(other["hp"]) / float(other["hp_max"]) < float(best["ent"]["hp"]) / float(best["ent"]["hp_max"]):
			best = {"kind": "mob", "ent": other, "pos": {"x": int(other["x"]), "y": int(other["y"])}}
	for n in WORLD.world["npcs"]:
		if not n.has("hp") or int(n["hp"]) <= 0:
			continue
		if not n.has("hp_max"):
			continue
		if int(n["hp"]) >= int(float(n["hp_max"]) * 0.35):
			continue
		var dnx := mx - int(n["x"])
		var dny := my - int(n["y"])
		if absi(dnx) > sight or absi(dny) > sight:
			continue
		if Combat.stance(mfac, str(n["fac"])) >= 0:
			continue
		var dn := Rng.dist(mx, my, int(n["x"]), int(n["y"]))
		if dn > sight:
			continue
		if not can_see_foe(dn, int(n["x"]), int(n["y"])):
			continue
		if best == null or float(n["hp"]) / float(n["hp_max"]) < float(best["ent"]["hp"]) / float(best["ent"]["hp_max"]):
			best = {"kind": "npc", "ent": n, "pos": Combat.ent_pos(n)}
	if Combat.stance(mfac, "player") < 0:
		if h.has("hp") and h.has("hp_max") and int(h["hp"]) > 0 and int(h["hp"]) < int(float(h["hp_max"]) * 0.35):
			var pos := Combat.ent_pos(h)
			var dv := Rng.dist(mx, my, int(pos["x"]), int(pos["y"]))
			if dv <= sight and can_see_foe(dv, int(pos["x"]), int(pos["y"])):
				best = {"kind": "player", "ent": h, "pos": pos}
	return best

static func nearest_foe(m: Dictionary) -> Variant:
	var h = STATE.hero()
	var best: Variant = null
	var bd := 99999
	var mfac := str(m["fac"])
	var mx := int(m["x"])
	var my := int(m["y"])
	if Combat.stance(mfac, "player") < 0:
		best = {"kind": "player", "ent": h, "pos": h["pos"]}
		bd = Rng.dist(mx, my, int(h["pos"]["x"]), int(h["pos"]["y"]))
	for n in WORLD.world["npcs"]:
		if not n.get("wander", 0) or int(n["hp"]) <= 0:
			continue
		var dx := mx - int(n["x"])
		var dy := my - int(n["y"])
		if absi(dx) > bd or absi(dy) > bd:
			continue
		if Combat.stance(mfac, str(n["fac"])) >= 0:
			continue
		var d := Rng.dist(mx, my, int(n["x"]), int(n["y"]))
		if d < bd:
			bd = d
			best = {"kind": "npc", "ent": n, "pos": {"x": int(n["x"]), "y": int(n["y"])}}
	return best

static func mob_foe_of_player_ally(m: Dictionary) -> Variant:
	var best: Variant = null
	var bd := 99999
	for m2 in WORLD.world["mobs"]:
		if m2 == m or int(m2["hp"]) <= 0:
			continue
		if Combat.stance(str(m2["fac"]), "player") >= 0:
			continue
		var d := Rng.dist(int(m["x"]), int(m["y"]), int(m2["x"]), int(m2["y"]))
		if d > mob_sight(m):
			continue
		if d < bd:
			bd = d
			best = {"kind": "mob", "ent": m2, "pos": {"x": int(m2["x"]), "y": int(m2["y"])}}
	return best

static func ent_try_sleep(ent: Dictionary) -> void:
	if not STATE.is_night() or int(ent.get("asleep", 0)) > 0:
		return
	if int(ent.get("calm", 0)) > 0 or int(ent.get("stun", 0)) > 0:
		return
	if ent.get("spec", 0):
		return
	if ent.get("patrol", null) != null and guard_on_duty(ent):
		return
	if not STATE.rng.chance(0.3):
		return
	ent["asleep"] = STATE.rng.roll(30, 90)
	if WORLD.vis_has(int(ent["x"]), int(ent["y"])):
		LOG.log_line(str(ent["name"]) + " settles down to sleep.", "sys")

static func ent_sleep_tick(ent: Dictionary) -> void:
	ent["asleep"] = int(ent["asleep"]) - 1
	if ent.has("hp") and ent.has("hp_max") and int(ent["hp"]) > 0 and int(ent["hp"]) < int(ent["hp_max"]) and int(STATE.state["turn"]) % 4 == 0:
		ent["hp"] = mini(int(ent["hp_max"]), int(ent["hp"]) + 1)
	if int(ent["asleep"]) <= 0:
		ent["asleep"] = 0
		if WORLD.vis_has(int(ent["x"]), int(ent["y"])):
			LOG.log_line(str(ent["name"]) + " wakes up rested.", "sys")

static func guard_on_duty(n: Dictionary) -> bool:
	var ph := STATE.day_phase()
	if str(n.get("shift", "")) == "night":
		return ph == "night" or ph == "dusk"
	return ph == "day" or ph == "dawn"

static func mobs_act() -> void:
	for m in WORLD.world["mobs"]:
		if int(m[&"hp"]) > 0:
			Ents.job_turn_heal(m)
	var h0 = STATE.hero()
	for m in WORLD.world["mobs"]:
		if int(m[&"hp"]) <= 0:
			continue
		var stun_v := int(m.get(&"stun", 0))
		if stun_v > 0:
			m[&"stun"] = stun_v - 1
			continue
		var calm_v := int(m.get(&"calm", 0))
		if calm_v > 0:
			m[&"calm"] = calm_v - 1
			continue
		var slow_v := int(m.get(&"wet_slow", 0))
		if slow_v > 0:
			m[&"wet_slow"] = slow_v - 1
			continue
		if int(m.get(&"asleep", 0)) > 0:
			ent_sleep_tick(m)
			continue
		if m.get(&"poison_t", 0):
			var php := int(m[&"hp"]) - int(m.get(&"poison_d", 2))
			m[&"hp"] = php
			var pt := int(m.get(&"poison_t", 0)) - 1
			if pt <= 0:
				pt = 0
			m[&"poison_t"] = pt
			if php <= 0:
				Combat.mob_die(m, "poison")
				continue
		if m.get(&"prey", 0):
			var panic_v := int(m.get(&"panic", 0))
			if panic_v > 0:
				m[&"panic"] = panic_v - 1
				Needs.fauna_flee(m)
				continue
			var shy = Needs.fauna_threat(m)
			if shy != null and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(shy["pos"]["x"]), int(shy["pos"]["y"])) <= 2:
				Needs.fauna_flee(m)
				continue
			if STATE.rng.chance(0.25):
				wander_mob(m)
			continue
		if str(m[&"fac"]) == "beast" and not m.get(&"boss", false) and not m.get(&"rival_mob", false):
			var beast_foe = grudge_foe(m)
			if beast_foe == null and int(m["hp"]) < int(float(m["hp_max"]) * 0.3):
				Needs.fauna_flee(m)
				continue
			if beast_foe == null:
				ent_try_sleep(m)
				if STATE.rng.chance(0.3):
					wander_mob(m)
				continue
			var beast_d := Rng.dist(int(m["x"]), int(m["y"]), int(beast_foe["pos"]["x"]), int(beast_foe["pos"]["y"]))
			if beast_d <= 1:
				if beast_foe["kind"] == "npc":
					Combat.mob_hit_npc(m, beast_foe["ent"])
				elif beast_foe["kind"] == "mob":
					_combat_mob_hit_mob(m, beast_foe["ent"])
				else:
					Combat.mob_swing(m)
				continue
			if beast_d <= mob_sight(m) + 2:
				step_toward(m, beast_foe["pos"])
				continue
			if STATE.rng.chance(0.3):
				wander_mob(m)
			continue
		var ad := Rng.dist(int(m["x"]), int(m["y"]), int(h0["pos"]["x"]), int(h0["pos"]["y"]))
		if ad > 40 and not m.get("boss", false) and not m.get("rival_mob", false) and not m.get("goal", 0):
			continue
		var foe = grudge_foe(m)
		if foe == null:
			foe = weak_foe(m)
		if foe == null:
			foe = nearest_foe(m)
		if foe == null and Combat.stance(str(m["fac"]), "player") > 0:
			foe = mob_foe_of_player_ally(m)
		if foe == null:
			ent_try_sleep(m)
			if STATE.rng.chance(0.25):
				wander_mob(m)
			continue
		var dist_v := Rng.dist(int(m["x"]), int(m["y"]), int(foe["pos"]["x"]), int(foe["pos"]["y"]))
		if dist_v > 60:
			continue
		if dist_v <= mob_sight(m) and can_see_foe(dist_v, int(foe["pos"]["x"]), int(foe["pos"]["y"])):
			if dist_v <= 1:
				if foe["kind"] == "npc":
					Combat.mob_hit_npc(m, foe["ent"])
				elif foe["kind"] == "mob":
					_combat_mob_hit_mob(m, foe["ent"])
				else:
					Combat.mob_swing(m)
				continue
			if int(m.get("range", 0)) > 0 and int(m.get("ammo", 0)) > 0 and dist_v <= int(m["range"]) + 2 and STATE.rng.chance(0.55):
				if foe["kind"] == "player":
					Combat.mob_shoot(m)
				else:
					_combat_mob_shoot_nonplayer(m, foe)
				continue
			step_toward(m, foe["pos"])
		else:
			ent_try_sleep(m)
			if STATE.rng.chance(0.25):
				wander_mob(m)
	WORLD.world["mobs"] = WORLD.world["mobs"].filter(func(m): return int(m["hp"]) > 0)
	WORLD.world["ix_dirty"] = true

static func _combat_mob_hit_mob(m: Dictionary, m2: Dictionary) -> void:
	if not Path.melee_line(int(m["x"]), int(m["y"]), int(m2["x"]), int(m2["y"])):
		step_toward(m, Combat.ent_pos(m2))
		return
	var dm := maxi(1, int(round(float(m["atk"]) * (0.85 + STATE.rng.rnd() * 0.3) - float(m2["def"]) * 0.4)))
	m2["hp"] = int(m2["hp"]) - dm
	m2["mark"] = 8
	Combat.taunt_set(m2, "mob", int(m["id"]))
	if Combat.stance(str(m["fac"]), "player") > 0 and Combat.stance(str(m2["fac"]), "player") < 0:
		Needs.aid_rel_bump(m)
	LOG.log_line(str(m["name"]) + " hits " + str(m2["name"]) + " for " + str(dm) + " (" + str(maxi(0, int(m2["hp"]))) + "/" + str(m2["hp_max"]) + " HP).")
	if int(m2["hp"]) <= 0:
		Combat.mob_die(m2, str(m["name"]))

static func _combat_mob_shoot_nonplayer(m: Dictionary, foe: Dictionary) -> void:
	var t = foe["ent"]
	if not Path.los_clear(int(m["x"]), int(m["y"]), int(t["x"]), int(t["y"])):
		step_toward(m, foe["pos"])
		return
	if int(m["ammo"]) > 0:
		m["ammo"] = int(m["ammo"]) - 1
	var dm := maxi(1, int(round(float(m["atk"]) * 0.8 * (0.85 + STATE.rng.rnd() * 0.3) - float(t["def"]) * 0.3)))
	t["hp"] = int(t["hp"]) - dm
	t["mark"] = 8
	Combat.taunt_set(t, "mob", int(m["id"]))
	if foe["kind"] == "npc":
		if Combat.stance(str(m["fac"]), "player") > 0 and Combat.stance(str(t["fac"]), "player") < 0:
			Needs.aid_rel_bump(m)
		LOG.log_line(str(m["name"]) + " shoots " + str(t["name"]) + " for " + str(dm) + " damage.")
		if int(t["hp"]) <= 0:
			Combat.npc_die(t, str(m["name"]))
	else:
		LOG.log_line(str(m["name"]) + " shoots " + str(t["name"]) + " for " + str(dm) + " damage.")
		if int(t["hp"]) <= 0:
			Combat.mob_die(t, str(m["name"]))

static func player_foe_near(n: Dictionary) -> Variant:
	var h = STATE.hero()
	var best: Variant = null
	var bd := 99999
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) <= 0:
			continue
		if Combat.stance(str(m["fac"]), "player") >= 0:
			continue
		if Rng.dist(int(m["x"]), int(m["y"]), int(h["pos"]["x"]), int(h["pos"]["y"])) > 10:
			continue
		var d := Rng.dist(int(n["x"]), int(n["y"]), int(m["x"]), int(m["y"]))
		if d > npc_sight(n):
			continue
		if not can_see_foe(d, int(m["x"]), int(m["y"])):
			continue
		if d < bd:
			bd = d
			best = m
	if best == null:
		return null
	return {"kind": "mob", "ent": best, "pos": {"x": int(best["x"]), "y": int(best["y"])}}

static func npc_help_chance(n: Dictionary, foe) -> float:
	var h = STATE.hero()
	var c := 0.22
	if int(h.get("karma", 0)) > 0:
		c += 0.12
	if int(h.get("karma", 0)) < 0:
		c -= 0.18
	c += (float(n.get("mood", 50)) - 50.0) / 160.0
	if n.has("hp") and n.has("hp_max") and int(n["hp"]) < int(float(n["hp_max"]) * 0.4):
		c -= 0.2
	if foe != null and foe.has("atk") and n.has("atk"):
		c += clampf((float(n["atk"]) - float(foe["atk"])) * 0.04, -0.15, 0.2)
	if Combat.stance(str(n["fac"]), "player") > 0:
		c += 0.5
	return clampf(c, 0.02, 0.95)

static func npc_nearest_foe(n: Dictionary) -> Variant:
	var h = STATE.hero()
	var best: Variant = null
	var bd := 99999
	if Combat.stance(str(n["fac"]), "player") < 0:
		best = {"kind": "player", "ent": h, "pos": h["pos"]}
		bd = Rng.dist(int(n["x"]), int(n["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) <= 0:
			continue
		if Combat.stance(str(n["fac"]), str(m["fac"])) >= 0:
			continue
		var d := Rng.dist(int(n["x"]), int(n["y"]), int(m["x"]), int(m["y"]))
		if d < bd:
			bd = d
			best = {"kind": "mob", "ent": m, "pos": {"x": int(m["x"]), "y": int(m["y"])}}
	return best

static func town_wander(n: Dictionary) -> void:
	if n.get("patrol", null) != null and (n["patrol"] as Array).size() > 0 and n.has("anchor"):
		var patrol: Array = n["patrol"]
		if guard_on_duty(n):
			var pi := int(n.get("pat_i", 0))
			var tgt: Dictionary = patrol[pi % patrol.size()]
			if Rng.dist(int(n["x"]), int(n["y"]), int(tgt["x"]), int(tgt["y"])) <= 1:
				n["pat_i"] = (pi + 1) % patrol.size()
				tgt = patrol[n["pat_i"]]
			if Rng.dist(int(n["x"]), int(n["y"]), int(tgt["x"]), int(tgt["y"])) > 1:
				step_toward(n, tgt)
			return
		var post: Dictionary = patrol[0]
		if Rng.dist(int(n["x"]), int(n["y"]), int(post["x"]), int(post["y"])) > 2:
			step_toward(n, post)
			return
	var lim := int(n.get("anchor_r", 7))
	var dx := STATE.rng.roll(-1, 1)
	var dy := STATE.rng.roll(-1, 1)
	var nx: int = int(n["x"]) + dx
	var ny: int = int(n["y"]) + dy
	if not npc_pass(nx, ny):
		return
	if Rng.dist(nx, ny, int(n["anchor"]["x"]), int(n["anchor"]["y"])) > lim:
		return
	n["x"] = nx
	n["y"] = ny
	WORLD.world["ix_dirty"] = true

static func npc_wander(n: Dictionary) -> void:
	var dx := STATE.rng.roll(-1, 1)
	var dy := STATE.rng.roll(-1, 1)
	if npc_pass(int(n["x"]) + dx, int(n["y"]) + dy):
		n["x"] = int(n["x"]) + dx
		n["y"] = int(n["y"]) + dy
		WORLD.world["ix_dirty"] = true

static func npc_idle_move(n: Dictionary) -> void:
	if n.has("move_tgt") and n["move_tgt"] != null:
		if Rng.dist(int(n["x"]), int(n["y"]), int(n["move_tgt"]["x"]), int(n["move_tgt"]["y"])) <= 1:
			n["move_tgt"] = null
			return
		step_toward(n, n["move_tgt"])
		return
	if n.get("adv", 0):
		Adventurer.adv_act(n)
		return
	if Companion.is_companion(n):
		Companion.follow_step(n, STATE.hero())
		return
	if n.has("anchor"):
		town_wander(n)
	else:
		npc_wander(n)

static func npcs_act() -> void:
	Quests.respawn_check_specials()
	var h0 = STATE.hero()
	for n in WORLD.world["npcs"]:
		if n.has("hp") and int(n["hp"]) > 0:
			Ents.job_turn_heal(n)
		if not n.get("wander", 0) or (n.has("hp") and int(n["hp"]) <= 0):
			continue
		if int(n.get("stun", 0)) > 0:
			n["stun"] = int(n["stun"]) - 1
			continue
		if int(n.get("calm", 0)) > 0:
			n["calm"] = int(n["calm"]) - 1
			continue
		if int(n.get("wet_slow", 0)) > 0:
			n["wet_slow"] = int(n["wet_slow"]) - 1
			continue
		if int(n.get("asleep", 0)) > 0:
			ent_sleep_tick(n)
			continue
		if Rng.dist(int(n["x"]), int(n["y"]), int(h0["pos"]["x"]), int(h0["pos"]["y"])) > 40:
			continue
		var foe = npc_nearest_foe(n)
		if foe == null:
			var pf = player_foe_near(n)
			if pf != null:
				if Combat.stance(str(n["fac"]), "player") > 0:
					foe = pf
				elif int(n.get("aid_cd", 0)) > 0:
					n["aid_cd"] = int(n["aid_cd"]) - 1
				elif not n.has("aid") or n["aid"] == null:
					n["aid"] = 0
					if STATE.rng.chance(npc_help_chance(n, pf["ent"])):
						n["aid"] = 1
					if int(n["aid"]) == 1:
						LOG.log_line(Combat.fac_label(str(n["fac"])) + " " + str(n["name"]) + " decides to help you.", "good")
					else:
						n["aid_cd"] = 30
				elif int(n["aid"]) == 1:
					foe = pf
		elif int(n.get("aid", 0)) == 1 and player_foe_near(n) == null:
			n["aid"] = null
			n["aid_cd"] = 0
		if foe == null:
			ent_try_sleep(n)
			npc_idle_move(n)
			continue
		var dist_v := Rng.dist(int(n["x"]), int(n["y"]), int(foe["pos"]["x"]), int(foe["pos"]["y"]))
		if dist_v <= npc_sight(n) and can_see_foe(dist_v, int(foe["pos"]["x"]), int(foe["pos"]["y"])):
			if dist_v <= 1:
				if foe["kind"] == "mob":
					Combat.npc_hit_mob(n, foe["ent"])
				else:
					Combat.npc_hit_player(n)
				continue
			if int(n.get("range", 0)) > 0 and int(n.get("ammo", 0)) > 0 and dist_v <= int(n["range"]) + 1 and STATE.rng.chance(0.5):
				if foe["kind"] == "player":
					Combat.npc_shoot_player(n)
				else:
					_combat_npc_shoot_mob(n, foe["ent"])
				continue
			step_toward(n, foe["pos"])
		else:
			npc_idle_move(n)
	WORLD.world["npcs"] = WORLD.world["npcs"].filter(func(n): return not n.has("hp") or int(n["hp"]) > 0)
	WORLD.world["ix_dirty"] = true

static func _combat_npc_shoot_mob(n: Dictionary, m: Dictionary) -> void:
	if not Path.los_clear(int(n["x"]), int(n["y"]), int(m["x"]), int(m["y"])):
		step_toward(n, Combat.ent_pos(m))
		return
	var block = Combat.shot_first_block(int(n["x"]), int(n["y"]), int(m["x"]), int(m["y"]))
	if int(n["ammo"]) > 0:
		n["ammo"] = int(n["ammo"]) - 1
	var dm := maxi(1, int(round(float(n["atk"]) * 0.8 * (0.85 + STATE.rng.rnd() * 0.3) - float(m["def"]) * 0.3)))
	if block != null and block["kind"] != "ent":
		Combat.shot_absorb(block, dm, str(n["name"]))
		return
	m["hp"] = int(m["hp"]) - dm
	m["mark"] = 8
	Combat.taunt_set(m, "npc", int(n["id"]))
	Needs.aid_rel_bump(n)
	Companion.aid_bond(n)
	LOG.log_line(Combat.fac_label(str(n["fac"])) + " " + str(n["name"]) + " shoots " + str(m["name"]) + " for " + str(dm) + " (" + str(maxi(0, int(m["hp"]))) + "/" + str(m["hp_max"]) + " HP).")
	if int(m["hp"]) <= 0:
		Combat.mob_die(m, str(n["name"]))
