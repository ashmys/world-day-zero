# Changelog — 2026-11-08 (audit fixes: renderer bugs, dirty redraw, is_same parity, sleep spec)

## P1 renderer bugs
- `WorldRenderer._mm_icon_id` used the Node's `name` ("WorldRenderer") instead of the `icon`
  argument in all three lines — every MultiMesh tile icon collapsed into one untextured bucket
  (white squares in-game). Fixed; icons now render (verified in captures).
- Worker race: `_mm_poll` ran `_mm_snapshot()` (clearing `_mm_names`/`_mm_name_idx`) while a
  `_mm_build_task` was still reading them; an OOB read would abort the task before its mutex
  unlock and permanently freeze `_mm_task_running`. `_mm_poll` now returns while a task is in
  flight and re-snapshots on the next frame.

## Dirty-driven redraw (per-frame `_draw` loops now redraw only on change)
- `WorldRenderer` redraws on hero pos / turn / z / phase change, `frame_dirty` (new static
  `request_frame()` called from every `overlay_state` writer in `act`/`items`/`skills`/
  `ui_inspect`), or mouse move while the build overlay is up. Camera motion needs no redraw
  (canvas transform).
- `Minimap` redraws on hero pos / turn change, queue-size change, or force flag (epoch reset,
  visibility toggle); epoch check compares components instead of building a string per frame;
  sector towns/POIs cull by screen bounds before `_poi_seen`; build-queue sort lambda hoisted
  to `_cmp_build`.
- Entity `mark` decrement (JS does it in the render loop, visible ents only — parity kept) is
  now delta-scaled at the JS 60fps rate (`_mark_acc`) instead of per frame, so 144 Hz no
  longer burns marks 2.4x faster.

## Parity + perf
- `is_same()` for JS `===` identity checks: `needs_ent_food_merchant` (was deep-comparing every
  NPC per hungry mob per turn), `Ents.job_pack_bonus`, `Hero.ent_crit_rating`/`ent_dodge_rating`,
  `Companion.dismiss`, `Talk.propose`/`rival_of`, `WORLD.obj_at` cache check (a deep-equal
  state replacement would latch the cache check into the deep-compare slow path).
- Sleep now follows `sleep_step` (combat_life.js): batch = clamp(ceil(480/60),1,24) = 8 turns
  per frame with a 6 ms wall-clock budget (Time used for the budget gate only, mirroring
  `performance.now`); per-frame `UI.refresh()` during sleep removed (JS refreshes only on
  interrupt/finish). Explicit `sleep_process(n)` callers (tests) keep the old no-budget path.
- `Turn.prune_world` edits the world arrays in place (reverse iteration) instead of rebuilding
  three arrays per turn; `WORLD.light_sources` iterates `unicode_at` codes (no per-char String
  allocs); `Store.rle_pack` builds via `PackedStringArray` + join; `towns.town_plain_count`
  replaces per-iteration `filter`+lambda allocations in `town_plan_houses`.
- Renderer caches per turn/pos: hero `calc_derived`, skill target valid/hot tiles, throw-LOS
  tile set, object-def lookups; unused `ents_drawn` dict removed.

## Convention completion
- Toast system wired: `LOG.toast_added` → UI toast labels (3 s expiry via the existing
  `_process` loop); `_refresh_toasts` stub removed.
- `class_name` added to all autoloads: `StateStore`, `SettingsStore`, `DataStore`, `LogStore`,
  `AchStore`, `SfxStore`, `UiStore` (no call-site changes — autoload names unchanged).
- 90 nullable locals annotated `: Variant` (`.get(..., null)` idiom + flagged call/index sites).
- Not changed (deterministic-stream / parity reasons): `sfx.gd` white-noise `randf()` (audio
  DSP only), SFX debounce `Time`, save `"when"` timestamp, `rng.gd` seed-phrase `randi()`
  (root entropy, pre-stream).

## Verification
- LoadAll 0 failures; Smoke/TestTravel/TestAdv/TestInteract/TestProg/TestMods/TestBgm all 0.
- Profile: frame 6.93ms avg, `_process` 0.007ms, turn 10.53ms avg, 21 draw calls, mem +0.5MB
  over 400 frames — matches the documented baseline. TurnMicro: needs share down (is_same),
  npcs_act/mobs_act/fov within noise of baseline.
- Windowed captures before/after: identical terrain/entities/HUD; town object icons now render
  (previously untextured white quads). Oldest entry (`wave2-ports-gpu-renderer`) aged out per
  the keep-3 policy.
