class_name WorldGrid
extends Node2D

var gen: WorldGen
var chunks: Dictionary = {} # Vector2i -> Chunk
var explored_tiles: Dictionary = {} # Vector2i -> bool
var visible_tiles: Dictionary = {} # Vector2i -> bool

var mobs: Array = [] # Array of Mob
var ground_items: Dictionary = {} # Vector2i -> Array[Item]

func _init(seed_val: int = 133742) -> void:
	gen = WorldGen.new(seed_val)

func get_chunk_coords(wx: int, wy: int) -> Vector2i:
	var cx: int = int(floor(float(wx) / float(Chunk.CS)))
	var cy: int = int(floor(float(wy) / float(Chunk.CS)))
	return Vector2i(cx, cy)

func get_chunk(cx: int, cy: int) -> Chunk:
	var key := Vector2i(cx, cy)
	if chunks.has(key):
		return chunks[key]
	var c := Chunk.new(cx, cy)
	c.generate(gen)
	chunks[key] = c
	return c

func get_tile(wx: int, wy: int) -> String:
	var ccoord := get_chunk_coords(wx, wy)
	var chunk := get_chunk(ccoord.x, ccoord.y)
	var lx: int = wx - ccoord.x * Chunk.CS
	var ly: int = wy - ccoord.y * Chunk.CS
	return chunk.get_tile(lx, ly)

func set_tile(wx: int, wy: int, code: String) -> void:
	var ccoord := get_chunk_coords(wx, wy)
	var chunk := get_chunk(ccoord.x, ccoord.y)
	var lx: int = wx - ccoord.x * Chunk.CS
	var ly: int = wy - ccoord.y * Chunk.CS
	chunk.set_tile(lx, ly, code)

func is_walkable(wx: int, wy: int) -> bool:
	var code := get_tile(wx, wy)
	var def := TileInfo.get_def(code)
	if not def.walkable:
		return false
	# Check if another entity is occupying the tile
	if get_entity_at(Vector2i(wx, wy)) != null:
		return false
	return true

func is_opaque(wx: int, wy: int) -> bool:
	var code := get_tile(wx, wy)
	return TileInfo.get_def(code).opaque

func get_entity_at(pos: Vector2i):
	for mob in mobs:
		if mob != null and mob.is_alive and mob.grid_pos == pos:
			return mob
	return null

func get_items_at(pos: Vector2i) -> Array:
	if ground_items.has(pos):
		return ground_items[pos]
	return []

func add_ground_item(pos: Vector2i, item) -> void:
	if not ground_items.has(pos):
		ground_items[pos] = []
	ground_items[pos].append(item)

func remove_ground_item(pos: Vector2i, item) -> void:
	if ground_items.has(pos):
		ground_items[pos].erase(item)
		if ground_items[pos].is_empty():
			ground_items.erase(pos)

func ensure_chunks(center_wx: int, center_wy: int, radius_chunks: int = 2) -> void:
	var center_cc := get_chunk_coords(center_wx, center_wy)
	for dy in range(-radius_chunks, radius_chunks + 1):
		for dx in range(-radius_chunks, radius_chunks + 1):
			get_chunk(center_cc.x + dx, center_cc.y + dy)

func compute_fov(center: Vector2i, radius: int = 10) -> void:
	visible_tiles.clear()
	visible_tiles[center] = true
	explored_tiles[center] = true

	var num_rays: int = 72 + radius * 6
	var step: float = 0.5
	if radius > 20:
		step = 1.0

	for i in range(num_rays):
		var angle: float = (float(i) / float(num_rays)) * TAU
		var dx: float = cos(angle)
		var dy: float = sin(angle)
		var t: float = 0.5
		while t <= float(radius):
			var tx: int = int(round(float(center.x) + dx * t))
			var ty: int = int(round(float(center.y) + dy * t))
			var pos := Vector2i(tx, ty)
			visible_tiles[pos] = true
			explored_tiles[pos] = true
			if is_opaque(tx, ty):
				break
			t += step
