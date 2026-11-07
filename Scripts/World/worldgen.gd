class_name WorldGen
extends RefCounted

# Port of gen.js terrain + world.js chunk generation.
# Deterministic: every tile is a pure function of (wx, wy, salt, seed_base).

const REGION_GRID: int = 1536
const REGION_CHANCE: float = 0.82
const REGION_WOBBLE: int = 320
const BIO_CELL: int = 48
const BIO_EDGE: float = 0.34
const REGION_NAME_A: Array = ["Vael", "Korr", "Ash", "Bryn", "Hal", "Mor", "Thal", "Dun", "Eld", "Rav", "Ost", "Fen", "Gal", "Wyn", "Sar", "Umb"]
const REGION_NAME_B: Array = ["moor", "wick", "reach", "fell", "mere", "gard", "holm", "vale", "crest", "mark", "wood", "stead", "cliff", "run", "shade", "march"]

static var base_seed: int = 0

static var cont_cell_cache: Dictionary = {}
static var region_cache: Dictionary = {}
static var sec_terrain_cache: Dictionary = {}
static var bio_cell_cache: Dictionary = {}
static var biome_table_cache: Dictionary = {}
static var town_ok_cache: Dictionary = {}

static func set_base_seed(h: int) -> void:
	base_seed = h

static func reset_caches() -> void:
	cont_cell_cache = {}
	region_cache = {}
	sec_terrain_cache = {}
	bio_cell_cache = {}
	biome_table_cache = {}
	town_ok_cache = {}

static func cell_hash(wx: int, wy: int, salt: int) -> float:
	var n: int = (wx * 374761393 + wy * 668265263 + (salt & 0xFFFFFFFF) * 144269 + base_seed) & 0xFFFFFFFF
	n = Rng.imul32(n ^ (n >> 13), 1274126177)
	return float((n ^ (n >> 16)) & 0xFFFFFFFF) / 4294967296.0

static func thash(sx: int, sy: int, salt: int, idx: int) -> float:
	return cell_hash(sx * 61 + idx * 7, sy * 83 + idx * 13, salt * 31 + idx)

static func v_noise(wx: float, wy: float, sc: float, salt: int) -> float:
	var fx := wx / sc
	var fy := wy / sc
	var x0 := int(floor(fx))
	var y0 := int(floor(fy))
	var tx := fx - float(x0)
	var ty := fy - float(y0)
	var sx := tx * tx * (3.0 - 2.0 * tx)
	var sy := ty * ty * (3.0 - 2.0 * ty)
	var v00 := cell_hash(x0, y0, salt)
	var v10 := cell_hash(x0 + 1, y0, salt)
	var v01 := cell_hash(x0, y0 + 1, salt)
	var v11 := cell_hash(x0 + 1, y0 + 1, salt)
	return v00 + (v10 - v00) * sx + (v01 - v00) * sy + (v00 - v10 - v01 + v11) * sx * sy

static func sstep(val: float, lo: float, hi: float) -> float:
	var clamped := clampf((val - lo) / (hi - lo), 0.0, 1.0)
	return clamped * clamped * (3.0 - 2.0 * clamped)

static func ramp_up(val: float, lo: float, hi: float) -> float:
	return sstep(val, lo, hi)

static func ramp_dn(val: float, lo: float, hi: float) -> float:
	return 1.0 - sstep(val, lo, hi)

# ---- Climate & elevation ----

static func temp_at(wx: int, wy: int) -> float:
	return v_noise(float(wx), float(wy), 84.0, 73) * 0.46 + v_noise(float(wx), float(wy), 42.0, 74) * 0.3 + v_noise(float(wx), float(wy), 168.0, 75) * 0.24

static func temp_mul(ch: String, t: float) -> float:
	var dt: float = abs(t - 0.5)
	if ch == "n":
		return 0.35 + 1.9 * ramp_dn(t, 0.3, 0.52)
	if ch == "s":
		return 0.35 + 1.7 * ramp_up(t, 0.48, 0.84)
	if ch == "a":
		return 0.35 + 1.0 * ramp_up(t, 0.56, 0.88)
	if ch == "m":
		return 0.35 + 0.5 * (1.0 - ramp_up(dt, 0.14, 0.46))
	if ch == "f":
		return 0.55 + 0.6 * (1.0 - ramp_up(abs(t - 0.4), 0.05, 0.35))
	if ch == "g":
		return 1.0 - 0.45 * ramp_up(t, 0.66, 0.92) - 0.4 * ramp_dn(t, 0.2, 0.42)
	return 1.0

static func cont_mask(wx: float, wy: float) -> float:
	var wide := v_noise(wx, wy, 640.0, 4)
	var mid := v_noise(wx, wy, 180.0, 5)
	return sstep(wide * 0.72 + mid * 0.28, 0.36, 0.64)

static func elev(wx: int, wy: int) -> float:
	var hill := cont_mask(float(wx), float(wy))
	var d0 := sqrt(float(wx) * float(wx) + float(wy) * float(wy))
	var home_c := 1.0 - ramp_up(d0, 40.0, 120.0)
	var hill_c := hill + (1.0 - hill) * home_c * 0.85
	var e := v_noise(float(wx), float(wy), 18.0, 1) * 0.78 + v_noise(float(wx), float(wy), 9.0, 2) * 0.22
	e = e * (0.6 + 0.38 * hill_c) + (hill_c - 0.5) * 0.24
	e = 0.5 + (e - 0.5) * 0.85
	var home := (1.0 - ramp_up(d0, 10.0, 56.0)) * 0.5
	return e * (1.0 - home) + 0.5 * home

static func land_at(wx: int, wy: int) -> bool:
	var e := elev(wx, wy)
	return e > 0.36 and e < 0.74

# ---- Regions (named themes) ----

static func region_theme_at(wx: int, wy: int) -> Dictionary:
	var gx := int(floor(float(wx) / REGION_GRID))
	var gy := int(floor(float(wy) / REGION_GRID))
	var key := str(gx) + "," + str(gy)
	var hit = region_cache.get(key, null)
	if hit != null:
		return hit
	var reg := {}
	var has_region := cell_hash(gx, gy, 180) < REGION_CHANCE
	if has_region:
		var a: String = REGION_NAME_A[int(cell_hash(gx, gy, 181) * REGION_NAME_A.size()) % REGION_NAME_A.size()]
		var b: String = REGION_NAME_B[int(cell_hash(gx, gy, 182) * REGION_NAME_B.size()) % REGION_NAME_B.size()]
		reg = {"id": key, "name": a + b, "wx": gx * REGION_GRID + int(cell_hash(gx, gy, 183) * REGION_WOBBLE), "wy": gy * REGION_GRID + int(cell_hash(gx, gy, 184) * REGION_WOBBLE)}
	else:
		reg = {"id": key, "name": "", "wx": -99999, "wy": -99999}
	var bias := {}
	var bias_sets := {
		"fan": {"n": 0.35, "s": 0.55, "m": 1.35, "f": 1.2},
		"grim": {"f": 1.35, "m": 1.2, "n": 1.3},
		"sys": {"a": 2.2, "r": 2.0, "k": 1.4, "f": 0.6},
	}
	var chosen := "fan"
	if STATE.state != null:
		var flavors: Array = DATA.world["flavors"]
		var flavor := STATE.flavor_key()
		var mix: Dictionary = {"fan": 5}
		for f in flavors:
			if f["id"] == flavor:
				mix = f["mix"]
		var tot := 0.0
		for k in mix.keys():
			tot += float(mix[k])
		var pick_r := cell_hash(gx, gy, 186)
		var acc := 0.0
		for k in mix.keys():
			acc += float(mix[k])
			if pick_r * tot < acc:
				chosen = k
				break
	var bs: Dictionary = bias_sets.get(chosen, {})
	for ch in bs.keys():
		bias[ch] = bs[ch]
	reg["bias"] = bias
	reg["temp_off"] = (cell_hash(gx, gy, 187) - 0.5) * 0.24
	reg["danger_mul"] = 1.0 + cell_hash(gx, gy, 188) * 0.6
	reg["spawn_mul"] = 1.0 + cell_hash(gx, gy, 189) * 0.8
	reg["flav"] = chosen
	if region_cache.size() > 4096:
		region_cache = {}
	region_cache[key] = reg
	return reg

static func biome_table_at(wx: int, wy: int) -> Array:
	var reg := region_theme_at(wx, wy)
	var flavor := STATE.flavor_key() if STATE.state != null else "fan"
	var key := flavor + "|" + str(reg["id"])
	var hit = biome_table_cache.get(key, null)
	if hit != null:
		return hit
	var biomes: Dictionary = DATA.world["biomes"]
	var bi: Array = biomes.get(flavor, biomes["fan"])
	var out := []
	for row in bi:
		var w := float(row[1])
		var bmul = reg["bias"].get(row[0], null)
		if bmul != null:
			w *= float(bmul)
		out.append([row[0], w])
	if biome_table_cache.size() > 3000:
		biome_table_cache = {}
	biome_table_cache[key] = out
	return out

static func biome_temp_at(wx: int, wy: int) -> float:
	var reg := region_theme_at(wx, wy)
	var t := temp_at(wx, wy)
	t = 0.5 + (t - 0.5) * 0.78
	return t + float(reg["temp_off"])

static func w_pick(weights: Array, r: float, t: float) -> String:
	var tot := 0.0
	var facs := []
	for row in weights:
		facs.append(temp_mul(row[0], t))
		tot += float(row[1]) * facs[facs.size() - 1]
	var v := r * tot
	var acc := 0.0
	for idx in range(weights.size()):
		acc += float(weights[idx][1]) * facs[idx]
		if v < acc:
			return weights[idx][0]
	return weights[0][0]

# ---- Wild biome cells (jittered Voronoi with dithered edges) ----

static func bio_seed(gx: int, gy: int) -> Dictionary:
	var key := str(gx) + "," + str(gy)
	var hit = bio_cell_cache.get(key, null)
	if hit != null:
		return hit
	var sd_x: int = gx * BIO_CELL + int(cell_hash(gx, gy, 314) * BIO_CELL)
	var sd_y: int = gy * BIO_CELL + int(cell_hash(gx, gy, 315) * BIO_CELL)
	var bio_r := cell_hash(gx, gy, 302) + gx * 0.618034 + gy * 0.7548777
	bio_r = bio_r - floor(bio_r)
	var wild := w_pick(biome_table_at(sd_x, sd_y), bio_r, biome_temp_at(sd_x, sd_y))
	var size_f := 0.84 + cell_hash(gx, gy, 316) * 0.32
	var rec := {"x": sd_x, "y": sd_y, "ch": wild, "sq": 1.0 / (size_f * size_f)}
	if bio_cell_cache.size() > 8000:
		bio_cell_cache = {}
	bio_cell_cache[key] = rec
	return rec

static func bio_warp_x(wx: int, wy: int) -> float:
	return float(wx) + (v_noise(float(wx), float(wy), 96.0, 305) - 0.5) * 30.0 + (v_noise(float(wx), float(wy), 24.0, 307) - 0.5) * 10.0 + (v_noise(float(wx), float(wy), 11.0, 309) - 0.5) * 12.0

static func bio_warp_y(wx: int, wy: int) -> float:
	return float(wy) + (v_noise(float(wx), float(wy), 96.0, 306) - 0.5) * 30.0 + (v_noise(float(wx), float(wy), 24.0, 308) - 0.5) * 10.0 + (v_noise(float(wx), float(wy), 11.0, 310) - 0.5) * 12.0

static func bio_cell_at(wx: int, wy: int) -> String:
	var wxp := bio_warp_x(wx, wy)
	var wyp := bio_warp_y(wx, wy)
	var t := biome_temp_at(wx, wy)
	var gx := int(floor(wxp / BIO_CELL))
	var gy := int(floor(wyp / BIO_CELL))
	var best: Dictionary = {}
	var best_d := 0.0
	var second: Dictionary = {}
	var second_d := 0.0
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			var sd := bio_seed(gx + dx, gy + dy)
			var ddx: float = float(sd["x"]) - wxp
			var ddy: float = float(sd["y"]) - wyp
			var fit := clampf(1.35 - 0.45 * temp_mul(sd["ch"], t), 0.68, 1.7)
			var dval := (ddx * ddx + ddy * ddy) * float(sd["sq"]) * fit * fit
			if best.is_empty() or dval < best_d:
				second = best
				second_d = best_d
				best = sd
				best_d = dval
			elif second.is_empty() or dval < second_d:
				second = sd
				second_d = dval
	if not second.is_empty() and second["ch"] != best["ch"]:
		var span := best_d + second_d
		if span > 0.0:
			var edge_t := (second_d - best_d) / span / BIO_EDGE
			if edge_t < 1.0:
				var dith := v_noise(float(wx), float(wy), 9.0, 319) * 0.55 + cell_hash(wx, wy, 320) * 0.45
				var p2 := 0.5 * (1.0 - clampf(edge_t, 0.0, 1.0))
				if dith < p2:
					return second["ch"]
	return best["ch"]

static func terrain_char_at(wx: int, wy: int) -> String:
	var e := elev(wx, wy)
	if e < 0.3:
		return "o"
	if e < 0.36:
		return "w"
	if e > 0.8:
		if v_noise(float(wx), float(wy), 9.0, 17) < 0.42:
			return "k"
		return "M"
	if e > 0.74:
		return "h"
	var wild := bio_cell_at(wx, wy)
	if wild == "f" and cell_hash(wx, wy, 207) < 0.14:
		return "g"
	return wild

static func river_char(wx: int, wy: int, ch: String) -> String:
	if "ofwMk".find(ch) >= 0:
		return ""
	if WORLD.town_dist(wx, wy) < DATA.TOWN_R + 3:
		return ""
	var rv := v_noise(float(wx), float(wy), 38.0, 60) - 0.5
	if abs(rv) < 0.011:
		return "v"
	var rv2 := v_noise(float(wx), float(wy), 23.0, 61) - 0.5
	if abs(rv2) < 0.007:
		return "v"
	return ""

static func surface_open_rock(wx: int, wy: int) -> bool:
	var e := elev(wx, wy)
	if e > 0.74 and e < 0.8:
		return true
	if e > 0.8:
		return v_noise(float(wx), float(wy), 9.0, 17) < 0.42
	return false

static func dungeon_poi_near(wx: int, wy: int) -> Variant:
	if WORLD.world == null:
		return null
	for p in WORLD.world["pois"]:
		if p["k"] != "dungeon":
			continue
		if Rng.dist(int(p["x"]), int(p["y"]), wx, wy) <= 1:
			return p
	return null

static func cave_mouth_at(wx: int, wy: int) -> bool:
	var dpoi: Variant = dungeon_poi_near(wx, wy)
	if dpoi != null:
		return wx == int(dpoi["x"]) and wy == int(dpoi["y"])
	if WORLD.town_dist(wx, wy) < DATA.TOWN_R + 2:
		return false
	if not surface_open_rock(wx, wy):
		return false
	return cell_hash(wx, wy, 201) < 0.004

static func sector_terrain(sx: int, sy: int) -> Dictionary:
	var key := str(sx) + "," + str(sy)
	var hit = sec_terrain_cache.get(key, null)
	if hit != null:
		return hit
	var counts := {}
	for fy in range(5):
		for fx in range(5):
			var wx: int = sx * DATA.TSEC + 12 + fx * 26
			var wy: int = sy * DATA.TSEC + 12 + fy * 26
			var ch := terrain_char_at(wx, wy)
			counts[ch] = float(counts.get(ch, 0.0)) + 1.0
	var best := {"ch": "o", "n": 0.0}
	for ch in counts.keys():
		if counts[ch] > best["n"]:
			best = {"ch": ch, "n": counts[ch]}
	if sec_terrain_cache.size() > 4096:
		sec_terrain_cache = {}
	sec_terrain_cache[key] = best
	return best

# ---- Caves ----

static func cave_band(depth: int) -> Dictionary:
	var band := (maxi(1, depth) - 1) % 3
	if band == 0:
		return {"floor": "C", "wall": "K"}
	if band == 1:
		return {"floor": "J", "wall": "Q"}
	return {"floor": "j", "wall": "q"}

static func ucave_char_at(wx: int, wy: int, depth: int) -> String:
	var band := cave_band(depth)
	var n1 := v_noise(float(wx), float(wy), 11.0 + float(depth % 4) * 3.0, 310 + depth * 17)
	var n2 := v_noise(float(wx), float(wy), 6.0 + float(depth % 3), 311 + depth * 23)
	var cv := n1 * 0.62 + n2 * 0.38
	var th := 0.545 - 0.012 * float(depth % 5)
	if depth % 4 == 3:
		th += 0.06
	if cv > th:
		return band["floor"]
	var per := 12 + ((depth * 5) % 9)
	var tx := int(fposmod(float(wx), float(per)))
	var ty := int(fposmod(float(wy), float(per)))
	if ty < 2 or tx < 2:
		return band["floor"]
	return band["wall"]

static func pass_up_pred(wx: int, wy: int, depth: int) -> bool:
	if depth <= 1:
		return cave_mouth_at(wx, wy)
	return pass_down_pred(wx, wy, depth - 1)

static func pass_down_pred(wx: int, wy: int, depth: int) -> bool:
	if depth < 1:
		return false
	if ucave_char_at(wx, wy, depth) != cave_band(depth)["floor"]:
		return false
	if pass_up_pred(wx, wy, depth):
		return false
	return cell_hash(wx, wy, 250 + ((depth % 23) * 13)) < 0.0012

static func pass_clear_near(wx: int, wy: int, depth: int) -> bool:
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if pass_up_pred(wx + dx, wy + dy, depth):
				return true
			if pass_down_pred(wx + dx, wy + dy, depth):
				return true
	return false

# ---- Tile generation ----

static func gen_tiles(cx: int, cy: int) -> String:
	var out := ""
	for ly in range(DATA.CS):
		for lx in range(DATA.CS):
			var wx: int = cx * DATA.CS + lx
			var wy: int = cy * DATA.CS + ly
			var ch := terrain_char_at(wx, wy)
			var rv := river_char(wx, wy, ch)
			if rv != "":
				ch = rv
			var dg: Variant = dungeon_poi_near(wx, wy)
			if dg != null:
				ch = "A" if (wx == int(dg["x"]) and wy == int(dg["y"])) else "k"
			elif (ch == "h" or ch == "k") and cave_mouth_at(wx, wy):
				ch = "A"
			out += ch
	return out

static func gen_utiles(cx: int, cy: int) -> String:
	var depth: int = maxi(1, WORLD.z())
	var band := cave_band(depth)
	var out := ""
	for ly in range(DATA.CS):
		for lx in range(DATA.CS):
			var wx: int = cx * DATA.CS + lx
			var wy: int = cy * DATA.CS + ly
			var ch := ucave_char_at(wx, wy, depth)
			if pass_up_pred(wx, wy, depth):
				ch = "Y"
			elif pass_down_pred(wx, wy, depth):
				ch = "Z"
			elif pass_clear_near(wx, wy, depth):
				ch = band["floor"]
			elif ch == band["floor"] and depth % 3 == 2:
				var wv := v_noise(float(wx), float(wy), 5.0, 402 + depth * 31)
				if wv > 0.74:
					ch = "v"
			out += ch
	return out

# ---- Chunk generation pipeline ----

static func gen_chunk(cx: int, cy: int) -> Variant:
	var chunk := WORLD.chunk_key(cx, cy)
	var tmp_c := {
		"cx": cx, "cy": cy, "t": "",
		"seen": PackedByteArray(), "visited": 0, "pop": 0,
		"towns": [], "mobs": [], "npcs": [], "ground": [], "seen_n": 0,
	}
	tmp_c["seen"].resize(DATA.CS * DATA.CS)
	if WORLD.z() >= 1:
		return gen_uchunk(cx, cy, tmp_c)
	var m0: int = WORLD.world["mobs"].size()
	var n0: int = WORLD.world["npcs"].size()
	var g0: int = WORLD.world["ground"].size()
	var t0: int = WORLD.world["towns"].size()
	STATE.rng.with_rng(STATE.state["seed_text"] + "c" + str(cx) + "_" + str(cy), func():
		tmp_c["t"] = gen_tiles(cx, cy)
		WORLD.world["chunks"][chunk] = tmp_c
		Towns.chunk_towns(tmp_c)
		Plan.chunk_roads(tmp_c)
		Plan.chunk_pois(tmp_c)
		Pop.chunk_pop(tmp_c)
	)
	tmp_c["pop"] = 1
	tmp_c["towns"] = WORLD.world["towns"].slice(t0)
	tmp_c["mobs"] = WORLD.world["mobs"].slice(m0)
	tmp_c["npcs"] = WORLD.world["npcs"].slice(n0)
	tmp_c["ground"] = WORLD.world["ground"].slice(g0)
	WORLD.world["chunks"][chunk] = tmp_c
	WORLD.tiles_dirty_sig.emit(cx * DATA.CS, cy * DATA.CS)
	return tmp_c

static func gen_uchunk(cx: int, cy: int, tmp_c: Dictionary) -> Variant:
	var chunk := WORLD.chunk_key(cx, cy)
	var m0: int = WORLD.world["mobs"].size()
	var g0: int = WORLD.world["ground"].size()
	STATE.rng.with_rng(STATE.state["seed_text"] + "uc" + str(cx) + "_" + str(cy), func():
		tmp_c["t"] = gen_utiles(cx, cy)
		WORLD.world["chunks"][chunk] = tmp_c
		Plan.uchunk_pois(tmp_c)
		_uchunk_passages(tmp_c, cx, cy)
		Pop.uchunk_pop(tmp_c)
	)
	tmp_c["pop"] = 1
	tmp_c["mobs"] = WORLD.world["mobs"].slice(m0)
	tmp_c["ground"] = WORLD.world["ground"].slice(g0)
	WORLD.world["chunks"][chunk] = tmp_c
	return tmp_c

static func _uchunk_passages(tmp_c: Dictionary, cx: int, cy: int) -> void:
	var depth: int = maxi(1, WORLD.z())
	for ly in range(DATA.CS):
		for lx in range(DATA.CS):
			var wx: int = cx * DATA.CS + lx
			var wy: int = cy * DATA.CS + ly
			var cur: String = tmp_c["t"][ly * DATA.CS + lx]
			if cur == "Y" or cur == "Z":
				continue
			if pass_up_pred(wx, wy, depth):
				WORLD.set_chunk_tile(tmp_c, wx, wy, "Y")
			elif pass_down_pred(wx, wy, depth):
				WORLD.set_chunk_tile(tmp_c, wx, wy, "Z")

static func carve_patch(chunk: Dictionary, cx: int, cy: int, r: int, ch: String) -> void:
	for wy in range(cy - r, cy + r + 1):
		for wx in range(cx - r, cx + r + 1):
			if Rng.dist(cx, cy, wx, wy) <= r:
				WORLD.set_chunk_tile(chunk, wx, wy, ch)

static func carve_corridor(chunk: Dictionary, x1: int, y1: int, x2: int, y2: int, ch: String) -> void:
	var wx := x1
	var wy := y1
	var guard := 0
	while (wx != x2 or wy != y2) and guard < 60:
		guard += 1
		if wx != x2 and (wy == y2 or cell_hash(wx, wy, 65) < 0.5):
			wx += Rng.sgn(x2 - wx)
		elif wy != y2:
			wy += Rng.sgn(y2 - wy)
		else:
			wx += Rng.sgn(x2 - wx)
		WORLD.set_chunk_tile(chunk, wx, wy, ch)
		if cell_hash(wx, wy, 66) < 0.4:
			WORLD.set_chunk_tile(chunk, wx + 1, wy, ch)
