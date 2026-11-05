class_name Item
extends RefCounted

var item_name: String
var kind: int
var power: int = 0
var glyph: String = "!"
var color: Color = Color.GOLD
var icon_path: String = ""

func _init(p_name: String, p_kind: int, p_power: int = 0, p_glyph: String = "!", p_color: Color = Color.GOLD) -> void:
	item_name = p_name
	kind = p_kind
	power = p_power
	glyph = p_glyph
	color = p_color

static func create_health_potion():
	var s = load("res://Scripts/Items/Item.gd")
	var en = load("res://Scripts/Core/Enums.gd")
	var it = s.new("Healing Flask", en.ItemKind.POTION, 8, "!", Color("#ff5577"))
	it.icon_path = "items/flask.svg"
	return it

static func create_iron_sword():
	var s = load("res://Scripts/Items/Item.gd")
	var en = load("res://Scripts/Core/Enums.gd")
	var it = s.new("Iron Sword", en.ItemKind.WEAPON, 4, "/", Color("#cfd8dc"))
	it.icon_path = "items/sword.svg"
	return it

static func create_leather_armor():
	var s = load("res://Scripts/Items/Item.gd")
	var en = load("res://Scripts/Core/Enums.gd")
	var it = s.new("Leather Cuirass", en.ItemKind.ARMOR, 2, "[", Color("#a1887f"))
	it.icon_path = "items/cuirass.svg"
	return it

static func create_bread():
	var s = load("res://Scripts/Items/Item.gd")
	var en = load("res://Scripts/Core/Enums.gd")
	var it = s.new("Ration Bread", en.ItemKind.FOOD, 4, "%", Color("#d7ccc8"))
	it.icon_path = "items/pack.svg"
	return it
