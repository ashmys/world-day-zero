# AGENTS.md — rules for the next agent iteration

"Unknown World" — open-world turn-based roguelike RPG in vanilla HTML/CSS/JS. No frameworks, no
build step, no dependencies: double-click `index.html` and it runs from `file://`. Deliverable is
this folder. Current version: v0.1.3 (see `docs/changelogs/v0.1.3.md`). Minor bumps land with every dev iteration; the player calls the majors.

## Hard rules

1. No comments in scripts. Zero comments, ever.
2. No ternaries. Use `if`/`else` with a temp variable instead.
3. Indent is 2 spaces per level, everywhere in `scripts/` and `tests/`. Never tabs, never 4- or
   8-space blocks. `node scripts/dev/name_check.js` enforces naming + indentation and must pass.
4. Naming: snake_case, short whole words that say what it does. NEVER a 1-char variable name,
   globals included (STATE = game state, WORLD = world, SET = settings, REN = renderer).
5. File size: aim 100-500 lines, hard max ~1000. Split oversized files into sibling modules.
6. Vanilla JS only: no npm, no imports, no bundler. Plain `<script>` globals so `file://` works.
   Web Workers are off the table (blocked on file://). Top-level `var` declarations come before
   function declarations and one blank line separates functions — run
   `python3 tests/python/organize_js.py scripts` after adding files (it reports any drift), and
   keep the same discipline in Python with `python3 tests/python/style_py.py` (constants before
   defs, no 1-char names, two blank lines between top-level defs, no tabs).
7. No emoji anywhere. All art is one SVG icon per file under `assets/icons/<bucket>/<name>.svg`
   (buckets: ui/tiles/entity/items/object); new icon = drop the file + add the name to ICON_LIST in
   data_glyph.js and the name-to-bucket map when not ui. Tiles are line icons; entity/item/object
   icons are FILLED silhouettes (trees render filled because they are blocking obstacles). Draw via
   `icon_el` (DOM mask) or `draw_icon` (canvas, cached tint).
8. After any change run `node tests/runner.js` — all green (585+ checks, ~30s). The long
   simulation suite lives in cat "bot" (test_game.js) and is EXCLUDED from the default run; run it
   explicitly via `node tests/runner.js bot` or `node tests/runner.js all` before shipping
   behavioral changes. Update the matching `tests/test_*.js` or add a
   `tests/suites/reg/reg_<version>.js` suite for behavioral changes.
9. Regression suites follow the changelog policy: keep the LAST 3 VERSIONS only (plus
   `tests/suites/reg/reg_legacy.js`, the module that melted still-true structural guards from
   retired suites). When the next version lands, delete reg_v150 and fold any still-relevant checks into
   reg_legacy or the new suite. Version-specific dev probes follow the same rule.
10. Suite top-level statements run ONCE per process against the preflight world — any probe that
    must match a section's `sys_world(seed)` capture belongs INSIDE that section, never at file
    top level (the shipped v1.50 debug zip broke every suite by hoisting captures).

## Script order manifest

The load order lives twice and must stay in sync: the `<script>` tags in `index.html` and the
`game_files` array in `tests/runner.js` (the runner also needs the DOM stub + preflight world to
run headless — keep both manifests identical when adding a file). Order: core (rng, core, audio,
sfx_voices, sfx_names, bgm, vfs) -> data (names, classes, world, mobs, bp, items, tree, story, ach,
glyph, pools) -> desc -> gen (+gen_stock, gen_fauna) -> world (+world_town, world_poi, world_live,
world_tile, world_view, world_region, world_plan) -> town (+town_stamp) -> path -> store -> mods ->
fx -> combat (+combat_life) -> fauna -> adventurer -> campaign -> items -> tilework -> container ->
terrain_live -> skills -> walk -> travel -> events -> talk -> dialog -> quests -> needs -> game
(+game_items, game_act) -> chat -> render (+render_tex, render_draw, render_sec, render_sec_comp,
render_perf) -> bbcode -> input (+input_keys, ui_keys) -> ui (+ui_*, ui_forge) -> main.

## Where the knowledge lives (do not duplicate it here)

- `docs/architecture.md` — the agent-facing engine map: runtime model, call chains, z-layer rules,
  cache invalidation table, task index. READ IT FIRST; it is written so you do not re-explore files.
- `docs/api_map.md` — GENERATED full API (globals + functions with parameters per file) via
  `node scripts/dev/api_map.js` (`--md` regenerates it, `--check` gates naming). Regenerate after
  adding/renaming globals or functions.
- `docs/gotchas.md` — render caches, LRU rules, world layers, touch input, UI patterns, audio.
- `docs/content-and-testing.md` — content recipes, carry/needs invariants, testing conventions.
- `docs/changelogs/` — one markdown file per minor version with the behavioral deltas. Keep only
  the last 3 version files; delete the oldest beyond that.
- `README.md` — player-facing feature description; keep it current with the version.

Document behavioral changes in `docs/changelogs/<version>.md`, not in AGENTS.md. AGENTS.md is rules
only: keep it under 100 lines with no line over 300 characters.

## Bug-fix procedure (follow in order, do not wander)

1. Locate, do not explore: pick the exact symbol from the report, `grep -n` it, read the matching
   region ±40 lines. `docs/architecture.md` is the map; `docs/gotchas.md` lists the traps. Read a
   file region ONCE; never re-read whole files.
2. Notes first: if `AGENT_NOTES.md` (repo root, gitignored scratchpad) is missing, create it
   BEFORE reading any code; one line per finding — file, line, symbol, decision. After any
   context compaction, re-read AGENT_NOTES.md FIRST; never re-explore code it already covers.
3. One scoped bug = one agent. Do not spawn subagents for it; their context is not shared and their
   summaries re-enter as if new.
4. Before changing any shared function's signature, grep ALL call sites and list them in
   AGENT_NOTES.md. Prefer gating at call sites over adding required parameters (see gotchas:
   "Gate entity drawing in the draw_tiles collector"). The arity guards now live in reg_legacy.
5. Verify: `node scripts/dev/name_check.js`, `python3 tests/python/style_py.py`, then
   `node tests/runner.js` (default), plus `node tests/runner.js bot` for behavioral changes. Add
   or update a reg suite for the bug (rule 8); a bug without a failing-then-passing test is not
   fixed.

## Version invariants worth remembering

- World layers by depth: WORLD.z 0 surface, 1..N underground depths via swap_world_layer; z-prefixed
  keys (zkey "u:"/"dN:", lod_key, cache_key, extra_obj_key); hero pos always carries z. Stashes keep
  the surface plus the 2 most recent depths (layer_stash_trim); deeper layers regenerate on revisit.
  Z passage-down tiles pair with Y passage-up at the same coordinates on the depth below.
- Rough map layer: rough_rad_sec() from SET.rough_sec_rad (default 8 sectors, max 78);
  rough_sector_known() = radius from hero (hero-keyed cache) OR STATE.rough_known (permanent
  rough_reveal hits from world info). Caves never get rough views.
- Achievements: ach_blocked() silences ach_earn/ach_see_end/ach_note_seed and the endings counter
  for regular (non-custom) runs touched by developer mode — live SET.dev_mode or STATE.dev_run.
- Developer mode gates the hidden Advanced settings tab (settings_tab_list/settings_tabs_sync) and
  needs dev_mode_confirm() before switching on.
- Fog alphas: fog_unexplored_alpha (surface SET.fog_shade, caves 255), fog_rough_alpha,
  fog_shadow_alpha; all touch FOG_EPOCH via fog_touch() when changed.
- Saves: save payload v7; new STATE fields need a default in state_migrate for old saves.
- Towns keep TWO shopkeepers: role "merch" is the general merchant, role "grocer" runs the food
  market (restock, wages, townfolk meals). TOWN_SPEC_ROLES lists both; town_role_bld anchors the
  grocer at a market stall when the tier has one.
- Furniture: tile "u" holds a deterministic chest object (obj_at_calc) — town houses, the magic
  tower and cache events included. town_chest_spot claims an in-house "u" chest for an npc's town
  chest (locked while the owner lives via STATE.town_chests); other "u" chests open like wild
  chests. Chests are solid but not blocking (walkable-on), so stamps and pathing are unchanged.
- Inspect (the eye overlay): inspect_toggle (silent), HIGHLIGHT.on flag, Alt in input_keys.js.
  mark_tile_kind classifies: foe (ent_is_visible-gated set), item (ground), act (obj verb "open"
  or MARK_ACT_CHARS tiles), obs (block objects). ren_draw_marks gates VIS + lit_here per tile,
  skips the quest map panel, and paints via mark_batch_frame paths — keep it batched.
