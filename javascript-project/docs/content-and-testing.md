# Content recipes & gameplay rules

## Carry & needs invariants

- Weight cap = body_kg x 0.25 x (1 + STR x 0.02) x (1 + Hauling x 0.15); pack adds flat.
  Overload hard limit = 2x cap. turn_ms doubles at body weight.
- Needs: feed -0.04/turn, hydr -0.08/turn (entities half rate; posted town NPCs floor at 25,
  town-id residents at 20). Under 40 needs entities act each turn, thirst first: drink from
  adjacent well/water tiles (free), eat inventory food, townfolk buy from the food merchant,
  prey graze on g/f/h/n tiles, starving predators hunt the nearest prey, wanderers forage
  ground piles. Zero-need creatures stop seeking food. Tile scans are chunk_ready-gated.
- Gold: GOLD_KG 0.01/coin. Ammo: MASS_BY_NAME per unit x stack n; recompute with ammo_kg after every
  stack size change.
- One move is one turn is one in-world minute; the world acts when you do (1440 turns per day).

## When adding content

- New tile: `DATA.tiles` + `DATA.tile_icon` + a `tile_tex` branch in render_tex.js (full texture) +
  exclusion lists if town-related + desc in desc.js.
- New mob word: `DATA.mob_icons` + `DATA.mob_fac_rules`. New faction: `DATA.factions` + `DATA.fac_names` +
  player stance in init_relations + desc in desc.js.
- New icon: drop the file in `assets/icons/<bucket>/<name>.svg` + add the name to ICON_LIST (and the
  name-to-bucket map when not ui). Buckets: ui/tiles/entity/items/object. All art is one SVG line-icon per
  file; no emoji anywhere.
- New shortcut: SHORTCUT_DEFS in core.js (includes individual attack/shoot/work/build buttons).
- New talk line: TALK tables in dialog.js, placeholders filled by `say_fill`.
- New town role: BP.def("npc", role) in data_bp.js + DATA.npc_icon + icon SVG in assets/icons/entity +
  DATA.role_jobs entry + desc_npc line + TOWN_SPECS entry.
- New achievement: DATA.achs row in data_ach.js + ach_earn(id) at the trigger site. The earn is silent
  (no toast, no save) whenever ach_blocked() is true — regular-mode runs touched by developer mode,
  past or present. Custom mode always earns.
- New dev command: DEV_CMDS row in chat.js; keep it gated behind SET.dev_mode (dev_command already is).
- New SET knob: default in core.js SET block; UI row in the matching settings tab; dev/engine knobs go in
  settings_tab_adv (hidden Advanced tab) so normal players never see them.

## Testing conventions

- `node tests/runner.js` after ANY change. All green (730+ checks, ~25s). Optional args filter suites
  (`node tests/runner.js reg_v135` or `cat:regression`). The heavy simulation suites (test_game.js,
  test_features.js, reg/reg_v132.js random-input bot soak) sit in cat "bot" and are EXCLUDED from the
  default run — run `node tests/runner.js bot` (or `all`) before shipping behavioral changes.
- `tests/runner.js` loads game files minus DOM modules (ui* stay out of node; bbcode.js IS loaded;
  desc.js IS loaded; data_bp.js IS loaded). Suites are categorized, not numbered — feature suites in
  tests/suites/ (suite("core"/"world"/"travel"/"store", label)), version regression suites in
  tests/suites/reg/ (cat "regression"), long bot soaks in cat "bot". Add new suites at the END of the
  SUITES table — order matters because entity spawns shift the global RNG stream. Every suite starts
  with sys_world(seed), so a reordered stream only shifts positions, never reuses stale worlds.
- Helpers from harness.js: sys_world(seed) starts a deterministic run, go_wild() teleports to the wilds,
  ok/eq/gt/lt/near/has/chk are the assertions, section() labels groups.
- `node scripts/dev/name_check.js` enforces naming (no 1-char variables) and 2-space indentation across
  scripts/ and tests/. It must pass with zero failures. `node scripts/dev/api_map.js` prints every
  global + function with parameters (`--check` = naming gate, `--json` = machine, `--md` = regenerate
  docs/api_map.md).
- Browser checks: scripts/dev/smoke.js (serves 8901 itself); run_flow_check.js drives the REAL new-run UI
  (menu -> mode -> create -> Begin), visual_check.js screenshots, ui_behavior_check.js pokes panels.
- test.html runs the same suites in a browser via a canvas stub.

## Saves & storage

- Save payload v7: {S: snap_state(), W: pack_world(), ach, set, mods}. snap_state clones STATE wholesale —
  new STATE fields persist automatically, but add a default in state_migrate for old saves.
- 100 slots (10 per page) + autosave; slot_info/run_meta_write track slot names.
- The world cache (cache/chunks_<seed>.json) stores packed chunks per run; SET.world_cache toggles it and
  SET.cache_cap bounds the pool. Clearing it regenerates chunks on next visit.
