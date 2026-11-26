class_name Minimap
extends Control

const SEC_ROUGH_N: int = 32
const SEC_PX: int = 64
const SEC_ROUGH_ALPHA: float = 0.85
const SEC_STRUCT: String = "bHVLWODEuFdcPRt"
const BG: Color = Color("#0a0c10")
const CELL_BG: Color = Color("#07080b")
const NO_DATA: Color = Color("#0d1016")
const FOG: Color = Color(0.05, 0.05, 0.07, 0.9)
const GRID_SEEN: Color = Color(0.941, 0.949, 0.918, 0.08)
const GRID_ROUGH: Color = Color(0.941, 0.949, 0.918, 0.05)
const TOWN_FILL: Color = Color(1.0, 0.843, 0.419, 0.16)
const TOWN_LINE: Color = Color(1.0, 0.843, 0.419, 0.8)
const HERO_LINE: Color = Color(0.478, 0.655, 1.0, 0.9)
const ROUTE_LINE: Color = Color(0.588, 0.745, 1.0, 0.9)
const POI_TINT: Color = Color(0.788, 0.639, 1.0)
const CAPTION_COL: Color = Color(0.545, 0.576, 0.639)
const NEAR_PX_MIN: float = 2.0
const NEAR_PX_MAX: float = 8.0
const SEC_TS_MIN: float = 24.0
const SEC_TS_MAX: float = 160.0

var mode: String = "near"
var near_px: float = 4.0
var sec_ts: float = 56.0
var follow: bool = true
var cam: Vector2 = Vector2.ZERO
var enabled: bool = true

var icon_cache: Dictionary = {}
var rough_tex: Dictionary = {}
var rough_order: Array = []
var preview_tex: Dictionary = {}
var preview_order: Array = []
var build_queue: Array = []
var queued: Dictionary = {}
var dirty_preview: Dictionary = {}
var _build_busy: bool = false
var _build_epoch: int = 0
var _near_busy: bool = false
var _near_revision: int = 0
var _near_request_key: String = ""
var _near_ready_key: String = ""
var _near_texture: Texture2D = null
var _ep_seed: String = ""
var _ep_z: int = 2147483647
var _ep_all: int = -1
var _force_draw: bool = true
var _last_h := Vector2i(2147483647, 2147483647)
var _last_turn: int = -1
var _last_q: int = -1
var _sort_center := Vector2.ZERO
var drag_from: Vector2 = Vector2.ZERO
var dragging: bool = false
var drag_moved: bool = false

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	set_anchors_preset(Control.PRESET_TOP_RIGHT)
	offset_left = -266.0
	offset_top = 144.0
	offset_right = -58.0
	offset_bottom = 352.0
	WORLD.tiles_dirty_sig.connect(_on_tile_dirty)

func set_mode(m: String) -> void:
	if m == "near" or m == "sector":
		mode = m
	queue_redraw()

func toggle_mode() -> void:
	if mode == "sector":
		mode = "near"
	else:
		mode = "sector"
	queue_redraw()

func _on_tile_dirty(wx: int, wy: int) -> void:
	dirty_preview[str(WorldStore.sec_of(wx)) + "," + str(WorldStore.sec_of(wy))] = 1
	_near_revision += 1

func _cache_epoch() -> String:
	if STATE.state == null or WORLD.world == null:
		return ""
	return str(STATE.state["seed_text"]) + "|" + str(WORLD.z()) + "|" + str(WORLD.world.get("all_seen", 0))

func _process(_delta: float) -> void:
	var should := STATE.state != null and str(STATE.state[&"phase"]) == "play"
	if visible != should:
		visible = should
		_force_draw = true
	if not enabled or not is_visible_in_tree():
		return
	if STATE.state == null or STATE.hero() == null or WORLD.world == null:
		return
	var seed_txt := str(STATE.state["seed_text"])
	var zv := WORLD.z()
	var all_seen := int(WORLD.world.get("all_seen", 0))
	if seed_txt != _ep_seed or zv != _ep_z or all_seen != _ep_all:
		_ep_seed = seed_txt
		_ep_z = zv
		_ep_all = all_seen
		rough_tex = {}
		rough_order = []
		preview_tex = {}
		preview_order = []
		build_queue = []
		queued = {}
		dirty_preview = {}
		_build_epoch += 1
		_near_revision += 1
		_force_draw = true
	if mode == "near":
		_pump_near_build()
	else:
		_pump_build()
	var h: Variant = STATE.hero()
	var hp := Vector2i(int(h["pos"]["x"]), int(h["pos"]["y"]))
	var t := int(STATE.state["turn"])
	if _force_draw or hp != _last_h or t != _last_turn or build_queue.size() != _last_q:
		_force_draw = false
		_last_h = hp
		_last_turn = t
		_last_q = build_queue.size()
		queue_redraw()

func _view_center() -> Vector2:
	if follow:
		var h: Variant = STATE.hero()
		if h != null:
			return Vector2(float(int(h["pos"]["x"])), float(int(h["pos"]["y"])))
	return cam

func _px_per_tile() -> float:
	if mode == "sector":
		return sec_ts / float(DATA.TSEC)
	return near_px

func _rough_radius() -> int:
	return clampi(int(round(float(SET.getv("rough_sec_rad")))), 1, 78)

func _sec_dist(sx: int, sy: int, c: Vector2) -> float:
	@warning_ignore("integer_division")
	var dx: float = float(sx * DATA.TSEC + DATA.TSEC / 2) - c.x
	@warning_ignore("integer_division")
	var dy: float = float(sy * DATA.TSEC + DATA.TSEC / 2) - c.y
	return sqrt(dx * dx + dy * dy)

func _mark_queue(kind: String, sx: int, sy: int) -> void:
	var qkey := kind + "|" + str(sx) + "," + str(sy)
	if queued.has(qkey):
		return
	queued[qkey] = 1
	build_queue.append({"kind": kind, "sx": sx, "sy": sy})

func _pump_build() -> void:
	if _build_busy:
		return
	_build_busy = true
	await _pump_build_async()
	_build_busy = false

func _pump_build_async() -> void:
	if dirty_preview.size() > 0:
		var dkey: String = str(dirty_preview.keys()[0])
		dirty_preview.erase(dkey)
		var parts: PackedStringArray = dkey.split(",")
		var dsx := int(parts[0])
		var dsy := int(parts[1])
		var ck := str(dsx) + "," + str(dsy)
		if preview_tex.has(ck):
			preview_tex.erase(ck)
			_erase_order(preview_order, ck)
		_mark_queue("preview", dsx, dsy)
	if build_queue.is_empty():
		return
	var c0 := _view_center()
	var keep: Array = []
	var rad: int = _rough_radius()
	for it in build_queue:
		if str(it["kind"]) == "rough" and _sec_dist(int(it["sx"]), int(it["sy"]), c0) > float(rad) * float(DATA.TSEC):
			queued.erase("rough|" + str(it["sx"]) + "," + str(it["sy"]))
			continue
		keep.append(it)
	build_queue = keep
	if build_queue.is_empty():
		return
	_sort_center = c0
	build_queue.sort_custom(_cmp_build)
	var n := 0
	while build_queue.size() > 0 and n < 2:
		var it2: Dictionary = build_queue.pop_front()
		queued.erase(str(it2["kind"]) + "|" + str(it2["sx"]) + "," + str(it2["sy"]))
		if str(it2["kind"]) == "rough":
			await build_rough_tex(int(it2["sx"]), int(it2["sy"]))
		else:
			await build_preview_tex(int(it2["sx"]), int(it2["sy"]))
		n += 1

func _near_build_key() -> String:
	var c := _view_center()
	return str(_build_epoch) + "|" + str(_near_revision) + "|" + str(STATE.state["turn"]) + "|" + str(STATE.state["day"]) + "|" + str(STATE.state["time"]["clock"]) + "|" + str(WORLD.z()) + "|" + str(c.x) + "|" + str(c.y) + "|" + str(near_px) + "|" + str(size.x) + "|" + str(size.y)

func _pump_near_build() -> void:
	var key := _near_build_key()
	if key != _near_request_key:
		_near_request_key = key
	if _near_busy or key == _near_ready_key:
		return
	_near_busy = true
	await _build_near_texture(key, _view_center())
	_near_busy = false

func _build_near_texture(key: String, center: Vector2) -> void:
	var half_w := int(ceil(size.x * 0.5 / near_px)) + 1
	var half_h := int(ceil(size.y * 0.5 / near_px)) + 1
	var hx := int(center.x)
	var hy := int(center.y)
	var start_x := hx - half_w
	var start_y := hy - half_h
	var width := half_w * 2 + 1
	var height := half_h * 2 + 1
	var img := Image.create_empty(width, height, false, Image.FORMAT_RGBA8)
	img.fill(FOG)
	var slice_start := Time.get_ticks_usec()
	for iy in range(height):
		var wy := start_y + iy
		for ix in range(width):
			var wx := start_x + ix
			var ch: Variant = _sector_chunk_char(wx, wy)
			if ch != null:
				var col: Variant = _tile_col(str(ch))
				if col == null:
					img.set_pixel(ix, iy, NO_DATA)
				else:
					var bright := 0.55
					if WORLD.vis_has(wx, wy):
						bright = clampf(WORLD.light_at(wx, wy), 0.14, 1.0)
					img.set_pixel(ix, iy, Color(col.r * bright, col.g * bright, col.b * bright))
			if Time.get_ticks_usec() - slice_start >= 1000:
				await get_tree().process_frame
				if key != _near_request_key:
					return
				slice_start = Time.get_ticks_usec()
	if key != _near_request_key:
		return
	_near_texture = ImageTexture.create_from_image(img)
	_near_ready_key = key
	_force_draw = true
	queue_redraw()

func _cmp_build(a: Dictionary, b: Dictionary) -> bool:
	var pa := 0
	if str(a["kind"]) == "preview":
		pa = 1
	var pb := 0
	if str(b["kind"]) == "preview":
		pb = 1
	if pa != pb:
		return pa < pb
	return _sec_dist(int(a["sx"]), int(a["sy"]), _sort_center) < _sec_dist(int(b["sx"]), int(b["sy"]), _sort_center)

func _erase_order(order: Array, key: String) -> void:
	var idx := order.find(key)
	if idx >= 0:
		order.remove_at(idx)

func _cache_tex(store: Dictionary, order: Array, key: String, tex: Texture2D, cap: int, trim: int) -> void:
	if order.size() > cap:
		var drop := 0
		while drop < trim and order.size() > 0:
			var old_k: String = order.pop_front()
			store.erase(old_k)
			drop += 1
	store[key] = tex
	order.append(key)

func _get_rough(sx: int, sy: int) -> Variant:
	var key := str(sx) + "," + str(sy)
	if rough_tex.has(key):
		return rough_tex[key]
	_mark_queue("rough", sx, sy)
	return null

func _get_preview(sx: int, sy: int) -> Variant:
	var key := str(sx) + "," + str(sy)
	if preview_tex.has(key):
		return preview_tex[key]
	_mark_queue("preview", sx, sy)
	return null

static func _tile_is_water(ch: String) -> bool:
	return ch == "o" or ch == "w" or ch == "v"

func _tile_col(ch: String) -> Variant:
	var ent: Variant = DATA.tile_idx.get(ch, null)
	if ent == null:
		return null
	var col: String = str(ent.get("col", ""))
	if col == "":
		return null
	return Color(col)

static func _lod_tile_char(wx: int, wy: int) -> String:
	if WORLD.z() >= 1:
		return WorldGen.ucave_char_at(wx, wy, WORLD.z())
	var ch := WorldGen.terrain_char_at(wx, wy)
	var rv := WorldGen.river_char(wx, wy, ch)
	if rv != "":
		ch = rv
	return ch

func _rough_col_at(wx0: int, wy0: int, step: int) -> Variant:
	var offs: Array = [0]
	if step == 4:
		offs = [0, 2]
	var tally := {}
	var best_ch: Variant = null
	var best_n := -1
	for oy in offs:
		for ox in offs:
			var ch := _lod_tile_char(wx0 + int(ox), wy0 + int(oy))
			var wgt := 1
			if _tile_is_water(ch):
				wgt = 2
			var cur := int(tally.get(ch, 0)) + wgt
			tally[ch] = cur
			if cur > best_n:
				best_n = cur
				best_ch = ch
	if best_ch == null:
		return null
	return _tile_col(str(best_ch))

func _sec_struct_cands(sx: int, sy: int) -> Dictionary:
	var t: Variant = null
	for r in WORLD.world["towns"]:
		if int(r["sx"]) == sx and int(r["sy"]) == sy:
			t = r
			break
	var td: Variant = null
	if t != null:
		td = _sector_town_data(sx, sy)
	var pois: Array = []
	var wx0: int = sx * DATA.TSEC - 16
	var wx1: int = (sx + 1) * DATA.TSEC + 16
	var wy0: int = sy * DATA.TSEC - 16
	var wy1: int = (sy + 1) * DATA.TSEC + 16
	for p in WORLD.world["pois"]:
		if int(p["x"]) < wx0 or int(p["x"]) > wx1 or int(p["y"]) < wy0 or int(p["y"]) > wy1:
			continue
		pois.append(p)
	return {"t": t, "td": td, "pois": pois}

func _poi_struct_char(p: Dictionary, wx: int, wy: int) -> String:
	var k := str(p["k"])
	if k == "lair":
		if Rng.dist(int(p["x"]), int(p["y"]), wx, wy) <= 3:
			return "d"
		return ""
	if k == "camp":
		if Rng.dist(int(p["x"]), int(p["y"]), wx, wy) <= 2:
			return "p"
		return ""
	if k == "rift":
		if Rng.dist(int(p["x"]), int(p["y"]), wx, wy) <= 1:
			return "P"
		return ""
	if k == "dungeon":
		var dd := Rng.dist(int(p["x"]), int(p["y"]), wx, wy)
		if dd == 0:
			return "A"
		if dd <= 1:
			return "k"
		return ""
	if k == "ruin":
		var rd := maxi(abs(wx - int(p["x"])), abs(wy - int(p["y"])))
		if rd > 2:
			return ""
		if rd == 2:
			return "b"
		return "r"
	if k == "mega":
		var mv: Variant = Plan.mega_char_at(wx, wy, p)
		if mv == null:
			return ""
		return str(mv)
	return ""

func _sector_town_data(sx: int, sy: int) -> Variant:
	var t: Variant = null
	for r in WORLD.world["towns"]:
		if int(r["sx"]) == sx and int(r["sy"]) == sy:
			t = r
			break
	if t == null:
		return null
	var shape_key := str(sx) + "," + str(sy)
	var sh: Variant = Towns.shape_cache.get(shape_key, null)
	if sh == null:
		return null
	return {"x": int(t["x"]), "y": int(t["y"]), "sh": sh, "spots": sh["spots"]}

static func _town_spot_wall(sl: Dictionary) -> String:
	var kind := str(sl.get("kind", ""))
	if kind == "":
		return "H"
	if kind == "stall":
		return "L"
	if kind == "magic_tower" or kind == "prison":
		return "b"
	if kind == "hall" or kind == "inn" or kind == "smith" or kind == "shop" or kind == "school" or kind == "barracks":
		return "H"
	return "b"

func _sector_town_char(td: Dictionary, wx: int, wy: int) -> String:
	var dx: int = wx - int(td["x"])
	var dy: int = wy - int(td["y"])
	var sh: Dictionary = td["sh"]
	if not bool(sh["inside"].call(dx, dy)):
		return ""
	if sh["roads"].has(str(dx) + "," + str(dy)):
		return "R"
	var n_in := 0
	if bool(sh["inside"].call(dx - 1, dy)):
		n_in += 1
	if bool(sh["inside"].call(dx + 1, dy)):
		n_in += 1
	if bool(sh["inside"].call(dx, dy - 1)):
		n_in += 1
	if bool(sh["inside"].call(dx, dy + 1)):
		n_in += 1
	if n_in < 4:
		var near_road: bool = sh["roads"].has(str(dx - 1) + "," + str(dy)) or sh["roads"].has(str(dx + 1) + "," + str(dy)) or sh["roads"].has(str(dx) + "," + str(dy - 1)) or sh["roads"].has(str(dx) + "," + str(dy + 1))
		if n_in <= 2 or near_road:
			return "b"
		return "H"
	for sl in td["spots"]:
		if abs(wx - int(sl["x"])) > int(sl["hw"]) or abs(wy - int(sl["y"])) > int(sl["hh"]):
			continue
		var wall: bool = abs(wx - int(sl["x"])) == int(sl["hw"]) or abs(wy - int(sl["y"])) == int(sl["hh"])
		if wall:
			return _town_spot_wall(sl)
		return "F"
	return "t"

func _struct_char_cands(wx: int, wy: int, cands: Variant, _sx: int, _sy: int) -> String:
	if cands == null:
		return ""
	if cands["td"] != null:
		var ch := _sector_town_char(cands["td"], wx, wy)
		if ch != "":
			return ch
	for p in cands["pois"]:
		var ch2 := _poi_struct_char(p, wx, wy)
		if ch2 != "":
			return ch2
	return ""

func _rough_known(sx: int, sy: int) -> bool:
	if WORLD.world == null or WORLD.z() >= 1:
		return false
	var hero: Variant = STATE.hero()
	if hero == null:
		return false
	var hsx: int = WorldStore.sec_of(int(hero["pos"]["x"]))
	var hsy: int = WorldStore.sec_of(int(hero["pos"]["y"]))
	var span := maxi(abs(sx - hsx), abs(sy - hsy))
	if span <= _rough_radius():
		return true
	if STATE.state != null and STATE.state.get("rough_known", null) != null:
		return STATE.state["rough_known"].has(str(sx) + "," + str(sy))
	return false

func _sector_seen(sx: int, sy: int) -> bool:
	if WORLD.world["all_seen"] == 1:
		return true
	var c0: int = WorldStore.chunk_of_x(sx * DATA.TSEC)
	var r0: int = WorldStore.chunk_of_x(sy * DATA.TSEC)
	for cy in range(r0, r0 + 4):
		for cx in range(c0, c0 + 4):
			var c: Variant = WORLD.world["chunks"].get(WorldStore.chunk_key(cx, cy), null)
			if c != null and int(c.get("seen_n", 0)) > 0:
				return true
	return false

static func _sector_chunk_char(wx: int, wy: int) -> Variant:
	var chunk: Variant = WORLD.world["chunks"].get(WorldStore.chunk_key(WorldStore.chunk_of_x(wx), WorldStore.chunk_of_x(wy)), null)
	if chunk == null:
		return null
	var lx: int = wx - int(chunk["cx"]) * DATA.CS
	var ly: int = wy - int(chunk["cy"]) * DATA.CS
	if lx < 0 or ly < 0 or lx >= DATA.CS or ly >= DATA.CS:
		return null
	var idx: int = ly * DATA.CS + lx
	if WORLD.world["all_seen"] != 1 and chunk["seen"][idx] != 1:
		return null
	return str(chunk["t"][idx])

func _sec_block_local(wx: int, wy: int, crefs: Array, ccx0: int, ccy0: int, cnc: int) -> Variant:
	var best: Variant = null
	var best_s := -2
	var tally := {}
	var best_ch: Variant = null
	var best_n := -1
	for dy in range(2):
		for dx in range(2):
			var tx: int = wx + dx
			var ty: int = wy + dy
			var ci: int = WorldStore.chunk_of_x(tx) - ccx0 + (WorldStore.chunk_of_x(ty) - ccy0) * cnc
			if ci < 0 or ci >= crefs.size():
				continue
			var cref: Variant = crefs[ci]
			if cref == null:
				continue
			var lx: int = tx - int(cref["cx"]) * DATA.CS
			var ly: int = ty - int(cref["cy"]) * DATA.CS
			if lx < 0 or ly < 0 or lx >= DATA.CS or ly >= DATA.CS:
				continue
			var idx: int = ly * DATA.CS + lx
			if WORLD.world["all_seen"] != 1 and cref["seen"][idx] != 1:
				continue
			var ch_t := str(cref["t"][idx])
			var tmp_s := SEC_STRUCT.find(ch_t)
			if tmp_s >= 0:
				if tmp_s > best_s:
					best_s = tmp_s
					best = ch_t
				continue
			var wgt := 1
			if _tile_is_water(ch_t):
				wgt = 2
			var cur := int(tally.get(ch_t, 0)) + wgt
			tally[ch_t] = cur
			if cur > best_n:
				best_n = cur
				best_ch = ch_t
	if best != null:
		return {"ch": best}
	if best_ch != null:
		var ent: Variant = DATA.tile_idx.get(str(best_ch), null)
		if ent != null and str(ent.get("col", "")) != "":
			return {"ch": best_ch}
	return null

func build_rough_tex(sx: int, sy: int) -> Variant:
	var key := str(sx) + "," + str(sy)
	if rough_tex.has(key):
		return rough_tex[key]
	var build_epoch := _build_epoch
	var n := SEC_ROUGH_N
	@warning_ignore("integer_division")
	var step: int = DATA.TSEC / n
	var img := Image.create_empty(n, n, false, Image.FORMAT_RGBA8)
	img.fill(CELL_BG)
	var cands: Variant = null
	if WORLD.z() < 1:
		cands = _sec_struct_cands(sx, sy)
	var slice_start := Time.get_ticks_usec()
	for iy in range(n):
		for ix in range(n):
			var wx: int = sx * DATA.TSEC + ix * step
			var wy: int = sy * DATA.TSEC + iy * step
			var col: Variant = _rough_col_at(wx, wy, step)
			if cands != null:
				var sch := _struct_char_cands(wx, wy, cands, sx, sy)
				if sch != "":
					var scol: Variant = _tile_col(sch)
					if scol != null:
						col = scol
			if col != null:
				img.set_pixel(ix, iy, col)
			if Time.get_ticks_usec() - slice_start >= 1000:
				await get_tree().process_frame
				if build_epoch != _build_epoch:
					return null
				slice_start = Time.get_ticks_usec()
	if build_epoch != _build_epoch:
		return null
	var tex := ImageTexture.create_from_image(img)
	_cache_tex(rough_tex, rough_order, key, tex, 300, 60)
	return tex

func build_preview_tex(sx: int, sy: int) -> Variant:
	var key := str(sx) + "," + str(sy)
	if preview_tex.has(key):
		return preview_tex[key]
	var build_epoch := _build_epoch
	var n := SEC_PX
	var img := Image.create_empty(n, n, false, Image.FORMAT_RGBA8)
	img.fill(CELL_BG)
	var rough_known: bool = WORLD.z() < 1 and _rough_known(sx, sy)
	if rough_known:
		@warning_ignore("integer_division")
		var step_r: int = DATA.TSEC / SEC_ROUGH_N
		var cands: Variant = _sec_struct_cands(sx, sy)
		var slice_start := Time.get_ticks_usec()
		for iy in range(n):
			for ix in range(n):
				var wxr: int = sx * DATA.TSEC + int(floor((float(ix) + 0.5) * float(DATA.TSEC) / float(n)))
				var wyr: int = sy * DATA.TSEC + int(floor((float(iy) + 0.5) * float(DATA.TSEC) / float(n)))
				var colr: Variant = _rough_col_at(wxr, wyr, step_r)
				var sch := _struct_char_cands(wxr, wyr, cands, sx, sy)
				if sch != "":
					var scol: Variant = _tile_col(sch)
					if scol != null:
						colr = scol
				if colr != null:
					var base := CELL_BG
					img.set_pixel(ix, iy, Color(base.r + (colr.r - base.r) * SEC_ROUGH_ALPHA, base.g + (colr.g - base.g) * SEC_ROUGH_ALPHA, base.b + (colr.b - base.b) * SEC_ROUGH_ALPHA))
				if Time.get_ticks_usec() - slice_start >= 1000:
					await get_tree().process_frame
					if build_epoch != _build_epoch:
						return null
					slice_start = Time.get_ticks_usec()
	if build_epoch != _build_epoch:
		return null
	var td: Variant = null
	if WORLD.z() == 0:
		td = _sector_town_data(sx, sy)
	var ccx0: int = WorldStore.chunk_of_x(sx * DATA.TSEC)
	var ccy0: int = WorldStore.chunk_of_x(sy * DATA.TSEC)
	var ccx1: int = WorldStore.chunk_of_x(sx * DATA.TSEC + DATA.TSEC + 1)
	var ccy1: int = WorldStore.chunk_of_x(sy * DATA.TSEC + DATA.TSEC + 1)
	var cnc: int = ccx1 - ccx0 + 1
	var crefs: Array = []
	for ccy in range(ccy0, ccy1 + 1):
		for ccx in range(ccx0, ccx1 + 1):
			crefs.append(WORLD.world["chunks"].get(WorldStore.chunk_key(ccx, ccy), null))
	var slice_start2 := Time.get_ticks_usec()
	for iy2 in range(n):
		for ix2 in range(n):
			var wx: int = sx * DATA.TSEC + ix2 * 2
			var wy: int = sy * DATA.TSEC + iy2 * 2
			var blk: Variant = _sec_block_local(wx, wy, crefs, ccx0, ccy0, cnc)
			var col: Variant = null
			if blk != null and blk["ch"] != null:
				col = _tile_col(str(blk["ch"]))
			elif td != null:
				var tch := _sector_town_char(td, wx, wy)
				if tch != "":
					col = _tile_col(tch)
			if col != null:
				img.set_pixel(ix2, iy2, col)
				continue
			var ai: int = WorldStore.chunk_of_x(wx) - ccx0 + (WorldStore.chunk_of_x(wy) - ccy0) * cnc
			var bi: int = WorldStore.chunk_of_x(wx + 1) - ccx0 + (WorldStore.chunk_of_x(wy + 1) - ccy0) * cnc
			var ck_a: Variant = null
			var ck_b: Variant = null
			if ai >= 0 and ai < crefs.size():
				ck_a = crefs[ai]
			if bi >= 0 and bi < crefs.size():
				ck_b = crefs[bi]
			if ck_a != null or ck_b != null:
				img.set_pixel(ix2, iy2, CELL_BG)
			if Time.get_ticks_usec() - slice_start2 >= 1000:
				await get_tree().process_frame
				if build_epoch != _build_epoch:
					return null
				slice_start2 = Time.get_ticks_usec()
	if build_epoch != _build_epoch:
		return null
	var tex := ImageTexture.create_from_image(img)
	_cache_tex(preview_tex, preview_order, key, tex, 200, 60)
	return tex

func _icon(icon: String) -> Texture2D:
	if icon_cache.has(icon):
		return icon_cache[icon]
	var tex: Texture2D = null
	for bucket: String in ["entity", "items", "object", "tiles", "ui"]:
		var p := "res://Assets/icons/" + bucket + "/" + icon + ".svg"
		if ResourceLoader.exists(p):
			tex = load(p)
			break
	icon_cache[icon] = tex
	return tex

func _draw_icon_at(icon: String, center: Vector2, tint: Color, isz: float) -> void:
	var tex := _icon(icon)
	if tex == null:
		return
	var half := isz * 0.5
	draw_texture_rect_region(tex, Rect2(center - Vector2(half, half), Vector2(isz, isz)), Rect2(Vector2.ZERO, tex.get_size()), tint)

func _poi_icon(k: String) -> String:
	if k == "lair":
		return "skull"
	if k == "rift":
		return "rift"
	if k == "ruin":
		return "ruin"
	if k == "mega":
		return "building"
	if k == "dungeon":
		return "cave"
	return "tent"

func _poi_seen(wx: int, wy: int) -> bool:
	if WORLD.world["all_seen"] == 1:
		return true
	var chunks: Dictionary = WORLD.world["chunks"]
	var chunk_cache: Dictionary = {}
	for dy in range(-2, 3):
		for dx in range(-2, 3):
			var tx := wx + dx
			var ty := wy + dy
			var cx := WorldStore.chunk_of_x(tx)
			var cy := WorldStore.chunk_of_x(ty)
			var chunk_key := WorldStore.chunk_key(cx, cy)
			var chunk: Variant = chunk_cache.get(chunk_key, null)
			if chunk == null:
				chunk = chunks.get(chunk_key, null)
				chunk_cache[chunk_key] = chunk
			if chunk == null:
				continue
			var idx: int = (ty - int(chunk["cy"]) * DATA.CS) * DATA.CS + (tx - int(chunk["cx"]) * DATA.CS)
			if chunk["seen"][idx] == 1:
				return true
	return false

func collect_markers(center: Vector2, radius: int) -> Array:
	var out: Array = []
	if STATE.state == null or WORLD.world == null:
		return out
	for t in WORLD.world["towns"]:
		if not _poi_seen(int(t["x"]), int(t["y"])):
			continue
		if Rng.dist(int(center.x), int(center.y), int(t["x"]), int(t["y"])) > radius:
			continue
		out.append({"kind": "town", "x": int(t["x"]), "y": int(t["y"]), "name": str(t["name"]), "r": float(t.get("r", DATA.TOWN_R))})
	for p in WORLD.world["pois"]:
		if not _poi_seen(int(p["x"]), int(p["y"])):
			continue
		if Rng.dist(int(center.x), int(center.y), int(p["x"]), int(p["y"])) > radius:
			continue
		out.append({"kind": "poi", "k": str(p["k"]), "x": int(p["x"]), "y": int(p["y"]), "name": str(p.get("name", ""))})
	return out

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), BG)
	if STATE.state == null or STATE.hero() == null or WORLD.world == null:
		_draw_chrome()
		return
	var h: Variant = STATE.hero()
	var c := _view_center()
	if mode == "sector":
		_draw_sector(c, h)
	else:
		_draw_near(c)
	_draw_hero(h, c)
	_draw_chrome()

func _draw_near(c: Vector2) -> void:
	if _near_texture != null and _near_ready_key == _near_request_key:
		var half_w := int(ceil(size.x * 0.5 / near_px)) + 1
		var half_h := int(ceil(size.y * 0.5 / near_px)) + 1
		var hx := int(c.x)
		var hy := int(c.y)
		var start_x := hx - half_w
		var start_y := hy - half_h
		var pos := _w2s(float(start_x), float(start_y), c, near_px)
		var tex_size := Vector2(float(half_w * 2 + 1), float(half_h * 2 + 1)) * near_px
		draw_texture_rect(_near_texture, Rect2(pos, tex_size), false)
	else:
		draw_rect(Rect2(Vector2.ZERO, size), FOG)
	_draw_markers(c, near_px)
	_draw_route(c, near_px, false)

func _draw_sector(c: Vector2, h: Dictionary) -> void:
	var sc := sec_ts / float(DATA.TSEC)
	var ts := sec_ts
	var wx0: float = c.x - size.x * 0.5 / sc
	var wx1: float = c.x + size.x * 0.5 / sc
	var wy0: float = c.y - size.y * 0.5 / sc
	var wy1: float = c.y + size.y * 0.5 / sc
	var sx0 := WorldStore.sec_of(int(floor(wx0)))
	var sx1 := WorldStore.sec_of(int(ceil(wx1)))
	var sy0 := WorldStore.sec_of(int(floor(wy0)))
	var sy1 := WorldStore.sec_of(int(ceil(wy1)))
	for sy in range(sy0, sy1 + 1):
		for sx in range(sx0, sx1 + 1):
			var pos := _w2s(float(sx * DATA.TSEC), float(sy * DATA.TSEC), c, sc)
			var rect := Rect2(pos, Vector2(ceil(ts), ceil(ts)))
			var seen := _sector_seen(sx, sy)
			var painted := false
			if seen:
				var pv: Variant = _get_preview(sx, sy)
				if pv != null:
					draw_texture_rect(pv, Rect2(pos, Vector2(ceil(ts) + 1.0, ceil(ts) + 1.0)), false)
					painted = true
				else:
					var rk := _rough_known(sx, sy)
					var rg: Variant = null
					if rk:
						rg = _get_rough(sx, sy)
					if rg != null:
						draw_texture_rect(rg, Rect2(pos, Vector2(ceil(ts) + 1.0, ceil(ts) + 1.0)), false, Color(1.0, 1.0, 1.0, SEC_ROUGH_ALPHA))
						painted = true
					else:
						draw_rect(rect, NO_DATA)
						painted = true
			else:
				var rough_known := _rough_known(sx, sy)
				if rough_known:
					var rg2: Variant = _get_rough(sx, sy)
					if rg2 != null:
						draw_texture_rect(rg2, Rect2(pos, Vector2(ceil(ts) + 1.0, ceil(ts) + 1.0)), false, Color(1.0, 1.0, 1.0, SEC_ROUGH_ALPHA))
						painted = true
			if seen and ts >= 22.0:
				draw_rect(rect, GRID_SEEN, false, 1.0)
			elif ts >= 8.0 and not painted:
				draw_rect(rect, GRID_ROUGH, false, 1.0)
	var hsx := WorldStore.sec_of(int(h["pos"]["x"]))
	var hsy := WorldStore.sec_of(int(h["pos"]["y"]))
	var hrect := Rect2(_w2s(float(hsx * DATA.TSEC), float(hsy * DATA.TSEC), c, sc), Vector2(ceil(ts), ceil(ts)))
	draw_rect(hrect, HERO_LINE, false, 2.0)
	_draw_sector_towns(c, sc, ts)
	_draw_sector_pois(c, sc)
	_draw_route(c, sc, true)
	var dark := STATE.night_dark()
	if dark > 0.0:
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.024, 0.035, 0.11, dark * 0.5))

func _draw_markers(c: Vector2, ppt: float) -> void:
	for mk in collect_markers(c, int(size.x * 0.5 / ppt) + int(size.y * 0.5 / ppt) + 8):
		var mpos := _w2s(float(int(mk["x"])) + 0.5, float(int(mk["y"])) + 0.5, c, ppt)
		if str(mk["kind"]) == "town":
			var trr: float = maxf(2.5, float(mk["r"]) * ppt)
			draw_circle(mpos, trr, TOWN_FILL)
			draw_arc(mpos, trr, 0, TAU, 24, TOWN_LINE, 1.0)
		else:
			_draw_icon_at(_poi_icon(str(mk["k"])), mpos, POI_TINT, 10.0)

func _draw_sector_towns(c: Vector2, sc: float, ts: float) -> void:
	if WORLD.z() > 0:
		return
	for t in WORLD.world["towns"]:
		var tx := float(int(t["x"])) + 0.5
		var ty := float(int(t["y"])) + 0.5
		var trr: float = maxf(2.5, float(t.get("r", DATA.TOWN_R)) * sc)
		if absf((tx - c.x) * sc) > size.x * 0.5 + trr + 60.0 or absf((ty - c.y) * sc) > size.y * 0.5 + trr + 40.0:
			continue
		if not _poi_seen(int(t["x"]), int(t["y"])):
			continue
		var tpos := _w2s(tx, ty, c, sc)
		draw_circle(tpos, trr, TOWN_FILL)
		draw_arc(tpos, trr, 0, TAU, 40, TOWN_LINE, 1.5)
		if ts >= 34.0:
			var font := ThemeDB.fallback_font
			draw_string(font, tpos + Vector2(-24, 16), str(t["name"]), HORIZONTAL_ALIGNMENT_CENTER, 48, 10, Color(0.949, 0.941, 0.918))

func _draw_sector_pois(c: Vector2, sc: float) -> void:
	if WORLD.z() > 0:
		return
	for p in WORLD.world["pois"]:
		var px := float(int(p["x"])) + 0.5
		var py := float(int(p["y"])) + 0.5
		if absf((px - c.x) * sc) > size.x * 0.5 + 20.0 or absf((py - c.y) * sc) > size.y * 0.5 + 20.0:
			continue
		if not _poi_seen(int(p["x"]), int(p["y"])):
			continue
		var ppos := _w2s(px, py, c, sc)
		_draw_icon_at(_poi_icon(str(p["k"])), ppos, POI_TINT, 14.0)

func _draw_route(c: Vector2, ppt: float, with_box: bool) -> void:
	if not Travel.active():
		return
	var t: Dictionary = Travel.trv
	var hpos := _w2s(float(int(STATE.hero()["pos"]["x"])) + 0.5, float(int(STATE.hero()["pos"]["y"])) + 0.5, c, ppt)
	var prev := hpos
	if t["segs"] is Array and (t["segs"] as Array).size() > 0:
		for seg in t["segs"]:
			var wpt := _w2s(float(int(seg["x1"])) + 0.5, float(int(seg["y1"])) + 0.5, c, ppt)
			draw_dashed_line(prev, wpt, ROUTE_LINE, 2.0, 6.0)
			prev = wpt
	else:
		var tpt := _w2s(float(int(t["tx"])) + 0.5, float(int(t["ty"])) + 0.5, c, ppt)
		draw_dashed_line(hpos, tpt, ROUTE_LINE, 2.0, 6.0)
	if not with_box:
		return
	var tsx := WorldStore.sec_of(int(t["tx"]))
	var tsy := WorldStore.sec_of(int(t["ty"]))
	var ts: float = sec_ts
	var trect := Rect2(_w2s(float(tsx * DATA.TSEC) + 2.0, float(tsy * DATA.TSEC) + 2.0, c, sec_ts / float(DATA.TSEC)), Vector2(ceil(ts) - 4.0, ceil(ts) - 4.0))
	draw_rect(trect, ROUTE_LINE, false, 2.0)

func _draw_hero(h: Dictionary, c: Vector2) -> void:
	var ppt := _px_per_tile()
	var hpos := _w2s(float(int(h["pos"]["x"])) + 0.5, float(int(h["pos"]["y"])) + 0.5, c, ppt)
	_draw_icon_at(str(h.get("icon", "comp")), hpos, Color(0.949, 0.941, 0.918), 12.0)
	draw_arc(hpos, 7.0, 0, TAU, 24, Color(1.0, 0.95, 0.5, 0.8), 1.5)

func _draw_chrome() -> void:
	var font := ThemeDB.fallback_font
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.35, 0.3, 0.22, 0.6), false, 1.0)
	_draw_icon_at("arrow_n", Vector2(12, 12), CAPTION_COL, 12.0)
	var caption := "N · local view — tap a sector to travel"
	if mode == "sector":
		caption = "N · sector view — 1 sector = 128 m"
	draw_string(font, Vector2(22, 14), caption, HORIZONTAL_ALIGNMENT_LEFT, -1, 10, CAPTION_COL)
	if STATE.state != null and STATE.hero() != null:
		var depth := WORLD.z()
		if depth >= 1:
			draw_string(font, Vector2(8, size.y - 22), "depth " + str(depth), HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(0.6, 0.8, 1.0))
		if Travel.active():
			var t: Dictionary = Travel.trv
			var left := maxi(0, int(t["turns"]) - int(t["done"]))
			draw_string(font, Vector2(8, size.y - 8), "Traveling toward " + Travel.region_name_at(int(t["tx"]), int(t["ty"])) + " — " + Travel.travel_eta_text(float(left)) + " left", HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(0.75, 0.85, 1.0))
		elif Travel.halted_state() != null:
			var hst: Dictionary = Travel.halted_state()
			draw_string(font, Vector2(8, size.y - 8), "Travel halted — " + Travel.travel_eta_text(float(int(hst["turns"]))) + " to go", HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(1.0, 0.84, 0.42))

func _w2s(wx: float, wy: float, c: Vector2, px_per_tile: float) -> Vector2:
	return Vector2((wx - c.x) * px_per_tile + size.x * 0.5, (wy - c.y) * px_per_tile + size.y * 0.5)

func _zoom(mul: float) -> void:
	if mode == "sector":
		sec_ts = clampf(sec_ts * mul, SEC_TS_MIN, SEC_TS_MAX)
	else:
		near_px = clampf(near_px * mul, NEAR_PX_MIN, NEAR_PX_MAX)
	queue_redraw()

func _tap_at(pos: Vector2) -> void:
	if STATE.state == null or STATE.state["phase"] != "play" or STATE.state.get("dying", 0):
		return
	var c := _view_center()
	var ppt := _px_per_tile()
	var wx: int = int(floor(c.x + (pos.x - size.x * 0.5) / ppt))
	var wy: int = int(floor(c.y + (pos.y - size.y * 0.5) / ppt))
	Travel.sector_tap(WorldStore.sec_of(wx), WorldStore.sec_of(wy))

func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			_zoom(1.25)
			accept_event()
			return
		if mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			_zoom(0.8)
			accept_event()
			return
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				drag_from = mb.position
				dragging = true
				drag_moved = false
			else:
				dragging = false
				if not drag_moved:
					_tap_at(mb.position)
				queue_redraw()
			accept_event()
			return
		if mb.button_index == MOUSE_BUTTON_RIGHT and mb.pressed:
			follow = true
			queue_redraw()
			accept_event()
			return
	elif event is InputEventMouseMotion:
		var mm := event as InputEventMouseMotion
		if dragging:
			if mm.position.distance_to(drag_from) > 5.0:
				drag_moved = true
			var ppt := _px_per_tile()
			cam = cam - mm.relative / ppt
			follow = false
			queue_redraw()
			accept_event()
