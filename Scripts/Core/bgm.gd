class_name Bgm
extends Node

const SAMPLE_RATE: int = 22050
const START_DELAY: float = 0.12
const LOOKAHEAD: float = 2.0
const TAIL: float = 0.05
const RENDER_BUDGET: int = 2000

const SCALES: Dictionary = {
	"dorian": [0, 2, 3, 5, 7, 9, 10],
	"aeolian": [0, 2, 3, 5, 7, 8, 10],
	"ionian": [0, 2, 4, 5, 7, 9, 11],
	"mixolydian": [0, 2, 4, 5, 7, 9, 10],
}
const PROGS: Array = [[0, 5, 3, 6], [0, 3, 5, 6], [0, 6, 5, 4], [0, 4, 5, 3], [0, 2, 5, 6], [0, 5, 6, 4]]
const DRONE_ROOTS: Array = [0, 2, 3, 5]

var kind: Variant = null
var tempo: int = 96
var root: int = 0
var run_id: int = 0
var bar_idx: int = 0
var last_prog: String = ""
var running: bool = false
var bar_acc: float = 0.0
var next_bar_t: float = 0.0
var cur: int = 0
var players: Array = []
var standby: AudioStreamWAV = null
var last_stream: AudioStreamWAV = null
var noise_buf: PackedFloat32Array = PackedFloat32Array()
var job_active: bool = false
var job_n: int = 0
var job_pos: int = 0
var job_phase: int = 0
var job_qpos: int = 0
var job_prerender: bool = false
var job_notes: Array = []
var job_drums: Array = []
var job_buf: PackedFloat32Array = PackedFloat32Array()
var job_bytes: PackedByteArray = PackedByteArray()

func _ready() -> void:
	var nl := int(0.4 * float(SAMPLE_RATE))
	noise_buf.resize(nl)
	for idx in range(nl):
		noise_buf[idx] = STATE.rng.rnd() * 2.0 - 1.0
	var p1 := AudioStreamPlayer.new()
	var p2 := AudioStreamPlayer.new()
	p1.bus = "Master"
	p2.bus = "Master"
	add_child(p1)
	add_child(p2)
	players = [p1, p2]
	_apply_vol()

func _process(delta: float) -> void:
	if job_active:
		_job_step(RENDER_BUDGET)
	if kind == null:
		return
	_apply_vol()
	if not bool(SET.getv("music_on")):
		if running:
			_stop_sched()
		return
	if not running:
		_begin_sched()
		return
	bar_acc += delta
	if not job_active and standby == null and bar_acc + LOOKAHEAD >= next_bar_t:
		start_job(bar_idx, 0.0, true)
	var guard := 0
	while bar_acc >= next_bar_t and guard < 4:
		guard += 1
		_swap_in()
		next_bar_t += bar_dur()
		bar_idx += 1

func set_kind(k: Variant = null) -> void:
	var nk: Variant = null
	if k != null and str(k) != "":
		nk = str(k)
	if nk == kind:
		return
	kind = nk
	if kind == null:
		_stop_sched()
		return
	if not bool(SET.getv("music_on")):
		_stop_sched()
		return
	_begin_sched()

func stop() -> void:
	kind = null
	_stop_sched()

func apply_vol() -> void:
	_apply_vol()

func mus_vol_now() -> float:
	var v := float(SET.getv("music_vol")) / 100.0
	v = clampf(v, 0.0, 1.0)
	return v * 0.85

func bar_dur() -> float:
	return 60.0 / float(tempo) * 4.0

func rng_for(bi: int) -> int:
	var base := "unknown-world"
	if STATE.state != null:
		base = str(STATE.state["seed_text"])
	return Rng.hash_str(base + "|bgm|" + str(kind) + "|" + str(run_id) + "|" + str(bi))

func base_freq(step: int) -> float:
	return 146.83 * pow(2.0, float(step) / 12.0)

func scale_note(mode: String, deg: int) -> int:
	var sc: Array = SCALES.get(mode, SCALES["aeolian"])
	var oct := int(floor(float(deg) / 7.0))
	var idx := deg % 7
	if idx < 0:
		idx += 7
	return int(sc[idx]) + 12 * oct

func render_bar_sync(bi: int, lead: float = 0.0) -> AudioStreamWAV:
	start_job(bi, lead, false)
	while job_active:
		_job_step(1 << 28)
	return last_stream

func start_job(bi: int, lead: float, prerender: bool) -> void:
	var lead_n := int(round(lead * float(SAMPLE_RATE)))
	var events: Array = []
	var drums: Array = []
	_schedule_events(events, drums, bi)
	var n := lead_n + int(ceil((bar_dur() + TAIL) * float(SAMPLE_RATE)))
	job_buf = PackedFloat32Array()
	job_buf.resize(n)
	job_notes = []
	job_drums = []
	for ev in events:
		var dur := maxf(0.05, float(ev["d"]))
		var vol := maxf(0.0002, float(ev["v"]))
		var st := lead_n + int(round(float(ev["t"]) * float(SAMPLE_RATE)))
		var ln := int(dur * float(SAMPLE_RATE))
		job_notes.append({
			"start": st,
			"end": mini(st + ln, n),
			"fq": maxf(20.0, float(ev["f"])),
			"wave": str(ev["w"]),
			"atk_n": int(round(0.015 * float(SAMPLE_RATE))),
			"atk_r": pow(vol / 0.0001, 1.0 / (0.015 * float(SAMPLE_RATE))),
			"dec_r": pow(0.0001 / vol, 1.0 / (maxf(0.001, dur - 0.015) * float(SAMPLE_RATE))),
			"ph": 0.0,
			"env": 0.0001,
		})
	for ev2 in drums:
		var vol2 := maxf(0.0002, float(ev2["v"]))
		var cutoff := maxf(40.0, float(ev2["c"]))
		var st2 := lead_n + int(round(float(ev2["t"]) * float(SAMPLE_RATE)))
		job_drums.append({
			"start": st2,
			"end": mini(st2 + int(round(0.15 * float(SAMPLE_RATE))), n),
			"alpha": 1.0 - exp(-TAU * cutoff / float(SAMPLE_RATE)),
			"dec_r": pow(0.0001 / vol2, 1.0 / (0.12 * float(SAMPLE_RATE))),
			"hold_n": int(round(0.12 * float(SAMPLE_RATE))),
			"lp": 0.0,
			"env": vol2,
		})
	job_n = n
	job_pos = 0
	job_phase = 0
	job_qpos = 0
	job_prerender = prerender
	job_active = true

func _job_step(budget: int) -> void:
	if not job_active:
		return
	var n := job_n
	if job_phase == 0:
		var pos := job_pos
		var stop_x := mini(pos + budget, n)
		var noise_len := noise_buf.size()
		for note in job_notes:
			var st0: int = int(note["start"])
			var en: int = int(note["end"])
			var s0 := maxi(st0, pos)
			var s1 := mini(en, stop_x)
			if s1 <= s0:
				continue
			var wave := str(note["wave"])
			var inc: float = float(note["fq"]) / float(SAMPLE_RATE)
			var ph: float = float(note["ph"])
			var env: float = float(note["env"])
			var atk_n: int = int(note["atk_n"])
			var atk_r: float = float(note["atk_r"])
			var dec_r: float = float(note["dec_r"])
			for i in range(s0, s1):
				var tt := i - st0
				if tt < atk_n:
					env *= atk_r
				else:
					env *= dec_r
				ph += inc
				if ph >= 1.0:
					ph -= 1.0
				var val := -1.0
				if wave == "tri":
					val = 4.0 * absf(ph - 0.5) - 1.0
				elif ph < 0.5:
					val = 1.0
				job_buf[i] += val * env
			note["ph"] = ph
			note["env"] = env
		for drum in job_drums:
			var dst0: int = int(drum["start"])
			var den: int = int(drum["end"])
			var ds0 := maxi(dst0, pos)
			var ds1 := mini(den, stop_x)
			if ds1 <= ds0:
				continue
			var alpha: float = float(drum["alpha"])
			var ddec_r: float = float(drum["dec_r"])
			var denv: float = float(drum["env"])
			var lp: float = float(drum["lp"])
			var hold_n: int = int(drum["hold_n"])
			for i in range(ds0, ds1):
				var tt2 := i - dst0
				if tt2 < hold_n:
					denv *= ddec_r
				else:
					denv = 0.0001
				lp += (noise_buf[tt2 % noise_len] - lp) * alpha
				job_buf[i] += lp * denv
			drum["env"] = denv
			drum["lp"] = lp
		job_pos = stop_x
		if stop_x >= n:
			job_phase = 1
			job_qpos = 0
			job_bytes.resize(n * 2)
	else:
		var qstep := maxi(budget, 8000)
		var qstop := mini(job_qpos + qstep, n)
		for i in range(job_qpos, qstop):
			var v := int(clampf(job_buf[i], -1.0, 1.0) * 32767.0)
			job_bytes[i * 2] = v & 0xFF
			job_bytes[i * 2 + 1] = (v >> 8) & 0xFF
		job_qpos = qstop
		if qstop >= n:
			var stream := AudioStreamWAV.new()
			stream.format = AudioStreamWAV.FORMAT_16_BITS
			stream.mix_rate = SAMPLE_RATE
			stream.data = job_bytes
			if job_prerender:
				standby = stream
			last_stream = stream
			job_active = false

func _swap_in() -> void:
	var st: AudioStreamWAV = standby
	standby = null
	if st == null:
		if not job_active:
			start_job(bar_idx, 0.0, false)
		while job_active:
			_job_step(1 << 28)
		st = last_stream
		standby = null
	if st == null:
		return
	var p_old: AudioStreamPlayer = players[cur]
	var p_new: AudioStreamPlayer = players[1 - cur]
	p_new.stream = st
	p_new.play()
	p_old.stop()
	cur = 1 - cur

func _begin_sched() -> void:
	run_id += 1
	bar_idx = 0
	last_prog = ""
	if kind == "menu":
		tempo = 68
	else:
		tempo = 96
	job_active = false
	standby = null
	job_notes = []
	job_drums = []
	bar_acc = 0.0
	next_bar_t = START_DELAY + bar_dur()
	running = true
	_apply_vol()
	var st := render_bar_sync(0, START_DELAY)
	if st == null:
		running = false
		return
	var p_old: AudioStreamPlayer = players[cur]
	var p_new: AudioStreamPlayer = players[1 - cur]
	p_new.stream = st
	p_new.play()
	p_old.stop()
	cur = 1 - cur
	bar_idx = 1

func _stop_sched() -> void:
	running = false
	job_active = false
	standby = null
	for p in players:
		var pl: AudioStreamPlayer = p
		pl.stop()

func _apply_vol() -> void:
	var db := -80.0
	if bool(SET.getv("music_on")):
		var mv := mus_vol_now() * SFX.master_dial()
		if mv > 0.0001:
			db = linear_to_db(mv)
	for p in players:
		var pl: AudioStreamPlayer = p
		pl.volume_db = db

func _schedule_events(events: Array, drums: Array, bi: int) -> void:
	var r := rng_for(bi)
	var sec := _pick_section(r)
	var beat := 60.0 / float(tempo)
	var root_step := root + int(sec["drone"])
	if kind == "menu":
		_schedule_menu(0.0, sec, root_step, beat, r, events, drums)
	else:
		_schedule_game(0.0, sec, root_step, beat, r, events, drums)

func _pick_section(r: int) -> Dictionary:
	var mode := "aeolian"
	var roll_m := float(r % 1000) / 1000.0
	if roll_m < 0.34:
		mode = "dorian"
	elif roll_m < 0.62:
		mode = "aeolian"
	elif roll_m < 0.85:
		mode = "ionian"
	else:
		mode = "mixolydian"
	if kind == "menu" and roll_m > 0.72:
		mode = "dorian"
	var prog_i := int(floor(float((r >> 10) % 1000) / 1000.0 * float(PROGS.size())))
	var prog: Array = PROGS[prog_i]
	var key := _prog_key(prog)
	if key == last_prog:
		prog_i = (prog_i + 1 + int(floor(float((r >> 14) % 997) / 997.0 * float(PROGS.size() - 1)))) % PROGS.size()
		prog = PROGS[prog_i]
		key = _prog_key(prog)
	last_prog = key
	var drone_i := int(floor(float((r >> 18) % 991) / 991.0 * float(DRONE_ROOTS.size())))
	return {"mode": mode, "prog": prog, "drone": int(DRONE_ROOTS[drone_i])}

func _prog_key(prog: Array) -> String:
	var out := ""
	for d in prog:
		out += str(int(d)) + ","
	return out

func _motif(r: int) -> Array:
	var out := []
	var deg := 0
	var steps_n := 4 + int(floor(float((r >> 26) % 991) / 991.0 * 3.0))
	var durs: Array = [1.0, 0.5, 1.5]
	for idx in range(steps_n):
		var mv := float((r >> ((idx * 3 + 2) % 32)) % 977) / 977.0
		if mv < 0.3:
			deg += 1
		elif mv < 0.55:
			deg += 2
		elif mv < 0.75:
			deg -= 1
		elif mv < 0.88:
			deg += 4
		else:
			deg -= 2
		if deg > 9:
			deg -= 7
		if deg < -3:
			deg += 7
		var dur_i := int(floor(float((r >> ((idx * 2 + 9) % 32)) % 877) / 877.0 * 3.0))
		out.append({"deg": deg, "dur": float(durs[dur_i])})
	return out

func _schedule_drone(t0: float, root_step: int, beat: float, vol: float, events: Array) -> void:
	var f0 := base_freq(root_step - 12)
	events.append({"t": t0, "f": f0, "d": beat * 4.0 * 0.98, "v": vol, "w": "tri"})
	events.append({"t": t0, "f": f0 * 1.5, "d": beat * 4.0 * 0.98, "v": vol * 0.5, "w": "tri"})

func _schedule_bass(t0: float, sec: Dictionary, _root_step: int, beat: float, r: int, events: Array) -> void:
	var pat := int(floor(float((r >> 22) % 997) / 997.0 * 3.0))
	var mode := str(sec["mode"])
	var prog: Array = sec["prog"]
	for bt in range(4):
		var deg := int(prog[bt % prog.size()])
		var bf := base_freq(root + scale_note(mode, deg - 7))
		if pat == 0:
			events.append({"t": t0 + float(bt) * beat, "f": bf, "d": beat * 0.85, "v": 0.16, "w": "tri"})
		elif pat == 1:
			events.append({"t": t0 + float(bt) * beat, "f": bf, "d": beat * 0.4, "v": 0.15, "w": "tri"})
			events.append({"t": t0 + float(bt) * beat + beat * 0.5, "f": bf * 1.5, "d": beat * 0.35, "v": 0.11, "w": "tri"})
		elif bt % 2 == 0:
			events.append({"t": t0 + float(bt) * beat, "f": bf, "d": beat * 0.9, "v": 0.16, "w": "tri"})

func _schedule_lead(t0: float, sec: Dictionary, root_step: int, beat: float, r: int, vol: float, harmonize: bool, events: Array) -> void:
	var mot := _motif(r)
	var mode := str(sec["mode"])
	var lead_t := t0
	var total := beat * 4.0
	var idx := 0
	var guard := 0
	while lead_t < t0 + total - 0.01 and guard < 24:
		guard += 1
		var nm: Dictionary = mot[idx % mot.size()]
		var dur := float(nm["dur"]) * beat
		if lead_t + dur > t0 + total:
			dur = t0 + total - lead_t
		var rest := float((r >> ((idx + 5) % 32)) % 977) / 977.0 < 0.12
		if not rest:
			var deg := int(nm["deg"])
			if idx >= mot.size():
				deg += 1
			var fq := base_freq(root_step + scale_note(mode, deg))
			events.append({"t": lead_t, "f": fq, "d": dur * 0.92, "v": vol, "w": "square"})
			if harmonize and idx % 2 == 0:
				events.append({"t": lead_t, "f": base_freq(root_step + scale_note(mode, deg - 2)), "d": dur * 0.9, "v": vol * 0.4, "w": "square"})
		lead_t += dur
		idx += 1

func _schedule_perc(t0: float, beat: float, r: int, heavy: bool, drums: Array) -> void:
	var pat := int(floor(float((r >> 30) % 887) / 887.0 * 2.0))
	for bt in range(4):
		if bt % 2 == 0:
			drums.append({"t": t0 + float(bt) * beat, "v": 0.16, "c": 90.0})
		elif heavy:
			drums.append({"t": t0 + float(bt) * beat, "v": 0.09, "c": 1400.0})
		if heavy and pat == 1:
			drums.append({"t": t0 + float(bt) * beat + beat * 0.5, "v": 0.05, "c": 1400.0})

func _schedule_menu(t0: float, sec: Dictionary, root_step: int, beat: float, r: int, events: Array, drums: Array) -> void:
	_schedule_drone(t0, root_step, beat, 0.1, events)
	_schedule_bass(t0, sec, root_step, beat, r, events)
	_schedule_lead(t0, sec, root_step, beat, r, 0.075, true, events)
	drums.append({"t": t0, "v": 0.05, "c": 90.0})
	if float((r >> (34 % 32)) % 977) / 977.0 < 0.4:
		drums.append({"t": t0 + beat * 2.0, "v": 0.04, "c": 90.0})

func _schedule_game(t0: float, sec: Dictionary, root_step: int, beat: float, r: int, events: Array, drums: Array) -> void:
	_schedule_bass(t0, sec, root_step, beat, r, events)
	var harm := float((r >> (38 % 32)) % 977) / 977.0 < 0.5
	_schedule_lead(t0, sec, root_step, beat, r, 0.09, harm, events)
	_schedule_perc(t0, beat, r, true, drums)
	if float((r >> (40 % 32)) % 977) / 977.0 < 0.3:
		_schedule_drone(t0, root_step, beat, 0.06, events)
