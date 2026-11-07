# Changelog — 2026-11-08 (wave 2 ports + GPU renderer + docs)

## Ports (migration complete except touch controls)
- Minimap + sector view + travel system (`Minimap`, `Travel`); N toggles the map.
- Adventurer bands, companion follow/assist, romance→marriage arc with rival jealousy
  (`Adventurer`, `Companion`, talk/townlife/turn/ai hooks).
- BGM composer autoload (`BGM`) + positional `SFX.play_at` + music settings keys.
- Mods + structure forge + VFS + dev console (F10, 15 commands, dev taint); starter mod at
  `res://mods/`; structure planning/stamping hooked into worldgen/plan.
- Achievement perks, endings gallery, mode unlock gating (`UiAch`, pause → Feats); camp
  quest stage machine (explore/talk/fetch/descend) with stage talk in NPC panels.
- Thrown items/gold, build targeting, inspect hold-panel (0.4s long-press), skill target
  arming, tap routing in the renderer input, overlay highlights.

## Renderer GPU offload
- Terrain + tile icons render via `MultiMeshInstance2D` batches; rebuilds run on
  `WorkerThreadPool` against an immutable per-epoch snapshot and commit on the main thread.
- Rebuild triggers: hero tile change, turn change, depth swap, tile edits (`tiles_dirty_sig`).
- Gotchas fixed en route: `set_instance_transform_2d` (not the 3D variant) for 2D MultiMesh;
  instance colors need `use_colors` + the 2D path; 2D MultiMesh culls by node-local bounds —
  the batch node is anchored at the hero tile so its origin stays on-screen.
- Measured: uncapped frame ≈ 0.48ms avg / 0.81ms p95 at 720p (budget 1-3ms); vsync-locked
  144Hz unchanged; 21 draw calls.

## Performance pass (earlier today, see previous entry) — follow-ups
- `mobs_act` prologue uses StringName keys (`&"hp"`, `&"stun"`, ...) + hoisted locals.
- `Combat.stance` memoization + `AI` targeting scans + `WORLD` caches (fov 2.3x, AI 1.6x).

## Tests
- New modules: `TestAdv` (60 checks), `TestInteract`, `TestProg` (109 checks) — all green.
- Full battery runs windowed for final verification (no `--headless`).

## Docs
- `Docs/architecture.md` (agent map), `Docs/godot_docs.md` (CLI reference + further reading),
  `Docs/changelog/` created. AGENTS.md rewritten as rules-only with Docs pointers and the
  3-changelog/3-regression policy.
