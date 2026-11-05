class_name GameManager
extends Node2D

const EnumsScript = preload("res://Scripts/Core/Enums.gd")
const TileInfoScript = preload("res://Scripts/World/TileInfo.gd")
const ItemScript = preload("res://Scripts/Items/Item.gd")
const MobScript = preload("res://Scripts/Entities/Mob.gd")
const PlayerScript = preload("res://Scripts/Entities/Player.gd")
const TurnManagerScript = preload("res://Scripts/Core/TurnManager.gd")
const WorldGridScript = preload("res://Scripts/World/WorldGrid.gd")
const WorldRendererScript = preload("res://Scripts/Render/WorldRenderer.gd")
const GameHUDScript = preload("res://Scripts/UI/GameHUD.gd")

@onready var grid: Node2D = $WorldGrid
@onready var renderer: Node2D = $WorldRenderer
@onready var camera: Camera2D = $Camera2D
@onready var hud: CanvasLayer = $CanvasLayer/HUD

var event_bus: Node
var turn_manager: Node
var player: Node2D

func _ready() -> void:
	# 1. Setup Event Bus
	event_bus = Node.new()
	event_bus.set_script(load("res://Scripts/Core/EventBus.gd"))
	add_child(event_bus)

	# 2. Setup World Grid
	grid.ensure_chunks(0, 0, 3)

	# 3. Find walkable spawn position near (0, 0)
	var spawn_pos := _find_valid_spawn(Vector2i.ZERO)
	player = PlayerScript.new(spawn_pos)
	add_child(player)

	# 4. Spawn sample mobs in the surrounding area
	_spawn_initial_mobs(spawn_pos)

	# 5. Spawn some ground items
	_spawn_initial_items(spawn_pos)

	# 6. Setup Turn Manager
	turn_manager = TurnManagerScript.new()
	add_child(turn_manager)
	turn_manager.setup(player, grid, event_bus)

	# 7. Setup Renderer & HUD
	renderer.setup(grid, player)
	hud.setup(event_bus)
	hud.update_pos(player.grid_pos)

	# Initial camera position
	_update_camera(true)

func _process(delta: float) -> void:
	_update_camera(false, delta)

func _update_camera(instant: bool = false, delta: float = 0.0) -> void:
	if not player or not camera:
		return
	var target_pixel: Vector2 = Vector2(player.grid_pos * WorldRendererScript.TILE_SIZE) + Vector2(12, 12)
	if instant:
		camera.position = target_pixel
	else:
		camera.position = camera.position.lerp(target_pixel, delta * 12.0)

func _find_valid_spawn(center: Vector2i) -> Vector2i:
	for r in range(1, 20):
		for dy in range(-r, r + 1):
			for dx in range(-r, r + 1):
				var pos := center + Vector2i(dx, dy)
				var code: String = grid.get_tile(pos.x, pos.y)
				var def = TileInfoScript.get_def(code)
				if def.walkable and not "owM".contains(code):
					return pos
	return center

func _spawn_initial_mobs(player_pos: Vector2i) -> void:
	var spawn_offsets: Array = [
		Vector2i(14, 5),
		Vector2i(-13, 4),
		Vector2i(10, -12),
		Vector2i(-11, -10),
		Vector2i(16, 2),
		Vector2i(-5, 15),
		Vector2i(12, 13)
	]

	var mob_factories: Array = [
		Callable(MobScript, "create_goblin"),
		Callable(MobScript, "create_wolf"),
		Callable(MobScript, "create_skeleton"),
		Callable(MobScript, "create_bandit")
	]

	for i in range(spawn_offsets.size()):
		var target_pos: Vector2i = player_pos + spawn_offsets[i]
		var dx: int = abs(spawn_offsets[i].x)
		var dy: int = abs(spawn_offsets[i].y)
		if max(dx, dy) < 10:
			continue
		if grid.is_walkable(target_pos.x, target_pos.y):
			var factory: Callable = mob_factories[i % mob_factories.size()]
			var mob = factory.call(target_pos)
			grid.mobs.append(mob)

func _spawn_initial_items(player_pos: Vector2i) -> void:
	var item_positions: Array = [
		player_pos + Vector2i(1, 0),
		player_pos + Vector2i(-1, 1),
		player_pos + Vector2i(2, -2)
	]
	var items: Array = [
		ItemScript.create_health_potion(),
		ItemScript.create_bread(),
		ItemScript.create_iron_sword()
	]
	for i in range(min(item_positions.size(), items.size())):
		grid.add_ground_item(item_positions[i], items[i])

func _unhandled_input(event: InputEvent) -> void:
	if not player or not player.is_alive:
		if event is InputEventKey and event.pressed and event.keycode == KEY_R:
			get_tree().reload_current_scene()
		return

	# Mouse click — convert viewport position to grid coordinates
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var viewport_size: Vector2 = get_viewport().get_visible_rect().size
		var cam_offset: Vector2 = (event.position - viewport_size * 0.5) / camera.zoom
		var world_pixel: Vector2 = camera.position + cam_offset
		var clicked_grid := Vector2i(
			int(floor(world_pixel.x / float(WorldRendererScript.TILE_SIZE))),
			int(floor(world_pixel.y / float(WorldRendererScript.TILE_SIZE)))
		)
		_handle_mouse_click(clicked_grid)
		return

	if not (event is InputEventKey and event.pressed and not event.echo):
		return

	var moved: bool = false
	var key_event := event as InputEventKey

	match key_event.keycode:
		KEY_W, KEY_UP:
			moved = player.try_move(EnumsScript.DIRECTIONS["up"], grid, event_bus)
		KEY_S, KEY_DOWN:
			moved = player.try_move(EnumsScript.DIRECTIONS["down"], grid, event_bus)
		KEY_A, KEY_LEFT:
			moved = player.try_move(EnumsScript.DIRECTIONS["left"], grid, event_bus)
		KEY_D, KEY_RIGHT:
			moved = player.try_move(EnumsScript.DIRECTIONS["right"], grid, event_bus)
		KEY_Q:
			moved = player.try_move(EnumsScript.DIRECTIONS["up_left"], grid, event_bus)
		KEY_E:
			moved = player.try_move(EnumsScript.DIRECTIONS["up_right"], grid, event_bus)
		KEY_Z:
			moved = player.try_move(EnumsScript.DIRECTIONS["down_left"], grid, event_bus)
		KEY_C:
			moved = player.try_move(EnumsScript.DIRECTIONS["down_right"], grid, event_bus)
		KEY_SPACE:
			moved = player.wait_turn(event_bus)
		KEY_G:
			moved = player.pickup_item(grid, event_bus)
		KEY_1:
			moved = player.use_potion(event_bus)

	if moved:
		hud.update_pos(player.grid_pos)

func _handle_mouse_click(target: Vector2i) -> void:
	# Clicking self → wait a turn
	if target == player.grid_pos:
		player.wait_turn(event_bus)
		hud.update_pos(player.grid_pos)
		return

	# Check if an adjacent hostile is at the target — attack via directional move
	var dx: int = target.x - player.grid_pos.x
	var dy: int = target.y - player.grid_pos.y
	if max(abs(dx), abs(dy)) == 1:
		# Adjacent: attempt move/attack
		var moved: bool = player.try_move(Vector2i(dx, dy), grid, event_bus)
		if moved:
			hud.update_pos(player.grid_pos)
		return

	# Non-adjacent: take one greedy step toward target
	var step_x: int = sign(dx)
	var step_y: int = sign(dy)
	var moved: bool = player.try_move(Vector2i(step_x, step_y), grid, event_bus)
	if moved:
		hud.update_pos(player.grid_pos)
