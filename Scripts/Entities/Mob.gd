class_name Mob
extends "res://Scripts/Entities/Entity.gd"

@export var sight_radius: int = 7
@export var xp_value: int = 10
@export var loot_chance: float = 0.5

const EnumsScript = preload("res://Scripts/Core/Enums.gd")

func _init(p_name: String = "Goblin", p_pos: Vector2i = Vector2i.ZERO, p_hp: int = 12, p_atk: int = 4, p_def: int = 0) -> void:
	super._init(p_name, p_pos)
	max_hp = p_hp
	current_hp = p_hp
	attack_power = p_atk
	defense = p_def
	faction = EnumsScript.Faction.BANDITS
	glyph = "g"
	glyph_color = Color("#e57373")

static func create_goblin(pos: Vector2i):
	var script = load("res://Scripts/Entities/Mob.gd")
	var m = script.new("Goblin Scout", pos, 10, 3, 0)
	m.glyph = "g"
	m.glyph_color = Color("#81c784")
	m.icon_path = "entity/imp.svg"
	return m

static func create_wolf(pos: Vector2i):
	var script = load("res://Scripts/Entities/Mob.gd")
	var m = script.new("Dire Wolf", pos, 14, 5, 1)
	m.glyph = "w"
	m.glyph_color = Color("#b0bec5")
	m.faction = EnumsScript.Faction.BEASTS
	m.icon_path = "entity/fang.svg"
	return m

static func create_skeleton(pos: Vector2i):
	var script = load("res://Scripts/Entities/Mob.gd")
	var m = script.new("Skeleton Warrior", pos, 16, 6, 2)
	m.glyph = "s"
	m.glyph_color = Color("#eceff1")
	m.faction = EnumsScript.Faction.UNDEAD
	m.icon_path = "entity/skull.svg"
	return m

static func create_bandit(pos: Vector2i):
	var script = load("res://Scripts/Entities/Mob.gd")
	var m = script.new("Bandit Outlaw", pos, 18, 5, 1)
	m.glyph = "b"
	m.glyph_color = Color("#ff8a65")
	m.faction = EnumsScript.Faction.BANDITS
	m.icon_path = "entity/raider.svg"
	return m

func take_turn(player: Node2D, grid: Node2D, event_bus: Node) -> void:
	if not is_alive:
		return

	var dist_x: int = abs(grid_pos.x - player.grid_pos.x)
	var dist_y: int = abs(grid_pos.y - player.grid_pos.y)
	var cheb_dist: int = max(dist_x, dist_y)

	# If adjacent to player, attack!
	if cheb_dist == 1:
		var dmg: int = player.take_damage(attack_power, entity_name)
		if event_bus:
			event_bus.message_logged.emit("%s strikes player for %d damage!" % [entity_name, dmg], Color("#ff5252"))
		return

	# If within sight range, chase player
	if cheb_dist <= sight_radius:
		var step_x: int = 0
		var step_y: int = 0
		if player.grid_pos.x > grid_pos.x:
			step_x = 1
		elif player.grid_pos.x < grid_pos.x:
			step_x = -1

		if player.grid_pos.y > grid_pos.y:
			step_y = 1
		elif player.grid_pos.y < grid_pos.y:
			step_y = -1

		# Try diagonal step first
		var target := grid_pos + Vector2i(step_x, step_y)
		if target != player.grid_pos and grid.is_walkable(target.x, target.y):
			grid_pos = target
			return

		# Try horizontal only
		if step_x != 0:
			var target_h := grid_pos + Vector2i(step_x, 0)
			if target_h != player.grid_pos and grid.is_walkable(target_h.x, target_h.y):
				grid_pos = target_h
				return

		# Try vertical only
		if step_y != 0:
			var target_v := grid_pos + Vector2i(0, step_y)
			if target_v != player.grid_pos and grid.is_walkable(target_v.x, target_v.y):
				grid_pos = target_v
				return

	# Otherwise, wander randomly with small probability
	if randf() < 0.25:
		var dir_keys: Array = EnumsScript.DIRECTIONS.keys()
		var rand_dir: Vector2i = EnumsScript.DIRECTIONS[dir_keys[randi() % dir_keys.size()]]
		var wander_target := grid_pos + rand_dir
		if wander_target != player.grid_pos and grid.is_walkable(wander_target.x, wander_target.y):
			grid_pos = wander_target
