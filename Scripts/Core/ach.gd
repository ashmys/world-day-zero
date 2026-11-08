class_name AchStore
extends Node

var earned: Dictionary = {}
var seen: Dictionary = {}
var counters: Dictionary = {}
var endings: Dictionary = {}
var seeds: Array = []
var loaded: int = 0

const MODES: Array = [
	{"id": "easy", "name": "Easy", "desc": "Forgiving journey. Needs drain slower and enemies are weaker. On death you wake at the last checkpoint keeping gear, stats and every tile you explored.", "lock": "", "lock_ach": "", "lock_txt": ""},
	{"id": "normal", "name": "Normal", "desc": "The standard journey. Death rolls the world back to the last checkpoint.", "lock": "", "lock_ach": "", "lock_txt": ""},
	{"id": "hard", "name": "Hard", "desc": "Enemy power x1.35, richer loot x1.2 and needs drain x1.3 faster. Death still rolls back to checkpoints.", "lock": "normal", "lock_ach": "win1", "lock_txt": "Get any ending on Normal to unlock."},
	{"id": "nightmare", "name": "Nightmare", "desc": "Enemy power x1.8, loot x0.9, needs drain x1.6 faster, permadeath by default. Only for the stubborn.", "lock": "hard", "lock_ach": "hard1", "lock_txt": "Get any ending on Hard to unlock."},
	{"id": "roleplay", "name": "Roleplay", "desc": "Peaceful start. Every faction begins neutral or friendly toward you and drift never turns them hostile — aggression only grows from your own deeds.", "lock": "", "lock_ach": "", "lock_txt": ""},
	{"id": "random", "name": "Random", "desc": "Complete chaos — world, rules and even your character are rolled randomly. No creation screen.", "lock": "", "lock_ach": "", "lock_txt": ""},
	{"id": "custom", "name": "Custom", "desc": "Full custom character creation plus every game rule dial: enemy power, loot, danger, flavor, length and death rules.", "lock": "any", "lock_ach": "win1", "lock_txt": "Get any ending to unlock."},
]

func _ready() -> void:
	if counters.is_empty():
		counters = {"kills": 0, "bosses": 0, "gold": 0, "buys": 0, "floors": 0, "steps": 0, "towns": 0, "lairs": 0, "deaths": 0}
	load_ach()

func load_ach() -> void:
	var cfg := ConfigFile.new()
	if cfg.load("user://ach.cfg") != OK:
		return
	earned = cfg.get_value("ach", "earned", {})
	seen = cfg.get_value("ach", "seen", {})
	counters = cfg.get_value("ach", "counters", {})
	endings = cfg.get_value("ach", "endings", {})
	seeds = cfg.get_value("ach", "seeds", [])
	loaded = int(cfg.get_value("ach", "loaded", 0))

func save_ach() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("ach", "earned", earned)
	cfg.set_value("ach", "seen", seen)
	cfg.set_value("ach", "counters", counters)
	cfg.set_value("ach", "endings", endings)
	cfg.set_value("ach", "seeds", seeds)
	cfg.set_value("ach", "loaded", loaded)
	cfg.save("user://ach.cfg")

func ach_def(id: String) -> Variant:
	for a in DATA.achs:
		if str(a["id"]) == id:
			return a
	return null

func ach_blocked() -> bool:
	if STATE.state == null or not STATE.state.has("mode"):
		return false
	if str(STATE.state["mode"]) == "custom":
		return false
	if int(STATE.state.get("dev_run", 0)) == 1:
		return true
	if bool(SET.getv("dev_mode")):
		return true
	return false

func ach_earn(id: String) -> bool:
	if earned.has(id):
		return false
	if ach_blocked():
		return false
	var a: Variant = ach_def(id)
	if a == null:
		return false
	earned[id] = 1
	LOG.notify("Feat earned: " + str(a["name"]))
	save_ach()
	if STATE.state != null and str(STATE.state.get("phase", "")) == "play" and STATE.hero() != null and int(STATE.hero()["hp"]) > 0:
		Store.auto_save()
	return true

func ach_count() -> void:
	if int(counters.get("kills", 0)) >= 10:
		ach_earn("slay10")
	if int(counters.get("kills", 0)) >= 50:
		ach_earn("slay50")
	if int(counters.get("kills", 0)) >= 200:
		ach_earn("slay200")
	if int(counters.get("bosses", 0)) >= 5:
		ach_earn("boss5")
	if int(counters.get("buys", 0)) >= 10:
		ach_earn("trader")
	if int(counters.get("steps", 0)) >= 1000:
		ach_earn("walk1k")
	if int(counters.get("towns", 0)) >= 5:
		ach_earn("town5")
	if int(counters.get("lairs", 0)) >= 3:
		ach_earn("lair3")
	if int(counters.get("floors", 0)) >= 10:
		ach_earn("deep10")
	if STATE.state != null and STATE.hero() != null:
		if int(STATE.hero()["gold"]) >= 500:
			ach_earn("rich")
		if int(STATE.state["turn"]) >= 100:
			ach_earn("surv100")
		if int(STATE.state["act"]) >= 5:
			ach_earn("act5")
		if int(STATE.state["act"]) >= 8:
			ach_earn("act8")
		if (STATE.hero()["bag"] as Array).size() >= 10:
			ach_earn("cart")
		var bonded := false
		for c in STATE.state["npcs"]["comps"]:
			if int(c.get("bond", 0)) >= 5:
				bonded = true
		if bonded:
			ach_earn("bond5")

func ach_see_end(key: String) -> void:
	if ach_blocked():
		return
	seen[key] = 1
	var names := int(seen.keys().size())
	if names >= 3:
		ach_earn("end3")
	if names >= 8:
		ach_earn("end8")
	save_ach()

func ach_note_seed(text: String) -> void:
	if ach_blocked():
		return
	if not seeds.has(text):
		seeds.append(text)
	if seeds.size() >= 3:
		ach_earn("seeds3")
	save_ach()

func note_run_start() -> void:
	ach_earn("run1")
	ach_note_seed(str(STATE.state["seed_text"]))

func ach_snapshot() -> Dictionary:
	return {
		"earned": Rng.clone(earned),
		"seen": Rng.clone(seen),
		"endings": Rng.clone(endings),
		"counters": Rng.clone(counters),
		"seeds": seeds.duplicate(),
		"loaded": loaded,
	}

func ach_merge(snap: Dictionary) -> int:
	var add := 0
	if snap.has("earned"):
		for key in snap["earned"].keys():
			if not earned.has(str(key)):
				earned[str(key)] = 1
				add += 1
	if snap.has("seen"):
		for key in snap["seen"].keys():
			if not seen.has(str(key)):
				seen[str(key)] = snap["seen"][key]
				add += 1
	if snap.has("counters"):
		for key in snap["counters"].keys():
			counters[str(key)] = maxi(int(counters.get(str(key), 0)), int(snap["counters"][key]))
	if snap.has("endings"):
		for key in snap["endings"].keys():
			endings[str(key)] = maxi(int(endings.get(str(key), 0)), int(snap["endings"][key]))
	if snap.has("seeds"):
		for text in snap["seeds"]:
			if not seeds.has(str(text)):
				seeds.append(str(text))
	loaded = maxi(loaded, int(snap.get("loaded", 0)))
	save_ach()
	return add

func perk_list() -> Dictionary:
	var list := {}
	for id in earned.keys():
		var d: Variant = ach_def(str(id))
		if d != null and d.has("perk"):
			for key in d["perk"].keys():
				list[str(key)] = int(list.get(str(key), 0)) + int(d["perk"][key])
	return list

func perk_active(key: String) -> int:
	return int(perk_list().get(key, 0))

func unlock_list() -> Array:
	var list := []
	if earned.has("end3"):
		list.append("fallen")
	if earned.has("deep10"):
		list.append("gatecrash")
	return list

func mode_def(id: String) -> Variant:
	for m in MODES:
		if str(m["id"]) == id:
			return m
	return null

func mode_unlocked(id: String) -> bool:
	if bool(SET.getv("dev_mode")):
		return true
	var d: Variant = mode_def(id)
	if d == null or str(d["lock"]) == "":
		return true
	if str(d["lock"]) == "any":
		var tot := 0
		for key in endings.keys():
			tot += int(endings[key])
		return tot > 0
	return int(endings.get(str(d["lock"]), 0)) > 0

func mode_lock_txt(id: String) -> String:
	var d: Variant = mode_def(id)
	if d == null or not d.has("lock_txt") or str(d["lock_txt"]) == "":
		return "Locked."
	return str(d["lock_txt"])
