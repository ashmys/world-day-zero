var WEAPON_VOICE = {
  sword: "wsword",
  blade: "wsword",
  dagger: "wdagger",
  axe: "waxe",
  pickaxe: "waxe",
  shovel: "wdagger",
  spear: "wspear",
  hammer: "whammer",
  gauntlet: "whammer",
  staff: "wstaff",
  bow: "wbow",
  sling: "wbow",
  torch: "wsword",
  fist: "wfist",
};
var MOB_HIT_VOICE = {
  beast: "vclaw",
  undead: "vbone",
  bandit: "wsword",
  rust: "whammer",
  hollow: "vbone",
  riftspawn: "vsmite",
};

function weapon_sfx_name(wkind) {
  return WEAPON_VOICE[wkind] || "wfist";
}

function mob_hit_sfx_name(mob_ent) {
  var fac = mob_ent && mob_ent.fac ? mob_ent.fac : "";
  if (MOB_HIT_VOICE[fac]) return MOB_HIT_VOICE[fac];
  if (mob_ent && mob_ent.prey) return "vclaw";
  return "wfist";
}

AUD.NAME_MAP = {
  hit: "attack",
  crit: "attack",
  thud: "hurt",
  ui: "click",
};
AUD.RATE_MAP = {
  chop: 1.15,
  mine: 0.8,
  dig: 0.9,
  coin: 1.2,
  pickup: 1.1,
  eat: 0.85,
  drink: 0.95,
  place: 0.75,
};
