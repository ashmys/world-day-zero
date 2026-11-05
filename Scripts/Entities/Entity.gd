class_name Entity
extends Node2D

signal died(entity)
signal hp_changed(current: int, max_val: int)

@export var entity_name: String = "Creature"
@export var glyph: String = "@"
@export var glyph_color: Color = Color.WHITE
@export var max_hp: int = 20
@export var current_hp: int = 20
@export var attack_power: int = 5
@export var defense: int = 1
@export var faction: int = Enums.Faction.WANDERERS

var grid_pos: Vector2i = Vector2i.ZERO
var is_alive: bool = true
var icon_path: String = ""

func _init(p_name: String = "Creature", p_pos: Vector2i = Vector2i.ZERO) -> void:
	entity_name = p_name
	grid_pos = p_pos

func take_damage(amount: int, attacker_name: String) -> int:
	if not is_alive:
		return 0
	var actual_damage: int = max(1, amount - defense)
	current_hp -= actual_damage
	hp_changed.emit(current_hp, max_hp)
	
	if current_hp <= 0:
		current_hp = 0
		is_alive = false
		died.emit(self)
	
	return actual_damage

func heal(amount: int) -> int:
	if not is_alive or amount <= 0:
		return 0
	var old_hp: int = current_hp
	current_hp = min(max_hp, current_hp + amount)
	var healed: int = current_hp - old_hp
	hp_changed.emit(current_hp, max_hp)
	return healed
