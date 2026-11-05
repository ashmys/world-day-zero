const fs = require("fs");
const path = require("path");
const acorn = require("/home/z/.npm-global/lib/node_modules/acorn");

function list_js(dir, out) {
  fs.readdirSync(dir).forEach((tmp_f) => {
    const text = path.join(dir, tmp_f);
    const st = fs.statSync(text);
    if (st.isDirectory()) list_js(text, out);
    else if (tmp_f.endsWith(".js")) out.push(text);
  });
  return out;
}

const GLOBAL_NAMES = new Set(
  ("S W LOG DBG SET DATA POOLS MODLIST REN IN UI BP TGT THROW TRV TRV_HALTED MAP FX ACH VFS " +
    "GP BOOT ICON_LIST ICON_IMG ICON_TINT ICON_MISSING ICON_SET ICON_DIR ICON_DIR_BY_NAME " +
    "VIS CHUNK_CACHE SEC_MASK SEC_PREVIEW SEC_FALLBACK REGION_CACHE SEC_TERRAIN_CACHE " +
    "LIGHT_SOURCES DANGER_ZONES SHORTCUT_DEFS SHORTCUT_FN KEY_ACTIONS GP_ACTIONS MODES TURN_SPEEDS " +
    "TABS MENU_TABS SETTINGS_TABS LOG_FILTERS SKILL_ICON SKILL_SHAPES TREE_ARTS BB_STYLES BB_HEX " +
    "uid log log_talk dbg notify dist sgn clamp pick roll rnd chance clone shuffle hash hero toast " +
    "elv modal close_modal mask_open refresh fov ensure_chunks ensure_area ensure_line tile_at " +
    "set_tile passable walkable is_swim opq is_wild seen_at obj_at obj_hp_left mark_vis sec_of " +
    "chunk_of_x chunk_key get_chunk gen_chunk add_mob add_npc mob_at npc_at ground_at ix_ready " +
    "ix_dirty ix_move ix_zap gkey path_find_cost los_clear attack_line melee_line " +
    "icon_el icon_tint draw_icon bb_fill bb_parse bb_plain itx entx regx objx effx numx tag_wrap " +
    "stat_bar stat_chip stat_chip_icon tip_bind panel_sheet build_actbar menu_modal settings_modal " +
    "gen_mob gen_npc gen_npc_wander gen_hero gen_item gen_ammo gen_mat gen_food_item item_mass " +
    "ammo_kg bag_weight carry_caps calc_derived tree_rank tree_node mob_icon mob_fac npc_by_tn " +
    "town_pos town_shape town_radii town_exits town_building_spots town_beds has_town town_dist " +
    "danger_at danger_now danger_for night_dark ambient_light light_at lit_here is_night full_moon " +
    "day_phase day_clock day_time_text stance set_stance stance_desc stance_ring fac_label " +
    "region_at region_seed region_seed_at sector_seen sector_terrain sector_preview sector_blit " +
    "sec_mask_arr sec_mask_mark sec_mask_cell pack_sec_masks rle_pack rle_unpack cell_hash v_noise " +
    "temp_at temp_mul w_pick elev land_at river_char terrain_char_at with_rng set_seed " +
    "auto_save set_checkpoint save_to save_decode ls_get ls_set ls_del vfs_read vfs_write " +
    "vfs_del vfs_status start_walk stop_walk walk_step path_to player_act end_turn " +
    "move_player swing swing_npc mob_die npc_die on_death add_hp set_hp " +
    "gain_xp fame use_skill cast_skill cast_tree_art tree_learn skill_def skill_shape tree_art_ok " +
    "tgt_begin tgt_cancel tgt_tiles skill_icon skill_shortcut_id shortcut_def shortcut_run " +
    "log_line_el log_filter_bar chat_line_el chat_refresh log_view log_class fx_attack fx_dmg " +
    "fx_say fx_offset fx_hit_mark fx_break fx_shake shake_offset ent_tint ent_base_color " +
    "draw_ent_icon ren_stance_outline tile_tex tex_shade site_for item_stats " +
    "sleep sleep_bed interact interact_npc npc_chat_line say_fill dev_command " +
    "ach_earn ach_count ach_note_seed perk_list unlock_list UI_FONT " +
    "CS TSEC LOD_TS TOWN_R GOLD_KG SEE_LIGHT TORCH_R DAY_LEN GAME_VERSION VERSION_NOTE " +
    "SEC_PX SEC_STRUCT SEC_MASK_N REGION_GRID REGION_CHANCE REGION_WOBBLE CHUNK_KEEP_SEEN " +
    "CHUNK_SOFT_CAP CHUNK_GEN_BUDGET LOG_MAX LOG_MERGE_WINDOW FOG_EPOCH OUTLINE_CV ICON_KEEP " +
    "TEX_FULL BP_MERCH_TOOLS TGT_CHIP").split(/\s+/).filter(Boolean),
);

function guess_name(decl_name, init_src, is_param, is_catch) {
  if (is_catch) return "err";
  if (decl_name == "e" && is_param) return "ev";
  const src = init_src || "";
  const has = (re) => re.test(src);
  if (has(/hero\(\)|S\.hero\b/)) return "hero_ent";
  if (has(/mob_at\(|gen_mob\(|W\.mobs\b/)) return "mob_ent";
  if (has(/npc_at\(|gen_npc|W\.npcs\b/)) return "npc_ent";
  if (has(/DATA\.tile_idx|tile_at\(/)) return "tile_ent";
  if (has(/calc_derived/)) return "derived";
  if (has(/\bdist\(|Math\.hypot/)) return "dist_val";
  if (has(/\broll\(|\brnd\(|chance\(|cell_hash|thash\(|Math\.random/)) return "roll_val";
  if (has(/elv\(|createElement|querySelector|getElementById/)) return "elm";
  if (has(/getContext/)) return "g2d";
  if (has(/chunk_of_x|get_chunk|W\.chunks|chunk_key|gen_chunk/)) return "chunk";
  if (has(/sec_of|sector_/)) return "sec_val";
  if (has(/\.then\(|Promise/)) return "prom";
  if (has(/clamp\(/)) return "clamped";
  if (has(/^\s*\{\s*\}\s*$|^\s*\[\s*\]\s*$|\.slice\(|\.filter\(|\.map\(|shuffle|\.concat\(/)) return "list";
  if (has(/toLowerCase|toUpperCase|\.trim\(|\.split\(|\.join\(|charAt|substring|substr\(|toString|JSON\.stringify|replace\(/)) return "text";
  if (has(/addEventListener|setTimeout|setInterval|requestAnimationFrame/)) return "timer";
  if (has(/performance\.now|Date\.now/)) return "now_ms";
  if (has(/querySelectorAll|Object\.keys/)) return "names";
  if (/^\s*0\s*$/.test(src)) {
    if (decl_name == "i") return "idx";
    if (decl_name == "j") return "jdx";
    return "count";
  }
  const var_map = { i: "idx", j: "jdx", k: "key", x: "wx", y: "wy" };
  if (!is_param && var_map[decl_name]) return var_map[decl_name];
  if (is_param) {
    const param_map = {
      h: "hero_ent",
      m: "mob_ent",
      n: "npc_ent",
      i: "idx",
      j: "jdx",
      k: "key",
      x: "wx",
      y: "wy",
      s: "text",
      v: "val",
      o: "obj",
      e: "ev",
    };
    if (param_map[decl_name]) return param_map[decl_name];
  }
  return "tmp_" + decl_name;
}

function rename_file(file, dry) {
  const src = fs.readFileSync(file, "utf8");
  let ast;
  try {
    ast = acorn.parse(src, { ecmaVersion: 2022, allowReturnOutsideFunction: true });
  } catch (err) {
    console.log("PARSE FAIL", file, err.message);
    return 0;
  }
  const scopes = new Map();
  function make_scope(node) {
    const sc = { node: node, names: new Set(), renames: new Map(), params: [] };
    scopes.set(node, sc);
    return sc;
  }
  function is_scope_node(node) {
    return (
      node.type == "FunctionDeclaration" ||
      node.type == "FunctionExpression" ||
      node.type == "ArrowFunctionExpression" ||
      node.type == "CatchClause" ||
      node.type == "Program"
    );
  }
  function collect_pattern_names(pat, out) {
    if (!pat) return;
    if (pat.type == "Identifier") out.push(pat);
    else if (pat.type == "AssignmentPattern") collect_pattern_names(pat.left, out);
    else if (pat.type == "RestElement") collect_pattern_names(pat.argument, out);
    else if (pat.type == "ObjectPattern")
      pat.properties.forEach((pr) => collect_pattern_names(pr.value || pr.argument, out));
    else if (pat.type == "ArrayPattern") pat.elements.forEach((e2) => collect_pattern_names(e2, out));
  }
  function pass_a(node, parent_sc) {
    if (!node || typeof node.type != "string") return;
    let sc = parent_sc;
    if (is_scope_node(node)) {
      sc = make_scope(node);
      if (
        node.type == "FunctionDeclaration" &&
        node.id &&
        node.id.name
      ) {
        if (parent_sc) parent_sc.names.add(node.id.name);
        sc.names.add(node.id.name);
      }
      (node.params || []).forEach((prm) => {
        const ids = [];
        collect_pattern_names(prm, ids);
        ids.forEach((id) => sc.names.add(id.name));
      });
      if (node.type == "CatchClause" && node.param) {
        const ids = [];
        collect_pattern_names(node.param, ids);
        ids.forEach((id) => sc.names.add(id.name));
      }
    }
    if (node.type == "VariableDeclaration") {
      node.declarations.forEach((decl) => {
        const ids = [];
        collect_pattern_names(decl.id, ids);
        ids.forEach((id) => sc.names.add(id.name));
      });
    }
    for (const key of Object.keys(node)) {
      if (key == "loc" || key == "range") continue;
      const val = node[key];
      if (Array.isArray(val)) val.forEach((val_2) => pass_a(val_2, sc));
      else if (val && typeof val.type == "string") pass_a(val, sc);
    }
  }
  pass_a(ast, null);
  const root_sc = scopes.get(ast);
  const edits = [];
  const scope_chain = [];
  function current_sc() {
    return scope_chain[scope_chain.length - 1];
  }
  function find_rename(name) {
    for (let idx = scope_chain.length - 1; idx >= 0; idx--) {
      if (scope_chain[idx].renames.has(name)) return scope_chain[idx].renames.get(name);
    }
    return null;
  }
  function name_taken_anywhere_in_file(name) {
    for (const sc of scopes.values()) if (sc.names.has(name)) return true;
    return GLOBAL_NAMES.has(name);
  }
    function pick_new(old_name, init_src, is_param, is_catch) {
    let base = guess_name(old_name, init_src, is_param, is_catch);
    let candidate = base;
    let tmp_n = 2;
    const taken = (nm) => {
      for (const sc of scope_chain) if (sc.names.has(nm)) return true;
      return GLOBAL_NAMES.has(nm);
    };
    while (taken(candidate)) {
      candidate = base + "_" + tmp_n;
      tmp_n++;
    }
    current_sc().names.add(candidate);
    return candidate;
  }
  function pass_b(node, parent, parent_key) {
    if (!node || typeof node.type != "string") return;
    let pushed = false;
    if (is_scope_node(node)) {
      scope_chain.push(scopes.get(node));
      pushed = true;
    }
    const sc = current_sc();
    if (node.type == "VariableDeclaration" && sc.node.type != "Program") {
      node.declarations.forEach((decl) => {
        const ids = [];
        collect_pattern_names(decl.id, ids);
        ids.forEach((id) => {
          if (id.name.length == 1) {
            const init_src = decl.init
              ? src.slice(decl.init.start, Math.min(decl.init.end, decl.init.start + 220))
              : "";
            const new_name = pick_new(id.name, init_src, false, false);
            sc.renames.set(id.name, new_name);
            edits.push({ start: id.start, end: id.end, text: new_name });
          }
        });
      });
    }
    if (
      (node.type == "FunctionDeclaration" ||
        node.type == "FunctionExpression" ||
        node.type == "ArrowFunctionExpression") &&
      sc.renames.size == 0 &&
      !sc._done
    ) {
      sc._done = true;
      (node.params || []).forEach((prm) => {
        const ids = [];
        collect_pattern_names(prm, ids);
        ids.forEach((id) => {
          if (id.name.length == 1) {
            const new_name = pick_new(id.name, "", true, false);
            sc.renames.set(id.name, new_name);
            edits.push({ start: id.start, end: id.end, text: new_name });
          }
        });
      });
      if (node.id && node.id.name && node.id.name.length == 1) {
        const new_name = pick_new(node.id.name, "", true, false);
        const owner_sc = scope_chain.length > 1 ? scope_chain[scope_chain.length - 2] : sc;
          owner_sc.renames.set(node.id.name, new_name);
          sc.renames.set(node.id.name, new_name);
        edits.push({ start: node.id.start, end: node.id.end, text: new_name });
      }
    }
    if (node.type == "CatchClause" && node.param && !sc._done) {
      sc._done = true;
      const ids = [];
      collect_pattern_names(node.param, ids);
      ids.forEach((id) => {
        if (id.name.length == 1) {
          const new_name = pick_new(id.name, "", false, true);
          sc.renames.set(id.name, new_name);
          edits.push({ start: id.start, end: id.end, text: new_name });
        }
      });
    }
    if (node.type == "Identifier" && parent) {
      let skip = false;
      if (parent.type == "MemberExpression" && parent.property === node && !parent.computed)
        skip = true;
      if (
        parent.type == "Property" &&
        parent.key === node &&
        !parent.computed &&
        !parent.shorthand
      )
        skip = true;
      if (
        parent.type == "LabeledStatement" ||
        parent.type == "BreakStatement" ||
        parent.type == "ContinueStatement"
      )
        skip = true;
      if (parent.type == "VariableDeclarator" && parent.id === node) skip = true;
      if (
        (parent.type == "FunctionDeclaration" ||
          parent.type == "FunctionExpression" ||
          parent.type == "ArrowFunctionExpression" ||
          parent.type == "CatchClause") &&
        parent_key != "params" &&
        parent.id === node
      )
        skip = true;
      if (!skip) {
        const mapped = find_rename(node.name);
        if (mapped) {
          const shorthand =
            parent.type == "Property" && parent.shorthand && parent.value === node;
          edits.push({
            start: node.start,
            end: node.end,
            text: shorthand ? mapped + ": " + mapped : mapped,
          });
        }
      }
    }
    for (const key of Object.keys(node)) {
      if (key == "loc" || key == "range") continue;
      const val = node[key];
      if (Array.isArray(val)) val.forEach((val_2) => pass_b(val_2, node, key));
      else if (val && typeof val.type == "string") pass_b(val, node, key);
    }
    if (pushed) scope_chain.pop();
  }
  pass_b(ast, null, null);
  edits.sort((tmp_a, tmp_b) => tmp_b.start - tmp_a.start || tmp_b.end - tmp_a.end);
  let out = src;
  let last_start = Infinity;
  for (const ed of edits) {
    if (ed.start >= last_start) continue;
    out = out.slice(0, ed.start) + ed.text + out.slice(ed.end);
    last_start = ed.start;
  }
  if (!dry && out != src) fs.writeFileSync(file, out);
  return edits.length;
}

const target = process.argv[2];
const dry = process.argv.includes("--dry");
const files = target ? [target] : list_js(path.join(__dirname, "..", "..", "scripts"), []);
let total = 0;
files.forEach((tmp_f) => {
  const tmp_n = rename_file(tmp_f, dry);
  total += tmp_n;
  if (tmp_n) console.log(String(tmp_n).padStart(5), tmp_f);
});
console.log("total renames:", total);
