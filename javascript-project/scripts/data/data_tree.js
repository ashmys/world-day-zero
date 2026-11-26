function body_def(id) {
  return DATA.bodies.find((tmp_b) => tmp_b.id == id) || DATA.bodies[1];
}

function tree_node(id) {
  for (var idx = 0; idx < DATA.tree.cats.length; idx++) {
    var tmp_n = DATA.tree.cats[idx].nodes.find((wx) => wx.id == id);
    if (tmp_n) return tmp_n;
  }
  return null;
}

function start_skill_def(id) {
  return DATA.start_skills.find((tmp_s) => tmp_s.id == id) || null;
}

function start_skill_budget() {
  return 3;
}

DATA.bodies = [
  {
    id: "slight",
    name: "Slight",
    icon: "body_slim",
    size: 0.85,
    kg: 52,
    arms: 2,
    mods: { agi: 1 },
    txt: "Small frame and light step. Less room to strap things onto.",
  },
  {
    id: "average",
    name: "Average",
    icon: "body_avg",
    size: 1,
    kg: 74,
    arms: 2,
    mods: {},
    txt: "A standard human build. Baseline carry.",
  },
  {
    id: "sturdy",
    name: "Sturdy",
    icon: "body_sturdy",
    size: 1.2,
    kg: 98,
    arms: 2,
    mods: { str: 1, vit: 1, agi: -1 },
    txt: "Broad frame with thick limbs. Hauls more, packs more.",
  },
];
DATA.tree = {
  basic: [
    ["Attack", "Swing at an adjacent foe or strike along a clear line."],
    ["Defend", "Guard stance braces you against the next blows."],
    ["Wait", "Skip a turn and let the world move around you."],
    ["Sleep", "Camp where you stand, or rest safe at an inn."],
    ["Use", "Use, equip or apply anything you carry."],
    ["Pickup", "Take what the ground offers, up to what you can carry."],
    ["Throw", "Hurl an item or coins up to 4 tiles away."],
    ["Talk", "Speak with whoever stands beside you."],
  ],
  cats: [
    {
      id: "warfare",
      name: "Warfare",
      nodes: [
        {
          id: "edge1",
          name: "Keen Edge",
          max: 2,
          txt: "Crit chance +4% per rank.",
        },
        {
          id: "edge2",
          name: "Deep Cuts",
          max: 2,
          req: ["edge1"],
          txt: "Attack +2 per rank.",
        },
        {
          id: "wall1",
          name: "Shield Wall",
          max: 2,
          txt: "Defense +2 per rank.",
        },
        {
          id: "wall2",
          name: "Last Stand",
          max: 1,
          req: ["wall1"],
          txt: "Defense +2 more.",
        },
      ],
    },
    {
      id: "mystic",
      name: "Mysticism",
      nodes: [
        {
          id: "font1",
          name: "Mana Font",
          max: 2,
          txt: "Max MP +4 per rank.",
        },
        {
          id: "font2",
          name: "Deep Reserve",
          max: 1,
          req: ["font1"],
          txt: "Max MP +6 more.",
        },
        {
          id: "focus1",
          name: "Clear Mind",
          max: 1,
          txt: "Regenerate 1 MP every turn.",
        },
        {
          id: "fireball",
          name: "Fireball",
          art: 1,
          max: 1,
          req: ["font1"],
          txt: "Hurl fire at one spot; the blast scorches every foe around it.",
        },
        {
          id: "healart",
          name: "Healing Light",
          art: 1,
          max: 2,
          req: ["font1"],
          txt: "A warm light knits your wounds: heal 14 + INT (more per rank).",
        },
        {
          id: "iceball",
          name: "Iceball",
          art: 1,
          max: 1,
          req: ["font1"],
          txt: "A freezing sphere that chills and stuns one foe.",
        },
        {
          id: "firebreath",
          name: "Fire Breath",
          art: 1,
          max: 1,
          req: ["font1"],
          txt: "Exhale a line of flame through the foes ahead.",
        },
        {
          id: "teleport1",
          name: "Teleportation",
          art: 1,
          max: 1,
          req: ["focus1"],
          txt: "Step through the veil to any open tile within 8.",
        },
        {
          id: "necromancy",
          name: "Necromancy",
          art: 1,
          max: 1,
          req: ["font2"],
          txt: "Raise a nearby corpse as a skeleton ally that fights beside you.",
        },
        {
          id: "telepathy",
          name: "Telepathy",
          max: 1,
          req: ["focus1"],
          txt: "Speak with any visible soul, no matter the distance.",
        },
      ],
    },
    {
      id: "wilds",
      name: "Wilds",
      nodes: [
        {
          id: "lungs1",
          name: "Steady Lungs",
          max: 2,
          txt: "Max stamina +10 per rank.",
        },
        {
          id: "path1",
          name: "Pathfinder",
          max: 1,
          txt: "Auto-walk takes 12% less time per tile.",
        },
        {
          id: "scout1",
          name: "Scout",
          max: 1,
          txt: "Sight range +4 tiles.",
        },
        {
          id: "night_vision",
          name: "Night Vision",
          max: 2,
          req: ["scout1"],
          txt: "See +4 tiles further in darkness, night and underground.",
        },
      ],
    },
    {
      id: "living",
      name: "Living",
      nodes: [
        {
          id: "haul1",
          name: "Hauling",
          max: 2,
          txt: "Weight capacity +15% per rank.",
        },
        {
          id: "pack1",
          name: "Packing",
          max: 2,
          txt: "Weight capacity +8% per rank.",
        },
        {
          id: "camp1",
          name: "Campcraft",
          max: 1,
          txt: "Camping heals +10% more and ambushes strike less often.",
        },
        {
          id: "app1",
          name: "Appraisal",
          max: 1,
          txt: "Selling prices +10%.",
        },
        {
          id: "forage1",
          name: "Foraging",
          max: 1,
          txt: "Fallen foes and wild finds yield loot more often.",
        },
        {
          id: "trollskin",
          name: "Troll Skin",
          max: 1,
          req: ["camp1"],
          txt: "Trollish flesh knits fast: +1 HP every turn while not starving, on top of normal regen.",
        },
      ],
    },
  ],
};
DATA.start_skills = [
  { id: "strike", kind: "active", cost: 3, name: "Power Strike", txt: "Heavy blow, x1.8 dmg." },
  { id: "soulpalm", kind: "active", cost: 3, name: "Soul Palm", txt: "Soul strike, ignores defense." },
  { id: "palm", kind: "active", cost: 2, name: "Iron Palm", txt: "Strike, may stun." },
  { id: "smite", kind: "active", cost: 3, name: "Smite", txt: "Holy damage to an adjacent foe." },
  { id: "venom", kind: "active", cost: 2, name: "Venom Edge", txt: "Hit and poison the foe." },
  { id: "bolt", kind: "active", cost: 3, name: "Astral Bolt", txt: "Ranged magic hit, range 4." },
  { id: "aim", kind: "active", cost: 3, name: "Precise Shot", txt: "Ranged hit, range 5." },
  { id: "whirl", kind: "active", cost: 4, name: "Whirl", txt: "Hits every adjacent foe." },
  { id: "flamewave", kind: "active", cost: 4, name: "Flame Wave", txt: "Line wave 3 tiles, hits all." },
  { id: "guard", kind: "active", cost: 2, name: "Guard Stance", txt: "Def +4 for 5 turns." },
  { id: "ward", kind: "active", cost: 3, name: "Mana Ward", txt: "Shield absorbs 12 dmg." },
  { id: "meditate", kind: "active", cost: 2, name: "Meditate", txt: "Restore MP each turn." },
  { id: "calm", kind: "active", cost: 2, name: "Inner Calm", txt: "Heal yourself a little." },
  { id: "mend", kind: "active", cost: 3, name: "Mend", txt: "Heal 18 + INT." },
  { id: "echo", kind: "active", cost: 4, name: "Echo Blade", txt: "A spirit strikes for 4 turns." },
  { id: "drain", kind: "active", cost: 3, name: "Siphon", txt: "Drain HP from a foe." },
  { id: "shadow", kind: "active", cost: 2, name: "Shadow Step", txt: "Blink 3 tiles away." },
  { id: "track", kind: "active", cost: 1, name: "Track Prey", txt: "Mark nearby enemies." },
  { id: "sickle", kind: "active", cost: 2, name: "Sickle Sweep", txt: "Wide cut, +2 HP back." },
  { id: "hammerblow", kind: "active", cost: 3, name: "Hammer Blow", txt: "Crushing hit, armor means little." },
  { id: "shieldbash", kind: "active", cost: 3, name: "Shield Bash", txt: "Slam with the shield, often stuns." },
  { id: "salve", kind: "active", cost: 2, name: "Field Salve", txt: "Quick poultice, heals 10 + INT." },
  { id: "coinshot", kind: "active", cost: 3, name: "Coin Fling", txt: "Fling 3 gold, range 4, hits hard." },
  { id: "insight", kind: "active", cost: 3, name: "Insight", txt: "Strike a read weakness, ignores def." },
  { id: "sweep", kind: "active", cost: 2, name: "Quick Sweep", txt: "Spin: clips every adjacent foe." },
  { id: "font", kind: "passive", cost: 2, name: "Arcane Font", txt: "+4 max MP." },
  { id: "edge", kind: "passive", cost: 2, name: "Keen Instinct", txt: "+5% critical chance." },
  { id: "trance", kind: "passive", cost: 2, name: "Still Mind", txt: "+3 max MP and +2% dodge." },
  { id: "ironframe", kind: "passive", cost: 2, name: "Iron Frame", txt: "+8 max HP." },
  { id: "frail", kind: "negative", cost: -2, name: "Frail", txt: "Max HP -12%. Grants 2 skill points." },
  { id: "anemic", kind: "negative", cost: -2, name: "Anemic", txt: "Max MP -25%. Grants 2 skill points." },
  { id: "clumsy", kind: "negative", cost: -1, name: "Clumsy", txt: "Dodge -8%. Grants 1 skill point." },
  { id: "coward", kind: "negative", cost: -2, name: "Coward", txt: "Attack -10%. Grants 2 skill points." },
  { id: "winded", kind: "negative", cost: -1, name: "Winded", txt: "Max stamina -30%. Grants 1 skill point." },
  { id: "cursed", kind: "negative", cost: -2, name: "Cursed", txt: "Crit -10%. Grants 2 skill points." },
];
