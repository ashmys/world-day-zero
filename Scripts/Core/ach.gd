extends Node

# ACH autoload — achievements (simplified port of data_ach.js + ach_count).

var earned: Dictionary = {}
var counters: Dictionary = {}
var endings: Dictionary = {}
var seeds: Array = []
var loaded: int = 0

func _ready() -> void:
	load_ach()

func load_ach() -> void:
	var cfg := ConfigFile.new()
	if cfg.load("user://ach.cfg") != OK:
		return
	earned = cfg.get_value("ach", "earned", {})
	counters = cfg.get_value("ach", "counters", {})
	endings = cfg.get_value("ach", "endings", {})
	seeds = cfg.get_value("ach", "seeds", [])
	loaded = int(cfg.get_value("ach", "loaded", 0))

func save_ach() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("ach", "earned", earned)
	cfg.set_value("ach", "counters", counters)
	cfg.set_value("ach", "endings", endings)
	cfg.set_value("ach", "seeds", seeds)
	cfg.set_value("ach", "loaded", loaded)
	cfg.save("user://ach.cfg")

func ach_earn(id: String) -> bool:
	if earned.has(id):
		return false
	for a in DATA.achs:
		if a["id"] == id:
			earned[id] = 1
			save_ach()
			LOG.notify("Feat earned: " + str(a["name"]))
			return true
	return false

func ach_count() -> void:
	if STATE.state == null:
		return
	for a in DATA.achs:
		if earned.has(a["id"]) or not a.has("cnt"):
			continue
		var key := str(a["cnt"])
		if int(counters.get(key, 0)) >= int(a.get("n", 1)):
			ach_earn(a["id"])
