class_name WorldRenderer
extends Node2D

# Immediate-mode world painter: tiles + icons, ground, entities, fog, light.
# All state lives in autoloads; this node only reads it each frame.

const TILE: int = 24
const ICON: float = 20.0

var icon_cache: Dictionary = {}
var enabled: bool = false

func setup() -> void:
	enabled = true
	queue_redraw()

func _process(_delta: float) -> void:
	if enabled:
		queue_redraw()

func icon_path_for(name: String) -> String:
	for bucket: String in ["entity", "items", "object", "tiles", "ui"]:
		var p := "res://Assets/icons/" + bucket + "/" + name + ".svg"
		if ResourceLoader.exists(p):
			return p
	return ""

func get_icon(name: String) -> Texture2D:
	if icon_cache.has(name):
		return icon_cache[name]
	var p: String = icon_path_for(name)
	var tex: Texture2D = null
	if p != "":
		tex = load(p)
	icon_cache[name] = tex
	return tex

func tile_icon_name(ch: String) -> String:
	return str(DATA.world["tile_icon"].get(ch, ""))

func draw_icon(name: String, center: Vector2, tint: Color, size: float = ICON) -> void:
	var tex := get_icon(name)
	if tex == null:
		return
	var half := size * 0.5
	draw_texture_rect_region(tex, Rect2(center - Vector2(half, half), Vector2(size, size)), Rect2(Vector2.ZERO, tex.get_size()), tint)

func _draw() -> void:
	if not enabled or STATE.state == null or STATE.hero() == null or WORLD.world == null:
		return
	var h = STATE.hero()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	var radius := WORLD.view_range()
	var rx := clampi(radius + 4, 12, 60)
	var ry := clampi(int(rx * 0.6), 8, 40)
	var cave := WORLD.z() >= 1
	var unexplored_alpha: float = (1.0 if cave else clampf(float(SET.getv("fog_shade")) / 100.0, 0.0, 1.0))
	var shadow_alpha: float = clampf(float(SET.getv("fog_shadow")) / 100.0, 0.0, 1.0)
	var ents_drawn := {}
	for wy in range(hy - ry, hy + ry + 1):
		for wx in range(hx - rx, hx + rx + 1):
			var pos := Vector2(float(wx * TILE), float(wy * TILE))
			var rect := Rect2(pos, Vector2(TILE, TILE))
			var seen := WORLD.seen_at(wx, wy)
			var vis := WORLD.vis_has(wx, wy)
			if not seen:
				if unexplored_alpha <= 0.01:
					continue
				var dim := Color(0.05, 0.05, 0.07, unexplored_alpha * 0.9)
				draw_rect(rect, dim)
				continue
			var ch := WORLD.tile_at(wx, wy)
			var td = WORLD.tile_def(ch)
			if td == null:
				continue
			var base := Color(str(td["col"]))
			var bright := 1.0
			if vis:
				bright = clampf(WORLD.light_at(wx, wy), 0.14, 1.0)
			else:
				bright = 0.55 * (1.0 - shadow_alpha * 0.5)
			if cave and not vis:
				bright = 0.08
			draw_rect(rect, Color(base.r * bright, base.g * bright, base.b * bright))
			if not vis:
				continue
			var tint := Color(bright, bright, bright)
			var icon := tile_icon_name(ch)
			if icon != "":
				draw_icon(icon, pos + Vector2(TILE * 0.5, TILE * 0.5), tint)
			var o = WORLD.obj_at(wx, wy)
			if o != null:
				var od: Dictionary = DATA.world["objs"][o["k"]]
				var ohp := WORLD.obj_hp_left(wx, wy)
				var o_bright := bright if (ohp == int(od["hp"])) else bright * 0.9
				draw_icon(str(od["icon"]), pos + Vector2(TILE * 0.5, TILE * 0.5), Color(o_bright, o_bright, o_bright), 18.0)
			var g = WORLD.ground_at(wx, wy)
			if g != null:
				var gi := "gold"
				if g["kind"] == "item" and g["it"] != null:
					gi = Items.item_icon(g["it"])
				elif g["kind"] == "plant":
					gi = "plant"
				elif g["kind"] == "chest":
					gi = "chest"
				draw_icon(gi, pos + Vector2(TILE * 0.5, TILE * 0.28), Color(bright, bright, bright), 14.0)
	# Entities
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) <= 0:
			continue
		if not _ent_visible(m):
			continue
		_draw_ent(m, Color("#e57373"), false)
		ents_drawn[WORLD.gkey(int(m["x"]), int(m["y"]))] = true
	for n in WORLD.world["npcs"]:
		if n.has("hp") and int(n["hp"]) <= 0:
			continue
		if not _ent_visible(n):
			continue
		_draw_ent(n, Color("#7fb2d0"), true)
		ents_drawn[WORLD.gkey(int(n["x"]), int(n["y"]))] = true
	# Hero
	var hpos := Vector2(float(hx * TILE), float(hy * TILE))
	draw_icon(str(h.get("icon", "comp")), hpos + Vector2(TILE * 0.5, TILE * 0.5), Color("#ffeb3b"))
	draw_arc(hpos + Vector2(TILE * 0.5, TILE * 0.5), TILE * 0.52, 0, TAU, 24, Color(1, 0.95, 0.5, 0.8), 1.5)
	var derived := Hero.calc_derived(h)
	draw_rect(Rect2(hpos + Vector2(2, TILE - 5), Vector2((TILE - 4) * clampf(float(h["hp"]) / float(derived["hp_max"]), 0.0, 1.0), 3)), Color(0.85, 0.25, 0.25))
	# Sleep chip
	if STATE.state.get("sleep", null) != null:
		var font := ThemeDB.fallback_font
		draw_string(font, hpos + Vector2(-40, -14), "sleeping...", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.7, 0.8, 1.0))

func _ent_visible(e: Dictionary) -> bool:
	var h = STATE.hero()
	var d := Rng.dist(int(e["x"]), int(e["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
	if d <= 2:
		return true
	if not WORLD.vis_has(int(e["x"]), int(e["y"])):
		return false
	return WORLD.lit_here(int(e["x"]), int(e["y"]))

func _draw_ent(e: Dictionary, ring: Color, is_npc: bool) -> void:
	var pos := Vector2(float(int(e["x"]) * TILE), float(int(e["y"]) * TILE))
	var center := pos + Vector2(TILE * 0.5, TILE * 0.5)
	var hostile: bool = Combat.ent_hostile(e)
	var asleep: bool = int(e.get("asleep", 0)) > 0
	if hostile:
		ring = Color("#e05656")
	elif is_npc:
		ring = Color("#8fd08f")
	else:
		ring = Color("#9a9a9a")
	draw_arc(center, TILE * 0.55, 0, TAU, 20, Color(ring.r, ring.g, ring.b, 0.55), 1.0)
	var icon := str(e.get("icon", "fang"))
	draw_icon(icon, center, Color.WHITE)
	if asleep:
		draw_string(ThemeDB.fallback_font, pos + Vector2(6, 8), "z", HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(0.7, 0.8, 1.0))
	if int(e.get("mark", 0)) > 0:
		e["mark"] = int(e["mark"]) - 1
	if e.has("hp") and e.has("hp_max"):
		var frac := clampf(float(e["hp"]) / maxf(1.0, float(e["hp_max"])), 0.0, 1.0)
		draw_rect(Rect2(pos + Vector2(2, TILE - 5), Vector2(TILE - 4, 3)), Color(0.15, 0.15, 0.15))
		draw_rect(Rect2(pos + Vector2(2, TILE - 5), Vector2((TILE - 4) * frac, 3)), Color(0.2 + 0.6 * (1.0 - frac), 0.75 * frac + 0.1, 0.2))

func screen_to_world(screen_pos: Vector2, cam: Camera2D) -> Vector2i:
	var world_px := get_global_transform_with_canvas().affine_inverse() * screen_pos
	return Vector2i(int(floor(world_px.x / float(TILE))), int(floor(world_px.y / float(TILE))))
