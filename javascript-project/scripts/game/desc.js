var TILE_DESC = {
  o: "Deep ocean water. Swimmable, but every stroke costs stamina and a full turn. You can drink from open water.",
  w: "Shallow coastal water. Calm enough to swim and drink, but slow going all the same.",
  v: "A river of moving fresh water. Rivers are thinner than the sea and carve their own path through the wilds.",
  s: "Warm sand, blown into soft ripples. Easy walking in the open.",
  g: "Open grassland. The safest wild terrain — keep an eye on the horizon anyway.",
  f: "Dense forest. Trees break sight and slow every step, but hide foragers and prey alike.",
  m: "Stinking marsh. Deep muck slows you and something in the water bites.",
  h: "Rolling hills of hard earth and stone outcrops.",
  M: "A sheer mountain wall of gray stone. Too steep to climb without gear, and it blocks all sight.",
  k: "Broken rocky ground at the mountain's feet. Loose shale you can actually walk on.",
  n: "Packed snow. Cold numbs the fingers if you linger.",
  a: "Ash and cinder from old fires. The ground still burns in places.",
  r: "Crumbled ruins of something older. Rubble hides finds — and worse.",
  R: "A packed dirt road worn by cart and foot. Roads are the fastest ways between towns.",
  t: "Trodden dirt of a town street. Wells, doors and lanterns cluster nearby.",
  b: "A solid building wall, stone and timber. Solid as it looks — no seeing through this one.",
  H: "A timber-framed house wall with plaster and brick. Solid, blocking both path and sight.",
  L: "A waist-high dry-stone wall. You can see right over it — animals cannot cross it.",
  V: "A house wall with a shuttered window. Light and shapes pass; people do not.",
  O: "A hollow stone wall of the town palisade. Gaps between the stones let you see through, but nothing walks through.",
  W: "A stone town well. Interact to draw a drink and refill your thirst.",
  F: "A worn wooden or packed-earth floor of a home.",
  D: "A hinged door. Tap it to swing it open or shut — a shut door bars the sight beyond.",
  E: "A straw bed with wool blankets. Interact to sleep until dawn.",
  u: "Household furniture, cupboards and shelves. Solid, but you can see past it.",
  d: "A lair floor — bones, scorches and droppings. Something big den here.",
  p: "A waycamp with tents and a fire ring. Rest here to heal and set a checkpoint.",
  c: "A campfire of ringed stones and live embers. Warm light, a spot to cook raw meat, and a place to catch your breath.",
  P: "A rift — a wound in the world leaking violet light. Things crawl out of it at times.",
  A: "A cave mouth breathing cold air. Step in and interact to climb down into the dark below the world.",
  C: "Rough cave floor. The dark down here is absolute — torches, campfires and lit rooms are the only mercy.",
  K: "Living rock of the deep cave. It blocks path and sight, but a pickaxe breaks it apart.",
  J: "A damp cave floor furred with pale moss and fungal growth. Even the caves change the deeper you go.",
  Q: "Soft green-veined rock of the fungal deeps. It blocks path and sight; a pickaxe breaks it apart.",
  j: "Cold stone floor of the deep dark. The air tastes of old salt and older stone.",
  q: "Black stone of the deepest bands. It blocks path and sight; a pickaxe breaks it apart.",
  Y: "A climbable passage leading back up to the surface. Interact to climb out.",
  Z: "A dark mouth in the cave floor breathing colder air. Interact to climb down to the next depth.",
};
var KIND_DESC = {
  weapon: "A weapon. Equip it to raise attack; ranged ones also need matching ammo in your pack.",
  armor: "Armor. Equip it to turn blows aside.",
  trinket: "A trinket. Wearing it grants a small stat boon.",
  pack: "A backpack. Worn on the back it adds flat carrying capacity.",
  use: "A consumable. Use it once and it is gone.",
  ammo: "Ammunition for ranged weapons. Hold a bow or sling, then press Act with a hostile in sight.",
  coin: "Coins. They count as items and have weight like everything else.",
  mat: "A raw building material. Open the inspect panel on a nearby tile to build with it.",
};
var TOOL_DESC = {
  chop: "A chopping tool. Carry it to fell trees and break wooden doors, walls, beds and furniture.",
  mine: "A mining tool. Carry it to break stone walls, wells, rocks and mountain shale.",
  dig: "A digging tool. Carry it to cut grass, dig paths and turn earth.",
};

function desc_tile(ch) {
  var tile_ent = DATA.tile_idx[ch];
  if (!tile_ent) return "Unknown ground.";
  if (TILE_DESC[ch]) return TILE_DESC[ch];
  return "A " + tile_ent.name + " tile.";
}

function desc_item(it) {
  if (!it) return "";
  if (it.text) return it.text;
  var tmp_s = KIND_DESC[it.kind] || "An oddity of the world.";
  if (it.kind == "weapon" && it.range) return "A ranged weapon. Needs " + (it.ammo || "ammo") + ". Out of ammo, wielders close in to melee.";
  if (it.kind == "weapon" && it.tool) return TOOL_DESC[it.tool] || tmp_s;
  if (it.name == "ration" || it.name == "hardtack") return "Travel food, dry but dependable.";
  if (it.name == "water flask" || it.name == "cider flask") return "Sealed drink for the road.";
  if (it.name == "torch") return "A pitch torch. Use it to light or shutter the flame.";
  if (it.name == "wood") return "Felled and split timber. Build doors, floors, beds and torches with it.";
  if (it.name == "stone block") return "Dressed stone. Build hollow walls with it, or mend what the wild breaks.";
  return tmp_s;
}

function desc_mob_kind(name) {
  var nm = String(name || "").toLowerCase();
  for (var idx = 0; idx < DATA.mob_desc_rules.length; idx++) {
    if (DATA.mob_desc_rules[idx][0].test(nm)) return DATA.mob_desc_rules[idx][1];
  }
  return null;
}

function desc_fac(fac) {
  if (DATA.fac_desc && DATA.fac_desc[fac]) return DATA.fac_desc[fac];
  return "A faction of the world. Talk to its folk, trade, or fight — they will judge you either way.";
}

function desc_mob(mob_ent) {
  if (!mob_ent) return "";
  var base = desc_mob_kind(mob_ent.name);
  if (!base) {
    if (mob_ent.fac == "beast") base = "A wild beast. It hunts by smell and opportunit — wounded prey first.";
    else if (mob_ent.fac == "bandit") base = "A bandit of the wild roads. Takes what packs shine.";
    else if (mob_ent.fac == "undead") base = "One of the restless dead. It does not tire and does not talk.";
    else if (mob_ent.fac == "riftspawn") base = "A thing that crawled out of a rift. Reality frays around it.";
    else if (mob_ent.fac == "cult") base = "A follower of the hollow cult. Speaks to wounds in the world.";
    else if (mob_ent.fac == "legion") base = "A soldier of the rust legion. Marches in step with machines.";
    else base = "A hostile creature of the wilds.";
  }
  if (mob_ent.boss) base = "A named terror of the act — " + fac_label(mob_ent.fac) + ". Thick ring, thick hide, worse temper.";
  if (mob_ent.range > 0) base += " It attacks from a distance while its ammo lasts, then closes in.";
  if (mob_ent.inv && mob_ent.inv.length) base += " It carries a small pack of its own.";
  base += " " + ent_bio_line(mob_ent);
  return base;
}

function ent_bio_line(ent) {
  var job = null;
  if (typeof job_of == "function") job = job_of(ent);
  var line = "Age " + age_text(ent) + ".";
  if (job && DATA.jobs[job]) {
    var jd = DATA.jobs[job];
    line += " Works as a " + jd.name + " — " + jd.skill.name + ": " + jd.skill.desc;
  }
  return line;
}

function desc_npc(npc_ent) {
  if (!npc_ent) return "";
  var role = DATA.fac_names[npc_ent.fac] || "folk";
  var tmp_s = "A " + (npc_ent.sex || "folk") + " of the " + role + ".";
  if (npc_ent.role == "elder") tmp_s = "The town elder — keeper of names, favors and the ledger of who owes whom. Wanders the heart of town.";
  if (npc_ent.role == "merch") tmp_s = "The town general merchant. Sells tools, packs, arrows and whatever gear the roads bring in. Tap to trade.";
  if (npc_ent.role == "grocer") tmp_s = "The town food merchant. Restocks rations and drink every day — townsfolk buy their meals here. Tap to trade.";
  if (npc_ent.role == "heal") tmp_s = "A healer. For gold they mend wounds and let you rest.";
  if (npc_ent.role == "guard") tmp_s = "A town guard. Watches the gates and answers trouble with steel.";
  if (npc_ent.role == "traveler") tmp_s = "A wanderer on the roads, armed and wary. Townfolk like them.";
  if (npc_ent.role == "hunter") tmp_s = "A hunter with a bow. Keeps to the wilds and shoots before melee.";
  if (npc_ent.role == "raider") tmp_s = "A raider. The roads are their larder.";
  if (npc_ent.role == "adventurer") tmp_s = "An adventurer — by day they march for caves and dungeons, delve for loot, and camp come night.";
  if (npc_ent.role == "comp") tmp_s = "Your companion — they fight beside you and grow a bond each battle shared.";
  if (npc_ent.role == "king") tmp_s = "The king — crowned in the great castle at the heart of the high district.";
  if (npc_ent.role == "queen") tmp_s = "The queen — she keeps the castle's ledger and its peace.";
  if (npc_ent.role == "maid") tmp_s = "A castle maid. Keeps the royal chambers and hears every rumor first.";
  if (npc_ent.role == "priest") tmp_s = "A temple priest. Tends the altar and blesses whoever asks.";
  if (npc_ent.role == "smith") tmp_s = "The town blacksmith. Forges tools, nails and honest blades.";
  if (npc_ent.role == "librarian") tmp_s = "The keeper of the library. Shelves of dead languages and live secrets.";
  if (npc_ent.role == "teacher") tmp_s = "A school teacher. Drills letters, numbers and a little swordplay.";
  if (npc_ent.role == "captain") tmp_s = "The guard captain. Musters the watch and posts the patrol shifts.";
  if (npc_ent.child) tmp_s += " Born in town — a sign there are beds and food to spare.";
  tmp_s += " " + ent_bio_line(npc_ent);
  return tmp_s;
}
