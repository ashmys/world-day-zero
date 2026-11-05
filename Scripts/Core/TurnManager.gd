class_name TurnManager
extends Node

var turn_number: int = 0
var day_number: int = 1
var current_minute: int = 480 # 08:00 AM

var player: Player
var grid: WorldGrid
var event_bus: Node

func setup(p_player: Player, p_grid: WorldGrid, p_event_bus: Node) -> void:
	player = p_player
	grid = p_grid
	event_bus = p_event_bus

	player.action_performed.connect(_on_player_action)
	grid.compute_fov(player.grid_pos, 10)
	_emit_turn_info()

func _on_player_action() -> void:
	advance_turn()

func advance_turn() -> void:
	turn_number += 1
	current_minute += 1
	if current_minute >= 1440:
		current_minute -= 1440
		day_number += 1

	# Mobs take their turn
	for mob in grid.mobs:
		if mob != null and mob.is_alive:
			mob.take_turn(player, grid, event_bus)

	# Clean up dead mobs
	var alive_mobs: Array = []
	for mob in grid.mobs:
		if mob != null and mob.is_alive:
			alive_mobs.append(mob)
	grid.mobs = alive_mobs

	# Recompute FOV around player's new position
	grid.ensure_chunks(player.grid_pos.x, player.grid_pos.y, 2)
	grid.compute_fov(player.grid_pos, 10)

	_emit_turn_info()

	# Check player death
	if not player.is_alive:
		if event_bus:
			event_bus.message_logged.emit("=== YOU HAVE DIED ===", Color("#ff1744"))

func get_time_string() -> String:
	var hours: int = current_minute / 60
	var mins: int = current_minute % 60
	return "%02d:%02d" % [hours, mins]

func _emit_turn_info() -> void:
	if event_bus:
		event_bus.turn_advanced.emit(turn_number, day_number, get_time_string())
		event_bus.player_hp_changed.emit(player.current_hp, player.max_hp)
