extends Node

var failures: int = 0

func check(cond: bool, label: String) -> void:
	if cond:
		print("PASS: " + label)
	else:
		failures += 1
		print("FAIL: " + label)

func _ready() -> void:
	await get_tree().process_frame
	print("=== TESTBGM START ===")
	var music_on_old: bool = bool(SET.getv("music_on"))
	var music_vol_old: int = int(SET.getv("music_vol"))
	SET.setv("music_on", true)
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "bgm-seed-1"})
	check(STATE.state != null, "run booted")
	check(BGM.noise_buf.size() == 8820, "drum noise buffer built")
	check(BGM.kind == null, "bgm silent before start")
	check(int(SET.getv("music_vol")) == 70, "music_vol default 70")
	check(bool(SET.getv("music_on")), "music_on default on")
	SET.setv("music_vol", 70)
	check(absf(BGM.mus_vol_now() - 0.595) < 0.01, "music volume math mus/100*0.85")
	BGM.set_kind("game")
	check(BGM.kind == "game", "kind game set")
	check(BGM.tempo == 96, "game tempo 96")
	check(BGM.running, "scheduler running")
	check(BGM.bar_idx == 1, "bar 0 scheduled")
	check(BGM.last_stream != null and BGM.last_stream.data.size() > 0, "bar 0 audio generated")
	var g0 := BGM.render_bar_sync(0)
	var game_len: int = g0.data.size()
	check(game_len > 0, "game bar audio generated")
	var r1: int = BGM.rng_for(5)
	var r2: int = BGM.rng_for(5)
	check(r1 == r2 and r1 >= 0, "rng_for deterministic")
	var lp: String = BGM.last_prog
	var s1 := BGM.render_bar_sync(5)
	BGM.last_prog = lp
	var s2 := BGM.render_bar_sync(5)
	check(s1.data == s2.data, "bar render deterministic")
	check(s1.data.size() == game_len, "game bar length stable")
	BGM.set_kind("menu")
	check(BGM.tempo == 68, "menu tempo 68")
	check(BGM.run_id == 2, "run id bumps per start")
	var ms := BGM.render_bar_sync(0)
	check(ms.data.size() > game_len, "menu bar longer than game bar")
	BGM.set_kind("cave")
	check(BGM.tempo == 96, "cave kind uses game arrangement")
	check(BGM.render_bar_sync(0).data.size() == game_len, "cave bar length matches game")
	BGM._process(3.0)
	check(BGM.bar_idx == 2, "bar 1 swapped in")
	check(BGM.last_stream != null and BGM.last_stream.data.size() > 0, "scheduled bar audio generated")
	BGM._process(3.0)
	check(BGM.bar_idx == 3, "bar 2 swapped in")
	check(BGM.players[0] is AudioStreamPlayer and BGM.players[1] is AudioStreamPlayer, "two music players")
	BGM.set_kind("")
	check(BGM.kind == null, "empty kind stops")
	check(not BGM.running, "scheduler stopped")
	SET.setv("music_on", false)
	BGM.set_kind("game")
	check(BGM.kind == "game" and not BGM.running, "music off gates scheduling")
	SET.setv("music_on", true)
	BGM._process(0.016)
	check(BGM.running, "music on resumes scheduling")
	BGM.set_kind("")
	SET.setv("music_on", music_on_old)
	SET.setv("music_vol", music_vol_old)
	var h = STATE.hero()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	var c0: int = SFX.get_child_count()
	SFX.play_at("step", hx + 40, hy)
	check(SFX.get_child_count() == c0, "far play_at attenuates out")
	SFX.play_at("step", hx + 1, hy)
	check(SFX.get_child_count() == c0 + 1, "near play_at spawns voice")
	print("=== TESTBGM DONE — failures: " + str(failures) + " ===")
	var exit_code := 0
	if failures > 0:
		exit_code = 1
	get_tree().quit(exit_code)
