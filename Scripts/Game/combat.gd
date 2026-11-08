class_name Combat
extends RefCounted

static var _stance_cache: Dictionary = {}
static var _stance_state: Variant = null

static func rel_key(a: String, b: String) -> String:
	if a <= b:
		return a + "|" + b
	return b + "|" + a

static func stance(a: String, b: String) -> int:
	if STATE.state == null:
		return 0
	if a == b:
		return 1
	if not is_same(_stance_state, STATE.state):
		_stance_cache.clear()
		_stance_state = STATE.state
	var key := rel_key(a, b)
	if _stance_cache.has(key):
		return int(_stance_cache[key])
	var v := int(STATE.state[&"rel"].get(key, 0))
	_stance_cache[key] = v
	return v

static func set_stance(a: String, b: String, val: int) -> void:
	STATE.state[&"rel"][rel_key(a, b)] = clampi(val, -1, 1)
	_stance_cache.clear()
	AI.stance_ids_dirty()

static func fac_aggro(fac) -> bool:
	if STATE.state == null or fac == null or fac == "beast":
		return false
	if not STATE.state[&"fac_aggro"].has(fac):
		return false
	return int(STATE.state[&"turn"]) - int(STATE.state[&"fac_aggro"][fac]) <= 400

static func fac_aggro_set(fac) -> void:
	if fac == null or fac == "beast" or fac == "player":
		return
	if stance(str(fac), "player") < 0:
		return
	STATE.state[&"fac_aggro"][fac] = int(STATE.state[&"turn"])
	Quests.rel_known_set(str(fac), "player")

static func fac_label(f: String) -> String:
	return str(DATA.world[&"fac_names"].get(f, f))

static func stance_desc(val: int) -> String:
	return str(DATA.world[&"stance_names"].get(str(val), "neutral"))

const FAC_BOND: Array = [["town", "wanderer"], ["town", "drifter"], ["wanderer", "drifter"]]

static func fac_bonded(a: String, b: String) -> bool:
	for pr in FAC_BOND:
		if (pr[0] == a and pr[1] == b) or (pr[0] == b and pr[1] == a):
			return true
	return false

static func init_relations() -> void:
	STATE.state[&"rel"] = {}
	STATE.state[&"rel_known"] = {}
	_stance_cache.clear()
	for fac in DATA.world[&"factions"].keys():
		var starts: Dictionary = DATA.world[&"factions"][fac][&"starts"]
		for other in starts.keys():
			set_stance(fac, other, int(starts[other]))
			if int(starts[other]) != 0:
				Quests.rel_known_set(fac, other)
		var pv: int = int(DATA.world[&"factions"][fac].get(&"tend", 0))
		if STATE.state.get(&"roleplay", 0) and pv < 0:
			pv = 0
		set_stance("player", fac, pv)
		Quests.rel_known_set("player", fac)
	for pr in FAC_BOND:
		Quests.rel_known_set(pr[0], pr[1])

static func drift_relations() -> void:
	var facs := []
	for f in DATA.world[&"factions"].keys():
		if f != "beast":
			facs.append(f)
	facs.append("player")
	var a: String = STATE.rng.pick(facs)
	var b: String = STATE.rng.pick(facs)
	if a == b:
		return
	if STATE.state.get(&"roleplay", 0) and (a == "player" or b == "player"):
		return
	var v := stance(a, b)
	var step := -1
	if STATE.rng.chance(0.5):
		step = 1
	if fac_bonded(a, b):
		if v <= 0:
			step = 1
		else:
			return
	var nv := clampi(v + step, -1, 1)
	if nv == v:
		return
	set_stance(a, b, nv)
	Quests.rel_known_set(a, b)
	LOG.log_line("Relation change: " + fac_label(a) + " and " + fac_label(b) + " are now " + stance_desc(nv) + ".", "warn")

static func hero_cause(txt: String) -> void:
	STATE.state[&"death_cause"] = txt

static func hurt_scale_of(ent: Dictionary, dm: int) -> float:
	var mx: int = int(ent.get(&"hp_max", 0))
	if mx <= 0:
		return 0.5
	return clampf(float(dm) / float(mx), 0.12, 1.0)

static func set_hp(val: int) -> void:
	var hero = STATE.hero()
	var mx := int(Hero.calc_derived(hero)[&"hp_max"])
	if STATE.state.get(&"god", 0):
		val = maxi(val, 1)
	var hp_before := int(hero[&"hp"])
	hero[&"hp"] = clampi(val, 0, mx)
	if STATE.state.get(&"sleep", null) != null and hero[&"hp"] < hp_before:
		STATE.state[&"sleep"][&"wound"] = 1
	if int(hero[&"hp"]) <= 0:
		on_death()

static func add_hp(amount: int, msg: String = "") -> void:
	if msg != "":
		LOG.log_line(msg)
	set_hp(int(STATE.hero()[&"hp"]) + amount)

static func hurt_hero(dm: int, src: String = "", by: String = "") -> void:
	var hero = STATE.hero()
	if dm > 0 and hero[&"buff"].has(&"shield"):
		var ab: int = mini(int(hero[&"buff"][&"shield"][&"v"]), dm)
		hero[&"buff"][&"shield"][&"v"] = int(hero[&"buff"][&"shield"][&"v"]) - ab
		dm -= ab
		if int(hero[&"buff"][&"shield"][&"v"]) <= 0:
			hero[&"buff"].erase(&"shield")
		if ab > 0:
			LOG.log_line("Shield absorbs " + str(ab) + " damage.")
	if dm > 0:
		if by != "":
			hero_cause("Slain by " + by + ".")
		add_hp(-dm)
		SFX.play("thud")
	if src != "":
		LOG.log_line(src, "bad")

static func on_death() -> void:
	if STATE.state == null or STATE.state[&"phase"] != "play":
		return
	if STATE.state.get(&"dying", 0):
		return
	SFX.play("death")
	if str(STATE.state.get(&"death_cause", "")) == "":
		STATE.state[&"death_cause"] = "Your wounds caught up with you."
	Ach.ach_earn("death1")
	if int(STATE.state[&"turn"]) < 10:
		Ach.ach_earn("flat")
	Walk.stop_walk()
	if STATE.state.get(&"permadeath", false):
		STATE.state[&"phase"] = "dead"
		Store.delete_save("auto")
		LOG.log_line("You died. Cause: " + str(STATE.state[&"death_cause"]) + " Permadeath run ends.", "bad")
		UI.show_death()
		return
	STATE.state[&"dying"] = 1
	LOG.log_line("You died. Cause: " + str(STATE.state[&"death_cause"]), "bad")
	UI.show_death()

static func gain_xp(amount: int) -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	h[&"xp"] = int(h[&"xp"]) + int(round(float(amount) * float(h.get(&"xp_mul", 1.0))))
	var ups := 0
	while int(h[&"xp"]) >= int(derived[&"xp_need"]):
		h[&"xp"] = int(h[&"xp"]) - int(derived[&"xp_need"])
		h[&"lvl"] = int(h[&"lvl"]) + 1
		ups += 1
		h[&"skill_pts"] = int(h.get(&"skill_pts", 0)) + 1
		h[&"stat_pts"] = int(h.get(&"stat_pts", 0)) + 1
		STATE.hint("skill", "Level up: you earned a skill point — open Skills > Learn tree to spend it.")
		SFX.play("level")
		var c = Hero.class_def(str(h[&"cls"]))
		for key in c.get(&"grows", {}).keys():
			h[&"stats"][key] = int(h[&"stats"].get(key, 5)) + int(c[&"grows"][key])
		derived = Hero.calc_derived(h)
		add_hp(int(round(float(derived[&"hp_max"]) * 0.5)))
		h[&"mp"] = int(derived[&"mp_max"])
		LOG.log_line("Level up: level " + str(h[&"lvl"]) + ". Stats increased, HP/MP restored, 1 skill point and 1 free stat point earned.", "sys")
	if ups > 0 and STATE.state[&"phase"] == "play":
		Store.auto_save()

static func fame(amount: int) -> void:
	var h = STATE.hero()
	h[&"fame"] = int(h[&"fame"]) + amount + int(h.get(&"fame_bonus", 0))

static func shot_block_kind(wx: int, wy: int) -> String:
	var e = WORLD.ent_any_at(wx, wy)
	if e != null:
		return "ent"
	if WORLD.door_state_closed(wx, wy):
		return "tile"
	var o = WORLD.obj_at(wx, wy)
	if o != null:
		var d: Variant = DATA.world[&"objs"].get(o[&"k"], null)
		if d != null and (d.get(&"block", 0) or d.get(&"solid", 0)):
			return "obj"
	var td = WorldStore.tile_def(WORLD.tile_at(wx, wy))
	if td != null and int(td.get(&"pass", 1)) == 0 and int(td.get(&"swim", 0)) != 1:
		return "tile"
	return ""

static func shot_first_block(sx: int, sy: int, tx: int, ty: int) -> Variant:
	var dx := absi(tx - sx)
	var dy := absi(ty - sy)
	var step_x := Rng.sgn(tx - sx)
	var step_y := Rng.sgn(ty - sy)
	var err := dx - dy
	var wx := sx
	var wy := sy
	var guard := 0
	while (wx != tx or wy != ty) and guard < 200:
		guard += 1
		var e2 := 2 * err
		if e2 > -dy:
			err -= dy
			wx += step_x
		if e2 < dx:
			err += dx
			wy += step_y
		if wx == sx and wy == sy:
			continue
		var kind := shot_block_kind(wx, wy)
		if kind != "":
			var out := {"x": wx, "y": wy, "kind": kind}
			if kind == "ent":
				out[&"ent_at"] = WORLD.ent_any_at(wx, wy)
			return out
	return null

static func shot_absorb(block: Dictionary, dm: int, _who: String) -> bool:
	if block[&"kind"] == "ent":
		return false
	if block[&"kind"] == "obj":
		return Tilework.obj_shot_hit(int(block[&"x"]), int(block[&"y"]), dm)
	return Tilework.tile_shot_hit(int(block[&"x"]), int(block[&"y"]), dm)

static func ent_hostile(ent) -> bool:
	if ent == null:
		return false
	if ent.has(&"hp") and int(ent[&"hp"]) <= 0:
		return false
	return stance(str(ent[&"fac"]), "player") < 0 or ent.get(&"player_aggressor", 0) or fac_aggro(ent.get(&"fac", ""))

static func ent_civilian(ent) -> bool:
	if ent == null:
		return false
	return WORLD.npc_at(int(ent[&"x"]), int(ent[&"y"])) == ent and not ent_hostile(ent)

static func ent_slain(ent, killer: String) -> void:
	if ent == null or int(ent.get(&"hp", 0)) > 0:
		return
	if WORLD.npc_at(int(ent[&"x"]), int(ent[&"y"])) == ent:
		npc_die(ent, killer)
	else:
		mob_die(ent, killer)

static func npc_player_aggro(n) -> void:
	if n == null or n.get(&"player_aggressor", 0):
		return
	if str(n[&"fac"]) != "town" and str(n[&"fac"]) != "wanderer":
		return
	set_stance("player", str(n[&"fac"]), -1)
	LOG.log_line("Relation change: " + fac_label(str(n[&"fac"])) + " are now hostile to player.", "warn")

static func taunt_set(ent: Dictionary, kind: String, id: int) -> void:
	ent[&"grudge_kind"] = kind
	ent[&"grudge_id"] = id
	ent[&"grudge_t"] = int(STATE.state[&"turn"])
	if ent.get(&"asleep", 0):
		ent[&"asleep"] = 0
		if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
			LOG.log_line(str(ent[&"name"]) + " jolts awake.", "sys")

static func ent_pos(ev) -> Dictionary:
	if ev is Dictionary and ev.has(&"pos"):
		return ev[&"pos"]
	if ev is Dictionary:
		return {"x": int(ev[&"x"]), "y": int(ev[&"y"])}
	return {"x": 0, "y": 0}

static func guard_val(h: Dictionary) -> int:
	if h[&"buff"].has(&"def"):
		return int(h[&"buff"][&"def"][&"v"])
	return 0

static func swing(m: Dictionary) -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	var crit_base := Hero.crit_chance_of(int(derived[&"crit"]), Hero.ent_dodge_rating(m))
	var crit_bonus := 0.0
	if Skills.job_skill_id_of(h) == "studied":
		crit_bonus = 12.0
	var crit_p := crit_base + crit_bonus
	var crit := STATE.rng.chance(crit_p / 100.0)
	var mul := 1.0
	if crit:
		mul = 2.0
	if Skills.job_skill_id_of(h) == "firstshot":
		mul *= Ents.job_open_bonus(h)
	var dm := maxi(1, int(round((float(derived[&"atk"]) + float(Ents.job_flat(h, "atk"))) * (0.85 + STATE.rng.rnd() * 0.3) * mul - (float(m[&"def"]) + float(Ents.job_flat(m, "def"))) * 0.4)))
	h[&"job_hit_t"] = int(STATE.state[&"turn"])
	m[&"hp"] = int(m[&"hp"]) - dm
	m[&"mark"] = 8
	taunt_set(m, "player", int(h[&"id"]))
	if str(m[&"fac"]) == "beast":
		if m.get(&"prey", 0):
			m[&"panic"] = STATE.rng.roll(3, 6)
			m[&"fear"] = {"x": int(h[&"pos"][&"x"]), "y": int(h[&"pos"][&"y"])}
		else:
			m[&"enrage_t"] = int(STATE.state[&"turn"])
	elif stance(str(m[&"fac"]), "player") >= 0:
		if m.get(&"player_aggressor", 0):
			LOG.log_line("Self-defense: " + str(m[&"name"]) + " attacked first, so " + fac_label(str(m[&"fac"])) + " relations hold.", "sys")
		else:
			set_stance("player", str(m[&"fac"]), -1)
			LOG.log_line("Relation change: " + fac_label(str(m[&"fac"])) + " are now hostile to player.", "warn")
	var tag := "You hit"
	if crit:
		tag = "You crit"
	var cat := ""
	if crit:
		cat = "good"
	LOG.log_line(tag + " " + str(m[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(m[&"hp"]))) + "/" + str(m[&"hp_max"]) + " HP).", cat)
	if int(m[&"hp"]) <= 0:
		mob_die(m, "")
	SFX.play("hit")

static func swing_npc(n: Dictionary) -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	var dm := maxi(1, int(round((float(derived[&"atk"]) + float(Ents.job_flat(h, "atk"))) * (0.85 + STATE.rng.rnd() * 0.3) - (float(n[&"def"]) + float(Ents.job_flat(n, "def"))) * 0.4)))
	h[&"job_hit_t"] = int(STATE.state[&"turn"])
	n[&"hp"] = int(n[&"hp"]) - dm
	taunt_set(n, "player", int(h[&"id"]))
	LOG.log_line("You hit " + fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(n[&"hp"]))) + "/" + str(n[&"hp_max"]) + " HP).")
	if str(n[&"fac"]) == "town" or str(n[&"fac"]) == "wanderer":
		if n.get(&"player_aggressor", 0):
			LOG.log_line("Self-defense: " + fac_label(str(n[&"fac"])) + " attacked first, so relations hold.", "sys")
		else:
			set_stance("player", str(n[&"fac"]), -1)
			LOG.log_line("Relation change: " + fac_label(str(n[&"fac"])) + " are now hostile to player.", "warn")
	if int(n[&"hp"]) <= 0:
		npc_die(n, "player")
	SFX.play("hit")

static func swing_skill(m: Dictionary, h: Dictionary, derived: Dictionary, mul: float, def_ignore: bool, poison: bool) -> void:
	var def_term := float(m[&"def"]) * 0.4
	if def_ignore:
		def_term = 0.0
	var dm := maxi(1, int(round(float(derived[&"atk"]) * (0.85 + STATE.rng.rnd() * 0.3) * mul - def_term)))
	m[&"hp"] = int(m[&"hp"]) - dm
	m[&"mark"] = 8
	taunt_set(m, "player", int(h[&"id"]))
	if poison:
		m[&"poison_t"] = 3
		m[&"poison_d"] = 2
	LOG.log_line("Your skill lands on " + str(m[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(m[&"hp"]))) + "/" + str(m[&"hp_max"]) + " HP).", "good")
	if int(m[&"hp"]) <= 0:
		mob_die(m, "")

static func deal_player_damage(e, dm: int, _label: String) -> void:
	if e == null:
		return
	e[&"hp"] = int(e[&"hp"]) - dm
	e[&"mark"] = 8
	taunt_set(e, "player", int(STATE.hero()[&"id"]))
	LOG.log_line("You hit " + str(e[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(e[&"hp"]))) + "/" + str(e[&"hp_max"]) + " HP).", "good")
	if int(e[&"hp"]) <= 0:
		if WORLD.npc_at(int(e[&"x"]), int(e[&"y"])) == e:
			npc_die(e, "player")
		else:
			mob_die(e, "player")

static func mob_swing(m: Dictionary) -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	if not Path.melee_line(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])):
		AI.step_toward(m, h[&"pos"])
		return
	m[&"mark"] = 8
	m[&"player_aggressor"] = 1
	fac_aggro_set(m[&"fac"])
	if STATE.rng.chance(Hero.dodge_chance_of(int(derived[&"dodge"]), Hero.ent_crit_rating(m)) / 100.0):
		LOG.log_line("You dodged the attack from " + str(m[&"name"]) + ".", "good")
		return
	var dm := maxi(1, int(round(float(m[&"atk"]) * (0.85 + STATE.rng.rnd() * 0.3) - (float(derived[&"def"]) + float(guard_val(h))) * 0.5)))
	LOG.log_line(str(m[&"name"]) + " hits you for " + str(dm) + " damage.", "bad")
	hurt_hero(dm, "", str(m[&"name"]))

static func mob_hit_npc(m: Dictionary, n: Dictionary) -> void:
	if not Path.melee_line(int(m[&"x"]), int(m[&"y"]), int(n[&"x"]), int(n[&"y"])):
		AI.step_toward(m, ent_pos(n))
		return
	var atk_v := float(m[&"atk"]) + float(Ents.job_flat(m, "atk")) + float(Ents.job_pack_bonus(m))
	if Skills.job_skill_id_of(m) == "ambush":
		atk_v = round(atk_v * Ents.job_open_bonus(m))
	var dm := maxi(1, int(round(atk_v * (0.85 + STATE.rng.rnd() * 0.3) - (float(n[&"def"]) + float(Ents.job_flat(n, "def"))) * 0.5)))
	m[&"job_hit_t"] = int(STATE.state[&"turn"])
	n[&"hp"] = int(n[&"hp"]) - dm
	taunt_set(n, "mob", int(m[&"id"]))
	LOG.log_line(str(m[&"name"]) + " hits " + fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(n[&"hp"]))) + "/" + str(n[&"hp_max"]) + " HP).", "bad")
	if int(n[&"hp"]) <= 0:
		npc_die(n, str(m[&"name"]))

static func npc_hit_mob(n: Dictionary, m: Dictionary) -> void:
	if not Path.melee_line(int(n[&"x"]), int(n[&"y"]), int(m[&"x"]), int(m[&"y"])):
		AI.step_toward(n, ent_pos(m))
		return
	var atk_v := float(n[&"atk"]) + float(Ents.job_flat(n, "atk")) + float(Ents.job_pack_bonus(n))
	var dm := maxi(1, int(round(atk_v * (0.85 + STATE.rng.rnd() * 0.3) - (float(m[&"def"]) + float(Ents.job_flat(m, "def"))) * 0.4)))
	n[&"job_hit_t"] = int(STATE.state[&"turn"])
	m[&"hp"] = int(m[&"hp"]) - dm
	m[&"mark"] = 8
	taunt_set(m, "npc", int(n[&"id"]))
	Needs.aid_rel_bump(n)
	Companion.aid_bond(n)
	LOG.log_line(fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + " hits " + str(m[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(m[&"hp"]))) + "/" + str(m[&"hp_max"]) + " HP).")
	if int(m[&"hp"]) <= 0:
		mob_die(m, str(n[&"name"]))

static func npc_hit_player(n: Dictionary) -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	if not Path.melee_line(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])):
		AI.step_toward(n, h[&"pos"])
		return
	n[&"player_aggressor"] = 1
	fac_aggro_set(n[&"fac"])
	var swift_bonus := 0.0
	if Skills.job_skill_id_of(h) == "swift":
		swift_bonus = 10.0
	var dodge_p := float(derived[&"dodge"]) + swift_bonus
	if STATE.rng.chance(dodge_p / 100.0):
		LOG.log_line("You dodged the attack from " + fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + ".", "good")
		return
	var dm := maxi(1, int(round((float(n[&"atk"]) + float(Ents.job_flat(n, "atk"))) * (0.85 + STATE.rng.rnd() * 0.3) - (float(derived[&"def"]) + float(guard_val(h)) + float(Ents.job_flat(h, "def"))) * 0.5)))
	n[&"job_hit_t"] = int(STATE.state[&"turn"])
	LOG.log_line(fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + " hits you for " + str(dm) + " damage.", "bad")
	hurt_hero(dm, "", fac_label(str(n[&"fac"])) + " " + str(n[&"name"]))

static func mob_shoot(m: Dictionary) -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	if not Path.los_clear(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])):
		AI.step_toward(m, h[&"pos"])
		return
	var block = shot_first_block(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
	if int(m[&"ammo"]) > 0:
		m[&"ammo"] = int(m[&"ammo"]) - 1
	m[&"mark"] = 8
	m[&"player_aggressor"] = 1
	fac_aggro_set(m[&"fac"])
	var dm0 := maxi(1, int(round(float(m[&"atk"]) * 0.8 * (0.85 + STATE.rng.rnd() * 0.3) - float(derived[&"def"]) * 0.3)))
	if block != null and block[&"kind"] != "ent":
		shot_absorb(block, dm0, str(m[&"name"]))
		LOG.log_line(str(m[&"name"]) + " shoots, but something in the way takes the hit.")
		return
	if block != null and block[&"kind"] == "ent" and block.get(&"ent_at", null) != null:
		var blocker: Variant = block[&"ent_at"]
		blocker[&"hp"] = int(blocker[&"hp"]) - dm0
		blocker[&"mark"] = 8
		taunt_set(blocker, "mob", int(m[&"id"]))
		LOG.log_line(str(m[&"name"]) + " shoots, but " + str(blocker[&"name"]) + " in the way takes the hit.", "bad")
		if WORLD.npc_at(int(blocker[&"x"]), int(blocker[&"y"])) == blocker:
			npc_die(blocker, str(m[&"name"]))
		elif int(blocker[&"hp"]) <= 0:
			mob_die(blocker, str(m[&"name"]))
		return
	if STATE.rng.chance(Hero.dodge_chance_of(int(derived[&"dodge"]), Hero.ent_crit_rating(m)) / 100.0):
		LOG.log_line("You dodged the ranged shot from " + str(m[&"name"]) + ".", "good")
		return
	LOG.log_line(str(m[&"name"]) + " shoots you for " + str(dm0) + " damage.", "bad")
	hurt_hero(dm0, "", "a shot from " + str(m[&"name"]))

static func npc_shoot_player(n: Dictionary) -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	if not Path.los_clear(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])):
		AI.step_toward(n, h[&"pos"])
		return
	var block = shot_first_block(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
	if int(n[&"ammo"]) > 0:
		n[&"ammo"] = int(n[&"ammo"]) - 1
	n[&"player_aggressor"] = 1
	fac_aggro_set(n[&"fac"])
	var dm0 := maxi(1, int(round(float(n[&"atk"]) * 0.8 * (0.85 + STATE.rng.rnd() * 0.3) - float(derived[&"def"]) * 0.3)))
	if block != null and block[&"kind"] != "ent":
		shot_absorb(block, dm0, str(n[&"name"]))
		return
	if STATE.rng.chance(Hero.dodge_chance_of(int(derived[&"dodge"]), Hero.ent_crit_rating(n)) / 100.0):
		LOG.log_line("You dodged the ranged shot from " + fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + ".", "good")
		return
	LOG.log_line(fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + " shoots you for " + str(dm0) + " damage.", "bad")
	hurt_hero(dm0, "", "a shot from " + fac_label(str(n[&"fac"])) + " " + str(n[&"name"]))

static func player_ranged_shot(target) -> void:
	var h = STATE.hero()
	var w = Hero.ranged_weapon_of(h)
	if w == null or target == null:
		return
	var ai := -1
	for idx in range(h[&"bag"].size()):
		var wx: Dictionary = h[&"bag"][idx]
		if str(wx.get(&"kind", "")) == "ammo" and str(wx[&"name"]) == str(w.get(&"ammo", "")) and int(wx.get(&"n", 0)) > 0:
			ai = idx
			break
	if ai < 0:
		LOG.log_line("Shoot failed: no " + str(w.get(&"ammo", "ammo")) + " left.", "warn")
		return
	var ammo: Dictionary = h[&"bag"][ai]
	ammo[&"n"] = int(ammo[&"n"]) - 1
	Items.ammo_kg(ammo)
	if int(ammo[&"n"]) <= 0:
		h[&"bag"].remove_at(ai)
	var derived := Hero.calc_derived(h)
	var dm := maxi(1, int(round(float(derived[&"atk"]) * 0.8 * (0.85 + STATE.rng.rnd() * 0.3) - float(target[&"def"]) * 0.3)))
	var block = shot_first_block(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), int(target[&"x"]), int(target[&"y"]))
	if block != null and block[&"kind"] == "ent" and block.get(&"ent_at", null) != null and block[&"ent_at"] != target:
		var blocker: Variant = block[&"ent_at"]
		blocker[&"hp"] = int(blocker[&"hp"]) - dm
		blocker[&"mark"] = 8
		taunt_set(blocker, "player", int(h[&"id"]))
		LOG.log_line("You shoot, but " + str(blocker[&"name"]) + " in the way takes the hit for " + str(dm) + ".", "")
		if WORLD.npc_at(int(blocker[&"x"]), int(blocker[&"y"])) == blocker:
			npc_player_aggro(blocker)
		ent_slain(blocker, "player")
		Turn.end_turn()
		return
	if block != null and block[&"kind"] != "ent":
		shot_absorb(block, dm, "player")
		Turn.end_turn()
		return
	target[&"hp"] = int(target[&"hp"]) - dm
	target[&"mark"] = 8
	taunt_set(target, "player", int(h[&"id"]))
	LOG.log_line("You shoot " + str(target[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(target[&"hp"]))) + "/" + str(target[&"hp_max"]) + " HP).")
	if WORLD.npc_at(int(target[&"x"]), int(target[&"y"])) == target:
		npc_player_aggro(target)
	ent_slain(target, "player")
	Turn.end_turn()
	SFX.play("shoot")

static func ent_drop_inv(wx: int, wy: int, inv: Array) -> void:
	for it in inv:
		if it == null:
			continue
		if str(it.get(&"kind", "")) == "ammo" and int(it.get(&"n", 0)) <= 0:
			continue
		WORLD.world[&"ground"].append({"kind": "item", "x": wx, "y": wy, "it": it})

static func drop_held_gear(m: Dictionary) -> void:
	var held: Variant = m.get(&"gear", {}).get(&"hand_r", null)
	if held == null or not held.has(&"kind"):
		return
	var out := STATE.rng.rnd()
	if out < 0.2:
		if WORLD.vis_has(int(m[&"x"]), int(m[&"y"])):
			LOG.log_line("The " + str(held[&"name"]) + " its bearer carried shatters on the ground — nothing left.", "sys")
		return
	if out < 0.45:
		held[&"cond"] = STATE.rng.roll(10, 45)
		Hero.derived_dirty()
	elif out < 0.6:
		held[&"cond"] = STATE.rng.roll(46, 75)
		Hero.derived_dirty()
	if held.has(&"cond") and int(held[&"cond"]) <= 0:
		if WORLD.vis_has(int(m[&"x"]), int(m[&"y"])):
			LOG.log_line("The " + str(held[&"name"]) + " breaks beyond field repair.", "sys")
		return
	WORLD.world[&"ground"].append({"kind": "item", "x": int(m[&"x"]), "y": int(m[&"y"]), "it": held})
	if held.has(&"cond") and int(held[&"cond"]) < 100 and WORLD.vis_has(int(m[&"x"]), int(m[&"y"])):
		LOG.log_line("The " + str(held[&"name"]) + " clatters down, worn to " + str(held[&"cond"]) + "% condition.", "sys")

static func mob_corpse_name(m: Dictionary) -> Variant:
	if str(m[&"fac"]) == "undead" or str(m[&"fac"]) == "riftspawn":
		return null
	if str(m[&"fac"]) == "beast":
		return "beast corpse"
	return "humanoid corpse"

static func mob_die(m: Dictionary, killer: String = "") -> void:
	var by := killer
	if killer == "":
		by = "player"
	LOG.log_line("Died: " + str(m[&"name"]) + ". Killer: " + by + ".", "good")
	Needs.fauna_witness_death(int(m[&"x"]), int(m[&"y"]), killer == "")
	if killer == "":
		Ach.counters[&"kills"] = int(Ach.counters.get(&"kills", 0)) + 1
		gain_xp(int(m.get(&"xp", 2)))
	var animal: bool = str(m[&"fac"]) == "beast" or m.get(&"prey", 0)
	if int(m.get(&"gold", 0)) > 0:
		WORLD.world[&"ground"].append({"kind": "gold", "x": int(m[&"x"]), "y": int(m[&"y"]), "n": int(m[&"gold"])})
	ent_drop_inv(int(m[&"x"]), int(m[&"y"]), m.get(&"inv", []))
	if m.get(&"gear", {}).has(&"hand_r") and m[&"gear"][&"hand_r"] != null:
		drop_held_gear(m)
	var corpse_name = mob_corpse_name(m)
	if corpse_name != null:
		if m.get(&"prey", 0) or STATE.rng.chance(0.5):
			WORLD.world[&"ground"].append({"kind": "item", "x": int(m[&"x"]), "y": int(m[&"y"]), "it": Items.gen_corpse(corpse_name)})
			if WORLD.vis_has(int(m[&"x"]), int(m[&"y"])):
				LOG.log_line("The body falls — a whole corpse, still warm.", "good")
		elif (str(m[&"fac"]) == "beast" or str(m[&"fac"]) == "bandit") and STATE.rng.chance(0.5):
			WORLD.world[&"ground"].append({"kind": "item", "x": int(m[&"x"]), "y": int(m[&"y"]), "it": Items.gen_raw_meat()})
			if WORLD.vis_has(int(m[&"x"]), int(m[&"y"])):
				LOG.log_line("The carcass yields raw meat. Cook it before eating.", "good")
	var h = STATE.hero()
	var loot_p := 0.18 + float(h[&"stats"].get(&"luk", 5)) * 0.008 + float(STATE.state[&"dials"].get(&"loot", 1.0)) * 0.08 + float(Hero.tree_rank(h, "forage1")) * 0.05
	if not animal and STATE.rng.chance(loot_p):
		var it := Items.gen_item(maxi(1, int(round(float(m.get(&"danger", 1)) * 0.7))), "")
		WORLD.world[&"ground"].append({"kind": "item", "x": int(m[&"x"]), "y": int(m[&"y"]), "it": it})
	if m.get(&"boss", false):
		Ach.counters[&"bosses"] = int(Ach.counters.get(&"bosses", 0)) + 1
		fame(2)
		LOG.log_line("Boss died: " + str(m[&"name"]) + ".", "sys")
		var goal: Dictionary = Quests.goal_for(int(STATE.state[&"act"]))
		if int(m.get(&"goal", 0)) == int(STATE.state[&"act"]) and goal[&"t"] == "slay":
			Quests.goal_done()
	WORLD.world[&"mobs"].erase(m)
	WORLD.ent_pack_epoch += 1
	WORLD.world[&"ix_dirty"] = true
	Ach.ach_count()

static func npc_die(n: Dictionary, killer: String = "") -> void:
	if n.get(&"spec", 0):
		Quests.spec_death_record(n, killer)
		if n.get(&"tn", "") != "":
			if not STATE.state[&"dead_tn"].has(n[&"tn"]):
				STATE.state[&"dead_tn"].append(n[&"tn"])
		LOG.log_line("The reborn ring on " + str(n[&"name"]) + " flares — the body fades, bound for home to rise at dawn.", "sys")
		WORLD.world[&"npcs"].erase(n)
		WORLD.ent_pack_epoch += 1
		WORLD.world[&"ix_dirty"] = true
		return
	var by := killer
	if killer == "":
		by = "unknown"
	LOG.log_line("NPC died: " + fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + ". Killer: " + by + ".", "warn")
	if n.get(&"tn", "") != "":
		if not STATE.state[&"dead_tn"].has(n[&"tn"]):
			STATE.state[&"dead_tn"].append(n[&"tn"])
	ent_drop_inv(int(n[&"x"]), int(n[&"y"]), n.get(&"inv", []))
	if n.get(&"stock", []).size() > 0:
		WORLD.world[&"ground"].append({"kind": "item", "x": int(n[&"x"]), "y": int(n[&"y"]), "it": STATE.rng.pick(n[&"stock"])})
	WORLD.world[&"ground"].append({"kind": "item", "x": int(n[&"x"]), "y": int(n[&"y"]), "it": Items.gen_corpse("humanoid corpse")})
	WORLD.world[&"npcs"].erase(n)
	WORLD.ent_pack_epoch += 1
	WORLD.world[&"ix_dirty"] = true

static func rift_spawn_tick() -> void:
	var h = STATE.hero()
	for p in WORLD.world[&"pois"]:
		if p[&"k"] != "rift" or p.get(&"sealed", 0):
			continue
		if Rng.dist(int(p[&"x"]), int(p[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > 50:
			continue
		if not STATE.rng.chance(0.3):
			continue
		var n := STATE.rng.roll(1, 2)
		for idx in range(n):
			var ang := STATE.rng.rnd() * PI * 2.0
			var rad := STATE.rng.roll(1, 3)
			var wx: int = int(p[&"x"]) + int(round(cos(ang) * float(rad)))
			var wy: int = int(p[&"y"]) + int(round(sin(ang) * float(rad)))
			if not WORLD.passable(wx, wy) or WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
				continue
			if Rng.dist(wx, wy, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) < 10:
				continue
			if WORLD.safe_zone_at(wx, wy):
				continue
			var m := Ents.gen_mob(WORLD.danger_at(wx, wy), false, "")
			m[&"x"] = wx
			m[&"y"] = wy
			WORLD.add_mob(m)
			if WORLD.vis_has(wx, wy):
				LOG.log_line("Something crawls out of the rift.", "warn")

static func reborn_revive() -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	set_hp(int(round(float(derived[&"hp_max"]) * 0.5)))
	h[&"stam"] = int(derived[&"stam_max"])
	h[&"poison"] = null
	h[&"buff"] = {}
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) > 0 and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) <= 7 and stance(str(m[&"fac"]), "player") < 0:
			m[&"calm"] = maxi(int(m.get(&"calm", 0)), 4)
	LOG.log_line("You died and were reborn on the spot. World, tiles and items stay as they were.", "bad", "player")
	LOG.notify("Reborn at half health")
	WORLD.fov()
	Store.auto_save()

static func easy_revive() -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	set_hp(int(round(float(derived[&"hp_max"]) * 0.6)))
	h[&"stam"] = int(derived[&"stam_max"])
	h[&"poison"] = null
	h[&"buff"] = {}
	var cp: Variant = STATE.state.get(&"checkpoint", null)
	if cp != null and cp.has(&"S") and cp[&"S"].has(&"hero"):
		h[&"pos"] = Rng.clone(cp[&"S"][&"hero"][&"pos"])
	else:
		var t = WORLD.nearest_town()
		if t != null:
			h[&"pos"] = {"x": int(t[&"x"]), "y": int(t[&"y"]), "z": 0}
	WORLD.swap_world_layer(int(h[&"pos"].get(&"z", 0)))
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) > 0 and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) <= 8 and stance(str(m[&"fac"]), "player") < 0:
			m[&"calm"] = maxi(int(m.get(&"calm", 0)), 5)
	WORLD.ensure_chunks()
	LOG.log_line("You died on Easy and wake at the last checkpoint. Gear, stats and explored map are all kept.", "bad", "player")
	LOG.notify("Easy revive at checkpoint")
	WORLD.fov()
	Store.auto_save()
