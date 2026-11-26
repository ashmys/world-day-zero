# Unknown World — developer docs

Rules for agents live in `AGENTS.md` (short, stable, no changelog). Everything else is here.

## Files

- `../AGENT_NOTES.md` (repo root) — the agent scratchpad: one line per finding, seeded with the
  entity-visibility gating map and the current verification status. Read it before any code
  exploration and append findings there instead of re-reading files.
- `architecture.md` — the file-by-file engine map: load order, what each module owns, the settings
  model and where every cross-cutting concern (fog, rough layer, streaming, saves) is implemented.
- `gotchas.md` — the "learned the hard way" list: render caches, LRU rules, world layers, touch input,
  UI patterns, audio and error hooks. Read before touching a related system.
- `content-and-testing.md` — recipes for adding tiles/mobs/icons/talk/roles/settings, the carry and
  needs invariants, and how to run and extend the test suites.
- `changelogs/` — one file per minor version, keeping only the last 10. The current version's file
  documents every behavioral change of that release; older ones summarize the deltas that still apply.

## Version changelogs

- `changelogs/v1.30.0.md` — infinite underground depths with scaled danger/loot, factionless animal
  AI (panic/graze/enrage), town layout pass (fields, orchards, graveyards, ponds, towers), physical
  sparse tile objects (no forest ghost trees, sand shells, skull ruins), 8-phase moon and fixed day
  clock, cave torches, task/job field split fixing "Task details undefined", topbar coord chip right,
  death panel layering, save spinner, ranged click-attack, Healing Light art, trinket filter fix.

- `changelogs/v1.26.0.md` — bounded rough streaming (8 sectors + dev slider), Advanced dev tab with
  confirmation + achievement taint, render distance slider, camera culling dials, readable fog with
  adjustable alpha, rough_reveal() world-info API, 2-space reindent, docs restructure.
- `changelogs/v1.25.0.md` — rough sectors generate from any position, near-player chunks never drop
  to LOD, region borders, wall-click pathing fallback, town spacing, quest map, trade, item menus.
- `changelogs/v1.24.0.md` — VTABS vertical tabs, compact inventory rows, Minecraft-style town roads,
  continent ring scan, rough sector blit, self-defense marks, log merge, save encryption dials.

## Quick reference

- Run the game: open `index.html` (file:// works, no build step).
- Run tests: `node tests/runner.js` (821+ checks, must be all green).
- Style check: `node scripts/dev/name_check.js` (naming + 2-space indent, must be all green).
- Browser checks: `node scripts/dev/smoke.js`, `run_flow_check.js`, `visual_check.js`.
- Release zip: `build/build.py release` (Python 3, stdlib only; the `build/build.bat` / `build.sh`
  wrappers just launch it) obfuscates `scripts/` with js-confuser (Node 18+ required,
  deps self-install into `build/node_modules`), then gates the obfuscated tree through
  `build/verify_release.js` (all source-level globals must survive) and the runtime suites before
  zipping. `--profile lean|balanced` or `RELEASE_PROFILE` picks the obfuscation weight (default balanced).
  Debug zips stay readable and need no Node.
