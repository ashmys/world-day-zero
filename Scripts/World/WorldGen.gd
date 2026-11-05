class_name WorldGen
extends RefCounted

var base_seed: int = 133742

func _init(p_seed: int = 133742) -> void:
	base_seed = p_seed

func cell_hash(wx: int, wy: int, salt: int) -> float:
	var n: int = (wx * 374761393 + wy * 668265263 + salt * 144269 + base_seed) & 0xFFFFFFFF
	n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
	var u: int = (n ^ (n >> 16)) & 0xFFFFFFFF
	return float(u) / 4294967296.0

func v_noise(wx: float, wy: float, sc: float, salt: int) -> float:
	var fx: float = wx / sc
	var fy: float = wy / sc
	var x0: int = int(floor(fx))
	var y0: int = int(floor(fy))
	var tx: float = fx - float(x0)
	var ty: float = fy - float(y0)
	var sx: float = tx * tx * (3.0 - 2.0 * tx)
	var sy: float = ty * ty * (3.0 - 2.0 * ty)

	var v00: float = cell_hash(x0, y0, salt)
	var v10: float = cell_hash(x0 + 1, y0, salt)
	var v01: float = cell_hash(x0, y0 + 1, salt)
	var v11: float = cell_hash(x0 + 1, y0 + 1, salt)

	return v00 + (v10 - v00) * sx + (v01 - v00) * sy + (v00 - v10 - v01 + v11) * sx * sy

func sstep(val: float, e0: float, e1: float) -> float:
	if val <= e0:
		return 0.0
	if val >= e1:
		return 1.0
	var t: float = (val - e0) / (e1 - e0)
	return t * t * (3.0 - 2.0 * t)

func ramp_up(val: float, e0: float, e1: float) -> float:
	if val <= e0:
		return 0.0
	if val >= e1:
		return 1.0
	return (val - e0) / (e1 - e0)

func cont_mask(wx: float, wy: float) -> float:
	var wide: float = v_noise(wx, wy, 640.0, 4)
	var mid: float = v_noise(wx, wy, 180.0, 5)
	var blend: float = wide * 0.72 + mid * 0.28
	return sstep(blend, 0.36, 0.64)

func elev(wx: float, wy: float) -> float:
	var hill: float = cont_mask(wx, wy)
	var e: float = v_noise(wx, wy, 18.0, 1) * 0.65 + v_noise(wx, wy, 7.0, 2) * 0.35
	e = e * (0.6 + 0.38 * hill) + (hill - 0.5) * 0.24
	var d0: float = sqrt(wx * wx + wy * wy)
	var home: float = (1.0 - ramp_up(d0, 8.0, 44.0)) * 0.9
	return e * (1.0 - home) + 0.5 * home

func river_char(wx: int, wy: int, ch: String) -> String:
	if "ofwMk".contains(ch):
		return ""
	var rv: float = v_noise(float(wx), float(wy), 38.0, 60) - 0.5
	if abs(rv) < 0.011:
		return "v"
	var rv2: float = v_noise(float(wx), float(wy), 23.0, 61) - 0.5
	if abs(rv2) < 0.007:
		return "v"
	return ""

func terrain_char_at(wx: int, wy: int) -> String:
	var e: float = elev(float(wx), float(wy))
	var m: float = v_noise(float(wx), float(wy), 48.0, 3)
	
	if e < 0.30:
		return "o" # ocean
	if e < 0.36:
		return "w" # shallows
	if e > 0.80:
		if v_noise(float(wx), float(wy), 9.0, 17) < 0.42:
			return "k" # rocky
		return "M" # mountain
	if e > 0.74:
		return "h" # hills
	
	# Biome moisture variation
	if m > 0.62:
		return "m" # marsh
	if m > 0.44:
		return "f" # forest
	if m < 0.24:
		return "s" # sand
	return "g" # grass

func get_tile(wx: int, wy: int) -> String:
	var ch: String = terrain_char_at(wx, wy)
	var rv: String = river_char(wx, wy, ch)
	if not rv.is_empty():
		ch = rv
	return ch
