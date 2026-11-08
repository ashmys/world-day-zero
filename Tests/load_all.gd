class_name ScriptLoader
extends Node

var failures: int = 0

func _ready() -> void:
	await get_tree().process_frame
	print("=== LOAD ALL START ===")
	_scan("res://Scripts")
	_scan("res://Tests")
	print("=== LOAD DONE failures=%d ===" % failures)
	get_tree().quit(failures)

func _scan(path: String) -> void:
	var dir := DirAccess.open(path)
	if dir == null:
		print("FAIL: cannot open " + path)
		failures += 1
		return
	dir.list_dir_begin()
	var entry := dir.get_next()
	while entry != "":
		var full := path + "/" + entry
		if dir.current_is_dir():
			_scan(full)
		elif entry.ends_with(".gd"):
			var res := ResourceLoader.load(full, "Script", ResourceLoader.CACHE_MODE_REPLACE)
			if res == null:
				print("FAIL: " + full)
				failures += 1
			else:
				print("PASS: " + full)
		entry = dir.get_next()
	dir.list_dir_end()
