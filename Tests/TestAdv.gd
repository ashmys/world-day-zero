extends Node

var failures: int = 0

func check(cond: bool, label: String) -> void:
	if cond:
		print("PASS: " + label)
	else:
		failures += 1
		print("FAIL: " + label)

func log_has(part: String) -> bool:
	for l in LOG.lines:
		if str(l["m"]).find(part) >= 0:
			return true
	return false

func _ready() -> void:
	await get_tree().process_frame
	print("=== TESTADV START ===")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "test-adv-1"})
	check(STATE.state != null, "state created")
	check(WORLD.world != null, "world created")
	var h = STATE.hero()
	check(h != null, "hero created")
	var spot: Variant = null
	for r in range(8, 25):
		if spot != null:
			break
		for dy in range(-r, r + 1):
			if spot != null:
				break
			var cand_y: int = int(h["pos"]["y"]) + dy
			for dx in range(-r, r + 1):
				if max(abs(dx), abs(dy)) != r:
					continue
				var cand_x: int = int(h["pos"]["x"]) + dx
				if not WORLD.chunk_ready(cand_x, cand_y) or not WORLD.passable(cand_x, cand_y):
					continue
				if WORLD.mob_at(cand_x, cand_y) != null or WORLD.npc_at(cand_x, cand_y) != null:
					continue
				if WORLD.mob_near(cand_x, cand_y, 1) or WORLD.npc_at(cand_x, cand_y) != null:
					continue
				spot = {"x": cand_x, "y": cand_y}
				break
	check(spot != null, "found free spawn spot")
	var has_dungeon := false
	for p in WORLD.world["pois"]:
		if str(p["k"]) == "dungeon" and Rng.dist(int(p["x"]), int(p["y"]), int(spot["x"]), int(spot["y"])) <= 45:
			has_dungeon = true
	if not has_dungeon:
		WORLD.world["pois"].append({"k": "dungeon", "x": int(spot["x"]) + 3, "y": int(spot["y"]), "name": "Test Delve"})
	var band := Adventurer.adv_spawn_group(int(spot["x"]), int(spot["y"]))
	check(band > 0, "band spawned: " + str(band))
	var advs := []
	for n in WORLD.world["npcs"]:
		if n.get("adv", 0):
			advs.append(n)
	check(advs.size() > 0, "adventurer npcs exist: " + str(advs.size()))
	var all_same := true
	var gid := ""
	for a in advs:
		if gid == "":
			gid = str(a["adv_gid"])
		elif str(a["adv_gid"]) != gid:
			all_same = false
	check(all_same and gid != "", "band shares one gid: " + gid)
	check(str(advs[0]["adv_state"]) == "to_site", "band state to_site")
	check(int(advs[0]["adv_z"]) == 0, "band on surface")
	check(int(advs[0]["anchor_r"]) == 12, "band anchor_r 12")
	var gids := Adventurer.adv_group_ids()
	check(gids.size() == 1, "adv_group_ids finds band: " + str(gids.size()))
	var adv: Dictionary = advs[0]
	adv["adv_site"] = {"x": int(spot["x"]) + 30, "y": int(spot["y"])}
	adv.erase("adv_site_name")
	Adventurer.adv_act(adv)
	check(str(adv["adv_state"]) == "to_site" or str(adv["adv_state"]) == "return" or str(adv["adv_state"]) == "camp", "adv_act keeps valid state: " + str(adv["adv_state"]))
	var before_gold := int(adv.get("gold", 0))
	WORLD.world["ground"].append({"kind": "gold", "x": int(adv["x"]), "y": int(adv["y"]), "n": 7})
	Adventurer.adv_loot_pick(adv)
	check(int(adv["gold"]) == before_gold + 7, "adventurer pockets gold")
	var gold_left := false
	for g in WORLD.world["ground"]:
		if g.get("goal", 0) == 0 and int(g["x"]) == int(adv["x"]) and int(g["y"]) == int(adv["y"]) and str(g["kind"]) == "gold":
			gold_left = true
	check(not gold_left, "gold removed from ground")
	adv["adv_site"] = {"x": int(adv["x"]), "y": int(adv["y"])}
	adv["adv_site_name"] = "a test delve"
	var npcs_before: int = (WORLD.world["npcs"] as Array).size()
	Adventurer.adv_enter_depth(adv)
	check(int(adv["adv_z"]) == 1, "adventurer dived")
	check(str(adv["adv_state"]) == "dive", "adventurer state dive")
	check(int(adv["dive_t"]) >= Adventurer.ADV_DIVE_MIN and int(adv["dive_t"]) <= Adventurer.ADV_DIVE_MAX, "dive_t in range: " + str(adv["dive_t"]))
	check((WORLD.world["npcs"] as Array).size() == npcs_before - 1, "diver left active npcs")
	var lay: Variant = WORLD.world["layers"]["1"]
	check(lay != null and (lay["npcs"] as Array).has(adv), "diver stashed in layer 1")
	STATE.state["turn"] = int(adv["dive_due"]) + 1
	Adventurer.adv_stash_tick()
	check((WORLD.world["npcs"] as Array).has(adv), "stash tick returns diver")
	check(str(adv["adv_state"]) == "return", "diver state return")
	check(int(adv["adv_z"]) == 0, "diver back on surface")
	Adventurer.adv_exit_depth(adv)
	check((WORLD.world["npcs"] as Array).has(adv), "exit depth keeps diver in npcs")
	var comp := Ents.gen_npc("comp", int(spot["x"]) + 1, int(spot["y"]))
	if WORLD.npc_at(int(comp["x"]), int(comp["y"])) != null:
		comp["x"] = int(comp["x"]) + 1
	WORLD.add_npc(comp)
	check(str(comp.get("cls", "")) != "", "comp npc has cls")
	check(comp.has("secret"), "comp npc has secret")
	Talk.talk_comp(comp)
	var comps: Array = STATE.state["npcs"]["comps"]
	check(comps.size() == 1, "companion recruited")
	check(int(comps[0]["ent_id"]) == int(comp["id"]), "comp record ent_id matches")
	check(str(comps[0]["secret"]) == str(comp["secret"]), "comp record secret carried")
	check(int(h["comps"]) == 1, "hero comps count 1")
	var far_recruit := Ents.gen_npc("comp", int(comp["x"]) + 1, int(comp["y"]))
	if WORLD.npc_at(int(far_recruit["x"]), int(far_recruit["y"])) != null:
		far_recruit["x"] = int(far_recruit["x"]) + 1
	WORLD.add_npc(far_recruit)
	Talk.talk_comp(far_recruit)
	check(comps.size() == 2, "second companion recruited")
	Talk.talk_comp(comp)
	Talk.talk_comp(comp)
	Talk.talk_comp(comp)
	Talk.talk_comp(comp)
	Talk.talk_comp(comp)
	Talk.talk_comp(comp)
	check(int(comps[0]["bond"]) == 6, "bond grows via talk: " + str(comps[0]["bond"]))
	Talk.talk_comp(comp)
	check(int(comps[0]["bond"]) == 7, "bond 7: no love yet")
	check(STATE.state["npcs"].get("love", null) == null, "no love below bond 8")
	Talk.talk_comp(comp)
	check(int(comps[0]["bond"]) == 8, "bond 8 reached")
	check(STATE.state["npcs"].get("love", null) == comps[0], "love started at bond 8")
	check(Talk.propose_available(comp) == false, "proposal gated below bond 10")
	Talk.propose(comp)
	check(Talk.married() == false, "proposal below bond 10 does not marry")
	comps[0]["bond"] = 10
	check(Talk.propose_available(comp) == true, "proposal available at bond 10")
	Talk.propose(comp)
	check(Talk.married() == true, "married at bond 10")
	check(int(STATE.state["npcs"].get("married_t", -1)) == int(STATE.state["turn"]), "married_t set")
	check(log_has("wed"), "wedding logged")
	check(log_has("settle into a home") or log_has("keep house") or log_has("no town") or str(comp.get("wed_bed", "")) != "", "spouse housing resolved")
	check(STATE.state["npcs"].get("rival", null) == null, "no rival while other bond low")
	comps[1]["bond"] = 5
	check(Talk.rival_of(far_recruit) == null, "rival not set retroactively")
	STATE.state["npcs"]["rival"] = comps[1]
	check(Talk.rival_of(far_recruit) != null, "rival recorded")
	check(Talk.rival_line(far_recruit) != "", "rival line present")
	check(Talk.rival_line(comp) == "", "non-rival gets no rival line")
	var d0 := Rng.dist(int(comp["x"]), int(comp["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
	comp["x"] = int(h["pos"]["x"]) + 6
	comp["y"] = int(h["pos"]["y"])
	Companion.follow_step(comp, h)
	var d1 := Rng.dist(int(comp["x"]), int(comp["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
	check(d1 < d0, "companion follow step closes distance: " + str(d0) + " -> " + str(d1))
	comp["x"] = int(h["pos"]["x"]) + 1
	comp["y"] = int(h["pos"]["y"])
	Companion.follow_step(comp, h)
	check(int(comp["x"]) == int(h["pos"]["x"]) + 1, "companion holds position when close")
	TownLife.marriage_love_tick()
	check(Talk.married() == true, "marriage tick keeps marriage")
	check(int(comps[0]["bond"]) <= Companion.BOND_CAP, "marriage tick bond capped")
	Companion.dismiss(comp)
	check(comps.size() == 1, "dismiss removes companion")
	check(STATE.state["npcs"].get("love", null) == null, "dismiss of spouse ends love")
	check(int(h["comps"]) == 1, "hero comps count after dismiss")
	var bond0 := int(comps[0]["bond"])
	Companion.aid_bond(far_recruit)
	check(int(comps[0]["bond"]) == bond0 + 1, "aid bond bumped companion")
	Companion.aid_bond(far_recruit)
	check(int(comps[0]["bond"]) == bond0 + 1, "aid bond cooldown holds")
	STATE.state["npcs"]["married"] = 0
	STATE.state["npcs"]["love"] = null
	TownLife.marriage_love_tick()
	check(Talk.married() == false, "marriage tick inert when unmarried")
	Companion.recruit(comp)
	check(comps.size() == 2, "re-recruit after dismissal works")
	var cap_full := Ents.gen_npc("comp", int(far_recruit["x"]) + 1, int(far_recruit["y"]))
	WORLD.add_npc(cap_full)
	Companion.recruit(cap_full)
	check(comps.size() == 2, "party cap 2 holds")
	var died := false
	for count in range(30):
		Turn.end_turn()
		if STATE.state.get("dying", 0):
			died = true
			break
	check(not died, "30 turns run clean with systems live")
	print("=== TESTADV DONE — failures: " + str(failures) + " ===")
	var exit_code := 0
	if failures > 0:
		exit_code = 1
	get_tree().quit(exit_code)
