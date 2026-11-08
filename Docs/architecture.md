# World Day Zero — Architecture (agent map)

Read this instead of exploring every file. Godot 4.7.x, GDScript, GL Compatibility renderer.

## Source of truth
`javascript-project/` is the original JS game (~42k lines, "Unknown World" v1.50). The Godot
port mirrors it system-by-system. When porting, the JS file is the spec; keep RNG call
count/order identical (`STATE.rng` is a seeded mulberry32 stream shared with the JS).

## Layers
```
Scripts/Core/    autoloads + state + data + save/rng/audio
Scripts/World/   worldgen: terrain, towns, POIs, planning, chunk population
Scripts/Game/    simulation: turn pipeline, AI, combat, needs, items, skills, quests...
Scripts/Render/  presentation only (world renderer, minimap) — reads state, owns no logic
Scripts/UI/      panels/modals/HUD (CanvasLayer) — reads state, dispatches to Game systems
Scenes/Main.tscn camera + WorldRenderer + input host (Scripts/Main.gd)
Tests/           self-quitting scenes; exit code = failure count
Resources/Data/  JSON tables extracted from the JS data_*.js files
Assets/icons/    SVGs (white #ffffff base — tinted via modulate/draw tint)
Docs/            this folder; changelog/ inside
```

## Autoloads (project.godot)
`SET` settings (user://settings.cfg) · `DATA` JSON tables · `LOG` log/toasts · `Ach`
achievements (user://ach.cfg) · `STATE` run state + hero + seeded `STATE.rng` ·
`WORLD` world/chunks/FOV/light/entity index · `SFX` synth voices · `BGM` procedural music ·
`UI` HUD/panels/modals. Plus `MCPRuntimeServer` (optional toolkit addon — unused by CLI work).

## Core data model (mirror of the JS engine)
- Entities (hero/mobs/npcs) are **Dictionaries**, never Nodes. Hero in `STATE.state["hero"]`;
  arrays `WORLD.world["mobs"|"npcs"|"ground"|"pois"|"towns"]`.
- Chunks: `{cx, cy, t: "CS*CS chars", seen: PackedByteArray, seen_n, visited, ...}` keyed
  `"cx,cy"` in `WORLD.world["chunks"]`; CS = chunk size tiles, TSEC = 128-tile sectors.
  Chunks stream in around the hero (`WORLD.ensure_chunks`), culled beyond keep radius.
- `WORLD.vis` is a Dictionary of packed-int keys (`wx * 2097152 + (wy + 1048576)`) rebuilt per turn by `WORLD.fov()`.
- Lighting: `WORLD.light_at(wx, wy)` per-turn memoized (`light_at_cache`); sources cached per turn+depth.
- Chunk access has a one-entry cache (`get_chunk`/`_chunk_nogen`); invalidate with
  `WORLD.chunks_cache_clear()` after any out-of-band `world["chunks"]` mutation (load, swap_world_layer, cull).
- Relations: `STATE.state["rel"]` via `Combat.stance/set_stance` (memoized in `_stance_cache` —
  clear on wholesale rel replacement).
- AI spatial grid: `AI._gm`/`AI._gn` map 16×16-tile cells (`gcell_key`) to `PackedInt32Array`
  entity indices into the pack arrays; rebuilt with `_build_packs`, updated O(1) from
  `WORLD.on_ent_moved` (which receives `(ent, ox, oy)`). Foe/threat scans (`weak_foe`,
  `nearest_foe`, `npc_nearest_foe`, `player_foe_near`, `mob_foe_of_player_ally`,
  `Needs.fauna_threat`) query the grid via `AI._box_indices` and keep exact array-order
  selection: winner = lexicographic min of (distance, rank) where rank is the array index
  (hero first, mobs, then npcs +1000000). Changing scan selection order breaks JS parity.
- `WORLD` statics (`gkey`, `chunk_of_x`, `chunk_key`, `sec_of`, `set_chunk_tile`, `tile_def`)
  are called through `class_name WorldStore`, never the autoload instance.
- FOV opacity checks use the `_opq_lut` PackedByteArray (128 ASCII codes; the
  `_opq_by_code` dict remains the fallback for non-ASCII mod tile chars).

## Turn pipeline (`Turn.end_turn`, per player action)
needs_hero → needs_entities → regen/poison → `AI.mobs_act` → `AI.npcs_act` → quests →
periodic gates (rifts, bury, fauna, illness, aging, drift, regrow, growth, adventurer bands) →
autosave/checkpoint hooks; `WORLD.fov()` runs from the action sites (`Act.move_player`,
travel legs, skills, load), not inside `end_turn`.

The pipeline is **resumable**: `end_turn()` starts a turn and drains it against the shared
per-frame time pool (`Turn.frame_budget_us`; `Main._process` sets 2500us, sleep 12000us, -1 =
synchronous for tests), suspending only between entities/rays (RNG order and simulation
output are bit-identical to a synchronous run). Leftover work resolves via `Turn.pump()` in
`Main._process`; extra `end_turn()` calls while active queue; `end_turn_sync()` blocks to
completion. `AI.mobs_act`/`npcs_act` and `WORLD.fov` expose begin/pump pairs with resumable
cursors; `WORLD.vis` is snapshotted during a fov rebuild so `vis_has` readers never see a
partial grid. Walk fires steps only when idle (cadence max(turn_ms, turn resolution));
walk-arrival actions defer via `Walk.arrival_pump`; `Store` resets both schedulers on
run/load/checkpoint/respawn (`Turn.reset_sched`). Walk/auto-walk (`Walk`) advances timed
steps from `Main._process`; travel (`Travel`) batches legs of a precomputed chunk route.

## Rendering
- `WorldRenderer` (Node2D, `_draw`) paints tiles/objects/entities/fog/light each frame;
  SVG icons via `get_icon` cache, tinted per tile light. Overlays (build targeting, skill aim,
  inspect) read a state dict written by the interaction modes.
- `Minimap` (Control in its own CanvasLayer under Main) — near/sector modes, budgeted texture
  build queue keyed by cache epoch (seed|z|all_seen).
- Policy: heavy per-tile work goes GPU-side (MultiMesh/shader); CPU stays logic-only.

## Saves
`Store` — JSON payload of STATE.state + packed world (RLE `seen` masks), slots "auto"/numbered,
optional encryption, checkpoints. Settings/achievements/mods persist to `user://` ConfigFiles.

## Testing
- `godot --headless --path . res://Tests/Smoke.tscn` — core regression (must stay green).
- Feature modules: `TestTravel`, `TestBgm`, `TestMods`, `TestAdv`, `TestInteract` (self-quitting,
  exit code = failures). `LoadAll` compiles every script. `Profile`/`TurnMicro` measure budgets.
- Measured baseline (debug build, 138 mobs / 81 npcs, view 36): turn pipeline ~10.5ms total
  (npcs_act ~4.4ms, mobs_act ~3.6ms, fov ~2.2ms) but **time-sliced** at ~2500us/frame —
  frames stay vsync-locked 6.95ms @144Hz while a turn resolves over ~4-5 frames (~31ms);
  slice-frame p95 7.06ms. Sync (budget -1) burst for comparison: ~10.3-10.5ms avg. Per-frame
  `_process` when idle 0.007ms, 21 draw calls, mem growth <1MB per 300+ frames.
- Policy: only the last 3 changelog entries are supported; regression tests older than that get
  triaged (promote to a kept module or delete). See Docs/changelog/.

## Conventions (strict)
- Tabs only. ZERO comments. ZERO ternaries (`if/elif/else` blocks). `class_name` on every script.
- `load()` over `preload()`. Locals that can hold null: `: Variant`. Wrap JSON floats with `int()`.
- Systems are `class_name` static helpers; state lives in autoloads. `LOG.log_line` (not `log`).
- All randomness via `STATE.rng` — never `randi()/randf()`/Time in game logic.
- Hot dictionary keys may use `StringName` constants (`&"key"`) with typed locals.
- Game logic is main-thread only (RNG determinism); WorkerThreadPool allowed for pure read-only prep.
- SVGs are white-base (`#ffffff`) so tinting works; reimport after icon edits (`python -I tools/recolor_svg.py`).
