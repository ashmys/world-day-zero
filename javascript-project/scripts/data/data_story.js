DATA.threats = [
  {
    name: "the Ash Sovereign",
    kind: "warlord",
    lair_txt: "the Slag Fortress",
    text: "An old war machine crowned itself king of the ashlands.",
  },
  {
    name: "the Pale Empress",
    kind: "undead",
    lair_txt: "the Sunken Palace",
    text: "The dead do not stay buried in her garden.",
  },
  {
    name: "Wolf-Father Grum",
    kind: "beast",
    lair_txt: "the Black Pine Den",
    text: "The wolves have stopped hunting deer. They hunt roads.",
  },
  {
    name: "Abbot Vesper",
    kind: "cult",
    lair_txt: "the Shrouded Abbey",
    text: "He drains the life of the faithful to feed an unliving rite.",
  },
  {
    name: "the Null King",
    kind: "system",
    lair_txt: "the Server Cathedral",
    text: "Chunks of the world return [404] where he walks.",
  },
  {
    name: "Mad Queen Ravel",
    kind: "conqueror",
    lair_txt: "the Ninth Terrace",
    text: "Her decree: one realm, one throne, one subject left alive to cheer.",
  },
  {
    name: "the Hungering Star",
    kind: "cosmic",
    lair_txt: "the Breathing Crater",
    text: "Something fell from the sky and is still hungry.",
  },
  {
    name: "Warden of the Gate",
    kind: "rift",
    lair_txt: "the First Gate",
    text: "It was set to guard the way between worlds. It has opinions about you.",
  },
];
DATA.goals = [
  { t: "slay", txt: "Hunt down {boss} and end the threat." },
  { t: "slay", txt: "Break into {lair} and slay {boss}." },
  { t: "find", txt: "Recover the relic hidden in the old ruins." },
  { t: "find", txt: "Salvage the lost shipment from the ruins." },
  { t: "seal", txt: "Seal the rift before it widens." },
  { t: "seal", txt: "Close the rift bleeding monsters into the world." },
  { t: "ally", txt: "Reach a town elder and rally aid for the road ahead." },
  {
    t: "ally",
    txt: "Find someone in a town who still believes this can be stopped.",
  },
  { t: "tribute", txt: "Pay the elder's toll so the wardens let you pass." },
  { t: "tribute", txt: "Buy the covenant's favor with coin at a town." },
];
DATA.quest_tokens = [
  {
    tid: "wardensigil",
    name: "Warden Sigil",
    icon: "amulet",
    rar: 3,
    price: 120,
    txt: "A cold sigil cut before the rifts opened. The wardens sealed it under far stone when the first gate cracked.",
  },
  {
    tid: "voidore",
    name: "Void-Ore Shard",
    icon: "rock",
    rar: 3,
    price: 150,
    txt: "Ore that drank the light of some deeper dark. It never turns up in common seams or common packs.",
  },
  {
    tid: "kingfang",
    name: "Fang of the Old Pack",
    icon: "fang",
    rar: 3,
    price: 135,
    txt: "A fang long as a knife, from a beast that hunted these lands before the roads were roads.",
  },
];
DATA.stage_txt = {
  explore: "Travel to the marked ground near {place} and read the land yourself.",
  talk: "Find the {role} of {place} and ask what they know of the road ahead.",
  fetch: "Recover the {item} from {place}. It does not lie on common ground.",
  descend: "Go beneath {place}, past the mouth of the deep, and see how far it goes.",
};
DATA.twists = [
  {
    id: "bloodmoon",
    name: "Blood Moon",
    txt: "The moon turns red. Beasts grow bold.",
    fx: { mob: 0.35 },
  },
  {
    id: "faire",
    name: "Wandering Faire",
    txt: "Merchants flood the roads. Prices fall.",
    fx: { price: 0.75 },
  },
  {
    id: "prophecy",
    name: "Prophecy Dream",
    txt: "You dream the world's shape. The map opens in your mind.",
    fx: { reveal: 1 },
  },
  {
    id: "plague",
    name: "Grey Plague",
    txt: "Marshes rot. Even the rain tastes wrong.",
    fx: { hazard: 0.1 },
  },
];
DATA.resolutions = [
  {
    id: "slay",
    name: "Strike it down",
    txt: "End it with your own hands.",
    need: null,
  },
  {
    id: "ally",
    name: "Bind it with bonds",
    txt: "Bind it using the strength of your companions.",
    need: "comp",
  },
  {
    id: "seal",
    name: "Seal the wound",
    txt: "Close the gate, and the age with it.",
    need: null,
  },
  {
    id: "absorb",
    name: "Take its power",
    txt: "Absorb the heart of the threat.",
    need: "int",
  },
];
DATA.end_open = [
  "The {threat} falls silent.",
  "At the heart of {lair}, the story ends.",
  "The gate closes. The world exhales.",
];
DATA.end_life = {
  good: [
    "You spend the years after planting things: orchards, schools, rumors of peace.",
    "You open a small tea house at the crossroads. Heroes are charged double.",
  ],
  bad: [
    "You leave before the cheering starts. Old habits from another life.",
    "The world you saved never quite felt like yours. You keep walking.",
  ],
};
DATA.end_world = {
  high: [
    "Statues go up in every town. Half of them look nothing like you.",
    "The bards argue over your name for a hundred years. Both versions are wrong.",
  ],
  low: [
    "The towns quietly repair. Nobody agrees on what happened.",
    "History files you under 'weather event'.",
  ],
};
DATA.end_rom = [
  "{love} finds you at the road's end. Neither of you says the word home, but you both unpack.",
  "You and {love} grow old between adventures, arguing about maps.",
];
DATA.end_comp = [
  "Your companions scatter to their own stories, letters finding you like slow arrows.",
  "The inn keeps a table for the old party. Nobody sits there. Nobody removes it.",
];
DATA.dilemma = [
  {
    txt: "A village begs you to deal with bandits. Their elder offers everything they have.",
    opts: [
      {
        t: "Take the job for coin (30g)",
        cost: { gold: 30 },
        fx: { karma: 1, fame: 1 },
      },
      {
        t: "Refuse payment, help anyway",
        fx: { karma: 2 },
        risk: {
          stat: "str",
          dc: 11,
          hurt: "The bandits were real. You leave bruised but proud.",
        },
      },
      { t: "Rob the elder and walk on", fx: { karma: -2, gold: 45 } },
    ],
  },
  {
    txt: "A wounded stranger carries a sealed letter and a full purse.",
    opts: [
      {
        t: "Carry the letter to the next town",
        fx: { karma: 1, xp: 12 },
        risk: {
          stat: "agi",
          dc: 10,
          hurt: "Highwaymen took interest in the letter. You kept it, barely.",
        },
      },
      { t: "Take the purse, leave them water", fx: { gold: 35, karma: -1 } },
      { t: "Walk away", fx: {} },
    ],
  },
  {
    txt: "A starving dragonet is caught in a poacher's snare. It watches you warily.",
    opts: [
      {
        t: "Free it carefully",
        risk: {
          stat: "agi",
          dc: 11,
          hurt: "The snare was trapped. The dragonet watches you bleed.",
        },
        fx: { karma: 2, luk: 1 },
      },
      { t: "Kill it and sell the scales", fx: { karma: -2, gold: 55 } },
      { t: "Leave it. Not your war.", fx: { karma: -1 } },
    ],
  },
  {
    txt: "Two cults fight over a shrine. Both wave you over to help.",
    opts: [
      {
        t: "Help the small one that feeds refugees",
        fx: { karma: 1, fame: 1 },
        risk: {
          stat: "int",
          dc: 10,
          hurt: "You picked the losing side of a doctrine fight.",
        },
      },
      { t: "Help the rich one, take the tithe", fx: { gold: 50, karma: -1 } },
      { t: "Loot the shrine while they argue", fx: { gold: 30, karma: -2 } },
    ],
  },
  {
    txt: "A child shows you a 'magic stone'. It is genuinely magic and extremely cursed.",
    opts: [
      {
        t: "Buy it kindly at a fair price",
        cost: { gold: 15 },
        fx: { karma: 1, item: "stone" },
      },
      { t: "Warn the child and crush it", fx: { karma: 1, fame: 1 } },
      {
        t: "Trade your worst potion for it",
        cost: { item: 1 },
        fx: { karma: 1, item: "stone" },
      },
    ],
  },
  {
    txt: "A rival party lies defeated by a monster's den, leader failing fast.",
    opts: [
      {
        t: "Save the leader",
        risk: {
          stat: "vit",
          dc: 10,
          hurt: "You drag them out, but the den's fumes take your breath.",
        },
        fx: { karma: 2, fame: 1 },
      },
      { t: "Loot them and go", fx: { gold: 40, karma: -2 } },
      {
        t: "Share your potions and leave",
        cost: { item: 1 },
        fx: { karma: 1 },
      },
    ],
  },
];
DATA.meets = {
  comp: [
    "{name} the {cls} bows. 'The road eats lone walkers. I would walk with you.'",
    "{name} the {cls} looks you over. 'Interesting. I'm in.'",
    "You share a fire with {name} the {cls}. By dawn, they are packing your side of it.",
  ],
  love: [
    "{name} laughs at your worst joke and immediately regrets it.",
    "{name} keeps patching your armor 'for the metal's sake'.",
    "{name} saves your life and pretends it was convenient.",
  ],
  merch: [
    "'For you? Best price. For you specifically.' {name} smiles like a contract.",
    "{name} sells everything except weapons pointed at customers.",
    "{name} claims every item fell off a skyship. Repeatedly.",
  ],
};
DATA.lore_world = [
  "{world} is old enough that the roads forget their own names. Maps argue about it.",
  "They say {world} was stitched together from what survived. The seams still show at dusk.",
  "In {world} the seasons come late and leave early, as if the land hoards its warmth.",
  "{world} keeps its dead close and its secrets closer. Both surface after heavy rain.",
];
DATA.lore_origin = [
  "You wake at the edge of {town} with a head full of someone else's memories and a pack that is not yours.",
  "{town} took you in when the road spat you out. The elder says you talked in your sleep — in an older tongue.",
  "You staggered into {town} half-dead, carrying a compass that points at trouble instead of north.",
  "The folk of {town} found you in the ash of a shrine no one remembers building. You have been paying the debt since.",
];
DATA.lore_threat = [
  "Now {threat} moves out of {lair}, and the roads grow quiet where it walks. Someone has to answer that.",
  "The wardens blame {threat} for the thinning of the world. Its seat is {lair}, and it is not finished.",
  "From {lair}, {threat} gathers what the world dropped. The towns pray for a hero and expect a grave.",
  "{threat} has begun unpicking the edges of things. The trail starts at {lair}, if anyone is fool enough to follow it.",
];
