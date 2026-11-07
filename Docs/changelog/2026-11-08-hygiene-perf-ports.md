# Changelog — 2026-11-08 (hygiene, perf, ports wave 1)

## Code standard sweep
- Removed every comment and converted all 136 ternary expressions to if/elif/else blocks
  across all GDScript (RNG stream laziness preserved bit-exactly; smoke verified).
- Root cause fixes after the sweep: `WorldGen.w_pick` mis-indented fallback return;
  `world_store.danger_level` eager `int(null)` (throws in Godot 4.7).

## SVG assets
- All 121 icon SVGs recolored from `currentColor`/black to white (`#ffffff`) via
  `tools/recolor_svg.py` so Godot tinting (modulate/draw tint) works; reimported.

## Performance (budget: per-frame process 1-3ms target)
- `WORLD`: int-packed `vis` keys, one-entry chunk cache, char-pool `tile_at` (no substr
  allocs), per-turn `light_at` memoization → fov 2.3x faster.
- `Combat.stance` memoization (invalidated on state change/writes); `AI` targeting scans
  reordered cheap-first (dist bounds before stance), `mob_sight` hoisted → AI ~1.6x faster.
- Measured (debug build, 135 mobs / 78 npcs / view 36): turn pipeline ~45ms → ~40ms;
  frame total ~7ms at 720p and 4K (refresh-locked 144Hz), 21 draw calls, memory growth
  <1MB per 400 frames + 100 turns. 10x CPU throttle (`--frame-delay 18`) holds ~50fps.
- Dev overlay: F3 perf readout (fps/frame/proc/mem/objects) in Main.

## Ports landed (wave 1)
- Sector map + minimap (near/sector modes, travel routes) + travel system (`Travel`,
  `Minimap`, N toggles map). Integrated: Main.gd, route cancel on move/action.
- BGM composer autoload (`BGM`, menu/game kinds, seeded FNV per bar) + `SFX.play_at`
  positional falloff + music settings keys. Autoload registered; title/enter hooks.
- Mods + structure forge + VFS + dev console (`Mods`, `Vfs`, `UiMods`, `UiForge`,
  `DevConsole` F10, 15 commands). Integrated: worldgen/plan hooks, pause-menu Mods
  button, Main autoloads mods + console. Starter mod ships under `res://mods/`.

## Tests
- New modules: `Tests/TestTravel`, `Tests/TestBgm`, `Tests/TestMods` (all green).
- New harnesses: `Tests/LoadAll`, `Tests/Profile`, `Tests/TurnMicro`.
- Capture harness in Main: `-- --capture=N --capture-every=M --capture-dir=<dir> [--auto-run]`.

## Docs
- `Docs/godot_docs.md` (CLI quick reference), `Docs/architecture.md` (agent map).
- AGENTS.md rewritten: CLI-first workflow, strict code standards, Docs pointers,
  changelog policy (last 3 only), no `--headless` for final debugging.
