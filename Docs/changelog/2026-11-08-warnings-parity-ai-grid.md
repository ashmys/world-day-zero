# Changelog — 2026-11-08 (warnings sweep, parity bug fixes, AI spatial grid)

## GDScript analyzer warnings — all fixed
- New `class_name WorldStore` on the WORLD autoload script; 116 static call sites
  (`gkey`, `chunk_of_x`, `chunk_key`, `sec_of`, `set_chunk_tile`, `tile_def`) repointed from
  the autoload instance to the class (kills `STATIC_CALLED_ON_INSTANCE`, skips instance dispatch).
- Unused vars/params underscored or removed (`needs`, `ui`, `ui_forge`, `ui_ach`, `bgm`,
  `console`, `combat`, `quests`, `store`, `skills`, `towns`, `world_renderer`, `world_store`,
  `plan`, `sfx`, `minimap`); shadowed names renamed (`vol`, `stop`, `tr`, `sign`, `name`,
  `z` — whole-function renames checked); intended integer divisions annotated
  `@warning_ignore("integer_division")` (34 sites); `CONFUSABLE_CAPTURE_REASSIGNMENT` and
  unused `died` signal fixed. Editor warning list is clean; runtime console was already clean
  (analyzer warnings are editor-side).

## Parity bugs found while fixing warnings
- `Plan.carve_rift`: lambda capture reassignment never wrote back — rifts carved a single
  tile instead of a radius `roll(0,2)` disc. Fixed with a boxed capture (RNG stream unchanged,
  worldgen output now matches `world_poi.js`).
- `Quests.allies_tick` was a no-op stub; fully ported from `skills.js` — skeleton allies now
  acquire prey, strike within 1 tile, and step toward prey up to 8 tiles. Uses `is_same()`
  for the JS reference-equality self-check (Godot `==` on Dictionaries is deep-value).

## Performance (turn pipeline 22.2ms → ~10.5ms avg)
- `AI` spatial grid: 16×16-tile cells mapping to pack indices, rebuilt with the pack arrays,
  O(1) cell updates via the `on_ent_moved(ent, ox, oy)` hook. All foe/threat scans
  (`weak_foe`, `nearest_foe`, `npc_nearest_foe`, `player_foe_near`, `mob_foe_of_player_ally`,
  `Needs.fauna_threat`) query grid boxes instead of walking the full entity arrays; winner
  selection stays exact (lexicographic (distance, rank) min = array-order first-wins), so
  behavior and RNG stream are bit-identical. mobs_act 12.5→3.0ms, npcs_act 6.0→4.1ms.
- `WORLD.fov`: opacity LUT (`PackedByteArray`, dict fallback for non-ASCII mod chars)
  replaces the per-step dict get — fov 2.6→2.1ms. View range call `Skills.tree_rank` unchanged.
- A coarse second-level count grid was measured (+0.6ms in dense scenes, never fired) and
  reverted — kept out deliberately.
- Measured (debug build, 138 mobs / 82 npcs, view 36): turn ~10.5-11ms avg (p95 ~16-20ms),
  frame 6.95ms = vsync-locked ~144fps at both 1280x720 and native 1980x1024, per-frame
  `_process` 0.007ms, 21 draw calls, mem growth 0.5MB per 300 frames + 40 turns. Remaining
  known spike: the per-action turn is one synchronous ~10-12ms call; the next step (not done)
  is a time-sliced resumable turn for the walk path.

## Tooling / docs
- Engine API XML dumped to `godot_docs_xml/` (`godot --doctool`, gitignored) for grep /
  xmlstarlet lookups; `AGENTS.md` gains rules 11-13 (statics via class, `is_same()` for JS
  identity, zero-warning policy with whole-function rename checks).
- Intermittent "2 ObjectDB instances leaked at exit" observed once on a headless run,
  not reproducible since; watch it.
- Round-2 warnings audit via MCP `lsp_project_diagnostics` found 11 residual warnings
  (6 files, mostly Tests/) — fixed: unused `hero`/`did`/`ground_before` removed, shadowed
  `name` renamed (`entry` in load_all.gd, `item_name` in TestInteract.gd), narrowing
  `Performance.get_monitor` results wrapped in `int()` (profile.gd), intended integer
  divisions annotated (TestTravel.gd), and the instance call repointed to
  `Minimap._sector_chunk_char` (TestTravel.gd). LSP re-scan: 54/54 files clean;
  Smoke/TestTravel/TestInteract/LoadAll all green.
- MCP toolkit registered in `.zcode/config.json` under `mcp.servers` — the addon-written
  root `.mcp.json` is not read by the harness. New `Docs/mcp_toolkit.md`;
  `godot_docs.md` gains the xmlstarlet (`xml.exe`) / `MSYS_NO_PATHCONV=1` caveat and
  `tools/docquery.py`; `AGENTS.md` intro now points at the toolkit.
