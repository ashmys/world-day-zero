class_name Companion
extends RefCounted

const COMP_MAX: int = 2
const BOND_LOVE: int = 8
const BOND_MARRY: int = 10
const BOND_CAP: int = 10
const AID_CD: int = 40

static func record_of(n: Dictionary) -> Variant:
	for c in STATE.state["npcs"]["comps"]:
		if int(c["ent_id"]) == int(n["id"]):
			return c
	return null

static func is_companion(n: Dictionary) -> bool:
	return record_of(n) != null

static func ent_of(rec: Dictionary) -> Variant:
	for n in WORLD.world["npcs"]:
		if int(n["id"]) == int(rec["ent_id"]):
			return n
	return null

static func recruit(n: Dictionary) -> bool:
	var comps: Array = STATE.state["npcs"]["comps"]
	if record_of(n) != null:
		return false
	if comps.size() >= COMP_MAX:
		LOG.log_line("Recruit failed: party full (" + str(COMP_MAX) + " max). NPC: " + str(n["name"]) + ".", "warn")
		return false
	var rec := {
		"ent_id": int(n["id"]),
		"id": int(n["id"]),
		"name": str(n["name"]),
		"cls": str(n.get("cls", "")),
		"bond": int(n.get("bond", 0)),
		"secret": str(n.get("secret", "")),
	}
	LOG.log_line("Companion recruited: " + str(n["name"]) + " (" + str(n.get("cls", "")) + ").", "good")
	LOG.log_line(str(n["name"]) + " says: I will fight beside you.", "sys")
	comps.append(rec)
	STATE.hero()["comps"] = comps.size()
	return true

static func bond_up(n: Dictionary) -> void:
	var rec: Variant = record_of(n)
	if rec == null:
		return
	rec["bond"] = int(rec.get("bond", 0)) + 1
	if int(rec["bond"]) >= 5:
		Ach.ach_earn("bond5")
	var love: Variant = STATE.state["npcs"].get("love", null)
	if int(rec["bond"]) >= BOND_LOVE and love == null:
		STATE.state["npcs"]["love"] = rec
		Ach.ach_earn("love1")
		LOG.log_line("Romance started: " + str(rec["name"]) + ". Bond " + str(BOND_LOVE) + "+.", "good")
	else:
		LOG.log_line("Companion bond +1: " + str(rec["name"]) + " (bond " + str(rec["bond"]) + ").")

static func dismiss(n: Dictionary) -> void:
	var rec: Variant = record_of(n)
	if rec == null:
		return
	STATE.state["npcs"]["comps"].erase(rec)
	var love: Variant = STATE.state["npcs"].get("love", null)
	if is_same(love, rec):
		STATE.state["npcs"]["love"] = null
		LOG.log_line(str(rec["name"]) + " leaves your party, and your romance ends in quiet heartbreak.", "sys")
	else:
		LOG.log_line(str(rec["name"]) + " leaves your party.", "sys")
	if STATE.hero() != null:
		STATE.hero()["comps"] = (STATE.state["npcs"]["comps"] as Array).size()
	if n.get("anchor", null) != null:
		n["move_tgt"] = {"x": int(n["anchor"]["x"]), "y": int(n["anchor"]["y"])}

static func aid_bond(n: Dictionary) -> void:
	var rec: Variant = record_of(n)
	if rec == null:
		return
	var last := int(n.get("aid_t", -9999))
	if int(STATE.state["turn"]) - last < AID_CD:
		return
	n["aid_t"] = int(STATE.state["turn"])
	rec["bond"] = mini(BOND_CAP, int(rec.get("bond", 0)) + 1)
	if int(rec["bond"]) >= 5:
		Ach.ach_earn("bond5")

static func follow_step(n: Dictionary, h: Dictionary) -> void:
	var d := Rng.dist(int(n["x"]), int(n["y"]), int(h["pos"]["x"]), int(h["pos"]["y"]))
	if d <= 3:
		return
	AI.step_toward(n, h["pos"])
