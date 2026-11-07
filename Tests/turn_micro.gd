class_name TurnProfiler
extends Node

var turns_total: int = 100
var samples: Dictionary = {}

func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		var parts := str(arg).split("=", true, 1)
		if parts[0] == "--profile-turns":
			turns_total = maxi(1, int(parts[1]))
	await get_tree().process_frame
	print("=== TURN MICRO PROFILE ===")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "profile-seed"})
	for i in range(5):
		Turn.end_turn()
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	h["hp"] = int(derived["hp_max"])
	for i in range(turns_total):
		h["hp"] = int(derived["hp_max"])
		_t("needs_hero", func() -> void: Needs.needs_hero_tick())
		_t("needs_entities", func() -> void: Needs.needs_entities_tick())
		_t("regen", func() -> void: Needs.needs_regen_tick())
		_t("mobs_act", func() -> void: AI.mobs_act())
		_t("npcs_act", func() -> void: AI.npcs_act())
		_t("quest_tick", func() -> void: Quests.quest_tick())
		_t("ill_drip", func() -> void: Needs.needs_ill_drip_tick())
		_t("obj_regrow", func() -> void: Tilework.obj_regrow_tick())
		_t("fov", func() -> void: WORLD.fov())
		_t("ui_refresh", func() -> void: UI.refresh())
		if STATE.state.get("dying", 0):
			break
	print("mobs=%d npcs=%d chunks=%d view_r=%d" % [(WORLD.world["mobs"] as Array).size(), (WORLD.world["npcs"] as Array).size(), (WORLD.world["chunks"] as Dictionary).size(), WORLD.view_range()])
	print("step_toward=%d chase_step=%d" % [AI.dbg_step_toward, AI.dbg_chase_step])
	_report()
	get_tree().quit(0)

func _t(key: String, fn: Callable) -> void:
	var t0 := Time.get_ticks_usec()
	fn.call()
	var dt := Time.get_ticks_usec() - t0
	if not samples.has(key):
		samples[key] = {"sum": 0, "max": 0, "n": 0}
	samples[key]["sum"] += dt
	samples[key]["n"] += 1
	if dt > samples[key]["max"]:
		samples[key]["max"] = dt

func _report() -> void:
	print("=== TURN MICRO REPORT (n=%d) ===" % turns_total)
	var total := 0
	for key in samples.keys():
		total += samples[key]["sum"]
	var rows := samples.keys()
	rows.sort_custom(func(a, b) -> bool: return samples[a]["sum"] > samples[b]["sum"])
	for key in rows:
		var s: Dictionary = samples[key]
		print("%-14s avg=%6.2fms max=%6.2fms share=%4.1f%%" % [key, float(s["sum"]) / float(s["n"]) / 1000.0, float(s["max"]) / 1000.0, 100.0 * float(s["sum"]) / float(maxi(1, total))])
	print("sum avg per turn=%.2fms" % (float(total) / float(maxi(1, turns_total)) / 1000.0))
