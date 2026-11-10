class_name WorldRenderer
extends Node2D

const TILE: int = 24
const ICON: float = 20.0
const HOLD_MS: float = 0.4
const PAN_PX: float = 8.0

static var overlay_state: Dictionary = {}
static var frame_dirty: bool = false

static func request_frame() -> void:
	frame_dirty = true

static func mode_stale() -> bool:
	if STATE.state == null:
		return overlay_state.size() > 0
	if not overlay_state.has("_run"):
		return false
	if is_same(STATE.state, overlay_state["_run"]):
		return false
	overlay_state.clear()
	return true

static func mode_stamp() -> void:
	overlay_state["_run"] = STATE.state

var icon_cache: Dictionary = {}
var enabled: bool = false
var _obj_defs: Dictionary = {}
var _last_hp := Vector2i(2147483647, 2147483647)
var _last_z: int = 2147483647
var _last_turn: int = -1
var _last_phase: String = ""
var _last_mouse := Vector2(-1.0e9, -1.0e9)
var _mark_acc: float = 0.0
var _mark_dec: int = 0
var _derived_turn: int = -2147483648
var _derived: Dictionary = {}
var _tgt_key: String = ""
var _tgt_valid: Array = []
var _tgt_hot: Array = []
var _throw_key: String = ""
var _throw_ok: Dictionary = {}
var press_active: bool = false
var press_moved: bool = false
var hold_fired: bool = false
var press_pos: Vector2 = Vector2.ZERO
var press_time: float = -1.0
var press_tile := Vector2i.ZERO

var _mm_root: Node2D = null
var _mm_solid: MultiMeshInstance2D = null
var _mm_icons: Dictionary = {}
var _mm_hero := Vector2i(2147483647, 2147483647)
var _mm_turn: int = -1
var _mm_z: int = -1
var _mm_cam_zoom: float = 1.6
var _mm_epoch: int = 0
var _mm_mutex: Mutex = Mutex.new()
var _mm_task_running: bool = false
var _mm_snapshot_epoch: int = -1
var _mm_ready: bool = false
var _mm_names: Array = []
var _mm_name_idx: Dictionary = {}
var _mm_w: int = 0
var _mm_h: int = 0
var _mm_ox: int = 0
var _mm_oy: int = 0
var _mm_char: PackedInt32Array = PackedInt32Array()
var _mm_bright: PackedFloat32Array = PackedFloat32Array()
var _mm_icon: PackedInt32Array = PackedInt32Array()
var _mm_out: Dictionary = {}
var _mm_root_pos: Vector2 = Vector2.ZERO
var _mm_tile_ids: Dictionary = {}

func _ready() -> void:
	_mm_root = Node2D.new()
	_mm_root.show_behind_parent = true
	add_child(_mm_root)
	_mm_solid = _make_mm(null, Vector2(TILE, TILE))
	_mm_root.add_child(_mm_solid)
	if WORLD.has_signal("tiles_dirty_sig"):
		WORLD.tiles_dirty_sig.connect(_on_tiles_dirty)

func _make_mm(tex: Texture2D, quad_size: Vector2) -> MultiMeshInstance2D:
	var mi := MultiMeshInstance2D.new()
	var mesh := QuadMesh.new()
	mesh.size = quad_size
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_2D
	mm.use_colors = true
	mm.mesh = mesh
	mm.instance_count = 0
	mi.multimesh = mm
	mi.texture = tex
	return mi

func _on_tiles_dirty(_wx: int, _wy: int) -> void:
	_mm_epoch += 1

func setup() -> void:
	enabled = true
	_mm_epoch += 1
	queue_redraw()

func _process(delta: float) -> void:
	_hold_maybe()
	_mm_poll()
	if not enabled:
		return
	_mark_acc = minf(_mark_acc + delta * 60.0, 240.0)
	_mark_dec = int(_mark_acc)
	_mark_acc -= float(_mark_dec)
	if frame_dirty:
		frame_dirty = false
		queue_redraw()
		return
	if STATE.state == null or STATE.hero() == null or WORLD.world == null:
		return
	var h: Variant = STATE.hero()
	var hp := Vector2i(int(h["pos"]["x"]), int(h["pos"]["y"]))
	var t := int(STATE.state["turn"])
	var zv := WORLD.z()
	var ph := str(STATE.state["phase"])
	if hp != _last_hp or t != _last_turn or zv != _last_z or ph != _last_phase:
		_last_hp = hp
		_last_turn = t
		_last_z = zv
		_last_phase = ph
		queue_redraw()
		return
	if overlay_state.has("bld"):
		var m := get_viewport().get_mouse_position()
		if m != _last_mouse:
			_last_mouse = m
			queue_redraw()

func icon_path_for(icon: String) -> String:
	for bucket: String in ["entity", "items", "object", "tiles", "ui"]:
		var p := "res://Assets/icons/" + bucket + "/" + icon + ".svg"
		if ResourceLoader.exists(p):
			return p
	return ""

func get_icon(icon: String) -> Texture2D:
	if icon_cache.has(icon):
		return icon_cache[icon]
	var p: String = icon_path_for(icon)
	var tex: Texture2D = null
	if p != "":
		tex = load(p)
	icon_cache[icon] = tex
	return tex

func tile_icon_name(ch: String) -> String:
	return str(DATA.world["tile_icon"].get(ch, ""))

func draw_icon(icon: String, center: Vector2, tint: Color, size: float = ICON) -> void:
	var tex := get_icon(icon)
	if tex == null:
		return
	var half := size * 0.5
	draw_texture_rect_region(tex, Rect2(center - Vector2(half, half), Vector2(size, size)), Rect2(Vector2.ZERO, tex.get_size()), tint)

func _mm_epoch_changed() -> bool:
	if STATE.state == null or STATE.hero() == null or WORLD.world == null:
		return false
	var h: Variant = STATE.hero()
	var ht := Vector2i(int(h["pos"]["x"]), int(h["pos"]["y"]))
	var t := int(STATE.state["turn"])
	var zv := WORLD.z()
	var cz := 1.6
	if STATE.node != null and STATE.node.camera != null:
		cz = STATE.node.camera.zoom.x
	if ht != _mm_hero or t != _mm_turn or zv != _mm_z or absf(cz - _mm_cam_zoom) > 0.05:
		_mm_hero = ht
		_mm_turn = t
		_mm_z = zv
		_mm_cam_zoom = cz
		return true
	return false

func _mm_icon_id(icon: String) -> int:
	if _mm_name_idx.has(icon):
		return int(_mm_name_idx[icon])
	_mm_name_idx[icon] = _mm_names.size()
	_mm_names.append(icon)
	return _mm_names.size() - 1

func _mm_snapshot() -> void:
	if STATE.state == null or STATE.hero() == null or WORLD.world == null:
		return
	var h: Variant = STATE.hero()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	var half_t := float(TILE) * 0.5
	var vp := get_viewport_rect().size
	var cam_z := 1.6
	if STATE.node != null and STATE.node.camera != null:
		cam_z = STATE.node.camera.zoom.x
	@warning_ignore("integer_division")
	var half_w := int(ceil((vp.x / maxf(0.1, cam_z)) / float(TILE) * 0.5)) + 4
	@warning_ignore("integer_division")
	var half_h := int(ceil((vp.y / maxf(0.1, cam_z)) / float(TILE) * 0.5)) + 4
	var radius := WORLD.view_range()
	var rx := clampi(maxi(radius + 4, half_w), 16, 90)
	var ry := clampi(maxi(int(float(radius) * 0.6) + 4, half_h), 12, 60)
	var cave := WORLD.z() >= 1
	var shadow_alpha: float = clampf(float(SET.getv("fog_shadow")) / 100.0, 0.0, 1.0)
	var unexp_alpha: float = clampf(float(SET.getv("fog_shade")) / 100.0, 0.0, 1.0)
	if cave:
		unexp_alpha = 1.0
	_mm_w = rx * 2 + 1
	_mm_h = ry * 2 + 1
	_mm_ox = hx - rx
	_mm_oy = hy - ry
	_mm_root_pos = Vector2(float(hx) * TILE + half_t, float(hy) * TILE + half_t)
	var n := _mm_w * _mm_h
	_mm_char.resize(n)
	_mm_bright.resize(n)
	_mm_icon.resize(n)
	_mm_names.clear()
	_mm_name_idx.clear()
	var shadow_dim := 0.55 * (1.0 - shadow_alpha * 0.5)
	for wy in range(_mm_oy, _mm_oy + _mm_h):
		var row := (wy - _mm_oy) * _mm_w
		for wx in range(_mm_ox, _mm_ox + _mm_w):
			var idx := row + (wx - _mm_ox)
			var seen := WORLD.seen_at(wx, wy)
			if not seen:
				_mm_char[idx] = 0
				_mm_bright[idx] = -unexp_alpha * 0.9
				_mm_icon[idx] = -1
				continue
			var ch := WORLD.tile_at(wx, wy)
			_mm_char[idx] = ch.unicode_at(0)
			var vis := WORLD.vis_has(wx, wy)
			var bright := shadow_dim
			if vis:
				bright = clampf(WORLD.light_at(wx, wy), 0.14, 1.0)
			if cave and not vis:
				bright = 0.08
			_mm_bright[idx] = bright
			var icon := tile_icon_name(ch)
			if icon != "" and (vis or not cave):
				_mm_icon[idx] = _mm_icon_id(icon)
			else:
				_mm_icon[idx] = -1

func _mm_dispatch() -> void:
	if _mm_task_running or _mm_w <= 0:
		return
	_mm_mutex.lock()
	_mm_task_running = true
	_mm_ready = false
	_mm_out.clear()
	_mm_mutex.unlock()
	WorkerThreadPool.add_task(_mm_build_task)

func _mm_build_task() -> void:
	var out := {}
	var solid: PackedFloat32Array = PackedFloat32Array()
	var dim: PackedFloat32Array = PackedFloat32Array()
	var half := float(TILE) * 0.5
	for wy in range(_mm_h):
		var cy: float = float((_mm_oy + wy) * TILE) + half - _mm_root_pos.y
		var row := wy * _mm_w
		for wx in range(_mm_w):
			var idx := row + wx
			var bright: float = _mm_bright[idx]
			var cx: float = float((_mm_ox + wx) * TILE) + half - _mm_root_pos.x
			if bright < 0.0:
				_push_instance(dim, cx, cy, Color(0.05, 0.05, 0.07, -bright))
				continue
			var code := _mm_char[idx]
			var td = _mm_tile_def_cached(code)
			if td == null:
				continue
			var base := Color(str(td["col"]))
			_push_instance(solid, cx, cy, Color(base.r * bright, base.g * bright, base.b * bright, 1.0))
			var iid := _mm_icon[idx]
			if iid >= 0:
				var key: String = str(_mm_names[iid])
				if not out.has(key):
					out[key] = PackedFloat32Array()
				_push_instance(out[key], cx, cy, Color(bright, bright, bright, 1.0))
	_mm_mutex.lock()
	_mm_out = out
	_mm_out["__solid"] = solid
	_mm_out["__dim"] = dim
	_mm_task_running = false
	_mm_ready = true
	_mm_mutex.unlock()

func _mm_tile_ids_cached(code: int) -> String:
	if _mm_tile_ids.has(code):
		return _mm_tile_ids[code]
	var ch := String.chr(code)
	_mm_tile_ids[code] = ch
	return ch

var _mm_tile_defs: Dictionary = {}

func _mm_tile_def_cached(code: int) -> Variant:
	var ch := _mm_tile_ids_cached(code)
	if _mm_tile_defs.has(ch):
		return _mm_tile_defs[ch]
	var td: Variant = WorldStore.tile_def(ch)
	_mm_tile_defs[ch] = td
	return td

func _push_instance(arr: PackedFloat32Array, cx: float, cy: float, col: Color) -> void:
	arr.push_back(1.0)
	arr.push_back(0.0)
	arr.push_back(0.0)
	arr.push_back(1.0)
	arr.push_back(cx)
	arr.push_back(cy)
	arr.push_back(col.r)
	arr.push_back(col.g)
	arr.push_back(col.b)
	arr.push_back(col.a)

func _mm_poll() -> void:
	if STATE.state == null or STATE.hero() == null or WORLD.world == null:
		return
	var swap: Dictionary = {}
	_mm_mutex.lock()
	if _mm_ready:
		swap = _mm_out
		_mm_out = {}
		_mm_ready = false
	_mm_mutex.unlock()
	if not swap.is_empty():
		_mm_root.position = _mm_root_pos
		_mm_commit(swap)
	if _mm_task_running:
		return
	if _mm_epoch_changed() or _mm_epoch != _mm_snapshot_epoch:
		_mm_snapshot_epoch = _mm_epoch
		_mm_snapshot()
		_mm_dispatch()

func _mm_commit(swap: Dictionary) -> void:
	var solid: PackedFloat32Array = swap.get("__solid", PackedFloat32Array())
	var dim: PackedFloat32Array = swap.get("__dim", PackedFloat32Array())
	var mm := _mm_solid.multimesh
	@warning_ignore("integer_division")
	var solid_rec_count := solid.size() / 10
	@warning_ignore("integer_division")
	var dim_rec_count := dim.size() / 10
	var solid_count := solid_rec_count + dim_rec_count
	@warning_ignore("integer_division")
	mm.instance_count = solid_count
	mm.visible_instance_count = solid_count
	var idx := 0
	for i in range(solid_rec_count):
		_mm_set_instance(mm, idx, solid, i)
		idx += 1
	for i in range(dim_rec_count):
		_mm_set_instance(mm, idx, dim, i)
		idx += 1
	for key in swap.keys():
		if key == "__solid" or key == "__dim":
			continue
		var mi: MultiMeshInstance2D = null
		if _mm_icons.has(key):
			mi = _mm_icons[key]
		else:
			mi = _make_mm(get_icon(key), Vector2(ICON, ICON))
			_mm_icons[key] = mi
			_mm_root.add_child(mi)
		var arr: PackedFloat32Array = swap[key]
		var im: MultiMesh = mi.multimesh
		@warning_ignore("integer_division")
		var icon_count := arr.size() / 10
		@warning_ignore("integer_division")
		im.instance_count = icon_count
		im.visible_instance_count = icon_count
		for i in range(icon_count):
			_mm_set_instance(im, i, arr, i)
	for key in _mm_icons.keys():
		if not swap.has(key):
			var stale: MultiMeshInstance2D = _mm_icons[key]
			stale.multimesh.instance_count = 0
			stale.multimesh.visible_instance_count = 0

func _mm_set_instance(mm: MultiMesh, idx: int, arr: PackedFloat32Array, rec: int) -> void:
	var off := rec * 10
	var xf := Transform2D(Vector2(arr[off], arr[off + 1]), Vector2(arr[off + 2], arr[off + 3]), Vector2(arr[off + 4], arr[off + 5]))
	mm.set_instance_transform_2d(idx, xf)
	mm.set_instance_color(idx, Color(arr[off + 6], arr[off + 7], arr[off + 8], arr[off + 9]))

func _draw() -> void:
	if not enabled or STATE.state == null or STATE.hero() == null or WORLD.world == null:
		return
	var h: Variant = STATE.hero()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	var vp := get_viewport_rect().size
	var cam_z := 1.6
	if STATE.node != null and STATE.node.camera != null:
		cam_z = STATE.node.camera.zoom.x
	@warning_ignore("integer_division")
	var half_w := int(ceil((vp.x / maxf(0.1, cam_z)) / float(TILE) * 0.5)) + 4
	@warning_ignore("integer_division")
	var half_h := int(ceil((vp.y / maxf(0.1, cam_z)) / float(TILE) * 0.5)) + 4
	var radius := WORLD.view_range()
	var rx := clampi(maxi(radius + 4, half_w), 16, 90)
	var ry := clampi(maxi(int(float(radius) * 0.6) + 4, half_h), 12, 60)
	for m in WORLD.world["mobs"]:
		if int(m["hp"]) <= 0:
			continue
		if not _ent_visible(m):
			continue
		_draw_ent(m, Color("#e57373"), false)
	for n in WORLD.world["npcs"]:
		if n.has("hp") and int(n["hp"]) <= 0:
			continue
		if not _ent_visible(n):
			continue
		_draw_ent(n, Color("#7fb2d0"), true)
	var hpos := Vector2(float(hx * TILE), float(hy * TILE))
	draw_icon(str(h.get("icon", "comp")), hpos + Vector2(TILE * 0.5, TILE * 0.5), Color("#ffeb3b"))
	draw_arc(hpos + Vector2(TILE * 0.5, TILE * 0.5), TILE * 0.52, 0, TAU, 24, Color(1, 0.95, 0.5, 0.8), 1.5)
	var derived := _hero_derived(h)
	draw_rect(Rect2(hpos + Vector2(2, TILE - 5), Vector2((TILE - 4) * clampf(float(h["hp"]) / float(derived["hp_max"]), 0.0, 1.0), 3)), Color(0.85, 0.25, 0.25))
	if STATE.state.get("sleep", null) != null:
		var font := ThemeDB.fallback_font
		draw_string(font, hpos + Vector2(-40, -14), "sleeping...", HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Color(0.7, 0.8, 1.0))
	_draw_sparse(rx, ry, hx, hy)
	_draw_overlays()

func _hero_derived(h: Dictionary) -> Dictionary:
	var t := int(STATE.state["turn"])
	if t != _derived_turn:
		_derived_turn = t
		_derived = Hero.calc_derived(h)
	return _derived

func _draw_sparse(rx: int, ry: int, hx: int, hy: int) -> void:
	var cave := WORLD.z() >= 1
	var shadow_alpha: float = clampf(float(SET.getv("fog_shadow")) / 100.0, 0.0, 1.0)
	var shadow_dim := 0.55 * (1.0 - shadow_alpha * 0.5)
	var ground_by_pos: Dictionary = {}
	var ground_rank_by_pos: Dictionary = {}
	for g in WORLD.world["ground"]:
		var gx := int(g["x"])
		var gy := int(g["y"])
		if gx < hx - rx or gx > hx + rx or gy < hy - ry or gy > hy + ry:
			continue
		var gkey := WorldStore.gkey(gx, gy)
		var rank := WORLD.ground_rank(g)
		if ground_rank_by_pos.has(gkey) and int(ground_rank_by_pos[gkey]) <= rank:
			continue
		ground_by_pos[gkey] = g
		ground_rank_by_pos[gkey] = rank
	for wy in range(hy - ry, hy + ry + 1):
		for wx in range(hx - rx, hx + rx + 1):
			var seen := WORLD.seen_at(wx, wy)
			if not seen:
				continue
			var vis := WORLD.vis_has(wx, wy)
			if cave and not vis:
				continue
			var pos := Vector2(float(wx * TILE), float(wy * TILE))
			var bright := shadow_dim
			if vis:
				bright = clampf(WORLD.light_at(wx, wy), 0.14, 1.0)
			var o: Variant = WORLD.obj_at(wx, wy)
			if o != null:
				var ok := str(o["k"])
				var od: Dictionary
				if _obj_defs.has(ok):
					od = _obj_defs[ok]
				else:
					od = DATA.world["objs"][ok]
					_obj_defs[ok] = od
				var ohp := WORLD.obj_hp_left(wx, wy)
				var o_bright := bright * 0.9
				if ohp == int(od["hp"]):
					o_bright = bright
				draw_icon(str(od["icon"]), pos + Vector2(TILE * 0.5, TILE * 0.5), Color(o_bright, o_bright, o_bright), 18.0)
			if not vis:
				continue
			var tint := Color(bright, bright, bright)
			var g: Variant = ground_by_pos.get(WorldStore.gkey(wx, wy), null)
			if g != null:
				var gi := "gold"
				if g["kind"] == "item" and g["it"] != null:
					gi = Items.item_icon(g["it"])
				elif g["kind"] == "plant":
					gi = "plant"
				elif g["kind"] == "chest":
					gi = "chest"
				draw_icon(gi, pos + Vector2(TILE * 0.5, TILE * 0.28), tint, 14.0)

func _ent_visible(e: Dictionary) -> bool:
	var h: Variant = STATE.hero()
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
		e["mark"] = maxi(0, int(e["mark"]) - _mark_dec)
	if e.has("hp") and e.has("hp_max"):
		var frac := clampf(float(e["hp"]) / maxf(1.0, float(e["hp_max"])), 0.0, 1.0)
		draw_rect(Rect2(pos + Vector2(2, TILE - 5), Vector2(TILE - 4, 3)), Color(0.15, 0.15, 0.15))
		draw_rect(Rect2(pos + Vector2(2, TILE - 5), Vector2((TILE - 4) * frac, 3)), Color(0.2 + 0.6 * (1.0 - frac), 0.75 * frac + 0.1, 0.2))

func screen_to_world(screen_pos: Vector2, _cam: Camera2D) -> Vector2i:
	var world_px := get_global_transform_with_canvas().affine_inverse() * screen_pos
	return Vector2i(int(floor(world_px.x / float(TILE))), int(floor(world_px.y / float(TILE))))

func _play_input_ok() -> bool:
	if STATE.state == null:
		return false
	if STATE.state["phase"] != "play" or STATE.state.get("dying", 0) or UI.modal_open():
		return false
	return true

func _unhandled_input(event: InputEvent) -> void:
	if not _play_input_ok():
		press_active = false
		return
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			_left_button(mb)
		elif mb.button_index == MOUSE_BUTTON_RIGHT and mb.pressed:
			get_viewport().set_input_as_handled()
			press_active = false
			if Act.build_active():
				Act.build_cancel("Build cancelled.")
				return
			if Items.throw_active():
				Items.throw_cancel()
				return
			if Skills.tgt_active():
				Skills.tgt_cancel()
				return
			Walk.stop_walk()
			var t := screen_to_world(mb.position, null)
			UiInspect.inspect_tile(t.x, t.y)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			get_viewport().set_input_as_handled()
			if STATE.node != null:
				STATE.node.zoom_in()
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			get_viewport().set_input_as_handled()
			if STATE.node != null:
				STATE.node.zoom_out()
	elif event is InputEventMouseMotion and press_active:
		var mm := event as InputEventMouseMotion
		if (mm.position - press_pos).length() > PAN_PX:
			press_moved = true
			press_active = false
	elif event is InputEventKey and event.pressed and not event.echo:
		var key := (event as InputEventKey).keycode
		if key == KEY_EQUAL or key == KEY_KP_ADD:
			if STATE.node != null:
				get_viewport().set_input_as_handled()
				STATE.node.zoom_in()
				return
		elif key == KEY_MINUS or key == KEY_KP_SUBTRACT:
			if STATE.node != null:
				get_viewport().set_input_as_handled()
				STATE.node.zoom_out()
				return
		elif key == KEY_0 or key == KEY_KP_0 or key == KEY_HOME:
			if STATE.node != null:
				get_viewport().set_input_as_handled()
				STATE.node.zoom_reset()
				return
		if key != KEY_ESCAPE:
			return
		if Act.build_active():
			get_viewport().set_input_as_handled()
			Act.build_cancel("Build cancelled.")
		elif Items.throw_active():
			get_viewport().set_input_as_handled()
			Items.throw_cancel()
		elif Skills.tgt_active():
			get_viewport().set_input_as_handled()
			Skills.tgt_cancel()

func _left_button(mb: InputEventMouseButton) -> void:
	get_viewport().set_input_as_handled()
	if mb.pressed:
		press_active = true
		press_moved = false
		hold_fired = false
		press_pos = mb.position
		press_time = float(Time.get_ticks_msec()) / 1000.0
		press_tile = screen_to_world(mb.position, null)
		Walk.stop_walk()
		return
	press_active = false
	if hold_fired or press_moved:
		return
	if not _play_input_ok():
		return
	Walk.tap_action(press_tile.x, press_tile.y)
	UI.refresh()

func _hold_maybe() -> void:
	if not press_active or hold_fired or press_moved:
		return
	if not _play_input_ok():
		press_active = false
		return
	var held := float(Time.get_ticks_msec()) / 1000.0 - press_time
	if held < HOLD_MS:
		return
	hold_fired = true
	press_active = false
	Walk.stop_walk()
	UiInspect.inspect_tile(press_tile.x, press_tile.y)

func _draw_overlays() -> void:
	if STATE.state == null or STATE.state["phase"] != "play":
		return
	mode_stale()
	if overlay_state.has("bld"):
		_draw_build_overlay()
	if overlay_state.has("tgt"):
		_draw_skill_overlay()
	if overlay_state.has("throw"):
		_draw_throw_overlay()
	if overlay_state.has("ins"):
		_draw_inspect_outline()

func _draw_build_overlay() -> void:
	var h: Variant = STATE.hero()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	var def: Dictionary = overlay_state["bld"]["def"]
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if dx == 0 and dy == 0:
				continue
			var wx := hx + dx
			var wy := hy + dy
			if not WORLD.seen_at(wx, wy):
				continue
			var pos := Vector2(float(wx * TILE), float(wy * TILE))
			var rect := Rect2(pos, Vector2(TILE, TILE))
			if Act.build_check(wx, wy, def) == null:
				draw_rect(rect, Color(0.3, 0.78, 0.35, 0.3))
				draw_rect(rect, Color(0.3, 0.85, 0.4, 0.9), false, 1.5)
			else:
				draw_rect(rect, Color(0.88, 0.3, 0.3, 0.25))
	var mt := screen_to_world(get_viewport().get_mouse_position(), null)
	if WORLD.seen_at(mt.x, mt.y):
		var mpos := Vector2(float(mt.x * TILE), float(mt.y * TILE))
		draw_rect(Rect2(mpos, Vector2(TILE, TILE)), Color(1.0, 0.9, 0.5, 0.9), false, 2.0)

func _draw_skill_overlay() -> void:
	var id := str(overlay_state["tgt"]["id"])
	var h: Variant = STATE.hero()
	var key := id + "|" + str(int(h["pos"]["x"])) + "," + str(int(h["pos"]["y"])) + "|" + str(int(STATE.state["turn"]))
	if key != _tgt_key:
		_tgt_key = key
		_tgt_valid = Skills.tgt_valid_tiles(id)
		_tgt_hot = Skills.tgt_hot_tiles(id)
	for t in _tgt_valid:
		var pos := Vector2(float(int(t[0]) * TILE), float(int(t[1]) * TILE))
		draw_rect(Rect2(pos, Vector2(TILE, TILE)), Color(0.48, 0.65, 1.0, 0.16))
	for t in _tgt_hot:
		var pos := Vector2(float(int(t[0]) * TILE), float(int(t[1]) * TILE))
		draw_rect(Rect2(pos, Vector2(TILE, TILE)), Color(0.48, 0.65, 1.0, 0.34))
		draw_rect(Rect2(pos, Vector2(TILE, TILE)), Color(0.48, 0.65, 1.0, 0.85), false, 1.5)

func _draw_throw_overlay() -> void:
	var h: Variant = STATE.hero()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	var key := str(hx) + "," + str(hy) + "|" + str(int(STATE.state["turn"]))
	if key != _throw_key:
		_throw_key = key
		_throw_ok = {}
		for dy in range(-4, 5):
			for dx in range(-4, 5):
				var dd := maxi(absi(dx), absi(dy))
				if dd < 1 or dd > 4:
					continue
				if Path.los_clear(hx, hy, hx + dx, hy + dy):
					_throw_ok[str(dx) + "," + str(dy)] = true
	for dy in range(-4, 5):
		for dx in range(-4, 5):
			if not _throw_ok.has(str(dx) + "," + str(dy)):
				continue
			var pos := Vector2(float((hx + dx) * TILE), float((hy + dy) * TILE))
			draw_rect(Rect2(pos, Vector2(TILE, TILE)), Color(1.0, 0.84, 0.42, 0.16))

func _draw_inspect_outline() -> void:
	var ins: Dictionary = overlay_state["ins"]
	var pos := Vector2(float(int(ins["x"]) * TILE), float(int(ins["y"]) * TILE))
	draw_rect(Rect2(pos, Vector2(TILE, TILE)), Color(1.0, 0.84, 0.42, 0.9), false, 2.0)
