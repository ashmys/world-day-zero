class_name UiTour
extends Node

var dir: String = ""

func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--tour-dir="):
			dir = arg.substr(11)
	if dir == "":
		dir = OS.get_user_data_dir() + "/tour"
	DirAccess.make_dir_recursive_absolute(dir)
	await _wait_frames(30)
	await _shot("01_title")
	UI.show_mode_select()
	await _wait_frames(10)
	await _shot("02_mode_select")
	UI.show_creator("normal")
	await _wait_frames(10)
	await _shot("03_creator")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "tour-seed"})
	if UI.modal_open():
		UI.close_modal()
	UI.enter_game()
	await _wait_frames(20)
	await _shot("04_game_start")
	await _drive_key(KEY_D)
	await _drive_key(KEY_D)
	await _drive_key(KEY_W)
	await _drive_key(KEY_W)
	await _wait_frames(10)
	await _shot("05_moved")
	await _drive_key(KEY_I)
	await _wait_frames(8)
	await _shot("06_sheet_equip")
	await _tap_key(KEY_ESCAPE)
	await _wait_frames(5)
	await _drive_key(KEY_U)
	await _wait_frames(8)
	await _shot("07_sheet_hero")
	await _tap_key(KEY_ESCAPE)
	await _wait_frames(5)
	await _drive_key(KEY_K)
	await _wait_frames(8)
	await _shot("08_sheet_skills")
	await _tap_key(KEY_ESCAPE)
	await _wait_frames(5)
	await _drive_key(KEY_M)
	await _wait_frames(8)
	await _shot("09_sheet_quests")
	await _tap_key(KEY_ESCAPE)
	await _wait_frames(5)
	await _drive_key(KEY_Y)
	await _wait_frames(8)
	await _shot("10_sheet_folks")
	await _tap_key(KEY_ESCAPE)
	await _wait_frames(5)
	await _drive_key(KEY_L)
	await _wait_frames(8)
	await _shot("11_sheet_others")
	await _tap_key(KEY_ESCAPE)
	await _wait_frames(5)
	await _drive_key(KEY_N)
	await _wait_frames(8)
	await _shot("12_minimap")
	await _drive_key(KEY_N)
	await _wait_frames(5)
	await _drive_key(KEY_F3)
	await _wait_frames(8)
	await _shot("13_perf_overlay")
	await _drive_key(KEY_F3)
	await _wait_frames(5)
	await _drive_key(KEY_R)
	await _wait_frames(8)
	await _shot("14_attack")
	await _drive_key(KEY_SPACE)
	await _wait_frames(8)
	await _shot("15_wait")
	await _drive_key(KEY_ESCAPE)
	await _wait_frames(8)
	await _shot("16_pause")
	await _tap_key(KEY_ESCAPE)
	await _wait_frames(5)
	await _drive_key(KEY_B)
	await _wait_frames(8)
	await _shot("17_build_mode")
	await _tap_key(KEY_ESCAPE)
	await _wait_frames(5)
	for i in range(6):
		await _drive_key(KEY_S)
	await _drive_key(KEY_A)
	await _drive_key(KEY_A)
	await _wait_frames(10)
	await _shot("18_final")
	print("UITOUR DONE dir=" + dir)
	get_tree().quit(0)

func _wait_frames(n: int) -> void:
	for i in range(n):
		await get_tree().process_frame

func _tap_key(key: Key) -> void:
	var ev := InputEventKey.new()
	ev.keycode = key
	ev.physical_keycode = key
	ev.pressed = true
	Input.parse_input_event(ev)
	await _wait_frames(2)
	var ev2 := InputEventKey.new()
	ev2.keycode = key
	ev2.physical_keycode = key
	ev2.pressed = false
	Input.parse_input_event(ev2)

func _drive_key(key: Key) -> void:
	await _tap_key(key)
	await _wait_frames(6)

func _shot(name_v: String) -> void:
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	var path := dir + "/" + name_v + ".png"
	img.save_png(path)
	print("[tour] " + path)
