class_name Ents
extends RefCounted

const STOCK_RESTOCK: Dictionary = {1: 180, 2: 420, 3: 900, 4: 1800}
const JOB_STOCKS: Dictionary = {
	"farmer": [["use", "ration", 2, 1], ["use", "water flask", 2, 1], ["use", "berry pouch", 3, 1]],
	"hunter": [["use", "dried meat", 2, 1], ["ammo", "arrow", 6, 1]],
	"scholar": [["use", "spirit tea", 1, 2], ["use", "mana tonic", 1, 3]],
	"healer": [["use", "herb salve", 2, 2], ["use", "antidote", 1, 2]],
	"merchant": [["use", "water flask", 4, 1], ["use", "ration", 6, 1], ["use", "torch", 2, 1], ["pack", 1, 1]],
	"servant": [["use", "water flask", 2, 1], ["use", "berry pouch", 2, 1]],
	"smith": [["mat", "wood", 4, 1], ["mat", "stone block", 3, 1], ["wpn", 1, 1], ["wpn", 1, 2], ["wpn", 2, 2], ["wpn", 2, 3], ["wpn", 3, 3], ["arm", 1, 1], ["arm", 1, 2], ["arm", 2, 2], ["arm", 2, 3], ["arm", 3, 3], ["ammo", "arrow", 8, 1]],
	"guard": [["use", "ration", 1, 1], ["use", "water flask", 1, 1]],
	"monarch": [["use", "cider flask", 1, 2], ["use", "spirit tea", 1, 2]],
	"priest": [["use", "cider flask", 1, 2], ["use", "antidote", 1, 2]],
	"elder": [["use", "spirit tea", 1, 2], ["use", "lucky coin", 1, 4]],
	"_any": [["use", "berry pouch", 2, 1], ["use", "water flask", 1, 1]],
}
const FOOD_MARKET_ROWS: Array = [["ration", 1.2, 6], ["water flask", 0.5, 4]]
const FOOD_MARKET_CAP: int = 48
const TOWN_WAGE_CAP: int = 400

static func gen_mob(danger: int, boss: bool, name_override: String = "") -> Dictionary:
	danger = clampi(int(round(float(danger))), 1, 20)
	var dial := 1.0
	if STATE.state != null:
		dial = STATE.eff_mob()
	var flav := "fan"
	if STATE.state != null:
		flav = STATE.flavor_key()
	var name := name_override
	if name == "":
		name = STATE.rng.pick(DATA.mobs[&"species"][flav])
	var bp = DATA.bp_get("mob", name)
	if bp == null:
		var ranged_new: int = 0
		if DATA.mobs[&"ranged"].has(name):
			ranged_new = 3
		var loot_ammo := 0
		if ranged_new > 0:
			loot_ammo = 1
		DATA.bp_def("mob", name, {
			"icon": DATA.mob_icon_for(name), "fac": DATA.mob_fac_for(name), "ranged": ranged_new,
			"comps": {"sight": 6, "stun": 0, "calm": 0, "mark": 0, "inv": []},
			"loot": {"food": 0.4, "ammo": loot_ammo, "trinket": 0.22},
		})
		bp = DATA.bp_get("mob", name)
	var sc := DATA.mob_scale(danger, boss, dial)
	var ti := clampi(int(float(danger) / 2.5) + int(sc[&"title_bonus"]), 0, DATA.mobs[&"titles"].size() - 1)
	var title_prefix: String = DATA.mobs[&"titles"][ti]
	if not name_override.is_empty():
		title_prefix = ""
	elif not boss and STATE.rng.chance(0.05):
		title_prefix = STATE.rng.pick(DATA.mobs[&"rare_titles"])
	var personal := ""
	if name_override.is_empty() and not boss and STATE.rng.chance(0.03):
		var npool: Dictionary = DATA.names[&"names"].get(flav, DATA.names[&"names"][&"fan"])
		if npool[&"epi"].size() > 0:
			personal = " called " + STATE.rng.pick(npool[&"first"])
	var hp: int = int(sc[&"hp"])
	var atk: int = int(sc[&"atk"])
	var gold: int = STATE.rng.roll(2, 6) + int(float(danger) * 3.0 * float(sc[&"gold_mul"]))
	var range_v: int = int(bp.get(&"ranged", 0))
	var ranged: bool = range_v > 0
	var sex := "male"
	if STATE.rng.chance(0.5):
		sex = "female"
	var ammo_start := 0
	if ranged:
		ammo_start = STATE.rng.roll(6, 14)
	var m: Dictionary = DATA.bp_spawn("mob", bp[&"id"], {
		"id": STATE.uid(), "x": 0, "y": 0,
		"name": title_prefix + name + personal,
		"fac": bp[&"fac"],
		"sex": sex,
		"hp": hp, "hp_max": hp, "atk": atk, "def": int(sc[&"def"]), "xp": int(sc[&"xp"]),
		"gold": gold, "danger": danger, "range": range_v,
		"ammo": ammo_start,
		"boss": boss, "icon": bp[&"icon"],
		"age": 2 + Rng.hash_str("am" + str(STATE.uid())) % 38,
		"lifespan": 70 + Rng.hash_str("lf" + str(STATE.uid())) % 31,
	})
	m[&"comps"] = {"sight": 6, "stun": 0, "calm": 0, "mark": 0, "inv": []}
	m[&"mark"] = 0
	m[&"stun"] = 0
	m[&"calm"] = 0
	m[&"sight"] = 6
	m[&"inv"] = []
	if STATE.rng.chance(float(bp[&"loot"][&"food"])):
		m[&"inv"].append(Items.gen_food_item(STATE.rng.pick(["g", "f", "m"])))
	if ranged:
		m[&"inv"].append(Items.gen_ammo("arrow", STATE.rng.roll(4, 10)))
	if STATE.rng.chance(float(bp[&"loot"][&"trinket"])) and str(m[&"fac"]) != "beast":
		m[&"inv"].append(Items.gen_item(1, "trinket"))
	if str(m[&"fac"]) == "beast":
		m[&"gold"] = 0
		m[&"spd"] = STATE.rng.roll(8, 13)
	else:
		m[&"spd"] = STATE.rng.roll(9, 12)
		var held := Items.gen_item(maxi(1, int(round(float(danger) * 0.6))), "weapon")
		m[&"gear"] = {"hand_r": held}
		if ranged:
			held[&"atk"] = maxi(2, int(round(float(held.get(&"atk", 2)) * 0.7)))
		else:
			m[&"atk"] += maxi(1, int(round(float(held.get(&"atk", 2)) * 0.4)))
	ent_job_init(m)
	return m

static func gen_npc(role: String, wx: int, wy: int) -> Dictionary:
	var act := 1
	if STATE.state != null:
		act = int(STATE.state[&"act"])
	var bp = DATA.bp_get("npc", role)
	if bp == null:
		bp = DATA.bp_get("npc", "villager")
	var ent_name := STATE.gen_name()
	var sex := "male"
	if STATE.rng.chance(0.5):
		sex = "female"
	var n: Dictionary = DATA.bp_spawn("npc", bp[&"id"], {
		"id": STATE.uid(), "role": role, "fac": "town", "x": wx, "y": wy,
		"name": ent_name, "sex": sex,
		"act": act,
		"age": 18 + Rng.hash_str("an" + str(STATE.uid())) % 50,
		"lifespan": 70 + Rng.hash_str("lf" + str(STATE.uid())) % 31,
	})
	n[&"inv"] = []
	n[&"mood"] = STATE.rng.roll(30, 90)
	if role == "heal":
		n[&"price"] = 10 + 5 * act
	if role == "priest":
		n[&"price"] = 8 + 4 * act
	if role == "comp":
		n[&"bond"] = 0
		n[&"cls"] = STATE.rng.pick(hero_class_ids())
		n[&"secret"] = STATE.rng.pick([
			"fled an arranged marriage", "owes a debt to a crime syndicate",
			"is the last of a fallen house", "hears a second voice in their head",
			"is hunting their own teacher", "carries a letter they dare not open",
		])
	if role == "smith":
		n[&"stock"] = []
	if role == "king":
		n[&"hp"] = 40 + 6 * act
		n[&"atk"] = 6 + 2 * act
	if role == "queen":
		n[&"hp"] = 34 + 5 * act
		n[&"atk"] = 5 + 2 * act
	if role == "captain":
		n[&"hp"] = 30 + 5 * act
		n[&"atk"] = 7 + 2 * act
	npc_stat_fill(n, bp)
	if not n.has(&"gold"):
		n[&"gold"] = 14 + Rng.hash_str("gd" + str(n[&"id"])) % 110
	ent_job_init(n)
	npc_stock_fill(n)
	return n

static func hero_class_ids() -> Array:
	var out := []
	for c in DATA.classes[&"classes"]:
		if int(c.get(&"hero", 0)) == 1:
			out.append(c[&"id"])
	return out

static func gen_npc_wander(role: String, wx: int, wy: int) -> Dictionary:
	var dg := WORLD.danger_at(wx, wy)
	var s := 1.0 + float(dg) * 0.3
	var bp = DATA.bp_get("npc", role)
	if bp == null:
		bp = DATA.bp_get("npc", "traveler")
	var st: Dictionary = bp[&"stats"]
	var ent_name := STATE.gen_name()
	var sex := "male"
	if STATE.rng.chance(0.5):
		sex = "female"
	var ammo_start := 0
	if int(st[&"ammo"]) > 0:
		ammo_start = STATE.rng.roll(int(st[&"ammo"]), int(st[&"ammo"]) + 5)
	var n: Dictionary = DATA.bp_spawn("npc", bp[&"id"], {
		"id": STATE.uid(), "role": role, "fac": bp[&"fac"], "wander": 1, "x": wx, "y": wy,
		"name": ent_name, "sex": sex,
		"hp": int(round(float(st[&"hp"]) * s)), "atk": int(round(float(st[&"atk"]) * s)),
		"def": int(st[&"def"]), "sight": int(st[&"sight"]), "range": int(st[&"range"]),
		"ammo": ammo_start,
	})
	if bp.has(&"ranged_chance") and STATE.rng.chance(float(bp[&"ranged_chance"])):
		n[&"range"] = 3
		n[&"ammo"] = STATE.rng.roll(4, 8)
	if int(n[&"range"]) > 0:
		n[&"inv"] = [Items.gen_ammo("arrow", int(n[&"ammo"]))]
	else:
		n[&"inv"] = []
	if STATE.rng.chance(0.4):
		n[&"inv"].append(Items.gen_food_item(STATE.rng.pick(["g", "f", "m"])))
	n[&"hp_max"] = n[&"hp"]
	if not n.has(&"gold"):
		n[&"gold"] = 12 + Rng.hash_str("gw" + str(n[&"id"])) % 90
	n[&"age"] = 18 + Rng.hash_str("aw" + str(n[&"id"])) % 50
	n[&"lifespan"] = 70 + Rng.hash_str("lf" + str(n[&"id"])) % 31
	ent_job_init(n)
	npc_stock_fill(n)
	return n

static func npc_stat_fill(n: Dictionary, bp) -> void:
	var st: Dictionary = bp.get(&"stats", {})
	if st.is_empty():
		return
	var act_v: int = int(n.get(&"act", 1))
	if not n.has(&"hp"):
		n[&"hp"] = int(round(float(st[&"hp"]) + (act_v - 1) * 2))
	if not n.has(&"atk"):
		n[&"atk"] = int(round((float(st.get(&"atk", 1))) + (act_v - 1) * 0.5))
	if not n.has(&"def"):
		n[&"def"] = int(st.get(&"def", 0))
	if not n.has(&"sight"):
		n[&"sight"] = int(st.get(&"sight", 5))
	n[&"hp_max"] = n[&"hp"]

static func ent_job_init(ent: Dictionary) -> String:
	if ent.has(&"job") and str(ent[&"job"]) != "":
		return str(ent[&"job"])
	var pool: Array = []
	if ent.has(&"role") and DATA.classes[&"role_jobs"].has(ent[&"role"]):
		pool = DATA.classes[&"role_jobs"][ent[&"role"]]
	if pool.is_empty() and ent.get(&"prey", 0):
		pool = [&"grazer"]
	if pool.is_empty() and ent.get(&"boss", false):
		pool = [&"brute"]
	if pool.is_empty() and DATA.classes[&"fac_jobs"].has(str(ent.get(&"fac", ""))):
		pool = DATA.classes[&"fac_jobs"][ent[&"fac"]]
	if pool.is_empty():
		pool = ["farmer", "scholar", "hunter", "servant"]
	ent[&"job"] = pool[Rng.hash_str("jb" + str(ent[&"id"])) % pool.size()]
	job_stats_apply(ent)
	ent_skill_roll(ent)
	return str(ent[&"job"])

static func job_of(ent: Dictionary) -> String:
	return ent_job_init(ent)

static func job_stats_apply(ent: Dictionary) -> void:
	if ent.get(&"job_done", 0) or not ent.has(&"job"):
		return
	var jd: Variant = DATA.jobs.get(ent[&"job"], null)
	if jd == null:
		return
	var stats: Dictionary = jd.get(&"stats", {})
	if int(stats.get(&"hp", 0)) != 0 and ent.has(&"hp_max"):
		ent[&"hp_max"] = int(ent[&"hp_max"]) + int(stats[&"hp"])
		if ent.has(&"hp"):
			ent[&"hp"] = mini(int(ent[&"hp_max"]), int(ent[&"hp"]) + int(stats[&"hp"]))
	if int(stats.get(&"atk", 0)) != 0 and ent.has(&"atk"):
		ent[&"atk"] = int(ent[&"atk"]) + int(stats[&"atk"])
	if int(stats.get(&"def", 0)) != 0 and ent.has(&"def"):
		ent[&"def"] = int(ent[&"def"]) + int(stats[&"def"])
	ent[&"job_done"] = 1

static func job_flat(ent, key: String) -> int:
	if ent == null or not (ent is Dictionary):
		return 0
	var jd: Variant = DATA.jobs.get(job_of(ent), null)
	if jd == null:
		return 0
	return int(jd.get(&"stats", {}).get(key, 0))

static func job_skill_id(ent) -> String:
	if ent == null or not (ent is Dictionary):
		return ""
	var jd: Variant = DATA.jobs.get(job_of(ent), null)
	if jd == null:
		return ""
	var sk: Variant = jd.get(&"skill", null)
	if sk == null:
		return ""
	return str(sk.get(&"id", ""))

static func job_turn_heal(ent: Dictionary) -> void:
	var sid := job_skill_id(ent)
	if sid != "knit" and sid != "bless":
		return
	if ent.has(&"hp") and ent.has(&"hp_max") and int(ent[&"hp"]) < int(ent[&"hp_max"]):
		ent[&"hp"] = mini(int(ent[&"hp_max"]), int(ent[&"hp"]) + 1)

static func job_pack_bonus(ent: Dictionary) -> int:
	if job_skill_id(ent) != "pack":
		return 0
	var near := 0
	for m in WORLD.world[&"mobs"]:
		if is_same(m, ent) or int(m[&"hp"]) <= 0 or str(m[&"fac"]) != str(ent[&"fac"]):
			continue
		if Rng.dist(int(m[&"x"]), int(m[&"y"]), int(ent[&"x"]), int(ent[&"y"])) <= 4:
			near += 1
	return mini(3, near)

static func job_open_bonus(ent: Dictionary) -> float:
	if STATE.state != null and int(STATE.state[&"turn"]) - int(ent.get(&"job_hit_t", -9999)) < 40:
		return 1.0
	return 1.4

static func ent_skill_roll(ent: Dictionary) -> void:
	if ent.get(&"skills_rolled", 0):
		return
	ent[&"skills_rolled"] = 1
	if ent.get(&"prey", 0):
		return
	var danger_v: int = int(ent.get(&"danger", 0))
	if danger_v == 0 and ent.has(&"x"):
		danger_v = WORLD.danger_at(int(ent[&"x"]), int(ent[&"y"]))
	danger_v = clampi(danger_v, 0, 20)
	var hv := Rng.hash_str("sk" + str(ent[&"id"])) % 100
	var neg_cut := 8
	var pos_cut := 20
	if danger_v >= 8:
		neg_cut = 34
		pos_cut = 52
	elif danger_v >= 5:
		neg_cut = 24
		pos_cut = 38
	if hv < neg_cut:
		var neg_ids := ["frail", "anemic", "clumsy", "coward", "winded", "cursed"]
		var pick_id: String = neg_ids[Rng.hash_str("ng" + str(ent[&"id"])) % neg_ids.size()]
		ent[&"neg_skills"] = [pick_id]
		var tmp_f: Dictionary = Skills.NEG_FX.get(pick_id, {})
		if tmp_f.has(&"hp_mul") and ent.has(&"hp_max"):
			ent[&"hp_max"] = maxi(2, int(round(float(ent[&"hp_max"]) * float(tmp_f[&"hp_mul"]))))
			if ent.has(&"hp"):
				ent[&"hp"] = mini(int(ent[&"hp_max"]), int(ent[&"hp"]))
		if tmp_f.has(&"atk_mul") and ent.has(&"atk"):
			ent[&"atk"] = maxi(1, int(round(float(ent[&"atk"]) * float(tmp_f[&"atk_mul"]))))
		return
	if hv < pos_cut:
		if ent.has(&"hp_max"):
			ent[&"hp_max"] = int(ent[&"hp_max"]) + 3
			if ent.has(&"hp"):
				ent[&"hp"] = mini(int(ent[&"hp_max"]), int(ent[&"hp"]) + 3)
			return
		if ent.has(&"atk"):
			ent[&"atk"] = int(ent[&"atk"]) + 1
			return
		if ent.has(&"def"):
			ent[&"def"] = int(ent[&"def"]) + 1

static func npc_gold_boost(n: Dictionary) -> void:
	if n.get(&"gold_boosted", 0):
		return
	n[&"gold_boosted"] = 1
	var mul := 5.0
	if n.get(&"tn", "") != "":
		var bits := str(n[&"tn"]).split("_")
		if bits.size() >= 2:
			mul = 5.0 + Towns.town_tier(int(bits[0]), int(bits[1])) * 0.75
	if str(n.get(&"job", "")) == "merchant" or str(n.get(&"role", "")) == "merch":
		mul += 2.0
	if not n.has(&"gold"):
		n[&"gold"] = 10
	n[&"gold"] = int(round(float(n[&"gold"]) * mul))

static func stock_has_base(stock: Array, base: String) -> bool:
	for it in stock:
		if it == null:
			continue
		if str(it[&"name"]) == base:
			return true
		if int(it.get(&"rar", 1)) <= 1 and str(it[&"name"]).find(base) >= 0:
			return true
	return false

static func stock_has_slot(stock: Array, slot: String) -> bool:
	for it in stock:
		if it == null:
			continue
		if Items.item_slot(it) == slot:
			return true
	return false

static func smith_stock_guarantee(n: Dictionary) -> void:
	if not n.has(&"stock"):
		n[&"stock"] = []
	var act_v := 1
	if STATE.state != null:
		act_v = int(STATE.state[&"act"])
	var tier := clampi(act_v, 1, 3)
	var add := []
	for base in DATA.items[&"base"][&"weapon"]:
		if stock_has_base(n[&"stock"], base):
			continue
		add.append(Items.stock_gear_basic("weapon", base, "hand", tier))
	for slot in DATA.items[&"slots"].keys():
		if stock_has_slot(n[&"stock"], slot):
			continue
		var base2: String = DATA.items[&"slots"][slot][0]
		add.append(Items.stock_gear_basic("armor", base2, slot, tier))
	if not stock_has_slot(n[&"stock"], "acc"):
		add.append(Items.stock_gear_basic("trinket", DATA.items[&"base"][&"trinket"][0], "acc", tier))
	for it in add:
		it[&"rar"] = int(it.get(&"rar", 1))
		it[&"cd"] = STOCK_RESTOCK[int(it[&"rar"])]
		it[&"n0"] = int(it.get(&"n", 1))
		n[&"stock"].append(it)
	var has_arrows := false
	for it in n[&"stock"]:
		if it != null and str(it.get(&"kind", "")) == "ammo" and str(it[&"name"]) == "arrow":
			has_arrows = true
	if not has_arrows:
		var arrows := Items.gen_ammo("arrow", 10 + tier * 5)
		arrows[&"cd"] = STOCK_RESTOCK[1]
		arrows[&"n0"] = arrows[&"n"]
		n[&"stock"].append(arrows)

static func npc_stock_fill(n: Dictionary) -> void:
	if n.is_empty():
		return
	npc_gold_boost(n)
	var job := job_of(n)
	if job == "smith":
		smith_stock_guarantee(n)
	if n.has(&"stock"):
		return
	var rows: Array = JOB_STOCKS.get(job, JOB_STOCKS[&"_any"])
	var out := []
	for row in rows:
		var it: Variant = null
		if row[0] == "ammo":
			it = Items.gen_ammo(row[1], row[2])
		elif row[0] == "mat":
			it = Items.gen_mat(row[1], row[2])
		elif row[0] == "wpn":
			it = Items.gen_item(row[1], "weapon", row[2])
		elif row[0] == "arm":
			it = Items.gen_item(row[1], "armor", row[2])
		elif row[0] == "pack":
			it = Items.gen_item(row[1], "pack")
		else:
			it = Items.stock_use(row[1], row[2])
		if it == null:
			continue
		it[&"rar"] = int(it.get(&"rar", 1))
		it[&"cd"] = STOCK_RESTOCK[int(it[&"rar"])]
		it[&"n0"] = int(it.get(&"n", 1))
		out.append(it)
	if not out.is_empty():
		n[&"stock"] = out

static func town_tn_prefix(tn: String) -> Variant:
	if tn == "":
		return null
	var bits := tn.split("_")
	if bits.size() < 2:
		return null
	return bits[0] + "_" + bits[1] + "_"

static func food_market_pop(n: Dictionary) -> int:
	var prefix = town_tn_prefix(n.get(&"tn", ""))
	if prefix == null:
		return 0
	var count := 0
	for t in WORLD.world[&"npcs"]:
		if str(t.get(&"tn", "")).find(prefix) == 0 and int(t[&"hp"]) > 0:
			count += 1
	return count

static func food_market_restock(n: Dictionary) -> void:
	if not n.has(&"stock"):
		n[&"stock"] = []
	var pop := food_market_pop(n)
	for row in FOOD_MARKET_ROWS:
		var target: int = mini(FOOD_MARKET_CAP, int(row[2]) + int(ceil(float(pop) * float(row[1]))))
		var row_it: Variant = null
		for it in n[&"stock"]:
			if row_it == null and it != null and str(it[&"name"]) == row[0]:
				row_it = it
		if row_it == null:
			var def: Variant = null
			for wx in DATA.items[&"uses"]:
				if str(wx[&"n"]) == row[0]:
					def = wx
					break
			if def == null:
				continue
			row_it = Items.gen_use(def)
			row_it[&"id"] = Rng.hash_str("mkt" + str(n.get(&"id", 0)) + str(row[0]))
			row_it[&"n"] = target
			row_it[&"cd"] = STOCK_RESTOCK[1]
			row_it[&"n0"] = target
			Items.item_mass(row_it)
			Items.stack_kg(row_it)
			n[&"stock"].append(row_it)
			continue
		row_it[&"n0"] = maxi(int(row_it.get(&"n0", 1)), target)
		row_it[&"sold_t"] = 0
		if int(row_it.get(&"n", 0)) < target:
			row_it[&"n"] = target
			Items.stack_kg(row_it)

static func town_economy_ent(n: Dictionary) -> void:
	if n.is_empty() or n.get(&"adv", 0):
		return
	if str(n.get(&"fac", "")) != "town" or n.get(&"tn", "") == "":
		return
	if n.has(&"hp") and int(n[&"hp"]) <= 0:
		return
	if n.get(&"child", 0):
		return
	var prefix = town_tn_prefix(n[&"tn"])
	var tier_v := 0
	if prefix != null:
		var bits := str(n[&"tn"]).split("_")
		tier_v = Towns.town_tier(int(bits[0]), int(bits[1]))
	n[&"gold"] = mini(TOWN_WAGE_CAP, int(n.get(&"gold", 0)) + 4 + tier_v * 2)
	if str(n.get(&"role", "")) == "merch" or str(n.get(&"job", "")) == "merchant":
		food_market_restock(n)
