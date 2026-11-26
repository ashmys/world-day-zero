var KEYS = {};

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
        if (melee_weapon_of(hero_ent) || !ranged_weapon_of(hero_ent)) {
          if (!melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
            log("Move blocked: no clear line to strike " + npc_ent.name + ".");
            refresh();
            return;
          }
          swing_npc(npc_ent);
          end_turn();
          refresh();
          return;
        }
        if (ranged_click_shot(wx, wy)) {
          refresh();
          return;
        }
        if (melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
          swing_npc(npc_ent);
          end_turn();
          refresh();
          return;
        }
        log("Move blocked: no clear line to strike " + npc_ent.name + ".");
        refresh();
        return;
      }
      interact_npc(npc_ent);
      return;
    }
    var mob_ent = mob_at(wx, wy);
    if (mob_ent) {
      var tap_hostile = stance(mob_ent.fac, "player") < 0 || mob_ent.player_aggressor || fac_aggro(mob_ent.fac);
      if (tap_hostile) {
        if (melee_weapon_of(hero_ent) || !ranged_weapon_of(hero_ent)) {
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
        if (ranged_click_shot(wx, wy)) {
          refresh();
          return;
        }
        if (melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
          swing(mob_ent);
          end_turn();
          refresh();
          return;
        }
        log("Move blocked: no clear line to strike " + mob_ent.name + ".");
        refresh();
        return;
      }
      if (mob_ent.fac == "beast") {
        stop_walk();
        hunt_step(mob_ent.id);
        refresh();
        return;
      }
      calm_mob_act(mob_ent);
      return;
    }
    var tch = tile_at(wx, wy);
    var tap_obj = typeof obj_at == "function" ? obj_at(wx, wy) : null;
    var tap_work = false;
    if (tap_obj) {
      var tap_def = DATA.objs[tap_obj.k];
      if (tap_def && tap_def.tool && !verb_interacts(tap_def.verb)) tap_work = true;
    }
    var tap_tile_work = false;
    if (!tap_obj && typeof work_site == "function") {
      var tap_site = work_site(wx, wy);
      if (tap_site && tap_site.kind == "tile" && tap_site.tool) tap_tile_work = true;
    }
    var blocked_tile = obj_blocks_at(wx, wy);
    var tool_ready = false;
    if (tap_obj && tap_obj.k && DATA.objs[tap_obj.k] && DATA.objs[tap_obj.k].tool)
      tool_ready = !!work_tool_for(hero_ent, DATA.objs[tap_obj.k].tool, false);
    if (tap_tile_work && SET.act_tools == "hands") tool_ready = true;
    if (blocked_tile) {
      stop_walk();
      if (ground_at(wx, wy)) {
        if (pickup_at(wx, wy)) end_turn();
        refresh();
        return;
      }
      if (SET.act_tapwork && work_tile(wx, wy)) refresh();
      return;
    }
    if (SET.act_tapwork && (tap_work || tap_tile_work) && tool_ready) {
      stop_walk();
      if (work_tile(wx, wy)) refresh();
      return;
    }
    if (typeof tile_lootable == "function" && tile_lootable(wx, wy) && !ground_at(wx, wy) && !tap_obj) {
      stop_walk();
      if (interact_at(wx, wy)) {
        end_turn();
        refresh();
      }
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
    AUD.play("click", 0.25, 1.15);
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
      var pick_spot = walkable_near_path(wx, wy, 2);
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
  if (typeof tile_lootable == "function" && tile_lootable(wx, wy)) {
    stop_walk();
    if (typeof walkable == "function" && walkable(wx, wy)) {
      AUD.play("click", 0.25, 1.15);
      start_walk(wx, wy);
      if (MAP.walk) MAP.walk.then_loot = { x: wx, y: wy };
      refresh();
      return;
    }
    var loot_spot = walkable_near_path(wx, wy, 2);
    if (!loot_spot) {
      log("No free tile next to that ruin to walk to.", "warn");
      refresh();
      return;
    }
    if (loot_spot.x == hero_ent.pos.x && loot_spot.y == hero_ent.pos.y) {
      if (interact_at(wx, wy)) end_turn();
      refresh();
      return;
    }
    start_walk(loot_spot.x, loot_spot.y);
    if (MAP.walk) MAP.walk.then_loot = { x: wx, y: wy };
    refresh();
    return;
  }
  if (typeof work_site == "function" && work_site(wx, wy)) {
    stop_walk();
    if (typeof walkable == "function" && walkable(wx, wy)) {
      AUD.play("click", 0.25, 1.15);
      start_walk(wx, wy);
      refresh();
      return;
    }
    var work_spot = walkable_near_path(wx, wy, 2);
    if (!work_spot) {
      log("No free tile next to that one to walk to.", "warn");
      refresh();
      return;
    }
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
  var spot = walkable_near_path(wx, wy, 2);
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
  if (MAP.walk) {
    var near_mob = mob_at(wx, wy);
    if (near_mob && near_mob.fac == "beast" && stance(near_mob.fac, "player") >= 0 && !near_mob.player_aggressor)
      MAP.walk.then_hunt = near_mob.id;
    else MAP.walk.then_ent = { x: wx, y: wy };
  }
}

function ent_arrive_act(wx, wy) {
  var hero_ent = STATE.hero;
  if (dist(hero_ent.pos.x, hero_ent.pos.y, wx, wy) > 1) return;
  var npc_ent = npc_at(wx, wy);
  if (npc_ent) {
    if (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor || fac_aggro(npc_ent.fac)) {
      if (melee_weapon_of(hero_ent) || !ranged_weapon_of(hero_ent)) {
        if (melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
          swing_npc(npc_ent);
          end_turn();
        } else log("No clear line to strike " + npc_ent.name + ".");
        refresh();
        return;
      }
      if (ranged_click_shot(wx, wy)) {
        refresh();
        return;
      }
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
    if (stance(mob_ent.fac, "player") < 0 || mob_ent.player_aggressor || fac_aggro(mob_ent.fac)) {
      if (melee_weapon_of(hero_ent) || !ranged_weapon_of(hero_ent)) {
        if (melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
          swing(mob_ent);
          end_turn();
        } else log("No clear line to strike " + mob_ent.name + ".");
        refresh();
        return;
      }
      if (ranged_click_shot(wx, wy)) {
        refresh();
        return;
      }
      if (melee_line(hero_ent.pos.x, hero_ent.pos.y, wx, wy)) {
        swing(mob_ent);
        end_turn();
      } else log("No clear line to strike " + mob_ent.name + ".");
      refresh();
      return;
    }
    if (mob_ent.fac == "beast") {
      stop_walk();
      hunt_step(mob_ent.id);
      refresh();
      return;
    }
    calm_mob_act(mob_ent);
    return;
  }
}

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
  if (!STATE || STATE.phase != "play" || UI.started === false) return;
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
  if (ev.key == "Alt") {
    ev.preventDefault();
    inspect_toggle();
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
    var ids = shortcut_bar_list();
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
