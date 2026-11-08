class_name SettingsStore
extends Node

const DEFAULTS: Dictionary = {
	"view_rad": 36,
	"turn_ms": 45,
	"fog_shade": 50,
	"fog_shadow": 50,
	"gen_budget": 2,
	"chunk_cap": 240,
	"cache_cap": 900,
	"cull_rad": 7,
	"rough_sec_rad": 8,
	"ent_sight_mul": 1.4,
	"auto_eat": true,
	"act_tools": "worn",
	"act_beast": "attack",
	"act_tapwork": true,
	"act_counter": false,
	"act_auto": false,
	"fx_move": true,
	"fx_fx": true,
	"perf_overlay": false,
	"log_open": true,
	"log_filter": "player",
	"dev_mode": false,
	"enc_saves": true,
	"save_key": "unknown-world-vault",
	"throttle": true,
	"mem_cap_mb": 512,
	"show_coords": true,
	"debug_log": false,
	"world_cache": true,
	"shortcuts": ["wait", "act", "skills", "inv"],
	"zoom": 26,
	"mus": 1,
	"music_on": true,
	"music_vol": 55,
	"vol": 1,
	"vol_master": 1,
	"ui_scale": 1,
}

var s: Dictionary = {}

func _ready() -> void:
	s = Rng.clone(DEFAULTS)
	load_settings()

func getv(key: String):
	return s.get(key, DEFAULTS.get(key))

func setv(key: String, val) -> void:
	s[key] = val
	save_settings()

func load_settings() -> void:
	var cfg := ConfigFile.new()
	if cfg.load("user://settings.cfg") != OK:
		return
	for key in DEFAULTS.keys():
		if cfg.has_section_key("set", key):
			s[key] = cfg.get_value("set", key, DEFAULTS[key])

func save_settings() -> void:
	var cfg := ConfigFile.new()
	for key in s.keys():
		cfg.set_value("set", key, s[key])
	cfg.save("user://settings.cfg")
