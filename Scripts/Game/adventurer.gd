class_name Adventurer
extends RefCounted

const ADV_DIVE_MIN: int = 50
const ADV_DIVE_MAX: int = 130
const ADV_GROUP_NEAR_CAP: int = 6
const ENT_CARRY_KG: float = 30.0

static func adv_sites_near(wx: int, wy: int, max_r: int) -> Array:
	var out := []
	for p in WORLD.world["pois"]:
		if str(p["k"]) != "dungeon":
			continue
		if Rng.dist(int(p["x"]), int(p["y"]), wx, wy) > max_r:
			continue
		var nm := "a dungeon"
		if str(p.get("name", "")) != "":
			nm = str(p["name"])
		out.append({"x": int(p["x"]), "y": int(p["y"]), "name": nm})
	var ring := 3
	while ring <= max_r and out.size() < 3:
		for idx in range(16):
			var ang := float(idx) / 16.0 * PI * 2.0 + float(ring) * 0.7
			var cx := wx + int(round(cos(ang) * float(ring)))
			var cy := wy + int(round(sin(ang) * float(ring)))
			if not WORLD.chunk_ready(cx, cy):
				continue
			if WorldGen.cave_mouth_at(cx, cy):
				out.append({"x": cx, "y": cy, "name": "a cave mouth"})
				if out.size() >= 3:
					break
		ring += 3
	return out

static func adv_group_ids() -> Array:
	var out := {}
	for n in WORLD.world["npcs"]:
		if n.get("adv", 0) and n.get("adv_gid", "") != "":
			out[str(n["adv_gid"])] = 1
	for lz in WORLD.world["layers"].keys():
		var lay: Variant = WORLD.world["layers"][lz]
		if lay == null or not lay.has("npcs"):
			continue
		for n in lay["npcs"]:
			if n.get("adv", 0) and n.get("adv_gid", "") != "":
				out[str(n["adv_gid"])] = 1
	return out.keys()

static func adv_count_near(pos: Dictionary, r: int) -> int:
	var count := 0
	for n in WORLD.world["npcs"]:
		if n.get("adv", 0) and n.has("hp") and int(n["hp"]) > 0 and Rng.dist(int(n["x"]), int(n["y"]), int(pos["x"]), int(pos["y"])) <= r:
			count += 1
	for lz in WORLD.world["layers"].keys():
		var lay: Variant = WORLD.world["layers"][lz]
		if lay == null or not lay.has("npcs"):
			continue
		for n in lay["npcs"]:
			if n.get("adv", 0) and n.has("hp") and int(n["hp"]) > 0 and Rng.dist(int(n["x"]), int(n["y"]), int(pos["x"]), int(pos["y"])) <= r:
				count += 1
	return count

static func adv_spawn_group(bx: int, by: int) -> int:
	var sites := adv_sites_near(bx, by, 45)
	if sites.is_empty():
		return 0
	var site: Dictionary = sites[STATE.rng.roll(0, sites.size() - 1)]
	var size := 2 + STATE.rng.roll(0, 2)
	var gid := "adv" + str(STATE.uid())
	var made := 0
	for idx in range(size):
		var sx := bx + STATE.rng.roll(-2, 2)
		var sy := by + STATE.rng.roll(-2, 2)
		if not WORLD.passable(sx, sy) or WORLD.mob_at(sx, sy) != null or WORLD.npc_at(sx, sy) != null:
			continue
		var adv := Ents.gen_npc_wander("adventurer", sx, sy)
		adv["adv"] = 1
		adv["adv_gid"] = gid
		adv["adv_state"] = "to_site"
		adv["adv_site"] = {"x": int(site["x"]), "y": int(site["y"])}
		adv["adv_home"] = {"x": sx, "y": sy}
		adv["anchor"] = {"x": sx, "y": sy}
		adv["anchor_r"] = 12
		adv["dive_t"] = 0
		adv["adv_z"] = 0
		if int(adv.get("range", 0)) == 0 and STATE.rng.chance(0.5):
			adv["range"] = 3
			adv["ammo"] = STATE.rng.roll(4, 8)
			adv["inv"].append(Items.gen_ammo("arrow", int(adv["ammo"])))
		WORLD.add_npc(adv)
		made += 1
	if made > 0:
		LOG.log_line("A band of adventurers strikes out for " + str(site["name"]) + ".", "sys")
	return made

static func adv_spawn_tick() -> void:
	if STATE.state == null or STATE.state["phase"] != "play" or WORLD.z() != 0:
		return
	var h = STATE.hero()
	if h == null:
		return
	if adv_count_near(h["pos"], 80) >= ADV_GROUP_NEAR_CAP:
		return
	for count in range(24):
		var wx: int = int(h["pos"]["x"]) + STATE.rng.roll(-18, 18)
		var wy: int = int(h["pos"]["y"]) + STATE.rng.roll(-18, 18)
		var dv := Rng.dist(wx, wy, int(h["pos"]["x"]), int(h["pos"]["y"]))
		if dv < 10 or dv > 18:
			continue
		if not WORLD.chunk_ready(wx, wy) or not WORLD.passable(wx, wy):
			continue
		if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
			continue
		if WORLD.town_edge_dist(wx, wy) < 3.0:
			continue
		if WORLD.safe_zone_at(wx, wy):
			continue
		if adv_sites_near(wx, wy, 45).is_empty():
			continue
		adv_spawn_group(wx, wy)
		return

static func adv_stash_layer(zv: int) -> Dictionary:
	var layers: Dictionary = WORLD.world["layers"]
	var lay: Variant = layers.get(str(zv), null)
	if lay == null:
		lay = {"chunks": {}, "mobs": [], "npcs": [], "ground": []}
		layers[str(zv)] = lay
	if not (lay as Dictionary).has("npcs"):
		lay["npcs"] = []
	if not (lay as Dictionary).has("mobs"):
		lay["mobs"] = []
	if not (lay as Dictionary).has("ground"):
		lay["ground"] = []
	return lay

static func adv_enter_depth(n: Dictionary) -> void:
	var site: Dictionary = n["adv_site"]
	var lay := adv_stash_layer(1)
	WORLD.ix_zap(n)
	WORLD.world["npcs"].erase(n)
	WORLD.ent_pack_epoch += 1
	lay["npcs"].append(n)
	n["adv_z"] = 1
	n["adv_state"] = "dive"
	n["dive_t"] = STATE.rng.roll(ADV_DIVE_MIN, ADV_DIVE_MAX)
	n["dive_due"] = int(STATE.state["turn"]) + int(n["dive_t"])
	n["x"] = int(site["x"])
	n["y"] = int(site["y"])
	if WORLD.vis_has(int(site["x"]), int(site["y"])):
		var deep := "the dark"
		if str(n.get("adv_site_name", "")) != "":
			deep = str(n["adv_site_name"])
		LOG.log_line(str(n["name"]) + " disappears down into " + deep + ".", "sys")
	WORLD.world["ix_dirty"] = true

static func adv_stash_tick() -> void:
	if STATE.state == null or WORLD.world == null or WORLD.z() != 0:
		return
	for lz in WORLD.world["layers"].keys():
		var lay: Variant = WORLD.world["layers"][lz]
		if lay == null or not lay.has("npcs") or (lay["npcs"] as Array).is_empty():
			continue
		var out := []
		for n in lay["npcs"]:
			if n.get("adv", 0) and n.get("adv_z", 0) and int(STATE.state["turn"]) >= int(n.get("dive_due", 0)):
				n["x"] = int(n["adv_site"]["x"])
				n["y"] = int(n["adv_site"]["y"])
				n["adv_z"] = 0
				n["adv_state"] = "return"
				out.append(n)
				if WORLD.vis_has(int(n["x"]), int(n["y"])):
					var deep := "the deep"
					if str(n.get("adv_site_name", "")) != "":
						deep = str(n["adv_site_name"])
					LOG.log_line(str(n["name"]) + " climbs back out of " + deep + ".", "sys")
		if out.is_empty():
			continue
		for n in out:
			lay["npcs"].erase(n)
			WORLD.world["npcs"].append(n)
			WORLD.ent_pack_epoch += 1
		WORLD.world["ix_dirty"] = true

static func adv_exit_depth(n: Dictionary) -> void:
	var site: Dictionary = n["adv_site"]
	WORLD.ix_zap(n)
	n["x"] = int(site["x"])
	n["y"] = int(site["y"])
	n["adv_z"] = 0
	n["adv_state"] = "return"
	if not WORLD.world["npcs"].has(n):
		WORLD.world["npcs"].append(n)
		WORLD.ent_pack_epoch += 1
	WORLD.world["ix_dirty"] = true
	if WORLD.vis_has(int(site["x"]), int(site["y"])):
		var loot_names := ""
		var inv: Array = n.get("inv", [])
		var bits := []
		for idx in range(mini(3, inv.size())):
			if inv[idx] == null:
				continue
			bits.append(str(inv[idx]["name"]))
		if bits.size() > 0:
			loot_names = ", laden with " + ", ".join(bits) + "."
		else:
			loot_names = "."
		var deep := "the deep"
		if str(n.get("adv_site_name", "")) != "":
			deep = str(n["adv_site_name"])
		LOG.log_line(str(n["name"]) + " climbs back out of " + deep + loot_names, "sys")

static func ent_carry_kg(n: Dictionary) -> float:
	var total := 0.0
	for it in n.get("inv", []):
		if it == null:
			continue
		total += float(Items.item_mass(it).get("kg", 0.0))
	return total

static func ent_item_kg(it) -> float:
	if it == null:
		return 1.0
	return float(Items.item_mass(it).get("kg", 1.0))

static func ent_overweight_drop(n: Dictionary) -> int:
	var inv: Array = n.get("inv", [])
	if inv.is_empty():
		return 0
	var carry := ent_carry_kg(n)
	if carry <= ENT_CARRY_KG:
		return 0
	var dropped := 0
	while ent_carry_kg(n) > ENT_CARRY_KG and inv.size() > 0:
		var worst: Variant = null
		for it in inv:
			if it == null:
				continue
			if worst == null or int(it.get("price", 0)) < int(worst.get("price", 0)):
				worst = it
		if worst == null:
			break
		inv.erase(worst)
		worst["loot_of"] = int(n["id"])
		WORLD.world["ground"].append({"kind": "item", "x": int(n["x"]), "y": int(n["y"]), "it": worst})
		dropped += 1
		if WORLD.vis_has(int(n["x"]), int(n["y"])):
			LOG.log_line(str(n["name"]) + " is too weighed down and drops " + str(worst["name"]) + ".", "sys")
		if dropped >= 3:
			break
	return dropped

static func adv_loot_pick(n: Dictionary) -> void:
	var taken := 0
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			var wx: int = int(n["x"]) + dx
			var wy: int = int(n["y"]) + dy
			var hit: Variant = null
			for g in WORLD.world["ground"]:
				if hit != null:
					break
				if int(g["x"]) != wx or int(g["y"]) != wy:
					continue
				if str(g["kind"]) == "item" or str(g["kind"]) == "gold":
					hit = g
			if hit == null:
				continue
			if hit.get("goal", 0):
				continue
			if str(hit["kind"]) == "gold":
				n["gold"] = int(n.get("gold", 0)) + int(hit.get("n", 0))
			else:
				if ent_carry_kg(n) + ent_item_kg(hit["it"]) > ENT_CARRY_KG:
					ent_overweight_drop(n)
					continue
				hit["it"]["loot_of"] = int(n["id"])
				n["inv"].append(hit["it"])
			WORLD.world["ground"].erase(hit)
			taken += 1
			if WORLD.vis_has(wx, wy):
				var what := str(hit.get("n", 0)) + " gold"
				if str(hit["kind"]) != "gold":
					what = str(hit["it"]["name"])
				LOG.log_line(str(n["name"]) + " pockets " + what + ".", "sys")
			if taken >= 2:
				return

static func adv_group_leader(n: Dictionary) -> Variant:
	var best: Variant = null
	for other in WORLD.world["npcs"]:
		if not other.get("adv", 0) or str(other.get("adv_gid", "")) != str(n.get("adv_gid", "")):
			continue
		if other.has("hp") and int(other["hp"]) <= 0:
			continue
		if other.get("adv_z", 0):
			continue
		if best == null or int(other["id"]) < int(best["id"]):
			best = other
	return best

static func adv_act(n: Dictionary) -> void:
	if not n.get("adv", 0):
		return
	var h = STATE.hero()
	if h == null:
		return
	if Rng.dist(int(n["x"]), int(n["y"]), int(h["pos"]["x"]), int(h["pos"]["y"])) > 40:
		return
	var site: Variant = n.get("adv_site", null)
	if site == null or (n.has("hp") and int(n["hp"]) < float(n["hp_max"]) * 0.3):
		if int(n.get("adv_z", 0)):
			adv_exit_depth(n)
			return
		n["adv_state"] = "return"
	if int(n.get("adv_z", 0)):
		adv_loot_pick(n)
		if int(STATE.state["turn"]) >= int(n.get("dive_due", 0)):
			adv_exit_depth(n)
		return
	if STATE.is_night():
		if str(n.get("adv_state", "")) == "to_site":
			n["adv_state"] = "return"
		if str(n.get("adv_state", "")) == "return":
			var home: Variant = n.get("adv_home", n.get("anchor", null))
			if home != null and Rng.dist(int(n["x"]), int(n["y"]), int(home["x"]), int(home["y"])) > 1:
				if STATE.rng.chance(0.6):
					AI.step_toward(n, home)
				else:
					AI.npc_wander(n)
				return
			n["adv_state"] = "camp"
		if STATE.rng.chance(0.3):
			AI.npc_wander(n)
		return
	var st := str(n.get("adv_state", ""))
	if st == "camp" or st == "return":
		n["adv_state"] = "to_site"
		n["dive_t"] = 0
	if str(n.get("adv_state", "")) == "to_site":
		if site == null:
			var sites := adv_sites_near(int(n["x"]), int(n["y"]), 45)
			if sites.is_empty():
				AI.npc_wander(n)
				return
			var pick_s: Dictionary = sites[STATE.rng.roll(0, sites.size() - 1)]
			n["adv_site"] = {"x": int(pick_s["x"]), "y": int(pick_s["y"])}
			n["adv_site_name"] = str(pick_s["name"])
			site = n["adv_site"]
		var leader: Variant = adv_group_leader(n)
		if leader != null and leader != n and Rng.dist(int(n["x"]), int(n["y"]), int(leader["x"]), int(leader["y"])) > 3:
			AI.step_toward(n, leader)
			return
		if Rng.dist(int(n["x"]), int(n["y"]), int(site["x"]), int(site["y"])) <= 1:
			if not int(n.get("adv_z", 0)):
				adv_enter_depth(n)
			return
		AI.step_toward(n, site)
		return
	AI.npc_wander(n)
