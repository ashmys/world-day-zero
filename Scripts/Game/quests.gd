class_name Quests
extends RefCounted

const QUEST_DEFS: Array = [
	{"id": "slay8", "name": "Cull the Wilds", "txt": "Put down 8 hostiles anywhere in the world.", "goal": 8, "stat": "kills", "reward": {"gold": 30, "xp": 15, "fame": 1}},
	{"id": "towns3", "name": "Wayfarer", "txt": "Set foot in 3 different towns.", "goal": 3, "stat": "towns", "reward": {"gold": 25, "fame": 1}},
	{"id": "rifts3", "name": "Below the Skin", "txt": "Descend 3 rift floors in total.", "goal": 3, "stat": "floors", "reward": {"gold": 20, "xp": 25}},
	{"id": "steps150", "name": "Long Road", "txt": "Walk 150 tiles.", "goal": 150, "stat": "steps", "reward": {"gold": 35}},
	{"id": "boss2", "name": "Giant's Bane", "txt": "Slay 2 boss-grade hostiles.", "goal": 2, "stat": "bosses", "reward": {"gold": 50, "fame": 2}},
	{"id": "rich120", "name": "Coin Collector", "txt": "Hold 120 gold at once.", "goal": 120, "stat": "gold", "reward": {"xp": 30, "fame": 1}},
	{"id": "lvl5", "name": "Shaped by Roads", "txt": "Reach level 5.", "goal": 5, "stat": "lvl", "reward": {"gold": 40, "fame": 1}},
]
const QUEST_GIVERS: Array = ["elder", "librarian", "teacher", "priest", "captain", "heal"]
const CAMP_KINDS: Array = ["explore", "talk", "fetch", "descend"]
const CAMP_TALK_R: int = 42
const CAMP_ROLE_LABELS: Dictionary = {"elder": "elder", "king": "king", "queen": "queen", "captain": "captain", "priest": "priest", "librarian": "librarian", "teacher": "teacher", "heal": "healer", "merch": "merchant"}

static func quest_def(id: String) -> Variant:
	for q in QUEST_DEFS:
		if q["id"] == id:
			return q
	return null

static func danger_for(act: int) -> int:
	return clampi(int(round(1.0 + float(act) * 1.2 + float(STATE.state["dials"].get("danger", 1.0)) * 2.0)), 2, 13)

static func rel_known_set(a: String, b: String) -> void:
	STATE.state["rel_known"][Combat.rel_key(a, b)] = 1

static func gen_story() -> void:
	var pool := (DATA.story["goals"] as Array).duplicate()
	STATE.rng.shuffle(pool)
	var goals := []
	var size := int(STATE.state["size"])
	for idx in range(1, size + 1):
		var goal := {"t": "slay", "txt": "March on {lair} and end {boss}."}
		if idx < size:
			goal = pool.pop_back()
		goals.append(goal)
	STATE.state["act_goals"] = goals
	STATE.state["threat"] = STATE.rng.pick(DATA.story["threats"])
	var bosses := (DATA.mobs["boss_names"] as Array).duplicate()
	bosses = bosses.filter(func(b): return b != STATE.state["threat"]["name"])
	STATE.rng.shuffle(bosses)
	STATE.state["act_bosses"] = bosses.slice(0, maxi(0, size - 1))
	var twists := (DATA.story["twists"] as Array).duplicate()
	STATE.rng.shuffle(twists)
	STATE.state["twist_queue"] = twists.slice(0, clampi(size - 1, 0, 5))

static func gen_lore() -> Dictionary:
	var town0: String = "the first town"
	if WORLD.world["towns"].size() > 0:
		town0 = str(WORLD.world["towns"][0]["name"])
	return {
		"world": str(STATE.rng.pick(DATA.story["lore_world"])).replace("{world}", str(STATE.state["world"]["name"])),
		"origin": str(STATE.rng.pick(DATA.story["lore_origin"])).replace("{town}", town0),
		"threat": str(STATE.rng.pick(DATA.story["lore_threat"])).replace("{threat}", str(STATE.state["threat"]["name"])).replace("{lair}", str(STATE.state["threat"]["lair_txt"])),
	}

static func boss_for(act: int = 0) -> String:
	if act <= 0:
		act = int(STATE.state["act"])
	if act >= int(STATE.state["size"]):
		return str(STATE.state["threat"]["name"])
	return str(STATE.state["act_bosses"][act - 1])

static func goal_for(act: int = 0) -> Dictionary:
	if act <= 0:
		act = int(STATE.state["act"])
	return STATE.state["act_goals"][act - 1]

static func lair_for(act: int = 0) -> Variant:
	if act <= 0:
		act = int(STATE.state["act"])
	for p in WORLD.world["pois"]:
		if p["k"] == "lair" and int(p.get("act", 0)) == act:
			return p
	return null

static func goal_text(act: int = 0) -> String:
	if act <= 0:
		act = int(STATE.state["act"])
	var g := goal_for(act)
	var l = lair_for(act)
	var lair_name := "the deep"
	if l != null:
		lair_name = str(l["name"])
	return str(g["txt"]).replace("{boss}", boss_for(act)).replace("{lair}", lair_name)

static func site_for(act: int = 0) -> Variant:
	if act <= 0:
		act = int(STATE.state["act"])
	var g := goal_for(act)
	if g["t"] == "slay":
		return lair_for(act)
	if g["t"] == "find":
		for p in WORLD.world["pois"]:
			if p["k"] == "ruin" and int(p.get("act", 0)) == act:
				return p
		return null
	if g["t"] == "seal":
		for p in WORLD.world["pois"]:
			if p["k"] == "rift" and int(p.get("act", 0)) == act:
				return p
		return null
	return WORLD.nearest_town()

static func twist_fire() -> void:
	if (STATE.state["twist_queue"] as Array).is_empty():
		return
	var t: Dictionary = STATE.state["twist_queue"].pop_front()
	STATE.state["twists"].append(t)
	LOG.log_line("Twist activated: " + str(t["name"]) + ". Effect: " + str(t["txt"]), "warn")
	if t.get("fx", {}).has("reveal"):
		var site = site_for()
		if site != null:
			@warning_ignore("integer_division")
			STATE.state["rough_known"][str(int(site["x"]) / DATA.TSEC) + "," + str(int(site["y"]) / DATA.TSEC)] = 1
		LOG.log_line("Twist effect: the shape of the lands around your goal surfaces in your mind.", "sys")

static func goal_done() -> void:
	var act := int(STATE.state["act"])
	Combat.fame(2)
	LOG.log_line("Goal complete: " + goal_text() + ". Fame +2.", "sys", "player")
	STATE.state["flags"]["done" + str(act)] = 1
	camp_goal_hook(act)
	STATE.state["flags"]["done" + str(act)] = 1
	if act < int(STATE.state["size"]):
		STATE.state["act"] = act + 1
		LOG.log_line("Act " + str(STATE.state["act"]) + "/" + str(STATE.state["size"]) + " begins. Goal: " + goal_text(), "sys", "player")
		twist_fire()
		Combat.drift_relations()
		Store.set_checkpoint()
		Store.auto_save()
	else:
		STATE.state["phase"] = "end"
		LOG.log_line("Final act goal complete. Resolution choice open.", "sys", "player")
		UI.show_resolution()
	Ach.ach_count()

static func open_resolution() -> void:
	STATE.state["phase"] = "end"
	LOG.log_line("Threat defeated. Final resolution choice open.", "sys")
	UI.show_resolution()

static func finish_run(res: String) -> void:
	STATE.state["phase"] = "done"
	STATE.state["res"] = res
	STATE.state["ending"] = gen_end(res)
	Ach.ach_earn("win1")
	var sgn := "b"
	if int(STATE.hero().get("karma", 0)) > 0:
		sgn = "g"
	Ach.ach_see_end(res + "_" + sgn)
	if str(STATE.state["mode"]) == "hard":
		Ach.ach_earn("hard1")
	if str(STATE.state["mode"]) == "random":
		Ach.ach_earn("chaos1")
	if STATE.state.get("endless", false):
		STATE.state["endless_on"] = true
	if not Ach.ach_blocked():
		var mode_key := str(STATE.state["mode"])
		Ach.endings[mode_key] = int(Ach.endings.get(mode_key, 0)) + 1
		Ach.save_ach()
	Store.auto_save()
	UI.show_ending(STATE.state["ending"])

static func gen_end(res: String) -> Dictionary:
	var h = STATE.hero()
	var title: String = str(STATE.rng.pick(["The End of ", "Last Light of ", "Requiem of ", "The Ballad of "])) + str(STATE.state["world"]["name"])
	var paras := []
	paras.append(str(STATE.rng.pick(DATA.story["end_open"])).replace("{threat}", str(STATE.state["threat"]["name"])).replace("{lair}", str(STATE.state["threat"]["lair_txt"])))
	var res_line := "You ruled what was left, and the world learned your new title the hard way."
	if res == "slay":
		res_line = "You struck " + str(STATE.state["threat"]["name"]) + " down, and the age turned over like a page."
	if res == "ally":
		res_line = "Bound by every hand that ever fought beside you, " + str(STATE.state["threat"]["name"]) + " came apart gently, like a knot untied."
	if res == "seal":
		res_line = "You sealed the wound in the world. Travelers still point at the smooth scar and lower their voices."
	if res == "absorb":
		res_line = "You took the heart of " + str(STATE.state["threat"]["name"]) + " into yourself. Some nights it whispers plots. You are patient with it."
	paras.append(res_line)
	var life_key := "bad"
	if int(h.get("karma", 0)) > 0:
		life_key = "good"
	paras.append(str(STATE.rng.pick(DATA.story["end_life"][life_key])))
	var world_key := "low"
	if int(h.get("fame", 0)) >= 8:
		world_key = "high"
	paras.append(str(STATE.rng.pick(DATA.story["end_world"][world_key])))
	if STATE.state["npcs"].get("love", null) != null:
		paras.append(str(STATE.rng.pick(DATA.story["end_rom"])).replace("{love}", str(STATE.state["npcs"]["love"]["name"])))
	if (STATE.state["npcs"]["comps"] as Array).size() > 0:
		paras.append(str(STATE.rng.pick(DATA.story["end_comp"])))
	if STATE.state.get("permadeath", false):
		paras.append("This life is over. Permadeath claims even heroes.")
	elif STATE.state.get("endless_on", false):
		paras.append("The rifts still breathe. Deeper floors wait for the restless.")
	return {"title": title, "paras": paras, "res": res}

static func quest_progress(q: Dictionary) -> int:
	var def = quest_def(str(q["id"]))
	if def == null:
		return 0
	return clampi(quest_cur(def) - int(q.get("base", 0)), 0, int(q["goal"]))

static func quest_cur(def: Dictionary) -> int:
	match str(def["stat"]):
		"kills":
			return int(Ach.counters.get("kills", 0))
		"towns":
			return (STATE.state["seen_towns"] as Array).size()
		"floors":
			return int(STATE.state.get("floors", 0))
		"steps":
			return int(STATE.state.get("steps", 0))
		"bosses":
			return int(Ach.counters.get("bosses", 0))
		"gold":
			return int(STATE.hero().get("gold", 0))
		"lvl":
			return int(STATE.hero().get("lvl", 1))
	return 0

static func quest_reward_line(q: Dictionary) -> String:
	var def = quest_def(str(q["id"]))
	if def == null:
		return ""
	var parts := []
	var reward: Dictionary = def["reward"]
	if reward.has("gold"):
		parts.append(str(reward["gold"]) + " gold")
	if reward.has("xp"):
		parts.append(str(reward["xp"]) + " xp")
	if reward.has("fame"):
		parts.append(str(reward["fame"]) + " fame")
	return ", ".join(parts)

static func quest_tick() -> void:
	if STATE.state == null or not STATE.state.has("quests"):
		return
	camp_stage_tick()
	var goal_now := goal_for()
	if goal_now["t"] == "find" and not STATE.state["flags"].has("done" + str(STATE.state["act"])):
		var relic_in_bag := false
		for it in STATE.hero()["bag"]:
			if it is Dictionary and int(it.get("relic", 0)) == int(STATE.state["act"]):
				relic_in_bag = true
		if relic_in_bag:
			LOG.log_line("The relic of " + str(STATE.state["world"]["name"]) + " rests in your pack — the old ruins gave up their secret.", "good")
			goal_done()
	var done_q := []
	for q in STATE.state["quests"]["side"]:
		if q.get("done", 0):
			continue
		var def = quest_def(str(q["id"]))
		if def == null:
			continue
		if quest_progress(q) < int(q["goal"]):
			continue
		q["done"] = 1
		var h = STATE.hero()
		if def["reward"].has("gold"):
			h["gold"] = int(h["gold"]) + int(def["reward"]["gold"])
		if def["reward"].has("xp"):
			Combat.gain_xp(int(def["reward"]["xp"]))
		if def["reward"].has("fame"):
			Combat.fame(int(def["reward"]["fame"]))
		LOG.log_line("Side quest complete: " + str(def["name"]) + ". Reward: " + quest_reward_line(q) + ".", "sys", "player")
		LOG.notify("Side quest complete: " + str(def["name"]))
	for q in STATE.state["quests"]["side"]:
		if q.get("done", 0):
			done_q.append(q)
	if done_q.size() >= 3:
		STATE.state["quests"]["side"] = STATE.state["quests"]["side"].filter(func(q): return not q.get("done", 0))
		STATE.state["quests"]["done"].append_array(done_q)

static func camp_stage_total() -> int:
	return clampi(int(STATE.state["size"]) + 3, 6, 9)

static func camp_stage_ensure() -> Variant:
	var cs: Variant = STATE.state.get("camp_stages", null)
	if cs != null:
		var list0: Variant = (cs as Dictionary).get("list", null)
		if list0 is Array and not (list0 as Array).is_empty():
			return cs
	if WORLD.world == null or (STATE.state["act_goals"] as Array).is_empty():
		return null
	var list := []
	var extras := camp_stage_total() - int(STATE.state["size"])
	if extras < 0:
		extras = 0
	for act_n in range(1, int(STATE.state["size"]) + 1):
		if act_n <= extras:
			list.append(camp_stage_def(act_n, 0))
		list.append(camp_stage_act_def(act_n))
	for st in list:
		if STATE.state["flags"].has("done" + str(st["act"])):
			st["done"] = 1
	STATE.state["camp_stages"] = {"list": list, "idx": 0}
	camp_idx_sync()
	return STATE.state["camp_stages"]

static func camp_stage_anchor(act_n: int) -> Dictionary:
	var l = lair_for(act_n)
	if l != null:
		return {"x": int(l["x"]), "y": int(l["y"]), "name": str(l["name"])}
	var goal: Dictionary = STATE.state["act_goals"][act_n - 1]
	var kind := str(goal["t"])
	var poi: Variant = null
	if kind == "find":
		for p in WORLD.world["pois"]:
			if str(p["k"]) == "ruin" and int(p.get("act", 0)) == act_n:
				poi = p
				break
	if kind == "seal":
		for p in WORLD.world["pois"]:
			if str(p["k"]) == "rift" and int(p.get("act", 0)) == act_n:
				poi = p
				break
	if poi != null:
		return {"x": int(poi["x"]), "y": int(poi["y"]), "name": str(poi["name"])}
	return {"x": act_n * 60 + 20, "y": -act_n * 40, "name": "the far wilds"}

static func camp_stage_spot(bx: int, by: int, salt: int) -> Dictionary:
	var out := {"x": bx, "y": by}
	for idx in range(14):
		var ang: float = WorldGen.cell_hash(bx + idx * 3, by - idx * 5, salt) * PI * 2.0
		var rad: float = 12.0 + WorldGen.cell_hash(bx - idx * 5, by + idx * 3, salt + 1) * 28.0
		var cx := int(round(float(bx) + cos(ang) * rad))
		var cy := int(round(float(by) + sin(ang) * rad))
		if not Store.wild_open(cx, cy):
			continue
		if (WORLD.world["towns"] as Array).size() > 0 and WORLD.town_edge_dist(cx, cy) < 5.0:
			continue
		if WorldGen.river_char(cx, cy, "g") != "":
			continue
		return {"x": cx, "y": cy}
	return out

static func camp_poi_near(kind: String, wx: int, wy: int, skip_act: bool) -> Variant:
	var best: Variant = null
	var bd := 1000000000
	for p in WORLD.world["pois"]:
		if str(p["k"]) != kind:
			continue
		if skip_act and int(p.get("act", 0)) != 0:
			continue
		var dv := Rng.dist(int(p["x"]), int(p["y"]), wx, wy)
		if dv < bd:
			bd = dv
			best = p
	return best

static func camp_town_near(wx: int, wy: int) -> Variant:
	var best: Variant = null
	var bd := 1000000000
	for t in WORLD.world["towns"]:
		var dv := Rng.dist(int(t["x"]), int(t["y"]), wx, wy)
		if dv < bd:
			bd = dv
			best = t
	return best

static func camp_stage_role(town: Variant) -> Dictionary:
	var tier := 0
	if town != null and (town as Dictionary).has("sx"):
		tier = Towns.town_tier(int(town["sx"]), int(town["sy"]))
	var role := "elder"
	var role_alt := "heal"
	if tier >= 2:
		role = "king"
		role_alt = "queen"
	var label: Variant = CAMP_ROLE_LABELS.get(role, "elder")
	return {"role": role, "role_alt": role_alt, "label": str(label)}

static func camp_token_def(tid: String) -> Variant:
	for t in DATA.story["quest_tokens"]:
		if str(t["tid"]) == tid:
			return t
	return null

static func camp_stage_def(act_n: int, pi: int) -> Dictionary:
	var anchor := camp_stage_anchor(act_n)
	var kind_i := int((Rng.hash_str(str(STATE.state["seed_text"]) + "stagekind" + str(act_n)) + pi) % CAMP_KINDS.size())
	var kind := str(CAMP_KINDS[kind_i])
	var st := {"id": "a" + str(act_n) + "p" + str(pi), "act": act_n, "kind": kind, "done": 0, "x": int(anchor["x"]), "y": int(anchor["y"])}
	var poi: Variant = null
	if kind == "explore":
		var spot := camp_stage_spot(int(anchor["x"]), int(anchor["y"]), 601 + act_n * 7)
		st["x"] = int(spot["x"])
		st["y"] = int(spot["y"])
		poi = camp_poi_near("ruin", int(spot["x"]), int(spot["y"]), true)
		if poi == null:
			poi = camp_poi_near("camp", int(spot["x"]), int(spot["y"]), true)
		var place_n := "the far wilds"
		if poi != null:
			place_n = str(poi["name"])
		st["name"] = "Scout the Approach"
		st["txt"] = str(DATA.story["stage_txt"]["explore"]).replace("{place}", place_n)
	if kind == "talk":
		var town: Variant = camp_town_near(int(anchor["x"]), int(anchor["y"]))
		var roles := camp_stage_role(town)
		if town != null:
			st["x"] = int(town["x"])
			st["y"] = int(town["y"])
			st["tname"] = str(town["name"])
		else:
			st["tname"] = "the nearest town"
		st["role"] = str(roles["role"])
		st["role_alt"] = str(roles["role_alt"])
		st["name"] = "Word from the " + str(roles["label"])
		st["txt"] = str(DATA.story["stage_txt"]["talk"]).replace("{role}", str(roles["label"])).replace("{place}", str(st["tname"]))
	if kind == "fetch":
		poi = camp_poi_near("dungeon", int(anchor["x"]), int(anchor["y"]), true)
		if poi == null:
			poi = camp_poi_near("ruin", int(anchor["x"]), int(anchor["y"]), true)
		if poi == null:
			poi = camp_poi_near("rift", int(anchor["x"]), int(anchor["y"]), true)
		if poi != null:
			st["x"] = int(poi["x"])
			st["y"] = int(poi["y"])
			st["pname"] = str(poi["name"])
		else:
			st["pname"] = "the far wilds"
		var tokens: Array = DATA.story["quest_tokens"]
		st["token"] = str(tokens[(act_n - 1) % tokens.size()]["tid"])
		var tdef: Variant = camp_token_def(str(st["token"]))
		st["name"] = "Recover the " + str(tdef["name"])
		st["txt"] = str(DATA.story["stage_txt"]["fetch"]).replace("{item}", str(tdef["name"])).replace("{place}", str(st["pname"]))
	if kind == "descend":
		poi = camp_poi_near("dungeon", int(anchor["x"]), int(anchor["y"]), true)
		if poi == null:
			poi = camp_poi_near("rift", int(anchor["x"]), int(anchor["y"]), true)
		if poi != null:
			st["x"] = int(poi["x"])
			st["y"] = int(poi["y"])
			st["pname"] = str(poi["name"])
		else:
			st["pname"] = "the deep"
		st["name"] = "Below " + str(st["pname"])
		st["txt"] = str(DATA.story["stage_txt"]["descend"]).replace("{place}", str(st["pname"]))
	return st

static func camp_stage_act_def(act_n: int) -> Dictionary:
	return {"id": "a" + str(act_n) + "g", "act": act_n, "kind": "act", "done": 0, "name": "Act " + str(act_n) + " goal", "x": null, "y": null}

static func camp_idx_sync() -> void:
	var cs: Variant = STATE.state.get("camp_stages", null)
	if cs == null:
		return
	var list: Variant = (cs as Dictionary).get("list", null)
	if list == null:
		return
	var idx := 0
	while idx < (list as Array).size() and int(((list as Array)[idx] as Dictionary).get("done", 0)) == 1:
		idx += 1
	(cs as Dictionary)["idx"] = idx

static func camp_stage_cur() -> Variant:
	if STATE.state == null or WORLD.world == null:
		return null
	var cs: Variant = camp_stage_ensure()
	if cs == null:
		return null
	var list: Array = (cs as Dictionary)["list"]
	var idx := int((cs as Dictionary)["idx"])
	if idx >= list.size():
		return null
	return list[idx]

static func camp_stage_title(st: Dictionary) -> String:
	if str(st["kind"]) == "act":
		return "Act " + str(st["act"]) + " goal"
	return str(st.get("name", ""))

static func camp_stage_text(st: Dictionary) -> String:
	if str(st["kind"]) == "act":
		return goal_text(int(st["act"]))
	return str(st.get("txt", ""))

static func camp_stage_target(st: Dictionary) -> Variant:
	var wx: Variant = st.get("x", null)
	var wy: Variant = st.get("y", null)
	if str(st["kind"]) == "act":
		var site: Variant = site_for(int(st["act"]))
		if site == null:
			return null
		wx = site["x"]
		wy = site["y"]
	if wx == null or wy == null:
		return null
	return {"x": int(wx), "y": int(wy)}

static func camp_stage_complete(st: Dictionary) -> void:
	if int(st.get("done", 0)) == 1:
		return
	st["done"] = 1
	Combat.fame(1)
	SFX.play("quest", 0.6, 1.2)
	LOG.log_line("Main quest stage complete: " + camp_stage_title(st) + ".", "good", "player")
	LOG.notify("Stage complete: " + camp_stage_title(st))
	camp_idx_sync()
	var cs: Dictionary = STATE.state["camp_stages"]
	var list: Array = cs["list"]
	var idx := int(cs["idx"])
	if idx < list.size():
		var next_st: Dictionary = list[idx]
		LOG.log_line("New main quest stage: " + camp_stage_title(next_st) + " — " + camp_stage_text(next_st), "sys", "player")
		LOG.notify("New stage: " + camp_stage_title(next_st))
	Ach.ach_count()
	STATE.state_changed.emit()

static func camp_stage_tick() -> void:
	if STATE.state == null or str(STATE.state["phase"]) != "play":
		return
	var st: Variant = camp_stage_cur()
	if st == null or int(st["done"]) == 1:
		return
	var h = STATE.hero()
	if h == null or h.get("pos", null) == null:
		return
	var kind := str(st["kind"])
	if kind == "explore":
		if WORLD.z() != 0:
			return
		if Rng.dist(int(h["pos"]["x"]), int(h["pos"]["y"]), int(st["x"]), int(st["y"])) <= 6:
			camp_stage_complete(st)
		return
	if kind == "descend":
		if WORLD.z() < 1:
			return
		if Rng.dist(int(h["pos"]["x"]), int(h["pos"]["y"]), int(st["x"]), int(st["y"])) <= 14:
			camp_stage_complete(st)
		return
	if kind == "fetch":
		var tid := str(st.get("token", ""))
		if camp_token_def(tid) == null:
			return
		if not camp_token_in_bag(tid):
			if not camp_token_ground(tid):
				st["placed"] = 0
			if int(st.get("placed", 0)) == 0:
				camp_token_place(st)
			return
		camp_token_consume(tid)
		camp_stage_complete(st)

static func camp_token_in_bag(tid: String) -> bool:
	var h = STATE.hero()
	if h == null:
		return false
	for it in h["bag"]:
		if it is Dictionary and str(it.get("qst", "")) == tid:
			return true
	return false

static func camp_token_ground(tid: String) -> bool:
	if WORLD.world == null:
		return false
	for g in WORLD.world["ground"]:
		if g is Dictionary and (g as Dictionary).get("it", null) is Dictionary:
			if str((g as Dictionary)["it"].get("qst", "")) == tid:
				return true
	return false

static func camp_token_item(tdef: Dictionary) -> Dictionary:
	var it := {
		"id": STATE.uid(), "kind": "trinket", "name": str(tdef["name"]),
		"rar": int(tdef.get("rar", 3)), "tier": 1, "def": 0, "mods": {},
		"price": int(tdef.get("price", 120)), "icon": str(tdef.get("icon", "star")),
		"text": str(tdef.get("txt", "")), "qst": str(tdef["tid"]),
	}
	Items.item_mass(it)
	return it

static func camp_token_place(st: Dictionary) -> void:
	if WORLD.z() != 0:
		return
	var pos: Variant = camp_stage_target(st)
	var tdef: Variant = camp_token_def(str(st.get("token", "")))
	if pos == null or tdef == null:
		return
	WORLD.world["ground"].append({"kind": "item", "x": int(pos["x"]), "y": int(pos["y"]), "it": camp_token_item(tdef)})
	st["placed"] = 1
	st["x"] = int(pos["x"])
	st["y"] = int(pos["y"])

static func camp_token_consume(tid: String) -> void:
	var h = STATE.hero()
	if h == null:
		return
	var bag: Array = h["bag"]
	for i in range(bag.size()):
		var it: Variant = bag[i]
		if it is Dictionary and str(it.get("qst", "")) == tid:
			bag.remove_at(i)
			return

static func campaign_stage_talk(n: Dictionary) -> void:
	if STATE.state == null or str(STATE.state["phase"]) != "play" or n.is_empty():
		return
	var cs: Variant = camp_stage_ensure()
	if cs == null:
		return
	var list: Array = (cs as Dictionary)["list"]
	var idx := int((cs as Dictionary)["idx"])
	if idx >= list.size():
		return
	var st: Dictionary = list[idx]
	if int(st.get("done", 0)) == 1 or str(st["kind"]) != "talk":
		return
	if st.get("x", null) == null or st.get("y", null) == null:
		return
	if n.has("hp") and int(n["hp"]) <= 0:
		return
	if n.get("x", null) == null or n.get("y", null) == null:
		return
	if Rng.dist(int(n["x"]), int(n["y"]), int(st["x"]), int(st["y"])) > CAMP_TALK_R:
		return
	var role_ok := str(n.get("role", "")) == str(st["role"]) or str(n.get("role", "")) == str(st.get("role_alt", "")) or int(n.get("spec", 0)) != 0
	if not role_ok:
		return
	camp_stage_complete(st)

static func camp_goal_hook(act_n: int) -> void:
	var cs: Variant = STATE.state.get("camp_stages", null)
	if cs == null:
		if camp_stage_ensure() == null:
			return
		cs = STATE.state["camp_stages"]
	var list: Variant = (cs as Dictionary).get("list", null)
	if list == null:
		return
	for st in list as Array:
		if int(st["act"]) == act_n:
			st["done"] = 1
	camp_idx_sync()

static func quest_accept(qid: String) -> void:
	var def = quest_def(qid)
	if def == null:
		return
	STATE.state["quests"]["side"].append({"id": qid, "goal": int(def["goal"]), "base": quest_cur(def), "done": 0})
	LOG.log_line("Side quest accepted: " + str(def["name"]) + ". " + str(def["txt"]), "sys", "player")
	LOG.notify("Side quest accepted: " + str(def["name"]))

static func quest_offer_for(n: Dictionary) -> Variant:
	if not n.get("spec", 0) or not QUEST_GIVERS.has(str(n["role"])):
		return null
	if n.has("quest_cd") and int(STATE.state["turn"]) < int(n["quest_cd"]):
		return null
	var active := 0
	for q in STATE.state["quests"]["side"]:
		if not q.get("done", 0):
			active += 1
	if active >= 3:
		n["quest_cd"] = int(STATE.state["turn"]) + 120
		return null
	if not STATE.rng.chance(0.65):
		n["quest_cd"] = int(STATE.state["turn"]) + 120
		return null
	var taken := {}
	for q in STATE.state["quests"]["side"]:
		taken[q["id"]] = 1
	var pool := []
	for d in QUEST_DEFS:
		if not taken.has(d["id"]):
			pool.append(d)
	if pool.is_empty():
		n["quest_cd"] = int(STATE.state["turn"]) + 240
		return null
	var def: Dictionary = STATE.rng.pick(pool)
	STATE.state["quests"]["side"].append({"id": def["id"], "goal": int(def["goal"]), "base": quest_cur(def), "done": 0})
	n["quest_cd"] = int(STATE.state["turn"]) + 240
	var line := str(def["name"]) + " — " + str(def["txt"]) + " Reward: " + quest_reward_line({"id": def["id"]}) + "."
	LOG.log_line(str(n["name"]) + " trusts you with a task: " + line, "sys", "player")
	LOG.notify("New side quest: " + str(def["name"]))
	return line

static func allies_tick() -> void:
	for ally in WORLD.world[&"mobs"]:
		if not bool(ally.get(&"ally", 0)) or int(ally[&"hp"]) <= 0:
			continue
		var prey: Variant = null
		var pd := 9
		for tmp_m in WORLD.world[&"mobs"]:
			if is_same(tmp_m, ally) or int(tmp_m[&"hp"]) <= 0 or bool(tmp_m.get(&"ally", 0)):
				continue
			if Combat.stance(str(tmp_m[&"fac"]), "player") >= 0:
				continue
			var prey_d := Rng.dist(int(ally[&"x"]), int(ally[&"y"]), int(tmp_m[&"x"]), int(tmp_m[&"y"]))
			if prey_d < pd:
				pd = prey_d
				prey = tmp_m
		if prey == null:
			continue
		if pd <= 1:
			var atk_f: float = float(ally.get(&"atk", 3))
			if atk_f == 0.0:
				atk_f = 3.0
			var def_f: float = float(prey.get(&"def", 0))
			var dmg := maxi(1, int(round(atk_f * (0.8 + STATE.rng.rnd() * 0.4) - def_f * 0.3)))
			prey[&"hp"] = int(prey[&"hp"]) - dmg
			LOG.log_line("Skeleton ally strikes " + str(prey[&"name"]) + " for " + str(dmg) + ".", "sys")
			if int(prey[&"hp"]) <= 0:
				Combat.mob_die(prey, "your skeleton ally")
		elif pd <= 8:
			AI.step_toward(ally, prey)
	var keep: Array = []
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) > 0 or int(m.get(&"ally", 0)) != 1:
			keep.append(m)
	WORLD.world[&"mobs"] = keep
	WORLD.world[&"ix_dirty"] = true

static func add_companion(n: Dictionary) -> void:
	var comps: Array = STATE.state["npcs"]["comps"]
	if comps.size() >= 3:
		LOG.notify("Your party is full.")
		return
	if n.get("companion", 0):
		return
	n["companion"] = 1
	n["spec"] = 0
	comps.append({"ent_id": int(n["id"]), "name": str(n["name"]), "bond": int(n.get("bond", 0))})
	LOG.log_line(str(n["name"]) + " the " + str(n.get("cls", "folk")) + " joins you.", "good")

static func spec_death_record(n: Dictionary, killer: String) -> void:
	var home: Dictionary = n.get("anchor", {"x": int(n["x"]), "y": int(n["y"])})
	var tn_v := str(n.get("tn", ""))
	var key := str(home["x"]) + "_" + str(home["y"])
	if tn_v != "":
		key = tn_v
	var killer_name := killer
	if killer == "":
		killer_name = "unknown"
	STATE.state["dead_specials"][key] = {
		"tn": str(n.get("tn", "")), "role": str(n.get("role", "traveler")),
		"fac": str(n.get("fac", "town")), "name": str(n.get("name", "folk")),
		"sex": str(n.get("sex", "male")), "job": n.get("job", null),
		"anchor_r": int(n.get("anchor_r", 0)),
		"home": {"x": int(home["x"]), "y": int(home["y"]), "z": WORLD.z()},
		"day": int(STATE.state["day"]), "killer": killer_name,
	}

static func respawn_check_specials() -> void:
	if not STATE.state.has("dead_specials") or STATE.state["dead_specials"].is_empty():
		return
	var done := []
	for key in STATE.state["dead_specials"].keys():
		var rec: Dictionary = STATE.state["dead_specials"][key]
		if rec.is_empty() or not rec.has("home"):
			done.append(key)
			continue
		if int(STATE.state["day"]) <= int(rec["day"]):
			continue
		if int(rec["home"].get("z", 0)) != WORLD.z():
			continue
		if str(rec.get("tn", "")) != "" and Towns.npc_by_tn(str(rec["tn"])) != null:
			done.append(key)
			continue
		var spot: Variant = Act.respawn_spot_near(int(rec["home"]["x"]), int(rec["home"]["y"]))
		if spot == null:
			continue
		var reborn := spec_reborn_make(rec)
		reborn["x"] = int(spot["x"])
		reborn["y"] = int(spot["y"])
		WORLD.add_npc(reborn)
		done.append(key)
		LOG.log_line("The reborn ring of " + str(reborn["name"]) + " flares at dawn — they rise again at home.", "good")
	for key in done:
		STATE.state["dead_specials"].erase(key)

static func spec_reborn_make(rec: Dictionary) -> Dictionary:
	var ent := Ents.gen_npc(str(rec["role"]), int(rec["home"]["x"]), int(rec["home"]["y"]))
	ent["name"] = rec["name"]
	ent["spec"] = 1
	ent["wander"] = 1
	ent["anchor"] = {"x": int(rec["home"]["x"]), "y": int(rec["home"]["y"])}
	if int(rec.get("anchor_r", 0)) > 0:
		ent["anchor_r"] = int(rec["anchor_r"])
	if rec.get("tn", "") != "":
		ent["tn"] = rec["tn"]
	ent["hp"] = ent["hp_max"]
	ent["inv"] = []
	return ent

static func open_dilemma() -> void:
	var ev: Dictionary = STATE.rng.pick(DATA.story["dilemma"])
	UI.show_dilemma(ev)

static func apply_dilemma(ev: Dictionary, idx: int) -> void:
	var opts: Array = ev["opts"]
	if idx < 0 or idx >= opts.size():
		return
	var o: Dictionary = opts[idx]
	var h = STATE.hero()
	if o.has("cost"):
		var cost: Dictionary = o["cost"]
		if cost.has("gold"):
			if int(h["gold"]) < int(cost["gold"]):
				LOG.log_line("Not enough gold (need " + str(cost["gold"]) + ").", "warn")
				return
			h["gold"] = int(h["gold"]) - int(cost["gold"])
		if cost.has("item"):
			for i in range(int(cost["item"])):
				if h["bag"].size() > 0:
					h["bag"].pop_back()
	if o.has("fx"):
		var fx: Dictionary = o["fx"]
		if fx.has("karma"):
			h["karma"] = int(h["karma"]) + int(fx["karma"])
		if fx.has("fame"):
			Combat.fame(int(fx["fame"]))
		if fx.has("gold"):
			h["gold"] = int(h["gold"]) + int(fx["gold"])
		if fx.has("xp"):
			Combat.gain_xp(int(fx["xp"]))
		if fx.has("luk"):
			h["stats"]["luk"] = int(h["stats"]["luk"]) + int(fx["luk"])
	if o.has("risk"):
		var risk: Dictionary = o["risk"]
		var derived := Hero.calc_derived(h)
		var stat_val: int = int(derived["vit"])
		if risk["stat"] == "str":
			stat_val = int(derived["str"])
		elif risk["stat"] == "agi":
			stat_val = int(derived["agi"])
		elif risk["stat"] == "int":
			stat_val = int(derived["int"])
		var roll_v := STATE.rng.roll(1, 20) + int(stat_val / 2.0)
		if roll_v >= int(risk["dc"]):
			LOG.log_line("You manage it — " + str(o["t"]) + ".", "good")
		else:
			Combat.hurt_hero(STATE.rng.roll(2, 5), str(risk["hurt"]))
	Turn.end_turn()
