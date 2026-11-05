function tap_action(wx, wy) {
  if (!STATE || STATE.phase != "play") return;
  if (typeof BLD !== "undefined" && BLD) {
    build_tap(wx, wy);
    return;
  }
  if (typeof THROW !== "undefined" && THROW) {
    if (THROW.gold) {
      var tmp_n = THROW.gold;
      if (STATE.hero.gold < tmp_n) tmp_n = STATE.hero.gold;
      THROW = null;
      tgt_chip_hide();
      throw_gold(tmp_n, wx, wy);
      return;
    }
    var t_idx = THROW.idx;
    THROW = null;
    tgt_chip_hide();
    throw_at(t_idx, wx, wy);
    return;
  }
  if (typeof SHOOT_TGT !== "undefined" && SHOOT_TGT) {
    shoot_tile(wx, wy);
    return;
  }
  if (typeof TGT !== "undefined" && TGT) {
    use_skill(TGT.id, { x: wx, y: wy });
    return;
  }
  var hero_ent = STATE.hero,
    dist_val = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
  if (dist_val == 0) {
    stop_walk();
    var own_ground = ground_at(hero_ent.pos.x, hero_ent.pos.y);
    if (own_ground) player_act("pickup");
    else player_act("wait");
    return;
  }
  if (dist_val == 1) {
    stop_walk();
    var npc_ent = npc_at(wx, wy);
    if (npc_ent) {
      if (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor || fac_aggro(npc_ent.fac)) {
        swing_npc(npc_ent);
        end_turn();
        refresh();
        return;
      }
      interact_npc(npc_ent);
      return;
    }
    var mob_ent = mob_at(wx, wy);
    if (mob_ent) {
      if (stance(mob_ent.fac, "player") < 0 || mob_ent.fac == "beast" || mob_ent.player_aggressor || fac_aggro(mob_ent.fac)) {
        if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
          log("Move blocked: no clear line to strike " + mob_ent.name + ".");
          refresh();
          return;
        }
        swing(mob_ent);
        end_turn();
        refresh();
        return;
      }
      beast_say(mob_ent);
      refresh();
      return;
    }
    var tch = tile_at(wx, wy);
    var tap_obj = typeof obj_at == "function" ? obj_at(wx, wy) : null;
    var tap_work = false;
    if (tap_obj) {
      var tap_def = DATA.objs[tap_obj.k];
      if (tap_def && tap_def.tool && !verb_interacts(tap_def.verb) && has_tool(hero_ent, tap_def.tool)) tap_work = true;
    }
    if (obj_blocks_at(wx, wy)) {
      stop_walk();
      if (ground_at(wx, wy)) {
        if (pickup_at(wx, wy)) end_turn();
        refresh();
        return;
      }
      if (work_tile(wx, wy)) refresh();
      return;
    }
    if (tap_work) {
      stop_walk();
      if (work_tile(wx, wy)) refresh();
      return;
    }
    if (
      tile_interactable(wx, wy) &&
      !ground_at(wx, wy) &&
      (!walkable(wx, wy) || (tch == "D" && door_state_closed(wx, wy)))
    ) {
      stop_walk();
      if (interact_at(wx, wy)) {
        end_turn();
        refresh();
      }
      return;
    }
    player_act("move", wx - hero_ent.pos.x, wy - hero_ent.pos.y);
    return;
  }
  if (ranged_click_shot(wx, wy)) {
    refresh();
    return;
  }
  if (ent_any_at(wx, wy)) {
    walk_to_ent(wx, wy);
    return;
  }
  if (typeof pickup_at == "function" && ground_at(wx, wy)) {
    stop_walk();
    if (typeof obj_blocks_at == "function" && obj_blocks_at(wx, wy)) {
      var pick_spot = walkable_near(wx, wy, 2);
      if (!pick_spot) {
        log("No free tile next to those items to walk to.", "warn");
        refresh();
        return;
      }
      if (pick_spot.x == hero_ent.pos.x && pick_spot.y == hero_ent.pos.y) {
        if (pickup_at(wx, wy)) end_turn();
        refresh();
        return;
      }
      start_walk(pick_spot.x, pick_spot.y);
      if (MAP.walk) MAP.walk.then_pick = 1;
      refresh();
      return;
    }
    if (typeof walkable == "function" && walkable(wx, wy)) {
      start_walk(wx, wy);
      if (MAP.walk) MAP.walk.then_pick = 1;
      refresh();
      return;
    }
    if (pickup_at(wx, wy)) end_turn();
    refresh();
    return;
  }
  if (typeof work_site == "function" && work_site(wx, wy)) {
    var work_spot = walkable_near(wx, wy, 2);
    if (!work_spot) {
      log("No free tile next to that one to walk to.", "warn");
      refresh();
      return;
    }
    stop_walk();
    if (work_spot.x == hero_ent.pos.x && work_spot.y == hero_ent.pos.y) {
      if (work_tile(wx, wy)) refresh();
      return;
    }
    start_walk(work_spot.x, work_spot.y);
    if (MAP.walk) MAP.walk.then_work = { x: wx, y: wy };
    refresh();
    return;
  }
  start_walk(wx, wy);
}
function walk_to_ent(wx, wy) {
  var hero_ent = STATE.hero;
  var spot = walkable_near(wx, wy, 2);
  if (!spot) {
    log("No free tile next to that one to walk to.", "warn");
    refresh();
    return;
  }
  if (spot.x == hero_ent.pos.x && spot.y == hero_ent.pos.y) {
    ent_arrive_act(wx, wy);
    return;
  }
  stop_walk();
  start_walk(spot.x, spot.y);
  if (MAP.walk) MAP.walk.then_ent = { x: wx, y: wy };
}
function ent_arrive_act(wx, wy) {
  var hero_ent = STATE.hero;
  if (dist(hero_ent.pos.x, hero_ent.pos.y, wx, wy) > 1) return;
  var npc_ent = npc_at(wx, wy);
  if (npc_ent) {
    if (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor || fac_aggro(npc_ent.fac)) {
      if (melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
        swing_npc(npc_ent);
        end_turn();
      } else log("No clear line to strike " + npc_ent.name + ".");
      refresh();
      return;
    }
    interact_npc(npc_ent);
    refresh();
    return;
  }
  var mob_ent = mob_at(wx, wy);
  if (mob_ent) {
    if (stance(mob_ent.fac, "player") < 0 || mob_ent.fac == "beast" || mob_ent.player_aggressor || fac_aggro(mob_ent.fac)) {
      if (melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
        swing(mob_ent);
        end_turn();
      } else log("No clear line to strike " + mob_ent.name + ".");
    } else beast_say(mob_ent);
    refresh();
    return;
  }
}
var KEYS = {};
KEYS.move_map = function () {
  var km = key_map();
  var out = {};
  out["ArrowUp"] = [0, -1];
  out["ArrowDown"] = [0, 1];
  out["ArrowLeft"] = [-1, 0];
  out["ArrowRight"] = [1, 0];
  out[km.move_up] = [0, -1];
  out[km.move_down] = [0, 1];
  out[km.move_left] = [-1, 0];
  out[km.move_right] = [1, 0];
  out[km.diag_ul] = [-1, -1];
  out[km.diag_ur] = [1, -1];
  out[km.diag_dl] = [-1, 1];
  out[km.diag_dr] = [1, 1];
  delete out[undefined];
  return out;
};
KEYS.act_of = function (key) {
  var km = key_map();
  var ids = Object.keys(km);
  for (var idx = 0; idx < ids.length; idx++) {
    if (km[ids[idx]] && km[ids[idx]] == key) return ids[idx];
  }
  return null;
};
KEYS.on_key = function (ev) {
  if (!STATE || UI.started === false) return;
  if (typeof THROW !== "undefined" && THROW) {
    if (ev.key == "Escape") {
      ev.preventDefault();
      THROW = null;
      tgt_chip_hide();
      notify("Throw cancelled.");
      refresh();
    }
    return;
  }
  if (typeof SHOOT_TGT !== "undefined" && SHOOT_TGT) {
    if (ev.key == "Escape") {
      ev.preventDefault();
      shoot_cancel();
    }
    return;
  }
  if (typeof TGT !== "undefined" && TGT) {
    if (ev.key == "Escape") {
      ev.preventDefault();
      tgt_cancel();
    }
    return;
  }
  if (typeof BLD !== "undefined" && BLD) {
    if (ev.key == "Escape") {
      ev.preventDefault();
      build_cancel("Build cancelled.");
    }
    return;
  }
  if (mask_open()) {
    if (ev.key == "Escape" && !UI.modal_lock) close_modal();
    return;
  }
  var mv = KEYS.move_map();
  if (mv[ev.key]) {
    ev.preventDefault();
    stop_walk();
    player_act("move", mv[ev.key][0], mv[ev.key][1]);
    return;
  }
  if (ev.key >= "1" && ev.key <= "9") {
    ev.preventDefault();
    var idx = parseInt(ev.key) - 1;
    var ids = (SET.shortcuts || []).filter((id) => shortcut_def(id));
    if (ids[idx]) {
      stop_walk();
      shortcut_run(ids[idx]);
      return;
    }
    if (STATE.hero.skill_ids[idx]) {
      stop_walk();
      shortcut_run(skill_shortcut_id(STATE.hero.skill_ids[idx]));
    }
    return;
  }
  var act = KEYS.act_of(ev.key);
  if (!act) return;
  ev.preventDefault();
  stop_walk();
  if (act == "wait") {
    player_act("wait");
    return;
  }
  if (act == "act") {
    act_context();
    return;
  }
  if (act == "attack" || act == "shoot" || act == "build" || act == "work") {
    shortcut_run(act);
    return;
  }
  if (act == "get") {
    player_act("pickup");
    return;
  }
  if (act == "interact") {
    player_act("interact");
    return;
  }
  if (act == "talk") {
    player_act("talk");
    return;
  }
  if (act == "swap") {
    player_act("swap", 0, 0);
    return;
  }
  if (act == "menu") {
    menu_modal();
    return;
  }
  var tabs = {
    inv: "equip",
    hero: "hero",
    skills: "skills",
    map: "quests",
    quests: "quests",
    folks: "folks",
    log: "others",
    world: "others",
  };
  if (tabs[act]) {
    panel_sheet(tabs[act]);
    return;
  }
};
