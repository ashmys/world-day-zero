class_name Hero
extends RefCounted

static func age_band(age) -> Dictionary:
	var val := 28
	if age != null:
		val = int(str(age))
	if val < 18 or val > 90:
		val = 28
	for b in DATA.classes["age_bands"]:
		if val >= int(b["min"]) and val <= int(b["max"]):
			return b
	return DATA.classes["age_bands"][1]

static func class_def(id: String) -> Variant:
	for c in DATA.classes["classes"]:
		if c["id"] == id:
			return c
	return null

static func origin_def(id: String) -> Variant:
	for o in DATA.classes["origins"]:
		if o["id"] == id:
			return o
	return null

static func race_def(id: String) -> Variant:
	for r in DATA.names["races"]:
		if r["id"] == id:
			return r
	return DATA.names["races"][0]

static func create_base_stats(ex: Dictionary) -> Dictionary:
	var out := {"str": 5, "agi": 5, "int": 5, "vit": 5, "luk": 5}
	var r = race_def(str(ex.get("race", "human")))
	var c = class_def(str(ex.get("cls", "sword")))
	if c == null:
		c = DATA.classes["classes"][0]
	var o = origin_def(str(ex.get("org", "reborn")))
	if o == null:
		o = DATA.classes["origins"][0]
	var b: Array = DATA.tree["bodies"]
	var body_idx: int = int(ex.get("body", 1))
	var bd: Dictionary = b[1]
	if body_idx >= 0 and body_idx < b.size():
		bd = b[body_idx]
	var band := age_band(ex.get("age", 28))
	var lists: Array = [r.get("mods", {}), c.get("mods", {}), o.get("mods", {}), bd.get("mods", {}), band.get("mods", {}), DATA.classes["sex_mods"].get(str(ex.get("sex", "male")), {})]
	for mm in lists:
		if mm == null:
			continue
		for key in mm.keys():
			if not out.has(key):
				continue
			out[key] = int(out[key]) + int(mm[key])
	return out

static func body_row(h: Dictionary) -> Dictionary:
	var b: Array = DATA.tree["bodies"]
	var idx: int = int(h.get("body", 1))
	if idx < 0 or idx >= b.size():
		idx = 1
	return b[idx]

static func body_kg(h: Dictionary) -> int:
	return int(body_row(h).get("kg", 74))

static func hero_arms(h: Dictionary) -> int:
	var b := body_row(h)
	return int(b.get("arms", 2))

static func tree_rank(h: Dictionary, id: String) -> int:
	if not h.has("tree"):
		return 0
	return int(h["tree"].get(id, 0))

static func passive_fx_for(h: Dictionary) -> Dictionary:
	var out := {"hp": 0, "mp": 0, "crit": 0, "dodge": 0, "def": 0, "atk": 0, "hp_mul": 1.0, "mp_mul": 1.0, "atk_mul": 1.0, "stam_mul": 1.0}
	var ids := []
	if h.get("job", "") != "" and DATA.jobs.has(h["job"]):
		var sk: Variant = DATA.jobs[h["job"]].get("skill", null)
		if sk != null:
			ids.append(str(sk["id"]))
	for pid in h.get("extra_passives", []):
		ids.append(pid)
	for pid in ids:
		var f: Dictionary = Skills.PASSIVE_FX.get(pid, {})
		for key in f.keys():
			if key.ends_with("_mul"):
				out[key] = float(out[key]) * float(f[key])
			else:
				out[key] = int(out[key]) + int(f[key])
	for nid in h.get("neg_skills", []):
		var nf: Dictionary = Skills.NEG_FX.get(nid, {})
		for key in nf.keys():
			if str(key).ends_with("_mul"):
				out[key] = float(out[key]) * float(nf[key])
			else:
				out[key] = int(out[key]) + int(nf[key])
	return out

static func gear_cond_mul(it) -> float:
	return Items.gear_cond_mul(it)

static var _derived_cache: Dictionary = {}
static var _derived_turn: int = -1
static var _derived_sig: int = -1
static var _derived_ref: Variant = null

static func derived_dirty() -> void:
	_derived_turn = -1

static func calc_derived(h: Dictionary) -> Dictionary:
	var turn := -1
	if STATE.state != null:
		turn = int(STATE.state[&"turn"])
	var sig := (h["gear"] as Dictionary).size() * 131 + (h["bag"] as Array).size() * 17
	sig += int(h["lvl"]) + int(h.get("comps", 0)) * 7 + int(h.get("skill_pts", 0)) * 3
	if turn == _derived_turn and sig == _derived_sig and is_same(_derived_ref, h) and not _derived_cache.is_empty():
		return _derived_cache
	var str_v: int = int(h["stats"]["str"])
	var agi: int = int(h["stats"]["agi"])
	var int_v: int = int(h["stats"]["int"])
	var vit: int = int(h["stats"]["vit"])
	var def: int = int(h.get("def_base", 0))
	for key in DATA.GEAR_SLOTS:
		var it: Variant = h["gear"].get(key, null)
		if it == null:
			continue
		var cond_mul := gear_cond_mul(it)
		if it.get("atk", 0):
			str_v += int(round(float(it["atk"]) * cond_mul))
		if it.get("def", 0):
			def += int(round(float(it["def"]) * cond_mul))
		if it.has("mods") and cond_mul >= 1.0:
			for mk in it["mods"].keys():
				if mk == "str":
					str_v += int(it["mods"][mk])
				elif mk == "agi":
					agi += int(it["mods"][mk])
				elif mk == "int":
					int_v += int(it["mods"][mk])
				elif mk == "vit":
					vit += int(it["mods"][mk])
	var comps := int(h.get("comps", 0))
	if comps > 0:
		str_v += comps
		vit += comps
	def += 2 * tree_rank(h, "wall1") + 2 * tree_rank(h, "wall2")
	str_v += 2 * tree_rank(h, "edge2")
	var pass_fx := passive_fx_for(h)
	def += int(pass_fx["def"])
	var atk := int(round((float(str_v) * 1.6 + float(agi) * 0.4 + float(pass_fx["atk"])) * float(pass_fx["atk_mul"])))
	var hp_max := int(round(((18.0 + float(vit) * 6.0) * float(h.get("hp_mul", 1.0)) + float(pass_fx["hp"])) * float(pass_fx["hp_mul"])))
	var mp_max := int(round((8.0 + float(int_v) * 4.0 + 4.0 * tree_rank(h, "font1") + 6.0 * tree_rank(h, "font2") + float(pass_fx["mp"])) * float(pass_fx["mp_mul"])))
	var stam_max := int(round((40.0 + float(vit) * 3.0 + 10.0 * tree_rank(h, "lungs1")) * float(pass_fx["stam_mul"])))
	var crit := int(round(10.0 + float(agi) * 1.5 + float(h["stats"].get("luk", 5)) * 0.5 + float(h.get("crit_bonus", 0)) + tree_rank(h, "edge1") * 6.0 + float(pass_fx["crit"]) * 2.0))
	var dodge := int(round(8.0 + float(agi) * 1.5 + float(pass_fx["dodge"]) * 2.0))
	var speed := int(round(100.0 + (float(agi) - 5.0) * 2.5))
	var xp_need := 24 + int(h.get("lvl", 1)) * 18
	var out := {"atk": atk, "def": def, "hp_max": hp_max, "mp_max": mp_max, "stam_max": stam_max,
		"crit": crit, "dodge": dodge, "speed": speed, "xp_need": xp_need,
		"str": str_v, "agi": agi, "int": int_v, "vit": vit}
	_derived_cache = out
	_derived_turn = turn
	_derived_sig = sig
	_derived_ref = h
	return out

static func ent_crit_rating(ent) -> int:
	if ent == null:
		return 10
	if ent is Dictionary and (ent.has("pos") or is_same(ent, STATE.hero())):
		return int(calc_derived(ent)["crit"])
	var danger := int(ent.get("danger", 1))
	var val := 8.0 + float(danger) * 2.5
	if ent.get("boss", false):
		val += 10.0
	if ent.has("lvl"):
		val += minf(20.0, float(ent["lvl"]) * 0.5)
	return int(round(val))

static func ent_dodge_rating(ent) -> int:
	if ent == null:
		return 8
	if ent is Dictionary and (ent.has("pos") or is_same(ent, STATE.hero())):
		return int(calc_derived(ent)["dodge"])
	var danger := int(ent.get("danger", 1))
	var val := 6.0 + float(danger) * 2.0
	if ent.get("boss", false):
		val += 8.0
	if ent.get("prey", 0):
		val += 6.0
	return int(round(val))

static func crit_chance_of(att_rating: int, def_rating: int) -> float:
	return clampf(8.0 + (float(att_rating) - float(def_rating)) * 0.6, 4.0, 75.0)

static func dodge_chance_of(def_rating: int, att_rating: int) -> float:
	return clampf(6.0 + (float(def_rating) - float(att_rating)) * 0.4, 2.0, 60.0)

static func pack_carry_kg(h: Dictionary) -> int:
	var it: Variant = h["gear"].get("back", null)
	if it == null or not it.has("pack_w"):
		return 0
	return int(it["pack_w"])

static func carry_caps(h: Dictionary) -> Dictionary:
	var derived := calc_derived(h)
	var kg := body_kg(h)
	var w := float(kg) * 0.25 * (1.0 + float(derived["str"]) * 0.02) * (1.0 + tree_rank(h, "haul1") * 0.15) + float(pack_carry_kg(h))
	var pack_mul := 1.0
	if h.get("buff", {}).has("pack"):
		pack_mul = 1.25
	w = w * (1.0 + tree_rank(h, "pack1") * 0.08) * pack_mul
	return {"w": snappedf(w, 0.1), "w_over": snappedf(w * 2.0, 0.1), "bw": kg, "pack": pack_carry_kg(h)}

static func ent_body_kg(ent: Dictionary) -> int:
	if ent.has("bw"):
		return int(ent["bw"])
	var base := 40.0
	if ent.has("hp_max"):
		base = clampf(24.0 + sqrt(maxf(1.0, float(ent["hp_max"]))) * 7.0, 18.0, 140.0)
	ent["bw"] = int(round(base))
	return int(ent["bw"])

static func perk_list() -> Dictionary:
	var list := {}
	for id in Ach.earned.keys():
		var d: Variant = null
		for a in DATA.achs:
			if a["id"] == id:
				d = a
				break
		if d != null and d.has("perk"):
			for key in d["perk"].keys():
				list[key] = int(list.get(key, 0)) + int(d["perk"][key])
	return list

static func gen_hero(okey: String, cls_id: String, race_id: String, ex: Dictionary = {}) -> Dictionary:
	if ex == null:
		ex = {}
	var o = origin_def(okey)
	if o == null:
		o = DATA.classes["origins"][0]
	var c = class_def(cls_id)
	if c == null:
		c = DATA.classes["classes"][0]
	var r = race_def(race_id)
	var base := create_base_stats({"sex": ex.get("sex", "male"), "body": ex.get("body", 1), "age": ex.get("age", 28), "cls": c["id"], "race": r["id"], "org": o["id"]})
	var h: Dictionary = {
		"id": STATE.uid(), "lvl": 1, "xp": 0, "gold": 25, "karma": 0, "fame": 0,
		"fame_bonus": 0, "xp_mul": 1.0, "hp_mul": 1.0, "crit_bonus": 0, "def_base": 0,
		"name": str(ex.get("name", "")).strip_edges(),
		"race": r["id"], "cls": c["id"], "origin": o["id"],
		"icon": str(ex.get("icon", c.get("icon", "comp"))),
		"stats": Rng.clone(base), "stats_base": Rng.clone(base), "stats_add": {},
		"gear": {}, "bag": [], "skill_ids": [], "skill_pts": 0, "attr_spent": 0,
		"extra_passives": [], "neg_skills": [], "tree": {}, "buff": {}, "poison": null,
		"comps": 0, "pos": {"x": 0, "y": 0, "z": 0}, "hp": 1, "mp": 1, "stam": 1,
		"feed": 92.0, "hydr": 88.0, "torch_on": 0,
	}
	if h["name"] == "":
		h["name"] = STATE.gen_name()
	var body_val: int = int(ex.get("body", 1))
	if body_val < 0 or body_val > 2:
		body_val = 1
	var sex_val := "female"
	if ex.get("sex", "") == "male" or ex.get("sex", "") == "female":
		sex_val = ex["sex"]
	elif Rng.hash_str("sx" + str(h["id"])) % 2 == 0:
		sex_val = "male"
	h["sex"] = sex_val
	h["body"] = body_val
	for mm in [r.get("mods", {}), c.get("mods", {}), o.get("mods", {})]:
		for key in mm.keys():
			if key == "def":
				h["def_base"] = int(h["def_base"]) + int(mm[key])
	var pts: Dictionary = ex.get("pts", {})
	for s2 in pts.keys():
		if not h["stats"].has(s2):
			continue
		h["stats"][s2] = int(h["stats"][s2]) + int(pts[s2])
		h["stats_add"][s2] = int(h["stats_add"].get(s2, 0)) + int(pts[s2])
	var fx: Dictionary = o.get("fx", {})
	if fx.has("xp"):
		h["xp_mul"] = float(fx["xp"])
	if fx.has("fame"):
		h["fame_bonus"] = int(fx["fame"])
	if fx.has("gold"):
		h["gold"] = int(h["gold"]) + int(fx["gold"])
	if fx.has("crit"):
		h["crit_bonus"] = int(h["crit_bonus"]) + int(fx["crit"])
	if fx.has("hp_mul"):
		h["hp_mul"] = float(fx["hp_mul"])
	if fx.has("known"):
		STATE.state["known"] = 1
	if fx.has("act") and int(fx["act"]) > int(STATE.state["act"]):
		STATE.state["act"] = int(fx["act"])
	var age_val := int(str(ex.get("age", "28")))
	if age_val < 18 or age_val > 90:
		age_val = 28
	h["age"] = age_val
	var job := str(ex.get("job", ""))
	if DATA.jobs.has(job):
		h["job"] = job
	else:
		h["job"] = c["id"]
	h["lifespan"] = 90 + Rng.hash_str("lf" + str(h["id"])) % 21
	var pk := perk_list()
	if pk.has("vit"):
		h["stats"]["vit"] = int(h["stats"]["vit"]) + int(pk["vit"])
	if pk.has("luk"):
		h["stats"]["luk"] = int(h["stats"]["luk"]) + int(pk["luk"])
	if pk.has("gold"):
		h["gold"] = int(h["gold"]) + int(pk["gold"])
	for sk in c["skills"]:
		h["skill_ids"].append(sk["id"])
	for sid in ex.get("skills", []):
		var sd = Skills.start_skill_def(sid)
		if sd == null:
			continue
		if sd["kind"] == "active":
			if not h["skill_ids"].has(sid):
				h["skill_ids"].append(sid)
		elif sd["kind"] == "passive":
			if not h["extra_passives"].has(sid):
				h["extra_passives"].append(sid)
		else:
			if not h["neg_skills"].has(sid):
				h["neg_skills"].append(sid)
			if int(sd.get("cost", 0)) < 0:
				h["skill_pts"] = int(h["skill_pts"]) - int(sd["cost"])
	if pk.has("skill"):
		var others := []
		for cc in DATA.classes["classes"]:
			if cc["id"] != c["id"] and int(cc.get("hero", 0)) == 1:
				others.append(cc)
		if not others.is_empty():
			var os: Array = STATE.rng.pick(others)["skills"]
			if not os.is_empty():
				var extra: String = STATE.rng.pick(os)["id"]
				if not h["skill_ids"].has(extra):
					h["skill_ids"].append(extra)
	var tier := 1
	if pk.has("gear"):
		tier = 2
	var w := Items.gen_item(tier, "weapon")
	if Items.item_tool(w) != "":
		var nt_pool := []
		for nm in DATA.items["base"]["weapon"]:
			if Items.item_tool({"name": nm}) == "":
				nt_pool.append(nm)
		var w_name: String = nt_pool[Rng.hash_str("starter" + str(w["id"])) % nt_pool.size()]
		w = {
			"id": STATE.uid(), "kind": "weapon", "slot": "hand", "name": w_name,
			"tier": tier, "rar": w.get("rar", 1),
			"atk": maxi(2, int(round(1.0 + tier * 1.3 + float(w.get("rar", 1)) * 0.8))),
			"price": 12 + tier * 8,
		}
		Items.item_mass(w)
	h["gear"]["hand_r"] = w
	h["bag"].append(Items.gen_item(1, "use"))
	h["bag"].append(Items.gen_item(1, "use"))
	if pk.has("potion"):
		h["bag"].append(Items.gen_item(1, "use"))
	if ex.has("pts_left"):
		var pts_left := int(str(ex["pts_left"]))
		if pts_left > 0:
			h["stat_pts"] = int(h.get("stat_pts", 0)) + pts_left
	var derived := calc_derived(h)
	h["hp"] = int(derived["hp_max"])
	h["mp"] = int(derived["mp_max"])
	h["stam"] = int(derived["stam_max"])
	return h

static func equip_item(h: Dictionary, it: Dictionary, slot: String = "", silent: bool = false) -> bool:
	var s := slot
	if s == "":
		s = Items.item_slot(it)
	if s == "hand":
		if h["gear"].get("hand_r", null) == null:
			s = "hand_r"
		else:
			s = "hand_l"
		if h["gear"].get("hand_r", null) == null:
			s = "hand_r"
		elif h["gear"].get("hand_l", null) == null:
			s = "hand_l"
		else:
			if h["gear"].get("hand_b1", null) == null:
				s = "hand_b1"
			else:
				s = "hand_b2"
	if s == "leg":
		if h["gear"].get("leg_l", null) == null:
			s = "leg_l"
		else:
			s = "leg_r"
	if not Items.slot_fits(it, s):
		return false
	var prev: Variant = h["gear"].get(s, null)
	h["bag"].erase(it)
	h["gear"][s] = it
	if prev != null:
		Items.bag_add(h, prev)
	if not silent:
		LOG.log_line("You equip " + str(it["name"]) + ".", "")
	STATE.state_changed.emit()
	return true

static func unequip(h: Dictionary, slot: String) -> bool:
	var it: Variant = h["gear"].get(slot, null)
	if it == null:
		return false
	h["gear"][slot] = null
	h["gear"].erase(slot)
	Items.bag_add(h, it)
	LOG.log_line("You stow " + str(it["name"]) + ".", "")
	STATE.state_changed.emit()
	return true

static func ranged_weapon_of(h: Dictionary) -> Variant:
	var w: Variant = h["gear"].get("hand_r", null)
	if w != null and w.has("range"):
		return w
	w = h["gear"].get("hand_l", null)
	if w != null and w.has("range"):
		return w
	return null

static func melee_weapon_of(h: Dictionary) -> Variant:
	var it: Variant = h["gear"].get("hand_r", null)
	if it != null and str(it.get("kind", "")) == "weapon" and not it.has("range"):
		return it
	it = h["gear"].get("hand_l", null)
	if it != null and str(it.get("kind", "")) == "weapon" and not it.has("range"):
		return it
	return null

static func weapon_kind_of(h: Dictionary) -> String:
	var it: Variant = h["gear"].get("hand_r", null)
	if it == null:
		it = h["gear"].get("hand_l", null)
	if it == null:
		return "fist"
	var nm := str(it.get("name", ""))
	for pair in [["sword|blade|dagger|gauntlet", "sword"], ["axe", "axe"], ["spear", "spear"], ["staff", "staff"], ["bow|sling", "bow"], ["pickaxe", "pick"], ["shovel", "shovel"]]:
		var re := RegEx.new()
		re.compile(pair[0])
		if re.search(nm):
			return pair[1]
	return "sword"
