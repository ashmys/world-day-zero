class_name Main
extends Node2D

const TILE: int = 24

@onready var renderer: WorldRenderer = $WorldRenderer
@onready var camera: Camera2D = $Camera2D

var walk_path_arr: Array = []
var walk_tgt: Variant = null
var walk_paused: bool = false
var walk_accum: float = 0.0
var capture_every: int = 0
var capture_left: int = 0
var capture_dir: String = ""
var capture_frame: int = 0
var auto_run: bool = false
var tour_mode: bool = false
var perf_layer: CanvasLayer = null
var perf_label: Label = null
var perf_frame_ticks: int = 0
var perf_frame_ms: float = 0.0
var minimap: Minimap = null

func _ready() -> void:
	STATE.node = self
	renderer.setup()
	camera.make_current()
	_read_capture_args()
	_build_perf_overlay()
	minimap = Minimap.new()
	var map_layer := CanvasLayer.new()
	map_layer.layer = 1
	map_layer.add_child(minimap)
	add_child(map_layer)
	Mods.load_mods()
	var console := DevConsole.new()
	add_child(console)
	if STATE.state != null and STATE.state["phase"] == "play":
		UI.enter_game()
		_snap_camera()
	else:
		UI.show_title()
	if auto_run and STATE.state == null:
		Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "shot-seed"})
		if UI.modal_open():
			UI.close_modal()
		UI.enter_game()
		_snap_camera()
	if tour_mode:
		add_child(UiTour.new())
	perf_frame_ticks = Time.get_ticks_usec()

func _read_capture_args() -> void:
	for arg in OS.get_cmdline_user_args():
		var parts := str(arg).split("=", true, 1)
		var key := parts[0]
		var val := ""
		if parts.size() > 1:
			val = parts[1]
		if key == "--capture":
			capture_left = maxi(1, int(val))
			capture_every = maxi(1, capture_left)
		elif key == "--capture-every":
			capture_every = maxi(1, int(val))
		elif key == "--capture-dir":
			capture_dir = val
		elif key == "--auto-run":
			auto_run = true
		elif key == "--tour":
			tour_mode = true

func _build_perf_overlay() -> void:
	perf_layer = CanvasLayer.new()
	perf_label = Label.new()
	perf_label.add_theme_font_size_override("font_size", 13)
	perf_label.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	perf_label.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	perf_label.grow_vertical = Control.GROW_DIRECTION_BEGIN
	perf_label.offset_left = -420.0
	perf_label.offset_top = -26.0
	perf_label.offset_right = -8.0
	perf_label.offset_bottom = -6.0
	perf_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	perf_label.visible = false
	perf_layer.add_child(perf_label)
	add_child(perf_layer)

func _perf_overlay_update() -> void:
	if perf_label == null or not perf_label.visible:
		return
	var now := Time.get_ticks_usec()
	perf_frame_ms = float(now - perf_frame_ticks) / 1000.0
	perf_frame_ticks = now
	var fps := Performance.get_monitor(Performance.TIME_FPS)
	var proc_ms := Performance.get_monitor(Performance.TIME_PROCESS)
	var mem_mb := Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0
	var objs := Performance.get_monitor(Performance.OBJECT_COUNT)
	perf_label.text = "fps %d | frame %.1fms | proc %.2fms | mem %.0fMB | objs %d" % [fps, perf_frame_ms, proc_ms, mem_mb, objs]

func _capture_maybe() -> void:
	if capture_left <= 0:
		return
	capture_frame += 1
	if capture_frame % capture_every != 0:
		return
	var img := get_viewport().get_texture().get_image()
	var dir := capture_dir
	if dir == "":
		dir = OS.get_user_data_dir() + "/shots"
	DirAccess.make_dir_recursive_absolute(dir)
	var path := dir + "/shot_%04d.png" % capture_frame
	img.save_png(path)
	capture_left -= 1
	print("[capture] " + path)
	if capture_left <= 0:
		get_tree().quit()

func _process(delta: float) -> void:
	_capture_maybe()
	_perf_overlay_update()
	if STATE.state == null:
		return
	if STATE.state.get("sleep", null) != null:
		Turn.sleep_process()
	_follow_camera(delta)
	walk_accum += delta
	var ms := float(SET.getv("turn_ms")) / 1000.0
	if walk_accum >= ms:
		walk_accum = 0.0
		if Walk.map_active():
			Walk.walk_step(self)
			UI.refresh()
	if Travel.active():
		Travel.step_batch()
		UI.refresh()

func _follow_camera(delta: float) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	@warning_ignore("integer_division")
	var target := Vector2(float(int(h["pos"]["x"]) * TILE + TILE / 2), float(int(h["pos"]["y"]) * TILE + TILE / 2))
	camera.position = camera.position.lerp(target, clampf(delta * 10.0, 0.0, 1.0))

func _snap_camera() -> void:
	var h: Variant = STATE.hero()
	if h == null:
		return
	@warning_ignore("integer_division")
	camera.position = Vector2(float(int(h["pos"]["x"]) * TILE + TILE / 2), float(int(h["pos"]["y"]) * TILE + TILE / 2))


func walk_set(path: Array, tgt) -> void:
	walk_path_arr = path
	walk_tgt = tgt
	walk_paused = false

func walk_clear() -> void:
	walk_path_arr = []
	walk_tgt = null
	walk_paused = false

func walk_pause() -> void:
	walk_paused = true

func walk_active() -> bool:
	return not walk_path_arr.is_empty() and not walk_paused and STATE.state != null and STATE.state["phase"] == "play"

func walk_path_get() -> Array:
	return walk_path_arr

func walk_target() -> Variant:
	return walk_tgt


static func act(kind: String) -> void:
	if STATE.state == null or STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
		return
	if Travel.cancel_if_active("Travel cancelled."):
		UI.refresh()
		return
	var h: Variant = STATE.hero()
	match kind:
		"wait":
			if Act.tile_interactable(int(h["pos"]["x"]), int(h["pos"]["y"])):
				if Act.interact():
					Turn.end_turn()
					UI.refresh()
					return
			LOG.log_line("You wait a turn.")
			Turn.end_turn()
		"act":
			Act.act_context()
		"attack":
			Act.act_attack()
		"shoot":
			Act.act_shoot()
		"get":
			if Act.pickup():
				Turn.end_turn()
		"interact":
			if Act.interact():
				Turn.end_turn()
		"talk":
			var n: Variant = Act.adj_npc()
			if n != null:
				Talk.interact_npc(n)
			else:
				LOG.log_line("Talk failed: no NPC adjacent.")
		"swap":
			_swap_action()
		"build":
			_build_action()
		"sleep":
			Turn.sleep_begin("camp")
	Walk.stop_walk()
	UI.refresh()

static func _swap_action() -> void:
	var h: Variant = STATE.hero()
	var dirs := [[1, 0], [0, -1], [-1, 0], [0, 1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
	for d in dirs:
		var ent: Variant = WORLD.npc_at(int(h["pos"]["x"]) + d[0], int(h["pos"]["y"]) + d[1])
		if ent == null:
			ent = WORLD.mob_at(int(h["pos"]["x"]) + d[0], int(h["pos"]["y"]) + d[1])
		if ent != null and Combat.stance(str(ent["fac"]), "player") >= 0:
			Act.swap_ent_tiles(ent)
			Turn.end_turn()
			return
	LOG.log_line("Swap failed: no friendly or calm creature next to you.")

static func _build_action() -> void:
	Act.build_begin("campfire")

func _unhandled_input(event: InputEvent) -> void:
	if STATE.state == null:
		return
	if event is InputEventMouseButton and event.pressed:
		var mb := event as InputEventMouseButton
		var world_px := renderer.get_global_transform_with_canvas().affine_inverse() * mb.position
		var wx := int(floor(world_px.x / float(renderer.TILE)))
		var wy := int(floor(world_px.y / float(renderer.TILE)))
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if STATE.state["phase"] != "play" or STATE.state.get("dying", 0) or UI.modal_open():
				return
			Walk.stop_walk()
			Walk.tap_action(wx, wy)
			UI.refresh()
		elif mb.button_index == MOUSE_BUTTON_RIGHT:
			if STATE.state["phase"] == "play" and not UI.modal_open():
				UI.open_sheet("hero")
		return
	if event is InputEventKey and event.pressed and not event.echo:
		var key := (event as InputEventKey).keycode
		if key == KEY_F3:
			perf_label.visible = not perf_label.visible
			return
		if key == KEY_N:
			if minimap != null:
				minimap.toggle_mode()
			return
		if STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
			if key == KEY_ESCAPE and UI.modal_open():
				UI.close_modal()
			return
		if UI.modal_open():
			if key == KEY_ESCAPE:
				UI.close_modal()
			return
		if key == KEY_ESCAPE and UI.sheet_open():
			UI.close_sheet()
			return
		var h: Dictionary = STATE.hero()
		var moved := false
		if key in [KEY_W, KEY_UP, KEY_S, KEY_DOWN, KEY_A, KEY_LEFT, KEY_D, KEY_RIGHT, KEY_Q, KEY_E, KEY_Z, KEY_C]:
			if Travel.cancel_if_active("Travel cancelled."):
				UI.refresh()
				return
		match key:
			KEY_W, KEY_UP:
				moved = Act.move_player(0, -1)
			KEY_S, KEY_DOWN:
				moved = Act.move_player(0, 1)
			KEY_A, KEY_LEFT:
				moved = Act.move_player(-1, 0)
			KEY_D, KEY_RIGHT:
				moved = Act.move_player(1, 0)
			KEY_Q:
				moved = Act.move_player(-1, -1)
			KEY_E:
				moved = Act.move_player(1, -1)
			KEY_Z:
				moved = Act.move_player(-1, 1)
			KEY_C:
				moved = Act.move_player(1, 1)
			KEY_SPACE:
				act("wait")
			KEY_F:
				act("act")
			KEY_R:
				act("attack")
			KEY_V:
				act("shoot")
			KEY_B:
				act("build")
			KEY_G:
				act("get")
			KEY_X:
				act("interact")
			KEY_T:
				act("talk")
			KEY_J:
				act("swap")
			KEY_I:
				UI.open_sheet("equip")
			KEY_U:
				UI.open_sheet("hero")
			KEY_K:
				UI.open_sheet("skills")
			KEY_M:
				UI.open_sheet("quests")
			KEY_Y:
				UI.open_sheet("folks")
			KEY_L:
				UI.open_sheet("others")
			KEY_ESCAPE:
				act("pause")
			KEY_1:
				act("attack")
			KEY_2:
				act("interact")
			KEY_3:
				UI.open_sheet("skills")
			KEY_4:
				UI.open_sheet("equip")
		if key == KEY_ESCAPE:
			UI.show_pause()
		if moved:
			Turn.end_turn()
			if WORLD.is_swim(int(h["pos"]["x"]), int(h["pos"]["y"])):
				LOG.log_line("Swimming takes twice the effort — another turn passes.", "sys")
				Turn.end_turn()
			Walk.stop_walk()
			UI.refresh()
