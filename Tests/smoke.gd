extends Node

var failures: int = 0

func check(cond: bool, label: String) -> void:
	if cond:
		print("PASS: " + label)
	else:
		failures += 1
		print("FAIL: " + label)

func _ready() -> void:
	await get_tree().process_frame
	print("=== SMOKE START ===")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "test-seed-1"})
	check(STATE.state != null, "state created")
	check(STATE.hero() != null, "hero created")
	check(int(STATE.hero()["hp"]) > 0, "hero has hp")
	check(WORLD.world != null, "world created")
	check((WORLD.world["towns"] as Array).size() > 0, "spawn town exists")
	check((WORLD.world["pois"] as Array).size() > 3, "pois planned")
	check(not str(STATE.state["world"]["name"]).is_empty(), "world named")
	var h = STATE.hero()
	check(WORLD.chunk_ready(int(h["pos"]["x"]), int(h["pos"]["y"])), "hero chunk ready")
	check(WORLD.vis_has(int(h["pos"]["x"]), int(h["pos"]["y"])), "fov computed")
	check((WORLD.world["npcs"] as Array).size() > 0, "town npcs placed")
	var terrains := {}
	for dy in range(-24, 25):
		for dx in range(-24, 25):
			var ch := WORLD.tile_at(int(h["pos"]["x"]) + dx, int(h["pos"]["y"]) + dy)
			terrains[ch] = true
	check(terrains.size() >= 3, "terrain variety: " + str(terrains.keys()))
	var moved := 0
	for i in range(60):
		var dirs := [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]]
		for d in dirs:
			if Act.move_player(int(d[0]), int(d[1])):
				moved += 1
				Turn.end_turn()
				break
	check(moved > 40, "hero moved " + str(moved) + "/60")
	check(int(STATE.state["turn"]) > 40, "turns advanced: " + str(STATE.state["turn"]))
	check(float(h["feed"]) < 92.0, "hunger drains: " + str(h["feed"]))
	Items.bag_add(h, Items.gen_item(2, "weapon"))
	check((h["bag"] as Array).size() > 2, "bag add works")
	Items.bag_add(h, Items.gen_ammo("arrow", 40))
	var stacks := 0
	for it in h["bag"]:
		if str(it.get("kind", "")) == "ammo":
			stacks += int(it["n"])
	check(stacks == 40, "ammo stacking: " + str(stacks))
	var m := Ents.gen_mob(3, false, "")
	m["x"] = int(h["pos"]["x"]) + 2
	m["y"] = int(h["pos"]["y"])
	WORLD.add_mob(m)
	check(WORLD.mob_at(int(h["pos"]["x"]) + 2, int(h["pos"]["y"])) != null, "mob index works")
	var hp_before := int(m["hp"])
	Combat.swing(m)
	check(int(m["hp"]) < hp_before, "swing deals damage")
	check(int(STATE.hero()["xp"]) > 0 or int(m["hp"]) > 0, "combat resolved")
	var save_ok := Store.save_to("smoke")
	check(save_ok, "save written")
	var turn_snapshot := int(STATE.state["turn"])
	Act.move_player(1, 0)
	Turn.end_turn()
	check(Store.load_from("smoke"), "save loads")
	check(int(STATE.state["turn"]) == turn_snapshot, "turn restored: " + str(turn_snapshot))
	check(STATE.hero() != null, "hero restored")
	Turn.sleep_begin("camp")
	var steps := 0
	while STATE.state.get("sleep", null) != null and steps < 400:
		Turn.sleep_process(12)
		steps += 1
	check(STATE.state.get("sleep", null) == null, "sleep completes")
	check(int(STATE.state["day"]) >= 1, "day advances")
	Turn.sleep_begin("camp")
	steps = 0
	while STATE.state.get("sleep", null) != null and steps < 600:
		Turn.sleep_process()
		steps += 1
	check(STATE.state.get("sleep", null) == null, "sleep completes (pump path)")
	Turn.frame_budget_us = -1
	WORLD.world["ground"].append({"kind": "gold", "x": int(h["pos"]["x"]), "y": int(h["pos"]["y"]), "n": 25})
	Act.pickup()
	check(int(h["gold"]) >= 25, "gold pickup")
	Act.interact()
	print("=== SMOKE DONE — failures: " + str(failures) + " ===")
	var exit_code := 0
	if failures > 0:
		exit_code = 1
	get_tree().quit(exit_code)
