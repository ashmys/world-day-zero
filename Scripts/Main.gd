class_name Main
extends Node2D

# Main scene: camera, input, frame loop (walk steps, sleep batches).

const TILE: int = 24

@onready var renderer: WorldRenderer = $WorldRenderer
@onready var camera: Camera2D = $Camera2D

var walk_path_arr: Array = []
var walk_tgt: Variant = null
var walk_paused: bool = false
var walk_accum: float = 0.0

func _ready() -> void:
	STATE.node = self
	renderer.setup()
	camera.make_current()
	if STATE.state != null and STATE.state["phase"] == "play":
		UI.enter_game()
		_snap_camera()
	else:
		UI.show_title()

func _process(delta: float) -> void:
	if STATE.state == null:
		return
	if STATE.state.get("sleep", null) != null:
		Turn.sleep_process(6)
		UI.refresh()
	_follow_camera(delta)
	walk_accum += delta
	var ms := float(SET.getv("turn_ms")) / 1000.0
	if walk_accum >= ms:
		walk_accum = 0.0
		if Walk.map_active():
			Walk.walk_step(self)
			UI.refresh()

func _follow_camera(delta: float) -> void:
	var h = STATE.hero()
	if h == null:
		return
	var target := Vector2(float(int(h["pos"]["x"]) * TILE + TILE / 2), float(int(h["pos"]["y"]) * TILE + TILE / 2))
	camera.position = camera.position.lerp(target, clampf(delta * 10.0, 0.0, 1.0))

func _snap_camera() -> void:
	var h = STATE.hero()
	if h == null:
		return
	camera.position = Vector2(float(int(h["pos"]["x"]) * TILE + TILE / 2), float(int(h["pos"]["y"]) * TILE + TILE / 2))

# ---- Walk state (used by Walk class) ----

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

# ---- Action dispatcher (UI buttons) ----

static func act(kind: String) -> void:
	if STATE.state == null or STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
		return
	var h = STATE.hero()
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
			var n = Act.adj_npc()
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
	var h = STATE.hero()
	var dirs := [[1, 0], [0, -1], [-1, 0], [0, 1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
	for d in dirs:
		var ent = WORLD.npc_at(int(h["pos"]["x"]) + d[0], int(h["pos"]["y"]) + d[1])
		if ent == null:
			ent = WORLD.mob_at(int(h["pos"]["x"]) + d[0], int(h["pos"]["y"]) + d[1])
		if ent != null and Combat.stance(str(ent["fac"]), "player") >= 0:
			Act.swap_ent_tiles(ent)
			Turn.end_turn()
			return
	LOG.log_line("Swap failed: no friendly or calm creature next to you.")

static func _build_action() -> void:
	var h = STATE.hero()
	var px := int(h["pos"]["x"])
	var py := int(h["pos"]["y"])
	if WORLD.tile_at(px, py) in ["g", "s", "t", "R"]:
		if Tilework.build_place("campfire", px, py):
			Turn.end_turn()
			return
	LOG.notify("Build: stand on clear ground and have wood (campfire = 2 wood).")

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
		if STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
			if key == KEY_ESCAPE and UI.modal_open():
				UI.close_modal()
			return
		if UI.modal_open():
			if key == KEY_ESCAPE:
				UI.close_modal()
			return
		var h = STATE.hero()
		var moved := false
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
