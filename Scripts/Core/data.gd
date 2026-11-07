extends Node

# DATA autoload — content tables ported from the JS data_*.js files.
# Pure tables load from Resources/Data/*.json (extracted one-time via tools/extract_data.mjs).
# Regex classification tables and blueprint defs are rebuilt here.

var world: Dictionary = {}
var mobs: Dictionary = {}
var items: Dictionary = {}
var classes: Dictionary = {}
var story: Dictionary = {}
var tree: Dictionary = {}
var names: Dictionary = {}
var achs: Array = []
var icon_list: Array = []

var tile_idx: Dictionary = {}
var jobs: Dictionary = {}
var bp_defs: Dictionary = {}

var mob_icon_rules: Array = []
var mob_fac_rules: Array = []
var mob_desc_rules: Array = []

const TOOL_BY_NAME: Dictionary = {"pickaxe": "mine", "shovel": "dig", "axe": "chop"}
const GEAR_SLOTS: Array = ["head", "upper", "hand_l", "hand_r", "lower", "leg_l", "leg_r", "acc", "back"]
const HAND_SLOT_KEYS: Array = ["hand_l", "hand_r", "hand_b1", "hand_b2"]
const BACKUP_SLOTS: Array = ["hand_b1", "hand_b2"]
const GOLD_KG: float = 0.01
const STACK_MAX: int = 99
const MASS_BY_NAME: Dictionary = {
	"sword": 1.6, "spear": 2.4, "axe": 3.2, "dagger": 0.5, "staff": 1.8, "bow": 1.2,
	"sling": 0.4, "blade": 1.4, "gauntlet": 1.5, "helm": 2.5, "hood": 0.4, "circlet": 0.2,
	"war mask": 1.5, "leather armor": 5.0, "chain shirt": 10.0, "traveler robe": 1.5,
	"scale mail": 12.0, "war plate": 25.0, "greaves": 4.0, "war skirt": 6.0,
	"reinforced trousers": 2.5, "sabatons": 3.0, "heavy boots": 2.5, "shinguards": 1.5,
	"ring": 0.02, "amulet": 0.08, "charm": 0.05, "talisman": 0.12, "sigil": 0.1,
	"herb salve": 0.15, "spirit tea": 0.25, "ration": 0.5, "dried meat": 0.35,
	"berry pouch": 0.25, "hardtack": 0.3, "water flask": 0.6, "cider flask": 0.7,
	"wild mushrooms": 0.2, "wild roots": 0.22, "cattail shoots": 0.18, "fresh meat": 0.55,
	"raw meat": 0.5, "cooked meat": 0.5, "fresh corpse": 3.4, "humanoid corpse": 3.4,
	"arrow": 0.03, "stone": 0.08, "fire bottle": 0.6, "smoke bomb": 0.3,
	"lucky coin": 0.05, "antidote": 0.12, "mana tonic": 0.04, "torch": 0.45,
	"pickaxe": 3.5, "shovel": 2.2, "wood": 0.8, "stone block": 2.5,
	"leather backpack": 1.5, "travel pack": 1.8, "frame rucksack": 2.2,
}
const MASS_BY_KIND: Dictionary = {"weapon": 2.0, "armor": 4.0, "trinket": 0.1, "use": 0.3, "pack": 1.8, "mat": 1.2}
const PACK_CARRY: Dictionary = {"leather backpack": 5, "travel pack": 8, "frame rucksack": 12}
const WILD_FOOD_DEFS: Dictionary = {
	"berry pouch": {"feed": 20, "hydr": 6},
	"wild mushrooms": {"feed": 14},
	"wild roots": {"feed": 18},
	"cattail shoots": {"feed": 12, "hydr": 8},
}
const WILD_FOOD_TILES: Dictionary = {
	"g": ["berry pouch", "wild roots", "berry pouch"],
	"f": ["wild mushrooms", "berry pouch", "wild roots"],
	"m": ["wild mushrooms", "cattail shoots", "cattail shoots"],
	"h": ["wild roots", "berry pouch"],
}
const FAUNA_TILES: Dictionary = {"g": ["sheep", "cow", "chicken"], "f": ["chicken"], "h": ["sheep", "cow"], "n": ["sheep"], "s": [], "a": [], "m": []}
const FAUNA_TILE_BIOMES: Dictionary = {"g": "grass", "f": "forest", "h": "hills", "n": "snow", "s": "sand", "a": "ash", "m": "marsh"}
const BIOME_FAUNA: Dictionary = {"grass": ["sheep", "cow", "chicken"], "forest": ["chicken"], "hills": ["sheep", "cow"], "snow": ["sheep"], "sand": [], "ash": [], "marsh": []}
const WANDER_ROLES: Array = ["guard", "traveler", "hunter", "raider"]
const INTERACT_CHARS: String = "pPEWDovwrcdAYZX"
const TOWN_R: int = 13
const CS: int = 32
const TSEC: int = 128
const MEGA_GUARDS: Array = ["undead warlock", "undead mage", "knightmage", "undead mage", "knightmage", "undead warlock"]
const MEGA_NAMES: Array = [
	"Ruins of the Silver Concord", "The Sunken Arcanum", "Spire of the Pale Kings",
	"Vault of the First Flame", "Halls of the Glyph Lords",
]
const DUNGEON_NAMES: Array = ["Barrow Deep", "The Underkeep", "Gloam Mine", "Sunless Hall", "The Root Vaults"]
const DL_TOWN_STEP: int = 8
const DL_TOWN_CAP: int = 24
const DL_BIOME: Dictionary = {"g": -1, "f": 0, "m": 1, "h": 0, "n": 1, "s": 0, "a": 1, "o": 0, "w": 0, "r": 1, "k": 1}

func _ready() -> void:
	world = _load_json("world.json")
	var mobs_raw: Variant = _load_json("mobs.json")
	mobs = mobs_raw.get("mobs", mobs_raw)
	var items_raw: Variant = _load_json("items.json")
	items = items_raw.get("items", items_raw)
	classes = _load_json("classes.json")
	story = _load_json("story.json")
	tree = _load_json("tree.json")
	names = _load_json("names.json")
	achs = _load_json("ach.json")["achs"]
	icon_list = _load_json("glyph.json")
	_build_tile_idx()
	_build_jobs()
	_build_mob_rules()
	bp_defs = {}
	_bp_define_all()

func _load_json(fname: String) -> Variant:
	var path := "res://Resources/Data/" + fname
	var txt := FileAccess.get_file_as_string(path)
	if txt.is_empty():
		push_error("Missing data file: " + path)
		return {}
	var parsed = JSON.parse_string(txt)
	if parsed == null:
		push_error("Bad JSON: " + path)
		return {}
	return parsed

func _build_tile_idx() -> void:
	tile_idx = {}
	for t in world["tiles"]:
		tile_idx[t["c"]] = t

func _build_jobs() -> void:
	jobs = {}
	for c in classes["classes"]:
		jobs[c["id"]] = {"name": c["name"], "icon": c["icon"], "stats": c.get("stats", {}), "skill": c.get("passive", null)}

func _re(pattern: String) -> RegEx:
	var r := RegEx.new()
	r.compile(pattern)
	return r

func _build_mob_rules() -> void:
	mob_icon_rules = [
		[_re("knightmage|undead mage|undead warlock"), "mage"],
		[_re("sheep|goat|elk"), "sheep"],
		[_re("cow|ox|bull"), "cow"],
		[_re("chicken|hen|bird"), "chicken"],
		[_re("wolf|hound|dog"), "fang"],
		[_re("spider"), "spider"],
		[_re("serpent|snake"), "serpent"],
		[_re("wraith|ghost"), "ghost"],
		[_re("legion|knight|sentinel|frame|enforcer|crawler|protocol"), "machine"],
		[_re("harpy|wyvern|crow"), "bird"],
		[_re("ogre|troll|breaker|hoplite"), "ogre"],
		[_re("zealot|acolyte|witch|cultist|adept|bandit|cutthroat|rogue|madman|warlock|abbot"), "hood"],
		[_re("daemon|wisp|leech|error|glitch|imp"), "imp"],
		[_re("dragon"), "dragon"],
		[_re("hoarder"), "coinpile"],
	]
	mob_fac_rules = [
		[_re("undead |knightmage"), "undead"],
		[_re("legion|legionnaire|hoplite"), "legion"],
		[_re("null|error|glitch|protocol|sentinel|frame|daemon|data|rust|wisp|leech|crawler|corrupted|knight"), "riftspawn"],
		[_re("zealot|acolyte|cultist|witch|adept|warlock"), "cult"],
		[_re("wraith|ghost"), "undead"],
		[_re("sheep|cow|chicken|elk|goat"), "beast"],
		[_re("wolf|hound|dog|serpent|snake|spider|harpy|wyvern|dragon|ogre|troll"), "beast"],
		[_re("bandit|cutthroat|rogue|madman|abbot"), "bandit"],
	]
	mob_desc_rules = [
		[_re("goblin"), "A squat, sharp-eyed goblin. It fights dirty and loots faster than it fights."],
		[_re("starved wolf|wolf"), "A lean wild wolf. Hunts by smell, tests the weak, and remembers who hurt the pack."],
		[_re("hellhound|hound"), "A black hound out of old stories. Its bite burns and it does not bark twice."],
		[_re("bandit|cutthroat|rogue|madman"), "A bandit of the wild roads. Takes what packs shine, and travels in rough company."],
		[_re("marsh wraith|wraith"), "A marsh wraith — a drowned grudge wearing fog. Cold spreads wherever it drifts."],
		[_re("ghost"), "A ghost still walking its old road. Weapons pass through more than it likes to admit."],
		[_re("harpy"), "A shrieking harpy. It circles out of reach and dives when arms are full."],
		[_re("ogre"), "An ogre breaker — all appetite and shoulder. Walls are suggestions; doors are snacks."],
		[_re("troll"), "A troll of the ford. Slow, stubborn, and knits its hide back together if you let it."],
		[_re("dark knight|knightmage|knight"), "A knight in blackened plate. Old vows or older masters still set its pace."],
		[_re("wyvern"), "A wyvern hatchling — young, vain and venomous. Its wings carry it well past bowshot."],
		[_re("hollow zealot|zealot"), "A hollow zealot. Preaches to the rifts and throws fire where the sermon fails."],
		[_re("hollow acolyte|acolyte"), "An acolyte of the hollow cult. Studies the wounds in the world by making new ones."],
		[_re("iron legionnaire|legionnaire|legionary|hoplite|legion"), "A soldier of the rust legion. Marches in step, fights in formation, rusts on nothing."],
		[_re("hedge warlock|warlock"), "A hedge warlock. Learned magic from a book that was already cursed."],
		[_re("ashen witch|witch"), "An ashen witch. Her cures and her curses come from the same pouch."],
		[_re("mist specter|specter"), "A mist specter. Hard to hit, harder to outrun, easiest to regret."],
		[_re("grave spider|spider"), "A grave spider swarm — many legs, one hunger. Where they cross, webs follow."],
		[_re("cursed berserker|berserker"), "A cursed berserker. Pain is a rumor; the curse is not."],
		[_re("blood cultist|cultist"), "A blood cultist. The knife is for the ritual; the ritual is for everything else."],
		[_re("ancient serpent|serpent|snake"), "An ancient serpent. Old enough to be patient, long enough to be a fence."],
		[_re("rust crawler|crawler"), "A rust crawler — a skittering machine that eats metal and spits sparks."],
		[_re("error wisp|wisp"), "An error wisp — a floating flaw in the world's rules. Do not touch it. It touches back."],
		[_re("glitch hound"), "A glitch hound. Runs like a wolf, stutters like a bad memory."],
		[_re("protocol enforcer|enforcer"), "A protocol enforcer. It cites a law nobody wrote, then enforces it at range."],
		[_re("null knight"), "A null knight — plate armor with a hole where the wearer used to be."],
		[_re("data leech|leech"), "A data leech. Drains what knows things, leaves husks that know less."],
		[_re("crimson daemon|daemon"), "A crimson daemon — a bargain that walks. Every wound it takes is invoiced later."],
		[_re("rogue frame"), "A rogue frame — a war chassis that deserted its makers and kept the weapons."],
		[_re("corrupted sentinel|sentinel"), "A corrupted sentinel. Still guards its post; the post's meaning rotted away."],
		[_re("sheep"), "A sheep. Grazes, bleats, and exists one bad day at a time."],
		[_re("cow"), "A cow. Calm, heavy, and the reason most farms sleep well."],
		[_re("chicken|hen"), "A chicken. Loud, brave in groups, and very aware of seeds."],
		[_re("elk"), "A wild elk. Antlers first, questions later."],
		[_re("goat"), "A goat. Eats what you built, climbs where you cannot."],
		[_re("undead mage"), "An undead mage. The spellbook outlived its reader and still turns its pages."],
		[_re("undead warlock"), "An undead warlock — a tomb-keeper who never stopped keeping. Its wards are not for the living."],
		[_re("warden"), "An arcane warden — a construct left by the megastructure's builders. It still holds the gate."],
		[_re("hoarder"), "A hoarder — a fat brute that sleeps on what it stole. Its pile is your quest."],
	]

func mob_icon_for(nm: String) -> String:
	for rule in mob_icon_rules:
		if rule[0].search(nm):
			return rule[1]
	return "fang"

func mob_fac_for(nm: String) -> String:
	for rule in mob_fac_rules:
		if rule[0].search(nm):
			return rule[1]
	return "beast"

func mob_desc_for(nm: String) -> String:
	for rule in mob_desc_rules:
		if rule[0].search(nm):
			return rule[1]
	return "A creature of the wilds."

# ---- Blueprints (BP port) ----

func bp_def(kind: String, id: String, spec: Dictionary) -> void:
	var s = Rng.clone(spec)
	s["kind"] = kind
	s["id"] = id
	bp_defs[kind + ":" + id] = s

func bp_get(kind: String, id: String):
	return bp_defs.get(kind + ":" + id, null)

func bp_has(kind: String, id: String) -> bool:
	return bp_defs.has(kind + ":" + id)

func bp_spawn(kind: String, id: String, over: Dictionary) -> Variant:
	var bp = bp_get(kind, id)
	if bp == null:
		return null
	var list := {}
	var base: Dictionary = bp.get("base", {})
	for key in base.keys():
		list[key] = Rng.clone(base[key])
	var comps: Dictionary = bp.get("comps", {})
	for k2 in comps.keys():
		list[k2] = Rng.clone(comps[k2])
	list["bp"] = kind + ":" + id
	for k3 in over.keys():
		list[k3] = over[k3]
	return list

func mob_scale(danger: int, boss: bool, dial: float) -> Dictionary:
	var hp_mul := 1.0
	var atk_mul := 1.0
	var gold_mul := 1.0
	var xp_mul := 1.0
	var title_bonus := 0
	if boss:
		hp_mul = 2.2
		atk_mul = 1.4
		gold_mul = 8.0
		xp_mul = 4.0
		title_bonus = 2
	return {
		"hp": int(round((12.0 + danger * 7.0) * hp_mul * dial)),
		"atk": int(round((3.0 + danger * 1.9) * atk_mul * dial)),
		"gold_mul": gold_mul,
		"xp": int(round((8.0 + danger * 7.0) * xp_mul)),
		"def": int(round(danger * 0.8)),
		"title_bonus": title_bonus,
	}

func _bp_define_all() -> void:
	for flav in mobs["species"].keys():
		for nm in mobs["species"][flav]:
			if bp_has("mob", nm):
				continue
			var ranged: int = 3 if mobs["ranged"].has(nm) else 0
			bp_def("mob", nm, {
				"icon": mob_icon_for(nm),
				"fac": mob_fac_for(nm),
				"ranged": ranged,
				"comps": {"sight": 6, "stun": 0, "calm": 0, "mark": 0, "inv": []},
				"loot": {"food": 0.4, "ammo": 1 if ranged > 0 else 0, "trinket": 0.22},
			})
	var rows := {
		"sheep": {"icon": "sheep", "hp": 8, "atk": 1, "def": 0, "txt": "A woolly grazer. Harmless unless cornered."},
		"cow": {"icon": "cow", "hp": 14, "atk": 3, "def": 1, "txt": "A broad-horned grazer. Too placid to start a fight."},
		"chicken": {"icon": "chicken", "hp": 6, "atk": 1, "def": 0, "txt": "A small farm fowl. Pecks, then flees."},
		"elk": {"icon": "sheep", "hp": 12, "atk": 2, "def": 1, "txt": "A tall antlered browser of the wilds."},
		"goat": {"icon": "sheep", "hp": 7, "atk": 1, "def": 0, "txt": "A sure-footed climber with a stubborn streak."},
	}
	for kind in rows.keys():
		var r: Dictionary = rows[kind]
		bp_def("fauna", kind, {
			"icon": r["icon"], "fac": "beast",
			"comps": {"sight": 5, "stun": 0, "calm": 0, "mark": 0, "inv": []},
			"stats": {"hp": r["hp"], "atk": r["atk"], "def": r["def"]},
			"txt": r["txt"],
		})
	var npc_stats_villager := {"hp": 14, "atk": 2, "def": 1, "sight": 5, "range": 0, "ammo": 0}
	bp_def("npc", "villager", {"icon": "folks", "fac": "town", "comps": {"inv": [], "mood": 0}, "stats": npc_stats_villager})
	bp_def("npc", "elder", {"icon": "elder", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 12, "atk": 1, "def": 1, "sight": 5, "range": 0, "ammo": 0}})
	bp_def("npc", "heal", {"icon": "heal", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 15, "atk": 2, "def": 1, "sight": 5, "range": 0, "ammo": 0}})
	bp_def("npc", "merch", {"icon": "merch", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0, "stock": []}, "stats": npc_stats_villager})
	bp_def("npc", "comp", {"icon": "comp", "fac": "town", "comps": {"inv": [], "bond": 0}, "stats": npc_stats_villager})
	bp_def("npc", "guard", {"icon": "guard", "fac": "town", "wander": 1, "comps": {"inv": [], "stun": 0, "calm": 0}, "stats": {"hp": 20, "atk": 5, "def": 3, "sight": 7, "range": 0, "ammo": 0}})
	bp_def("npc", "king", {"icon": "king", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 34, "atk": 5, "def": 2, "sight": 6, "range": 0, "ammo": 0}})
	bp_def("npc", "queen", {"icon": "queen", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 30, "atk": 4, "def": 2, "sight": 6, "range": 0, "ammo": 0}})
	bp_def("npc", "maid", {"icon": "maid", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 12, "atk": 1, "def": 0, "sight": 5, "range": 0, "ammo": 0}})
	bp_def("npc", "priest", {"icon": "priest", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 14, "atk": 2, "def": 1, "sight": 5, "range": 0, "ammo": 0}})
	bp_def("npc", "smith", {"icon": "smith", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0, "stock": []}, "stats": {"hp": 20, "atk": 4, "def": 2, "sight": 5, "range": 0, "ammo": 0}})
	bp_def("npc", "librarian", {"icon": "librarian", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 12, "atk": 1, "def": 1, "sight": 5, "range": 0, "ammo": 0}})
	bp_def("npc", "teacher", {"icon": "teacher", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 12, "atk": 1, "def": 1, "sight": 5, "range": 0, "ammo": 0}})
	bp_def("npc", "captain", {"icon": "guard", "fac": "town", "spec": 1, "comps": {"inv": [], "mood": 0}, "stats": {"hp": 26, "atk": 6, "def": 3, "sight": 7, "range": 0, "ammo": 0}})
	bp_def("npc", "traveler", {"icon": "traveler", "fac": "wanderer", "wander": 1, "comps": {"inv": [], "stun": 0, "calm": 0}, "stats": {"hp": 12, "atk": 3, "def": 1, "sight": 6, "range": 0, "ammo": 0}})
	bp_def("npc", "hunter", {"icon": "hunter", "fac": "wanderer", "wander": 1, "comps": {"inv": [], "stun": 0, "calm": 0}, "stats": {"hp": 14, "atk": 5, "def": 2, "sight": 8, "range": 4, "ammo": 5}})
	bp_def("npc", "adventurer", {"icon": "adventurer", "fac": "wanderer", "wander": 1, "comps": {"inv": [], "stun": 0, "calm": 0}, "stats": {"hp": 18, "atk": 6, "def": 2, "sight": 8, "range": 3, "ammo": 4}, "ranged_chance": 0.5})
	bp_def("npc", "raider", {"icon": "raider", "fac": "bandit", "wander": 1, "comps": {"inv": [], "stun": 0, "calm": 0}, "stats": {"hp": 16, "atk": 5, "def": 2, "sight": 7, "range": 0, "ammo": 0}, "ranged_chance": 0.5})

func npc_bp_stats(role: String) -> Dictionary:
	var bp = bp_get("npc", role)
	if bp == null:
		bp = bp_get("npc", "villager")
	return bp.get("stats", npc_bp_stats("villager"))

func item_use_def(uname: String) -> Variant:
	for u in items["uses"]:
		if u["n"] == uname:
			return u
	return null
