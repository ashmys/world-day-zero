DATA.mobs = {
  species: {
    fan: [
      "goblin scrapper",
      "starved wolf",
      "bandit cutthroat",
      "marsh wraith",
      "harpy",
      "ogre breaker",
      "troll of the ford",
      "dark knight",
      "wyvern hatchling",
      "hollow zealot",
      "iron legionnaire",
    ],
    grim: [
      "iron-fang wolf",
      "hedge warlock",
      "mist specter",
      "grave spider swarm",
      "cursed berserker",
      "blood cultist",
      "hellhound",
      "ghost of the bone road",
      "ancient serpent",
      "ashen witch",
      "rust legionary",
    ],
    sys: [
      "rust crawler",
      "error wisp",
      "glitch hound",
      "protocol enforcer",
      "null knight",
      "data leech",
      "crimson daemon",
      "rogue frame",
      "corrupted sentinel",
      "hollow acolyte",
      "legion hoplite",
    ],
  },
  ranged: [
    "mist specter",
    "harpy",
    "error wisp",
    "hedge warlock",
    "protocol enforcer",
    "wyvern hatchling",
    "blood cultist",
    "hollow zealot",
    "ashen witch",
    "hollow acolyte",
  ],
  titles: [
    "",
    "wandering ",
    "starved ",
    "battle-scarred ",
    "cursed ",
    "elite ",
    "ancient ",
    "nightmare ",
  ],
  rare_titles: [
    "dread ",
    "elder ",
    "warlord ",
    "graveborn ",
    "famine-touched ",
    "dusk-marked ",
    "hollow-crowned ",
    "the Unbowed ",
    "the Ninefold ",
    "the Last ",
  ],
  boss_names: [
    "the Ash Sovereign",
    "the Pale Empress",
    "Wolf-Father Grum",
    "Abbot Vesper",
    "the Null King",
    "Mad Queen Ravel",
    "the Hungering Star",
    "Warden of the Gate",
  ],
  fauna: ["sheep", "cow", "chicken", "elk", "goat"],
};
DATA.mob_icons = [
  [/knightmage|undead mage|undead warlock/, "mage"],
  [/sheep|goat|elk/, "sheep"],
  [/cow|ox|bull/, "cow"],
  [/chicken|hen|bird/, "chicken"],
  [/wolf|hound|dog/, "fang"],
  [/spider/, "spider"],
  [/serpent|snake/, "serpent"],
  [/wraith|ghost/, "ghost"],
  [/legion|knight|sentinel|frame|enforcer|crawler|protocol/, "machine"],
  [/harpy|wyvern|crow/, "bird"],
  [/ogre|troll|breaker|hoplite/, "ogre"],
  [/zealot|acolyte|witch|cultist|adept|bandit|cutthroat|rogue|madman|warlock|abbot/, "hood"],
  [/daemon|wisp|leech|error|glitch|imp/, "imp"],
  [/dragon/, "dragon"],
  [/hoarder/, "coinpile"],
];
function mob_icon(npc_ent) {
  for (var idx = 0; idx < DATA.mob_icons.length; idx++) {
    if (DATA.mob_icons[idx][0].test(npc_ent)) return DATA.mob_icons[idx][1];
  }
  return "fang";
}
DATA.mob_fac_rules = [
  [/undead |knightmage/, "undead"],
  [/legion|legionnaire|hoplite/, "legion"],
  [/null|error|glitch|protocol|sentinel|frame|daemon|data|rust|wisp|leech|crawler|corrupted|knight/, "riftspawn"],
  [/zealot|acolyte|cultist|witch|adept|warlock/, "cult"],
  [/wraith|ghost/, "undead"],
  [/sheep|cow|chicken|elk|goat/, "beast"],
  [/wolf|hound|dog|serpent|snake|spider|harpy|wyvern|dragon|ogre|troll/, "beast"],
  [/bandit|cutthroat|rogue|madman|abbot/, "bandit"],
];
function mob_fac(npc_ent) {
  for (var idx = 0; idx < DATA.mob_fac_rules.length; idx++) {
    if (DATA.mob_fac_rules[idx][0].test(npc_ent)) return DATA.mob_fac_rules[idx][1];
  }
  return "beast";
}
