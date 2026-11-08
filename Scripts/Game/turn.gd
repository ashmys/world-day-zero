class_name Turn
extends RefCounted

const SLEEP_TURNS: int = 480
const PH_HEAD: int = 0
const PH_MOBS: int = 1
const PH_NPCS: int = 2
const PH_TAIL: int = 3

static var frame_budget_us: int = -1
static var _active: bool = false
static var _queued: int = 0
static var _phase: int = PH_HEAD
static var _abort: bool = false
static var _in_drain: bool = false
static var _fp_frame: int = -1
static var _fp_deadline: int = 0
static var _sleep_pending: bool = false

static func tick_buffs() -> void:
	var h = STATE.hero()
	var expired := []
	for key in h[&"buff"].keys():
		h[&"buff"][key][&"t"] = int(h[&"buff"][key][&"t"]) - 1
		if int(h[&"buff"][key][&"t"]) <= 0:
			if key == "def":
				LOG.log_line("Guard stance fades.")
			expired.append(key)
	for key in expired:
		h[&"buff"].erase(key)

static func prune_world() -> void:
	var h = STATE.hero()
	var idx: int = WORLD.world[&"mobs"].size() - 1
	while idx >= 0:
		var m: Dictionary = WORLD.world[&"mobs"][idx]
		if m.get(&"boss", false) or m.get(&"rival_mob", false) or m.get(&"goal", 0) or Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) < 70:
			idx -= 1
			continue
		WORLD.world[&"mobs"].remove_at(idx)
		idx -= 1
	idx = WORLD.world[&"ground"].size() - 1
	while idx >= 0:
		var g: Dictionary = WORLD.world[&"ground"][idx]
		if g.get(&"goal", 0) or Rng.dist(int(g[&"x"]), int(g[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) < 70:
			idx -= 1
			continue
		WORLD.world[&"ground"].remove_at(idx)
		idx -= 1
	idx = WORLD.world[&"npcs"].size() - 1
	while idx >= 0:
		var n: Dictionary = WORLD.world[&"npcs"][idx]
		if not n.get(&"wander", 0) or Rng.dist(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) < 70:
			idx -= 1
			continue
		WORLD.world[&"npcs"].remove_at(idx)
		idx -= 1
	WORLD.world[&"ix_dirty"] = true

static func npc_stock_tick() -> void:
	var h = STATE.hero()
	var daily: bool = int(STATE.state[&"turn"]) % 1440 == 0
	for n in WORLD.world[&"npcs"]:
		if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > 70:
			continue
		if daily:
			Ents.town_economy_ent(n)
		if n.get(&"stock", []).is_empty():
			continue
		for it in n[&"stock"]:
			if it == null:
				continue
			if not it.get(&"sold_t", 0) or int(STATE.state[&"turn"]) < int(it[&"sold_t"]):
				continue
			it[&"sold_t"] = 0
			it[&"n"] = int(it.get(&"n0", 1))
			Items.stack_kg(it)
		npc_sold_to_gold(n)

static func npc_sold_to_gold(n: Dictionary) -> int:
	var inv: Array = n.get(&"inv", [])
	if inv.is_empty():
		return 0
	var total := 0
	for it in inv:
		if it == null:
			continue
		total += maxi(1, int(round(float(it.get(&"price", 2)) * 0.4 * float(it.get(&"n", 1)))))
	n[&"inv"] = []
	n[&"gold"] = maxi(0, int(n.get(&"gold", 0)) + total)
	if WORLD.vis_has(int(n[&"x"]), int(n[&"y"])):
		LOG.log_line(str(n[&"name"]) + " turns the goods you sold into " + str(total) + " gold as their stock restocks.", "sys")
	return total

static func town_npc_tick() -> void:
	if STATE.state == null or STATE.hero() == null or WORLD.world[&"towns"].is_empty():
		return
	var h = STATE.hero()
	if not STATE.state.has(&"dead_tn"):
		STATE.state[&"dead_tn"] = []
	for reg in WORLD.world[&"towns"]:
		if Rng.dist(int(reg[&"x"]), int(reg[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > int(reg.get(&"r", DATA.TOWN_R)) + 8:
			continue
		for slot in Towns.town_npc_slots(reg):
			if Towns.npc_by_tn(slot[&"tn"]) != null:
				continue
			if STATE.state[&"dead_tn"].has(slot[&"tn"]):
				continue
			if WORLD.npc_at(int(slot[&"x"]), int(slot[&"y"])) != null or WORLD.mob_at(int(slot[&"x"]), int(slot[&"y"])) != null:
				continue
			if slot[&"kind"] == "villager" and not WORLD.passable(int(slot[&"x"]), int(slot[&"y"])):
				continue
			var made = Towns.town_npc_make(reg, slot)
			WORLD.add_npc(made)
		TownLife.town_arrival_tick(reg)
		TownLife.town_birth_tick(reg)
	for n in WORLD.world[&"npcs"]:
		if n.get(&"tn", "") == "" or n.get(&"child", 0):
			continue
		if str(n[&"fac"]) != "town":
			continue
		if n.get(&"adv", 0) or str(n[&"role"]) == "raider":
			continue
		if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) > DATA.TOWN_R + 12:
			continue
		if str(n.get(&"role", "")) == "merch" or str(n.get(&"job", "")) == "merchant":
			Ents.food_market_restock(n)
		if n.has(&"chest_key") and str(n[&"chest_key"]) != "":
			continue
		TownLife.town_chest_place(n)

static func frame_deadline() -> int:
	if frame_budget_us < 0:
		return -1
	var f := Engine.get_process_frames()
	if _fp_frame != f:
		_fp_frame = f
		_fp_deadline = Time.get_ticks_usec() + frame_budget_us
	return _fp_deadline

static func deadline_hit(deadline: int) -> bool:
	if deadline < 0:
		return false
	return Time.get_ticks_usec() >= deadline

static func end_turn() -> void:
	if STATE.state == null or STATE.state.get(&"dying", 0):
		return
	if _active or _in_drain:
		_queued += 1
		return
	_turn_start()
	_drain_all(frame_deadline())

static func end_turn_sync() -> void:
	if STATE.state == null:
		return
	if not _active:
		if STATE.state.get(&"dying", 0):
			return
		_turn_start()
	_drain_all(-1)

static func turn_busy() -> bool:
	return _active

static func pump() -> void:
	if STATE.state == null:
		return
	_drain_all(frame_deadline())

static func reset_sched() -> void:
	_active = false
	_queued = 0
	_phase = PH_HEAD
	_abort = false
	_sleep_pending = false
	WORLD.reset_fov_sched()

static func _drain_all(deadline: int) -> void:
	if _in_drain:
		return
	_in_drain = true
	while true:
		if WORLD.fov_busy():
			WORLD.fov_pump(deadline)
		if not _active:
			break
		if _pump_turn(deadline):
			continue
		break
	_in_drain = false

static func _pump_turn(deadline: int) -> bool:
	while true:
		if deadline_hit(deadline):
			return false
		var done := false
		if _phase == PH_HEAD:
			done = _turn_head()
		elif _phase == PH_MOBS:
			done = AI._mobs_pump(deadline)
		elif _phase == PH_NPCS:
			done = AI._npcs_pump(deadline)
		else:
			done = _turn_tail()
		if not done:
			return false
		_phase += 1
		if _phase == PH_MOBS:
			AI._mobs_begin()
		elif _phase == PH_NPCS:
			AI._npcs_begin()
		if _abort or _phase > PH_TAIL:
			_turn_finish()
			return true
	return false

static func _turn_start() -> void:
	_active = true
	_phase = PH_HEAD
	_abort = false
	STATE.state[&"turn"] = int(STATE.state[&"turn"]) + 1
	tick_buffs()
	STATE.advance_time()

static func _turn_head() -> bool:
	var h = STATE.hero()
	if STATE.state[&"phase"] == "play":
		Needs.needs_hero_tick()
	if STATE.state[&"phase"] == "play":
		Needs.needs_entities_tick()
	if h.get(&"poison", null) != null:
		var pd := int(h[&"poison"][&"d"])
		Combat.hero_cause("Died of poison.")
		Combat.add_hp(-pd, "Poison deals " + str(pd) + " damage to you.")
		h[&"poison"][&"t"] = int(h[&"poison"][&"t"]) - 1
		if int(h[&"poison"][&"t"]) <= 0:
			h[&"poison"] = null
			LOG.log_line("The poison runs its course.", "good")
		if STATE.state[&"phase"] != "play":
			_abort = true
			return true
	if STATE.state[&"phase"] == "play":
		Needs.needs_regen_tick()
	if STATE.state[&"phase"] == "play" and Skills.job_skill_id_of(h) in ["mend", "bless", "knit"]:
		var hder := Hero.calc_derived(h)
		if int(h[&"hp"]) < int(hder[&"hp_max"]):
			h[&"hp"] = mini(int(hder[&"hp_max"]), int(h[&"hp"]) + 1)
	if h[&"buff"].has(&"echo"):
		var m = Act.adj_mob()
		if m != null and Path.melee_line(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), int(m[&"x"]), int(m[&"y"])):
			var dm := maxi(1, int(round(float(Hero.calc_derived(h)[&"atk"]) * 0.5)))
			m[&"hp"] = int(m[&"hp"]) - dm
			LOG.log_line("Echo spirit hits " + str(m[&"name"]) + " for " + str(dm) + ".")
			if int(m[&"hp"]) <= 0:
				Combat.mob_die(m, "")
	return true

static func _turn_tail() -> bool:
	if STATE.state[&"phase"] == "play":
		Quests.allies_tick()
	Quests.quest_tick()
	if int(STATE.state[&"turn"]) % 40 == 0 and (STATE.state[&"npcs"][&"comps"] as Array).size() > 0 and STATE.rng.chance(0.5):
		var comp: Dictionary = STATE.rng.pick(STATE.state[&"npcs"][&"comps"])
		comp[&"bond"] = int(comp.get(&"bond", 0)) + 1
		if int(comp[&"bond"]) >= 5:
			Ach.ach_earn("bond5")
	if int(STATE.state[&"turn"]) % 40 == 0:
		TownLife.marriage_love_tick()
	if WORLD.z() < 1:
		Adventurer.adv_stash_tick()
		if int(STATE.state[&"turn"]) % 10 == 0:
			town_npc_tick()
		if int(STATE.state[&"turn"]) % 40 == 0:
			Combat.rift_spawn_tick()
		if int(STATE.state[&"turn"]) % 20 == 0:
			Needs.town_bury_tick()
		if int(STATE.state[&"turn"]) % 60 == 0:
			npc_stock_tick()
		if int(STATE.state[&"turn"]) % 120 == 0:
			Pop.fauna_spawn_tick()
		if int(STATE.state[&"turn"]) % 180 == 0:
			Adventurer.adv_spawn_tick()
	if int(STATE.state[&"turn"]) % 720 == 0:
		Needs.needs_ill_roll_tick()
	Needs.needs_ill_drip_tick()
	if int(STATE.state[&"turn"]) % 2880 == 0:
		Needs.needs_age_tick()
	if int(STATE.state[&"turn"]) % 120 == 0:
		Combat.drift_relations()
	if int(STATE.state[&"turn"]) % 250 == 0:
		prune_world()
	Tilework.obj_regrow_tick()
	if int(STATE.state[&"turn"]) % 40 == 0:
		Tilework.terrain_growth_tick()
	WORLD.ground_clean()
	Ach.ach_count()
	return true

static func _turn_finish() -> void:
	_active = false
	_phase = PH_HEAD
	_abort = false
	if _queued > 0 and STATE.state != null and not STATE.state.get(&"dying", 0):
		_queued -= 1
		_turn_start()

static func sleep_regen_pct(kind: String) -> float:
	if kind == "bed":
		return 0.1
	if kind == "inn":
		return 0.06
	return 0.05

static func sleep_where_txt(kind: String) -> String:
	if kind == "bed":
		return "on a real bed"
	if kind == "inn":
		return "in a warm inn bed"
	return "by the campfire"

static func sleep_begin(kind: String) -> bool:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return false
	Walk.stop_walk()
	var h = STATE.hero()
	if int(h[&"hp"]) <= 0:
		return false
	STATE.state[&"sleep"] = {"kind": kind, "left": SLEEP_TURNS, "hp0": int(h[&"hp"]), "done": 0, "wound": 0}
	LOG.log_line("You settle down " + sleep_where_txt(kind) + " — eight hours of drifting off. Any wound snaps you awake.", "sys")
	return true

static func sleep_process(batch_turns: int = -1) -> bool:
	if STATE.state == null or STATE.state.get(&"sleep", null) == null:
		_sleep_pending = false
		return false
	if batch_turns >= 0:
		return _sleep_batch(batch_turns)
	frame_budget_us = 12000
	var t0 := Time.get_ticks_usec()
	while Time.get_ticks_usec() - t0 <= 6000:
		if _sleep_pending:
			if _active:
				_drain_all(frame_deadline())
				return true
			_sleep_pending = false
			if not _sleep_after_turn():
				return false
			continue
		_sleep_start_turn()
		if _active:
			return true
	return true

static func _sleep_batch(batch_turns: int) -> bool:
	var t0 := Time.get_ticks_usec()
	for idx in range(batch_turns):
		if idx > 0 and Time.get_ticks_usec() - t0 > 6000:
			return true
		if STATE.state.get(&"sleep", null) == null:
			return false
		STATE.state[&"sleep"][&"left"] = int(STATE.state[&"sleep"][&"left"]) - 1
		STATE.state[&"sleep"][&"done"] = int(STATE.state[&"sleep"][&"done"]) + 1
		end_turn_sync()
		if not _sleep_after_turn():
			return false
	return true

static func _sleep_start_turn() -> void:
	_sleep_pending = true
	STATE.state[&"sleep"][&"left"] = int(STATE.state[&"sleep"][&"left"]) - 1
	STATE.state[&"sleep"][&"done"] = int(STATE.state[&"sleep"][&"done"]) + 1
	end_turn()

static func _sleep_after_turn() -> bool:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		STATE.state[&"sleep"] = null
		return false
	var h = STATE.hero()
	if int(STATE.state[&"sleep"].get(&"wound", 0)) or int(h[&"hp"]) < int(STATE.state[&"sleep"][&"hp0"]):
		sleep_interrupt()
		return false
	STATE.state[&"sleep"][&"hp0"] = mini(int(STATE.state[&"sleep"][&"hp0"]), int(h[&"hp"]))
	if int(STATE.state[&"turn"]) % 60 == 0:
		var derived := Hero.calc_derived(h)
		var hp_pct := sleep_regen_pct(str(STATE.state[&"sleep"][&"kind"]))
		Combat.set_hp(mini(int(derived[&"hp_max"]), int(h[&"hp"]) + maxi(1, int(round(float(derived[&"hp_max"]) * hp_pct)))))
		h[&"mp"] = mini(int(derived[&"mp_max"]), int(h[&"mp"]) + maxi(1, int(round(float(derived[&"mp_max"]) * (hp_pct + 0.01)))))
		h[&"stam"] = mini(int(derived[&"stam_max"]), int(h[&"stam"]) + int(round(float(derived[&"stam_max"]) * 0.2)))
	if int(STATE.state[&"sleep"][&"left"]) <= 0:
		sleep_finish()
		return false
	return true

static func danger_now() -> int:
	var h = STATE.hero()
	return WORLD.danger_at(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))

static func sleep_interrupt() -> void:
	var kind: String = "camp"
	if STATE.state.get(&"sleep", null) != null:
		kind = str(STATE.state[&"sleep"][&"kind"])
	STATE.state[&"sleep"] = null
	LOG.log_line("Pain tears you out of your sleep — you are awake, and it found you.", "bad")
	LOG.notify("Sleep interrupted")
	if kind == "camp" and STATE.rng.chance(0.5):
		var n := STATE.rng.roll(1, 2) + int(float(danger_now()) / 5.0)
		for idx in range(n):
			Act.spawn_near(Ents.gen_mob(danger_now(), false, ""))
	WORLD.fov()

static func sleep_finish() -> void:
	var kind: String = "camp"
	if STATE.state.get(&"sleep", null) != null:
		kind = str(STATE.state[&"sleep"][&"kind"])
	var hours := 8
	if STATE.state.get(&"sleep", null) != null:
		hours = int(round(float(STATE.state[&"sleep"][&"done"]) / 60.0))
	STATE.state[&"sleep"] = null
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	h[&"stam"] = int(derived[&"stam_max"])
	var end_pct := 0.15
	if kind == "bed":
		end_pct = 0.25
	Combat.set_hp(mini(int(derived[&"hp_max"]), int(h[&"hp"]) + int(round(float(derived[&"hp_max"]) * end_pct))))
	h[&"mp"] = mini(int(derived[&"mp_max"]), int(h[&"mp"]) + int(round(float(derived[&"mp_max"]) * end_pct)))
	if kind == "inn" or kind == "bed":
		Needs.healer_cure_ills()
	LOG.log_line("You slept about " + str(hours) + " hours " + sleep_where_txt(kind) + ". Stamina restored, wounds knit, day " + str(STATE.state[&"day"]) + ", " + STATE.day_time_text() + ".", "good")
	sleep_mobs_respawn()
	Store.set_checkpoint()
	Store.auto_save()
	WORLD.fov()

static func sleep_mobs_respawn() -> void:
	var h = STATE.hero()
	var n := STATE.rng.roll(1, 2)
	for idx in range(n):
		for count in range(30):
			var wx: int = int(h[&"pos"][&"x"]) + STATE.rng.roll(-20, 20)
			var wy: int = int(h[&"pos"][&"y"]) + STATE.rng.roll(-20, 20)
			if not WORLD.passable(wx, wy) or not WORLD.is_wild(wx, wy) or WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
				continue
			if WORLD.safe_zone_at(wx, wy):
				continue
			if Rng.dist(wx, wy, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) < 15:
				continue
			if WORLD.mob_near(wx, wy, 4):
				continue
			var m := Ents.gen_mob(WORLD.danger_at(wx, wy), false, "")
			m[&"x"] = wx
			m[&"y"] = wy
			WORLD.add_mob(m)
			break

static func sleep_wake() -> void:
	if STATE.state == null or STATE.state.get(&"sleep", null) == null:
		return
	STATE.state[&"sleep"] = null
	LOG.log_line("You stretch and get up before the hours run out.", "sys")
	WORLD.fov()

static func sleep_move_break() -> bool:
	if STATE.state == null or STATE.state.get(&"sleep", null) == null:
		return false
	STATE.state[&"sleep"] = null
	LOG.log_line("You move, so the sleep ends — you are up and about.", "sys")
	WORLD.fov()
	return true
