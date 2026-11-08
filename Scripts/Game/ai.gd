class_name AI
extends RefCounted

static var dbg_step_toward: int = 0
static var dbg_chase_step: int = 0

static var _pm_x: PackedInt32Array = PackedInt32Array()
static var _pm_y: PackedInt32Array = PackedInt32Array()
static var _pm_fac: PackedInt32Array = PackedInt32Array()
static var _pm_ref: Array = []
static var _pm_n: int = 0
static var _pm_dirty: bool = true
static var _seen_epoch: int = -1
static var _pn_x: PackedInt32Array = PackedInt32Array()
static var _pn_y: PackedInt32Array = PackedInt32Array()
static var _pn_fac: PackedInt32Array = PackedInt32Array()
static var _pn_w: PackedInt32Array = PackedInt32Array()
static var _pn_ref: Array = []
static var _pn_n: int = 0
static var _pn_dirty: bool = true
static var _fac_ids: Dictionary = {}
static var _stance_ids: Dictionary = {}
static var _stance_dirty: bool = true
static var _stance_state: Variant = null
static var _rep_cache: Dictionary = {}
static var _rep_epoch: int = -1

const FOE_R: int = 61
const GSHIFT: int = 4

static var _gm: Dictionary = {}
static var _gn: Dictionary = {}
static var _scratch: PackedInt32Array = PackedInt32Array()
static var _scratch2: PackedInt32Array = PackedInt32Array()

static func gcell_key(cx: int, cy: int) -> int:
	return (cx + 131072) * 262144 + (cy + 131072)

static func _grid_add(cells: Dictionary, x: int, y: int, idx: int) -> void:
	var k := gcell_key(x >> GSHIFT, y >> GSHIFT)
	var arr: PackedInt32Array = cells.get(k, PackedInt32Array())
	arr.append(idx)
	cells[k] = arr

static func _grid_del(cells: Dictionary, x: int, y: int, idx: int) -> void:
	var k := gcell_key(x >> GSHIFT, y >> GSHIFT)
	var arr: Variant = cells.get(k, null)
	if arr == null:
		return
	var pi := (arr as PackedInt32Array).find(idx)
	if pi >= 0:
		(arr as PackedInt32Array).remove_at(pi)

static func _grid_move(cells: Dictionary, idx: int, ox: int, oy: int, nx: int, ny: int) -> void:
	if (ox >> GSHIFT) == (nx >> GSHIFT) and (oy >> GSHIFT) == (ny >> GSHIFT):
		return
	_grid_del(cells, ox, oy, idx)
	_grid_add(cells, nx, ny, idx)

static func _box_indices(cells: Dictionary, mx: int, my: int, r: int, out: PackedInt32Array) -> void:
	out.clear()
	var cx0 := (mx - r) >> GSHIFT
	var cx1 := (mx + r) >> GSHIFT
	var cy0 := (my - r) >> GSHIFT
	var cy1 := (my + r) >> GSHIFT
	var cy := cy0
	while cy <= cy1:
		var cx := cx0
		while cx <= cx1:
			var arr: Variant = cells.get(gcell_key(cx, cy), null)
			if arr != null:
				out.append_array(arr as PackedInt32Array)
			cx += 1
		cy += 1

static func _hook_init() -> void:
	if not WORLD.on_ent_moved.is_valid():
		WORLD.on_ent_moved = Callable(AI, "_pack_moved")

static func _build_packs() -> void:
	if _pm_dirty:
		var mobs: Array = WORLD.world[&"mobs"]
		var nm := mobs.size()
		_pm_x.resize(nm)
		_pm_y.resize(nm)
		_pm_fac.resize(nm)
		_pm_ref = mobs
		var i := 0
		for m in mobs:
			_pm_x[i] = int(m[&"x"])
			_pm_y[i] = int(m[&"y"])
			_pm_fac[i] = fac_id_of(m.get(&"fac", ""))
			m[&"_pmi"] = i
			i += 1
		_pm_n = nm
		_pm_dirty = false
		_seen_epoch = WORLD.ent_pack_epoch
		_gm.clear()
		for gi in nm:
			_grid_add(_gm, _pm_x[gi], _pm_y[gi], gi)
	if _pn_dirty:
		var npcs: Array = WORLD.world[&"npcs"]
		var nn := npcs.size()
		_pn_x.resize(nn)
		_pn_y.resize(nn)
		_pn_fac.resize(nn)
		_pn_w.resize(nn)
		_pn_ref = npcs
		var j := 0
		for n in npcs:
			_pn_x[j] = int(n[&"x"])
			_pn_y[j] = int(n[&"y"])
			_pn_fac[j] = fac_id_of(n.get(&"fac", ""))
			if n.get(&"wander", 0):
				_pn_w[j] = 1
			else:
				_pn_w[j] = 0
			n[&"_pni"] = j
			j += 1
		_pn_n = nn
		_pn_dirty = false
		_gn.clear()
		for gj in nn:
			_grid_add(_gn, _pn_x[gj], _pn_y[gj], gj)

static func packs_dirty() -> void:
	_pm_dirty = true
	_pn_dirty = true

static func _packs_refresh() -> void:
	if _pm_dirty or _pn_dirty or _seen_epoch != WORLD.ent_pack_epoch or not is_same(_pm_ref, WORLD.world[&"mobs"]) or not is_same(_pn_ref, WORLD.world[&"npcs"]):
		_pm_dirty = true
		_pn_dirty = true
		_build_packs()
	_seen_epoch = WORLD.ent_pack_epoch

static func _pack_moved(ent: Dictionary, ox: int, oy: int) -> void:
	var i: Variant = ent.get(&"_pmi", null)
	if i != null and int(i) < _pm_n and not _pm_dirty and is_same(_pm_ref[int(i)], ent):
		_pm_x[int(i)] = int(ent[&"x"])
		_pm_y[int(i)] = int(ent[&"y"])
		_grid_move(_gm, int(i), ox, oy, int(ent[&"x"]), int(ent[&"y"]))
		return
	var j: Variant = ent.get(&"_pni", null)
	if j != null and int(j) < _pn_n and not _pn_dirty and is_same(_pn_ref[int(j)], ent):
		_pn_x[int(j)] = int(ent[&"x"])
		_pn_y[int(j)] = int(ent[&"y"])
		_grid_move(_gn, int(j), ox, oy, int(ent[&"x"]), int(ent[&"y"]))

static func fac_id_of(fac_v: Variant) -> int:
	var got: Variant = _fac_ids.get(fac_v, null)
	if got != null:
		return int(got)
	var nid := _fac_ids.size() + 1
	_fac_ids[fac_v] = nid
	return nid

static func ent_fac_id(ent: Dictionary) -> int:
	return fac_id_of(ent.get(&"fac", ""))

static func stance_ids_dirty() -> void:
	_stance_dirty = true

static func _ensure_stance_ids() -> void:
	if _stance_dirty or not is_same(_stance_state, STATE.state):
		_stance_ids.clear()
		_stance_state = STATE.state
		if STATE.state != null:
			for key in STATE.state[&"rel"].keys():
				var ks := str(key)
				var sep := ks.find("|")
				if sep < 0:
					continue
				var ia := fac_id_of(ks.substr(0, sep))
				var ib := fac_id_of(ks.substr(sep + 1))
				var lo := mini(ia, ib)
				var hi := maxi(ia, ib)
				_stance_ids[lo * 4096 + hi] = int(STATE.state[&"rel"][key])
		_stance_dirty = false

static func stance_fids(ia: int, ib: int) -> int:
	if ia == ib:
		return 1
	_ensure_stance_ids()
	return int(_stance_ids.get(mini(ia, ib) * 4096 + maxi(ia, ib), 0))

static func stance_ents(a: Dictionary, b: Dictionary) -> int:
	return stance_fids(ent_fac_id(a), ent_fac_id(b))

static func _rep_foe(m: Dictionary, want_weak: bool) -> Variant:
	var epoch := WORLD.ent_pack_epoch
	if _rep_epoch != epoch:
		_rep_cache.clear()
		_rep_epoch = epoch
	var mfid := ent_fac_id(m)
	var key := mfid
	if want_weak:
		key = -key
	var got: Variant = _rep_cache.get(key, null)
	if got != null:
		return got
	var found: Variant = null
	var i := 0
	var nm := _pm_n
	while i < nm:
		var cand: Dictionary = _pm_ref[i]
		if not is_same(cand, m) and int(cand[&"hp"]) > 0 and stance_fids(mfid, _pm_fac[i]) < 0:
			if not want_weak or (cand.has(&"hp_max") and int(cand[&"hp"]) < int(float(cand[&"hp_max"]) * 0.35)):
				found = {"kind": "mob", "ent": cand, "pos": {"x": _pm_x[i], "y": _pm_y[i]}}
				break
		i += 1
	if found == null:
		var j := 0
		var nn := _pn_n
		while j < nn:
			var n: Dictionary = _pn_ref[j]
			if n.has(&"hp") and int(n[&"hp"]) > 0 and stance_fids(mfid, _pn_fac[j]) < 0:
				if not want_weak or (n.has(&"hp_max") and int(n[&"hp"]) < int(float(n[&"hp_max"]) * 0.35)):
					found = {"kind": "npc", "ent": n, "pos": Combat.ent_pos(n)}
					break
			j += 1
	_rep_cache[key] = found
	return found

static func ent_sight_mul() -> float:
	return clampf(float(SET.getv("ent_sight_mul")), 1.0, 3.0)

static func mob_sight(m: Dictionary) -> int:
	return maxi(1, int(round(float(m.get(&"sight", 1)) * ent_sight_mul())))

static func npc_sight(n: Dictionary) -> int:
	return maxi(1, int(round(float(n.get(&"sight", 1)) * ent_sight_mul())))

static func can_see_foe(d: int, wx: int, wy: int) -> bool:
	if d > 2 and not WORLD.lit_here(wx, wy):
		return false
	return true

static func mob_terrain(wx: int, wy: int) -> bool:
	if not WORLD.chunk_ready(wx, wy):
		return false
	var ch := WORLD.tile_at(wx, wy)
	if not WORLD.passable(wx, wy) and ch != "w" and ch != "v":
		return false
	if "tbHUDFu".find(ch) >= 0:
		return false
	if ch == "o":
		return false
	return true

static func mob_pass(wx: int, wy: int) -> bool:
	return WORLD.mob_pass_at(wx, wy)

static func npc_pass(wx: int, wy: int) -> bool:
	return WORLD.npc_pass_at(wx, wy)

const WATER_SLOW_SPD: int = 11

static func water_slow_apply(ent: Dictionary) -> void:
	if not WORLD.is_swim(int(ent[&"x"]), int(ent[&"y"])):
		return
	var spd: int = int(ent.get(&"spd", 10))
	if spd >= WATER_SLOW_SPD:
		return
	if spd < 9:
		ent[&"wet_slow"] = 2
	else:
		ent[&"wet_slow"] = 1

static func chase_safe_blocked(ent: Dictionary, nx: int, ny: int) -> bool:
	if not WORLD.safe_zone_at(nx, ny):
		return false
	if Combat.stance(str(ent[&"fac"]), "player") < 0:
		return true
	return ent.get(&"player_aggressor", 0) != 0

static func step_move_ent(ent: Dictionary, move_d: Array) -> void:
	var ox := int(ent[&"x"])
	var oy := int(ent[&"y"])
	ent[&"x"] = ox + int(move_d[0])
	ent[&"y"] = oy + int(move_d[1])
	WORLD.ix_moved(ent, ox, oy)
	water_slow_apply(ent)

static func step_move_ent_d(ent: Dictionary, dx: int, dy: int) -> void:
	var ox := int(ent[&"x"])
	var oy := int(ent[&"y"])
	ent[&"x"] = ox + dx
	ent[&"y"] = oy + dy
	WORLD.ix_moved(ent, ox, oy)
	water_slow_apply(ent)

static func _greedy_eval(ent: Dictionary, nx: int, ny: int, px: int, py: int, best_c: float) -> float:
	if not mob_pass(nx, ny):
		return best_c
	if chase_safe_blocked(ent, nx, ny):
		return best_c
	var dv := WORLD.tile_cost_fast(nx, ny) + float(Rng.dist(nx, ny, px, py)) * 0.1
	if dv < best_c:
		return dv
	return best_c

static func step_greedy_pick(ent: Dictionary, pos: Dictionary) -> Variant:
	var ex := int(ent[&"x"])
	var ey := int(ent[&"y"])
	var px := int(pos[&"x"])
	var py := int(pos[&"y"])
	var dx := Rng.sgn(px - ex)
	var dy := Rng.sgn(py - ey)
	var bx := 0
	var by := 0
	var best_c := 1e9
	best_c = _greedy_eval(ent, ex + dx, ey + dy, px, py, best_c)
	if best_c < 1e9:
		bx = dx
		by = dy
	var c2x := 0
	var c2y := 0
	var c3x := 0
	var c3y := 0
	if absi(px - ex) >= absi(py - ey):
		c2x = dx
		c3y = dy
	else:
		c2y = dy
		c3x = dx
	var best2 := _greedy_eval(ent, ex + c2x, ey + c2y, px, py, best_c)
	if best2 < best_c:
		best_c = best2
		bx = c2x
		by = c2y
	var best3 := _greedy_eval(ent, ex + c3x, ey + c3y, px, py, best_c)
	if best3 < best_c:
		best_c = best3
		bx = c3x
		by = c3y
	if best_c >= 1e9:
		return null
	return [bx, by]

static func chase_stuck_track(ent: Dictionary, pos: Dictionary, d0: int) -> void:
	if int(ent.get(&"chase_tk_x", -99999)) != int(pos[&"x"]) or int(ent.get(&"chase_tk_y", -99999)) != int(pos[&"y"]):
		ent[&"chase_tk_x"] = int(pos[&"x"])
		ent[&"chase_tk_y"] = int(pos[&"y"])
		ent[&"chase_stuck"] = 0
		return
	var d1 := Rng.dist(int(ent[&"x"]), int(ent[&"y"]), int(pos[&"x"]), int(pos[&"y"]))
	if d1 >= int(float(d0) - 0.25):
		ent[&"chase_stuck"] = int(ent.get(&"chase_stuck", 0)) + 1
	else:
		ent[&"chase_stuck"] = 0

static func step_toward(ent: Dictionary, pos: Dictionary) -> void:
	dbg_step_toward += 1
	var ex := int(ent[&"x"])
	var ey := int(ent[&"y"])
	var px := int(pos[&"x"])
	var py := int(pos[&"y"])
	var far_step := Rng.dist(ex, ey, px, py) > 12
	var cc: Variant = ent.get(&"chase_cc", null)
	if cc != null and far_step == cc.get(&"far", false) and int(cc.get(&"tx", 0)) == px and int(cc.get(&"ty", 0)) == py and int(cc.get(&"left", 0)) > 0:
		var cdx: int = int(cc.get(&"dx", 0))
		var cdy: int = int(cc.get(&"dy", 0))
		if mob_pass(ex + cdx, ey + cdy) and not chase_safe_blocked(ent, ex + cdx, ey + cdy):
			cc[&"left"] = int(cc[&"left"]) - 1
			step_move_ent_d(ent, cdx, cdy)
			return
		ent[&"chase_cc"] = null
	if far_step:
		var d0 := Rng.dist(ex, ey, px, py)
		if int(ent.get(&"chase_stuck", 0)) < 3:
			var greedy = step_greedy_pick(ent, pos)
			if greedy != null:
				step_move_ent(ent, greedy)
				chase_stuck_track(ent, pos, d0)
				return
		dbg_chase_step += 1
		var stuck_step = Path.chase_step(ex, ey, px, py, mob_pass, 220)
		if stuck_step != null and not chase_safe_blocked(ent, ex + int(stuck_step[0]), ey + int(stuck_step[1])):
			ent[&"chase_cc"] = {"tx": px, "ty": py, "dx": int(stuck_step[0]), "dy": int(stuck_step[1]), "left": 2, "far": true}
			step_move_ent(ent, stuck_step)
		else:
			ent[&"chase_cc"] = null
		chase_stuck_track(ent, pos, d0)
		return
	var step = Path.chase_step(ex, ey, px, py, mob_pass, 260)
	if step != null and chase_safe_blocked(ent, ex + int(step[0]), ey + int(step[1])):
		step = null
	if step != null:
		ent[&"chase_cc"] = {"tx": px, "ty": py, "dx": int(step[0]), "dy": int(step[1]), "left": 2, "far": false}
		step_move_ent(ent, step)
		return
	ent[&"chase_cc"] = null
	var greedy_near = step_greedy_pick(ent, pos)
	if greedy_near != null:
		step_move_ent(ent, greedy_near)

static func wander_mob(m: Dictionary) -> void:
	var dx := STATE.rng.roll(-1, 1)
	var dy := STATE.rng.roll(-1, 1)
	if mob_pass(int(m[&"x"]) + dx, int(m[&"y"]) + dy):
		if str(m[&"fac"]) != "beast" and WORLD.safe_zone_at(int(m[&"x"]) + dx, int(m[&"y"]) + dy):
			return
		var ox2 := int(m[&"x"])
		var oy2 := int(m[&"y"])
		m[&"x"] = ox2 + dx
		m[&"y"] = oy2 + dy
		WORLD.ix_moved(m, ox2, oy2)
		water_slow_apply(m)

static func grudge_foe(m: Dictionary) -> Variant:
	if STATE.state == null:
		return null
	if not m.has(&"grudge_id") or int(STATE.state[&"turn"]) - int(m.get(&"grudge_t", 0)) > 40:
		return null
	var t: Variant = null
	var kind := str(m.get(&"grudge_kind", ""))
	if kind == "mob":
		for other in WORLD.world[&"mobs"]:
			if int(other[&"id"]) == int(m[&"grudge_id"]) and int(other[&"hp"]) > 0:
				t = other
				break
	elif kind == "npc":
		for other in WORLD.world[&"npcs"]:
			if int(other[&"id"]) == int(m[&"grudge_id"]) and (not other.has(&"hp") or int(other[&"hp"]) > 0):
				t = other
				break
	elif kind == "player":
		var h = STATE.hero()
		if int(h[&"hp"]) > 0:
			t = h
	if t == null:
		return null
	var pos := Combat.ent_pos(t)
	var d := Rng.dist(int(m[&"x"]), int(m[&"y"]), int(pos[&"x"]), int(pos[&"y"]))
	if d > mob_sight(m) * 2 + 2:
		return null
	return {"kind": kind, "ent": t, "pos": pos}

static func weak_foe(m: Dictionary) -> Variant:
	_packs_refresh()
	var best: Variant = null
	var h: Dictionary = STATE.hero()
	var sight := mob_sight(m)
	var mfid := ent_fac_id(m)
	var mx := int(m[&"x"])
	var my := int(m[&"y"])
	var best_ratio := 2.0
	var bidx := 2147483647
	var self_i := int(m.get(&"_pmi", -1))
	_box_indices(_gm, mx, my, sight, _scratch)
	for ii in _scratch:
		var other: Dictionary = _pm_ref[ii]
		if ii == self_i or is_same(other, m) or int(other[&"hp"]) <= 0:
			continue
		if not other.has(&"hp") or not other.has(&"hp_max"):
			continue
		if int(other[&"hp"]) >= int(float(other[&"hp_max"]) * 0.35):
			continue
		if stance_fids(mfid, _pm_fac[ii]) >= 0:
			continue
		var dv := Rng.dist(mx, my, _pm_x[ii], _pm_y[ii])
		if not can_see_foe(dv, _pm_x[ii], _pm_y[ii]):
			continue
		var ratio := float(other[&"hp"]) / float(other[&"hp_max"])
		if ratio < best_ratio or (ratio == best_ratio and ii < bidx):
			best_ratio = ratio
			bidx = ii
			best = {"kind": "mob", "ent": other, "pos": {"x": _pm_x[ii], "y": _pm_y[ii]}}
	_box_indices(_gn, mx, my, sight, _scratch2)
	for jj in _scratch2:
		var n: Dictionary = _pn_ref[jj]
		if not n.has(&"hp") or int(n[&"hp"]) <= 0:
			continue
		if not n.has(&"hp_max"):
			continue
		if int(n[&"hp"]) >= int(float(n[&"hp_max"]) * 0.35):
			continue
		if stance_fids(mfid, _pn_fac[jj]) >= 0:
			continue
		var dn := Rng.dist(mx, my, _pn_x[jj], _pn_y[jj])
		if not can_see_foe(dn, _pn_x[jj], _pn_y[jj]):
			continue
		var ratio2 := float(n[&"hp"]) / float(n[&"hp_max"])
		if ratio2 < best_ratio or (ratio2 == best_ratio and jj + 1000000 < bidx):
			best_ratio = ratio2
			bidx = jj + 1000000
			best = {"kind": "npc", "ent": n, "pos": Combat.ent_pos(n)}
	if stance_fids(mfid, fac_id_of("player")) < 0:
		if h.has(&"hp") and h.has(&"hp_max") and int(h[&"hp"]) > 0 and int(h[&"hp"]) < int(float(h[&"hp_max"]) * 0.35):
			var pos := Combat.ent_pos(h)
			var dv2 := Rng.dist(mx, my, int(pos[&"x"]), int(pos[&"y"]))
			if dv2 <= sight and can_see_foe(dv2, int(pos[&"x"]), int(pos[&"y"])):
				if best_ratio > float(h[&"hp"]) / float(h[&"hp_max"]):
					best = {"kind": "player", "ent": h, "pos": pos}
	return best

static func nearest_foe(m: Dictionary) -> Variant:
	_packs_refresh()
	var h: Dictionary = STATE.hero()
	var best: Variant = null
	var bd := 99999
	var bidx := 2147483647
	var mx := int(m[&"x"])
	var my := int(m[&"y"])
	var mfid := ent_fac_id(m)
	if stance_fids(mfid, fac_id_of("player")) < 0:
		best = {"kind": "player", "ent": h, "pos": h[&"pos"]}
		bd = Rng.dist(mx, my, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
		bidx = -1
	_box_indices(_gn, mx, my, FOE_R, _scratch)
	for jj in _scratch:
		if _pn_w[jj] == 0:
			continue
		var n: Dictionary = _pn_ref[jj]
		if int(n[&"hp"]) <= 0:
			continue
		if stance_fids(mfid, _pn_fac[jj]) >= 0:
			continue
		var d := Rng.dist(mx, my, _pn_x[jj], _pn_y[jj])
		if d < bd or (d == bd and jj < bidx):
			bd = d
			bidx = jj
			best = {"kind": "npc", "ent": n, "pos": {"x": _pn_x[jj], "y": _pn_y[jj]}}
	if best == null:
		var repv: Variant = _rep_foe(m, false)
		if repv != null:
			best = repv
			bd = FOE_R + 1
	return best

static func mob_foe_of_player_ally(m: Dictionary) -> Variant:
	_packs_refresh()
	var best: Variant = null
	var bd := 99999
	var bidx := 2147483647
	var sight := mob_sight(m)
	var mx := int(m[&"x"])
	var my := int(m[&"y"])
	var pfid := fac_id_of("player")
	var self_i := int(m.get(&"_pmi", -1))
	_box_indices(_gm, mx, my, sight, _scratch)
	for ii in _scratch:
		var other: Dictionary = _pm_ref[ii]
		if ii == self_i or is_same(other, m) or int(other[&"hp"]) <= 0:
			continue
		if stance_fids(_pm_fac[ii], pfid) >= 0:
			continue
		var d := Rng.dist(mx, my, _pm_x[ii], _pm_y[ii])
		if d < bd or (d == bd and ii < bidx):
			bd = d
			bidx = ii
			best = {"kind": "mob", "ent": other, "pos": {"x": _pm_x[ii], "y": _pm_y[ii]}}
	return best

static func ent_try_sleep(ent: Dictionary) -> void:
	if not STATE.is_night() or int(ent.get(&"asleep", 0)) > 0:
		return
	if int(ent.get(&"calm", 0)) > 0 or int(ent.get(&"stun", 0)) > 0:
		return
	if ent.get(&"spec", 0):
		return
	if ent.get(&"patrol", null) != null and guard_on_duty(ent):
		return
	if not STATE.rng.chance(0.3):
		return
	ent[&"asleep"] = STATE.rng.roll(30, 90)
	if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
		LOG.log_line(str(ent[&"name"]) + " settles down to sleep.", "sys")

static func ent_sleep_tick(ent: Dictionary) -> void:
	ent[&"asleep"] = int(ent[&"asleep"]) - 1
	if ent.has(&"hp") and ent.has(&"hp_max") and int(ent[&"hp"]) > 0 and int(ent[&"hp"]) < int(ent[&"hp_max"]) and int(STATE.state[&"turn"]) % 4 == 0:
		ent[&"hp"] = mini(int(ent[&"hp_max"]), int(ent[&"hp"]) + 1)
	if int(ent[&"asleep"]) <= 0:
		ent[&"asleep"] = 0
		if WORLD.vis_has(int(ent[&"x"]), int(ent[&"y"])):
			LOG.log_line(str(ent[&"name"]) + " wakes up rested.", "sys")

static func guard_on_duty(n: Dictionary) -> bool:
	var ph := STATE.day_phase()
	if str(n.get(&"shift", "")) == "night":
		return ph == "night" or ph == "dusk"
	return ph == "day" or ph == "dawn"

static var _ma_sub: int = 0
static var _ma_i: int = 0

static func mobs_act() -> void:
	_mobs_begin()
	while not _mobs_pump(-1):
		pass

static func _mobs_begin() -> void:
	_ma_sub = 0
	_ma_i = 0

static func _mobs_pump(deadline: int) -> bool:
	if _ma_sub == 0:
		_ensure_stance_ids()
		_hook_init()
		_packs_refresh()
		_ma_sub = 1
		_ma_i = 0
	if _ma_sub == 1:
		var mobs: Array = WORLD.world[&"mobs"]
		while _ma_i < mobs.size():
			var m: Dictionary = mobs[_ma_i]
			_ma_i += 1
			if int(m[&"hp"]) > 0:
				Ents.job_turn_heal(m)
			if Turn.deadline_hit(deadline):
				return false
		_ma_sub = 2
		_ma_i = 0
	if _ma_sub == 2:
		var h0: Dictionary = STATE.hero()
		var pfid := fac_id_of("player")
		var mobs2: Array = WORLD.world[&"mobs"]
		while _ma_i < mobs2.size():
			var m2: Dictionary = mobs2[_ma_i]
			_ma_i += 1
			if int(m2[&"hp"]) > 0:
				_mob_tick(m2, h0, pfid)
			if Turn.deadline_hit(deadline):
				return false
		_ma_sub = 3
	if _ma_sub == 3:
		var keep: Array = []
		for m3 in WORLD.world[&"mobs"]:
			if int(m3[&"hp"]) > 0:
				keep.append(m3)
		WORLD.world[&"mobs"] = keep
		WORLD.world[&"ix_dirty"] = true
		_pm_dirty = true
		_ma_sub = 4
	return true

static func _mob_tick(m: Dictionary, h0: Dictionary, pfid: int) -> void:
	var stun_v := int(m.get(&"stun", 0))
	if stun_v > 0:
		m[&"stun"] = stun_v - 1
		return
	var calm_v := int(m.get(&"calm", 0))
	if calm_v > 0:
		m[&"calm"] = calm_v - 1
		return
	var slow_v := int(m.get(&"wet_slow", 0))
	if slow_v > 0:
		m[&"wet_slow"] = slow_v - 1
		return
	if int(m.get(&"asleep", 0)) > 0:
		ent_sleep_tick(m)
		return
	if m.get(&"poison_t", 0):
		var php := int(m[&"hp"]) - int(m.get(&"poison_d", 2))
		m[&"hp"] = php
		var pt := int(m.get(&"poison_t", 0)) - 1
		if pt <= 0:
			pt = 0
		m[&"poison_t"] = pt
		if php <= 0:
			Combat.mob_die(m, "poison")
		return
	if m.get(&"prey", 0):
		var panic_v := int(m.get(&"panic", 0))
		if panic_v > 0:
			m[&"panic"] = panic_v - 1
			Needs.fauna_flee(m)
			return
		var shy = Needs.fauna_threat(m)
		if shy != null and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(shy[&"pos"][&"x"]), int(shy[&"pos"][&"y"])) <= 2:
			Needs.fauna_flee(m)
			return
		if STATE.rng.chance(0.25):
			wander_mob(m)
		return
	if str(m[&"fac"]) == "beast" and not m.get(&"boss", false) and not m.get(&"rival_mob", false):
		var beast_foe = grudge_foe(m)
		if beast_foe == null and int(m[&"hp"]) < int(float(m[&"hp_max"]) * 0.3):
			Needs.fauna_flee(m)
			return
		if beast_foe == null:
			ent_try_sleep(m)
			if STATE.rng.chance(0.3):
				wander_mob(m)
			return
		var beast_d := Rng.dist(int(m[&"x"]), int(m[&"y"]), int(beast_foe[&"pos"][&"x"]), int(beast_foe[&"pos"][&"y"]))
		if beast_d <= 1:
			if beast_foe[&"kind"] == "npc":
				Combat.mob_hit_npc(m, beast_foe[&"ent"])
			elif beast_foe[&"kind"] == "mob":
				_combat_mob_hit_mob(m, beast_foe[&"ent"])
			else:
				Combat.mob_swing(m)
			return
		if beast_d <= mob_sight(m) + 2:
			step_toward(m, beast_foe[&"pos"])
			return
		if STATE.rng.chance(0.3):
			wander_mob(m)
		return
	var ad := Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h0[&"pos"][&"x"]), int(h0[&"pos"][&"y"]))
	if ad > 40 and not m.get(&"boss", false) and not m.get(&"rival_mob", false) and not m.get(&"goal", 0):
		return
	var foe = grudge_foe(m)
	if foe == null:
		foe = weak_foe(m)
	if foe == null:
		foe = nearest_foe(m)
	if foe == null and stance_fids(ent_fac_id(m), pfid) > 0:
		foe = mob_foe_of_player_ally(m)
	if foe == null:
		ent_try_sleep(m)
		if STATE.rng.chance(0.25):
			wander_mob(m)
		return
	var dist_v := Rng.dist(int(m[&"x"]), int(m[&"y"]), int(foe[&"pos"][&"x"]), int(foe[&"pos"][&"y"]))
	if dist_v > 60:
		return
	if dist_v <= mob_sight(m) and can_see_foe(dist_v, int(foe[&"pos"][&"x"]), int(foe[&"pos"][&"y"])):
		if dist_v <= 1:
			if foe[&"kind"] == "npc":
				Combat.mob_hit_npc(m, foe[&"ent"])
			elif foe[&"kind"] == "mob":
				_combat_mob_hit_mob(m, foe[&"ent"])
			else:
				Combat.mob_swing(m)
			return
		if int(m.get(&"range", 0)) > 0 and int(m.get(&"ammo", 0)) > 0 and dist_v <= int(m[&"range"]) + 2 and STATE.rng.chance(0.55):
			if foe[&"kind"] == "player":
				Combat.mob_shoot(m)
			else:
				_combat_mob_shoot_nonplayer(m, foe)
			return
		step_toward(m, foe[&"pos"])
	else:
		ent_try_sleep(m)
		if STATE.rng.chance(0.25):
			wander_mob(m)

static func _combat_mob_hit_mob(m: Dictionary, m2: Dictionary) -> void:
	if not Path.melee_line(int(m[&"x"]), int(m[&"y"]), int(m2[&"x"]), int(m2[&"y"])):
		step_toward(m, Combat.ent_pos(m2))
		return
	var dm := maxi(1, int(round(float(m[&"atk"]) * (0.85 + STATE.rng.rnd() * 0.3) - float(m2[&"def"]) * 0.4)))
	m2[&"hp"] = int(m2[&"hp"]) - dm
	m2[&"mark"] = 8
	Combat.taunt_set(m2, "mob", int(m[&"id"]))
	if Combat.stance(str(m[&"fac"]), "player") > 0 and Combat.stance(str(m2[&"fac"]), "player") < 0:
		Needs.aid_rel_bump(m)
	LOG.log_line(str(m[&"name"]) + " hits " + str(m2[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(m2[&"hp"]))) + "/" + str(m2[&"hp_max"]) + " HP).")
	if int(m2[&"hp"]) <= 0:
		Combat.mob_die(m2, str(m[&"name"]))

static func _combat_mob_shoot_nonplayer(m: Dictionary, foe: Dictionary) -> void:
	var t = foe[&"ent"]
	if not Path.los_clear(int(m[&"x"]), int(m[&"y"]), int(t[&"x"]), int(t[&"y"])):
		step_toward(m, foe[&"pos"])
		return
	if int(m[&"ammo"]) > 0:
		m[&"ammo"] = int(m[&"ammo"]) - 1
	var dm := maxi(1, int(round(float(m[&"atk"]) * 0.8 * (0.85 + STATE.rng.rnd() * 0.3) - float(t[&"def"]) * 0.3)))
	t[&"hp"] = int(t[&"hp"]) - dm
	t[&"mark"] = 8
	Combat.taunt_set(t, "mob", int(m[&"id"]))
	if foe[&"kind"] == "npc":
		if Combat.stance(str(m[&"fac"]), "player") > 0 and Combat.stance(str(t[&"fac"]), "player") < 0:
			Needs.aid_rel_bump(m)
		LOG.log_line(str(m[&"name"]) + " shoots " + str(t[&"name"]) + " for " + str(dm) + " damage.")
		if int(t[&"hp"]) <= 0:
			Combat.npc_die(t, str(m[&"name"]))
	else:
		LOG.log_line(str(m[&"name"]) + " shoots " + str(t[&"name"]) + " for " + str(dm) + " damage.")
		if int(t[&"hp"]) <= 0:
			Combat.mob_die(t, str(m[&"name"]))

static func player_foe_near(n: Dictionary) -> Variant:
	_packs_refresh()
	var h: Dictionary = STATE.hero()
	var best: Variant = null
	var bd := 99999
	var bidx := 2147483647
	var hx := int(h[&"pos"][&"x"])
	var hy := int(h[&"pos"][&"y"])
	var nx := int(n[&"x"])
	var ny := int(n[&"y"])
	var pfid := fac_id_of("player")
	var sight := npc_sight(n)
	_box_indices(_gm, nx, ny, sight, _scratch)
	for ii in _scratch:
		var m: Dictionary = _pm_ref[ii]
		var mx := _pm_x[ii]
		var dxh := hx - mx
		if dxh > 10 or dxh < -10:
			continue
		var my := _pm_y[ii]
		var dyh := hy - my
		if dyh > 10 or dyh < -10:
			continue
		if int(m[&"hp"]) <= 0:
			continue
		if stance_fids(_pm_fac[ii], pfid) >= 0:
			continue
		var d := Rng.dist(nx, ny, mx, my)
		if d > sight:
			continue
		if not can_see_foe(d, mx, my):
			continue
		if d < bd or (d == bd and ii < bidx):
			bd = d
			bidx = ii
			best = m
	if best == null:
		return null
	return {"kind": "mob", "ent": best, "pos": {"x": int(best[&"x"]), "y": int(best[&"y"])}}

static func npc_help_chance(n: Dictionary, foe) -> float:
	var h = STATE.hero()
	var c := 0.22
	if int(h.get(&"karma", 0)) > 0:
		c += 0.12
	if int(h.get(&"karma", 0)) < 0:
		c -= 0.18
	c += (float(n.get(&"mood", 50)) - 50.0) / 160.0
	if n.has(&"hp") and n.has(&"hp_max") and int(n[&"hp"]) < int(float(n[&"hp_max"]) * 0.4):
		c -= 0.2
	if foe != null and foe.has(&"atk") and n.has(&"atk"):
		c += clampf((float(n[&"atk"]) - float(foe[&"atk"])) * 0.04, -0.15, 0.2)
	if Combat.stance(str(n[&"fac"]), "player") > 0:
		c += 0.5
	return clampf(c, 0.02, 0.95)

static func npc_nearest_foe(n: Dictionary) -> Variant:
	_packs_refresh()
	var h: Dictionary = STATE.hero()
	var best: Variant = null
	var bd := 99999
	var bidx := 2147483647
	var nx := int(n[&"x"])
	var ny := int(n[&"y"])
	var nfid := ent_fac_id(n)
	if stance_fids(nfid, fac_id_of("player")) < 0:
		best = {"kind": "player", "ent": h, "pos": h[&"pos"]}
		bd = Rng.dist(nx, ny, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
		bidx = -1
	_box_indices(_gm, nx, ny, FOE_R, _scratch)
	for ii in _scratch:
		var m: Dictionary = _pm_ref[ii]
		if int(m[&"hp"]) <= 0:
			continue
		if stance_fids(nfid, _pm_fac[ii]) >= 0:
			continue
		var d := Rng.dist(nx, ny, _pm_x[ii], _pm_y[ii])
		if d < bd or (d == bd and ii < bidx):
			bd = d
			bidx = ii
			best = {"kind": "mob", "ent": m, "pos": {"x": _pm_x[ii], "y": _pm_y[ii]}}
	if best == null:
		var repv: Variant = _rep_foe(n, false)
		if repv != null:
			best = repv
			bd = FOE_R + 1
	return best

static func town_wander(n: Dictionary) -> void:
	if n.get(&"patrol", null) != null and (n[&"patrol"] as Array).size() > 0 and n.has(&"anchor"):
		var patrol: Array = n[&"patrol"]
		if guard_on_duty(n):
			var pi := int(n.get(&"pat_i", 0))
			var tgt: Dictionary = patrol[pi % patrol.size()]
			if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(tgt[&"x"]), int(tgt[&"y"])) <= 1:
				n[&"pat_i"] = (pi + 1) % patrol.size()
				tgt = patrol[n[&"pat_i"]]
			if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(tgt[&"x"]), int(tgt[&"y"])) > 1:
				step_toward(n, tgt)
			return
		var post: Dictionary = patrol[0]
		if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(post[&"x"]), int(post[&"y"])) > 2:
			step_toward(n, post)
			return
	var lim := int(n.get(&"anchor_r", 7))
	var dx := STATE.rng.roll(-1, 1)
	var dy := STATE.rng.roll(-1, 1)
	var nx: int = int(n[&"x"]) + dx
	var ny: int = int(n[&"y"]) + dy
	if not npc_pass(nx, ny):
		return
	if Rng.dist(nx, ny, int(n[&"anchor"][&"x"]), int(n[&"anchor"][&"y"])) > lim:
		return
	var ox3 := int(n[&"x"])
	var oy3 := int(n[&"y"])
	n[&"x"] = nx
	n[&"y"] = ny
	WORLD.ix_moved(n, ox3, oy3)

static func npc_wander(n: Dictionary) -> void:
	var dx := STATE.rng.roll(-1, 1)
	var dy := STATE.rng.roll(-1, 1)
	if npc_pass(int(n[&"x"]) + dx, int(n[&"y"]) + dy):
		var ox4 := int(n[&"x"])
		var oy4 := int(n[&"y"])
		n[&"x"] = ox4 + dx
		n[&"y"] = oy4 + dy
		WORLD.ix_moved(n, ox4, oy4)

static func npc_idle_move(n: Dictionary) -> void:
	if n.has(&"move_tgt") and n[&"move_tgt"] != null:
		if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(n[&"move_tgt"][&"x"]), int(n[&"move_tgt"][&"y"])) <= 1:
			n[&"move_tgt"] = null
			return
		step_toward(n, n[&"move_tgt"])
		return
	if n.get(&"adv", 0):
		Adventurer.adv_act(n)
		return
	if Companion.is_companion(n):
		Companion.follow_step(n, STATE.hero())
		return
	if n.has(&"anchor"):
		town_wander(n)
	else:
		npc_wander(n)

static var _na_sub: int = 0
static var _na_i: int = 0

static func npcs_act() -> void:
	_npcs_begin()
	while not _npcs_pump(-1):
		pass

static func _npcs_begin() -> void:
	_na_sub = 0
	_na_i = 0

static func _npcs_pump(deadline: int) -> bool:
	if _na_sub == 0:
		Quests.respawn_check_specials()
		_ensure_stance_ids()
		_hook_init()
		_packs_refresh()
		_na_sub = 1
		_na_i = 0
	if _na_sub == 1:
		var h0: Dictionary = STATE.hero()
		var npcs: Array = WORLD.world[&"npcs"]
		while _na_i < npcs.size():
			var n: Dictionary = npcs[_na_i]
			_na_i += 1
			if n.has(&"hp") and int(n[&"hp"]) > 0:
				Ents.job_turn_heal(n)
			if int(n.get(&"wander", 0)) > 0 and not (n.has(&"hp") and int(n[&"hp"]) <= 0):
				_npc_tick(n, h0)
			if Turn.deadline_hit(deadline):
				return false
		_na_sub = 2
	if _na_sub == 2:
		var keepn: Array = []
		for n2 in WORLD.world[&"npcs"]:
			if not n2.has(&"hp") or int(n2[&"hp"]) > 0:
				keepn.append(n2)
		WORLD.world[&"npcs"] = keepn
		WORLD.world[&"ix_dirty"] = true
		_pn_dirty = true
		_na_sub = 3
	return true

static func _npc_tick(n: Dictionary, h0: Dictionary) -> void:
	if not n.get(&"wander", 0) or (n.has(&"hp") and int(n[&"hp"]) <= 0):
		return
	if int(n.get(&"stun", 0)) > 0:
		n[&"stun"] = int(n[&"stun"]) - 1
		return
	if int(n.get(&"calm", 0)) > 0:
		n[&"calm"] = int(n[&"calm"]) - 1
		return
	if int(n.get(&"wet_slow", 0)) > 0:
		n[&"wet_slow"] = int(n[&"wet_slow"]) - 1
		return
	if int(n.get(&"asleep", 0)) > 0:
		ent_sleep_tick(n)
		return
	if Rng.dist(int(n[&"x"]), int(n[&"y"]), int(h0[&"pos"][&"x"]), int(h0[&"pos"][&"y"])) > 40:
		return
	var foe = npc_nearest_foe(n)
	if foe == null:
		var pf = player_foe_near(n)
		if pf != null:
			if Combat.stance(str(n[&"fac"]), "player") > 0:
				foe = pf
			elif int(n.get(&"aid_cd", 0)) > 0:
				n[&"aid_cd"] = int(n[&"aid_cd"]) - 1
			elif not n.has(&"aid") or n[&"aid"] == null:
				n[&"aid"] = 0
				if STATE.rng.chance(npc_help_chance(n, pf[&"ent"])):
					n[&"aid"] = 1
				if int(n[&"aid"]) == 1:
					LOG.log_line(Combat.fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + " decides to help you.", "good")
				else:
					n[&"aid_cd"] = 30
			elif int(n[&"aid"]) == 1:
				foe = pf
	elif int(n.get(&"aid", 0)) == 1 and player_foe_near(n) == null:
		n[&"aid"] = null
		n[&"aid_cd"] = 0
	if foe == null:
		ent_try_sleep(n)
		npc_idle_move(n)
		return
	var dist_v := Rng.dist(int(n[&"x"]), int(n[&"y"]), int(foe[&"pos"][&"x"]), int(foe[&"pos"][&"y"]))
	if dist_v <= npc_sight(n) and can_see_foe(dist_v, int(foe[&"pos"][&"x"]), int(foe[&"pos"][&"y"])):
		if dist_v <= 1:
			if foe[&"kind"] == "mob":
				Combat.npc_hit_mob(n, foe[&"ent"])
			else:
				Combat.npc_hit_player(n)
			return
		if int(n.get(&"range", 0)) > 0 and int(n.get(&"ammo", 0)) > 0 and dist_v <= int(n[&"range"]) + 1 and STATE.rng.chance(0.5):
			if foe[&"kind"] == "player":
				Combat.npc_shoot_player(n)
			else:
				_combat_npc_shoot_mob(n, foe[&"ent"])
			return
		step_toward(n, foe[&"pos"])
	else:
		npc_idle_move(n)

static func _combat_npc_shoot_mob(n: Dictionary, m: Dictionary) -> void:
	if not Path.los_clear(int(n[&"x"]), int(n[&"y"]), int(m[&"x"]), int(m[&"y"])):
		step_toward(n, Combat.ent_pos(m))
		return
	var block = Combat.shot_first_block(int(n[&"x"]), int(n[&"y"]), int(m[&"x"]), int(m[&"y"]))
	if int(n[&"ammo"]) > 0:
		n[&"ammo"] = int(n[&"ammo"]) - 1
	var dm := maxi(1, int(round(float(n[&"atk"]) * 0.8 * (0.85 + STATE.rng.rnd() * 0.3) - float(m[&"def"]) * 0.3)))
	if block != null and block[&"kind"] != "ent":
		Combat.shot_absorb(block, dm, str(n[&"name"]))
		return
	m[&"hp"] = int(m[&"hp"]) - dm
	m[&"mark"] = 8
	Combat.taunt_set(m, "npc", int(n[&"id"]))
	Needs.aid_rel_bump(n)
	Companion.aid_bond(n)
	LOG.log_line(Combat.fac_label(str(n[&"fac"])) + " " + str(n[&"name"]) + " shoots " + str(m[&"name"]) + " for " + str(dm) + " (" + str(maxi(0, int(m[&"hp"]))) + "/" + str(m[&"hp_max"]) + " HP).")
	if int(m[&"hp"]) <= 0:
		Combat.mob_die(m, str(n[&"name"]))
