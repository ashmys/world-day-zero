class_name WorldRenderer
extends Node2D

const TILE_SIZE: int = 24
const ICON_SIZE: float = 20.0

var grid
var player

var default_font: Font
var _icon_cache: Dictionary = {}

func setup(p_grid: WorldGrid, p_player: Player) -> void:
	grid = p_grid
	player = p_player
	default_font = ThemeDB.fallback_font

func _get_icon(rel_path: String) -> Texture2D:
	if _icon_cache.has(rel_path):
		return _icon_cache[rel_path]
	var full_path: String = "res://Assets/icons/" + rel_path
	if ResourceLoader.exists(full_path):
		var tex: Texture2D = load(full_path)
		_icon_cache[rel_path] = tex
		return tex
	_icon_cache[rel_path] = null
	return null

func _draw_icon(tex: Texture2D, center: Vector2, tint: Color) -> void:
	if not tex:
		return
	var half: float = ICON_SIZE * 0.5
	var rect := Rect2(center - Vector2(half, half), Vector2(ICON_SIZE, ICON_SIZE))
	draw_texture_rect_region(tex, rect, Rect2(Vector2.ZERO, tex.get_size()), tint)

func _process(_delta: float) -> void:
	queue_redraw()

func _draw() -> void:
	if not grid or not player:
		return

	var font: Font = default_font
	if not font:
		font = ThemeDB.fallback_font

	var center: Vector2i = player.grid_pos
	var view_range_x: int = 20
	var view_range_y: int = 14

	# 1. Draw tiles
	for vy in range(-view_range_y, view_range_y + 1):
		for vx in range(-view_range_x, view_range_x + 1):
			var wx: int = center.x + vx
			var wy: int = center.y + vy
			var pos := Vector2i(wx, wy)
			var is_visible: bool = grid.visible_tiles.has(pos)
			var is_explored: bool = grid.explored_tiles.has(pos)
			if not is_explored:
				continue
			var screen_pos := Vector2(float(wx * TILE_SIZE), float(wy * TILE_SIZE))
			var tile_rect := Rect2(screen_pos, Vector2(TILE_SIZE, TILE_SIZE))
			var code: String = grid.get_tile(wx, wy)
			var def: TileInfo.TileDef = TileInfo.get_def(code)
			if is_visible:
				draw_rect(tile_rect, def.bg_color)
				if font and not def.glyph.is_empty():
					draw_string(font, screen_pos + Vector2(4, 17), def.glyph, HORIZONTAL_ALIGNMENT_CENTER, -1, 13, def.ink_color)
			else:
				draw_rect(tile_rect, def.bg_color.darkened(0.65))
				if font and not def.glyph.is_empty():
					draw_string(font, screen_pos + Vector2(4, 17), def.glyph, HORIZONTAL_ALIGNMENT_CENTER, -1, 13, def.ink_color.darkened(0.65))

	# 2. Ground items (visible only)
	for item_pos in grid.ground_items.keys():
		if not grid.visible_tiles.has(item_pos):
			continue
		var items: Array = grid.ground_items[item_pos]
		if items.is_empty():
			continue
		var it = items[0]
		var iscreen := Vector2(float(item_pos.x * TILE_SIZE), float(item_pos.y * TILE_SIZE))
		var icon_center := iscreen + Vector2(TILE_SIZE * 0.5, TILE_SIZE * 0.5)
		var tex: Texture2D = _get_icon(it.icon_path)
		if tex:
			_draw_icon(tex, icon_center, it.color)
		else:
			draw_string(font, iscreen + Vector2(4, 17), it.glyph, HORIZONTAL_ALIGNMENT_CENTER, -1, 14, it.color)

	# 3. Mobs (visible only)
	for mob in grid.mobs:
		if mob == null or not mob.is_alive:
			continue
		if not grid.visible_tiles.has(mob.grid_pos):
			continue
		var mscreen := Vector2(float(mob.grid_pos.x * TILE_SIZE), float(mob.grid_pos.y * TILE_SIZE))
		var mob_center := mscreen + Vector2(TILE_SIZE * 0.5, TILE_SIZE * 0.5)
		var mob_tex: Texture2D = _get_icon(mob.icon_path)
		if mob_tex:
			_draw_icon(mob_tex, mob_center, mob.glyph_color)
		else:
			draw_rect(Rect2(mscreen + Vector2(2, 2), Vector2(TILE_SIZE - 4, TILE_SIZE - 4)), Color(0, 0, 0, 0.4))
			draw_string(font, mscreen + Vector2(4, 17), mob.glyph, HORIZONTAL_ALIGNMENT_CENTER, -1, 15, mob.glyph_color)

	# 4. Player
	if player and player.is_alive:
		var pscreen := Vector2(float(player.grid_pos.x * TILE_SIZE), float(player.grid_pos.y * TILE_SIZE))
		var player_center := pscreen + Vector2(TILE_SIZE * 0.5, TILE_SIZE * 0.5)
		var player_tex: Texture2D = _get_icon("entity/figure.svg")
		if player_tex:
			_draw_icon(player_tex, player_center, player.glyph_color)
		else:
			draw_rect(Rect2(pscreen + Vector2(2, 2), Vector2(TILE_SIZE - 4, TILE_SIZE - 4)), Color(0, 0, 0, 0.5))
			draw_string(font, pscreen + Vector2(4, 17), player.glyph, HORIZONTAL_ALIGNMENT_CENTER, -1, 17, player.glyph_color)

func world_to_screen(wx: int, wy: int) -> Vector2:
	return Vector2(float(wx * TILE_SIZE), float(wy * TILE_SIZE))

func screen_to_world(screen_pos: Vector2) -> Vector2i:
	return Vector2i(int(floor(screen_pos.x / float(TILE_SIZE))), int(floor(screen_pos.y / float(TILE_SIZE))))
