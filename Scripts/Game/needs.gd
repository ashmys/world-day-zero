class_name Needs
extends RefCounted

const NEED_RATE_FEED: float = 0.04
const NEED_RATE_HYDR: float = 0.08
const NEED_EAT_AT: int = 55
const REGEN_HP_EVERY: int = 6
const REGEN_MP_EVERY: int = 10
const REGEN_HP_FEED: float = 0.5
const REGEN_HP_HYDR: float = 0.25
const REGEN_MP_FEED: float = 0.4
const REGEN_MP_HYDR: float = 0.2
const REGEN_STAM_FEED: float = 0.12
const REGEN_STAM_HYDR: float = 0.05
const NEED_ACT_AT: int = 40
const NEED_SEEK_RAD: int = 12
const NEED_MERCH_RAD: int = 16
const NEED_TOWN_FLOOR: int = 20
const GRAZE_CHARS: String = "gfhn"
const AGE_YEAR_TURNS: int = 2880
const ILL_ROLL_TURNS: int = 720

static func need_dial() -> float:
	if STATE.state == null:
		return 1.0
	return float(STATE.state[&"dials"].get(&"need", 1.0))

static func needs_starving(h: Dictionary) -> bool:
	return float(h[&"feed"]) <= 10.0 or float(h[&"hydr"]) <= 10.0

static func needs_pay(h: Dictionary, feed: float, hydr: float) -> void:
	h[&"feed"] = maxf(0.0, float(h[&"feed"]) - feed)
	h[&"hydr"] = maxf(0.0, float(h[&"hydr"]) - hydr)

static func needs_regen_tick() -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	var starve := needs_starving(h)
	var swim := WORLD.is_swim(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
	if swim:
		if int(h[&"stam"]) < int(derived[&"stam_max"]) and not starve:
			h[&"stam"] = mini(int(derived[&"stam_max"]), int(h[&"stam"]) + 1)
			needs_pay(h, REGEN_STAM_FEED * 1.5, REGEN_STAM_HYDR * 1.5)
	else:
		var regen := 4
		if starve:
			regen = 2
		if int(h[&"stam"]) < int(derived[&"stam_max"]):
			h[&"stam"] = mini(int(derived[&"stam_max"]), int(h[&"stam"]) + regen)
			if not starve:
				needs_pay(h, REGEN_STAM_FEED, REGEN_STAM_HYDR)
	if h[&"buff"].has(&"mp") and int(h[&"mp"]) < int(derived[&"mp_max"]):
		h[&"mp"] = mini(int(derived[&"mp_max"]), int(h[&"mp"]) + 3)
	if Hero.tree_rank(h, "focus1") > 0 and int(h[&"mp"]) < int(derived[&"mp_max"]):
		h[&"mp"] = mini(int(derived[&"mp_max"]), int(h[&"mp"]) + 1)
	if not starve and int(h[&"hp"]) > 0 and int(h[&"hp"]) < int(derived[&"hp_max"]) and int(STATE.state[&"turn"]) % REGEN_HP_EVERY == 0:
		Combat.set_hp(int(h[&"hp"]) + 1)
		needs_pay(h, REGEN_HP_FEED, REGEN_HP_HYDR)
	if Hero.tree_rank(h, "trollskin") > 0 and not starve and int(h[&"hp"]) > 0 and int(h[&"hp"]) < int(derived[&"hp_max"]):
		Combat.set_hp(int(h[&"hp"]) + 1)
		needs_pay(h, 0.06, 0.03)
	if not starve and int(h[&"mp"]) < int(derived[&"mp_max"]) and int(STATE.state[&"turn"]) % REGEN_MP_EVERY == 0:
		h[&"mp"] = mini(int(derived[&"mp_max"]), int(h[&"mp"]) + 1)
		needs_pay(h, REGEN_MP_FEED, REGEN_MP_HYDR)

static func needs_milestone(val: float, old_m: int) -> int:
	var m := 100
	if val < 10.0:
		m = 10
	elif val < 25.0:
		m = 25
	elif val < 50.0:
		m = 50
	if val >= 55.0:
		return 100
	if m < old_m:
		return m
	return old_m

static func needs_warn(h: Dictionary, key: String, lines: Dictionary) -> void:
	var v := float(h[key])
	var wm: int = int(h.get(&"warn_" + key, 100))
	var m := needs_milestone(v, wm)
	if m != wm:
		h["warn_" + key] = m
		if lines.has(m):
			var cat := "warn"
			if m <= 25:
				cat = "bad"
			LOG.log_line(str(lines[m]), cat)
	if v >= 55.0 and wm != 100:
		h["warn_" + key] = 100

static func auto_eat_drink() -> void:
	var h = STATE.hero()
	if not bool(SET.getv("auto_eat")):
		return
	var need_food := float(h[&"feed"]) <= float(NEED_EAT_AT)
	var need_drink := float(h[&"hydr"]) <= float(NEED_EAT_AT)
	if not need_food and not need_drink:
		return
	var pick_food: bool = need_food and (not need_drink or float(h[&"feed"]) <= float(h[&"hydr"]))
	var best: Variant = null
	var feed_key := "hydr"
	if pick_food:
		feed_key = "feed"
	for it in h[&"bag"]:
		if not Items.is_food(it):
			continue
		var val := float(it.get(feed_key, 0))
		if val <= 0.0:
			continue
		if best == null or val > float(best.get(feed_key, 0)):
			best = it
	if best == null:
		return
	h[&"feed"] = minf(100.0, float(h[&"feed"]) + float(best.get(&"feed", 0)))
	h[&"hydr"] = minf(100.0, float(h[&"hydr"]) + float(best.get(&"hydr", 0)))
	if not h[&"bag"].has(best):
		return
	Items.bag_take_one(h, best)
	LOG.log_line("Auto " + Items.food_verb(best) + ": " + str(best[&"name"]) + " (hunger " + str(int(round(float(h[&"feed"])))) + ", thirst " + str(int(round(float(h[&"hydr"])))) + ").", "good")

static func needs_hero_tick() -> void:
	var h = STATE.hero()
	var dial := need_dial()
	if STATE.state.get(&"sleep", null) != null:
		dial *= 0.5
	h[&"feed"] = maxf(0.0, float(h[&"feed"]) - NEED_RATE_FEED * dial)
	h[&"hydr"] = maxf(0.0, float(h[&"hydr"]) - NEED_RATE_HYDR * dial)
	needs_warn(h, "feed", {
		50: "You are getting hungry.",
		25: "You are very hungry — find food soon.",
		10: "You are famished. Starvation will wear you down.",
	})
	needs_warn(h, "hydr", {
		50: "Your throat is dry.",
		25: "You are very thirsty — drink soon.",
		10: "You are parched. Deprivation will wear you down.",
	})
	auto_eat_drink()
	var turn := int(STATE.state[&"turn"])
	if float(h[&"feed"]) <= 0.0 and turn % clampi(int(round(20.0 / maxf(0.5, dial))), 6, 40) == 0 and int(h[&"hp"]) > 3:
		Combat.hero_cause("Starved to death.")
		Combat.add_hp(-1, "Hunger gnaws at you: 1 damage.")
	if float(h[&"hydr"]) <= 0.0 and turn % clampi(int(round(12.0 / maxf(0.5, dial))), 4, 24) == 0 and int(h[&"hp"]) > 3:
		Combat.hero_cause("Died of thirst.")
		Combat.add_hp(-1, "Thirst saps you: 1 damage.")

static func needs_ent_init(ent: Dictionary) -> void:
	if not ent.has(&"feed"):
		ent[&"feed"] = 55.0 + float(Rng.hash_str("n" + str(ent[&"id"])) % 46)
	if not ent.has(&"hydr"):
		ent[&"hydr"] = 55.0 + float(Rng.hash_str("d" + str(ent[&"id"])) % 46)

static func needs_ent_drip(ent: Dictionary, floor_hp: int) -> bool:
	var hurt := false
	var turn := int(STATE.state[&"turn"])
	if float(ent[&"feed"]) <= 0.0 and turn % 24 == 0 and int(ent[&"hp"]) > floor_hp:
		ent[&"hp"] = int(ent[&"hp"]) - 1
		hurt = true
	if float(ent[&"hydr"]) <= 0.0 and turn % 14 == 0 and int(ent[&"hp"]) > floor_hp:
		ent[&"hp"] = int(ent[&"hp"]) - 1
		hurt = true
	return hurt

static func needs_ent_eat_inv(ent: Dictionary) -> bool:
	var inv: Array = ent.get(&"inv", [])
	for idx in range(inv.size()):
		var it = inv[idx]
		if not Items.is_food(it):
			continue
		ent[&"feed"] = minf(100.0, float(ent[&"feed"]) + float(it.get(&"feed", 40)))
		ent[&"hydr"] = minf(100.0, float(ent[&"hydr"]) + float(it.get(&"hydr", 20)))
		if int(it.get(&"n", 0)) > 1:
			it[&"n"] = int(it[&"n"]) - 1
			Items.ammo_kg(it)
		else:
			inv.remove_at(idx)
		if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
			LOG.log_line(str(ent[&"name"]) + " eats " + str(it.get(&"name", "rations")) + " from their pack.")
		return true
	return false

static func needs_ent_seek_food(ent: Dictionary) -> bool:
	var here: Variant = null
	for g in WORLD.world[&"ground"]:
		if int(g[&"x"]) == int(ent[&"x"]) and int(g[&"y"]) == int(ent[&"y"]) and (g[&"kind"] == "plant" or (g[&"kind"] == "item" and Items.is_food(g[&"it"]))):
			here = g
			break
	if here != null:
		var it: Variant = here[&"it"]
		ent[&"feed"] = minf(100.0, float(ent[&"feed"]) + float(it.get(&"feed", 40)))
		ent[&"hydr"] = minf(100.0, float(ent[&"hydr"]) + float(it.get(&"hydr", 20)))
		WORLD.world[&"ground"].erase(here)
		if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
			LOG.log_line(str(ent[&"name"]) + " eats " + str(it.get(&"name", "wild food")) + ".")
		return true
	if needs_ent_eat_inv(ent):
		return true
	if not STATE.rng.chance(0.5):
		return false
	var best: Variant = null
	var bd := 7
	for g in WORLD.world[&"ground"]:
		if g[&"kind"] == "plant" or (g[&"kind"] == "item" and Items.is_food(g[&"it"])):
			var d := Rng.dist(int(g[&"x"]), int(g[&"y"]), int(ent[&"x"]), int(ent[&"y"]))
			if d < bd:
				bd = d
				best = g
	if best == null:
		return false
	AI.step_toward(ent, {"x": int(best[&"x"]), "y": int(best[&"y"])})
	return true

static func water_char_at(wx: int, wy: int) -> String:
	if not WORLD.chunk_ready(wx, wy):
		return ""
	var ch := WORLD.tile_at(wx, wy)
	if ch == "W" or ch == "o" or ch == "w" or ch == "v":
		return ch
	return ""

static func needs_ent_drink_gain(ch: String) -> int:
	if ch == "W":
		return 60
	if ch == "v":
		return 40
	return 35

static func needs_ent_drink_here(ent: Dictionary) -> bool:
	var best := ""
	var best_gain := 0
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			var ch := water_char_at(int(ent[&"x"]) + dx, int(ent[&"y"]) + dy)
			if ch == "":
				continue
			var gain := needs_ent_drink_gain(ch)
			if gain > best_gain:
				best_gain = gain
				best = ch
	if best == "" or float(ent[&"hydr"]) >= 95.0:
		return false
	ent[&"hydr"] = minf(100.0, float(ent[&"hydr"]) + float(best_gain))
	if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])) and int(STATE.state[&"turn"]) % 6 == 0:
		var drink_msg := " drinks from the open water."
		if best == "W":
			drink_msg = " drinks from the well."
		LOG.log_line(str(ent[&"name"]) + drink_msg, "sys")
	return true

static func needs_ent_scan_tile(ent: Dictionary, chars: String, rad: int) -> Variant:
	var best: Variant = null
	for r in range(1, rad + 1):
		for dy in range(-r, r + 1):
			for dx in range(-r, r + 1):
				if max(abs(dx), abs(dy)) != r:
					continue
				var tx: int = int(ent[&"x"]) + dx
				var ty: int = int(ent[&"y"]) + dy
				if not WORLD.chunk_ready(tx, ty):
					continue
				if chars.find(WORLD.tile_at(tx, ty)) < 0:
					continue
				if best == null:
					best = {"x": tx, "y": ty}
		if best != null:
			break
	return best

static func needs_ent_seek_water(ent: Dictionary) -> bool:
	var spot = needs_ent_scan_tile(ent, "Wovw", NEED_SEEK_RAD)
	if spot == null:
		return false
	AI.step_toward(ent, spot)
	return true

static func needs_ent_graze(ent: Dictionary) -> bool:
	if not WORLD.chunk_ready(int(ent[&"x"]), int(ent[&"y"])):
		return false
	var here := WORLD.tile_at(int(ent[&"x"]), int(ent[&"y"]))
	if GRAZE_CHARS.find(here) >= 0:
		ent[&"feed"] = minf(100.0, float(ent[&"feed"]) + 26.0)
		ent[&"hydr"] = minf(100.0, float(ent[&"hydr"]) + 8.0)
		if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])) and STATE.rng.chance(0.3):
			LOG.log_line(str(ent[&"name"]) + " grazes on the " + str(WorldStore.tile_def(here).get(&"name", "grass")) + ".", "sys")
		return true
	var spot = needs_ent_scan_tile(ent, GRAZE_CHARS, 6)
	if spot == null:
		return false
	AI.step_toward(ent, spot)
	return true

static func needs_ent_hunt(m: Dictionary) -> bool:
	if int(m.get(&"mark", 0)) > 0:
		return false
	var best: Variant = null
	var bd := 99999
	var rad := maxi(6, AI.mob_sight(m))
	for prey in WORLD.world[&"mobs"]:
		if prey == m or int(prey[&"hp"]) <= 0 or not prey.get(&"prey", 0):
			continue
		var dv := Rng.dist(int(prey[&"x"]), int(prey[&"y"]), int(m[&"x"]), int(m[&"y"]))
		if dv > rad or dv >= bd:
			continue
		bd = dv
		best = prey
	if best == null:
		return false
	if bd > 1:
		AI.step_toward(m, {"x": int(best[&"x"]), "y": int(best[&"y"])})
		return true
	var bite := maxi(3, int(round(float(m.get(&"atk", 2)) * 0.7)))
	best[&"hp"] = int(best[&"hp"]) - bite
	if int(best[&"hp"]) <= 0:
		Combat.mob_die(best, str(m[&"name"]))
		m[&"feed"] = minf(100.0, float(m[&"feed"]) + 65.0)
		m[&"hydr"] = minf(100.0, float(m[&"hydr"]) + 15.0)
		if WORLD.vis_has(int(m[&"x"]), int(m[&"y"])):
			LOG.log_line(str(m[&"name"]) + " eats its fill.", "sys")
	elif WORLD.vis_has(int(best[&"x"]), int(best[&"y"])):
		LOG.log_line(str(m[&"name"]) + " hunts " + str(best[&"name"]) + " (" + str(int(best[&"hp"])) + "/" + str(best[&"hp_max"]) + " HP).", "sys")
	return true

static func needs_ent_food_merchant(ent: Dictionary) -> Variant:
	var best: Variant = null
	var bd := 99999
	for shop in WORLD.world[&"npcs"]:
		if is_same(shop, ent):
			continue
		if shop.has(&"hp") and int(shop[&"hp"]) <= 0:
			continue
		if str(shop.get(&"role", "")) != "merch" and str(shop.get(&"job", "")) != "merchant":
			continue
		if shop.get(&"stock", []).is_empty():
			continue
		var has_food := false
		for it in shop[&"stock"]:
			if it != null and Items.is_food(it) and not it.get(&"sold_t", 0) and int(it.get(&"n", 0)) > 0:
				has_food = true
		if not has_food:
			continue
		var dv := Rng.dist(int(shop[&"x"]), int(shop[&"y"]), int(ent[&"x"]), int(ent[&"y"]))
		if dv > NEED_MERCH_RAD or dv >= bd:
			continue
		bd = dv
		best = shop
	return best

static func needs_ent_buy_food(ent: Dictionary) -> bool:
	if int(ent.get(&"gold", 0)) < 3:
		return false
	var shop = needs_ent_food_merchant(ent)
	if shop == null:
		return false
	if Rng.dist(int(shop[&"x"]), int(shop[&"y"]), int(ent[&"x"]), int(ent[&"y"])) > 1:
		AI.step_toward(ent, {"x": int(shop[&"x"]), "y": int(shop[&"y"])})
		return true
	var pick_row: Variant = null
	for it in shop[&"stock"]:
		if it == null or it.get(&"sold_t", 0) or int(it.get(&"n", 0)) <= 0 or not Items.is_food(it):
			continue
		if float(it.get(&"feed", 0)) > 0.0:
			if pick_row == null or float(pick_row.get(&"feed", 0)) <= 0.0 or float(it[&"feed"]) > float(pick_row[&"feed"]):
				pick_row = it
			continue
		if pick_row == null and float(it.get(&"hydr", 0)) > 0.0:
			pick_row = it
	if pick_row == null:
		return false
	var price: int = maxi(2, int(round(float(pick_row.get(&"price", 5)))))
	if int(ent.get(&"gold", 0)) < price:
		return false
	var unit = Rng.clone(pick_row)
	unit[&"n"] = 1
	Items.stack_kg(unit)
	ent[&"gold"] = int(ent[&"gold"]) - price
	shop[&"gold"] = int(shop.get(&"gold", 0)) + price
	if int(pick_row.get(&"n", 1)) > 1:
		pick_row[&"n"] = int(pick_row[&"n"]) - 1
		Items.stack_kg(pick_row)
	else:
		pick_row[&"sold_t"] = int(STATE.state[&"turn"]) + int(pick_row.get(&"cd", 180))
	ent[&"inv"].append(unit)
	if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
		LOG.log_line(str(ent[&"name"]) + " buys " + str(unit[&"name"]) + " from " + str(shop[&"name"]) + " for " + str(price) + " gold.", "sys")
	return true

static func needs_ent_town_id(ent: Dictionary) -> bool:
	return ent.has(&"tn") and str(ent[&"fac"]) == "town"

static func needs_ent_floor(ent: Dictionary) -> int:
	if needs_ent_town_id(ent):
		return NEED_TOWN_FLOOR
	if ent.get(&"wander", 0):
		return 0
	return 25

static func needs_ent_survive(ent: Dictionary, is_mob: bool, is_town: bool) -> bool:
	var hungry := float(ent[&"feed"]) < float(NEED_ACT_AT)
	var thirsty := float(ent[&"hydr"]) < float(NEED_ACT_AT)
	if not hungry and not thirsty:
		return false
	if thirsty and (not hungry or float(ent[&"hydr"]) <= float(ent[&"feed"])):
		if needs_ent_drink_here(ent):
			return true
		if needs_ent_seek_water(ent):
			return true
	if hungry:
		if needs_ent_eat_inv(ent):
			return true
		if is_town and needs_ent_buy_food(ent):
			return true
		if is_mob:
			if ent.get(&"prey", 0):
				if needs_ent_graze(ent):
					return true
			elif int(ent.get(&"calm", 0)) <= 0 and needs_ent_hunt(ent):
				return true
		if needs_ent_seek_food(ent):
			return true
	if thirsty:
		if needs_ent_drink_here(ent):
			return true
		if needs_ent_seek_water(ent):
			return true
	return false

static func needs_entities_tick() -> void:
	var h = STATE.hero()
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) <= 0 or Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > 40:
			continue
		needs_ent_init(m)
		m[&"feed"] = maxf(0.0, float(m[&"feed"]) - NEED_RATE_FEED / 2.0)
		m[&"hydr"] = maxf(0.0, float(m[&"hydr"]) - NEED_RATE_HYDR / 2.0)
		if needs_ent_drip(m, 2) and WORLD.vis_has(int(m[&"x"]), int(m[&"y"])):
			LOG.log_line(str(m[&"name"]) + " weakens from hunger or thirst.", "warn")
		if float(m[&"feed"]) < float(NEED_ACT_AT) or float(m[&"hydr"]) < float(NEED_ACT_AT):
			needs_ent_survive(m, true, false)
	for n in WORLD.world[&"npcs"]:
		if n.has(&"hp") and int(n[&"hp"]) <= 0:
			continue
		if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > 40:
			continue
		needs_ent_init(n)
		var rate := 0.25
		if n.get(&"wander", 0):
			rate = 0.5
		n[&"feed"] = maxf(float(needs_ent_floor(n)), float(n[&"feed"]) - NEED_RATE_FEED * rate)
		n[&"hydr"] = maxf(float(needs_ent_floor(n)), float(n[&"hydr"]) - NEED_RATE_HYDR * rate)
		if needs_ent_drip(n, 2) and WORLD.vis_has(int(n[&"x"]), int(n[&"y"])):
			LOG.log_line(str(n[&"name"]) + " weakens from hunger or thirst.", "warn")
		if n.get(&"wander", 0) and (float(n[&"feed"]) < float(NEED_ACT_AT) or float(n[&"hydr"]) < float(NEED_ACT_AT)) and STATE.rng.chance(0.5):
			needs_ent_survive(n, false, needs_ent_town_id(n))
		ent_sleep_heal_tick(n)

static func ent_hostile_near(n: Dictionary, rad: int) -> bool:
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) <= 0:
			continue
		if Rng.dist(int(m[&"x"]), int(m[&"y"]), int(n[&"x"]), int(n[&"y"])) > rad:
			continue
		if Combat.stance(str(m[&"fac"]), "player") < 0 or m.get(&"player_aggressor", 0):
			return true
	return false

static func ent_sleep_heal_tick(n: Dictionary) -> bool:
	if not n.has(&"anchor") or n.get(&"adv", 0) or n.get(&"child", 0):
		return false
	if str(n[&"fac"]) != "town":
		return false
	if not n.has(&"hp") or not n.has(&"hp_max") or int(n[&"hp"]) >= int(int(n[&"hp_max"]) * 0.4):
		return false
	if ent_hostile_near(n, 6):
		return false
	var home: Dictionary = n[&"anchor"]
	if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(home[&"x"]), int(home[&"y"])) > 1:
		if STATE.rng.chance(0.5):
			AI.step_toward(n, home)
		return true
	var heal := 1 + int(round(float(n[&"hp_max"]) * 0.04))
	n[&"hp"] = mini(int(n[&"hp_max"]), int(n[&"hp"]) + heal)
	if WORLD.vis_has(int(n[&"x"]), int(n[&"y"])) and int(STATE.state[&"turn"]) % 8 == 0:
		LOG.log_line(str(n[&"name"]) + " rests at home to mend wounds.", "sys")
	return true

static func aid_rel_bump(ent: Dictionary) -> void:
	if ent == null or not ent.has(&"id"):
		return
	var last := int(ent.get(&"aid_t", -9999))
	if int(STATE.state[&"turn"]) - last < 40:
		return
	ent[&"aid_t"] = int(STATE.state[&"turn"])
	STATE.state[&"npc_rel"][str(ent[&"id"])] = mini(5, int(STATE.state[&"npc_rel"].get(str(ent[&"id"]), 0)) + 1)
	LOG.log_line(str(ent[&"name"]) + " fights beside you — bond grows (+1).", "good")

static func ent_age_init(ent: Dictionary) -> void:
	if ent.has(&"age"):
		return
	if ent.get(&"child", 0):
		ent[&"age"] = 4 + Rng.hash_str("ca" + str(ent[&"id"])) % 9
		return
	ent[&"age"] = 18 + Rng.hash_str("ag" + str(ent[&"id"])) % 50

static func ent_lifespan_init(ent: Dictionary) -> void:
	if ent.has(&"lifespan"):
		return
	ent[&"lifespan"] = 70 + Rng.hash_str("lf" + str(ent[&"id"])) % 31

static func age_ent_year(ent: Dictionary, kind: String) -> void:
	ent_age_init(ent)
	ent_lifespan_init(ent)
	if ent.get(&"child", 0) and int(ent[&"age"]) >= 16:
		ent[&"age"] = 4 + Rng.hash_str("cy" + str(ent[&"id"])) % 9
	ent[&"age"] = int(ent[&"age"]) + 1
	if ent.get(&"child", 0) and int(ent[&"age"]) >= 16:
		ent[&"child"] = 0
		var grown: int = int(ent.get(&"hp_max", 6)) + 2
		ent[&"hp_max"] = grown
		ent[&"hp"] = mini(grown, int(ent.get(&"hp", 0)) + 2)
		if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
			LOG.log_line(str(ent[&"name"]) + " has grown into an adult.", "sys")
	if int(ent[&"age"]) >= int(ent[&"lifespan"]):
		if kind == "hero":
			LOG.log_line("Your years catch up with you.", "bad", "player")
			Combat.hero_cause("Died of old age.")
			Combat.set_hp(0)
		elif kind == "npc":
			LOG.log_line(str(ent[&"name"]) + " dies of old age.", "warn")
			Combat.npc_die(ent, "old age")
		else:
			LOG.log_line(str(ent[&"name"]) + " dies of old age.", "warn")
			Combat.mob_die(ent, "old age")

static func needs_age_tick() -> void:
	var h = STATE.hero()
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) <= 0 or Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > 40:
			continue
		age_ent_year(m, "mob")
	for n in WORLD.world[&"npcs"]:
		if n.has(&"hp") and int(n[&"hp"]) <= 0:
			continue
		if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > 40:
			continue
		age_ent_year(n, "npc")
	age_ent_year(h, "hero")

static func ill_chance_for(age_years) -> float:
	var safe_age := 30.0
	if age_years != null:
		safe_age = float(age_years)
	if safe_age >= 85.0:
		return 0.06
	if safe_age >= 70.0:
		return 0.025
	if safe_age >= 50.0:
		return 0.008
	return 0.002

static func ill_roll_ent(ent: Dictionary, is_hero: bool) -> void:
	if ent.get(&"ill", 0):
		return
	if ent.has(&"hp") and int(ent[&"hp"]) <= 0:
		return
	ent_age_init(ent)
	if not STATE.rng.chance(ill_chance_for(ent[&"age"])):
		return
	var sev := 200 + Rng.hash_str("il" + str(ent[&"id"])) % 200
	if int(ent[&"age"]) >= 85:
		sev = 500 + Rng.hash_str("il" + str(ent[&"id"])) % 300
	ent[&"ill"] = sev
	if is_hero:
		LOG.log_line("A fever takes hold. You feel ill for about " + str(sev) + " turns. Rest, or pay a healer.", "bad")
	elif WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
		LOG.log_line(str(ent[&"name"]) + " looks ill.", "warn")

static func needs_ill_roll_tick() -> void:
	var h = STATE.hero()
	ill_roll_ent(h, true)
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) > 0 and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) <= 40:
			ill_roll_ent(m, false)
	for n in WORLD.world[&"npcs"]:
		if (not n.has(&"hp") or int(n[&"hp"]) > 0) and Rng.dist(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) <= 40:
			ill_roll_ent(n, false)

static func ill_drip_ent(ent: Dictionary, is_hero: bool) -> void:
	if not ent.get(&"ill", 0):
		return
	ent_age_init(ent)
	var step := 25
	if int(ent[&"age"]) >= 85:
		step = 8
	if int(ent[&"ill"]) % step == 0:
		if is_hero:
			if int(STATE.hero()[&"hp"]) > 0:
				Combat.hero_cause("Died of fever.")
				Combat.add_hp(-1, "The illness wears you down: 1 damage.")
		elif int(ent[&"hp"]) > 1:
			ent[&"hp"] = int(ent[&"hp"]) - 1
			if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])) and STATE.rng.chance(0.25):
				LOG.log_line(str(ent[&"name"]) + " coughs, feverish.", "warn")
	ent[&"ill"] = int(ent[&"ill"]) - 1
	if int(ent[&"ill"]) <= 0:
		ent[&"ill"] = 0
		if is_hero:
			LOG.log_line("The illness passes.", "good")
		elif WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
			LOG.log_line(str(ent[&"name"]) + " shakes off the illness.", "good")

static func needs_ill_drip_tick() -> void:
	var h = STATE.hero()
	ill_drip_ent(h, true)
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) > 0 and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) <= 40:
			ill_drip_ent(m, false)
	for n in WORLD.world[&"npcs"]:
		if (not n.has(&"hp") or int(n[&"hp"]) > 0) and Rng.dist(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) <= 40:
			ill_drip_ent(n, false)

static func cure_ill(ent: Dictionary) -> bool:
	if not ent.get(&"ill", 0):
		return false
	ent[&"ill"] = 0
	if int(ent[&"id"]) == int(STATE.hero()[&"id"]):
		LOG.log_line("The fever breaks. You are well again.", "good")
	elif WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
		LOG.log_line(str(ent[&"name"]) + " recovers from the illness.", "good")
	return true

static func fauna_step_away(m: Dictionary, threat_pos: Dictionary) -> bool:
	var best: Variant = null
	var bd := Rng.dist(int(m[&"x"]), int(m[&"y"]), int(threat_pos[&"x"]), int(threat_pos[&"y"]))
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if dx == 0 and dy == 0:
				continue
			var nx: int = int(m[&"x"]) + dx
			var ny: int = int(m[&"y"]) + dy
			if not AI.mob_pass(nx, ny):
				continue
			var dv := Rng.dist(nx, ny, int(threat_pos[&"x"]), int(threat_pos[&"y"]))
			if dv > bd:
				bd = dv
				best = {"x": nx, "y": ny}
	if best == null:
		return false
	var oxf := int(m[&"x"])
	var oyf := int(m[&"y"])
	m[&"x"] = best[&"x"]
	m[&"y"] = best[&"y"]
	WORLD.ix_moved(m, oxf, oyf)
	return true

static func fauna_threat(m: Dictionary) -> Variant:
	AI._packs_refresh()
	var h: Dictionary = STATE.hero()
	var best: Variant = null
	var bd := 99999
	var bidx := 2147483647
	var mx := int(m[&"x"])
	var my := int(m[&"y"])
	var mfid := AI.ent_fac_id(m)
	var bfid := AI.fac_id_of("beast")
	var bound := AI.mob_sight(m) + 2
	if AI.stance_fids(mfid, AI.fac_id_of("player")) < 0:
		bd = Rng.dist(mx, my, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
		best = {"kind": "player", "ent": h, "pos": h[&"pos"]}
		bidx = -1
	AI._box_indices(AI._gm, mx, my, bound, AI._scratch)
	for ii in AI._scratch:
		var m2: Dictionary = AI._pm_ref[ii]
		if is_same(m2, m) or int(m2[&"hp"]) <= 0:
			continue
		var m2fid := AI._pm_fac[ii]
		if AI.stance_fids(mfid, m2fid) < 0 or (m2fid == bfid and not m2.get(&"prey", 0)):
			var dv := Rng.dist(mx, my, AI._pm_x[ii], AI._pm_y[ii])
			if dv < bd or (dv == bd and ii < bidx):
				bd = dv
				bidx = ii
				best = {"kind": "mob", "ent": m2, "pos": {"x": AI._pm_x[ii], "y": AI._pm_y[ii]}}
	AI._box_indices(AI._gn, mx, my, bound, AI._scratch2)
	for jj in AI._scratch2:
		var n: Dictionary = AI._pn_ref[jj]
		if n.has(&"hp") and int(n[&"hp"]) <= 0:
			continue
		if AI.stance_fids(mfid, AI._pn_fac[jj]) >= 0:
			continue
		var dv2 := Rng.dist(mx, my, AI._pn_x[jj], AI._pn_y[jj])
		if dv2 < bd or (dv2 == bd and jj + 1000000 < bidx):
			bd = dv2
			bidx = jj + 1000000
			best = {"kind": "npc", "ent": n, "pos": {"x": AI._pn_x[jj], "y": AI._pn_y[jj]}}
	if best == null:
		return null
	if bd > AI.mob_sight(m) + 2:
		return null
	return best

static func fauna_flee(m: Dictionary) -> void:
	var threat = fauna_threat(m)
	if threat == null and m.has(&"fear") and m[&"fear"] != null:
		threat = {"kind": "fear", "ent": null, "pos": m[&"fear"]}
	if threat == null:
		if STATE.rng.chance(0.2):
			AI.wander_mob(m)
		return
	var near := Rng.dist(int(m[&"x"]), int(m[&"y"]), int(threat[&"pos"][&"x"]), int(threat[&"pos"][&"y"])) <= 3
	if near or int(m[&"hp"]) < int(m[&"hp_max"]) or STATE.rng.chance(0.6):
		fauna_step_away(m, threat[&"pos"])
	if m.has(&"fear") and m[&"fear"] != null and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(m[&"fear"][&"x"]), int(m[&"fear"][&"y"])) > 10:
		m[&"fear"] = null

static func fauna_witness_death(wx: int, wy: int, by_player: bool) -> void:
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) <= 0 or str(m[&"fac"]) != "beast":
			continue
		if Rng.dist(int(m[&"x"]), int(m[&"y"]), wx, wy) > 9:
			continue
		if m.get(&"prey", 0):
			m[&"panic"] = STATE.rng.roll(4, 8)
			m[&"fear"] = {"x": wx, "y": wy}
			continue
		if by_player:
			m[&"enrage_t"] = int(STATE.state[&"turn"])
			Combat.taunt_set(m, "player", int(STATE.hero()[&"id"]))

static func fauna_kind_of(m: Dictionary) -> String:
	if m.has(&"kind"):
		return str(m[&"kind"])
	return str(m.get(&"name", "beast"))

static func shoo_mob(m: Dictionary) -> void:
	var h = STATE.hero()
	var moved := fauna_step_away(m, h[&"pos"])
	if moved:
		LOG.log_line("The " + fauna_kind_of(m) + " shuffles aside.")
		return
	LOG.log_line(str(m[&"name"]) + " blocks the way.")

static func healer_cure_ills() -> void:
	cure_ill(STATE.hero())
	for n in WORLD.world[&"npcs"]:
		if n.has(&"hp") and int(n[&"hp"]) <= 0:
			continue
		if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(STATE.hero()[&"pos"][&"x"]), int(STATE.hero()[&"pos"][&"y"])) > 6:
			continue
		cure_ill(n)

static func town_bury_tick() -> void:
	if WORLD.world[&"towns"].is_empty() or WORLD.world[&"ground"].is_empty():
		return
	var h = STATE.hero()
	for reg in WORLD.world[&"towns"]:
		if Rng.dist(int(reg[&"x"]), int(reg[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > int(reg.get(&"r", DATA.TOWN_R)) + 8:
			continue
		var pile: Variant = null
		for g in WORLD.world[&"ground"]:
			if g[&"kind"] != "item" or g[&"it"] == null:
				continue
			if not g[&"it"].get(&"raw", 0) or not g[&"it"].get(&"cook_n", 0) or g[&"it"].get(&"name", "").to_lower().find("corpse") < 0:
				continue
			if Rng.dist(int(g[&"x"]), int(g[&"y"]), int(reg[&"x"]), int(reg[&"y"])) <= int(reg.get(&"r", DATA.TOWN_R)):
				pile = g
				break
		if pile == null:
			continue
		var npc: Variant = null
		for n in WORLD.world[&"npcs"]:
			if not n.has(&"anchor"):
				continue
			if n.has(&"hp") and int(n[&"hp"]) <= 0:
				continue
			if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(pile[&"x"]), int(pile[&"y"])) < 99999:
				npc = n
				break
		if npc == null:
			continue
		var dv := Rng.dist(int(npc[&"x"]), int(npc[&"y"]), int(pile[&"x"]), int(pile[&"y"]))
		if dv > 1:
			AI.step_toward(npc, {"x": int(pile[&"x"]), "y": int(pile[&"y"])})
			return
		WORLD.world[&"ground"].erase(pile)
		LOG.log_line("The folk of " + str(reg[&"name"]) + " bury their dead.", "sys")
		return
