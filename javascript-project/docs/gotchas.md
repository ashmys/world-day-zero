# Gotchas learned the hard way

Engine quirks that broke things before. Read before touching the related system.

## Render

- Render caches: `tiles_dirty` STALE-MARKS a chunk canvas and re-queues it — the old canvas keeps rendering
  while `bake_process` (time-budgeted 2.2ms) rebuilds. Never wholesale-clear `REN.tile_cv` on one tile change.
- Sector caches are LRU: SEC_PREVIEW_ORDER trims 60 past 300, LOD_ORDER trims past the cap — never wholesale
  `= {}` nukes (they re-render everything and tank the frame rate). Use the matching `*_reset`/`lod_reset`.
- Main map canvas context must NOT use `desynchronized: true`. Keep `alpha: false` only.
- LoD + bake queue: below LOD_TS (12 px/tile) draw_tiles uses the sector LOD pyramid (ren_lod_terrain);
  below CHUNK_MIN_TS (7) chunk canvases are skipped; the 3x3 chunks around the hero always bake
  synchronously so near-player terrain never drops to LOD.
- Tile textures vs icons: TEX_FULL (render.js) lists chars with full-coverage texture painters
  (b H V L M k o w v E D F O W); the icon/deco pass skips them.
- Sector previews + LOD (render_sec.js): sector_preview is SEC_PX 64 (1px per 2x2 tiles) composited over the
  lod 1 mid canvas incl. river_char, town chars and POI struct layers; rough-known sectors show lod 2 at
  0.55 alpha under the seen mask. Struct layers prefilter towns/POIs per sector (sec_struct_cands) and
  previews hoist their chunk refs (sec_pick_local) - keep those fast paths when editing.
- Sector composite (render_sec_comp.js): the screen paints from ONE cached canvas. Invalidate it with
  sec_comp_dirty() (fog_touch and sec_mask_mark already call it) or sec_comp_reset() on world swaps;
  lod_build/sector_preview arrivals patch single sectors through sec_comp_patch. The patch clears EXACTLY
  the ts+1 blit footprint - clearing +-1 more erases the neighbor's overhang and leaves 1px dark seams.
  The batched unseen grid at ts<22 is drawn UNDER the rough blits so it stays as faint as the old
  per-cell strokes. Draw the composite back with the 9-arg drawImage under the dpr transform.
- tex_smooth() gates every imageSmoothingEnabled site (SET.tex_filter "nearest" default).
- Icons load async — draw_icon and icon_draw_span no-op until the Image is up. Entity/item/object SVGs are
  FILLED silhouettes (fill-rule evenodd cutouts), tiles are line icons.
- Ground items render only in the player's current LOS and only in VIS tiles.
- Entity shapes differ: the hero entity carries pos.x/pos.y while mobs, npcs and drops carry x/y.
  Any shared helper that reads an entity's tile MUST branch on `e.pos ? e.pos.x : e.x` (see
  ent_is_visible) — reading e.x on the hero silently yields undefined and the hero stops drawing.
- Entity visibility is current-knowledge only: ent_is_visible (render_draw.js) = within 2 tiles of
  the hero OR (VIS LOS tile AND lit_here). seen_at remembered ground must never gate entity sight in
  — a v1.40.0 "3x daylight sight on seen tiles" leaked mobs through hills and out of range; it was
  removed in v1.41.0 and reg_v141 guards against its return (ent_day_vis must not exist).
- Gate entity drawing in the draw_tiles collector (render.js), not inside ren_ent_draw: the painter
  is shared by the tile map, draw helpers and the sector composite hero strip (ts=18, plain colour
  arg). Changing a shared painter's signature ripples into every caller — enumerate call sites with
  grep FIRST, and never add required params to ren_ent_draw (reg_v141's static arity check enforces
  declared arity >= every call site). For renderer behaviour you cannot see in node, run
  `node scripts/dev/ren_vis_check.js` (headless screenshots: hero paints at close zoom, adjacent mob
  paints, a mob behind mountain LOS does not).
- `ren_rect_off` culls chunk canvas blits outside the viewport; chunk keep radius (SET.cull_rad) unloads
  far chunks from memory while rough LOD keeps the zoomed-out map alive.

## Fog & world knowledge

- fog_touch() bumps FOG_EPOCH and invalidates the fog canvas — call it after any seen[] change.
- Fog alphas come from SET: fog_unexplored_alpha (surface, caves return 255), fog_rough_alpha,
  fog_shadow_alpha. Rough-known unexplored sectors are always lighter than plain unexplored.
- rough_sector_known is pure arithmetic (Chebyshev span vs ROUGH_RAD_SEC) plus the STATE.rough_known
  lookup; ROUGH_KNOWN_CACHE only stores in-radius hits keyed "heroSector>targetSector" and is bounded
  by the ROUGH_KNOWN_N counter (never wipe it with Object.keys per call - that was a 4000-lookup/frame
  pathology at max zoom out). STATE.rough_known holds permanent rough_reveal() hits and bypasses the
  radius.

## World & sim

- Two world layers: WORLD.z 0 = surface, 1 = underground; `swap_world_layer(z)` stashes the active
  {chunks, mobs, npcs, ground} into WORLD.layers and loads the other, then clears REN caches / SEC_PREVIEW /
  fog and re-runs ensure_chunks(true) + fov. WORLD.chunks/mobs/npcs/ground are ALWAYS the active layer —
  never read the stash directly.
- Underground gen: gen_uchunk -> gen_utiles (ucave_char_at noise + 16-tile tunnel grid with POSITIVE modulo)
  + uchunk_pois (carve_dungeon rooms/corridors/chests) + uchunk_pop (cave mobs).
- Surface cave mouths: cave_mouth_at (elev h/k band + cell_hash 201 < 0.004 + town check; dungeon pois force
  A + k clearing via dungeon_poi_near) — the SAME predicate places Y passage-up tiles underground, so
  descend/ascend always round-trips. Hero pos carries z and EVERY pos reassignment must preserve it
  (swap_world_layer re-syncs pos.z = z).
- Sec masks, LOD keys and SEC_PREVIEW keys are z-prefixed (zkey/lod_key) — underground stores masks under
  "u:" in STATE.sec_seen. extra_obj_key stays LEGACY "x,y" on the surface and "1:x,y" underground.
  Stores: cache_key prefixes underground chunk-cache keys with "u:"; pack_world saves the active layer plus
  a compact `other` stash (110 chunks); unpack_world restores both; load_from/restore_checkpoint swap to
  the saved z. night_dark returns 0.62 and ambient_light 0 while underground.
- Objects layer: obj_at(x,y) is DETERMINISTIC from tile char + cell_hash — never store generated objects;
  destruction persists via S.obj_dead (saved), placed extras via S.extra_objs.
- Entity index: `W.ix.m`/`W.ix.n` keyed by gkey. Spawn with add_mob/add_npc, move with ix_move, delete with
  ix_zap, ix_dirty() after bulk filters.
- Pathfinding must never generate chunks: mob_terrain checks chunk_ready (entity AI stays inside the
  streamed area); chase_step bounds searches to 26 tiles.
- Special town NPCs carry anchor + wander + spec flags; tests identify them by n.spec (not !n.wander).
  Killed tn slots stay dead via S.dead_tn.
- Town walls: freeform ring — boundary tiles (inside with a non-inside neighbor) become b at gates/corners/
  convex points, O hollow walls elsewhere; houses keep GAP=2 building separation (rect metric).
- carve_rift must capture the radius via a closure var (with_rng returns nothing). Rift sizes roll 0..2 ->
  1x1..5x5 with irregular corners.
- Fauna/age/illness: prey mobs skip the foe loop entirely (mobs_act returns early after calm) — they never
  attack, only flee. animal_pop plans spawns away from towns; entities age and die of old age.
- Cooking: use_raw turns raw meat into 1 cooked meat and corpses into 2 (cook_n) when standing on p/t/F/E
  tiles; raw eaten elsewhere risks 45% poison.
- Rifts: carve sizes are per-poi seeded; rift_spawn_tick (every 40 turns, 30% per rift within 50 tiles)
  spawns 1-2 uncapped mobs 1-3 tiles out, never in towns.
- Megastructure ruins: poi kind "mega"; carve via chunk_struct_stamp + mega_char_at (deterministic per tile,
  multi-chunk safe); guardians spawn once per structure.
- Towns: tiers live in `game/town.js` (TOWN_TIERS, town_tier, town_shape, town_building_spots, stamp_town,
  town_npc_slots). Spawn sector (0,0) is always a town. place_hero spawns near town OR wild via cell_hash
  (stream-neutral) — STATE.spawn_town gates it.
- Entities: every mob/npc/fauna carries age + lifespan at spawn and a job (ent_job_init; role/fac tables in
  data_classes.js DATA.jobs). job_flat/job_skill recompute after level ups and gear changes.
- Chunk cache keys are fingerprint-scoped: cache_key(cx, cy) = cache_fp() + ":" + (u:)?chunk_key.
  cache_load resets CHUNK_CACHE.chunks SYNCHRONOUSLY when the fingerprint changes; never compare or
  iterate CHUNK_CACHE entries with raw chunk_key — use cache_key (tests do).
- step_toward caches the chase step for 3 turns (ent.chase_cc) and skips A* beyond 12 tiles;
  water_slow_apply marks wet_slow for slow entities that enter swim tiles (mobs_act/npcs_act skip
  those turns). REGION_CACHE trims via REGION_CACHE_N — keep the counter, never Object.keys().
- Blueprint: BP.spawn clones arrays in base/comps pools; bp_boot() runs lazily from gen_mob/gen_npc.
- Mod structures: POOLS.custom_structures from mod.json `structures` rows; planned per-region by
  plan_mod_structures (spawn.where gates terrain, spawn.chance rolls per region).

## UI & input

- UI: panels/sheets are title-less (tabs label them); menu_modal and settings_modal keep their own tab state
  (UI.menu_tab/UI.set_tab); low-bar buttons come from SET.shortcuts (first nine get keys 1-9).
- Keys 1-9 = the low-bar order (badges in build_actbar) INCLUDING skills added to the bar; handled in
  KEYS.on_key BEFORE `KEYS.act_of` so custom bindings win.
- Tab rows: `.tabsrow` wraps tab buttons in a `.tabscroll` (horizontal scroll, hidden scrollbar) with
  `.tabclose` outside the scroll area — labels never clip.
- Touch: canvas input accepts REAL touch pointer events (pointerType touch); raw touch events are skipped
  within 150ms of a real touch pointer (dedupe). Pinch zoom, two-finger pan, drag pan all route through the
  same hook.
- Touch: the global arm/lift system covers every tappable element; IN.sent blocks the trusted native click
  after each lift; untrusted clicks always pass.
- Bars show the label and value INSIDE the fill as ONE left-aligned layer (`.bar .bt`, text-shadow for
  contrast): `stat_bar` renders "HP 53/56" etc.
- Death: UI.death opens with modal(..., true, true) — no X, UI.modal_lock blocks outside taps and Escape,
  and S.dying gates end_turn/player_act/swing. on_death stops walk + hold timers (non-permadeath rolls back
  to checkpoint).
- Quest map: hook_map_touch runs pointer + raw-touch dual input — 1-finger drag, 2-finger pan and pinch.
- VTABS registry (ui_vtabs.js) is the one vertical-tab component: VTABS.add(name, {key, tabs, body_cls,
  render}) + vtab_mount(parent, name). Settings tabs are dynamic — settings_tab_list() appends the Advanced
  tab only while SET.dev_mode is on; settings_tabs_sync() rebuilds the rail after a dev toggle.
- Confirm-before-cheat: enabling developer mode goes through dev_mode_confirm() (stacked modal) and taints
  the run (STATE.dev_run = 1) for regular modes; ach_blocked() then silences achievements, endings and
  mode unlocks. Custom mode never taints.

## Audio & errors

- AUD is headless-safe (no AudioContext in node — play no-ops). Unlock on first gesture; play2d falls off by
  distance (14 tiles). Settings > Audio holds five dials (vol_master, vol, mus, vol_amb, vol_ent).
- tilework.js runs in node too: guard REN and fog_touch calls with typeof checks before use.
- save_to writes ENC1| or plain JSON. Changing SET.save_key makes old encrypted saves unreadable — intended.
- SET.err_popup (default on) gates the bug_toast toast — bugs always reach console + DBG. Toasts dismiss on
  click; #tip is the hover tooltip layer.
- Log: merged lines keep n counter; rendering shows plain-text xN; talk lines never merge. Flavor keys
  fan/grim/sys; npc_service is the headless role dispatcher; dev_command gated by SET.dev_mode.

## v1.35.0 additions

- Doors: STATE.doors values are now tri-state — 1 closed (also the default when the key is missing),
  0 explicitly open. door_close_behind() fires from ix_move, move_player and swap_ent_tiles and re-closes
  any door left open once the tile is empty. Never write STATE.doors[key] directly — use door_set.
- passable()/walkable() are object-aware (trees block). Anything that spawns or paths entities must go
  through them; obj_at is deterministic, so no cache invalidation is needed beyond obj_kill/tiles_dirty.
- Shot absorption: shot_first_block walks the Bresenham line and stops at the first entity, SOLID object
  (block or solid flag in DATA.objs), closed door or pass-0 non-swim tile. Grass, flowers and skulls do
  not soak shots. Player, NPC and mob shots all route through it.
- chunk_probe caches per flavor+z and only caches when the chunk is loaded; unloaded chunks re-probe.
  It samples real tiles when chunk_ready, terrain otherwise — do not call tile_at unconditionally there
  or route planning would generate chunks. chunk_town_near keeps town chunks routable.
- Sleep: STATE.sleep.wound is set by set_hp whenever hero HP drops mid-sleep; sleep_step checks it each
  turn. In node tests rAF is absent, so drive sleep_step() manually; browser steps are budget-bounded
  (~6ms per frame) like travel.
- Trees block movement, so any tile with a tree object is impassable until chopped. Growth caps live in
  STATE.grow_count per chunk (GROW_CAP_PER_CHUNK).

## v1.36.0 additions

- Townfolk NPCs always get hp/atk/def/sight from their BP stats via npc_stat_fill in gen.js — never
  spawn an NPC without finite hp, or the first hit makes NaN and npcs_act silently filters them out.
- Town chests: STATE.town_chests maps extra_obj_key -> {owner, name, tn}; chest_open refuses while
  town_chest_owner_at(key) finds a living owner. Placement runs from town_npc_tick (chunk tiles are
  only reliable there, not during chunk stamping), and spec_reborn_make re-links the reborn NPC to
  its old chest by tn.
- FAC_BOND pairs (town/wanderer/drifter) never drift below allied; init_relations marks every
  nonzero `starts` pair as rel_known so the Folks panel shows the classic enmities from turn one.
- shot_spares_civilian: NPC shooters never damage an NPC blocker of a stance>=0 faction. Mobs keep
  full blocker damage.
- FX durations go through anim_ms() — scaled by turn_ms()/45 clamped 0.6..2.4 — and anim_css_sync
  keeps the --anims CSS var in sync (save chip spin). Call anim_css_sync after SET.turn_ms changes.
- UI list panels: qf_bar(scope, on_change, {sorts}) draws ONE row (search + tag strip + sort +
  Asc/Desc); per-scope sort state lives in UI.qsort, pagination in UI.qpage via qpage_start/
  qpage_size/expand_nav. qpage_size now returns the FLAT page size (was cumulative).
- equip_filter_hook ignores pointerdowns while UI.stack has entries — that was the gear-slot bug
  (the stacked item menu reset UI.gear_slot before the Equip button ran).
- Bed sleep is the gradual sleep flow (sleep_begin("bed")); sleep_regen_pct gives bed 0.1 hp/hour,
  inn 0.06, camp 0.05. The old instant sleep_bed in game_act.js is gone — do not re-add a duplicate.

## v1.37.0 additions

- Object state keys are z-scoped: obj_dead, WORLD.obj_hp and obj_regrow use extra_obj_key(wx, wy)
  ("x,y" surface, "1:x,y" underground). Never build raw "x,y" keys for object state — chopping a cave
  tree used to also delete the surface tree at the same coordinates. obj_at is memoized per
  (STATE, OBJ_AT_EPOCH): ANY writer of obj_dead / extra_objs / set_tile must call obj_at_cache_bump()
  immediately after, or tiles/objects go stale (tests included — they poke STATE directly).
- light_sources() caches per (STATE.turn, WORLD.z) — the old turn-only cache leaked the other layer's
  torches/towns through a same-turn descend/ascend. REN.draw_light filters STATE.extra_objs by the z
  prefix of the key; unprefixed keys count as surface (z 0) and are skipped underground.
- Modal buttons auto-close ONLY their own card: modal_card closes the card the button lives on and
  skips when it is already detached. An action that kills the hero inside a modal button (equip ->
  end_turn -> mob kills) used to close the freshly opened death modal with the stale auto-close and
  left the player stuck dying at 0 HP with no UI. UI.refresh re-opens UI.death when STATE.dying and
  the mask is hidden — belt and braces, keep it.
- Sleep breaks on movement: move_player, swap_ent_tiles and start_walk call sleep_move_break() — any
  tap/step/swap wakes the hero. Do not re-add movement paths that bypass player_act/start_walk.
- Tap-to-take: tapping an item tile walks ONTO it when walkable (auto_pickup on arrival, hostile check
  still pauses the walk); blocked tiles (tree/rock) walk to the nearest free adjacent tile and take
  from there. No "walking closer" toast exists on purpose — keep arrival work silent.
- Entities: step_toward goes greedy-first for far targets (dist>12) and only runs bounded A* (budget
  220) when every greedy option is blocked — the always-A* variant cost 40% CPU in soak tests.
- Town shapes cache per seed+coords (TOWN_BUILD_CACHE, FIFO trim 240, reset on plan_world). The old
  wholesale nuke at 240 entries made chunk regen recompute road BFS constantly.
- UI: "Free stat points: N" is ALWAYS rendered in Stats > Base stats (even 0) so players can see the
  counter; stat_plus_row treats a missing stat_pts as 0 (old checkpoints restored pre-feature heroes).
- st passed: hostiles that marked the player (player_aggressor / fac_aggro) draw the RED ring even
  when their faction stance is neutral — stance_ring_ent in fx.js, used by both ren_draw_mob and
  ren_draw_npc.

## World generation

- Biome rolls: w_pick's pick variable must be UNIFORM. Smooth value noise (v_noise) has a
  bell-shaped value distribution — using it as the pick starves every biome late in the table
  order (marsh/snow got ~0% of area at healthy weights) and over-feeds the first entries. The
  pick is now cell_hash per ~20-tile patch; soft patch edges come free from the per-tile temp
  factors and region bias varying the thresholds inside one patch.
- temp_mul floors: keep every biome's factor >= ~0.35 so hot/cold zones still grow off-temp
  biomes; elevation is squeezed toward the mid band (0.85) and the continent mask is raised
  near the origin (home continent) so the start area is playable land with mixed biomes.
