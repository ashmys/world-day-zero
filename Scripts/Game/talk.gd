class_name Talk
extends RefCounted

# Port of talk.js + ui_talk essentials — NPC interaction: talk, trade, heal, quest, companion.

static func interact_npc(n: Dictionary) -> void:
	if STATE.state == null or STATE.state["phase"] != "play":
		return
	met_record(n)
	var is_companion := false
	for c in STATE.state["npcs"]["comps"]:
		if int(c["ent_id"]) == int(n["id"]):
			is_companion = true
	UI.show_npc_panel(n, is_companion)

static func met_record(n: Dictionary) -> void:
	if not STATE.state["met"].has(str(n["id"])):
		STATE.state["met"][str(n["id"])] = {"name": str(n["name"]), "fac": str(n["fac"]), "role": str(n.get("role", ""))}
	STATE.state["spot"].erase(str(n["id"]))
	for f in DATA.world["factions"].keys():
		Quests.rel_known_set(str(n["fac"]), f)

static func talk_line(n: Dictionary) -> String:
	var role := str(n.get("role", ""))
	var mood := int(n.get("mood", 50))
	var flavor := ""
	if role == "elder":
		flavor = str(STATE.rng.pick([
			"The road gets stranger every season. Keep your blade close.",
			"We pay guards, feed the hungry, and bury what comes down from the hills.",
			"You look like the sort trouble finds on purpose.",
		]))
	elif role == "merch":
		flavor = str(STATE.rng.pick([
			"Stock's honest and so are my prices. Mostly.",
			"Everything fell off a skyship. Repeatedly.",
			"For you? Best price. For you specifically.",
		]))
	elif role == "heal":
		flavor = str(STATE.rng.pick([
			"Wounds close if you let them. Salve and rest, or coin and faster.",
			"Fevers, festers, bites — I have seen worse and fixed worse.",
		]))
	elif role == "smith":
		flavor = str(STATE.rng.pick([
			"Steel's honest work. Everything else lies.",
			"Bring me the coin and I'll bring you the edge.",
		]))
	elif role == "guard":
		flavor = str(STATE.rng.pick([
			"Walls hold, roads mostly hold. The nights are the problem.",
			"Trouble outside the gate stays outside. Usually.",
		]))
	elif role == "priest":
		flavor = str(STATE.rng.pick([
			"The lantern keeps the dark honest. That's the whole sermon.",
			"Faith mends what salve cannot reach.",
		]))
	elif role == "king" or role == "queen":
		flavor = str(STATE.rng.pick([
			"Rule is mostly listening. And then signing the hard letters.",
			"The realm stands. For now, that is enough.",
		]))
	elif role == "librarian":
		flavor = str(STATE.rng.pick([
			"Every book here was someone's survival. Read accordingly.",
			"Maps lie less than travelers. But only slightly less.",
		]))
	elif role == "teacher":
		flavor = "The children learn letters and which mushrooms lie."
	elif role == "maid":
		flavor = "The halls are swept and the lords are fed. Both take forever."
	elif role == "traveler":
		flavor = str(STATE.rng.pick([
			"Roads are long and the nights longer. Walk with the moon, not against it.",
			"I heard the nearest rift sings at night. I did not stay to verify.",
			"Coin's short but the world's wide.",
		]))
	elif role == "hunter":
		flavor = str(STATE.rng.pick([
			"Track at dawn, shoot at dusk. Everything else is guessing.",
			"The wolves follow me. I follow dinner.",
		]))
	elif role == "raider":
		flavor = str(STATE.rng.pick([
			"Your pack shines, friend. That's all a road needs to say.",
			"Coin or blood. The road takes both.",
		]))
	elif role == "captain":
		flavor = "The watch is steady. The walls are older than the town and twice as stubborn."
	else:
		flavor = str(STATE.rng.pick([
			"Fine weather for walking. Bad weather for staying.",
			"The well is sweet and the bread is fresh. Stay a while.",
		]))
	if mood > 75:
		flavor += " Bright day to you."
	elif mood < 35:
		flavor += " Now leave me be."
	LOG.log_talk(str(n["name"]), flavor)
	return flavor

static func heal_offer(n: Dictionary) -> void:
	var h = STATE.hero()
	var price := int(n.get("price", 12))
	if int(h["hp"]) >= int(Hero.calc_derived(h)["hp_max"]):
		LOG.log_line("You are already whole.", "sys")
		return
	if int(h["gold"]) < price:
		LOG.log_line("Healing costs " + str(price) + " gold — you cannot afford it.", "warn")
		return
	h["gold"] = int(h["gold"]) - price
	var derived := Hero.calc_derived(h)
	h["hp"] = int(derived["hp_max"])
	Needs.cure_ill(h)
	h["poison"] = null
	LOG.log_line(str(n["name"]) + " tends your wounds for " + str(price) + " gold. You feel whole again.", "good")

static func trade_open(n: Dictionary) -> void:
	UI.show_trade(n)

static func buy_from(n: Dictionary, stock_idx: int) -> void:
	var h = STATE.hero()
	var stock: Array = n.get("stock", [])
	if stock_idx < 0 or stock_idx >= stock.size():
		return
	var it = stock[stock_idx]
	if it == null:
		return
	if it.get("sold_t", 0):
		LOG.log_line("Sold out — restocks later.", "warn")
		return
	var price: int = maxi(1, int(round(float(it.get("price", 5)) * STATE.eff_price())))
	if int(h["gold"]) < price:
		LOG.log_line("Not enough gold (need " + str(price) + ").", "warn")
		return
	h["gold"] = int(h["gold"]) - price
	n["gold"] = int(n.get("gold", 0)) + price
	var unit = Rng.clone(it)
	unit["n"] = 1
	unit.erase("sold_t")
	Items.stack_kg(unit)
	Items.bag_add(h, unit)
	if int(it.get("n", 1)) > 1:
		it["n"] = int(it["n"]) - 1
		Items.stack_kg(it)
	else:
		it["sold_t"] = int(STATE.state["turn"]) + int(it.get("cd", 180))
	LOG.log_line("You buy " + str(unit["name"]) + " for " + str(price) + " gold.", "good")

static func sell_to(n: Dictionary, bag_idx: int) -> void:
	var h = STATE.hero()
	if bag_idx < 0 or bag_idx >= h["bag"].size():
		return
	var it: Dictionary = h["bag"][bag_idx]
	var price: int = maxi(1, int(round(float(it.get("price", 2)) * 0.5 * STATE.eff_price())))
	h["gold"] = int(h["gold"]) + price
	n["gold"] = int(n.get("gold", 0)) + price
	var unit = Rng.clone(it)
	unit["n"] = 1
	Items.stack_kg(unit)
	n["inv"].append(unit)
	Items.bag_take_one(h, it)
	LOG.log_line("You sell " + str(unit["name"]) + " for " + str(price) + " gold.", "good")

static func recruit(n: Dictionary) -> void:
	var comps: Array = STATE.state["npcs"]["comps"]
	if comps.size() >= 3:
		LOG.notify("Your party is full.")
		return
	if n.get("companion", 0):
		return
	n["companion"] = 1
	comps.append({"ent_id": int(n["id"]), "name": str(n["name"]), "bond": int(n.get("bond", 0))})
	LOG.log_line(str(n["name"]) + " joins you.", "good")
