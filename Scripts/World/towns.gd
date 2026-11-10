class_name Towns
extends RefCounted

const TOWN_TIERS: Array = [
	{"key": "village", "label": "Village", "mul": 0.72, "gate": 1, "guards": 5, "folks": 4, "jitter": 18},
	{"key": "town", "label": "Town", "mul": 1.08, "gate": 2, "guards": 9, "folks": 7, "jitter": 14},
	{"key": "city", "label": "City", "mul": 1.46, "gate": 3, "guards": 14, "folks": 11, "jitter": 8},
	{"key": "grand", "label": "Grand City", "mul": 2.05, "gate": 3, "guards": 22, "folks": 16, "jitter": 6},
]
const TOWN_SPEC_ROLES: Array = [
	["elder", "merch", "heal", "smith"],
	["elder", "merch", "heal", "priest", "smith", "librarian"],
	["merch", "heal", "priest", "smith", "librarian", "teacher", "king", "queen", "maid"],
	["merch", "heal", "priest", "smith", "librarian", "teacher", "captain", "king", "queen", "maid"],
]
const TOWN_DIST_GROUND: Array = ["F", "R", "t", "t"]
const TOWN_DIST_WIN: Array = [0.5, 0.4, 0.22, 0.08]

static var shape_cache: Dictionary = {}
static var build_cache: Dictionary = {}
static var shape_cache_order: Array[String] = []
static var build_cache_order: Array[String] = []

static func town_caches_reset() -> void:
	shape_cache = {}
	build_cache = {}
	shape_cache_order = []
	build_cache_order = []

static func town_tier(sx: int, sy: int) -> int:
	if sx == 0 and sy == 0:
		return 1 + int(WorldGen.thash(sx, sy, 95, 9) * 2.4)
	var r := WorldGen.thash(sx, sy, 95, 0)
	if r < 0.52:
		return 0
	if r < 0.79:
		return 1
	if r < 0.94:
		return 2
	return 3

static func town_tier_info(sx: int, sy: int) -> Dictionary:
	return TOWN_TIERS[town_tier(sx, sy)]

static func town_raw(sx: int, sy: int) -> bool:
	if sx == 0 and sy == 0:
		return true
	if WorldGen.cell_hash(sx, sy, 70) >= 0.56:
		return false
	var p := town_pos(sx, sy)
	if not WorldGen.land_at(int(p["x"]), int(p["y"])):
		return false
	var probe := maxi(6, int(round(float(town_tier_info(sx, sy)["mul"]) * DATA.TOWN_R * 0.62)))
	var pts := [[probe, 0], [-probe, 0], [0, probe], [0, -probe]]
	for idx in range(pts.size()):
		if not WorldGen.land_at(int(p["x"]) + int(pts[idx][0]), int(p["y"]) + int(pts[idx][1])):
			return false
	return true

static func has_town(sx: int, sy: int) -> bool:
	var key := str(sx) + "," + str(sy)
	var hit: Variant = WorldGen.town_ok_cache.get(key, null)
	if hit != null:
		return hit == 1
	var keep := town_raw(sx, sy)
	if keep and not (sx == 0 and sy == 0):
		var tier := town_tier(sx, sy)
		for dy in range(-1, 2):
			for dx in range(-1, 2):
				if dx == 0 and dy == 0:
					continue
				if not town_raw(sx + dx, sy + dy):
					continue
				if town_tier(sx + dx, sy + dy) > tier:
					keep = false
	if WorldGen.town_ok_cache.size() > 4096:
		WorldGen.town_ok_cache = {}
	var ok_val := 0
	if keep:
		ok_val = 1
	WorldGen.town_ok_cache[key] = ok_val
	return keep

static func town_pos(sx: int, sy: int) -> Dictionary:
	var jit: int = town_tier_info(sx, sy)["jitter"]
	var span: int = jit * 2
	return {
		"x": sx * DATA.TSEC + 48 + int(WorldGen.cell_hash(sx, sy, 71) * span) - jit,
		"y": sy * DATA.TSEC + 48 + int(WorldGen.cell_hash(sx, sy, 73) * span) - jit,
	}

static func town_size_mul(sx: int, sy: int) -> float:
	var nv := WorldGen.v_noise(float(sx * DATA.TSEC + 64), float(sy * DATA.TSEC + 64), 96.0, 191)
	return 0.82 + 0.5 * nv

static func town_radii(sx: int, sy: int) -> Array:
	var base := float(town_tier_info(sx, sy)["mul"]) * town_size_mul(sx, sy)
	if base < 0.6:
		base = 0.6
	var out := []
	for idx in range(8):
		var ang := float(idx) * PI / 4.0
		var px: int = sx * DATA.TSEC + 64 + int(round(cos(ang) * 44.0))
		var py: int = sy * DATA.TSEC + 64 + int(round(sin(ang) * 44.0))
		var nv := WorldGen.v_noise(float(px), float(py), 22.0, 193) * 0.62 + WorldGen.v_noise(float(px), float(py), 9.0, 197) * 0.38
		out.append(base * (0.78 + 0.44 * nv))
	return out

static func town_radius_at(rads: Array, dx: int, dy: int) -> float:
	if dx == 0 and dy == 0:
		return DATA.TOWN_R * float(rads[0])
	var ang := atan2(float(dy), float(dx))
	var t := fposmod(ang / (PI / 4.0) + 8.0, 8.0)
	var i0 := int(floor(t)) % 8
	var i1 := (i0 + 1) % 8
	var ft: float = t - floor(t)
	var s := 0.5 - 0.5 * cos(PI * ft)
	return DATA.TOWN_R * (float(rads[i0]) + (float(rads[i1]) - float(rads[i0])) * s)

static func town_exits(sx: int, sy: int) -> Array:
	var order := [0, 1, 2, 3, 4, 5, 6, 7]
	for s in range(7, 0, -1):
		var roll_v := int(WorldGen.thash(sx, sy, 91, s) * float(s + 1))
		var tmp: int = order[s]
		order[s] = order[roll_v]
		order[roll_v] = tmp
	var card_n := 0
	for ci in range(4):
		if order[ci] % 2 == 0:
			card_n += 1
	if card_n < 2:
		for ci2 in range(4, 8):
			if card_n >= 2:
				break
			if order[ci2] % 2 != 0:
				continue
			var swap_v: int = order[4]
			order[4] = order[ci2]
			order[ci2] = swap_v
			card_n += 1
	var want := 4 + int(WorldGen.thash(sx, sy, 93, 1) * 2.4)
	var out := []
	for idx in range(want):
		var ang := float(order[idx]) * PI / 4.0
		out.append([int(round(cos(ang))), int(round(sin(ang)))])
	return out

static func town_district_rings(tier: int) -> Array:
	if tier == 0:
		return [1.01]
	if tier == 1:
		return [0.62, 1.01]
	return [0.3, 0.56, 0.78, 1.01]

static func town_shape_build(sx: int, sy: int, scale: float, margin: int) -> Dictionary:
	var rads := town_radii(sx, sy)
	if scale != 1.0:
		for ri in range(rads.size()):
			rads[ri] = float(rads[ri]) * scale
	var tier := town_tier(sx, sy)
	var info: Dictionary = TOWN_TIERS[tier]
	var gate_w: int = info["gate"]
	var r_max_v := 0.0
	for r in rads:
		r_max_v = max(r_max_v, float(r))
	var r_max := DATA.TOWN_R * r_max_v
	var tmp_r := int(ceil(r_max)) + 1
	var dist_map := {}
	var reach := 6
	var exits := town_exits(sx, sy)
	var roads := {}
	var road_lines := []
	var plaza_r: int = [2, 3, 4, 4][tier]

	var blob_inside := func(dx: int, dy: int) -> bool:
		if abs(dx) > tmp_r + 1 or abs(dy) > tmp_r + 1:
			return false
		return sqrt(float(dx * dx + dy * dy)) <= town_radius_at(rads, dx, dy)

	var band_mark := func(cx2: int, cy2: int) -> void:
		if abs(cx2) < plaza_r and abs(cy2) < plaza_r:
			return
		if sqrt(float(cx2 * cx2 + cy2 * cy2)) > r_max * 1.02 + 2.0:
			return
		roads[str(cx2) + "," + str(cy2)] = 1

	for e2 in exits:
		var diag: bool = e2[0] != 0 and e2[1] != 0
		var line_len := int(ceil(town_radius_at(rads, e2[0], e2[1]) / maxf(1.0, sqrt(float(e2[0] * e2[0] + e2[1] * e2[1]))))) + 1
		var cells := []
		var off := 0
		for s2 in range(line_len + 3):
			if not diag:
				var wx: int = sx * DATA.TSEC + 64 + e2[0] * s2
				var wy: int = sy * DATA.TSEC + 64 + e2[1] * s2
				var ramp: float = minf(1.0, float(s2) / 6.0)
				var nv: float = (WorldGen.v_noise(float(wx), float(wy), 31.0, 199) * 6.0 - 3.0) * ramp
				var want_off := int(round(nv))
				if want_off > off + 1:
					want_off = off + 1
				if want_off < off - 1:
					want_off = off - 1
				off = clampi(want_off, -4, 4)
			else:
				off = 0
			var perp := [-e2[1], e2[0]]
			for k2 in range(-1, 2):
				var cx2: int = e2[0] * s2 + perp[0] * (k2 + off)
				var cy2: int = e2[1] * s2 + perp[1] * (k2 + off)
				band_mark.call(cx2, cy2)
				if k2 == 0 and s2 <= line_len:
					cells.append({"x": cx2, "y": cy2})
		road_lines.append({"dir": e2, "cells": cells})

	var road_repair := func(spot_list: Array) -> bool:
		var adds := []
		var fixed := false
		for rk in roads.keys():
			var parts: PackedStringArray = rk.split(",")
			var rx := int(parts[0])
			var ry := int(parts[1])
			var n2 := 0
			for oy2 in range(-1, 2):
				for ox2 in range(-1, 2):
					if roads.has(str(rx + ox2) + "," + str(ry + oy2)):
						n2 += 1
			if n2 >= 3:
				continue
			for d2 in [[1, 0], [-1, 0], [0, 1], [0, -1]]:
				var ax: int = rx + d2[0]
				var ay: int = ry + d2[1]
				var ak := str(ax) + "," + str(ay)
				if roads.has(ak):
					continue
				if sqrt(float(ax * ax + ay * ay)) > r_max * 1.06 + 2.0:
					continue
				if not spot_list.is_empty() and spot_hit(spot_list, ax, ay):
					continue
				var orth := 0
				if roads.has(str(ax + 1) + "," + str(ay)):
					orth += 1
				if roads.has(str(ax - 1) + "," + str(ay)):
					orth += 1
				if roads.has(str(ax) + "," + str(ay + 1)):
					orth += 1
				if roads.has(str(ax) + "," + str(ay - 1)):
					orth += 1
				if orth < 1:
					continue
				var c2 := 0
				for cy3 in range(-1, 2):
					for cx3 in range(-1, 2):
						if roads.has(str(ax + cx3) + "," + str(ay + cy3)):
							c2 += 1
				if c2 >= 2:
					adds.append([ax, ay])
			fixed = true
		for pc in adds:
			roads[str(pc[0]) + "," + str(pc[1])] = 1
		return fixed

	var road_bridge := func() -> void:
		var adds := []
		for rk in roads.keys():
			var parts: PackedStringArray = rk.split(",")
			var rx := int(parts[0])
			var ry := int(parts[1])
			for dg in [[1, 1], [1, -1]]:
				var dxg: int = rx + dg[0]
				var dyg: int = ry + dg[1]
				if not roads.has(str(dxg) + "," + str(dyg)):
					continue
				var ax_ok: bool = roads.has(str(dxg) + "," + str(ry))
				var ay_ok: bool = roads.has(str(rx) + "," + str(dyg))
				if ax_ok or ay_ok:
					continue
				var pick_ax := WorldGen.thash(sx, sy, 87, rx * 31 + ry * 7 + dxg * 3 + dyg) < 0.5
				if pick_ax:
					adds.append([dxg, ry])
				else:
					adds.append([rx, dyg])
		for pc in adds:
			if sqrt(float(pc[0] * pc[0] + pc[1] * pc[1])) > r_max * 1.06 + 2.0:
				continue
			roads[str(pc[0]) + "," + str(pc[1])] = 1

	for fix_n in range(6):
		road_bridge.call()
		if not road_repair.call([]):
			break

	var sh := {
		"sx": sx, "sy": sy, "margin": margin, "rads": rads, "scale": scale,
		"roads": roads, "road_lines": road_lines, "exits": exits,
		"r_max": r_max, "tier": tier, "gate": gate_w, "plaza_r": plaza_r,
		"reach": reach, "dist_map": dist_map, "spots": [], "area": 0,
		"inside": blob_inside, "block": {}, "block_pond": null,
	}
	var pond = town_pond_plan(sh)
	sh["block_pond"] = pond
	if pond != null:
		sh["block"] = pond["cells"]
	var rings := town_district_rings(tier)
	sh["district"] = func(dx: int, dy: int) -> int:
		var rr := town_radius_at(rads, dx, dy)
		var ufrac := sqrt(float(dx * dx + dy * dy)) / maxf(1.0, rr)
		for idx in range(rings.size()):
			if ufrac < float(rings[idx]):
				return idx
		return rings.size() - 1

	var tmp_p := town_pos(sx, sy)
	var spots := town_plan_specials(sh, int(tmp_p["x"]), int(tmp_p["y"]))
	town_spur_stamp(sh, spots, int(tmp_p["x"]), int(tmp_p["y"]), false)
	for fix_n2 in range(6):
		if not road_repair.call(spots):
			break

	var bfs_q := []
	var dist_mark := func(dx: int, dy: int, d: int) -> void:
		var dk := str(dx) + "," + str(dy)
		if dist_map.has(dk) and int(dist_map[dk]) <= d:
			return
		dist_map[dk] = d
		bfs_q.append([dx, dy, d])
	var dist_rebuild := func() -> void:
		dist_map.clear()
		bfs_q.clear()
		for pdy in range(-plaza_r, plaza_r + 1):
			for pdx in range(-plaza_r, plaza_r + 1):
				dist_mark.call(pdx, pdy, 0)
		for rk2 in roads.keys():
			var pp: PackedStringArray = rk2.split(",")
			dist_mark.call(int(pp[0]), int(pp[1]), 0)
		for qi in range(bfs_q.size()):
			var cur: Array = bfs_q[qi]
			if int(cur[2]) >= reach:
				continue
			dist_mark.call(int(cur[0]) + 1, int(cur[1]), int(cur[2]) + 1)
			dist_mark.call(int(cur[0]) - 1, int(cur[1]), int(cur[2]) + 1)
			dist_mark.call(int(cur[0]), int(cur[1]) + 1, int(cur[2]) + 1)
			dist_mark.call(int(cur[0]), int(cur[1]) - 1, int(cur[2]) + 1)
	dist_rebuild.call()

	var inb := {}
	var inside_v1 := func(dx: int, dy: int) -> bool:
		if abs(dx) > tmp_r + 4 or abs(dy) > tmp_r + 4:
			return false
		var ikey := str(dx) + "," + str(dy)
		if not inb.has(ikey):
			var ok := 0
			if dist_map.has(ikey) and int(dist_map[ikey]) <= reach:
				if sqrt(float(dx * dx + dy * dy)) <= r_max * 1.06 + 2.0:
					ok = 1
			inb[ikey] = ok
		return inb[ikey] == 1
	sh["inside"] = inside_v1

	town_plan_houses(sh, spots, int(tmp_p["x"]), int(tmp_p["y"]))
	town_spur_stamp(sh, spots, int(tmp_p["x"]), int(tmp_p["y"]), true)
	for fix_n3 in range(6):
		road_bridge.call()
		if not road_repair.call(spots):
			break
	dist_rebuild.call()

	var pockets := {}
	if r_max < 20.0:
		var pk_free := []
		var pk_r := int(ceil(r_max * 1.02))
		for fy2 in range(-pk_r, pk_r + 1):
			for fx2 in range(-pk_r, pk_r + 1):
				if sqrt(float(fx2 * fx2 + fy2 * fy2)) > r_max * 1.02:
					continue
				if abs(fx2) < plaza_r + 2 and abs(fy2) < plaza_r + 2:
					continue
				if roads.has(str(fx2) + "," + str(fy2)) or (pond != null and pond["cells"].has(str(fx2) + "," + str(fy2))):
					continue
				var ns2 := false
				for sy5 in range(-1, 2):
					for sx5 in range(-1, 2):
						if spot_hit(spots, int(tmp_p["x"]) + fx2 + sx5, int(tmp_p["y"]) + fy2 + sy5, int(tmp_p["x"]), int(tmp_p["y"])):
							ns2 = true
				if ns2:
					continue
				pk_free.append([fx2, fy2])
		if pk_free.size() > 10:
			var pk_set := {}
			for pc in pk_free:
				pk_set[str(pc[0]) + "," + str(pc[1])] = 1
			var pk_seen := {}
			var pk_comps := []
			for pc2 in pk_free:
				var ck := str(pc2[0]) + "," + str(pc2[1])
				if pk_seen.has(ck):
					continue
				var comp := []
				var bq := [pc2]
				pk_seen[ck] = 1
				for bi in range(bq.size()):
					comp.append(bq[bi])
					for by4 in range(-1, 2):
						for bx4 in range(-1, 2):
							var nk := str(bq[bi][0] + bx4) + "," + str(bq[bi][1] + by4)
							if pk_set.has(nk) and not pk_seen.has(nk):
								pk_seen[nk] = 1
								bq.append([bq[bi][0] + bx4, bq[bi][1] + by4])
				pk_comps.append(comp)
			pk_comps.sort_custom(func(a, b): return a.size() > b.size())
			var pk_want := 12 + int(WorldGen.thash(sx, sy, 91, 7) * 8.0)
			var pk_got := 0
			for pci in range(pk_comps.size()):
				if pk_got >= pk_want:
					break
				if pk_comps[pci].size() < 2 and pk_got > 0:
					continue
				for pc3 in pk_comps[pci]:
					if pk_got >= pk_want:
						break
					pockets[str(pc3[0]) + "," + str(pc3[1])] = 1
					pk_got += 1

	var APRON := 3
	var apron_inside := func(dx: int, dy: int) -> bool:
		if inside_v1.call(dx, dy):
			return true
		if spots.is_empty():
			return false
		for sl2 in spots:
			if not sl2.has("hw"):
				continue
			var ddx: float = maxf(abs(float(dx - (sl2["x"] - int(tmp_p["x"])))) - float(sl2["hw"]), abs(float(dy - (sl2["y"] - int(tmp_p["y"])))) - float(sl2["hh"]))
			ddx = maxf(ddx, 0.0)
			if ddx <= APRON:
				return true
		return false
	var apron_memo := {}
	sh["inside"] = func(dx: int, dy: int) -> bool:
		if abs(dx) > tmp_r + APRON + 1 or abs(dy) > tmp_r + APRON + 1:
			return false
		var akey := str(dx) + "," + str(dy)
		if pockets.has(akey):
			return false
		if not apron_memo.has(akey):
			var av := 0
			if apron_inside.call(dx, dy):
				av = 1
			apron_memo[akey] = av
		return apron_memo[akey] == 1

	var area := 0
	for dy2 in range(-tmp_r - 1, tmp_r + 2):
		for dx2 in range(-tmp_r - 1, tmp_r + 2):
			if sh["inside"].call(dx2, dy2) and not pockets.has(str(dx2) + "," + str(dy2)):
				area += 1
	sh["area"] = area
	sh["spots"] = spots
	sh["pockets"] = pockets
	return sh

static func spot_hit(sl_list: Array, rx: int, ry: int, px: int = 0, py: int = 0) -> bool:
	for sl in sl_list:
		if abs(rx - (int(sl["x"]) - px)) <= int(sl["hw"]) and abs(ry - (int(sl["y"]) - py)) <= int(sl["hh"]):
			return true
	return false

static func town_shape_ok(sh: Dictionary) -> bool:
	var want := 5 + int(sh["tier"]) * 4 + int(WorldGen.thash(sh["sx"], sh["sy"], 42, 9) * 4.0)
	var houses := 0
	var seen_kind := {}
	for sl in sh["spots"]:
		if not sl.has("kind"):
			houses += 1
		else:
			seen_kind[sl["kind"]] = 1
	var missing := 0
	for sp in town_special_list(sh["sx"], sh["sy"]):
		if not seen_kind.has(sp["kind"]):
			missing += 1
	return houses >= want and missing == 0

static func town_shape(sx: int, sy: int) -> Dictionary:
	var key := str(sx) + "," + str(sy)
	var hit: Variant = shape_cache.get(key, null)
	if hit != null:
		return hit
	var sh := town_build_cached(sx, sy, 1.0, 2)
	if not town_shape_ok(sh):
		var wide := town_build_cached(sx, sy, 1.22, 2)
		if town_shape_ok(wide):
			sh = wide
		else:
			var wide2 := town_build_cached(sx, sy, 1.48, 2)
			if town_shape_ok(wide2):
				sh = wide2
			elif wide["spots"].size() > sh["spots"].size():
				sh = wide
			if float(sh["scale"]) != 1.48 and wide2["spots"].size() > sh["spots"].size():
				sh = wide2
	if shape_cache.size() >= 96:
		var old_shape_key: String = shape_cache_order.pop_front()
		shape_cache.erase(old_shape_key)
	shape_cache[key] = sh
	shape_cache_order.append(key)
	return sh

static func town_build_cached(sx: int, sy: int, scale: float, margin: int) -> Dictionary:
	var bkey := str(sx) + "," + str(sy) + "|" + str(scale) + "|" + str(margin)
	var hit: Variant = build_cache.get(bkey, null)
	if hit != null:
		return hit
	var sh := town_shape_build(sx, sy, scale, margin)
	if build_cache.size() >= 240:
		var old_build_key: String = build_cache_order.pop_front()
		build_cache.erase(old_build_key)
	build_cache[bkey] = sh
	build_cache_order.append(bkey)
	return sh

static func town_special_list(sx: int, sy: int) -> Array:
	var tier := town_tier(sx, sy)
	var out := []
	if tier == 0:
		out.append({"kind": "hall", "hw": 2, "hh": 2, "lo": 0.4, "hi": 0.66})
		out.append({"kind": "inn", "hw": 2, "hh": 2, "lo": 0.5, "hi": 0.8})
		out.append({"kind": "smith", "hw": 2, "hh": 2, "lo": 0.42, "hi": 0.72})
		out.append({"kind": "shop", "hw": 2, "hh": 2, "lo": 0.42, "hi": 0.72})
	elif tier == 1:
		for sp in [["manor", 0.4, 0.62], ["inn", 0.5, 0.8], ["temple", 0.4, 0.64], ["library", 0.4, 0.66], ["barracks", 0.5, 0.8], ["smith", 0.45, 0.75], ["shop", 0.45, 0.75], ["prison", 0.55, 0.85]]:
			out.append({"kind": sp[0], "hw": 2, "hh": 2, "lo": sp[1], "hi": sp[2]})
		for i in range(3):
			out.append({"kind": "stall", "hw": 1, "hh": 0, "lo": 0.26, "hi": 0.56})
	elif tier == 2:
		out.append({"kind": "castle", "hw": 4, "hh": 4, "lo": 0.1, "hi": 0.26})
		for sp in [["magic_tower", 0.34, 0.58], ["school", 0.5, 0.76], ["temple", 0.36, 0.62], ["library", 0.4, 0.66], ["barracks", 0.5, 0.78], ["inn", 0.52, 0.8], ["smith", 0.46, 0.74], ["shop", 0.46, 0.74], ["prison", 0.58, 0.86]]:
			var sp_hw := 3
			if sp[0] != "inn":
				sp_hw = 2
			out.append({"kind": sp[0], "hw": sp_hw, "hh": 2, "lo": sp[1], "hi": sp[2]})
		for i in range(4):
			out.append({"kind": "stall", "hw": 1, "hh": 0, "lo": 0.24, "hi": 0.54})
	else:
		out.append({"kind": "castle", "hw": 4, "hh": 4, "lo": 0.1, "hi": 0.24})
		for i in range(2):
			out.append({"kind": "magic_tower", "hw": 2, "hh": 2, "lo": 0.3, "hi": 0.56})
		for sp in [["school", 3, 0.5, 0.76], ["temple", 3, 0.36, 0.62], ["library", 3, 0.4, 0.66], ["barracks", 3, 0.5, 0.78], ["inn", 3, 0.52, 0.8], ["smith", 2, 0.46, 0.74], ["shop", 2, 0.46, 0.74], ["prison", 2, 0.58, 0.86]]:
			out.append({"kind": sp[0], "hw": sp[1], "hh": 2, "lo": sp[2], "hi": sp[3]})
		for i in range(5):
			out.append({"kind": "stall", "hw": 1, "hh": 0, "lo": 0.22, "hi": 0.52})
	return out

static func town_spot_try(sh: Dictionary, out: Array, px: int, py: int, bx: int, by: int, hw: int, hh: int, plaza_r: int, allow_near: bool) -> Variant:
	var rdx := bx - px
	var rdy := by - py
	if abs(rdx) < 4 and abs(rdy) < 4 and not allow_near:
		return null
	var far := maxi(max(absi(rdx), absi(rdy)), maxi(hw, hh)) - maxi(hw, hh)
	if not allow_near and far < plaza_r - 1:
		return null
	var GAP := 2
	for fy in range(-hh, hh + 1):
		for fx in range(-hw, hw + 1):
			var fdx := rdx + fx
			var fdy := rdy + fy
			if not sh["inside"].call(fdx, fdy) or sh["roads"].has(str(fdx) + "," + str(fdy)):
				return null
			if sh["block"].has(str(fdx) + "," + str(fdy)):
				return null
	for sl in out:
		if abs(bx - int(sl["x"])) <= hw + int(sl["hw"]) + GAP - 1 and abs(by - int(sl["y"])) <= hh + int(sl["hh"]) + GAP - 1:
			return null
	return {"x": bx, "y": by}

static func town_place_special(sh: Dictionary, out: Array, px: int, py: int, sp: Dictionary, idx: int) -> Variant:
	var rmax := float(sh["r_max"])
	for att in range(30):
		var asgn := -1.0
		if att % 2 == 1:
			asgn = 1.0
		var ang: float = WorldGen.thash(sh["sx"], sh["sy"], 96, idx) * PI * 2.0 + asgn * 0.44 * ceil(float(att + 1) / 2.0)
		var lo := float(sp["lo"])
		var hi := float(sp["hi"])
		if att >= 14:
			lo = 0.26
			hi = 0.95
		var fr := lo + (hi - lo) * WorldGen.thash(sh["sx"], sh["sy"], 97, idx * 16 + att)
		var rad := rmax * fr
		var bx := px + int(round(cos(ang) * rad))
		var by := py + int(round(sin(ang) * rad))
		var spot = town_spot_try(sh, out, px, py, bx, by, int(sp["hw"]), int(sp["hh"]), int(sh["plaza_r"]), sp["kind"] == "stall")
		if spot != null:
			return {"x": spot["x"], "y": spot["y"], "hw": int(sp["hw"]), "hh": int(sp["hh"]), "kind": sp["kind"]}
	var lane := town_lane_spots(sh)
	for li in range(lane.size()):
		var cl: Dictionary = lane[(li * 7 + idx * 3) % lane.size()]
		var offs := [3, 4, 5]
		var side := -1
		if WorldGen.thash(sh["sx"], sh["sy"], 98, idx * 31 + li) < 0.5:
			side = 1
		for oi in range(offs.size()):
			for tries in [[side * offs[oi], -side * offs[oi]]]:
				for ti in range(2):
					var bx2: int = px + int(cl["x"]) + int(cl["perp"][0]) * tries[ti]
					var by2: int = py + int(cl["y"]) + int(cl["perp"][1]) * tries[ti]
					var spot2 = town_spot_try(sh, out, px, py, bx2, by2, int(sp["hw"]), int(sp["hh"]), int(sh["plaza_r"]), sp["kind"] == "stall")
					if spot2 != null:
						return {"x": spot2["x"], "y": spot2["y"], "hw": int(sp["hw"]), "hh": int(sp["hh"]), "kind": sp["kind"]}
	return null

static func town_house_size(sx: int, sy: int, _tier: int, dist: int, fill: int) -> Dictionary:
	var hw := 2 + int(WorldGen.thash(sx, sy, 47, fill) * 2.0)
	var hh_extra := 0
	if dist == 1 or dist == 0:
		hh_extra = int(WorldGen.thash(sx, sy, 46, fill) * 1.4)
	var hh := 2 + hh_extra
	hw = clampi(hw, 2, 3)
	hh = clampi(hh, 2, 3)
	return {"hw": hw, "hh": hh}

static func town_lane_spots(sh: Dictionary) -> Array:
	var lane := []
	for line in sh["road_lines"]:
		var perp := [-int(line["dir"][1]), int(line["dir"][0])]
		var cells: Array = line["cells"]
		for ci in range(cells.size()):
			if ci < int(sh["plaza_r"]) + 1:
				continue
			if ci >= cells.size() - 1:
				continue
			lane.append({"x": cells[ci]["x"], "y": cells[ci]["y"], "perp": perp, "ci": ci})
	return lane

static func town_plan_specials(sh: Dictionary, px: int, py: int) -> Array:
	var out := []
	var specials := town_special_list(sh["sx"], sh["sy"])
	for idx in range(specials.size()):
		var spot: Variant = town_place_special(sh, out, px, py, specials[idx], idx)
		if spot != null:
			spot["door"] = town_pick_door(sh, out.size(), spot, px, py)
			out.append(spot)
	return out

static func town_plain_count(out: Array) -> int:
	var n := 0
	for sl in out:
		if not sl.has("kind"):
			n += 1
	return n

static func town_plan_houses(sh: Dictionary, out: Array, px: int, py: int) -> void:
	var sx: int = sh["sx"]
	var sy: int = sh["sy"]
	var tier: int = sh["tier"]
	var want := 5 + tier * 4 + int(WorldGen.thash(sx, sy, 42, 9) * 4.0)
	var lane := town_lane_spots(sh)
	lane.sort_custom(func(a, b):
		var ka := (int(a["x"]) + int(a["y"]) * 3) * 7 + int(a["ci"])
		var kb := (int(b["x"]) + int(b["y"]) * 3) * 7 + int(b["ci"])
		return WorldGen.thash(sx, sy, 63, ka % 977) < WorldGen.thash(sx, sy, 63, kb % 977))
	for li in range(lane.size()):
		if town_plain_count(out) >= want:
			break
		var cl: Dictionary = lane[li]
		var offs := [3, 4, 5]
		var side := -1
		if WorldGen.thash(sx, sy, 64, li) < 0.5:
			side = 1
		for oi in range(offs.size()):
			var placed := false
			for ai in range(2):
				if placed:
					break
				var sgn := -1
				if ai == 0:
					sgn = 1
				var off: int = side * offs[oi] * sgn
				var bx: int = px + int(cl["x"]) + int(cl["perp"][0]) * off
				var by: int = py + int(cl["y"]) + int(cl["perp"][1]) * off
				var size := town_house_size(sx, sy, tier, int(sh["district"].call(int(cl["x"]), int(cl["y"]))), li * 4 + oi)
				var place = town_spot_try(sh, out, px, py, bx, by, size["hw"], size["hh"], int(sh["plaza_r"]), false)
				if place != null:
					var sl2 := {"x": place["x"], "y": place["y"], "hw": size["hw"], "hh": size["hh"]}
					sl2["door"] = town_pick_door(sh, out.size(), sl2, px, py)
					sl2["dist"] = int(sh["district"].call(int(sl2["x"]) - px, int(sl2["y"]) - py))
					out.append(sl2)
					placed = true
	var fill := 0
	while fill < 420 and town_plain_count(out) < want:
		var ang := WorldGen.thash(sx, sy, 55, fill) * PI * 2.0
		var lr := town_radius_at(sh["rads"], int(round(cos(ang))), int(round(sin(ang))))
		var fr_lo := 0.24 + 0.1 * WorldGen.thash(sx, sy, 58, fill)
		var fr := fr_lo + (0.97 - fr_lo) * WorldGen.thash(sx, sy, 56, fill)
		var bx := px + int(round(cos(ang) * lr * fr))
		var by := py + int(round(sin(ang) * lr * fr))
		var dist := int(sh["district"].call(bx - px, by - py))
		var size := town_house_size(sx, sy, tier, dist, fill)
		var spot2 = town_spot_try(sh, out, px, py, bx, by, size["hw"], size["hh"], int(sh["plaza_r"]), false)
		for nd in range(10):
			if spot2 != null:
				break
			var nsgn := -1.0
			if nd % 2 == 1:
				nsgn = 1.0
			var na: float = ang + nsgn * 0.31 * ceil(float(nd + 1) / 2.0)
			var nbx := px + int(round(cos(na) * lr * fr))
			var nby := py + int(round(sin(na) * lr * fr))
			spot2 = town_spot_try(sh, out, px, py, nbx, nby, size["hw"], size["hh"], int(sh["plaza_r"]), false)
		if spot2 != null:
			var sl3 := {"x": spot2["x"], "y": spot2["y"], "hw": size["hw"], "hh": size["hh"]}
			sl3["door"] = town_pick_door(sh, out.size(), sl3, px, py)
			sl3["dist"] = int(sh["district"].call(int(sl3["x"]) - px, int(sl3["y"]) - py))
			out.append(sl3)
		fill += 1

static func town_pick_door(sh: Dictionary, _hn: int, spot: Dictionary, px: int, py: int):
	var hw := int(spot["hw"])
	var hh := int(spot["hh"])
	var hcx := int(spot["x"])
	var hcy := int(spot["y"])
	var sx1 := -1
	if hcx < px:
		sx1 = 1
	var sy1 := -1
	if hcy < py:
		sy1 = 1
	var sides := []
	if abs(hcx - px) > abs(hcy - py):
		sides = [
			[hcx + hw * sx1, hcy],
			[hcx - hw * sx1, hcy],
			[hcx, hcy + hh * sy1],
			[hcx, hcy - hh * sy1],
		]
	else:
		sides = [
			[hcx, hcy + hh * sy1],
			[hcx, hcy - hh * sy1],
			[hcx + hw * sx1, hcy],
			[hcx - hw * sx1, hcy],
		]
	for si in range(sides.size()):
		var sdx: int = sides[si][0] - px
		var sdy: int = sides[si][1] - py
		var ok: bool = sh["roads"].has(str(sides[si][0]) + "," + str(sides[si][1]))
		if not ok:
			var oy := 1
			if sdy > 0:
				oy = -1
			var ox := 1
			if sdx > 0:
				ox = -1
			ok = sh["roads"].has(str(sides[si][0]) + "," + str(sides[si][1] + oy)) or sh["roads"].has(str(sides[si][0] + ox) + "," + str(sides[si][1]))
		if not ok and not sh["inside"].call(sdx, sdy):
			ok = true
		if ok:
			var door_wall := 0
			if sides[si][1] == hcy - hh:
				door_wall = 0
			elif sides[si][1] == hcy + hh:
				door_wall = 1
			elif sides[si][0] == hcx - hw:
				door_wall = 2
			else:
				door_wall = 3
			return {"x": sides[si][0], "y": sides[si][1], "wall": door_wall}
	return {"x": sides[0][0], "y": sides[0][1], "wall": 1}

static func town_spur_bfs(sh: Dictionary, spots: Array, px: int, py: int, sx: int, sy: int) -> Variant:
	var seen := {str(sx) + "," + str(sy): 1}
	var parent := {}
	var queue := [[sx, sy]]
	var found: Variant = null
	for qi in range(queue.size()):
		if found != null:
			break
		var cur: Array = queue[qi]
		for dirs in [[1, 0], [-1, 0], [0, 1], [0, -1]]:
			var nx: int = cur[0] + dirs[0]
			var ny: int = cur[1] + dirs[1]
			var nk := str(nx) + "," + str(ny)
			if seen.has(nk):
				continue
			seen[nk] = 1
			parent[nk] = cur
			if sh["roads"].has(nk):
				found = [nx, ny]
				break
			if abs(nx) <= int(sh["plaza_r"]) and abs(ny) <= int(sh["plaza_r"]):
				found = [nx, ny]
				break
			if not town_cell_open(spots, px, py, nx, ny, float(sh["r_max"])):
				continue
			queue.append([nx, ny])
	if found == null:
		return null
	var path := []
	var walk = found
	while walk != null and not (walk[0] == sx and walk[1] == sy):
		path.push_front({"x": walk[0], "y": walk[1]})
		walk = parent.get(str(walk[0]) + "," + str(walk[1]), null)
	path.push_front({"x": sx, "y": sy})
	return path

static func town_cell_open(spots: Array, px: int, py: int, cx: int, cy: int, r_max: float) -> bool:
	if sqrt(float(cx * cx + cy * cy)) > r_max * 1.06 + 2.0:
		return false
	for oy in range(-1, 2):
		for ox in range(-1, 2):
			if spot_hit(spots, cx + ox, cy + oy, px, py):
				return false
	return true

static func town_spur_stamp(sh: Dictionary, spots: Array, px: int, py: int, house_mode: bool) -> void:
	for sl in spots:
		if sl["kind"] == "stall":
			continue
		if house_mode and sl.has("kind"):
			continue
		if not house_mode and not sl.has("kind"):
			continue
		var start := town_bld_door_spot(sl, true)
		var sx: int = start["x"] - px
		var sy: int = start["y"] - py
		if sh["roads"].has(str(sx) + "," + str(sy)):
			continue
		var path = town_spur_bfs(sh, spots, px, py, sx, sy)
		if path != null:
			for pi in range(path.size()):
				var pc: Dictionary = path[pi]
				var dx2 := 0
				var dy2 := 0
				if pi > 0:
					dx2 = int(pc["x"]) - int(path[pi - 1]["x"])
					dy2 = int(pc["y"]) - int(path[pi - 1]["y"])
				if dx2 == 0 and dy2 == 0:
					if abs(int(pc["x"])) >= abs(int(pc["y"])):
						if int(pc["x"]) > 0:
							dx2 = -1
						else:
							dx2 = 1
					else:
						if int(pc["y"]) > 0:
							dy2 = -1
						else:
							dy2 = 1
				var perp := [-dy2, dx2]
				for k2 in range(-1, 2):
					var bx2: int = int(pc["x"]) + perp[0] * k2
					var by2: int = int(pc["y"]) + perp[1] * k2
					if spot_hit(spots, bx2, by2, px, py):
						continue
					sh["roads"][str(bx2) + "," + str(by2)] = 1
			continue
		var cx := sx
		var cy := sy
		var guard := 0
		while guard < 90:
			guard += 1
			if abs(cx) <= int(sh["plaza_r"]) and abs(cy) <= int(sh["plaza_r"]):
				break
			if sh["roads"].has(str(cx) + "," + str(cy)):
				break
			var dx3 := 0
			var dy3 := 0
			if abs(cx) >= abs(cy):
				if cx > 0:
					dx3 = -1
				else:
					dx3 = 1
			else:
				if cy > 0:
					dy3 = -1
				else:
					dy3 = 1
			var perp2 := [-dy3, dx3]
			for k3 in range(-1, 2):
				if not spot_hit(spots, cx + perp2[0] * k3, cy + perp2[1] * k3, px, py):
					sh["roads"][str(cx + perp2[0] * k3) + "," + str(cy + perp2[1] * k3)] = 1
			cx += dx3
			cy += dy3

static func town_bld_door_spot(sl: Dictionary, outside: bool) -> Dictionary:
	var bx := int(sl["x"])
	var by := int(sl["y"])
	if not sl.has("door") or sl["door"] == null:
		return {"x": bx, "y": by + int(sl["hh"]) + 1}
	if not outside:
		return {"x": int(sl["door"]["x"]), "y": int(sl["door"]["y"])}
	var ox: int = int(sl["door"]["x"]) - bx
	var oy: int = int(sl["door"]["y"]) - by
	var wx := 0
	if ox != 0:
		@warning_ignore("integer_division")
		wx = ox / absi(ox)
	var wy := 0
	if oy != 0:
		@warning_ignore("integer_division")
		wy = oy / absi(oy)
	return {"x": int(sl["door"]["x"]) + wx, "y": int(sl["door"]["y"]) + wy}

static func stamp_set(chunk: Dictionary, wx: int, wy: int, ch: String) -> void:
	WorldStore.set_chunk_tile(chunk, wx, wy, ch)

static func local_ch(chunk: Dictionary, wx: int, wy: int) -> Variant:
	var lx: int = wx - chunk["cx"] * DATA.CS
	var ly: int = wy - chunk["cy"] * DATA.CS
	if lx < 0 or ly < 0 or lx >= DATA.CS or ly >= DATA.CS:
		return null
	return chunk["t"][ly * DATA.CS + lx]

static func house_window_tile(sx: int, sy: int, hn: int, hw: int, hh: int, fx: int, fy: int, door_wall: int, win_p: float) -> bool:
	var at_corner_x: bool = absi(fx) == hw
	var at_corner_y: bool = absi(fy) == hh
	if at_corner_x and at_corner_y:
		return false
	var n1 := -1
	var n2 := -1
	var o1 := 0
	var o2 := 0
	if fy == -hh or fy == hh:
		if fy == -hh:
			n1 = 0
		else:
			n1 = 1
		o1 = fx
	if fx == -hw or fx == hw:
		if fx == -hw:
			n2 = 2
		else:
			n2 = 3
		o2 = fy
	if n1 >= 0 and wall_window(n1, o1, hw, door_wall, sx, sy, hn, win_p):
		return true
	if n2 >= 0 and wall_window(n2, o2, hh, door_wall, sx, sy, hn, win_p):
		return true
	return false

static func wall_window(wall_id: int, off: int, half: int, door_wall: int, sx: int, sy: int, hn: int, win_p: float) -> bool:
	if wall_id == door_wall:
		if half >= 2 and (off == 2 or off == -2):
			return true
		return false
	var pv := WorldGen.thash(sx, sy, 59, hn * 4 + wall_id)
	if pv > win_p:
		return false
	var pat := int(WorldGen.thash(sx, sy, 60, hn * 4 + wall_id) * 3.0)
	if pat == 0:
		return off == half or off == -half
	if pat == 1:
		return off == 1 or off == -1
	if half >= 3:
		return off == half - 1 or off == -(half - 1)
	return off == 1 or off == -1

static func stamp_town_house(chunk: Dictionary, sx: int, sy: int, px: int, py: int, sh: Dictionary, sl: Dictionary, hn: int) -> void:
	var hcx := int(sl["x"])
	var hcy := int(sl["y"])
	var hw := int(sl["hw"])
	var hh := int(sl["hh"])
	var dist: int = 0
	if sl.has("dist"):
		dist = sl["dist"]
	else:
		dist = int(sh["district"].call(hcx - px, hcy - py))
	var win_p: float = TOWN_DIST_WIN[dist]
	var wall_ch := "H"
	if dist == 0:
		wall_ch = "b"
	var door: Variant = sl.get("door", null)
	var door_x: int = hcx
	var door_y: int = hcy + hh
	var door_wall: int = 1
	if door != null:
		door_x = int(door["x"])
		door_y = int(door["y"])
		door_wall = int(door["wall"])
	for fy in range(-hh, hh + 1):
		for fx in range(-hw, hw + 1):
			var is_wall := fy == -hh or fy == hh or fx == -hw or fx == hw
			var chh := "F"
			if is_wall:
				chh = wall_ch
				if house_window_tile(sx, sy, hn, hw, hh, fx, fy, door_wall, win_p):
					chh = "V"
			stamp_set(chunk, hcx + fx, hcy + fy, chh)
	if door == null:
		return
	stamp_set(chunk, door_x, door_y, "D")
	stamp_set(chunk, hcx - hw + 1, hcy - hh + 1, "u")
	stamp_set(chunk, hcx + hw - 1, hcy + hh - 1, "E")
	if hw >= 2 and hh >= 2:
		stamp_set(chunk, hcx + hw - 1, hcy - hh + 1, "u")
	var own_chunk: bool = WorldStore.chunk_of_x(hcx) == int(chunk["cx"]) and WorldStore.chunk_of_x(hcy) == int(chunk["cy"])
	if own_chunk and WorldGen.thash(sx, sy, 48, hn) < 0.4:
		STATE.rng.with_rng(STATE.state["seed_text"] + "home" + str(sx) + "_" + str(sy) + "_" + str(hn), func():
			if STATE.rng.chance(0.5):
				WORLD.world["ground"].append({"kind": "gold", "x": hcx - hw + 1, "y": hcy - hh + 1, "n": STATE.rng.roll(3, 9)})
			else:
				WORLD.world["ground"].append({"kind": "item", "x": hcx - hw + 1, "y": hcy - hh + 1, "it": Items.gen_item(STATE.rng.roll(1, 2), "use")})
		)
	if own_chunk and WorldGen.thash(sx, sy, 49, hn) < 0.65:
		STATE.rng.with_rng(STATE.state["seed_text"] + "pantry" + str(sx) + "_" + str(sy) + "_" + str(hn), func():
			WORLD.world["ground"].append({"kind": "item", "x": hcx - hw + 1, "y": hcy - hh + 1, "it": Items.gen_food_item(STATE.rng.pick(["g", "f", "m"]))})
			if STATE.rng.chance(0.5):
				WORLD.world["ground"].append({"kind": "item", "x": hcx, "y": hcy, "it": Items.gen_item(1, "use")})
		)

static func stamp_town_special(chunk: Dictionary, sx: int, sy: int, _px: int, _py: int, _sh: Dictionary, sl: Dictionary, hn: int) -> void:
	var hcx := int(sl["x"])
	var hcy := int(sl["y"])
	var hw := int(sl["hw"])
	var hh := int(sl["hh"])
	var door: Variant = sl.get("door", null)
	var win_p := 0.4
	if sl["kind"] == "stall":
		stamp_set(chunk, hcx - 1, hcy, "L")
		stamp_set(chunk, hcx + 1, hcy, "L")
		stamp_set(chunk, hcx, hcy, "F")
		return
	if sl["kind"] == "magic_tower":
		for ty in range(-3, 4):
			for tx in range(-3, 4):
				var d2 := tx * tx + ty * ty
				if d2 > 9:
					continue
				var tch := "F"
				if d2 > 7:
					tch = "b"
				stamp_set(chunk, hcx + tx, hcy + ty, tch)
		stamp_set(chunk, hcx, hcy, "u")
		stamp_set(chunk, hcx, hcy + 3, "D")
		return
	var wall_ch := "b"
	if sl["kind"] in ["hall", "inn", "smith", "shop", "school", "barracks"]:
		wall_ch = "H"
	var props := []
	if sl["kind"] == "hall":
		props.append([0, -1, "u"])
	if sl["kind"] == "manor":
		props.append([0, 0, "u"])
		props.append([-hw + 1, -hh + 1, "E"])
		props.append([hw - 1, hh - 1, "E"])
		props.append([0, hh - 1, "W"])
	if sl["kind"] == "smith":
		props.append([0, 0, "u"])
		props.append([hw - 1, hh - 1, "c"])
	if sl["kind"] == "shop":
		props.append([-hw + 1, -hh + 1, "u"])
		props.append([0, -hh + 1, "u"])
		props.append([hw - 1, -hh + 1, "u"])
	if sl["kind"] == "inn":
		props.append([-hw + 1, -hh + 1, "E"])
		props.append([hw - 1, -hh + 1, "E"])
		props.append([0, 0, "u"])
		if hw >= 3:
			props.append([-hw + 1, hh - 1, "E"])
	if sl["kind"] == "prison":
		for py2 in range(-hh + 1, hh):
			if py2 == 0:
				continue
			stamp_set(chunk, hcx, hcy + py2, "L")
		props.append([-1, -hh + 1, "u"])
		props.append([1, hh - 1, "u"])
	if sl["kind"] == "barracks":
		props.append([-hw + 1, -hh + 1, "E"])
		props.append([0, -hh + 1, "E"])
		props.append([hw - 1, -hh + 1, "E"])
		props.append([0, hh - 1, "u"])
	if sl["kind"] == "library":
		for lx2 in range(-hw + 1, hw, 2):
			props.append([lx2, -1, "u"])
			props.append([lx2, 1, "u"])
	if sl["kind"] == "temple":
		props.append([0, -hh + 1, "c"])
		props.append([0, hh - 1, "W"])
		for bx2 in range(-hw + 1, hw, 2):
			props.append([bx2, -1, "u"])
	if sl["kind"] == "school":
		for sx2 in range(-hw + 1, hw, 2):
			props.append([sx2, -1, "u"])
			props.append([sx2, 1, "u"])
	if sl["kind"] == "castle":
		var iw := hw - 2
		var ih := hh - 2
		if iw >= 1 and ih >= 1:
			for ky in range(-ih, ih + 1):
				for kx in range(-iw, iw + 1):
					var kw: bool = absi(kx) == iw or absi(ky) == ih
					if not kw:
						continue
					stamp_set(chunk, hcx + kx, hcy + ky, "b")
			stamp_set(chunk, hcx, hcy + ih, "D")
		props.append([0, -ih + 1, "u"])
		props.append([-iw + 1, ih - 1, "E"])
		props.append([iw - 1, ih - 1, "E"])
	for fy in range(-hh, hh + 1):
		for fx in range(-hw, hw + 1):
			var is_wall := fy == -hh or fy == hh or fx == -hw or fx == hw
			var chh := "F"
			if is_wall:
				chh = wall_ch
				var dwall := -1
				if door != null:
					dwall = int(door["wall"])
				if house_window_tile(sx, sy, hn, hw, hh, fx, fy, dwall, win_p):
					chh = "V"
			stamp_set(chunk, hcx + fx, hcy + fy, chh)
	if door != null:
		stamp_set(chunk, int(door["x"]), int(door["y"]), "D")
	for pr in props:
		stamp_set(chunk, hcx + int(pr[0]), hcy + int(pr[1]), pr[2])
	var own_chunk: bool = WorldStore.chunk_of_x(hcx) == int(chunk["cx"]) and WorldStore.chunk_of_x(hcy) == int(chunk["cy"])
	if own_chunk and sl["kind"] in ["smith", "shop", "library"]:
		STATE.rng.with_rng(STATE.state["seed_text"] + "spec" + str(sx) + "_" + str(sy) + "_" + str(hn), func():
			WORLD.world["ground"].append({"kind": "item", "x": hcx, "y": hcy - 1, "it": Items.gen_item(STATE.rng.roll(1, 2), STATE.rng.pick(["use", "trinket"]))})
		)

static func town_stamp_extras(chunk: Dictionary, sh: Dictionary, px: int, py: int) -> void:
	var KEEP_CH := "RvowAMKbOHLDP"
	if sh["block_pond"] != null:
		for pk in sh["block_pond"]["cells"].keys():
			var pp: PackedStringArray = pk.split(",")
			var wx2: int = px + int(pp[0])
			var wy2: int = py + int(pp[1])
			var ch2 = local_ch(chunk, wx2, wy2)
			if ch2 == null or KEEP_CH.find(ch2) >= 0:
				continue
			stamp_set(chunk, wx2, wy2, "w")
	for tmp_f in town_fields_plan(sh):
		var w2: int = tmp_f["w"]
		var h2: int = tmp_f["h"]
		if tmp_f["rot"]:
			w2 = tmp_f["h"]
			h2 = tmp_f["w"]
		for j2 in range(h2):
			for i2 in range(w2):
				var wx3: int = px + int(tmp_f["x"]) + i2
				var wy3: int = py + int(tmp_f["y"]) + j2
				var cur = local_ch(chunk, wx3, wy3)
				if cur == null or KEEP_CH.find(cur) >= 0 or cur == "u":
					continue
				if sh["inside"].call(int(tmp_f["x"]) + i2, int(tmp_f["y"]) + j2):
					continue
				var crop := "g"
				if j2 % 2 == 0:
					if float(tmp_f["crop"]) < 0.55:
						crop = "F"
					else:
						crop = "t"
				elif float(tmp_f["crop"]) < 0.55:
					crop = "s"
				stamp_set(chunk, wx3, wy3, crop)
	var gy = town_graveyard_plan(sh)
	if gy != null:
		for gj in range(int(gy["h"])):
			for gi2 in range(int(gy["w"])):
				var gx2: int = px + int(gy["x"]) + gi2
				var gy2: int = py + int(gy["y"]) + gj
				var cur2 = local_ch(chunk, gx2, gy2)
				if cur2 == null or KEEP_CH.find(cur2) >= 0 or cur2 == "u":
					continue
				if sh["inside"].call(int(gy["x"]) + gi2, int(gy["y"]) + gj):
					continue
				stamp_set(chunk, gx2, gy2, "r")
	for e2 in sh["exits"]:
		var perp := [-int(e2[1]), int(e2[0])]
		var gate_d: Variant = null
		for s3 in range(1, int(sh["r_max"]) + 4):
			if not sh["inside"].call(int(e2[0]) * s3, int(e2[1]) * s3):
				gate_d = s3 - 1
				break
		if gate_d == null or gate_d < 3:
			continue
		for k2 in [2, -2]:
			for out in range(2):
				var tx: int = px + int(e2[0]) * (gate_d + out) + perp[0] * k2
				var ty: int = py + int(e2[1]) * (gate_d + out) + perp[1] * k2
				var cur3 = local_ch(chunk, tx, ty)
				if cur3 == null or cur3 == "R" or cur3 == "v" or cur3 == "w":
					continue
				stamp_set(chunk, tx, ty, "b")

static func stamp_town(chunk: Dictionary, sx: int, sy: int, reg: Dictionary) -> void:
	var p := town_pos(sx, sy)
	var px := int(p["x"])
	var py := int(p["y"])
	var sh := town_shape(sx, sy)
	var tier: int = sh["tier"]
	var rr := int(ceil(float(sh["r_max"]))) + 2
	for dy in range(-rr, rr + 1):
		for dx in range(-rr, rr + 1):
			if not sh["inside"].call(dx, dy):
				continue
			var rk := str(dx) + "," + str(dy)
			var ch: String = TOWN_DIST_GROUND[int(sh["district"].call(dx, dy))]
			var pd := maxi(absi(dx), absi(dy))
			if pd <= int(sh["plaza_r"]):
				ch = "F"
			if sh["roads"].has(rk):
				ch = "R"
			elif pd > int(sh["plaza_r"]) + 1:
				var out_n := 0
				if not sh["inside"].call(dx - 1, dy):
					out_n += 1
				if not sh["inside"].call(dx + 1, dy):
					out_n += 1
				if not sh["inside"].call(dx, dy - 1):
					out_n += 1
				if not sh["inside"].call(dx, dy + 1):
					out_n += 1
				var near_road: bool = sh["roads"].has(str(dx - 1) + "," + str(dy)) or sh["roads"].has(str(dx + 1) + "," + str(dy)) or sh["roads"].has(str(dx) + "," + str(dy - 1)) or sh["roads"].has(str(dx) + "," + str(dy + 1))
				if out_n >= 2 or near_road:
					ch = "b"
				elif out_n == 1:
					if tier >= 2:
						ch = "b"
					else:
						ch = "H"
				else:
					var d_here := int(sh["district"].call(dx, dy))
					var d_min := d_here
					if sh["inside"].call(dx - 1, dy):
						d_min = mini(d_min, int(sh["district"].call(dx - 1, dy)))
					if sh["inside"].call(dx + 1, dy):
						d_min = mini(d_min, int(sh["district"].call(dx + 1, dy)))
					if sh["inside"].call(dx, dy - 1):
						d_min = mini(d_min, int(sh["district"].call(dx, dy - 1)))
					if sh["inside"].call(dx, dy + 1):
						d_min = mini(d_min, int(sh["district"].call(dx, dy + 1)))
					if d_min < d_here:
						ch = "b"
					elif d_here >= 1 and WorldGen.cell_hash(px + dx, py + dy, 113) < 0.13:
						ch = "g"
			stamp_set(chunk, px + dx, py + dy, ch)
	var well_dx := 1
	if WorldGen.thash(sx, sy, 41, 1) < 0.5:
		well_dx = -1
	var well_spots := [[well_dx, 0], [0, well_dx], [well_dx, well_dx], [-well_dx, -well_dx], [2, 1], [-2, 1], [1, -2], [-1, -2]]
	for wsp in well_spots:
		if not sh["roads"].has(str(wsp[0]) + "," + str(wsp[1])):
			stamp_set(chunk, px + wsp[0], py + wsp[1], "W")
			break
	if tier >= 1:
		var b2 := int(sh["plaza_r"]) - 1
		stamp_set(chunk, px - b2, py - b2, "c")
		stamp_set(chunk, px + b2, py - b2, "c")
		stamp_set(chunk, px - b2, py + b2, "c")
		stamp_set(chunk, px + b2, py + b2, "c")
	var spots: Array = sh["spots"]
	for hn in range(spots.size()):
		var sl: Dictionary = spots[hn]
		if sl.has("kind"):
			stamp_town_special(chunk, sx, sy, px, py, sh, sl, hn)
		else:
			stamp_town_house(chunk, sx, sy, px, py, sh, sl, hn)
	town_stamp_extras(chunk, sh, px, py)
	for slot in town_npc_slots(reg):
		if slot["kind"] == "spec":
			continue
		if WorldStore.chunk_of_x(int(slot["x"])) != int(chunk["cx"]) or WorldStore.chunk_of_x(int(slot["y"])) != int(chunk["cy"]):
			continue
		if npc_by_tn(slot["tn"]) != null or WORLD.npc_at(int(slot["x"]), int(slot["y"])) != null:
			continue
		if slot["kind"] == "villager" and not WORLD.passable(int(slot["x"]), int(slot["y"])):
			continue
		WORLD.add_npc(town_npc_make(reg, slot))

static func chunk_towns(chunk: Dictionary) -> void:
	var s0 := WorldStore.chunk_of_x(int(chunk["cx"]) * DATA.CS) - 1
	var s1 := WorldStore.chunk_of_x(int(chunk["cx"]) * DATA.CS + DATA.CS - 1) + 1
	var t0 := WorldStore.chunk_of_x(int(chunk["cy"]) * DATA.CS) - 1
	var t1 := WorldStore.chunk_of_x(int(chunk["cy"]) * DATA.CS + DATA.CS - 1) + 1
	for sy in range(t0, t1 + 1):
		for sx in range(s0, s1 + 1):
			if not has_town(sx, sy):
				continue
			var p := town_pos(sx, sy)
			var sh1 := town_shape(sx, sy)
			var marg := int(ceil(float(sh1["r_max"]))) + 3
			if int(p["x"]) + marg < int(chunk["cx"]) * DATA.CS or int(p["x"]) - marg >= int(chunk["cx"]) * DATA.CS + DATA.CS:
				continue
			if int(p["y"]) + marg < int(chunk["cy"]) * DATA.CS or int(p["y"]) - marg >= int(chunk["cy"]) * DATA.CS + DATA.CS:
				continue
			var reg: Variant = null
			for t in WORLD.world["towns"]:
				if int(t["sx"]) == sx and int(t["sy"]) == sy:
					reg = t
					break
			if reg == null:
				var tier := int(sh1["tier"])
				var nm := town_name_for(sx, sy, tier)
				reg = {
					"sx": sx, "sy": sy, "x": int(p["x"]), "y": int(p["y"]),
					"name": nm, "tier": tier, "label": TOWN_TIERS[tier]["label"],
					"r": round(float(sh1["r_max"]) * 10.0) / 10.0, "area": int(sh1["area"]),
					"beds": town_beds(sh1, tier),
				}
				WORLD.world["towns"].append(reg)
				place_town_npcs(reg)
			stamp_town(chunk, sx, sy, reg)

static func town_beds(sh: Dictionary, tier: int) -> int:
	var beds := 0
	for sl in sh["spots"]:
		if not sl.has("kind"):
			beds += 2
		elif sl["kind"] == "inn" or sl["kind"] == "barracks":
			beds += 3
		elif sl["kind"] == "castle":
			beds += 4
		elif sl["kind"] == "manor":
			beds += 2
	return beds + tier * 4

static func town_name_for(sx: int, sy: int, tier: int) -> String:
	var nm: String = names_pool()[int(WorldGen.cell_hash(sx, sy, 74) * names_pool().size()) % names_pool().size()]
	for t in WORLD.world["towns"]:
		if t["name"] == nm:
			nm += " " + STATE.rng.pick(["Gate", "Cross", "Hollow", "Rise", "Ford", "End"])
			break
	if tier >= 2:
		var pre := ["Grand", "Great", "High", "Old"]
		nm = pre[int(WorldGen.cell_hash(sx, sy, 76) * pre.size()) % pre.size()] + " " + nm
	return nm

static func names_pool() -> Array:
	return DATA.names["towns"]

static func npc_by_tn(tn: String) -> Variant:
	for n in WORLD.world["npcs"]:
		if n.get("tn", "") == tn:
			return n
	return null

static func gate_spot(px: int, py: int, line: Dictionary, last_i: int, extra: int) -> Dictionary:
	var dir: Array = line["dir"]
	var base: Dictionary = line["cells"][last_i]
	return {"x": px + int(base["x"]) + int(dir[0]) * extra, "y": py + int(base["y"]) + int(dir[1]) * extra}

static func roll_off(sx: int, sy: int, idx: int, salt: int) -> int:
	return int(round(WorldGen.thash(sx, sy, 54, salt * 8 + idx) * 6.0)) - 3

static func town_role_bld(role: String, by_kind: Dictionary) -> Variant:
	var want := ""
	if role == "smith":
		want = "smith"
	if role == "librarian":
		want = "library"
	if role == "priest":
		want = "temple"
	if role == "teacher":
		want = "school"
	if role in ["king", "queen", "maid"]:
		want = "castle"
	if role == "captain":
		want = "barracks"
	if role == "elder":
		want = "hall"
	if role == "merch":
		want = "shop"
	if role == "heal":
		want = "inn"
	if want == "" or not by_kind.has(want):
		return null
	return by_kind[want][0]

static func town_npc_slots(reg: Dictionary) -> Array:
	var sx: int = reg["sx"]
	var sy: int = reg["sy"]
	var px: int = reg["x"]
	var py: int = reg["y"]
	var sh := town_shape(sx, sy)
	var tier: int = sh["tier"]
	var out := []
	var by_kind := {}
	for sl in sh["spots"]:
		if not sl.has("kind"):
			continue
		if not by_kind.has(sl["kind"]):
			by_kind[sl["kind"]] = []
		by_kind[sl["kind"]].append(sl)
	for idx in range(TOWN_SPEC_ROLES[tier].size()):
		var role: String = TOWN_SPEC_ROLES[tier][idx]
		var bld = town_role_bld(role, by_kind)
		var pos: Variant = null
		if bld != null:
			pos = town_bld_door_spot(bld, not (role == "king" or role == "queen" or role == "maid"))
		if pos == null:
			pos = {"x": px + roll_off(sx, sy, idx, 5), "y": py + roll_off(sx, sy, idx, 11)}
		var anchor_r := 0
		if role == "king" or role == "queen":
			anchor_r = 2
		elif role == "maid":
			anchor_r = 3
		out.append({
			"tn": str(sx) + "_" + str(sy) + "_s" + str(idx),
			"kind": "spec", "role": role, "x": pos["x"], "y": pos["y"],
			"anchor_r": anchor_r,
		})
	var guard_n: int = TOWN_TIERS[tier]["guards"]
	var lines: Array = sh["road_lines"]
	for gi in range(guard_n):
		var line: Dictionary = lines[gi % lines.size()]
		var cells: Array = line["cells"]
		if cells.is_empty():
			continue
		var mid_i := int(cells.size() / 2.0)
		var last_i := cells.size() - 1
		var q3_i := int((mid_i + last_i) / 2.0)
		var mode := gi % 4
		var patrol := []
		if mode == 0:
			patrol = [cells[mid_i], cells[last_i]]
		elif mode == 1:
			patrol = [cells[q3_i], cells[last_i], cells[mid_i]]
		elif mode == 2:
			patrol = [cells[last_i], gate_spot(px, py, line, last_i, 3), gate_spot(px, py, line, last_i, 6)]
		else:
			patrol = [cells[q3_i], gate_spot(px, py, line, last_i, 2), cells[mid_i]]
		var wp := []
		for cl in patrol:
			wp.append({"x": px + int(cl["x"]), "y": py + int(cl["y"])})
		var shift := "day"
		if gi % 3 == 2:
			shift = "night"
		out.append({
			"tn": str(sx) + "_" + str(sy) + "_g" + str(gi),
			"kind": "guard", "role": "guard",
			"x": wp[gi % wp.size()]["x"], "y": wp[gi % wp.size()]["y"],
			"patrol": wp, "shift": shift,
		})
	var vcount: int = TOWN_TIERS[tier]["folks"]
	for vi in range(vcount):
		var ang := WorldGen.thash(sx, sy, 52, vi) * PI * 2.0
		var vfr := 0.4 + 0.55 * WorldGen.thash(sx, sy, 53, vi)
		var vr := float(sh["r_max"]) * vfr
		var vx := px + int(round(cos(ang) * vr))
		var vy := py + int(round(sin(ang) * vr))
		if not sh["inside"].call(vx - px, vy - py):
			continue
		out.append({"tn": str(sx) + "_" + str(sy) + "_v" + str(vi), "kind": "villager", "role": "traveler", "x": vx, "y": vy})
	return out

static func town_npc_make(reg: Dictionary, slot: Dictionary) -> Variant:
	var n
	if slot["kind"] == "spec":
		n = Ents.gen_npc(slot["role"], int(slot["x"]), int(slot["y"]))
		n["anchor"] = {"x": slot["x"], "y": slot["y"]}
		n["wander"] = 1
		n["spec"] = 1
		if int(slot.get("anchor_r", 0)) > 0:
			n["anchor_r"] = int(slot["anchor_r"])
	elif slot["kind"] == "guard":
		n = Ents.gen_npc("guard", int(slot["x"]), int(slot["y"]))
		n["wander"] = 1
		n["anchor"] = {"x": slot["x"], "y": slot["y"]}
		n["patrol"] = slot["patrol"]
		n["shift"] = slot["shift"]
		n["pat_i"] = 0
		n["anchor_r"] = 14
	else:
		n = Ents.gen_npc_wander(slot["role"], int(slot["x"]), int(slot["y"]))
		if slot["kind"] == "villager":
			n["fac"] = "town"
			var hspot = town_house_claim(reg, n)
			if hspot != null:
				n["house"] = {"x": int(hspot["x"]), "y": int(hspot["y"]), "hw": int(hspot["hw"]), "hh": int(hspot["hh"])}
				n["anchor"] = {"x": int(hspot["x"]), "y": int(hspot["y"])}
				n["anchor_r"] = 9
	n["tn"] = slot["tn"]
	return n

static func town_house_claim(reg: Dictionary, n: Dictionary) -> Variant:
	var spots: Array = town_shape(int(reg["sx"]), int(reg["sy"]))["spots"]
	var houses := []
	for sl in spots:
		if not sl.has("kind"):
			houses.append(sl)
	if houses.is_empty():
		return null
	var claims: Dictionary = STATE.state.get("house_claims", {})
	var prefix := str(reg["sx"]) + "_" + str(reg["sy"]) + "_"
	var own_key := ""
	for hk in claims.keys():
		if own_key != "" or hk.find(prefix) != 0:
			continue
		var rec: Variant = claims[hk]
		if rec != null and n.get("tn", "") != "" and rec.get("tn", "") == n["tn"]:
			own_key = hk
	if own_key != "":
		var bits := own_key.substr(prefix.length()).split(",")
		var own_x := int(bits[0])
		var own_y := int(bits[1])
		for sl in houses:
			if int(sl["x"]) == own_x and int(sl["y"]) == own_y:
				claims[own_key] = {"id": n["id"], "tn": n.get("tn", "")}
				return sl
	var taken := {}
	for hk in claims.keys():
		if hk.find(prefix) != 0:
			continue
		var rec: Variant = claims[hk]
		if rec != null and rec.has("id") and int(rec["id"]) != int(n["id"]) and rec.get("tn", "") != n.get("tn", "") and npc_by_tn(rec["tn"]) != null:
			taken[hk.substr(prefix.length())] = 1
	var free := []
	for sl in houses:
		if not taken.has(str(sl["x"]) + "," + str(sl["y"])):
			free.append(sl)
	var pick_from: Array = houses
	if free.size() > 0:
		pick_from = free
	var sl2 = pick_from[Rng.hash_str("hs" + str(n["id"])) % pick_from.size()]
	claims[prefix + str(sl2["x"]) + "," + str(sl2["y"])] = {"id": n["id"], "tn": n.get("tn", "")}
	return sl2

static func place_town_npcs(reg: Dictionary) -> void:
	for slot in town_npc_slots(reg):
		if slot["kind"] != "spec":
			continue
		if npc_by_tn(slot["tn"]) != null:
			continue
		WORLD.add_npc(town_npc_make(reg, slot))

static func orchard_tree_at(wx: int, wy: int) -> bool:
	if WORLD.world == null:
		return false
	for reg in WORLD.world["towns"]:
		var dv := Rng.dist(int(reg["x"]), int(reg["y"]), wx, wy)
		if dv < int(reg.get("r", DATA.TOWN_R)) + 2 or dv > int(reg.get("r", DATA.TOWN_R)) + 11:
			continue
		var ang := atan2(float(wy - int(reg["y"])), float(wx - int(reg["x"])))
		var base := WorldGen.thash(int(reg["sx"]), int(reg["sy"]), 111, 4) * PI * 2.0
		var diff: float = abs(fposmod(ang - base + PI * 3.0, PI * 2.0) - PI)
		if diff > 0.42:
			continue
		if int(fposmod(float(wx), 2.0)) != 0:
			return false
		if int(fposmod(float(wy), 3.0)) != 0:
			return false
		return WorldGen.cell_hash(wx, wy, 112) < 0.8
	return false

static func town_fields_plan(sh: Dictionary) -> Array:
	var out := []
	var exits: Array = sh["exits"]
	if exits.is_empty():
		return out
	var n_fields := 2 + int(WorldGen.thash(sh["sx"], sh["sy"], 71, 3) * 4.0)
	for fi in range(n_fields):
		var e2: Array = exits[fi % exits.size()]
		var ang := atan2(float(e2[1]), float(e2[0])) + (WorldGen.thash(sh["sx"], sh["sy"], 72, fi) - 0.5) * 1.1
		var dist_f := float(sh["r_max"]) + 4.0 + WorldGen.thash(sh["sx"], sh["sy"], 73, fi) * 10.0
		out.append({
			"x": int(round(cos(ang) * dist_f)), "y": int(round(sin(ang) * dist_f)),
			"w": 3 + int(WorldGen.thash(sh["sx"], sh["sy"], 74, fi) * 4.0),
			"h": 2 + int(WorldGen.thash(sh["sx"], sh["sy"], 75, fi) * 3.0),
			"crop": WorldGen.thash(sh["sx"], sh["sy"], 76, fi),
			"rot": WorldGen.thash(sh["sx"], sh["sy"], 77, fi) < 0.5,
		})
	return out

static func town_graveyard_plan(sh: Dictionary) -> Variant:
	if int(sh["tier"]) < 1:
		return null
	var ang := WorldGen.thash(sh["sx"], sh["sy"], 81, 5) * PI * 2.0
	var dist_g := float(sh["r_max"]) + 3.0 + WorldGen.thash(sh["sx"], sh["sy"], 82, 5) * 6.0
	return {
		"x": int(round(cos(ang) * dist_g)), "y": int(round(sin(ang) * dist_g)),
		"w": 4 + int(WorldGen.thash(sh["sx"], sh["sy"], 83, 5) * 2.0), "h": 3,
	}

static func town_pond_plan(sh: Dictionary) -> Variant:
	if int(sh["tier"]) < 1:
		return null
	var ang := WorldGen.thash(sh["sx"], sh["sy"], 85, 6) * PI * 2.0
	var rad := float(sh["r_max"]) * (0.5 + 0.22 * WorldGen.thash(sh["sx"], sh["sy"], 86, 6))
	var cx2 := int(round(cos(ang) * rad))
	var cy2 := int(round(sin(ang) * rad))
	var w2 := 2 + int(WorldGen.thash(sh["sx"], sh["sy"], 87, 6) * 2.0)
	var cells := {}
	for j2 in range(2):
		for i2 in range(w2):
			cells[str(cx2 + i2) + "," + str(cy2 + j2)] = 1
	return {"cx": cx2, "cy": cy2, "w": w2, "h": 2, "cells": cells}
