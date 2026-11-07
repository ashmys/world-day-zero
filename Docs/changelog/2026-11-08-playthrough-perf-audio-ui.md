# Changelog — 2026-11-08 (played-through perf + audio + UI fixes)

## Playthrough verification
- New `Tests/UiTour` harness: boots the real `Main.tscn` via `-- --tour --tour-dir=<dir>`, drives
  real `InputEventKey`s through `Main._unhandled_input` and screenshots 18 UI surfaces (title,
  mode select, creator, HUD, all 6 sheet tabs, minimap, perf overlay, pause, build mode).
- JS original served locally and played in-browser as the reference: ~6.95ms frames @144Hz,
  full flow (title → journey → creator → gameplay) captured for visual comparison.

## Performance (turn pipeline 41.4ms → ~21ms; per-frame proc 9.11ms → 0.10ms)
- `WORLD`: per-code tile flag tables (`_opq_by_code`/`_pass_by_code`/`_swim_by_code`), fused
  single-fetch passability (`mob_pass_at`/`npc_pass_at`/`tile_code_fast`), `chunk_of_x` shift
  fast path, per-turn `tile_cost_fast` cache, `chunk_ready` warm path.
- `WORLD.fov`: PackedByteArray vis grid (`vis_has` API unchanged), inlined mark+opacity ray
  loop with one chunk fetch per step, dirty-signal batching (one emit per fov instead of
  thousands) — fov 9.0ms → 2.7ms.
- `AI`: packed per-turn entity caches (`PackedInt32Array` coords/fac + ref array) with O(1)
  move updates via `WORLD.ix_moved` + `_pmi`/`_pni` stamps and epoch invalidation; int-keyed
  stance cache (`stance_fids`, no per-call string keys); alloc-free `step_greedy_pick`;
  lambda-free array compaction. Entity index now updates incrementally on moves (was full
  rebuild between moves, 39×/turn).
- `Hero.calc_derived` memoized per turn+sig with `derived_dirty()` invalidation.
- `UI.refresh` no longer rebuilds an open sheet every frame (sig-gated `_render_tab`).
- Measured (debug build, 135 mobs / 82 npcs, view 36): frame 6.95ms @144Hz, proc 0.007ms,
  turn 20.9ms (p95 27ms), 21 draw calls, mem growth 0.5MB/400 frames. Foe scans keep exact
  array-order selection; `nearest_foe`/`npc_nearest_foe` bounded at FOE_R=61 with a
  representative fallback (beyond-60 foes behave identically), `weak_foe` kept global.

## Audio (too loud → JS-parity mix)
- `SFX` rewritten to the JS voice table (`assets/audio/sfx_voices.js`): layered tones/noises,
  exponential attack/decay envelopes, bandpass-filtered noise (RBJ biquad), 16-bit PCM,
  per-(voice,rate) render cache, 40ms per-voice debounce, 16-voice cap, single attenuation
  point. New `vol_master` dial + existing `vol` dial now honored; BGM upmixed to 16-bit and
  master-dialed (music_vol default 70 → 55 to match JS 0.55).
- Wired the missing feedback the JS has: step/splash on move, pickup/coin, eat/drink/cook/heal,
  door, work (dig/chop/mine by tool), build place, level-up, hero hurt (thud), hero death.

## UI/UX fixes found by playing
- `Ach.mode_locked` → `Ach.mode_unlocked` (New Run mode list crashed for locked modes).
- Sheet drawer no longer overflows the right edge (`grow_horizontal = BEGIN`); all tabs +
  Stow/Use/Throw/Drop reachable.
- Esc now closes an open sheet before pausing; opening pause closes the sheet.
- Minimap hidden outside play phase (was visible on the title screen).

## Tests
- Full battery green windowed: Smoke, TestTravel, TestBgm, TestMods, TestAdv, TestInteract,
  TestProg, LoadAll, Profile, TurnMicro.
- `Tests/UiTour` added (self-quits, writes screenshots, exit 0).
