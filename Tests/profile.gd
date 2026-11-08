class_name GameProfiler
extends Node

var frames_total: int = 600
var turns_total: int = 100
var frame_ticks: int = 0
var frame_ms_samples: Array[float] = []
var process_ms_samples: Array[float] = []
var setup_ms_samples: Array[float] = []
var turn_us_samples: Array[int] = []
var draw_calls_max: int = 0
var mem_start: int = 0
var mem_max: int = 0
var last_frame_ms: float = 0.0
var skip_first_slice: bool = false
var phase: String = "frames"
var frames_done: int = 0
var turns_done: int = 0
var failures: int = 0
var slice_proc: Array[float] = []
var slice_frame: Array[float] = []
var turns_requested: int = 0
var in_turn: bool = false
var cur_turn_frames: int = 0
var turn_frame_counts: Array[int] = []

func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		var parts := str(arg).split("=", true, 1)
		if parts[0] == "--profile-frames":
			frames_total = maxi(10, int(parts[1]))
		elif parts[0] == "--profile-turns":
			turns_total = maxi(1, int(parts[1]))
	await get_tree().process_frame
	print("=== PROFILE START (mode=" + DisplayServer.get_name() + ") ===")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "profile-seed"})
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	h["hp"] = int(derived["hp_max"])
	mem_start = int(Performance.get_monitor(Performance.MEMORY_STATIC))
	mem_max = mem_start
	frame_ticks = Time.get_ticks_usec()

func _process(_delta: float) -> void:
	if STATE.state == null:
		return
	var now := Time.get_ticks_usec()
	var frame_ms := float(now - frame_ticks) / 1000.0
	frame_ticks = now
	last_frame_ms = frame_ms
	if phase == "frames":
		if frames_done > 5:
			frame_ms_samples.append(frame_ms)
			process_ms_samples.append(Performance.get_monitor(Performance.TIME_PROCESS))
			setup_ms_samples.append(RenderingServer.get_frame_setup_time_cpu())
			var mem := Performance.get_monitor(Performance.MEMORY_STATIC)
			if mem > mem_max:
				mem_max = int(mem)
			var dc := Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)
			if dc > draw_calls_max:
				draw_calls_max = int(dc)
		frames_done += 1
		if frames_done >= frames_total:
			phase = "turns"
			print("--- frame sampling done: " + str(frames_total) + " frames ---")
			_turn_burst()
			phase = "sliced"
			skip_first_slice = true
			Turn.frame_budget_us = 2500
			print("--- sliced turns: " + str(turns_total) + " requests at " + str(Turn.frame_budget_us) + "us/frame ---")
		return
	if phase == "sliced":
		_slice_step()
		return
	if STATE.state.get("sleep", null) != null:
		Turn.sleep_process(6)

func _slice_step() -> void:
	if skip_first_slice:
		skip_first_slice = false
		Turn.pump()
		return
	Turn.pump()
	var busy := Turn.turn_busy() or WORLD.fov_busy()
	if busy:
		if in_turn:
			cur_turn_frames += 1
		slice_proc.append(Performance.get_monitor(Performance.TIME_PROCESS))
		slice_frame.append(last_frame_ms)
		return
	if in_turn:
		turn_frame_counts.append(cur_turn_frames)
		in_turn = false
	if STATE.state.get("dying", 0):
		print("hero died during sliced turns at request " + str(turns_requested))
		_report()
		get_tree().quit(failures)
		return
	if turns_requested >= turns_total:
		_report()
		get_tree().quit(failures)
		return
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	h["hp"] = int(derived["hp_max"])
	Turn.end_turn()
	turns_requested += 1
	in_turn = true
	cur_turn_frames = 1
	slice_proc.append(Performance.get_monitor(Performance.TIME_PROCESS))
	slice_frame.append(last_frame_ms)

func _turn_burst() -> void:
	var h = STATE.hero()
	var derived := Hero.calc_derived(h)
	print("--- turn burst: " + str(turns_total) + " end_turn calls ---")
	for i in range(turns_total):
		h["hp"] = int(derived["hp_max"])
		var t0 := Time.get_ticks_usec()
		Turn.end_turn()
		var dt := Time.get_ticks_usec() - t0
		turn_us_samples.append(dt)
		if STATE.state.get("dying", 0):
			print("hero died at turn " + str(i) + ", stopping burst")
			break
	turns_done = turn_us_samples.size()

func _pctl(samples: Array[float], p: float) -> float:
	if samples.is_empty():
		return 0.0
	var sorted := samples.duplicate()
	sorted.sort()
	var idx := int(clamp(float(sorted.size() - 1) * p, 0.0, float(sorted.size() - 1)))
	return sorted[idx]

func _avg(samples: Array[float]) -> float:
	if samples.is_empty():
		return 0.0
	var sum := 0.0
	for s in samples:
		sum += s
	return sum / float(samples.size())

func _report() -> void:
	print("=== PROFILE REPORT ===")
	print("display=" + DisplayServer.get_name())
	if frame_ms_samples.size() > 0:
		print("frame_ms avg=%.2f p50=%.2f p95=%.2f max=%.2f" % [_avg(frame_ms_samples), _pctl(frame_ms_samples, 0.5), _pctl(frame_ms_samples, 0.95), _pctl(frame_ms_samples, 1.0)])
		print("process_ms avg=%.3f p50=%.3f p95=%.3f max=%.3f" % [_avg(process_ms_samples), _pctl(process_ms_samples, 0.5), _pctl(process_ms_samples, 0.95), _pctl(process_ms_samples, 1.0)])
		print("setup_ms avg=%.3f max=%.3f" % [_avg(setup_ms_samples), _pctl(setup_ms_samples, 1.0)])
	if turn_us_samples.size() > 0:
		var turn_ms: Array[float] = []
		for us in turn_us_samples:
			turn_ms.append(float(us) / 1000.0)
		print("turn_ms avg=%.2f p50=%.2f p95=%.2f max=%.2f (n=%d)" % [_avg(turn_ms), _pctl(turn_ms, 0.5), _pctl(turn_ms, 0.95), _pctl(turn_ms, 1.0), turns_done])
	print("draw_calls_max=" + str(draw_calls_max))
	if turn_frame_counts.size() > 0:
		var tf_avg := 0.0
		var tf_max := 0
		for c in turn_frame_counts:
			tf_avg += float(c)
			if c > tf_max:
				tf_max = c
		tf_avg /= float(turn_frame_counts.size())
		print("sliced frames/turn avg=%.1f max=%d (n=%d)" % [tf_avg, tf_max, turn_frame_counts.size()])
	if slice_proc.size() > 0:
		print("sliced proc_ms avg=%.3f p50=%.3f p95=%.3f max=%.3f (budget %dus/frame)" % [_avg(slice_proc), _pctl(slice_proc, 0.5), _pctl(slice_proc, 0.95), _pctl(slice_proc, 1.0), Turn.frame_budget_us])
	if slice_frame.size() > 0:
		print("sliced frame_ms avg=%.2f p50=%.2f p95=%.2f max=%.2f" % [_avg(slice_frame), _pctl(slice_frame, 0.5), _pctl(slice_frame, 0.95), _pctl(slice_frame, 1.0)])
		var fp95 := _pctl(slice_frame, 0.95)
		if fp95 > 8.5:
			print("FAIL: sliced frame p95 %.2fms exceeds vsync headroom" % fp95)
			failures += 1
	print("mem_static start=%.1fMB max=%.1fMB growth=%.1fMB" % [float(mem_start) / 1048576.0, float(mem_max) / 1048576.0, float(mem_max - mem_start) / 1048576.0])
	var phys := OS.get_memory_info()
	print("mem_physical free=%.0fMB avail=%.0fMB" % [float(phys["free"]) / 1048576.0, float(phys["available"]) / 1048576.0])
	var proc_avg := _avg(process_ms_samples)
	if frame_ms_samples.size() > 0 and proc_avg > 3.0:
		print("FAIL: process budget exceeded (avg %.3fms > 3ms)" % proc_avg)
		failures += 1
	elif frame_ms_samples.size() > 0 and proc_avg > 1.0:
		print("WARN: process avg %.3fms above 1ms target" % proc_avg)
	if float(mem_max - mem_start) / 1048576.0 > 256.0:
		print("FAIL: memory growth over 256MB")
		failures += 1
	print("=== PROFILE DONE failures=%d ===" % failures)
