extends Node

const VOICES: Dictionary = {
	"hit": {"f0": 220, "f1": 110, "dur": 0.09, "wave": "square"},
	"crit": {"f0": 440, "f1": 180, "dur": 0.12, "wave": "square"},
	"shoot": {"f0": 600, "f1": 200, "dur": 0.1, "wave": "saw"},
	"chop": {"f0": 180, "f1": 90, "dur": 0.08, "wave": "square"},
	"mine": {"f0": 140, "f1": 70, "dur": 0.08, "wave": "square"},
	"dig": {"f0": 120, "f1": 60, "dur": 0.07, "wave": "tri"},
	"break": {"f0": 300, "f1": 60, "dur": 0.15, "wave": "noise"},
	"door": {"f0": 90, "f1": 70, "dur": 0.12, "wave": "square"},
	"splash": {"f0": 400, "f1": 150, "dur": 0.12, "wave": "noise"},
	"cook": {"f0": 200, "f1": 320, "dur": 0.18, "wave": "tri"},
	"drink": {"f0": 300, "f1": 420, "dur": 0.14, "wave": "tri"},
	"eat": {"f0": 160, "f1": 120, "dur": 0.1, "wave": "tri"},
	"hurt": {"f0": 160, "f1": 80, "dur": 0.12, "wave": "saw"},
	"death": {"f0": 220, "f1": 40, "dur": 0.5, "wave": "saw"},
	"heal": {"f0": 400, "f1": 700, "dur": 0.2, "wave": "tri"},
	"pickup": {"f0": 500, "f1": 800, "dur": 0.09, "wave": "square"},
	"coin": {"f0": 900, "f1": 1300, "dur": 0.08, "wave": "square"},
	"quest": {"f0": 440, "f1": 660, "dur": 0.25, "wave": "square"},
	"level": {"f0": 330, "f1": 880, "dur": 0.35, "wave": "square"},
	"step": {"f0": 70, "f1": 50, "dur": 0.04, "wave": "tri"},
	"click": {"f0": 600, "f1": 600, "dur": 0.03, "wave": "square"},
	"cast": {"f0": 700, "f1": 1100, "dur": 0.16, "wave": "saw"},
	"seal": {"f0": 220, "f1": 440, "dur": 0.3, "wave": "tri"},
	"counter": {"f0": 260, "f1": 130, "dur": 0.1, "wave": "square"},
}

var vol: float = 0.7

func play(voice: String = "", volume: float = 0.5, pitch: float = 1.0) -> void:
	if not VOICES.has(voice):
		return
	var spec: Dictionary = VOICES[voice]
	var dur: float = float(spec["dur"])
	var f0: float = float(spec["f0"]) * pitch
	var f1: float = float(spec["f1"]) * pitch
	var sample_rate := 22050
	var n := int(dur * sample_rate)
	if n <= 0:
		return
	var data := PackedByteArray()
	data.resize(n)
	for idx in range(n):
		var t := float(idx) / float(sample_rate)
		var frac := t / dur
		var freq := lerpf(f0, f1, frac)
		var ph := t * freq
		var val := 0.0
		match str(spec["wave"]):
			"square":
				val = -1.0
				if fmod(ph, 1.0) < 0.5:
					val = 1.0
			"saw":
				val = fmod(ph, 1.0) * 2.0 - 1.0
			"noise":
				val = randf() * 2.0 - 1.0
			_:
				val = sin(ph * TAU)
		var env := 1.0 - frac
		var v := int(clampf(val * env * volume * vol, -1.0, 1.0) * 127.0)
		data[idx] = v + 128
	var bytes := PackedByteArray()
	for b in data:
		bytes.append(b)
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_8_BITS
	stream.mix_rate = sample_rate
	stream.data = bytes
	var p := AudioStreamPlayer.new()
	p.stream = stream
	p.volume_db = linear_to_db(clampf(volume * vol, 0.01, 1.0))
	p.bus = "Master"
	add_child(p)
	p.play()
	p.finished.connect(p.queue_free)

func play_at(voice: String, wx: int, wy: int) -> void:
	var h: Variant = STATE.hero()
	if h == null:
		play(voice)
		return
	var d := Rng.dist(wx, wy, int(h["pos"]["x"]), int(h["pos"]["y"]))
	var atten := clampf(1.0 - float(d) / 14.0, 0.0, 1.0)
	if atten <= 0.02:
		return
	play(voice, atten * atten)
