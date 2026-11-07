class_name Rng
extends RefCounted

# Seeded RNG port of scripts/core/rng.js (mulberry32 + FNV-1a string hash).
# All values are kept as unsigned 32-bit (0..4294967295) so the stream matches JS exactly.

var seed_n: int = 1
var seed_text: String = "start"

static func imul32(a: int, b: int) -> int:
	var al: int = a & 0xFFFF
	var ah: int = (a >> 16) & 0xFFFF
	var bl: int = b & 0xFFFF
	var bh: int = (b >> 16) & 0xFFFF
	var ll: int = al * bl
	var lh: int = (al * bh + ah * bl) & 0xFFFFFFFF
	return (ll + ((lh & 0xFFFF) << 16)) & 0xFFFFFFFF

static func hash_str(text: String) -> int:
	var tmp_h: int = 2166136261
	for idx in range(text.length()):
		tmp_h = tmp_h ^ text.unicode_at(idx)
		tmp_h = Rng.imul32(tmp_h, 16777619)
	return tmp_h & 0xFFFFFFFF

func set_seed(p_seed) -> void:
	seed_text = str(p_seed)
	seed_n = Rng.hash_str(seed_text)
	if seed_n == 0:
		seed_n = 1

func rnd() -> float:
	seed_n = (seed_n + 1831565813) & 0xFFFFFFFF
	var tmp_t: int = Rng.imul32(seed_n ^ (seed_n >> 15), (1 | seed_n) & 0xFFFFFFFF)
	tmp_t = ((tmp_t + Rng.imul32(tmp_t ^ (tmp_t >> 7), (61 | tmp_t) & 0xFFFFFFFF)) & 0xFFFFFFFF) ^ tmp_t
	return float(tmp_t & 0xFFFFFFFF) / 4294967296.0

func pick(arr: Array) -> Variant:
	if arr.is_empty():
		return null
	return arr[int(floor(rnd() * arr.size()))]

func roll(lo: int, hi: int) -> int:
	return lo + int(floor(rnd() * (hi - lo + 1)))

func chance(p: float) -> bool:
	return rnd() < p

func shuffle(arr: Array) -> Array:
	for idx in range(arr.size() - 1, 0, -1):
		var j: int = int(floor(rnd() * (idx + 1)))
		var tmp = arr[idx]
		arr[idx] = arr[j]
		arr[j] = tmp
	return arr

static func clone(val) -> Variant:
	if val is Dictionary:
		var out := {}
		for key in val.keys():
			out[key] = Rng.clone(val[key])
		return out
	if val is Array:
		var out2 := []
		for it in val:
			out2.append(Rng.clone(it))
		return out2
	return val

static func cap(val, top_val) -> Variant:
	if val > top_val:
		return top_val
	return val

static func sgn(val: int) -> int:
	if val > 0:
		return 1
	if val < 0:
		return -1
	return 0

static func dist(ax: int, ay: int, bx: int, by: int) -> int:
	return max(abs(ax - bx), abs(ay - by))

static func fdist(ax: float, ay: float, bx: float, by: float) -> float:
	var dx: float = ax - bx
	var dy: float = ay - by
	return sqrt(dx * dx + dy * dy)

static func compass(dx: int, dy: int) -> String:
	var a: float = atan2(-float(dy), float(dx)) * 180.0 / PI
	if a < 0.0:
		a += 360.0
	var names: Array = ["E", "NE", "N", "NW", "W", "SW", "S", "SE"]
	return names[int(round(a / 45.0)) % 8]

var words: Array = ["jade", "ash", "iron", "mist", "ember", "dusk", "veil", "bone", "fern", "storm", "silk", "glass"]

func rand_seed_text() -> String:
	var seed_word: String = words[randi() % words.size()]
	var seed_num: int = 100 + randi() % 900
	return seed_word + "-" + str(100 + (seed_num + randi() % 899) % 900)

# Snapshot/restore the stream around a deterministic sub-run (with_rng port).
func with_rng(tmp_seed: String, fn: Callable) -> void:
	var old_n: int = seed_n
	var old_t: String = seed_text
	set_seed(tmp_seed)
	fn.call()
	seed_n = old_n
	seed_text = old_t
