class_name Player
extends "res://Scripts/Entities/Entity.gd"

signal action_performed

const EnumsScript = preload("res://Scripts/Core/Enums.gd")
const ItemScript = preload("res://Scripts/Items/Item.gd")
const TileInfoScript = preload("res://Scripts/World/TileInfo.gd")

var inventory: Array = []
var equipped_weapon = null
var equipped_armor = null

func _init(p_pos: Vector2i = Vector2i.ZERO) -> void:
	super._init("Hero", p_pos)
	max_hp = 30
	current_hp = 30
	attack_power = 6
	defense = 1
	faction = EnumsScript.Faction.PLAYER
	glyph = "@"
	glyph_color = Color("#ffeb3b")
	
	# Start with basic supplies
	inventory.append(ItemScript.create_health_potion())
	inventory.append(ItemScript.create_bread())

func try_move(direction: Vector2i, grid: Node2D, event_bus: Node) -> bool:
	if not is_alive:
		return false

	var target_pos: Vector2i = grid_pos + direction

	# Check for bump-attack on hostile mob
	var target_mob = grid.get_entity_at(target_pos)
	if target_mob != null and target_mob.is_alive:
		var total_atk: int = attack_power
		if equipped_weapon:
			total_atk += equipped_weapon.power
		
		var dealt: int = target_mob.take_damage(total_atk, entity_name)
		if event_bus:
			event_bus.message_logged.emit("You strike %s for %d damage!" % [target_mob.entity_name, dealt], Color("#ffb74d"))
		
		if not target_mob.is_alive:
			if event_bus:
				event_bus.message_logged.emit("%s is slain!" % target_mob.entity_name, Color("#e57373"))
			# Drop loot
			if randf() < target_mob.loot_chance:
				var loot = null
				var r: float = randf()
				if r < 0.4:
					loot = ItemScript.create_health_potion()
				elif r < 0.7:
					loot = ItemScript.create_bread()
				else:
					loot = ItemScript.create_iron_sword()
				grid.add_ground_item(target_mob.grid_pos, loot)
				if event_bus:
					event_bus.message_logged.emit("%s dropped %s." % [target_mob.entity_name, loot.item_name], Color("#ffd54f"))
		
		action_performed.emit()
		return true

	# Move into empty walkable tile
	if grid.is_walkable(target_pos.x, target_pos.y):
		grid_pos = target_pos
		
		# Check for items on ground
		var items_here: Array = grid.get_items_at(grid_pos)
		if not items_here.is_empty():
			var item = items_here[0]
			if event_bus:
				event_bus.message_logged.emit("You see %s on the ground. (Press G to pick up)" % item.item_name, Color("#fff59d"))
		
		action_performed.emit()
		return true

	var tile_name: String = TileInfoScript.get_def(grid.get_tile(target_pos.x, target_pos.y)).name
	if event_bus:
		event_bus.message_logged.emit("Way blocked by %s." % tile_name, Color("#90a4ae"))
	return false

func wait_turn(event_bus: Node) -> bool:
	if not is_alive:
		return false
	if event_bus:
		event_bus.message_logged.emit("You wait a turn.", Color("#90a4ae"))
	action_performed.emit()
	return true

func pickup_item(grid: Node2D, event_bus: Node) -> bool:
	if not is_alive:
		return false
	var items: Array = grid.get_items_at(grid_pos)
	if items.is_empty():
		if event_bus:
			event_bus.message_logged.emit("There is nothing here to pick up.", Color("#90a4ae"))
		return false

	var it = items[0]
	grid.remove_ground_item(grid_pos, it)
	inventory.append(it)
	if event_bus:
		event_bus.message_logged.emit("Picked up %s." % it.item_name, Color("#81c784"))
	action_performed.emit()
	return true

func use_potion(event_bus: Node) -> bool:
	if not is_alive:
		return false
	for it in inventory:
		if it.kind == EnumsScript.ItemKind.POTION or it.kind == EnumsScript.ItemKind.FOOD:
			var healed: int = heal(it.power)
			inventory.erase(it)
			if event_bus:
				event_bus.message_logged.emit("Consumed %s and restored %d HP!" % [it.item_name, healed], Color("#66bb6a"))
			action_performed.emit()
			return true
	if event_bus:
		event_bus.message_logged.emit("No healing potions or food in inventory.", Color("#ef5350"))
	return false
