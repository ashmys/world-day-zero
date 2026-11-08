# Changelog — 2026-11-08 (time-sliced turn pipeline — no frame spikes on turns/movement)

## Performance (per-action turn: one ~10.5ms blocking call → ~2.3ms/frame slices, vsync-locked throughout)
- `Turn`: the per-action pipeline is now a resumable 4-phase state machine (head → mobs → npcs
  → tail). `end_turn()` starts a turn and drains it against a shared per-frame time pool
  (`Turn.frame_budget_us`; `Main._process` sets 2500us, sleep 12000us, tests stay -1 = fully
  synchronous); the remainder resolves on following frames via `Turn.pump()`. The pool is
  lazy per process-frame, so input-stage drains and the pump share one budget — at most one
  slice's worth of turn work per frame. Extra `end_turn()` calls while a turn is active queue
  (order preserved); `end_turn_sync()` drains everything for callers that must block.
- Deadline checks sit between entities/rays only — never mid-entity — so RNG call order and
  simulation output are bit-identical: TurnMicro `step_toward`/`chase_step` counters match the
  pre-change build exactly (553/64 at 60 turns); Smoke/TestTravel/TestAdv/TestInteract green.
- `AI.mobs_act`/`npcs_act`: begin/pump pairs with resumable entity cursors (`_ma_i`/`_na_i`).
  The for-loops' erase-during-iteration skip semantics are reproduced exactly (cursor advances
  before processing; `Combat.mob_die` erases mid-loop). Phase-begin is called on phase entry
  (`_pump_turn`), not just by the sync wrappers. Sync wrappers keep old behavior for tests.
- `WORLD.fov`: ray loop resumable (`fov_pump`, per-ray deadline, chunk-cache state carried
  across resumes). The last complete vis grid is snapshotted during a rebuild, so `vis_has`
  readers (renderer fog, minimap, AI/logging) always see whole-turn visibility — no partial
  reads, no fog flicker. Redundant requests while active are folded into one re-run.
- Movement integration: walk steps fire only when the previous turn finished (cadence =
  max(turn_ms, turn resolution) — turn resolves in ~4-5 frames ≈ 31ms < turn_ms 45ms, so walk
  pace is unchanged); walk-arrival actions (pickup/work/build) defer until the turn completes
  (`Walk.arrival_pump`), preserving the original turn→arrival ordering; `Travel._leg` yields
  when a turn is pending; sleep drives the scheduler per frame (batch `sleep_process(n)` stays
  synchronous for tests; Smoke now covers the no-arg pump path too); `Store`
  start/load/checkpoint/respawn reset both schedulers.
- `Main`: `--auto-walk=N` benchmark (teleports into the wilds, walks N steps with hostile-pause
  recovery + re-targets, always-on-top window, prints frame/proc/cadence stats).
- `Tests/Profile`: new sliced phase — N `end_turn` requests drained through the pump at
  2500us/frame, reporting frames/turn and per-frame frame_ms; FAIL if slice-frame p95 exceeds
  vsync headroom. TIME_PROCESS monitor proved unreliable for pump work; frame_ms is the
  authoritative check.
- Measured (windowed 1280x720, RTX 4050, 138 mobs / 81 npcs, view 36): idle frames
  p50/p95/max 6.95/7.08/7.70ms (unchanged vs baseline); sliced-turn frames 6.94/7.06/7.66 —
  zero dropped frames while turns resolve; turn latency 4.5 frames avg (max 5) ≈ 31ms;
  sync burst 10.3-10.5ms avg (same total work, now spread); walk frames p50 6.95ms.
- Known trade-offs: slice budget is a constant 2500us — turn work ≈ 2.3ms/frame, inside the
  3ms total cap; a strict 1ms cap would drop walk cadence ~35% (10.5ms of turn work cannot
  fit a 45ms step window at 1ms/frame) until the heavy phases themselves get another 2x.
  Sleep frames still ~11ms (parity with previous behavior). Chunk generation still blocks
  inside fov rays/ensure_chunks on new-chunk discovery (pre-existing; a discovery frame can
  overshoot the slice budget by the gen cost — future work: pump-fed pending-chunk queue).
