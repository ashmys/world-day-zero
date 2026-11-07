extends Node

var failures: int = 0
var dev_mode0: bool = false

func check(cond: bool, label: String) -> void:
	if cond:
		print("PASS: " + label)
	else:
		failures += 1
		print("FAIL: " + label)

func backup_ach() -> void:
	if FileAccess.file_exists("user://ach.cfg"):
		var txt := FileAccess.get_file_as_string("user://ach.cfg")
		var f := FileAccess.open("user://ach.cfg.bak", FileAccess.WRITE)
		f.store_string(txt)
		f.close()

func restore_ach() -> void:
	if FileAccess.file_exists("user://ach.cfg.bak"):
		var txt := FileAccess.get_file_as_string("user://ach.cfg.bak")
		var f := FileAccess.open("user://ach.cfg", FileAccess.WRITE)
		f.store_string(txt)
		f.close()
		DirAccess.remove_absolute("user://ach.cfg.bak")

func reset_ach() -> void:
	Ach.earned = {}
	Ach.seen = {}
	Ach.endings = {}
	Ach.counters = {"kills": 0, "bosses": 0, "gold": 0, "buys": 0, "floors": 0, "steps": 0, "towns": 0, "lairs": 0, "deaths": 0}
	Ach.seeds = []
	Ach.loaded = 0
	Ach.save_ach()

func bag_use_count(h: Dictionary) -> int:
	var n := 0
	for it in h["bag"]:
		if it is Dictionary and str(it.get("kind", "")) == "use":
			n += 1
	return n

func _ready() -> void:
	await get_tree().process_frame
	print("=== TESTPROG START ===")
	backup_ach()
	dev_mode0 = bool(SET.getv("dev_mode"))
	SET.setv("dev_mode", false)
	reset_ach()
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "test-prog-1"})
	check(STATE.state != null, "prog state created")
	var h0 = STATE.hero()
	var gold0 := int(h0["gold"])
	var vit0 := int(h0["stats"]["vit"])
	var use0 := bag_use_count(h0)
	var w0 = h0["gear"].get("hand_r", null)
	check(w0 != null and int(w0["tier"]) == 1, "baseline weapon tier 1")
	check(Ach.perk_active("gold") == 0, "no perks before earn")
	check(not Ach.ach_earn("nope"), "unknown feat rejected")
	check(Ach.ach_earn("slay10"), "slay10 earned")
	check(Ach.ach_earn("boss5"), "boss5 earned")
	check(Ach.ach_earn("slay50"), "slay50 earned")
	check(Ach.ach_earn("slay200"), "slay200 earned")
	check(not Ach.ach_earn("slay10"), "slay10 not earned twice")
	check(Ach.perk_active("gold") == 30, "perk gold 30")
	check(Ach.perk_active("vit") == 1, "perk vit 1")
	check(Ach.perk_active("potion") == 1, "perk potion 1")
	check(Ach.perk_active("gear") == 1, "perk gear 1")
	check(Ach.perk_active("luk") == 0, "perk luk absent")
	check(int(Hero.perk_list().get("gold", 0)) == 30, "hero perk_list matches ach perk_list")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "test-prog-1"})
	var h1 = STATE.hero()
	check(int(h1["gold"]) == gold0 + 30, "perk gold applied: " + str(gold0) + " -> " + str(int(h1["gold"])))
	check(int(h1["stats"]["vit"]) == vit0 + 1, "perk vit applied: " + str(vit0) + " -> " + str(int(h1["stats"]["vit"])))
	check(bag_use_count(h1) == use0 + 1, "perk potion applied: " + str(use0) + " -> " + str(bag_use_count(h1)))
	var w1 = h1["gear"].get("hand_r", null)
	check(w1 != null and int(w1["tier"]) == 2, "perk gear tier 2")
	Ach.endings = {}
	check(UiAch.mode_locked("easy") == null, "easy never locked")
	check(UiAch.mode_locked("normal") == null, "normal never locked")
	check(UiAch.mode_locked("roleplay") == null, "roleplay never locked")
	check(UiAch.mode_locked("random") == null, "random never locked")
	check(UiAch.mode_locked("hard") == "win1", "hard locked by win1")
	check(UiAch.mode_locked("nightmare") == "hard1", "nightmare locked by hard1")
	check(UiAch.mode_locked("custom") == "win1", "custom locked by win1")
	check(not Ach.mode_unlocked("hard"), "hard locked")
	check(Ach.mode_lock_txt("hard") == "Get any ending on Normal to unlock.", "hard lock text")
	Ach.endings["normal"] = 1
	check(Ach.mode_unlocked("hard"), "hard unlocked by normal ending")
	check(UiAch.mode_locked("hard") == null, "hard mode_locked null after unlock")
	check(not Ach.mode_unlocked("nightmare"), "nightmare still locked")
	Ach.endings["hard"] = 1
	check(Ach.mode_unlocked("nightmare"), "nightmare unlocked by hard ending")
	Ach.endings = {}
	check(not Ach.mode_unlocked("custom"), "custom locked with no endings")
	Ach.endings["random"] = 1
	check(Ach.mode_unlocked("custom"), "custom unlocked by any ending")
	Ach.endings = {}
	SET.setv("dev_mode", true)
	check(Ach.mode_unlocked("hard"), "dev_mode unlocks all modes")
	check(Ach.ach_blocked(), "dev_mode blocks achievements")
	check(not Ach.ach_earn("win1"), "ach earn blocked in dev_mode")
	check(not Ach.earned.has("win1"), "blocked earn not recorded")
	SET.setv("dev_mode", false)
	check(not Ach.ach_blocked(), "dev_mode off unblocks")
	STATE.state["dev_run"] = 1
	check(Ach.ach_blocked(), "dev_run blocks achievements")
	STATE.state["dev_run"] = 0
	check(not Ach.ach_blocked(), "dev_run cleared")
	Ach.seen = {}
	Ach.ach_see_end("slay_g")
	Ach.ach_see_end("ally_b")
	check(Ach.seen.has("slay_g"), "seen key recorded")
	check(not Ach.earned.has("end3"), "end3 not yet")
	Ach.ach_see_end("seal_g")
	check(Ach.earned.has("end3"), "end3 at 3 endings")
	check(not Ach.earned.has("end8"), "end8 not yet")
	for key in ["slay_b", "ally_g", "seal_b", "absorb_g", "absorb_b"]:
		Ach.ach_see_end(key)
	check(Ach.earned.has("end8"), "end8 at 8 endings")
	check(Ach.perk_active("skill") == 1, "end3 grants skill perk")
	Ach.seeds = []
	Ach.ach_note_seed("seed-a")
	Ach.ach_note_seed("seed-b")
	check(not Ach.earned.has("seeds3"), "seeds3 not yet")
	Ach.ach_note_seed("seed-c")
	Ach.ach_note_seed("seed-a")
	check(Ach.earned.has("seeds3"), "seeds3 at 3 seeds")
	check(Ach.seeds.size() == 3, "seed dedup: " + str(Ach.seeds.size()))
	Ach.endings = {}
	check(UiAch.mode_locked("hard") == "win1", "ui mode_locked hard")
	check(UiAch.mode_locked("nightmare") == "hard1", "ui mode_locked nightmare")
	check(UiAch.mode_locked("normal") == null, "ui mode_locked normal null")
	Ach.endings["normal"] = 1
	check(UiAch.mode_locked("hard") == null, "ui mode_locked hard null after unlock")
	UiAch.open_panel()
	check(UI.modal_open(), "ach panel opens")
	UI.close_modal()
	check(not UI.modal_open(), "ach panel closes")
	Store.start_run({"mode": "normal", "origin": "reborn", "cls": "sword", "race": "human", "ex": {}, "seed": "test-prog-2"})
	check(STATE.state.get("camp_stages", null) == null, "camp stages lazy")
	var cs: Variant = Quests.camp_stage_ensure()
	check(cs != null, "camp stages ensured")
	var list: Array = cs["list"]
	var size := int(STATE.state["size"])
	var total := clampi(size + 3, 6, 9)
	var extras := total - size
	check(list.size() == total, "stage list size " + str(list.size()) + " == " + str(total))
	var extra_count := 0
	for st in list:
		if str(st["kind"]) != "act":
			extra_count += 1
	check(extra_count == extras, "extra stage count " + str(extra_count) + " == " + str(extras))
	var act_stage := false
	for st in list:
		if str(st["kind"]) == "act" and str(st["id"]) == "a1g":
			act_stage = true
	check(act_stage, "act stage a1g present")
	check(int(cs["idx"]) == 0, "camp idx starts 0")
	check(Quests.camp_stage_cur() == list[0], "camp cur is first stage")
	var h = STATE.hero()
	var hx := int(h["pos"]["x"])
	var hy := int(h["pos"]["y"])
	var fetch_st: Dictionary = list[0]
	fetch_st["kind"] = "fetch"
	fetch_st["token"] = "wardensigil"
	fetch_st["x"] = hx + 4
	fetch_st["y"] = hy
	fetch_st["name"] = "Recover the Warden Sigil"
	fetch_st["txt"] = "test"
	fetch_st["placed"] = 0
	fetch_st["done"] = 0
	Quests.camp_stage_tick()
	check(int(fetch_st.get("placed", 0)) == 1, "fetch token placed")
	var ground_hit := false
	var token_item: Variant = null
	for g in WORLD.world["ground"]:
		if g is Dictionary and (g as Dictionary).get("it", null) is Dictionary and str(g["it"].get("qst", "")) == "wardensigil":
			ground_hit = true
			token_item = g["it"]
	check(ground_hit, "token on ground")
	check(token_item != null and str(token_item["kind"]) == "trinket", "token item is trinket")
	var fame0 := int(h["fame"])
	h["bag"].append(token_item)
	check(Quests.camp_token_in_bag("wardensigil"), "token in bag")
	Quests.camp_stage_tick()
	check(int(fetch_st["done"]) == 1, "fetch stage complete")
	check(int(h["fame"]) == fame0 + 1, "stage fame +1")
	check(not Quests.camp_token_in_bag("wardensigil"), "token consumed from bag")
	check(int(cs["idx"]) == 1, "camp idx advanced after fetch")
	var st1: Dictionary = list[1]
	st1["kind"] = "explore"
	st1["x"] = hx
	st1["y"] = hy
	st1["done"] = 0
	Quests.camp_stage_tick()
	check(int(st1["done"]) == 1, "explore stage completes at range")
	check(int(cs["idx"]) == 2, "camp idx advanced after explore")
	var st2: Dictionary = list[2]
	st2["kind"] = "talk"
	st2["role"] = "elder"
	st2["role_alt"] = "heal"
	st2["x"] = hx
	st2["y"] = hy
	st2["done"] = 0
	Quests.campaign_stage_talk({"x": hx + 100, "y": hy, "role": "elder", "hp": 10, "spec": 0})
	check(int(st2["done"]) == 0, "far npc does not complete talk stage")
	Quests.campaign_stage_talk({"x": hx, "y": hy, "role": "bandit", "hp": 10, "spec": 0})
	check(int(st2["done"]) == 0, "wrong role npc does not complete talk stage")
	Quests.campaign_stage_talk({"x": hx, "y": hy, "role": "elder", "hp": 10, "spec": 0})
	check(int(st2["done"]) == 1, "talk stage completes via npc talk")
	check(int(cs["idx"]) == 3, "camp idx advanced after talk")
	var st3: Dictionary = list[3]
	st3["kind"] = "descend"
	st3["x"] = hx
	st3["y"] = hy
	st3["done"] = 0
	Quests.camp_stage_tick()
	check(int(st3["done"]) == 0, "descend blocked on surface")
	WORLD.swap_world_layer(1)
	check(WORLD.z() >= 1, "underground layer reached")
	Quests.camp_stage_tick()
	check(int(st3["done"]) == 1, "descend stage completes underground")
	WORLD.swap_world_layer(0)
	check(WORLD.z() == 0, "surface layer restored")
	check(int(cs["idx"]) == 4, "camp idx advanced after descend")
	var st4: Dictionary = list[4]
	st4["kind"] = "explore"
	st4["x"] = hx
	st4["y"] = hy
	st4["done"] = 0
	STATE.state["quests"]["side"] = []
	Quests.quest_tick()
	check(int(st4["done"]) == 1, "quest_tick drives camp stage tick")
	check(int(cs["idx"]) == 5, "camp idx advanced via quest_tick")
	Ach.counters["buys"] = 10
	Ach.counters["towns"] = 5
	Ach.counters["lairs"] = 3
	Ach.counters["floors"] = 10
	Ach.counters["steps"] = 1000
	Ach.counters["kills"] = 200
	Ach.ach_count()
	check(Ach.earned.has("trader"), "trader via counter")
	check(Ach.earned.has("town5"), "town5 via counter")
	check(Ach.earned.has("lair3"), "lair3 via counter")
	check(Ach.earned.has("deep10"), "deep10 via counter")
	check(Ach.earned.has("walk1k"), "walk1k via counter")
	check(Ach.earned.has("slay200"), "slay200 via counter")
	h["gold"] = 600
	STATE.state["turn"] = 100
	Ach.ach_count()
	check(Ach.earned.has("rich"), "rich via gold")
	check(Ach.earned.has("surv100"), "surv100 via turn")
	STATE.state["act"] = 5
	Ach.ach_count()
	check(Ach.earned.has("act5"), "act5 via act")
	STATE.state["act"] = 1
	while (h["bag"] as Array).size() < 10:
		h["bag"].append(Items.gen_item(1, "trinket"))
	Ach.ach_count()
	check(Ach.earned.has("cart"), "cart via bag size")
	check(Ach.unlock_list().has("fallen"), "fallen origin via end3")
	check(Ach.unlock_list().has("gatecrash"), "gatecrash origin via deep10")
	Ach.seeds.clear()
	Ach.note_run_start()
	check(Ach.earned.has("run1"), "run1 via note_run_start")
	check(Ach.seeds.size() == 1 and str(Ach.seeds[0]) == str(STATE.state["seed_text"]), "note_run_start records seed")
	STATE.state["phase"] = "play"
	STATE.hero()["karma"] = 0
	Ach.endings = {}
	Ach.seen = {}
	Quests.finish_run("slay")
	check(str(STATE.state["phase"]) == "done", "finish_run done")
	check(Ach.seen.has("slay_b"), "ending seen slay_b")
	check(int(Ach.endings.get("normal", 0)) == 1, "normal ending counted")
	check(Ach.earned.has("win1"), "win1 earned")
	check(Ach.mode_unlocked("hard"), "hard unlocked after finish")
	UI.close_modal()
	STATE.state["phase"] = "play"
	STATE.hero()["karma"] = 3
	Quests.finish_run("ally")
	check(Ach.seen.has("ally_g"), "good karma ending sign recorded")
	UI.close_modal()
	var snap := Ach.ach_snapshot()
	Ach.earned = {}
	var add := Ach.ach_merge(snap)
	check(add > 0, "merge adds entries: " + str(add))
	check(Ach.earned.has("slay10"), "merge restores earned")
	Ach.save_ach()
	Ach.earned = {}
	Ach.load_ach()
	check(Ach.earned.has("slay10"), "earned persists")
	check(Ach.seen.has("slay_b"), "seen persists")
	check(int(Ach.endings.get("normal", 0)) >= 1, "endings persist")
	SET.setv("dev_mode", dev_mode0)
	restore_ach()
	print("=== TESTPROG DONE — failures: " + str(failures) + " ===")
	var exit_code := 0
	if failures > 0:
		exit_code = 1
	get_tree().quit(exit_code)
