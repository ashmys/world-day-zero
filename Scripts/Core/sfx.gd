class_name SfxStore
extends Node

const SAMPLE_RATE: int = 22050
const MAX_ACTIVE: int = 16
const DEBOUNCE_MS: int = 40

const NAME_MAP: Dictionary = {
	"hit": "attack",
	"crit": "attack",
	"thud": "hurt",
	"ui": "click",
}

const RATE_MAP: Dictionary = {
	"chop": 1.15,
	"mine": 0.8,
	"dig": 0.9,
	"coin": 1.2,
	"pickup": 1.1,
	"eat": 0.85,
	"drink": 0.95,
	"place": 0.75,
}

const VOICES: Dictionary = {
	"attack": [
		{"t": "tone", "f0": 392.0, "f1": 98.0, "d": 0.09, "v": 0.4, "at": 0.0, "w": "square"},
		{"t": "tone", "f0": 196.0, "f1": 60.0, "d": 0.06, "v": 0.25, "at": 0.045, "w": "square"},
	],
	"swing": [
		{"t": "noise", "f0": 620.0, "f1": 210.0, "d": 0.13, "v": 0.22, "at": 0.0, "q": 1.1},
	],
	"wsword": [
		{"t": "noise", "f0": 1500.0, "f1": 500.0, "d": 0.1, "v": 0.24, "at": 0.0, "q": 1.6},
		{"t": "tone", "f0": 2400.0, "f1": 700.0, "d": 0.06, "v": 0.1, "at": 0.01, "w": "square"},
	],
	"waxe": [
		{"t": "noise", "f0": 420.0, "f1": 140.0, "d": 0.14, "v": 0.3, "at": 0.0, "q": 0.9},
		{"t": "tone", "f0": 180.0, "f1": 70.0, "d": 0.09, "v": 0.26, "at": 0.02, "w": "tri"},
	],
	"whammer": [
		{"t": "tone", "f0": 140.0, "f1": 48.0, "d": 0.16, "v": 0.4, "at": 0.0, "w": "tri"},
		{"t": "noise", "f0": 300.0, "f1": 120.0, "d": 0.1, "v": 0.2, "at": 0.01, "q": 0.7},
	],
	"wspear": [
		{"t": "noise", "f0": 2600.0, "f1": 900.0, "d": 0.08, "v": 0.26, "at": 0.0, "q": 2.4},
		{"t": "tone", "f0": 900.0, "f1": 300.0, "d": 0.05, "v": 0.12, "at": 0.015, "w": "square"},
	],
	"wstaff": [
		{"t": "tone", "f0": 520.0, "f1": 1500.0, "d": 0.12, "v": 0.16, "at": 0.0, "w": "sine"},
		{"t": "noise", "f0": 3000.0, "f1": 2000.0, "d": 0.1, "v": 0.1, "at": 0.03, "q": 3.0},
	],
	"wbow": [
		{"t": "tone", "f0": 300.0, "f1": 90.0, "d": 0.07, "v": 0.28, "at": 0.0, "w": "saw"},
		{"t": "noise", "f0": 1800.0, "f1": 700.0, "d": 0.06, "v": 0.12, "at": 0.02, "q": 1.8},
	],
	"wdagger": [
		{"t": "noise", "f0": 3200.0, "f1": 1200.0, "d": 0.06, "v": 0.24, "at": 0.0, "q": 2.8},
		{"t": "tone", "f0": 1900.0, "f1": 700.0, "d": 0.04, "v": 0.1, "at": 0.008, "w": "square"},
	],
	"wfist": [
		{"t": "tone", "f0": 190.0, "f1": 70.0, "d": 0.08, "v": 0.3, "at": 0.0, "w": "tri"},
	],
	"vclaw": [
		{"t": "noise", "f0": 2200.0, "f1": 700.0, "d": 0.09, "v": 0.3, "at": 0.0, "q": 1.4},
		{"t": "noise", "f0": 1800.0, "f1": 600.0, "d": 0.07, "v": 0.2, "at": 0.05, "q": 1.8},
	],
	"vbite": [
		{"t": "noise", "f0": 900.0, "f1": 300.0, "d": 0.05, "v": 0.28, "at": 0.0, "q": 1.2},
		{"t": "tone", "f0": 220.0, "f1": 90.0, "d": 0.07, "v": 0.24, "at": 0.03, "w": "tri"},
	],
	"vbone": [
		{"t": "tone", "f0": 620.0, "f1": 180.0, "d": 0.07, "v": 0.2, "at": 0.0, "w": "saw"},
		{"t": "noise", "f0": 1400.0, "f1": 500.0, "d": 0.08, "v": 0.22, "at": 0.01, "q": 1.2},
	],
	"vsmite": [
		{"t": "tone", "f0": 160.0, "f1": 55.0, "d": 0.14, "v": 0.36, "at": 0.0, "w": "tri"},
		{"t": "noise", "f0": 500.0, "f1": 200.0, "d": 0.1, "v": 0.18, "at": 0.02, "q": 0.8},
	],
	"chop": [
		{"t": "noise", "f0": 420.0, "f1": 180.0, "d": 0.06, "v": 0.3, "at": 0.0, "q": 1.4},
		{"t": "tone", "f0": 170.0, "f1": 85.0, "d": 0.07, "v": 0.3, "at": 0.02, "w": "tri"},
	],
	"mine": [
		{"t": "tone", "f0": 1250.0, "f1": 880.0, "d": 0.05, "v": 0.2, "at": 0.0, "w": "tri"},
		{"t": "noise", "f0": 2400.0, "f1": 1600.0, "d": 0.05, "v": 0.18, "at": 0.01, "q": 2.2},
	],
	"dig": [
		{"t": "noise", "f0": 300.0, "f1": 140.0, "d": 0.14, "v": 0.22, "at": 0.0, "q": 0.8},
		{"t": "tone", "f0": 120.0, "f1": 70.0, "d": 0.08, "v": 0.18, "at": 0.03, "w": "tri"},
	],
	"break": [
		{"t": "noise", "f0": 700.0, "f1": 160.0, "d": 0.22, "v": 0.3, "at": 0.0, "q": 0.7},
		{"t": "tone", "f0": 150.0, "f1": 55.0, "d": 0.16, "v": 0.26, "at": 0.02, "w": "tri"},
	],
	"place": [
		{"t": "tone", "f0": 230.0, "f1": 150.0, "d": 0.06, "v": 0.26, "at": 0.0, "w": "tri"},
		{"t": "tone", "f0": 190.0, "f1": 120.0, "d": 0.07, "v": 0.2, "at": 0.09, "w": "tri"},
	],
	"door": [
		{"t": "tone", "f0": 150.0, "f1": 210.0, "d": 0.16, "v": 0.14, "at": 0.0, "w": "saw"},
		{"t": "tone", "f0": 110.0, "f1": 70.0, "d": 0.1, "v": 0.24, "at": 0.17, "w": "tri"},
	],
	"splash": [
		{"t": "noise", "f0": 750.0, "f1": 190.0, "d": 0.28, "v": 0.3, "at": 0.0, "q": 0.7},
	],
	"cook": [
		{"t": "noise", "f0": 2600.0, "f1": 2100.0, "d": 0.32, "v": 0.14, "at": 0.0, "q": 0.6},
	],
	"search": [
		{"t": "noise", "f0": 900.0, "f1": 500.0, "d": 0.16, "v": 0.12, "at": 0.0, "q": 1.2},
	],
	"shoot": [
		{"t": "tone", "f0": 220.0, "f1": 880.0, "d": 0.11, "v": 0.32, "at": 0.0, "w": "square"},
		{"t": "tone", "f0": 1400.0, "f1": 300.0, "d": 0.05, "v": 0.14, "at": 0.09, "w": "square"},
	],
	"hurt": [
		{"t": "tone", "f0": 180.0, "f1": 62.0, "d": 0.16, "v": 0.42, "at": 0.0, "w": "square"},
		{"t": "tone", "f0": 90.0, "f1": 50.0, "d": 0.12, "v": 0.2, "at": 0.05, "w": "square"},
	],
	"counter": [
		{"t": "tone", "f0": 1150.0, "f1": 560.0, "d": 0.07, "v": 0.22, "at": 0.0, "w": "tri"},
		{"t": "noise", "f0": 3000.0, "f1": 2200.0, "d": 0.05, "v": 0.14, "at": 0.01, "q": 2.4},
	],
	"death": [
		{"t": "tone", "f0": 330.0, "f1": 330.0, "d": 0.12, "v": 0.36, "at": 0.0, "w": "square"},
		{"t": "tone", "f0": 247.0, "f1": 247.0, "d": 0.12, "v": 0.36, "at": 0.13, "w": "square"},
		{"t": "tone", "f0": 165.0, "f1": 165.0, "d": 0.12, "v": 0.36, "at": 0.26, "w": "square"},
		{"t": "tone", "f0": 82.0, "f1": 41.0, "d": 0.3, "v": 0.36, "at": 0.39, "w": "square"},
	],
	"heal": [
		{"t": "tone", "f0": 523.0, "f1": 523.0, "d": 0.09, "v": 0.28, "at": 0.0, "w": "square"},
		{"t": "tone", "f0": 784.0, "f1": 784.0, "d": 0.14, "v": 0.28, "at": 0.09, "w": "square"},
	],
	"eat": [
		{"t": "tone", "f0": 170.0, "f1": 105.0, "d": 0.06, "v": 0.24, "at": 0.0, "w": "tri"},
		{"t": "tone", "f0": 150.0, "f1": 95.0, "d": 0.06, "v": 0.2, "at": 0.11, "w": "tri"},
	],
	"drink": [
		{"t": "tone", "f0": 290.0, "f1": 520.0, "d": 0.09, "v": 0.2, "at": 0.0, "w": "sine"},
		{"t": "tone", "f0": 360.0, "f1": 640.0, "d": 0.09, "v": 0.2, "at": 0.12, "w": "sine"},
	],
	"pickup": [
		{"t": "tone", "f0": 880.0, "f1": 880.0, "d": 0.05, "v": 0.16, "at": 0.0, "w": "sine"},
		{"t": "tone", "f0": 1318.0, "f1": 1318.0, "d": 0.1, "v": 0.18, "at": 0.05, "w": "sine"},
	],
	"coin": [
		{"t": "tone", "f0": 1318.0, "f1": 1318.0, "d": 0.05, "v": 0.16, "at": 0.0, "w": "sine"},
		{"t": "tone", "f0": 1760.0, "f1": 1760.0, "d": 0.08, "v": 0.14, "at": 0.06, "w": "sine"},
	],
	"quest": [
		{"t": "tone", "f0": 523.0, "f1": 523.0, "d": 0.11, "v": 0.24, "at": 0.0, "w": "tri"},
		{"t": "tone", "f0": 659.0, "f1": 659.0, "d": 0.11, "v": 0.24, "at": 0.11, "w": "tri"},
		{"t": "tone", "f0": 784.0, "f1": 784.0, "d": 0.16, "v": 0.26, "at": 0.22, "w": "tri"},
		{"t": "tone", "f0": 1046.0, "f1": 1046.0, "d": 0.24, "v": 0.24, "at": 0.36, "w": "tri"},
	],
	"seal": [
		{"t": "tone", "f0": 120.0, "f1": 52.0, "d": 0.5, "v": 0.3, "at": 0.0, "w": "sine"},
		{"t": "noise", "f0": 220.0, "f1": 90.0, "d": 0.4, "v": 0.16, "at": 0.05, "q": 0.6},
	],
	"cast": [
		{"t": "tone", "f0": 660.0, "f1": 1320.0, "d": 0.16, "v": 0.16, "at": 0.0, "w": "sine"},
		{"t": "tone", "f0": 990.0, "f1": 1980.0, "d": 0.12, "v": 0.1, "at": 0.06, "w": "sine"},
	],
	"click": [
		{"t": "tone", "f0": 1046.0, "f1": 1046.0, "d": 0.03, "v": 0.22, "at": 0.0, "w": "square"},
	],
	"level": [
		{"t": "tone", "f0": 523.0, "f1": 523.0, "d": 0.1, "v": 0.3, "at": 0.0, "w": "square"},
		{"t": "tone", "f0": 659.0, "f1": 659.0, "d": 0.1, "v": 0.3, "at": 0.1, "w": "square"},
		{"t": "tone", "f0": 784.0, "f1": 784.0, "d": 0.1, "v": 0.3, "at": 0.2, "w": "square"},
		{"t": "tone", "f0": 1047.0, "f1": 1047.0, "d": 0.22, "v": 0.3, "at": 0.3, "w": "square"},
	],
	"step": [
		{"t": "noise", "f0": 480.0, "f1": 160.0, "d": 0.05, "v": 0.16, "at": 0.0, "q": 1.1},
		{"t": "tone", "f0": 96.0, "f1": 58.0, "d": 0.04, "v": 0.2, "at": 0.0, "w": "tri"},
	],
	"hover": [
		{"t": "tone", "f0": 880.0, "f1": 880.0, "d": 0.02, "v": 0.08, "at": 0.0, "w": "square"},
	],
}

var vol: float = 1.0
var _cache: Dictionary = {}
var _last_play: Dictionary = {}
var _active: int = 0

func master_dial() -> float:
	return clampf(float(SET.getv("vol_master")), 0.0, 2.0)

func sfx_dial() -> float:
	return clampf(float(SET.getv("vol")), 0.0, 2.0)

func _noise_src() -> float:
	return randf() * 2.0 - 1.0

func _render_layer(buf: PackedFloat32Array, ly: Dictionary, rate: float) -> void:
	var d := maxf(0.005, float(ly["d"]))
	var lv := maxf(0.0002, float(ly["v"]))
	var st := int(round(float(ly["at"]) * float(SAMPLE_RATE)))
	var ln := int(d * float(SAMPLE_RATE))
	var n := buf.size()
	var en := mini(st + ln, n)
	if en <= st:
		return
	var atk_n := int(round(minf(0.014, d * 0.25) * float(SAMPLE_RATE)))
	var atk_r := pow(lv / 0.0001, 1.0 / float(maxi(1, atk_n)))
	var dec_n := maxi(1, ln - atk_n)
	var dec_r := pow(0.0001 / lv, 1.0 / float(dec_n))
	var env := 0.0001
	if str(ly["t"]) == "noise":
		var q := float(ly.get("q", 0.9))
		var f0 := maxf(40.0, float(ly.get("f0", 900.0)) * rate)
		var f1 := maxf(40.0, float(ly.get("f1", float(ly.get("f0", 900.0)))) * rate)
		var lp1 := 0.0
		var lp2 := 0.0
		var bp1 := 0.0
		var bp2 := 0.0
		var block := 0
		var b0 := 0.0
		var b1 := 0.0
		var b2 := 0.0
		var a1 := 0.0
		var a2 := 0.0
		for i in range(st, en):
			var tt := float(i - st)
			if tt < float(atk_n):
				env *= atk_r
			else:
				env *= dec_r
			if block <= 0:
				var frac := tt / float(ln)
				var fc := f0 * pow(f1 / f0, frac)
				var w0 := TAU * fc / float(SAMPLE_RATE)
				var alpha := sin(w0) / (2.0 * q)
				var a0 := 1.0 + alpha
				b0 = (sin(w0) / 2.0) / a0
				b2 = (-sin(w0) / 2.0) / a0
				a1 = (-2.0 * cos(w0)) / a0
				a2 = (1.0 - alpha) / a0
				block = 32
			block -= 1
			var x := _noise_src()
			var y := b0 * x + b1 * lp2 + b2 * lp1 - a1 * bp1 - a2 * bp2
			lp2 = lp1
			lp1 = x
			bp2 = bp1
			bp1 = y
			buf[i] += y * env
	else:
		var wave := str(ly.get("w", "square"))
		var t_f0 := maxf(20.0, float(ly["f0"]) * rate)
		var t_f1 := maxf(20.0, float(ly["f1"]) * rate)
		var ph := 0.0
		for i in range(st, en):
			var tt := float(i - st)
			if tt < float(atk_n):
				env *= atk_r
			else:
				env *= dec_r
			var frac := tt / float(ln)
			var fq := t_f0 * pow(t_f1 / t_f0, frac)
			ph += fq / float(SAMPLE_RATE)
			if ph >= 1.0:
				ph -= floorf(ph)
			var val := 0.0
			if wave == "square":
				val = -1.0
				if ph < 0.5:
					val = 1.0
			elif wave == "saw":
				val = ph * 2.0 - 1.0
			elif wave == "tri":
				val = 4.0 * absf(ph - 0.5) - 1.0
			else:
				val = sin(ph * TAU)
			buf[i] += val * env

func _render_voice(voice: String, rate: float) -> AudioStreamWAV:
	var layers: Array = VOICES[voice]
	var total := 0.0
	for ly in layers:
		total = maxf(total, float(ly["at"]) + float(ly["d"]) + 0.02)
	var n := maxi(1, int(ceil(total * float(SAMPLE_RATE))))
	var buf := PackedFloat32Array()
	buf.resize(n)
	for ly in layers:
		_render_layer(buf, ly, rate)
	var bytes := PackedByteArray()
	bytes.resize(n * 2)
	for i in range(n):
		var v := int(clampf(buf[i], -1.0, 1.0) * 32767.0)
		bytes[i * 2] = v & 0xFF
		bytes[i * 2 + 1] = (v >> 8) & 0xFF
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = SAMPLE_RATE
	stream.stereo = false
	stream.data = bytes
	return stream

func _stream_for(voice: String, rate: float) -> AudioStreamWAV:
	var key := voice + ":" + str(snappedf(rate, 0.01))
	var got: Variant = _cache.get(key, null)
	if got != null:
		return got
	var st := _render_voice(voice, rate)
	_cache[key] = st
	return st

func play(voice: String = "", volume: float = 1.0, pitch: float = 1.0) -> void:
	var name_v := voice
	if NAME_MAP.has(name_v):
		name_v = str(NAME_MAP[name_v])
	if not VOICES.has(name_v):
		return
	var now := Time.get_ticks_msec()
	var last: Variant = _last_play.get(name_v, null)
	if last != null and now - int(last) < DEBOUNCE_MS:
		return
	if _active >= MAX_ACTIVE:
		return
	_last_play[name_v] = now
	var rate := float(RATE_MAP.get(name_v, 1.0)) * pitch
	var stream := _stream_for(name_v, rate)
	var eff := clampf(volume * sfx_dial(), 0.0, 2.0) * master_dial()
	if eff <= 0.001:
		return
	var p := AudioStreamPlayer.new()
	p.stream = stream
	p.volume_db = linear_to_db(eff)
	p.bus = "Master"
	add_child(p)
	_active += 1
	p.play()
	p.finished.connect(_voice_done.bind(p))

func _voice_done(p: AudioStreamPlayer) -> void:
	_active = maxi(0, _active - 1)
	p.queue_free()

func play_at(voice: String, wx: int, wy: int) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		play(voice)
		return
	var d := Rng.dist(wx, wy, int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]))
	var atten := clampf(1.0 - float(d) / 14.0, 0.0, 1.0)
	if atten <= 0.02:
		return
	play(voice, atten * atten)
