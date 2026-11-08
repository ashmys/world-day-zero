class_name Items
extends RefCounted

static func item_slot(it: Dictionary) -> String:
	if it.has(&"slot") and it[&"slot"] != null and str(it[&"slot"]) != "":
		return str(it[&"slot"])
	var kind := str(it.get(&"kind", ""))
	if kind == "weapon":
		return "hand"
	if kind == "armor":
		return "upper"
	if kind == "pack":
		return "back"
	if kind == "trinket":
		return "acc"
	return ""

static func item_wearable(it: Dictionary) -> bool:
	var s := item_slot(it)
	if s == "":
		return false
	return DATA.GEAR_SLOTS.has(s) or s == "hand" or s == "leg"

static func slot_fits(it: Dictionary, slot: String) -> bool:
	var s := item_slot(it)
	if slot == "hand_l" or slot == "hand_r":
		return s == "hand"
	if slot == "leg_l" or slot == "leg_r":
		return s == "leg"
	if DATA.BACKUP_SLOTS.has(slot):
		return s == "hand"
	return s == slot

static func slot_label(slot: String) -> String:
	var names := {
		"head": "Head", "upper": "Upper", "hand_l": "Left hand", "hand_r": "Right hand",
		"lower": "Lower", "leg_l": "Left leg", "leg_r": "Right leg", "acc": "Accessory",
		"back": "Back", "hand": "Hand", "leg": "Leg",
	}
	return names.get(slot, slot)

static func item_icon(it: Dictionary) -> String:
	if it.has(&"icon") and str(it.get(&"icon", "")) != "":
		return str(it[&"icon"])
	if it.has(&"relic"):
		return "star"
	var kind := str(it.get(&"kind", ""))
	if kind == "pack":
		return "pack"
	if kind == "ammo":
		if str(it.get(&"name", "")) == "arrow":
			return "comet"
		return "rock"
	if kind == "weapon":
		return "sword"
	if kind == "trinket":
		return "amulet"
	if kind == "use":
		var nm := str(it.get(&"name", ""))
		if nm.find("bomb") >= 0:
			return "bomb"
		if it.get(&"torch", 0):
			return "lantern"
		if it.get(&"dmg", 0):
			return "comet"
		if it.get(&"esc", 0):
			return "door"
		if it.get(&"raw", 0):
			return "fang"
		return "flask"
	var s := item_slot(it)
	if s == "head":
		return "helm"
	if s == "upper":
		return "cuirass"
	if s == "lower":
		return "pants"
	if s == "leg":
		return "greave"
	return "pack"

static func item_tool(it) -> String:
	if it == null or not (it is Dictionary):
		return ""
	if it.has(&"tool") and str(it[&"tool"]) != "":
		return str(it[&"tool"])
	var base := str(it.get(&"base_name", it.get(&"name", ""))).to_lower()
	for key in DATA.TOOL_BY_NAME.keys():
		if base.find(key) >= 0:
			return DATA.TOOL_BY_NAME[key]
	return ""

static func item_mass(it: Dictionary) -> Dictionary:
	if not it.has(&"kg") or it[&"kg"] == null:
		var base: float = float(DATA.MASS_BY_NAME.get(str(it.get(&"name", "")), DATA.MASS_BY_KIND.get(str(it.get(&"kind", "")), 1.0)))
		var jdx := 1.0 + float((Rng.hash_str("m" + str(it.get(&"id", 0)) + str(it.get(&"name", ""))) % 21) - 10) / 100.0
		var tier_mul := 1.0 + minf(0.6, (float(it.get(&"tier", 1)) - 1.0) * 0.06)
		var kg := base * jdx * tier_mul
		if str(it.get(&"kind", "")) == "ammo":
			kg = base * float(it.get(&"n", 1))
		it[&"kg"] = snappedf(kg, 0.001)
	return it

static func ammo_kg(it: Dictionary) -> Dictionary:
	var base: float = float(DATA.MASS_BY_NAME.get(str(it.get(&"name", "")), 0.05))
	it[&"kg"] = snappedf(base * float(it.get(&"n", 1)), 0.001)
	return it

static func item_stackable(it) -> bool:
	if it == null or not (it is Dictionary):
		return false
	if it.has(&"relic"):
		return false
	var kind := str(it.get(&"kind", ""))
	if kind == "ammo" or kind == "mat":
		return true
	if kind != "use":
		return false
	if it.get(&"atk", 0) or it.get(&"def", 0) or it.has(&"mods"):
		return false
	return true

static func stack_key(it: Dictionary) -> String:
	var bits := [str(it.get(&"kind", "")), str(it.get(&"name", "")), str(it.get(&"tier", 1)), str(it.get(&"rar", 1)), str(it.get(&"price", 0))]
	for key in ["hp", "mp", "feed", "hydr", "dmg", "esc", "cure", "torch", "raw", "cook_n", "luk_up"]:
		if it.get(key, 0):
			bits.append(str(key) + ":" + str(it[key]))
	return "|".join(bits)

static func stack_unit_kg(it: Dictionary) -> float:
	var kind := str(it.get(&"kind", ""))
	if kind == "ammo":
		return float(DATA.MASS_BY_NAME.get(str(it.get(&"name", "")), 0.05))
	if kind == "mat":
		return float(DATA.MASS_BY_NAME.get(str(it.get(&"name", "")), 1.2))
	var base: float = float(DATA.MASS_BY_NAME.get(str(it.get(&"name", "")), DATA.MASS_BY_KIND.get(kind, 1.0)))
	var jdx := 1.0 + float((Rng.hash_str("m" + str(it.get(&"id", 0)) + str(it.get(&"name", ""))) % 21) - 10) / 100.0
	var tier_mul := 1.0 + minf(0.6, (float(it.get(&"tier", 1)) - 1.0) * 0.06)
	return base * jdx * tier_mul

static func stack_kg(it: Dictionary) -> Dictionary:
	if str(it.get(&"kind", "")) == "ammo":
		return ammo_kg(it)
	it[&"kg"] = snappedf(stack_unit_kg(it) * float(it.get(&"n", 1)), 0.001)
	return it

static func bag_add(ent: Dictionary, it: Dictionary) -> bool:
	if not item_stackable(it):
		ent[&"bag"].append(it)
		return true
	var key := stack_key(it)
	var left: int = int(it.get(&"n", 1))
	for wx in ent[&"bag"]:
		if left <= 0:
			break
		if not item_stackable(wx) or stack_key(wx) != key:
			continue
		var wn: int = int(wx.get(&"n", 1))
		if wn >= DATA.STACK_MAX:
			continue
		var take: int = mini(left, DATA.STACK_MAX - wn)
		wx[&"n"] = wn + take
		stack_kg(wx)
		left -= take
	while left > 0:
		var chunk: int = mini(left, DATA.STACK_MAX)
		var part = Rng.clone(it)
		part[&"n"] = chunk
		stack_kg(part)
		ent[&"bag"].append(part)
		left -= chunk
	return true

static func bag_take_one(ent: Dictionary, it: Dictionary) -> void:
	if it.is_empty():
		return
	if int(it.get(&"n", 1)) > 1:
		it[&"n"] = int(it[&"n"]) - 1
		stack_kg(it)
		return
	ent[&"bag"].erase(it)

static func count_mat(ent: Dictionary, name: String) -> int:
	var count := 0
	for wx in ent[&"bag"]:
		if str(wx.get(&"name", "")) == name:
			count += int(wx.get(&"n", 1))
	return count

static func take_mat(ent: Dictionary, name: String, amount: int) -> bool:
	var need := amount
	var bag: Array = ent[&"bag"]
	for idx in range(bag.size() - 1, -1, -1):
		if need <= 0:
			break
		var wx: Dictionary = bag[idx]
		if str(wx.get(&"name", "")) != name:
			continue
		var take: int = mini(need, int(wx.get(&"n", 1)))
		wx[&"n"] = int(wx.get(&"n", 1)) - take
		need -= take
		if str(wx.get(&"kind", "")) == "mat":
			ammo_kg(wx)
		if int(wx[&"n"]) <= 0:
			bag.remove_at(idx)
	return need <= 0

static func has_tool(ent: Dictionary, kind: String) -> Variant:
	var found: Variant = null
	for wx in ent[&"bag"]:
		if found != null:
			break
		if item_tool(wx) == kind:
			found = wx
	if found != null:
		return found
	for slot in ["hand_r", "hand_l"]:
		if found != null:
			break
		var git: Variant = ent[&"gear"].get(slot, null)
		if git != null and item_tool(git) == kind:
			found = git
	return found

static func wielded_tool(ent: Dictionary, kind: String) -> Variant:
	for slot in ["hand_r", "hand_l", "hand_b1", "hand_b2"]:
		var it: Variant = ent[&"gear"].get(slot, null)
		if it != null and item_tool(it) == kind:
			return it
	return null

static func work_tool_for(ent: Dictionary, kind: String, allow_bag: bool) -> Variant:
	if kind == "":
		return null
	var held = wielded_tool(ent, kind)
	if held != null:
		return held
	var bag_ok: bool = str(SET.getv("act_tools")) != "worn" or allow_bag
	if bag_ok:
		return has_tool(ent, kind)
	return null

static func gen_mat(name: String, n: int = 1) -> Dictionary:
	var price := 3
	if name == "wood":
		price = 2
	var it := {
		"id": STATE.uid(), "kind": "mat", "name": name, "tier": 1, "rar": 1,
		"n": n, "price": price,
	}
	item_mass(it)
	it[&"kg"] = snappedf(float(DATA.MASS_BY_NAME.get(name, 1.2)) * float(it.get(&"n", 1)), 0.001)
	return it

static func gen_ammo(name: String, n: int) -> Dictionary:
	var it := {"id": STATE.uid(), "kind": "ammo", "name": name, "n": n, "tier": 1, "rar": 1, "price": 1}
	item_mass(it)
	return it

static func gen_use(use_row: Dictionary) -> Dictionary:
	var ui := {
		"id": STATE.uid(), "kind": "use", "name": use_row[&"n"], "tier": 1, "rar": 1,
		"hp": int(use_row.get(&"hp", 0)), "mp": int(use_row.get(&"mp", 0)),
		"dmg": int(use_row.get(&"dmg", 0)), "esc": int(use_row.get(&"esc", 0)),
		"cure": int(use_row.get(&"cure", 0)), "luk_up": int(use_row.get(&"luk", 0)),
		"torch": int(use_row.get(&"torch", 0)), "feed": int(use_row.get(&"feed", 0)),
		"hydr": int(use_row.get(&"hydr", 0)), "price": int(use_row[&"price"]),
	}
	item_mass(ui)
	return ui

static func gen_pack(tier: int) -> Dictionary:
	var pk := {
		"id": STATE.uid(), "kind": "pack", "slot": "back",
		"name": STATE.rng.pick(["leather backpack", "travel pack", "frame rucksack"]),
		"tier": tier, "rar": 1, "price": 30 + tier * 14,
	}
	pk[&"pack_w"] = int(DATA.PACK_CARRY[pk[&"name"]]) + (tier - 1) * 2
	item_mass(pk)
	return pk

static func gen_item(tier: int, kind: String = "", rar_cap: int = 0) -> Dictionary:
	tier = maxi(1, tier)
	if kind == "":
		if STATE.rng.chance(0.42):
			kind = "weapon"
		elif STATE.rng.chance(0.55):
			kind = "armor"
		else:
			kind = "trinket"
	if kind == "use":
		var u: Dictionary = STATE.rng.pick(DATA.items[&"uses"])
		return gen_use(u)
	if kind == "pack":
		return gen_pack(tier)
	var rr := STATE.rng.roll(1, 100)
	var rar := 1
	if rr > 55:
		rar = 2
	if rr > 85:
		rar = 3
	if rr > 97:
		rar = 4
	if rar_cap > 0:
		rar = mini(rar, maxi(1, rar_cap))
	var it := {"id": STATE.uid(), "kind": kind, "tier": tier, "rar": rar}
	var base := ""
	if kind == "armor":
		var sr := STATE.rng.roll(1, 100)
		var ask := "upper"
		if sr > 40:
			ask = "head"
		if sr > 62:
			ask = "lower"
		if sr > 82:
			ask = "leg"
		it[&"slot"] = ask
		base = STATE.rng.pick(DATA.items[&"slots"][ask])
	else:
		base = STATE.rng.pick(DATA.items[&"base"][kind])
	it[&"name"] = base
	if kind == "weapon":
		it[&"slot"] = "hand"
	if kind == "trinket":
		it[&"slot"] = "acc"
	if rar > 1:
		it[&"name"] = str(STATE.rng.pick(DATA.items[&"pref"])) + " " + base
	if rar > 2:
		it[&"name"] += " " + str(STATE.rng.pick(DATA.items[&"suf"]))
	var rare_roll := 0
	if rar > 2:
		rare_roll = STATE.rng.roll(0, 2)
	if kind == "weapon":
		it[&"atk"] = int(round(1.0 + tier * 1.3 + rar * 0.8 + rare_roll))
		var tl := item_tool({"name": base})
		if tl != "":
			it[&"tool"] = tl
			it[&"atk"] = maxi(2, int(round(1.0 + tier * 0.6)))
		if base.find("bow") >= 0:
			it[&"range"] = 5
			it[&"ammo"] = "arrow"
		if base.find("sling") >= 0:
			it[&"range"] = 4
			it[&"ammo"] = "stone"
	if kind == "armor":
		it[&"def"] = int(round(1.0 + tier * 0.9 + rar * 0.6 + rare_roll))
	if kind == "trinket":
		it[&"def"] = 0
		if rar > 1:
			it[&"def"] = 1
		it[&"mods"] = {}
		var stat: String = STATE.rng.pick(["str", "agi", "int", "vit", "luk"])
		var mod_val := 1
		if rar > 2:
			mod_val = 2
		it[&"mods"][stat] = mod_val
	it[&"price"] = int(round((12.0 + tier * 9.0) * (1.0 + (rar - 1) * 0.9)))
	item_mass(it)
	return it

static func gen_food_item(ch: String) -> Dictionary:
	var list: Array = DATA.WILD_FOOD_TILES.get(ch, ["berry pouch"])
	var name: String = STATE.rng.pick(list)
	var it := {"id": STATE.uid(), "kind": "use", "name": name, "tier": 1, "rar": 1, "price": 3}
	var d: Dictionary = DATA.WILD_FOOD_DEFS.get(name, {"feed": 15})
	for key in d.keys():
		it[key] = d[key]
	item_mass(it)
	return it

static func gen_raw_meat() -> Dictionary:
	var it := {
		"id": STATE.uid(), "kind": "use", "name": "raw meat", "tier": 1, "rar": 1,
		"feed": 10, "hydr": 2, "raw": 1, "price": 3,
		"text": "Raw meat. Eating it uncooked may sicken you — cook it on a camp, town or floor tile.",
	}
	item_mass(it)
	return it

static func gen_corpse(name: String = "fresh corpse") -> Dictionary:
	var it := {
		"id": STATE.uid(), "kind": "use", "name": name, "tier": 1, "rar": 1,
		"raw": 1, "cook_n": 2, "price": 6,
		"text": "A whole carcass. Cook it on a camp, town or floor tile to render cooked meat.",
	}
	item_mass(it)
	return it

static func gen_cooked_meat() -> Dictionary:
	var it := {
		"id": STATE.uid(), "kind": "use", "name": "cooked meat", "tier": 1, "rar": 1,
		"feed": 30, "hydr": 4, "price": 9,
		"text": "Seared over coals until the fat crackles. Safe and filling.",
	}
	item_mass(it)
	return it

static func is_food(it) -> bool:
	return it is Dictionary and (int(it.get(&"feed", 0)) > 0 or int(it.get(&"hydr", 0)) > 0) and not it.get(&"dmg", 0) and not it.get(&"esc", 0)

static func food_verb(it: Dictionary) -> String:
	if int(it.get(&"feed", 0)) > 0 and int(it.get(&"hydr", 0)) > 0:
		return "eat and drink"
	if int(it.get(&"hydr", 0)) > 0:
		return "drink"
	return "eat"

static func stock_use(name: String, n: int) -> Variant:
	var def: Variant = null
	for wx in DATA.items[&"uses"]:
		if str(wx[&"n"]) == name:
			def = wx
			break
	if def == null:
		return null
	var it := gen_use(def)
	it[&"n"] = maxi(1, n)
	if def.has(&"atk") and def[&"atk"]:
		it[&"atk"] = def[&"atk"]
		it[&"slot"] = "hand"
	item_mass(it)
	stack_kg(it)
	return it

static func stock_gear_basic(kind: String, base: String, slot: String, tier: int) -> Dictionary:
	var it := {"id": STATE.uid(), "kind": kind, "name": base, "slot": slot, "tier": tier, "rar": 1}
	if kind == "weapon":
		var tl := item_tool({"name": base})
		if tl != "":
			it[&"tool"] = tl
			it[&"atk"] = maxi(2, int(round(1.0 + tier * 0.6)))
		else:
			it[&"atk"] = int(round(1.0 + tier * 1.3 + 0.8))
		if base.find("bow") >= 0:
			it[&"range"] = 5
			it[&"ammo"] = "arrow"
		if base.find("sling") >= 0:
			it[&"range"] = 4
			it[&"ammo"] = "stone"
	if kind == "armor":
		it[&"def"] = int(round(1.0 + tier * 0.9 + 0.6))
	if kind == "trinket":
		it[&"def"] = 0
		it[&"mods"] = {}
		var stat_pool := ["str", "agi", "int", "vit", "luk"]
		it[&"mods"][stat_pool[Rng.hash_str("tg" + base) % stat_pool.size()]] = 1
	it[&"price"] = int(round((12.0 + tier * 9.0) * (1.0 + (int(it[&"rar"]) - 1) * 0.9)))
	item_mass(it)
	return it

static func gear_cond_mul(it) -> float:
	if it == null or not (it is Dictionary):
		return 1.0
	if not it.has(&"cond") or it[&"cond"] == null:
		return 1.0
	if int(it[&"cond"]) <= 0:
		return 0.0
	return maxf(0.2, float(it[&"cond"]) / 100.0)

static func bag_weight(ent: Dictionary) -> float:
	var sum := 0.0
	for it in ent[&"bag"]:
		sum += float(item_mass(it)[&"kg"])
	sum += float(ent.get(&"gold", 0)) * DATA.GOLD_KG
	return sum

static func fmt_kg(val: float) -> String:
	if val >= 100.0:
		return str(int(round(val))) + " kg"
	return "%.1f kg" % val

static func throw_active() -> bool:
	if WorldRenderer.mode_stale():
		return false
	return WorldRenderer.overlay_state.has(&"throw")

static func throw_begin(idx: int) -> bool:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return false
	var h = STATE.hero()
	if idx < 0 or idx >= (h[&"bag"] as Array).size():
		return false
	Walk.stop_walk()
	WorldRenderer.overlay_state[&"throw"] = {"idx": idx}
	WorldRenderer.mode_stamp()
	WorldRenderer.request_frame()
	LOG.notify("Pick a tile to throw the item — Esc or Cancel aborts.")
	return true

static func throw_gold_begin(amount: int) -> bool:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return false
	var h = STATE.hero()
	var n: int = clampi(int(round(float(amount))), 1, int(h[&"gold"]))
	if n <= 0:
		LOG.log_line("Throw failed: not enough gold.", "warn")
		return false
	Walk.stop_walk()
	WorldRenderer.overlay_state[&"throw"] = {"gold": n}
	WorldRenderer.mode_stamp()
	WorldRenderer.request_frame()
	LOG.notify("Pick a tile to throw the gold — Esc or Cancel aborts.")
	return true

static func throw_cancel() -> void:
	if not throw_active():
		return
	WorldRenderer.overlay_state.erase(&"throw")
	WorldRenderer.request_frame()
	LOG.notify("Throw cancelled.")

static func throw_tap(wx: int, wy: int) -> void:
	if not throw_active():
		return
	var armed: Dictionary = WorldRenderer.overlay_state[&"throw"]
	WorldRenderer.overlay_state.erase(&"throw")
	WorldRenderer.request_frame()
	if armed.has(&"gold"):
		var n: int = int(armed[&"gold"])
		if int(STATE.hero()[&"gold"]) < n:
			n = int(STATE.hero()[&"gold"])
		throw_gold(n, wx, wy)
		return
	throw_item(int(armed[&"idx"]), wx, wy)

static func throw_item(idx: int, wx: int, wy: int) -> bool:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return false
	var h = STATE.hero()
	if idx < 0 or idx >= (h[&"bag"] as Array).size():
		return false
	var it: Dictionary = h[&"bag"][idx]
	var dv := Rng.dist(wx, wy, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
	if dv < 1 or dv > 4:
		LOG.log_line("Throw failed: pick a tile within 4 tiles.", "warn")
		return false
	if not Path.los_clear(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy):
		LOG.log_line("Throw failed: no clear throwing line.", "warn")
		return false
	bag_take_one(h, it)
	var tgt: Variant = WORLD.ent_any_at(wx, wy)
	if tgt != null:
		var dm := maxi(1, int(it.get(&"dmg", 1)))
		tgt[&"hp"] = int(tgt[&"hp"]) - dm
		tgt[&"mark"] = 8
		Combat.taunt_set(tgt, "player", int(h[&"id"]))
		if WORLD.npc_at(int(tgt[&"x"]), int(tgt[&"y"])) == tgt:
			Combat.npc_player_aggro(tgt)
		LOG.log_line("Item thrown: " + str(it[&"name"]) + " hits " + str(tgt[&"name"]) + " for " + str(dm) + " damage.", "good")
		Combat.ent_slain(tgt, "player")
	else:
		if str(it.get(&"kind", "")) != "use":
			WORLD.world[&"ground"].append({"kind": "item", "x": wx, "y": wy, "it": it})
		LOG.log_line("Item thrown: " + str(it[&"name"]) + " lands on the ground.")
	Turn.end_turn()
	return true

static func throw_gold(amount: int, wx: int, wy: int) -> bool:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return false
	var h = STATE.hero()
	var n: int = clampi(int(round(float(amount))), 0, int(h[&"gold"]))
	if n <= 0:
		LOG.log_line("Throw failed: not enough gold.", "warn")
		return false
	var dv := Rng.dist(wx, wy, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
	if dv < 1 or dv > 4:
		LOG.log_line("Throw failed: pick a tile within 4 tiles.", "warn")
		return false
	if not Path.los_clear(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy):
		LOG.log_line("Throw failed: no clear throwing line.", "warn")
		return false
	h[&"gold"] = int(h[&"gold"]) - n
	var tgt: Variant = WORLD.mob_at(wx, wy)
	if tgt != null:
		var dm := maxi(1, int(round(float(n) / 40.0)))
		tgt[&"hp"] = int(tgt[&"hp"]) - dm
		tgt[&"mark"] = 8
		LOG.log_line("Gold thrown: " + str(n) + " coins hit " + str(tgt[&"name"]) + " for " + str(dm) + " damage.", "good")
		if int(tgt[&"hp"]) <= 0:
			Combat.mob_die(tgt, "")
		WORLD.world[&"ground"].append({"kind": "gold", "x": wx, "y": wy, "n": n})
	else:
		WORLD.world[&"ground"].append({"kind": "gold", "x": wx, "y": wy, "n": n})
		LOG.log_line("Gold thrown: " + str(n) + " coins scatter on the ground.")
	Turn.end_turn()
	return true
