class_name GameHUD
extends CanvasLayer

@onready var hp_bar: ProgressBar = $TopBar/HBox/HPBar
@onready var hp_label: Label = $TopBar/HBox/HPLabel
@onready var turn_label: Label = $TopBar/HBox/TurnLabel
@onready var time_label: Label = $TopBar/HBox/TimeLabel
@onready var pos_label: Label = $TopBar/HBox/PosLabel
@onready var log_label: RichTextLabel = $BottomPanel/VBox/LogText

var event_bus: Node

func setup(p_event_bus: Node) -> void:
	event_bus = p_event_bus
	if event_bus:
		event_bus.message_logged.connect(_on_message_logged)
		event_bus.turn_advanced.connect(_on_turn_advanced)
		event_bus.player_hp_changed.connect(_on_hp_changed)

func _ready() -> void:
	if log_label:
		log_label.bbcode_enabled = true
		log_label.text = "[color=#81c784]Welcome to World Day Zero (Unknown World Godot Port)![/color]\n[color=#90a4ae]Move with WASD/Arrows/QEZC. Bump hostiles to attack. Space to wait. G to pick up.[/color]\n"

func _on_message_logged(text: String, color: Color) -> void:
	if not log_label:
		return
	var hex := color.to_html()
	log_label.append_text("[color=#%s]%s[/color]\n" % [hex, text])

func _on_turn_advanced(turn: int, day: int, time_str: String) -> void:
	if turn_label:
		turn_label.text = "Turn: %d" % turn
	if time_label:
		time_label.text = "Day %d - %s" % [day, time_str]

func _on_hp_changed(curr: int, max_val: int) -> void:
	if hp_bar:
		hp_bar.max_value = max_val
		hp_bar.value = curr
	if hp_label:
		hp_label.text = "HP: %d/%d" % [curr, max_val]

func update_pos(pos: Vector2i) -> void:
	if pos_label:
		pos_label.text = "(%d, %d)" % [pos.x, pos.y]
