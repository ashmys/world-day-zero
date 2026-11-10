class_name StateStore
extends Node

const DAY_LEN: int = 1440
const DAWN_END: int = 300
const DAY_END: int = 1080
const DUSK_END: int = 1200
const DUSK_SPAN: int = 120
const MOON_CYCLE: int = 8
const MOON_LIGHTS: Array[float] = [1.0, 0.72, 0.45, 0.2, 0.05, 0.2, 0.45, 0.72]
const MOON_NAMES: Array[String] = ["full", "waning gibbous", "last quarter", "waning crescent", "new", "waxing crescent", "first quarter", "waxing gibbous"]

var state: Variant = null
var rng := Rng.new()
var uid_n: int = 1
var node: Variant = null
var _ambient_day: int = -1
var _ambient_clock: int = -1
var _ambient_depth: int = -1
var _ambient_value: float = 0.0

signal state_changed

func _ready() -> void:
	rng.set_seed("boot")

func uid() -> int:
	uid_n += 1
	return uid_n - 1

func hero() -> Variant:
	if state == null:
		return null
	return state.get(&"hero", null)

func reset_uid() -> void:
	uid_n = 1

func bump_uid(list: Array) -> void:
	for ev in list:
		if ev is Dictionary and ev.has(&"id") and int(ev[&"id"]) >= uid_n:
			uid_n = int(ev[&"id"]) + 1

func new_state(obj: Dictionary) -> void:
	rng.set_seed(obj.get(&"seed", rng.rand_seed_text()))
	reset_uid()
	state = {
		"v": 4,
		"seed_text": rng.seed_text,
		"seed_base": Rng.hash_str(rng.seed_text),
		"mode": obj.get(&"mode", "normal"),
		"size": obj.get(&"size", 3),
		"act": 1,
		"permadeath": obj.get(&"permadeath", false),
		"endless": obj.get(&"endless", false),
		"npcs_on": obj.get(&"npcs_on", true),
		"flavor": obj.get(&"flavor", {"fan": 2, "grim": 2, "sys": 2}),
		"dials": obj.get(&"dials", {"mob": 1.0, "loot": 1.0, "danger": 1.0}),
		"world": {"name": gen_world_name()},
		"flags": {},
		"hints": {},
		"intro_seen": 0,
		"day": 1,
		"time": {"clock": 360},
		"rel": {},
		"fac_aggro": {},
		"turn": 0,
		"steps": 0,
		"floors": 0,
		"npcs": {"comps": [], "love": null, "rival": null},
		"quests": {"side": [], "done": []},
		"searched": {},
		"spot": {},
		"rel_known": {},
		"act_bosses": [],
		"act_goals": [],
		"twist_queue": [],
		"twists": [],
		"threat": null,
		"phase": "play",
		"known": 0,
		"seen_towns": [],
		"met": {},
		"npc_rel": {},
		"obj_dead": {},
		"extra_objs": {},
		"doors": {},
		"bed_claims": {},
		"chest_store": {},
		"obj_regrow": {},
		"grow_count": {},
		"sleep": null,
		"ev_cd": 0,
		"checkpoint": null,
		"rough_known": {},
		"death_cause": "",
		"dev_run": 0,
		"counter_debt": 0,
		"house_claims": {},
		"dead_specials": {},
		"dead_tn": [],
		"slot": "auto",
		"spawn_town": obj.get(&"spawn", "town") == "town",
	}
	state_changed.emit()

func eff_mob() -> float:
	var m: float = float(state[&"dials"].get(&"mob", 1.0))
	for tw in state[&"twists"]:
		if tw.get(&"fx", {}).has(&"mob"):
			m += float(tw[&"fx"][&"mob"])
	return m

func eff_price() -> float:
	var p := 1.0
	for tw in state[&"twists"]:
		if tw.get(&"fx", {}).has(&"price"):
			p *= float(tw[&"fx"][&"price"])
	return p

func flavor_key() -> String:
	var mix: Dictionary = state[&"flavor"]
	var tot := 0.0
	for key in mix.keys():
		tot += float(mix[key])
	if tot <= 0.0:
		return "fan"
	var roll_v := rng.rnd() * tot
	var acc := 0.0
	for key in mix.keys():
		acc += float(mix[key])
		if roll_v < acc:
			return key
	return "fan"

func gen_name(flav: String = "") -> String:
	if flav == "":
		flav = flavor_key()
	var nm: Dictionary = DATA.names[&"names"].get(flav, DATA.names[&"names"][&"fan"])
	var r := rng.rnd()
	if r < 0.03 and nm.get(&"rare", []).size() > 0:
		return rng.pick(nm[&"rare"])
	var n: String = rng.pick(nm[&"first"])
	if r < 0.13 and nm[&"epi"].size() > 0:
		return n + ", " + rng.pick(nm[&"epi"])
	if rng.chance(0.5) and nm[&"epi"].size() > 0:
		n += " " + rng.pick(nm[&"epi"])
	return n

func gen_world_name() -> String:
	var p: String = rng.pick(DATA.names[&"worlds"][&"pat"])
	return p.replace("{a}", rng.pick(DATA.names[&"worlds"][&"a"])).replace("{b}", rng.pick(DATA.names[&"worlds"][&"b"])).replace("{c}", rng.pick(DATA.names[&"worlds"][&"c"]))

func day_clock() -> int:
	return int(state[&"time"][&"clock"])

func day_phase() -> String:
	var c := day_clock()
	if c < DAWN_END:
		return "night"
	if c < DAWN_END + 120:
		return "dawn"
	if c < DAY_END:
		return "day"
	if c < DUSK_END:
		return "dusk"
	return "night"

func is_night() -> bool:
	return day_phase() == "night"

func moon_phase() -> int:
	return int(fposmod(state[&"day"] - 1, MOON_CYCLE))

func moon_light() -> float:
	return MOON_LIGHTS[moon_phase()]

func moon_name() -> String:
	return MOON_NAMES[moon_phase()]

func full_moon() -> bool:
	return moon_phase() == 0

func night_floor() -> float:
	return 0.12 + 0.33 * moon_light()

func ambient_light() -> float:
	var current_day := int(state[&"day"])
	var current_clock := day_clock()
	var current_depth := 0
	if WORLD.world != null:
		current_depth = int(WORLD.world.get(&"z", 0))
	if current_day == _ambient_day and current_clock == _ambient_clock and current_depth == _ambient_depth:
		return _ambient_value
	var value := 0.0
	if current_depth < 1:
		if current_clock >= DAWN_END + 120 and current_clock < DAY_END:
			value = 1.0
		elif current_clock >= DAWN_END and current_clock < DAWN_END + 120:
			var floor_light := night_floor()
			value = floor_light + (1.0 - floor_light) * (float(current_clock - DAWN_END) / 120.0)
		elif current_clock >= DAY_END and current_clock < DUSK_END:
			var floor_light2 := night_floor()
			value = 1.0 - (1.0 - floor_light2) * (float(current_clock - DAY_END) / float(DUSK_END - DAY_END))
		else:
			value = night_floor()
	_ambient_day = current_day
	_ambient_clock = current_clock
	_ambient_depth = current_depth
	_ambient_value = value
	return value

func night_dark() -> float:
	if WORLD.world != null and int(WORLD.world.get(&"z", 0)) >= 1:
		return 0.62
	var c := day_clock()
	var peak := 0.58 - 0.24 * moon_light()
	if c >= DAWN_END and c < DAY_END:
		return 0.0
	if c >= DAY_END and c < DUSK_END:
		return peak * (float(c - DAY_END) / float(DUSK_END - DAY_END))
	if c >= DUSK_END or c < DAWN_END:
		var til_dawn := 0
		if c < DAWN_END:
			til_dawn = DAWN_END - c
		else:
			til_dawn = DAY_LEN - c + DAWN_END
		if til_dawn >= DUSK_SPAN:
			return peak
		return peak * (float(til_dawn) / float(DUSK_SPAN))
	return peak

func advance_time() -> void:
	var before := day_phase()
	state[&"time"][&"clock"] = int(state[&"time"][&"clock"]) + 1
	if int(state[&"time"][&"clock"]) >= DAY_LEN:
		state[&"time"][&"clock"] = 0
		state[&"day"] = int(state[&"day"]) + 1
		LOG.log_line("Day " + str(state[&"day"]) + " begins.", "sys")
	var after := day_phase()
	if before != after:
		if after == "night":
			LOG.log_line("Night falls. Moon: " + moon_name() + ".", "sys")
			if moon_light() >= 0.7:
				LOG.log_line("Moonlight lifts visibility tonight.", "sys")
			elif moon_light() <= 0.1:
				LOG.log_line("New moon: the dark hides all that carries no light.", "sys")
		if after == "dawn":
			LOG.log_line("Sunrise. The sky lightens.", "sys")
		if after == "day":
			LOG.log_line("Full daylight.", "sys")
		if after == "dusk":
			LOG.log_line("Sunset. Light fades.", "sys")

func day_time_text() -> String:
	var c := day_clock()
	var hh := int(c / 60.0)
	var mm := c % 60
	return "%02d:%02d" % [hh, mm]

func hint(key: String, msg: String) -> void:
	if state == null or state[&"phase"] != "play":
		return
	if state[&"hints"].has(key):
		return
	state[&"hints"][key] = 1
	LOG.notify(msg)
