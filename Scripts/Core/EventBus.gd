extends Node

signal message_logged(text: String, color: Color)
signal turn_advanced(turn: int, day: int, time_str: String)
signal player_hp_changed(current: int, max_hp: int)
signal entity_died(entity)
signal item_picked_up(item_name: String)
