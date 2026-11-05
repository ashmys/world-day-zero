class_name TileInfo
extends RefCounted

class TileDef:
	var code: String
	var name: String
	var walkable: bool
	var opaque: bool
	var bg_color: Color
	var ink_color: Color
	var glyph: String
	var move_cost: float

	func _init(p_code: String, p_name: String, p_walkable: bool, p_opaque: bool, p_bg: Color, p_ink: Color, p_glyph: String = ".", p_cost: float = 1.0) -> void:
		code = p_code
		name = p_name
		walkable = p_walkable
		opaque = p_opaque
		bg_color = p_bg
		ink_color = p_ink
		glyph = p_glyph
		move_cost = p_cost

static var TILES: Dictionary = {}

static func _static_init() -> void:
	_register("o", "ocean", false, false, Color("#14293f"), Color("#5f93b8"), "~", 2.0)
	_register("w", "shallows", false, false, Color("#1c4460"), Color("#6fa8cc"), "~", 1.8)
	_register("v", "river", false, false, Color("#28556e"), Color("#7fb2d0"), "~", 1.7)
	_register("s", "sand", true, false, Color("#b39a5e"), Color("#6b5a33"), ".", 1.15)
	_register("g", "grass", true, false, Color("#33552f"), Color("#7fae74"), "\"", 1.0)
	_register("f", "forest", true, false, Color("#22402a"), Color("#6f9e64"), "♠", 1.6)
	_register("m", "marsh", true, false, Color("#34504a"), Color("#7fa393"), ";", 2.0)
	_register("h", "hills", true, false, Color("#5a5240"), Color("#a39377"), "∩", 1.5)
	_register("M", "mountain", false, true, Color("#3c3f49"), Color("#8d93a3"), "▲", 9.0)
	_register("k", "rocky ground", true, false, Color("#565a66"), Color("#a3a9b8"), "*", 1.7)
	_register("n", "snow", true, false, Color("#8ba0b8"), Color("#4a5a70"), "*", 1.35)
	_register("r", "ruins", true, false, Color("#57503f"), Color("#b0a684"), "π", 1.25)
	_register("R", "road", true, false, Color("#6e5f4b"), Color("#c7b790"), "#", 0.7)
	_register("t", "town", true, false, Color("#77664a"), Color("#ffd76b"), "T", 0.8)
	_register("H", "wall", false, true, Color("#6b4a33"), Color("#c7a37a"), "#", 9.0)
	_register("F", "floor", true, false, Color("#8a7355"), Color("#d9c9a3"), ".", 0.8)
	_register("D", "door", true, true, Color("#7a5a38"), Color("#ffd76b"), "+", 0.7)
	_register("A", "cave entrance", true, false, Color("#151317"), Color("#c9a36b"), "O", 1.0)
	_register("C", "cave floor", true, false, Color("#3a3630"), Color("#8a7f6a"), ".", 1.35)
	_register("K", "cave wall", false, true, Color("#26242a"), Color("#5a5560"), "#", 9.0)

static func _register(c: String, p_name: String, p_walk: bool, p_opq: bool, p_bg: Color, p_ink: Color, p_glyph: String, p_cost: float) -> void:
	TILES[c] = TileDef.new(c, p_name, p_walk, p_opq, p_bg, p_ink, p_glyph, p_cost)

static func get_def(code: String) -> TileDef:
	if TILES.has(code):
		return TILES[code]
	# Fallback unknown tile
	return TileDef.new(code, "unknown", true, false, Color(0.2, 0.2, 0.2), Color(0.8, 0.8, 0.8), "?", 1.0)
