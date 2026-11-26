extends Node

var failures: int = 0
var _build_epoch: int = 0

func check(cond: bool, label: String) -> void:
	if cond:
		print("PASS: " + label)
	else:
		failures += 1
		print("FAIL: " + label)

func _pick_target(hx: int, hy: int) -> Variant:
	var hsx := WorldStore.sec_of(hx)
	var hsy := WorldStore.sec_of(hy)
	for ring in range(1, 4):
		for dy in range(-ring, ring + 1):
			for dx in range(-ring, ring + 1):
				if maxi(abs(dx), abs(dy)) != ring:
					continue
				var sx := hsx + dx
				var sy := hsy + dy
				if Travel.sector_impassable(sx, sy):
					continue
				@warning_ignore("integer_division")
				var probe_x: int = sx * DATA.TSEC + DATA.TSEC / 2
				@warning_ignore("integer_division")
				var probe_y: int = sy * DATA.TSEC + DATA.TSEC / 2
				if not Travel.travel_probe_open(probe_x, probe_y):
					continue
				var route: Variant = Travel.chunk_route(WorldStore.chunk_of_x(hx), WorldStore.chunk_of_x(hy), WorldStore.chunk_of_x(probe_x), WorldStore.chunk_of_x(probe_y))
				if route == null:
					continue
				return {"sx": sx, "sy": sy, "px": probe_x, "py": probe_y, "route": route}
	return null

func _ready() -> void:
	await get_tree().process_frame
	print("=== TRAVEL TEST START ===")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "travel-seed-2"})
	check(STATE.state != null, "state created")
	var h = STATE.hero()
	check(h != null, "hero created")
	check(WORLD.world != null, "world created")
	check(WORLD.z() == 0, "surface layer")
	WORLD.fov()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	check(Travel.active() == false, "travel idle at boot")
	check(Travel.travel_eta_text(90.0) == "1h 30m", "eta text format")
	check(Travel.travel_eta_text(1500.0) == "1d 1h", "eta text days")
	check(Travel.travel_eta_text(5.0) == "5m", "eta text minutes")
	var target: Variant = _pick_target(hx, hy)
	check(target != null, "reachable sector found near spawn")
	if target != null:
		var sx := int(target["sx"])
		var sy := int(target["sy"])
		var probe_x := int(target["px"])
		var probe_y := int(target["py"])
		var route: Variant = target["route"]
		check(not Travel.sector_impassable(sx, sy), "target sector passable")
		check((route as Array).size() > 0, "chunk route has waypoints: " + str((route as Array).size()))
		var segs: Variant = Travel.travel_segs_build(hx, hy, route, probe_x, probe_y)
		var turns := Travel.travel_turns_of(segs)
		check(turns >= 4, "travel turns estimated: " + str(turns))
		var rd := Travel.route_danger(route)
		check(int(rd["peak"]) >= 1, "danger readout peak: " + str(rd["peak"]))
		check(int(rd["avg"]) >= 1, "danger readout avg: " + str(rd["avg"]))
		var tt := Travel.sector_terrain_of(sx, sy)
		check(Travel.sector_terrain_label(tt) != "", "terrain label: " + Travel.sector_terrain_label(tt))
		Travel.sector_tap(sx, sy)
		check(UI.modal_open(), "sector tap opens travel modal")
		UI.close_modal()
		check(not UI.modal_open(), "modal closed")
		var dist0 := Rng.dist(hx, hy, probe_x, probe_y)
		Travel.start_travel(probe_x, probe_y, turns, segs)
		check(Travel.active(), "travel started")
		check(int(Travel.trv["turns"]) >= 4, "travel turn budget set")
		var guard := 0
		while Travel.active() and guard < 4000:
			guard += 1
			Travel.step_batch()
			if not Travel.active() and Travel.trv_halted != null:
				Travel.continue_halted()
		check(not Travel.active(), "travel ended (batches: " + str(guard) + ")")
		var nh = STATE.hero()
		var d1 := Rng.dist(int(nh["pos"]["x"]), int(nh["pos"]["y"]), probe_x, probe_y)
		var moved := Rng.dist(hx, hy, int(nh["pos"]["x"]), int(nh["pos"]["y"]))
		check(d1 <= 24 or moved > 40, "hero made progress toward target (start " + str(dist0) + ", end " + str(d1) + ", moved " + str(moved) + ")")
		check(int(STATE.state["turn"]) > 0, "turns advanced during travel: " + str(STATE.state["turn"]))
	Travel.start_travel(hx + 3, hy, 10, null)
	check(Travel.active(), "second travel started")
	Travel.travel_cancel("Travel cancelled.")
	check(not Travel.active(), "travel cancelled")
	Travel.start_travel(hx + 3, hy, 10, null)
	Travel.travel_halt()
	check(not Travel.active(), "travel halted")
	check(Travel.trv_halted != null, "halted state stored")
	var resumed := Travel.continue_halted()
	check(resumed and Travel.active(), "halted travel resumed")
	check(Travel.trv != null and int(Travel.trv["ignore"]) == 1, "resumed travel ignores wounds")
	Travel.travel_cancel("Travel cancelled.")
	check(not Travel.active(), "resumed travel cancelled")
	check(Travel.cancel_if_active("Travel cancelled.") == false, "cancel_if_active no-op when idle")
	var mm := Minimap.new()
	add_child(mm)
	mm.size = Vector2(240, 240)
	_build_epoch = 0
	var rsx := WorldStore.sec_of(int(STATE.hero()["pos"]["x"]))
	var rsy := WorldStore.sec_of(int(STATE.hero()["pos"]["y"]))
	var rt: Variant = await mm.build_rough_tex(rsx, rsy)
	check(rt != null, "rough sector texture built")
	var pt: Variant = await mm.build_preview_tex(rsx, rsy)
	check(pt != null, "sector preview texture built")
	var nh2 = STATE.hero()
	var marks := mm.collect_markers(Vector2(int(nh2["pos"]["x"]), int(nh2["pos"]["y"])), 4096)
	check(marks.size() >= 1, "markers found: " + str(marks.size()))
	var town_found := false
	for mk in marks:
		if str(mk["kind"]) == "town":
			town_found = true
	check(town_found, "spawn town marker discovered")
	var ch: Variant = Minimap._sector_chunk_char(int(nh2["pos"]["x"]), int(nh2["pos"]["y"]))
	check(ch != null, "hero tile char readable from seen chunk")
	mm.set_mode("near")
	mm.queue_redraw()
	await get_tree().process_frame
	mm.set_mode("sector")
	mm.queue_redraw()
	var preview_ready := false
	for frame_i in range(24):
		await get_tree().process_frame
		if mm.rough_tex.size() >= 1 and mm.preview_tex.size() >= 1:
			preview_ready = true
			break
	check(preview_ready, "sector mode caches populated")
	mm.queue_free()
	check(not UI.modal_open(), "no modal left open")
	print("=== TRAVEL TEST DONE — failures: " + str(failures) + " ===")
	var exit_code := 0
	if failures > 0:
		exit_code = 1
	get_tree().quit(exit_code)
