class_name UiInspect
extends RefCounted

const TILE_DESC: Dictionary = {
	"o": "Deep ocean water. Swimmable, but every stroke costs stamina and a full turn. You can drink from open water.",
	"w": "Shallow coastal water. Calm enough to swim and drink, but slow going all the same.",
	"v": "A river of moving fresh water. Rivers are thinner than the sea and carve their own path through the wilds.",
	"s": "Warm sand, blown into soft ripples. Easy walking in the open.",
	"g": "Open grassland. The safest wild terrain — keep an eye on the horizon anyway.",
	"f": "Dense forest. Trees break sight and slow every step, but hide foragers and prey alike.",
	"m": "Stinking marsh. Deep muck slows you and something in the water bites.",
	"h": "Rolling hills of hard earth and stone outcrops.",
	"M": "A sheer mountain wall of gray stone. Too steep to climb without gear, and it blocks all sight.",
	"k": "Broken rocky ground at the mountain's feet. Loose shale you can actually walk on.",
	"n": "Packed snow. Cold numbs the fingers if you linger.",
	"a": "Ash and cinder from old fires. The ground still burns in places.",
	"r": "Crumbled ruins of something older. Rubble hides finds — and worse.",
	"R": "A packed dirt road worn by cart and foot. Roads are the fastest ways between towns.",
	"t": "Trodden dirt of a town street. Wells, doors and lanterns cluster nearby.",
	"b": "A solid building wall, stone and timber. Solid as it looks — no seeing through this one.",
	"H": "A timber-framed house wall with plaster and brick. Solid, blocking both path and sight.",
	"L": "A waist-high dry-stone wall. You can see right over it — animals cannot cross it.",
	"V": "A house wall with a shuttered window. Light and shapes pass; people do not.",
	"O": "A hollow stone wall of the town palisade. Gaps between the stones let you see through, but nothing walks through.",
	"W": "A stone town well. Interact to draw a drink and refill your thirst.",
	"F": "A worn wooden or packed-earth floor of a home.",
	"D": "A hinged door. Tap it to swing it open or shut — a shut door bars the sight beyond.",
	"E": "A straw bed with wool blankets. Interact to sleep until dawn.",
	"u": "Household furniture, cupboards and shelves. Solid, but you can see past it.",
	"d": "A lair floor — bones, scorches and droppings. Something big den here.",
	"p": "A waycamp with tents and a fire ring. Rest here to heal and set a checkpoint.",
	"c": "A campfire of ringed stones and live embers. Warm light, a spot to cook raw meat, and a place to catch your breath.",
	"P": "A rift — a wound in the world leaking violet light. Things crawl out of it at times.",
	"A": "A cave mouth breathing cold air. Step in and interact to climb down into the dark below the world.",
	"C": "Rough cave floor. The dark down here is absolute — torches, campfires and lit rooms are the only mercy.",
	"K": "Living rock of the deep cave. It blocks path and sight, but a pickaxe breaks it apart.",
	"J": "A damp cave floor furred with pale moss and fungal growth. Even the caves change the deeper you go.",
	"q": "Black stone of the deepest bands. It blocks path and sight; a pickaxe breaks it apart.",
	"j": "Cold stone floor of the deep dark. The air tastes of old salt and older stone.",
	"Y": "A climbable passage leading back up to the surface. Interact to climb out.",
	"Z": "A dark mouth in the cave floor breathing colder air. Interact to climb down to the next depth.",
}
const KIND_DESC: Dictionary = {
	"weapon": "A weapon. Equip it to raise attack; ranged ones also need matching ammo in your pack.",
	"armor": "Armor. Equip it to turn blows aside.",
	"trinket": "A trinket. Wearing it grants a small stat boon.",
	"pack": "A backpack. Worn on the back it adds flat carrying capacity.",
	"use": "A consumable. Use it once and it is gone.",
	"ammo": "Ammunition for ranged weapons. Hold a bow or sling, then press Act with a hostile in sight.",
	"mat": "A raw building material. Open the inspect panel on a nearby tile to build with it.",
}
const TOOL_DESC: Dictionary = {
	"chop": "A chopping tool. Carry it to fell trees and break wooden doors, walls, beds and furniture.",
	"mine": "A mining tool. Carry it to break stone walls, wells, rocks and mountain shale.",
	"dig": "A digging tool. Carry it to cut grass, dig paths and turn earth.",
}
const ROLE_DESC: Dictionary = {
	"elder": "The town elder — keeper of names, favors and the ledger of who owes whom. Wanders the heart of town.",
	"merch": "The town food merchant. Restocks rations and drink every day — townsfolk buy their meals here. Tap to trade.",
	"heal": "A healer. For gold they mend wounds and let you rest.",
	"guard": "A town guard. Watches the gates and answers trouble with steel.",
	"traveler": "A wanderer on the roads, armed and wary. Townfolk like them.",
	"hunter": "A hunter with a bow. Keeps to the wilds and shoots before melee.",
	"raider": "A raider. The roads are their larder.",
	"adventurer": "An adventurer — by day they march for caves and dungeons, delve for loot, and camp come night.",
	"comp": "Your companion — they fight beside you and grow a bond each battle shared.",
	"king": "The king — crowned in the great castle at the heart of the high district.",
	"queen": "The queen — she keeps the castle's ledger and its peace.",
	"maid": "A castle maid. Keeps the royal chambers and hears every rumor first.",
	"priest": "A temple priest. Tends the altar and blesses whoever asks.",
	"smith": "The town blacksmith. Forges tools, nails and honest blades.",
	"librarian": "The keeper of the library. Shelves of dead languages and live secrets.",
	"teacher": "A school teacher. Drills letters, numbers and a little swordplay.",
	"captain": "The guard captain. Musters the watch and posts the patrol shifts.",
}

static func inspect_tile(wx: int, wy: int) -> void:
	if STATE.state == null or STATE.state["phase"] != "play":
		return
	if UI.modal_open():
		UI.close_modal()
	var h: Variant = STATE.hero()
	var dist_val := Rng.dist(wx, wy, int(h["pos"]["x"]), int(h["pos"]["y"]))
	var seen := WORLD.seen_at(wx, wy)
	var vis := WORLD.vis_has(wx, wy)
	var ch := WORLD.tile_at(wx, wy)
	var td: Variant = WorldStore.tile_def(ch)
	WorldRenderer.overlay_state["ins"] = {"x": wx, "y": wy}
	WorldRenderer.request_frame()
	var v: VBoxContainer = UI._modal_base("Inspect tile")["v"]
	var head := "Tile " + str(wx) + ", " + str(wy)
	if td != null:
		head = "Tile " + str(wx) + ", " + str(wy) + " — " + str(td["name"])
	UI._row(v, head, Color(1.0, 0.9, 0.6))
	var sub := _tile_desc(ch) + "  ·  Distance " + str(dist_val) + "  ·  danger " + str(WORLD.danger_at(wx, wy))
	if not seen:
		sub += "  ·  unexplored"
	UI._row(v, sub, Color(0.8, 0.8, 0.75))
	if td != null:
		UI._row(v, "Walkable: " + _yes_no(int(td.get("pass", 0)) != 0) + "  ·  Swim: " + _yes_no(int(td.get("swim", 0)) != 0))
	if dist_val == 0:
		_ins_hero(v, h)
	_ins_mob(v, wx, wy, vis, dist_val)
	_ins_npc(v, wx, wy, vis, dist_val)
	_ins_ground(v, wx, wy, seen, dist_val)
	_ins_site(v, wx, wy, seen, dist_val)
	if seen and dist_val <= 1 and (ch == "A" or ch == "Y"):
		var climb := "Step onto the passage and interact to climb down."
		if ch == "Y":
			climb = "Step onto the passage and interact to climb up."
		UI._row(v, climb, Color(0.75, 0.8, 0.9))
	var row := HBoxContainer.new()
	v.add_child(row)
	row.add_child(UI._btn("Close", func() -> void:
		inspect_close()))

static func inspect_close() -> void:
	WorldRenderer.overlay_state.erase("ins")
	WorldRenderer.request_frame()
	UI.close_modal()

static func _yes_no(val: bool) -> String:
	if val:
		return "yes"
	return "no"

static func _tile_desc(ch: String) -> String:
	var td: Variant = WorldStore.tile_def(ch)
	if td == null:
		return "Unknown ground."
	if TILE_DESC.has(ch):
		return str(TILE_DESC[ch])
	return "A " + str(td["name"]) + " tile."

static func _item_desc(it: Dictionary) -> String:
	if it.has("text"):
		return str(it["text"])
	var kind := str(it.get("kind", ""))
	var base := str(KIND_DESC.get(kind, "An oddity of the world."))
	if kind == "weapon" and it.has("range"):
		base = "A ranged weapon. Needs " + str(it.get("ammo", "ammo")) + ". Out of ammo, wielders close in to melee."
	elif kind == "weapon" and str(Items.item_tool(it)) != "":
		base = str(TOOL_DESC.get(str(Items.item_tool(it)), base))
	var nm := str(it.get("name", ""))
	if nm == "ration" or nm == "hardtack":
		return "Travel food, dry but dependable."
	if nm == "water flask" or nm == "cider flask":
		return "Sealed drink for the road."
	if nm == "torch":
		return "A pitch torch. Use it to light or shutter the flame."
	if nm == "wood":
		return "Felled and split timber. Build doors, floors, beds and torches with it."
	if nm == "stone block":
		return "Dressed stone. Build hollow walls with it, or mend what the wild breaks."
	return base

static func _age_text(ent: Dictionary) -> String:
	return str(int(ent.get("age", 0))) + " years"

static func _job_line(ent: Dictionary) -> String:
	var job := Ents.job_of(ent)
	if not DATA.jobs.has(job):
		return "none"
	var jd: Dictionary = DATA.jobs[job]
	var sk_name := ""
	if jd.get("skill", null) != null:
		sk_name = str(jd["skill"].get("name", ""))
	return str(jd["name"]) + " (" + sk_name + ")"

static func _fac_line(ent: Dictionary) -> String:
	var fac := str(ent.get("fac", ""))
	return str(Combat.fac_label(fac)) + " (" + str(Combat.stance_desc(Combat.stance(fac, "player"))) + ")"

static func _bio_line(ent: Dictionary) -> String:
	var line := "Age " + _age_text(ent) + "."
	var job := Ents.job_of(ent)
	if DATA.jobs.has(job):
		var jd: Dictionary = DATA.jobs[job]
		var sk := "no craft"
		if jd.get("skill", null) != null:
			sk = str(jd["skill"].get("name", "")) + ": " + str(jd["skill"].get("desc", ""))
		line += " Works as a " + str(jd["name"]) + " — " + sk + "."
	return line

static func _mob_desc(m: Dictionary) -> String:
	var base := str(DATA.mob_desc_for(str(m.get("name", ""))))
	if base == "A creature of the wilds.":
		var fac := str(m.get("fac", ""))
		if fac == "beast":
			base = "A wild beast. It hunts by smell and opportunit — wounded prey first."
		elif fac == "bandit":
			base = "A bandit of the wild roads. Takes what packs shine."
		elif fac == "undead":
			base = "One of the restless dead. It does not tire and does not talk."
		elif fac == "riftspawn":
			base = "A thing that crawled out of a rift. Reality frays around it."
		elif fac == "cult":
			base = "A follower of the hollow cult. Speaks to wounds in the world."
		elif fac == "legion":
			base = "A soldier of the rust legion. Marches in step with machines."
		else:
			base = "A hostile creature of the wilds."
	if m.get("boss", 0):
		base = "A named terror of the act — " + str(Combat.fac_label(str(m.get("fac", "")))) + ". Thick ring, thick hide, worse temper."
	if int(m.get("range", 0)) > 0:
		base += " It attacks from a distance while its ammo lasts, then closes in."
	if m.get("inv", null) is Array and not (m["inv"] as Array).is_empty():
		base += " It carries a small pack of its own."
	base += " " + _bio_line(m)
	return base

static func _npc_desc(n: Dictionary) -> String:
	var role := str(n.get("role", ""))
	var base := "A " + str(n.get("sex", "folk")) + " of the " + str(DATA.world["fac_names"].get(str(n.get("fac", "")), "folk")) + "."
	if ROLE_DESC.has(role):
		base = str(ROLE_DESC[role])
	if n.get("child", 0):
		base += " Born in town — a sign there are beds and food to spare."
	base += " " + _bio_line(n)
	return base

static func _ins_row(v: VBoxContainer, label: String, val: String) -> void:
	UI._row(v, label + ": " + val)

static func _ins_hero(v: VBoxContainer, h: Dictionary) -> void:
	UI._row(v, "You — " + str(h["name"]), Color(1.0, 0.9, 0.6))
	var d := Hero.calc_derived(h)
	_ins_row(v, "HP", str(maxi(0, int(h["hp"]))) + "/" + str(d["hp_max"]))
	_ins_row(v, "MP", str(int(h["mp"])) + "/" + str(d["mp_max"]))
	_ins_row(v, "Stamina", str(int(round(float(h.get("stam", 0.0))))) + "/" + str(d["stam_max"]))
	var caps := Hero.carry_caps(h)
	_ins_row(v, "Carrying", Items.fmt_kg(Items.bag_weight(h)) + " of " + Items.fmt_kg(float(caps["w"])))
	_ins_row(v, "Hunger", str(int(round(float(h["feed"])))) + "/100")
	_ins_row(v, "Thirst", str(int(round(float(h["hydr"])))) + "/100")
	_ins_row(v, "Gold", str(int(h["gold"])) + " coins")

static func _ins_mob(v: VBoxContainer, wx: int, wy: int, vis: bool, dist_val: int) -> void:
	var m: Variant = WORLD.mob_at(wx, wy)
	if m == null or (not vis and int(m.get("mark", 0)) <= 0):
		return
	UI._row(v, str(m["name"]), Color(0.9, 0.65, 0.6))
	UI._row(v, _mob_desc(m), Color(0.8, 0.8, 0.75))
	_ins_row(v, "HP", str(maxi(0, int(m["hp"]))) + "/" + str(m.get("hp_max", 1)))
	_ins_row(v, "Attack", str(m.get("atk", 0)))
	_ins_row(v, "Defense", str(m.get("def", 0)))
	_ins_row(v, "Crit rating", str(Hero.ent_crit_rating(m)))
	_ins_row(v, "Dodge rating", str(Hero.ent_dodge_rating(m)))
	_ins_row(v, "Sex", str(m.get("sex", "unknown")))
	_ins_row(v, "Age", _age_text(m))
	_ins_row(v, "Faction", _fac_line(m))
	_ins_row(v, "Class", _job_line(m))
	_ins_row(v, "Danger tier", str(m.get("danger", 0)))
	if int(m.get("range", 0)) > 0:
		_ins_row(v, "Ranged", "range " + str(m["range"]) + " · ammo " + str(int(m.get("ammo", 0))))
	if m.get("inv", null) is Array and not (m["inv"] as Array).is_empty():
		var parts := []
		for it in m["inv"]:
			var p := str(it.get("name", "?"))
			if int(it.get("n", 1)) > 1:
				p += " x" + str(int(it["n"]))
			parts.append(p)
		_ins_row(v, "Pack", ", ".join(parts))
	if int(m.get("stun", 0)) > 0:
		_ins_row(v, "Stunned", str(int(m["stun"])) + " turns")
	if m.get("pois", null) != null:
		_ins_row(v, "Poisoned", str(int(m["pois"].get("t", 0))) + " turns")
	if dist_val <= 1:
		UI._row(v, "Tap the tile to attack or shoo.", Color(0.75, 0.8, 0.9))
	else:
		UI._row(v, "Tap the tile to auto-walk closer.", Color(0.75, 0.8, 0.9))

static func _ins_npc(v: VBoxContainer, wx: int, wy: int, vis: bool, dist_val: int) -> void:
	var n: Variant = WORLD.npc_at(wx, wy)
	if n == null or not vis:
		return
	UI._row(v, str(n["name"]), Color(0.6, 0.8, 0.9))
	UI._row(v, _npc_desc(n), Color(0.8, 0.8, 0.75))
	_ins_row(v, "Faction", _fac_line(n))
	_ins_row(v, "Role", str(n.get("role", "")))
	_ins_row(v, "Sex", str(n.get("sex", "unknown")))
	_ins_row(v, "Age", _age_text(n))
	_ins_row(v, "Class", _job_line(n))
	_ins_row(v, "HP", str(maxi(0, int(n.get("hp", 1)))) + "/" + str(n.get("hp_max", 1)))
	_ins_row(v, "Crit rating", str(Hero.ent_crit_rating(n)))
	_ins_row(v, "Dodge rating", str(Hero.ent_dodge_rating(n)))
	if n.get("inv", null) is Array and not (n["inv"] as Array).is_empty():
		var parts := []
		for it in n["inv"]:
			var p := str(it.get("name", "?"))
			if int(it.get("n", 1)) > 1:
				p += " x" + str(int(it["n"]))
			parts.append(p)
		_ins_row(v, "Pack", ", ".join(parts))
	if dist_val <= 1:
		UI._row(v, "Tap the tile to talk (or strike, if hostile).", Color(0.75, 0.8, 0.9))

static func _ins_ground(v: VBoxContainer, wx: int, wy: int, seen: bool, dist_val: int) -> void:
	if not seen:
		return
	var g: Variant = WORLD.ground_at(wx, wy)
	if g == null:
		return
	var gname := "gold x" + str(int(g.get("n", 0)))
	var it: Variant = g.get("it", null)
	if str(g.get("kind", "")) == "item" or str(g.get("kind", "")) == "plant":
		if it != null:
			gname = str(it.get("name", "?"))
	if str(g.get("kind", "")) == "chest" and it != null:
		gname = "Chest: " + str(it.get("name", "?"))
	UI._row(v, "On the ground: " + gname, Color(1.0, 0.85, 0.5))
	if it != null and it is Dictionary:
		UI._row(v, _item_desc(it), Color(0.8, 0.8, 0.75))
		Items.item_mass(it)
		_ins_row(v, "Weight", Items.fmt_kg(float(it.get("kg", 0.0))))
		_ins_row(v, "Price", str(int(it.get("price", 0))) + " gold")
	else:
		UI._row(v, "Loose coins scattered on the ground.", Color(0.8, 0.8, 0.75))
	if dist_val == 0:
		UI._row(v, "Tap your tile to pick up.", Color(0.75, 0.8, 0.9))
	else:
		UI._row(v, "Walk there to pick it up.", Color(0.75, 0.8, 0.9))

static func _ins_site(v: VBoxContainer, wx: int, wy: int, seen: bool, dist_val: int) -> void:
	if not seen:
		return
	var o: Variant = WORLD.obj_at(wx, wy)
	if o == null:
		var ch := WORLD.tile_at(wx, wy)
		var tw: Variant = DATA.world["tile_work"].get(ch, null)
		if tw == null:
			return
		UI._row(v, str(WorldStore.tile_def(ch).get("name", ch)), Color(0.8, 0.75, 0.6))
		UI._row(v, "Part of the terrain. Break it down with the right tool.", Color(0.8, 0.8, 0.75))
		_ins_row(v, "Condition", str(maxi(0, int(tw["hp"]) - int(WORLD.world["obj_hp"].get(WORLD.extra_obj_key(wx, wy), 0)))) + "/" + str(tw["hp"]))
		if dist_val <= 1:
			UI._row(v, "Tap the tile to " + str(tw.get("verb", "work")) + " it.", Color(0.75, 0.8, 0.9))
		return
	var def: Dictionary = DATA.world["objs"][o["k"]]
	UI._row(v, str(def["name"]), Color(0.8, 0.75, 0.6))
	UI._row(v, str(def.get("desc", "")), Color(0.8, 0.8, 0.75))
	_ins_row(v, "Condition", str(maxi(0, int(def["hp"]) - int(WORLD.world["obj_hp"].get(WORLD.extra_obj_key(wx, wy), 0)))) + "/" + str(def["hp"]))
	if def.get("tool", null) != null:
		var tool_it: Variant = Items.work_tool_for(STATE.hero(), str(def["tool"]), true)
		if tool_it != null:
			UI._row(v, "Tap the tile to " + str(def.get("verb", "work")) + " it.", Color(0.75, 0.8, 0.9))
		else:
			UI._row(v, "Needs a " + str(def["tool"]) + " tool.", Color(1.0, 0.8, 0.5))
	else:
		UI._row(v, "Interact with it instead of tools.", Color(0.75, 0.8, 0.9))
