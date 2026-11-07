class_name Quests
extends RefCounted

# Port of quests.js + campaign.js (goals, acts, twists, resolutions, specials).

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
	var town0: String = str(WORLD.world["towns"][0]["name"]) if WORLD.world["towns"].size() > 0 else "the first town"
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
			STATE.state["rough_known"][str(int(site["x"]) / DATA.TSEC) + "," + str(int(site["y"]) / DATA.TSEC)] = 1
		LOG.log_line("Twist effect: the shape of the lands around your goal surfaces in your mind.", "sys")

static func goal_done() -> void:
	var act := int(STATE.state["act"])
	Combat.fame(2)
	LOG.log_line("Goal complete: " + goal_text() + ". Fame +2.", "sys", "player")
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
	Ach.ach_earn("hard1" if str(STATE.state["mode"]) == "hard" else "run1")
	if not Ach.endings.has(STATE.state["mode"]):
		Ach.endings[STATE.state["mode"]] = 0
	Ach.endings[STATE.state["mode"]] = int(Ach.endings[STATE.state["mode"]]) + 1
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
	return {"title": title, "paras": paras, "res": res}

# ---- Side quests ----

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

# ---- Companions ----

static func allies_tick() -> void:
	var comps: Array = STATE.state["npcs"]["comps"]
	for c in comps:
		if not c.get("ent_id", 0):
			continue
	var h = STATE.hero()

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

# ---- Special (reborn) NPCs ----

static func spec_death_record(n: Dictionary, killer: String) -> void:
	var home: Dictionary = n.get("anchor", {"x": int(n["x"]), "y": int(n["y"])})
	var key := str(n.get("tn", "")) if str(n.get("tn", "")) != "" else str(home["x"]) + "_" + str(home["y"])
	STATE.state["dead_specials"][key] = {
		"tn": str(n.get("tn", "")), "role": str(n.get("role", "traveler")),
		"fac": str(n.get("fac", "town")), "name": str(n.get("name", "folk")),
		"sex": str(n.get("sex", "male")), "job": n.get("job", null),
		"anchor_r": int(n.get("anchor_r", 0)),
		"home": {"x": int(home["x"]), "y": int(home["y"]), "z": WORLD.z()},
		"day": int(STATE.state["day"]), "killer": killer if killer != "" else "unknown",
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

# ---- Dilemmas ----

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
		var stat_val: int = int(derived["str"]) if risk["stat"] == "str" else int(derived["agi"]) if risk["stat"] == "agi" else int(derived["int"]) if risk["stat"] == "int" else int(derived["vit"])
		var roll_v := STATE.rng.roll(1, 20) + int(stat_val / 2.0)
		if roll_v >= int(risk["dc"]):
			LOG.log_line("You manage it — " + str(o["t"]) + ".", "good")
		else:
			Combat.hurt_hero(STATE.rng.roll(2, 5), str(risk["hurt"]))
	Turn.end_turn()
