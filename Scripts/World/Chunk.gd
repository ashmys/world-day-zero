class_name Chunk
extends RefCounted

const CS: int = 24

var cx: int = 0
var cy: int = 0
var tiles: PackedStringArray

func _init(p_cx: int, p_cy: int) -> void:
	cx = p_cx
	cy = p_cy
	tiles.resize(CS * CS)

func generate(gen: WorldGen) -> void:
	for ly in range(CS):
		for lx in range(CS):
			var wx: int = cx * CS + lx
			var wy: int = cy * CS + ly
			tiles[ly * CS + lx] = gen.get_tile(wx, wy)

func get_tile(lx: int, ly: int) -> String:
	if lx < 0 or lx >= CS or ly < 0 or ly >= CS:
		return " "
	return tiles[ly * CS + lx]

func set_tile(lx: int, ly: int, code: String) -> void:
	if lx >= 0 and lx < CS and ly >= 0 and ly < CS:
		tiles[ly * CS + lx] = code
