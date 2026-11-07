# Architecture map — read this before changing anything

This is the one-stop engine map. An agent that reads this file plus `docs/api_map.md` should be able
to modify any script without re-exploring the codebase. Companion docs:

- `docs/api_map.md` — GENERATED full API list: every top-level global, constant and function with its
  parameters, per file. Regenerate with `node scripts/dev/api_map.js` (human text), `--md` (this doc's
  source), `--json` (machine), `--check` (naming gate). Read it when this file says "see api_map".
- `docs/gotchas.md` — hard-won render/cache/z-layer traps. Read before touching a listed system.
- `docs/content-and-testing.md` — content recipes (new tile/mob/item/panel/setting) and test rules.
- `docs/changelogs/` — one file per minor version, behavioral deltas only (keep the last 3).

## Hard rules (enforced, see AGENTS.md)

- Vanilla JS only. No imports, no bundler, no Workers. Plain `<script>` globals so `file://` works.
- No comments in `scripts/` (tests may comment). No ternaries — use `if`/`else` with a temp.
- 2-space indent everywhere in `scripts/` and `tests/`. `node scripts/dev/name_check.js` must pass.
- Naming: `UPPER_SNAKE` = constant or long-lived shared object (STATE, WORLD, SET, REN, IN, UI, DATA,
  POOLS, ACH, LOG, FX, MAP, TRV, TGT, BLD, THROW). `lower_snake` = functions and locals. Names say what
  they do; 1-char names are forbidden. `scripts/dev/api_map.js --check` re-checks this quickly.
- File budget 100-500 lines, hard max ~1000; split oversized files into sibling modules.
- All art is one SVG line/fill icon per file under `assets/icons/<bucket>/<name>.svg`
  (buckets: ui/tiles/entity/items/object). New icon = drop the file + add to ICON_LIST in
  data_glyph.js + name-to-bucket entry in ICON_DIR_BY_NAME when not ui. Tiles are line icons;
  entity/item/object icons are FILLED silhouettes (fill-rule evenodd). Trees are filled despite
  living in tiles/ because they render as obstacles (block objects use fill style).

## Runtime model

Everything is a global. The browser loads, in order (index.html `<script>` tags), the same list as the
`game_files` array in `tests/runner.js` — THE MANIFEST LIVES TWICE, keep both in sync when adding a
file. Order: core (rng, core, audio, bgm, vfs) -> data (names, classes, world, mobs, bp, items, tree,
story, ach, glyph, pools) -> desc -> gen (+gen_stock, gen_fauna) -> world (+world_town, world_poi,
world_live, world_tile, world_view, world_region, world_plan) -> town (+town_stamp) -> path -> store ->
mods -> fx -> combat (+combat_life) -> fauna -> adventurer -> campaign -> items -> skills -> walk ->
travel -> events -> talk -> dialog -> quests -> needs -> game (+game_items, game_act) -> chat ->
tilework -> container -> terrain_live -> audio/bgm (node order only) -> render (+render_tex,
render_draw, render_sec, render_sec_comp) -> bbcode -> input (+input_keys) -> ui (+ui_*, ui_forge,
ui_exit) -> main. Files attach to globals defined earlier; a file may call functions from later files
only through `typeof x == "function"` guards (tilework.js and anything node-loaded MUST guard REN,
fog_touch, document).

The five state singletons:

- `STATE` — the whole run: hero, turn, day, flags, ground piles, extra_objs, obj_dead, doors,
  town_chests, quests, relations, checkpoint, sleep, dials, death_cause, dying, phase. Replaced
  WHOLESALE by start_run / load_from / restore_checkpoint — never cache STATE across those.
- `WORLD` — the active world layer: chunks, mobs, npcs, ground, pois, towns, z, obj_hp. Swap-safe via
  swap_world_layer (see "z-layers" below).
- `SET` — persisted settings (localStorage "settings"), defaults in core.js, migration in set_load.
- `REN` — canvas renderer singleton (methods on it: draw, request, tiles_dirty, follow, resize...).
- `UI` — panel/modal/refresh singleton; `IN` — input (pointer/touch/gamepad); `MAP` — auto-walk state
  (walk path + timer); `TRV` — active sector travel; `TGT`/`THROW`/`SHOOT_TGT`/`BLD` — aiming modes.

## Core loop

Input tap -> `tap_action(wx, wy)` (input_keys.js): resolves distance-0 (pickup/wait), distance-1
(NPC/mob/obstacle/interact/step), far taps (entities, ground items, work sites, plain auto-walk).
Movement routes through `player_act("move", dx, dy)` -> `move_player` (game.js) which swings at
hostiles, shooes calm mobs, refuses unwalkable tiles, then moves: door_close_behind, auto_pickup,
fov, ensure_chunks. Every completed action calls `end_turn()` (game_act.js):

`end_turn` = turn++ -> tick_buffs -> advance_time (clock/day/moon) -> needs_hero_tick (hunger/thirst/
warnings/auto-eat) -> needs_entities_tick -> poison -> needs_regen_tick -> job regen -> echo ->
mobs_act -> npcs_act -> allies_tick -> quest_tick -> periodic ticks (town_npc_tick 10, rift_spawn_tick
40, town_bury_tick 20, npc_stock_tick 60, fauna_spawn_tick 120, adv_spawn_tick 180, ill rolls 720,
aging 2880, drift_relations 120, prune_world 250, obj_regrow_tick, terrain_growth_tick 40,
ground_clean). `STATE.dying` gates the whole pipeline. Death: set_hp<=0 -> on_death (combat_life.js)
-> UI.death modal (permadeath/reborn/easy/checkpoint restore).

Sleep is gradual: sleep_begin(kind) -> STATE.sleep {kind,left,hp0,wound} -> sleep_schedule rAF loop ->
sleep_step batches end_turn (budget-bounded ~6ms) -> interrupted by wound (set_hp sets STATE.sleep.wound)
or by ANY player movement: move_player, swap_ent_tiles and start_walk all call sleep_move_break().
sleep_finish pays out regen by kind (bed 0.25 / inn 0.15 / camp 0.15 of max, see sleep_regen_pct),
mobs_respawn, set_checkpoint, auto_save.

## World, chunks and z-layers

- One terrain function feeds all views: terrain_char_at / biome_table_at / river_char / elev (gen.js).
  Caves use ucave_char_at + a 16-tile tunnel grid (positive modulo).
- Chunk gen: get_chunk(cx, cy) -> gen_chunk (terrain, then chunk_towns stamp_town, chunk_pois, uchunk
  variants) -> chunk_pop (mobs/npcs/plants, world_live.js). Streaming: ensure_chunks (5x5 around hero +
  camera, budget chunk_gen_budget), culling chunk_cull_radius (SET.cull_rad) + chunk_soft_cap.
  Chunk cache: CHUNK_CACHE keyed cache_fp()+":"+chunk_key (store.js); SET.world_cache persists it to
  vfs cache/chunks.json.
- Objects are DETERMINISTIC from tile char + cell_hash (obj_at, world_tile.js): never store generated
  objects. Persistence deltas: STATE.obj_dead (chopped/destroyed), STATE.extra_objs (placed/grown),
  WORLD.obj_hp (damage, runtime). ALL of these keys are z-prefixed via extra_obj_key(wx, wy) —
  surface "x,y", underground "1:x,y", deeper "N:x,y". Never build "x,y" keys by hand for object state;
  use extra_obj_key. obj_at is memoized per (STATE, OBJ_AT_EPOCH): ANY code that writes obj_dead,
  extra_objs or set_tile must call obj_at_cache_bump() right after (mutation sites in tilework.js,
  world_tile.js, terrain_live.js, events.js, world_town.js do this — copy the pattern).
- z-layers: WORLD.z 0 = surface, 1+ = cave depths. swap_world_layer(z) (world_live.js) stashes the
  active {chunks,mobs,npcs,ground} into WORLD.layers (keep surface + 2 recent depths, layer_stash_trim),
  loads the target, resets render caches (tiles_dirty(null), lod_reset, fog_touch, ren_reset_light,
  obj_at_cache_bump), re-runs ensure_chunks(true) + fov. WORLD.chunks/mobs/npcs/ground are ALWAYS the
  active layer. Hero pos carries z; EVERY pos reassignment preserves it.
- Lights are layer-scoped: light_sources() (game.js) caches per (STATE.turn, WORLD.z) —
  LIGHT_SOURCE_Z invalidates on layer swap mid-turn. Towns/camps/rifts only on z 0 (WORLD.z < 1 guard);
  torch objects and campfires scan the 3x3 chunks of the ACTIVE layer. REN.draw_light (render.js)
  filters STATE.extra_objs by the z prefix of the key — unprefixed keys count as z 0. night_dark()
  returns 0.62 underground; ambient_light() returns 0 there.
- Light falloff: light_falloff(l, r, d) = l * max(0, 1 - d/r) — every source fades to zero exactly
  at its radius (no rim ring); radii are sized to keep the SEE_LIGHT 0.3 lit reach (torch objects 9,
  towns 16, campfires 11, camps 6, rifts 9, hero body 4, TORCH_R 12). The render carve is gated per
  tile by exploration (ren_light_tile_open) and the shadow-fog dial: unseen tiles never brighten.
  The scratch ImageData is grow-only (light_cap_w x light_cap_h): per-tile writes and the warm/rift
  tint writes MUST index with cap_stride = light_cap_w, never the window width tw — a zoom-out
  leaves cap_w > tw and stride-tw indexing shears the light map into wrong rows (the v1.48
  "no light after zoom" bug).
- Light data is packed: light_grid_build also fills LIGHT_IX/LIGHT_IY/LIGHT_LV + LIGHT_TX/LIGHT_TY/
  LIGHT_TW/LIGHT_TR typed arrays (light_grid_pack) beside the LIGHT_GRID/LIGHT_TINT query Maps; the
  renderer iterates the arrays in one pass and never touches the string keys. light_grid_reset
  clears both views. Draw sync: request_light runs in REN.draw — cam/zoom change redraws at once
  (zoom focus mouse or player cannot desync), the flicker refresh follows the throttle gap.
- View radius: view_range() (world_view.js) feeds fov() only. Surface = the SET.view_rad dial
  alone (clamped 8-72; scout/night-vision ranks stack on top) — FIXED, it never grows or shrinks
  with zoom; underground keeps the clamp(base * 0.4, 8, 16) claustrophobic cap. REN.draw re-runs
  fov() when the radius changes (REN.last_vr cache), which now only happens when the dial moves.
- Doors: tile char "D" + STATE.doors[door_key] tri-state (missing/1 = closed, 0 = open;
  door_state_closed also open when an entity stands on it). Use door_set / door_toggle /
  door_close_behind — never write STATE.doors directly. Closed doors render as full planks+handle
  (tex_door_closed, NO X), open doors render as an outline frame + handle (render_tex.js "D" branch).
- FOV/fog: fov() (world_view.js) raycasts sight into VIS Map + chunk.seen + sec masks; fog_touch()
  bumps FOG_EPOCH and invalidates fog canvas + sector composite. Fog alphas from SET (fog_shade,
  fog_shadow); caves always 255 unexplored.

## Entities, combat and AI

- Spawn with add_mob/add_npc (ixDirty entity index W.ix.m/W.ix.n keyed by gkey; move with ix_move,
  delete with ix_zap, ix_dirty() after bulk filters). Every entity carries hp/hp_max/atk/def/sight from
  BP.spawn (npc_stat_fill for townfolk — never spawn without finite hp), age+lifespan (ent_age_init),
  needs (needs_ent_init), job (ent_job_init; roles in data_classes.js DATA.jobs).
- Sight: mob_sight/npc_sight round ent.sight * ent_sight_mul() (SET.ent_sight_mul, default 1.4,
  Advanced-tab dial 1-3). Mob AI: mobs_act (combat.js) -> aggro check (can_see_foe, sight + lit_here
  light gate) -> chase via step_toward: dist<=12 -> chase_step (JPS path_find, budget 260, mob_pass +
  mob_terrain pass); dist>12 -> greedy step first while it makes progress (chase_stuck_track: 3 turns
  without closing distance switches the step to bounded A*, budget 220) so mobs route around obstacles
  instead of hugging walls. path_find prices diagonals 1.5 (PK_DIAG_COST) with an octile heuristic and
  h tie-break, so chase paths run straight instead of zigzagging. chase_cc caches the chosen step for 2
  extra turns. mob_pass = mob_terrain (chunk_ready + passable, refuses walls/doors/floors/water
  except "w"/"v") + no entity on tile. Never generate chunks from pathfinding.
- Hostility marking: stance(fac,"player") drives stance_ring (fx.js); stance_ring_ent(ent) overrides
  the ring RED when the entity is hostile OR has player_aggressor (marked the player) OR its faction
  fac_aggro flag is set. Player attacks mark attacker+target: swing/swing_npc set player_aggressor +
  fac_aggro_set + ent.mark; mobs that hit the player get mark=8 (mob_swing). Render draws mobs/npcs
  with the ent ring in render_draw.js (ren_draw_mob/ren_draw_npc; ts<12 falls back to colored blocks).
- Shots: shot_first_block walks Bresenham, soaks into entities / SOLID objects / closed doors /
  pass-0 tiles (obj_shot_hit / tile_shot_hit apply WORLD.obj_hp damage under z-prefixed keys).
- Death: mob_die/npc_drop leave corpses (ground piles), fame/xp via gain_xp (combat_life.js) —
  level up grants skill_pts + stat_pts, grows stats, autosaves.

## Items, ground, containers

- Ground piles: WORLD.ground rows {kind: "gold"|"item"|"plant"|"chest", x, y, it/n}. ground_at reads
  the per-tile pile; ground_cache_bump invalidates. Walking onto a pile auto-picks via auto_pickup
  (limit_mul 1 = under cap); pickup()/pickup_at take with limit 2 (overload) — these are the verbs
  behind Get.
- Tap-to-take rules (input_keys.js): tapping an item tile from afar WALKS ONTO the tile when it is
  walkable (auto_pickup takes everything on arrival, only when no hostile is near — walk_hostile_near
  pauses the walk); when the tile holds a BLOCKING object (tree/rock) it walks to the nearest free
  adjacent tile (walkable_near) then takes from beside it; tapping an adjacent blocked item tile takes
  in place. There is intentionally NO toast for "walking closer" — keep arrival work silent.
- Bag/gear: bag_add/bag_take_one/stack_kg; carry caps carry_caps (body kg x 0.25 x STR/Hauling, pack
  flat kg); equip_item / unequip / gear_move_slot / swap_hand_backup (items.js + game_items.js);
  GEAR_SLOTS + BACKUP_SLOTS; equip clamps hp/mp via gear_clamp_vitals. item_menu (ui_inv.js) is the
  stacked modal with verbs; use_item dispatches (equip for gear, drink/eat/apply for use items).
- Chests: chest_open/chest_store (tilework.js) keyed extra_obj_key; town chests owned via
  STATE.town_chests + town_chest_owner_at. Container panels: container_open + container_take/put
  (container.js game side, ui_cont.js UI side).

## Render pipeline

Frame: REN.draw (render.js) -> tiles mode vs sector mode via sec_alpha (zoom blend). Tiles mode:
draw_tiles bakes per-chunk canvases (bake_process 2.2ms budget, pooled canvases, ts buckets) —
ren_bake_tile_deco paints tile texture + deco/object icons (draw_icon, cached tint); object hiding
ren_hide_objects re-blits base tiles where objects/ground must not show out of LOS. Then entities
(sorted y,x,lay), FX, walk path, hover, fog (ren_draw_fog ImageData), lighting (REN.request_light ->
REN.draw_light, both called INSIDE the scene frame so the layer always matches the cam/zoom the
scene used: dark overlay, then one bilinear drawImage per pass carves smooth Minecraft-style light
from a packed ImageData scratch — light holes for hero/torches/towns/rifts + warm/rift tints, no
per-tile fillRects, no seams).
Entity visibility: the draw_tiles collector gates every npc on ent_is_visible(e) and every mob on
`mob_ent.mark <= 0 && !ent_is_visible(e)` (mark = short combat-reveal grace, set by combat/talk/
skills and decremented per draw). ent_is_visible (render_draw.js) accepts BOTH entity shapes — hero
carries pos.x/pos.y, mobs/npcs/drops carry x/y — and shows an entity only when it is within 2 tiles
of the hero, or on a tile in the current VIS LOS map that also passes lit_here (light at the tile).
Remembered ground (seen_at) never grants entity sight; drops additionally require seen_at + VIS +
ent_vis_at. ren_ent_draw itself is a pure painter (7 args, no gate) — keep visibility decisions in
the collector; ren_draw_* and ren_ent_draw signatures are guarded by reg_v141's static arity check.
Sector mode: SEC composite cache (render_sec_comp.js) keyed z/cam/zoom/viewport/FOG_EPOCH/
SEC_COMP_EPOCH — invalidate with sec_comp_dirty()/sec_comp_reset(), patch via sec_comp_patch; LOD
pyramid + SEC_PREVIEW (render_sec.js). ALL caches are z-prefixed; NEVER wholesale-nuke LRU maps —
use the matching *_reset. tex_smooth() gates smoothing; main canvas ctx alpha:false, NOT desynchronized.

TEX_FULL (render.js) lists tile chars with full-coverage painters (render_tex.js) — the deco pass
skips them. Object icons come from DATA.objs[k].icon; entity icons DATA.npc_icon/mob_icon; item icons
item_icon. Icons load async — draw_icon no-ops until ready.

## UI architecture

- Panels: panel_sheet(tab) opens the big tabbed sheet (TABS: hero/equip/skills/quests/folks/others);
  panel() re-renders the current tab into #panelbody (ui_panels.js holds the tab renderers:
  hero_panel incl. stat_plus_row free-point buttons + the always-visible "Free stat points: N" line,
  equip_panel + gear doll + drag_hook equip/unequip, skills, quest map, folks, others).
- Modals: modal(title, body, btns, lock, no_x) stacks cards on #mask; UI.stack holds overlays. Modal
  buttons auto-close ONLY their own card (card.isConnected guard) — if an action inside a button kills
  the hero (e.g. end_turn after equip), on_death opens the death modal and the stale auto-close must
  not swallow it; UI.refresh re-opens UI.death when STATE.dying and no mask is visible (safety net).
  panel_sheet refuses to open while STATE.dying.
- Settings: ui_mods.js renders the VTABS settings rail; settings_tab_list appends the hidden Advanced
  tab only while SET.dev_mode (dev_mode_confirm popup gates enabling; it taints STATE.dev_run for
  regular modes -> ach_blocked silences achievements).
- Input: IN (input.js) pointer + real-touch dedupe + arm/lift system (buttons get a synthetic click on
  lift; IN.sent blocks the following trusted click). Canvas taps -> tap_action. Keys: KEYS.on_key
  (input_keys.js) — arrows/bindings move, 1-9 = low-bar shortcuts, act/attack/shoot/get/etc via
  key_map(). D-pad/joystick built by IN.build_pad.
- Log/chat: log(txt, cls, cat) merges repeated lines (LOG_MERGE_WINDOW); BBCode -> DOM (bbcode.js);
  ui_log strip + ui_chat. notify() = toast popup (SET.err_popup gates bug_toast only) — use sparingly,
  never for frequent movement feedback.

## Caches & invalidation epochs (touch these, not the caches)

| Cache | Key/Scope | Invalidate with |
| --- | --- | --- |
| REN.tile_cv | per chunk canvas | REN.tiles_dirty(wx,wy) stale-marks one; tiles_dirty(null) nukes all (layer swap) |
| SEC_PREVIEW / LOD_ORDER | z-prefixed sector previews | sec_previews_reset / lod_reset |
| Sector composite | z+cam+zoom+viewport+epochs | sec_comp_dirty() (fog_touch calls it), sec_comp_reset() on swaps |
| Fog canvas | FOG_EPOCH | fog_touch() after ANY seen[] change |
| obj_at memo | STATE ref + OBJ_AT_EPOCH | obj_at_cache_bump() after writing obj_dead/extra_objs/set_tile |
| light_sources() | STATE.turn + LIGHT_SOURCE_Z | automatic (turn/layer change) |
| DANGER_ZONES | DANGER_ZONE_TURN | automatic per turn |
| TOWN_BUILD_CACHE | seed+coords+scale | town_caches_reset() on plan_world; FIFO trim at 240 |
| CHUNK_CACHE | cache_fp()+chunk_key | automatic on fingerprint change; SET.world_cache persists |

## Saves

save payload v7 {S, W, ach, set, mods}; auto_save writes slot "auto", set_checkpoint embeds
{S, W} into STATE.checkpoint (restore_checkpoint swaps it back in and re-seeds; respawn_fallback is
the no-checkpoint path). snap_state clones STATE wholesale — NEW STATE FIELDS NEED A DEFAULT IN
state_migrate (store.js) FOR OLD SAVES. unpack_world restores the packed layer + compact other-layer
stash and bumps the obj_at cache. Encrypted saves: "ENC1|" prefix + SET.save_key.

## Generation & world planning

plan_world (world_plan.js) seeds WORLD.pois/towns/regions for the run (spawn sector (0,0) is always a
town); POIs: lairs, camps, rifts, mega ruins (mega_char_at deterministic multi-chunk stamps), dungeons
underground (carve_dungeon). Towns: TOWN_TIERS + town_shape/town_building_spots/stamp_town
(town.js + town_stamp.js) — GAP=2 rect metric between buildings, 3-wide roads, freeform wall rings.
Travel: start_travel routes CHUNK by CHUNK (travel.js): chunk_probe samples loaded tiles only (never
tile_at unloaded — it would generate chunks), chunk_impassable refuses sealed chunks, chunk_step_cost
folds danger_at. Events (events.js): EVENT_DEFS fired from travel/walk; extra_objs writes there use
extra_obj_key + obj_at_cache_bump.

## Tasks index ("I need to change X")

- New tile / object / mob / item / icon / faction / quest / achievement / dev command / setting:
  follow the exact recipes in `docs/content-and-testing.md` ("When adding content").
- New script file: create it under the right dir, add to BOTH manifests (index.html + runner.js
  game_files) at a point where everything it reads at load time already exists; run name_check.
- Movement/auto-walk behavior: walk.js (MAP.walk, walk_step, path_to/path_to_clear — path_to refuses
  entity-occupied intermediates, path_to_clear ignores entities for clear walkable targets), tap
  policy in input_keys.js tap_action, movement rules in game.js move_player.
- Item pickup rules: tap_action (walk-onto vs adjacent-take), auto_pickup/pickup_at (game_items.js),
  take_ground limits.
- Combat feel: swing/swing_shot/mob AI in combat.js, derived stats calc_derived (gen.js), BP stats
  (data_bp.js), skills (skills.js, BASIC_ACTS).
- Sleep/rest: combat_life.js (SLEEP_TURNS, sleep_regen_pct, sleep_move_break hook sites).
- Doors/objects/building: world_tile.js (door_*, obj_at), tilework.js (work_tile, build_place,
  obj_kill — keep obj_at_cache_bump calls), DATA.objs / DATA.builds (data_world.js/data_items.js).
- Lighting: game.js light_sources/torch_obj_lights/light_at (logic), light_grid_build +
  light_grid_pack (Map + typed-array views), render.js REN.draw_light (ImageData bilinear),
  SET.fog_shade/fog_shadow, night_dark/ambient_light.
- Stats panel/points: ui_panels.js hero_panel + stat_plus_row (free stat_pts), skills spend via
  tree_learn (skills.js), level-up grants in gain_xp (combat_life.js).
- Hostile highlighting: stance_ring_ent (fx.js) + ren_draw_mob/ren_draw_npc (render_draw.js).
- Test suite speed/categories: tests/runner.js SUITES table. cat "bot" (test_game.js, test_features.js,
  reg/reg_v132.js random-input soak) is EXCLUDED from the default run; run `node tests/runner.js bot`
  or `... all`. Default `node tests/runner.js` must stay green and fast (~25s). Every suite starts
  with sys_world(seed) so reordering only shifts the shared RNG stream — avoid chance()-gated
  assertions (retry-loop them instead, see reg_v130 task section).
- Dev tooling: scripts/dev/api_map.js (API map + naming), name_check.js (gate), smoke.js,
  visual_check.js, run_flow_check.js (browser probes, port 8901).

## Data-Oriented Design rules (keep it modular anyway)

The engine stays vanilla-JS modules (plain script globals, one concern per file) but the HOT paths
follow DOD: transform flat packed data in single passes, allocate nothing per frame, never chase
pointers/string keys inside a loop that runs every draw. The conventions, with the canonical
examples:

- Packed SoA views beside query Maps: LIGHT_IX/LIGHT_IY/LIGHT_LV (+ tint arrays) are typed arrays
  packed once per turn by light_grid_pack; the renderer loops them raw. Fog paints straight into an
  ImageData buffer (ren_draw_fog). Follow this split for any new per-frame visual field: Map for
  gameplay lookups, typed-array/packed buffer for the render pass.
- Zero per-frame allocation in draw paths: buffers are cached and grow-only (ren_light_scratch
  capacity reuse; canvas pools; ENT_SPRITE LRU). If a new draw feature needs a temp buffer, size it
  to a capacity field and reuse — do not new/copy per frame.
- Batch over per-item calls: one drawImage per light pass replaces N fillRects; chunk bake canvases
  batch tile paints. Prefer adding one batched pass over per-tile/per-entity state changes.
- Same-frame consistency: scene and overlay layers must sample cam/zoom in the SAME frame (light is
  drawn inside REN.draw, not a side loop) — no cross-frame desync when zoom focus moves.
- Turn-scoped rebuilds: per-turn data (light grid, danger zones, indices) rebuilds on an epoch key,
  never per frame (see the cache table above).
- Keep the module borders: DOD does NOT mean one blob — data lives with its system (game.js owns
  light data, render.js owns buffers), files stay 100-500 lines, cross-file access goes through the
  small API surface api_map.md documents.

## Version

GAME_VERSION lives in core.js; bump minor for behavior changes and add docs/changelogs/<version>.md,
keep only the last 3 files. README.md stays in sync player-side.
