class_name Skills
extends RefCounted

const PASSIVE_FX: Dictionary = {
	"font": {"mp": 4},
	"edge": {"crit": 5},
	"trance": {"mp": 3, "dodge": 2},
	"ironframe": {"hp": 8},
	"spiritbond": {"mp": 3},
}
const NEG_FX: Dictionary = {
	"frail": {"hp_mul": 0.88},
	"anemic": {"mp_mul": 0.75},
	"clumsy": {"dodge": -8},
	"coward": {"atk_mul": 0.9},
	"winded": {"stam_mul": 0.7},
	"cursed": {"crit": -10},
}
const SKILL_SHAPES: Dictionary = {
	"strike": {"shape": "single", "reach": 1},
	"soulpalm": {"shape": "single", "reach": 1},
	"palm": {"shape": "single", "reach": 1},
	"smite": {"shape": "single", "reach": 1},
	"drain": {"shape": "single", "reach": 1},
	"venom": {"shape": "single", "reach": 1},
	"bolt": {"shape": "single", "reach": 4},
	"aim": {"shape": "single", "reach": 5},
	"flamewave": {"shape": "line", "reach": 4},
	"whirl": {"shape": "adjacent", "reach": 0},
	"guard": {"shape": "self", "reach": 0},
	"ward": {"shape": "self", "reach": 0},
	"meditate": {"shape": "self", "reach": 0},
	"calm": {"shape": "self", "reach": 0},
	"mend": {"shape": "self", "reach": 0},
	"echo": {"shape": "self", "reach": 0},
	"shadow": {"shape": "self", "reach": 0},
	"track": {"shape": "self", "reach": 0},
	"edge1": {"shape": "single", "reach": 1},
	"edge2": {"shape": "single", "reach": 1},
	"wall1": {"shape": "self", "reach": 0},
	"wall2": {"shape": "self", "reach": 0},
	"font1": {"shape": "self", "reach": 0},
	"font2": {"shape": "self", "reach": 0},
	"focus1": {"shape": "self", "reach": 0},
	"lungs1": {"shape": "self", "reach": 0},
	"camp1": {"shape": "self", "reach": 0},
	"forage1": {"shape": "self", "reach": 0},
	"fireball": {"shape": "burst", "reach": 5},
	"healart": {"shape": "self", "reach": 0},
	"iceball": {"shape": "single", "reach": 5},
	"teleport1": {"shape": "teleport", "reach": 8},
	"sickle": {"shape": "single", "reach": 1},
	"hammerblow": {"shape": "single", "reach": 1},
	"shieldbash": {"shape": "single", "reach": 1},
	"salve": {"shape": "self", "reach": 0},
	"coinshot": {"shape": "single", "reach": 4},
	"insight": {"shape": "single", "reach": 1},
	"sweep": {"shape": "adjacent", "reach": 0},
	"decree": {"shape": "self", "reach": 0},
	"sanctify": {"shape": "self", "reach": 0},
	"pounce": {"shape": "single", "reach": 1},
	"rampage": {"shape": "single", "reach": 1},
	"howl": {"shape": "adjacent", "reach": 0},
	"drill": {"shape": "self", "reach": 0},
	"plunder": {"shape": "single", "reach": 1},
	"trample": {"shape": "single", "reach": 1},
	"wardtale": {"shape": "self", "reach": 0},
}
const TREE_ARTS: Dictionary = {
	"edge1": {"name": "Keen Strike", "mp": 4, "txt": "A measured blow with +35% crit chance."},
	"edge2": {"name": "Deep Cut", "mp": 5, "txt": "A wounding strike that leaves the foe bleeding (3 turns)."},
	"wall1": {"name": "Brace", "mp": 4, "txt": "Defense +6 for 3 turns."},
	"wall2": {"name": "Last Stand", "mp": 8, "txt": "Below half HP: heal 20% and gain Defense +8 for 2 turns."},
	"font1": {"name": "Draw Power", "mp": 0, "stam": 6, "txt": "Trade 6 stamina for 6 MP."},
	"font2": {"name": "Deep Draw", "mp": 0, "hp": 8, "txt": "Pay 8 HP to restore 16 MP."},
	"focus1": {"name": "Clear Mind", "mp": 3, "txt": "Cure poison and restore 4 MP."},
	"lungs1": {"name": "Second Wind", "mp": 4, "txt": "Restore stamina to full."},
	"camp1": {"name": "Field Camp", "mp": 0, "stam": 12, "txt": "Spend 12 stamina to patch wounds: heal 10% of max HP."},
	"forage1": {"name": "Forage", "mp": 3, "txt": "Search wild ground for something edible."},
	"fireball": {"name": "Fireball", "mp": 8, "txt": "Scorch one spot and every foe beside it."},
	"healart": {"name": "Healing Light", "mp": 6, "txt": "A warm light knits your wounds: heal 14 + INT."},
	"iceball": {"name": "Iceball", "mp": 7, "txt": "A freezing sphere that chills one foe and holds it in place."},
	"teleport1": {"name": "Teleportation", "mp": 9, "txt": "Step through the veil to a tile within 8."},
}

static func tree_rank(h: Dictionary, id: String) -> int:
	return Hero.tree_rank(h, id)

static func job_skill_id_of(ent) -> String:
	return Ents.job_skill_id(ent)

static func start_skill_def(id: String) -> Variant:
	for s in DATA.tree[&"start_skills"]:
		if s[&"id"] == id:
			return s
	return null

static func tree_node(id: String) -> Variant:
	for cat in DATA.tree[&"tree"][&"cats"]:
		for node in cat[&"nodes"]:
			if node[&"id"] == id:
				return node
	return null

static func skill_def(id: String) -> Variant:
	for cc in DATA.classes[&"classes"]:
		for sk in cc[&"skills"]:
			if sk[&"id"] == id:
				return sk
	var art: Variant = TREE_ARTS.get(id, null)
	if art != null:
		return {"id": id, "name": art[&"name"], "mp": art[&"mp"], "txt": art[&"txt"], "art": 1}
	return null

static func skill_shape(id: String) -> Dictionary:
	return SKILL_SHAPES.get(id, {"shape": "single", "reach": 1})

static func tree_art_ok(h: Dictionary, id: String) -> bool:
	var art: Variant = TREE_ARTS.get(id, null)
	if art == null:
		return true
	if int(h.get(&"mp", 0)) < int(art[&"mp"]):
		return false
	if art.has(&"stam") and int(h.get(&"stam", 0)) < int(art[&"stam"]):
		return false
	if art.has(&"hp") and int(h.get(&"hp", 0)) <= int(art[&"hp"]):
		return false
	return true

static func tree_learn(id: String) -> void:
	if STATE.state == null or STATE.state[&"phase"] != "play":
		return
	var h = STATE.hero()
	var node = tree_node(id)
	if node == null:
		return
	h[&"tree"] = h.get(&"tree", {})
	var cur := int(h[&"tree"].get(id, 0))
	if cur >= int(node.get(&"max", 1)):
		LOG.notify("Already mastered.")
		return
	if int(h.get(&"skill_pts", 0)) <= 0:
		LOG.notify("No skill points left. Level up to earn more.")
		return
	if node.has(&"req"):
		for req in node[&"req"]:
			if int(h[&"tree"].get(req, 0)) <= 0:
				var rq = tree_node(req)
				var rq_name := str(req)
				if rq != null:
					rq_name = str(rq[&"name"])
				LOG.notify("Requires " + rq_name + " first.")
				return
	h[&"skill_pts"] = int(h[&"skill_pts"]) - 1
	h[&"tree"][id] = cur + 1
	LOG.log_line("Skill learned: " + str(node[&"name"]) + " (rank " + str(h[&"tree"][id]) + ").", "good")
	var derived := Hero.calc_derived(h)
	if int(h[&"hp"]) > int(derived[&"hp_max"]):
		h[&"hp"] = int(derived[&"hp_max"])
	if int(h[&"mp"]) > int(derived[&"mp_max"]):
		h[&"mp"] = int(derived[&"mp_max"])
	STATE.state_changed.emit()

static func use_skill(id: String, target = null) -> void:
	if STATE.state == null or STATE.state[&"phase"] != "play":
		return
	var h = STATE.hero()
	var sk = skill_def(id)
	if sk == null:
		return
	if TREE_ARTS.has(id):
		if int(h[&"tree"].get(id, 0)) <= 0:
			LOG.log_line("Art locked: learn " + str(sk[&"name"]) + " in the skill tree first.", "warn")
			return
	elif not h[&"skill_ids"].has(id):
		return
	if not tree_art_ok(h, id):
		LOG.log_line("Skill cast failed: not enough stamina, HP or MP.", "warn")
		return
	if int(h[&"mp"]) < int(sk[&"mp"]):
		LOG.log_line("Skill cast failed: MP too low (need " + str(sk[&"mp"]) + ").", "warn")
		return
	var sp := skill_shape(id)
	if sp[&"shape"] == "self" or sp[&"shape"] == "adjacent":
		cast_skill(id, null)
		return
	if target != null:
		cast_skill(id, target)
		return
	tgt_begin(id)

static func tgt_active() -> bool:
	if WorldRenderer.mode_stale():
		return false
	return WorldRenderer.overlay_state.has(&"tgt")

static func tgt_begin(id: String) -> void:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return
	var sk = skill_def(id)
	if sk == null:
		return
	var h = STATE.hero()
	if not tree_art_ok(h, id):
		LOG.log_line("Skill cast failed: not enough stamina, HP or MP.", "warn")
		return
	if int(h[&"mp"]) < int(sk[&"mp"]):
		LOG.log_line("Skill cast failed: MP too low (need " + str(sk[&"mp"]) + ").", "warn")
		return
	Walk.stop_walk()
	var sp := skill_shape(id)
	WorldRenderer.overlay_state[&"tgt"] = {"id": id, "shape": str(sp[&"shape"]), "reach": int(sp[&"reach"])}
	WorldRenderer.mode_stamp()
	WorldRenderer.request_frame()
	LOG.notify(str(sk[&"name"]) + ": pick a highlighted tile — Esc or Cancel aborts.")

static func tgt_cancel() -> void:
	if not tgt_active():
		return
	WorldRenderer.overlay_state.erase(&"tgt")
	WorldRenderer.request_frame()
	LOG.notify("Targeting cancelled.")

static func tgt_tap(wx: int, wy: int) -> void:
	if not tgt_active():
		return
	var id := str(WorldRenderer.overlay_state[&"tgt"][&"id"])
	var tiles: Variant = tgt_tiles(id, wx, wy)
	if tiles == null:
		LOG.notify("No valid target there — pick a highlighted tile, or Cancel.")
		return
	WorldRenderer.overlay_state.erase(&"tgt")
	WorldRenderer.request_frame()
	use_skill(id, {"x": wx, "y": wy})

static func ranged_spot_block(wx: int, wy: int) -> bool:
	if WORLD.door_state_closed(wx, wy):
		return true
	var o = WORLD.obj_at(wx, wy)
	if o != null:
		var d: Dictionary = DATA.world[&"objs"][o[&"k"]]
		if int(d.get(&"block", 0)) != 0 or int(d.get(&"solid", 0)) != 0:
			return true
	var td = WorldStore.tile_def(WORLD.tile_at(wx, wy))
	if td != null and int(td.get(&"pass", 1)) == 0 and int(td.get(&"swim", 0)) == 0:
		return true
	return false

static func tgt_tiles(id: String, wx: int, wy: int) -> Variant:
	var h = STATE.hero()
	var sp := skill_shape(id)
	var dv := Rng.dist(wx, wy, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
	if dv > int(sp[&"reach"]):
		return null
	if str(sp[&"shape"]) == "teleport":
		if not WORLD.passable(wx, wy) or WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
			return null
		return [[wx, wy]]
	if int(sp[&"reach"]) <= 1:
		if not Path.melee_line(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy):
			return null
		if str(sp[&"shape"]) == "single":
			if WORLD.ent_any_at(wx, wy) == null:
				return null
			return [[wx, wy]]
	elif not Path.attack_line(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy) and not ranged_spot_block(wx, wy):
		return null
	if str(sp[&"shape"]) == "single":
		if WORLD.ent_any_at(wx, wy) == null and not ranged_spot_block(wx, wy):
			return null
		return [[wx, wy]]
	if str(sp[&"shape"]) == "line":
		var dx := Rng.sgn(wx - int(h[&"pos"][&"x"]))
		var dy := Rng.sgn(wy - int(h[&"pos"][&"y"]))
		if dx == 0 and dy == 0:
			return null
		var out := []
		for idx in range(1, 4):
			out.append([int(h[&"pos"][&"x"]) + dx * idx, int(h[&"pos"][&"y"]) + dy * idx])
		return out
	if str(sp[&"shape"]) == "burst":
		var out2 := []
		for oy in range(-1, 2):
			for ox in range(-1, 2):
				out2.append([wx + ox, wy + oy])
		return out2
	return null

static func tgt_valid_tiles(id: String) -> Array:
	var h = STATE.hero()
	var sp := skill_shape(id)
	var reach := int(sp[&"reach"])
	var out := []
	for dy in range(-reach, reach + 1):
		for dx in range(-reach, reach + 1):
			if dx == 0 and dy == 0:
				continue
			var wx := int(h[&"pos"][&"x"]) + dx
			var wy := int(h[&"pos"][&"y"]) + dy
			if str(sp[&"shape"]) == "teleport":
				if WORLD.passable(wx, wy) and WORLD.mob_at(wx, wy) == null and WORLD.npc_at(wx, wy) == null:
					out.append([wx, wy])
				continue
			if int(sp[&"reach"]) > 1 and not Path.attack_line(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy) and not ranged_spot_block(wx, wy):
				continue
			if int(sp[&"reach"]) <= 1 and not Path.melee_line(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy):
				continue
			out.append([wx, wy])
	return out

static func tgt_hot_tiles(id: String) -> Array:
	var sp := skill_shape(id)
	var out := []
	for t in tgt_valid_tiles(id):
		if WORLD.ent_any_at(int(t[0]), int(t[1])) != null or (int(sp[&"reach"]) > 1 and ranged_spot_block(int(t[0]), int(t[1]))):
			out.append(t)
	return out

static func cast_skill(id: String, tgt) -> void:
	var h = STATE.hero()
	var sk = skill_def(id)
	var art: Variant = TREE_ARTS.get(id, null)
	var cost := int(sk[&"mp"])
	if art != null and int(art.get(&"stam", 0)) > 0:
		h[&"stam"] = int(h[&"stam"]) - int(art[&"stam"])
	if art != null and int(art.get(&"hp", 0)) > 0:
		h[&"hp"] = int(h[&"hp"]) - int(art[&"hp"])
	h[&"mp"] = int(h[&"mp"]) - cost
	var derived := Hero.calc_derived(h)
	match id:
		"strike", "sickle", "hammerblow", "pounce", "rampage", "palm", "soulpalm", "insight", "smite", "plunder":
			_skill_hit_adjacent(id, h, derived)
		"venom":
			_skill_hit_adjacent(id, h, derived, true)
		"bolt", "aim", "coinshot":
			_skill_hit_at(id, h, derived, tgt)
		"fireball", "iceball":
			_skill_burst(id, h, derived, tgt)
		"flamewave", "firebreath":
			_skill_line(id, h, derived, tgt)
		"whirl", "sweep", "howl":
			_skill_adjacent_all(id, h, derived)
		"guard", "decree", "drill", "shieldbash", "trample", "wardtale":
			_skill_guard(id, h, derived)
		"ward":
			h[&"buff"][&"shield"] = {"v": 12, "t": 3}
			LOG.log_line("A mana ward shimmer into being around you.", "good")
		"meditate":
			h[&"buff"][&"mp_regen"] = {"t": 6}
			LOG.log_line("You steady your breath; mana gathers each turn.", "good")
		"calm", "salve", "mend", "sanctify", "healart":
			_skill_heal(id, h, derived)
		"echo":
			h[&"buff"][&"echo"] = {"t": 4}
			LOG.log_line("An echo spirit splits from you — it will strike for 4 turns.", "good")
		"drain":
			_skill_drain(h, derived, tgt)
		"shadow", "teleport1":
			_skill_blink(id, h, tgt)
		"track":
			_skill_track()
		"focus1":
			h[&"poison"] = null
			h[&"mp"] = mini(int(derived[&"mp_max"]), int(h[&"mp"]) + 4)
			LOG.log_line("Your mind clears; the poison burns away.", "good")
		"lungs1":
			h[&"stam"] = int(derived[&"stam_max"])
			LOG.log_line("Second wind — your breath returns.", "good")
		"camp1":
			h[&"hp"] = mini(int(derived[&"hp_max"]), int(h[&"hp"]) + int(round(float(derived[&"hp_max"]) * 0.1)))
			LOG.log_line("You patch your wounds with field craft.", "good")
		"forage1":
			_skill_forage()
		"wall1":
			h[&"buff"][&"def"] = {"v": 6, "t": 3}
			LOG.log_line("You brace: defense +6 for 3 turns.", "good")
		"wall2":
			@warning_ignore("integer_division")
			if int(h[&"hp"]) < int(derived[&"hp_max"]) / 2:
				h[&"hp"] = mini(int(derived[&"hp_max"]), int(h[&"hp"]) + int(round(float(derived[&"hp_max"]) * 0.2)))
				h[&"buff"][&"def"] = {"v": 8, "t": 2}
			else:
				h[&"buff"][&"def"] = {"v": 4, "t": 3}
			LOG.log_line("Last stand!", "good")
		"font1":
			h[&"mp"] = mini(int(derived[&"mp_max"]), int(h[&"mp"]) + 6)
		"font2":
			h[&"mp"] = mini(int(derived[&"mp_max"]), int(h[&"mp"]) + 16)
		_:
			LOG.log_line("You call on " + str(sk[&"name"]) + ".", "sys")
	Turn.end_turn()

static func _adj_hostiles() -> Array:
	var h = STATE.hero()
	var out := []
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if dx == 0 and dy == 0:
				continue
			var e = WORLD.ent_any_at(int(h[&"pos"][&"x"]) + dx, int(h[&"pos"][&"y"]) + dy)
			if e != null and Combat.ent_hostile(e):
				out.append(e)
	return out

static func _skill_hit_adjacent(id: String, h: Dictionary, derived: Dictionary, poison: bool = false) -> void:
	var foes := _adj_hostiles()
	if foes.is_empty():
		LOG.log_line("No foe beside you.", "warn")
		return
	var mul := 1.0
	if id == "strike":
		mul = 1.8
	elif id == "pounce":
		mul = 1.5
	elif id == "rampage":
		mul = 1.6
	var def_ignore := id in ["soulpalm", "insight", "hammerblow"]
	Combat.swing_skill(foes[0], h, derived, mul, def_ignore, poison)
	if id == "sickle":
		h[&"hp"] = mini(int(derived[&"hp_max"]), int(h[&"hp"]) + 2)

static func _skill_hit_at(id: String, h: Dictionary, derived: Dictionary, tgt) -> void:
	if tgt == null:
		LOG.log_line("No target picked.", "warn")
		return
	var tx: int
	var ty: int
	if tgt is Dictionary:
		tx = int(tgt.get(&"x", 0))
		ty = int(tgt.get(&"y", 0))
	else:
		return
	var e = WORLD.ent_any_at(tx, ty)
	var dmg_base := float(derived[&"atk"]) * 0.9
	var max_d: int = 4
	if id == "aim":
		max_d = 5
	if id == "coinshot":
		dmg_base = 14.0
		h[&"gold"] = maxi(0, int(h[&"gold"]) - 3)
	if e == null or Rng.dist(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), tx, ty) > max_d:
		LOG.log_line("Out of range or empty ground.", "warn")
		return
	Combat.deal_player_damage(e, int(round(dmg_base * (0.85 + STATE.rng.rnd() * 0.3))), str(skill_display_name(id)))

static func _skill_burst(id: String, _h: Dictionary, _derived: Dictionary, tgt) -> void:
	if tgt == null:
		LOG.log_line("No target picked.", "warn")
		return
	var tx := int(tgt.get(&"x", 0))
	var ty := int(tgt.get(&"y", 0))
	var dmg := 12
	if id == "fireball":
		dmg = 16
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			var e = WORLD.ent_any_at(tx + dx, ty + dy)
			if e != null and Combat.ent_hostile(e):
				Combat.deal_player_damage(e, dmg, str(skill_def(id)[&"name"]))
				if id == "iceball":
					e[&"stun"] = 2
	LOG.log_line("The " + str(skill_def(id)[&"name"]) + " bursts.", "good")

static func _skill_line(id: String, h: Dictionary, _derived: Dictionary, tgt) -> void:
	var reach := 3
	if id == "flamewave":
		reach = 4
	var dx := 0
	var dy := 0
	if tgt != null:
		var ddx: int = int(tgt.get(&"x", 0)) - int(h[&"pos"][&"x"])
		var ddy: int = int(tgt.get(&"y", 0)) - int(h[&"pos"][&"y"])
		dx = Rng.sgn(ddx)
		dy = Rng.sgn(ddy)
	for step in range(1, reach + 1):
		var wx: int = int(h[&"pos"][&"x"]) + dx * step
		var wy: int = int(h[&"pos"][&"y"]) + dy * step
		var e = WORLD.ent_any_at(wx, wy)
		if e != null:
			Combat.deal_player_damage(e, 12, str(skill_def(id)[&"name"]))

static func _skill_adjacent_all(id: String, _h: Dictionary, derived: Dictionary) -> void:
	var foes := _adj_hostiles()
	if foes.is_empty():
		LOG.log_line("No foes beside you.", "warn")
		return
	for f in foes:
		Combat.deal_player_damage(f, maxi(1, int(round(float(derived[&"atk"]) * 0.6))), str(skill_def(id)[&"name"]))
		if id == "howl" and f is Dictionary:
			f[&"mark"] = 8

static func _skill_guard(id: String, h: Dictionary, derived: Dictionary) -> void:
	var turns := 4
	if id == "guard":
		turns = 5
	var val := 4 + int(round(float(derived[&"def"]) * 0.1))
	if id == "decree":
		val = 6
	if id == "drill":
		val = 5
	h[&"buff"][&"def"] = {"v": val, "t": turns}
	LOG.log_line("You brace: defense +" + str(val) + " for " + str(turns) + " turns.", "good")

static func _skill_heal(id: String, h: Dictionary, derived: Dictionary) -> void:
	var amount := 18 + int(derived[&"int"])
	if id == "salve":
		amount = 10 + int(derived[&"int"])
	if id == "healart":
		amount = 14 + int(derived[&"int"]) * int(Hero.tree_rank(h, "healart") + 1)
	if id == "calm":
		amount = 6
	if id == "sanctify":
		amount = 12 + int(derived[&"int"])
		h[&"poison"] = null
	var healed := mini(int(derived[&"hp_max"]), int(h[&"hp"]) + amount) - int(h[&"hp"])
	h[&"hp"] = int(h[&"hp"]) + healed
	LOG.log_line("Warmth spreads: you recover " + str(healed) + " HP.", "good")

static func _skill_drain(h: Dictionary, derived: Dictionary, _tgt) -> void:
	var e = WORLD.ent_any_at(int(h[&"pos"][&"x"]) + 1, int(h[&"pos"][&"y"]))
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if e != null:
				break
			e = WORLD.ent_any_at(int(h[&"pos"][&"x"]) + dx, int(h[&"pos"][&"y"]) + dy)
	if e == null:
		LOG.log_line("No foe beside you to siphon.", "warn")
		return
	var dmg := maxi(1, int(round(float(derived[&"atk"]) * 0.8)))
	Combat.deal_player_damage(e, dmg, "Siphon")
	@warning_ignore("integer_division")
	h[&"hp"] = mini(int(derived[&"hp_max"]), int(h[&"hp"]) + dmg / 2)

static func _skill_blink(id: String, h: Dictionary, tgt) -> void:
	var reach := 8
	if id == "shadow":
		reach = 3
	var pos: Dictionary = h[&"pos"]
	var tx := int(pos[&"x"])
	var ty := int(pos[&"y"])
	if tgt != null:
		tx = int(tgt.get(&"x", tx))
		ty = int(tgt.get(&"y", ty))
	if Rng.dist(int(pos[&"x"]), int(pos[&"y"]), tx, ty) > reach or not WORLD.passable(tx, ty):
		LOG.log_line("No valid tile in reach.", "warn")
		return
	h[&"pos"][&"x"] = tx
	h[&"pos"][&"y"] = ty
	WORLD.fov()
	LOG.log_line("You step through shadow and appear elsewhere.", "good")

static func _skill_track() -> void:
	var h = STATE.hero()
	var found := 0
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) > 0 and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) <= 10:
			m[&"mark"] = 8
			found += 1
	LOG.log_line("You mark " + str(found) + " creatures nearby.", "sys")

static func _skill_forage() -> void:
	var h = STATE.hero()
	var ch := WORLD.tile_at(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
	if DATA.WILD_FOOD_TILES.has(ch) or ch in ["g", "f", "m", "h"]:
		var forage_ch := "g"
		if DATA.WILD_FOOD_TILES.has(ch):
			forage_ch = ch
		var it := Items.gen_food_item(forage_ch)
		Items.bag_add(h, it)
		LOG.log_line("You forage " + str(it[&"name"]) + ".", "good")
	else:
		LOG.log_line("Nothing edible grows here.", "sys")

static func skill_auto_tick() -> void:
	if not bool(SET.getv("act_auto")):
		return
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	if int(h[&"hp"]) < int(derived[&"hp_max"]) * 0.35 and not h.get(&"auto_heal_cd", 0):
		var foes := _adj_hostiles()
		if not foes.is_empty():
			h[&"buff"][&"def"] = {"v": 4 + int(round(float(derived[&"def"]) * 0.1)), "t": 2}
			h[&"auto_heal_cd"] = 8
	if h.has(&"auto_heal_cd") and int(h[&"auto_heal_cd"]) > 0:
		h[&"auto_heal_cd"] = int(h[&"auto_heal_cd"]) - 1

static func skill_display_name(id: String) -> String:
	var sk = skill_def(id)
	if sk != null:
		return str(sk[&"name"])
	return id
