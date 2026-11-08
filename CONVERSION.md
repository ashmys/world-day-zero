# JS → Godot Conversion Status

Source of truth: `javascript-project/` (Unknown World v1.50.0, ~42k lines).
This file tracks what the Godot port covers and what is still missing.

## Running

- Open the project in Godot 4.7 (do NOT use `--headless` to launch — see AGENTS.md).
- Main scene: `Scenes/Main.tscn`. Boot goes to the title screen → New Run → journey
  mode → character creator → Begin.
- Logic smoke test: `godot --path . res://Tests/Smoke.tscn` (24 checks, all green).
- Data tables: `Resources/Data/*.json`, regenerated one-time from JS via
  `node tools/extract_data.mjs` (safe to re-run; overwrites the JSON only).

## Architecture mapping

| JS global / file | Godot port |
| --- | --- |
| `rng.js` (mulberry32 + FNV hash) | `Scripts/Core/rng.gd` (`Rng`, bit-exact 32-bit stream) |
| `STATE`, hero, time/moon/light | `Scripts/Core/state.gd` (autoload `STATE`) |
| `WORLD`, chunks, tiles, objects, doors, FOV, entity index, light | `Scripts/Core/world_store.gd` (autoload `WORLD`) |
| `SET` settings | `Scripts/Core/settings_store.gd` (autoload `SET`, persists to `user://settings.cfg`) |
| `LOG` merged log + toasts | `Scripts/Core/log_store.gd` (autoload `LOG`, `log_line`) |
| `ACH` achievements | `Scripts/Core/ach.gd` (autoload `Ach`, persists to `user://ach.cfg`) |
| `AUD` synth SFX | `Scripts/Core/sfx.gd` (autoload `SFX`, 8-bit voices via AudioStreamWAV) |
| `data_*.js` tables | `Resources/Data/*.json` loaded by `Scripts/Core/data.gd` (autoload `DATA`; regex mob rules + BP defs rebuilt in GDScript) |
| `gen.js` terrain/biomes/caves | `Scripts/World/worldgen.gd` (`WorldGen`) |
| `world.js` chunk pipeline | `Scripts/World/worldgen.gd` (`gen_chunk`/`gen_uchunk`) + `WORLD` |
| `town.js`/`town_stamp.js` | `Scripts/World/towns.gd` (`Towns` — shape build, districts, stamping, NPC slots) |
| `world_plan.js`/`world_poi.js` | `Scripts/World/plan.gd` (`Plan` — lairs, ruins, rifts, camps, dungeons, megas) |
| `world_live.js`/`gen_fauna.js` | `Scripts/World/pop.gd` (`Pop` — chunk pop, fauna) |
| `gen.js` entities/items/hero | `Scripts/Game/ents.gd` (`Ents`), `Scripts/Game/items.gd` (`Items`), `Scripts/Game/hero.gd` (`Hero`) |
| `skills.js` | `Scripts/Game/skills.gd` (`Skills` — arts, tree learn, casting, passives/negatives) |
| `path.js` | `Scripts/Game/path.gd` (`Path` — A* octile diag 1.5, LOS, melee line) |
| `combat.js` + `campaign.js` | `Scripts/Game/combat.gd` (`Combat` — swings, shots, deaths, XP, factions, rifts) |
| `needs.js` + `fauna.js` | `Scripts/Game/needs.gd` (`Needs` — hunger/thirst/regen/aging/illness/animal AI) |
| `combat.js` AI half | `Scripts/Game/ai.gd` (`AI` — mobs_act/npcs_act, chase/stuck logic, sleep) |
| `game_act.js` end_turn + sleep | `Scripts/Game/turn.gd` (`Turn` — full end_turn pipeline, periodic ticks, sleep) |
| `game.js` actions + `game_act.js` interact | `Scripts/Game/act.gd` (`Act` — move, swap, interact, cook, wells, caves, seal, find) |
| `game_items.js` pickup/tap | `Scripts/Game/walk.gd` (`Walk` — tap policy, auto-walk, auto-pickup) |
| `tilework.js` | `Scripts/Game/tilework.gd` (`Tilework` — work/build, shot damage, regrow, growth) |
| `world_town.js` growth | `Scripts/Game/townlife.gd` (`TownLife` — arrivals, births, owned chests) |
| `quests.js` + `campaign.js` goals | `Scripts/Game/quests.gd` (`Quests` — acts, goals, twists, endings, side quests, dilemmas) |
| `talk.js`/`ui_talk.js` | `Scripts/Game/talk.gd` (`Talk` — lines, heal, trade, recruit) |
| `store.js` saves | `Scripts/Core/store.gd` (`Store` — JSON payload, RLE seen masks, checkpoints, run start) |
| `render.js`/`render_draw.js` | `Scripts/Render/world_renderer.gd` (immediate-mode tiles/objects/entities/fog/light) |
| `ui*.js` panels/modals | `Scripts/UI/ui.gd` (autoload `UI` — HUD bars, log strip, action bar, 6-tab sheet, NPC/trade panels, death/resolution/ending/dilemma/pause/settings, title + creator) |
| `input_keys.js` keys/taps | `Scripts/Main.gd` (WASD/arrows/QEZC, act/attack/shoot/build/get/interact/talk/swap, panels, Esc pause, click tap_action) |

Entities are Dictionaries (data-oriented, matching the JS engine), never Node2D.
Chunks are `{cx, cy, t: "CS*CS chars", seen: PackedByteArray, ...}` exactly like the JS.

## Verified working (smoke test + boot)

- Seeded world gen: continents, biome blending, rivers, climate bands, named regions.
- Chunk streaming + culling, deterministic objects, orchards.
- Towns: all 4 tiers, roads, districts, houses/specials, wells, campfires, gates,
  NPCs (spec roles, guards with patrol/shifts, villagers with houses), merchant stock.
- POIs: lairs + bosses, ruins, rifts, camps, dungeons (underground carve), megastructures.
- Caves: cave mouths, z-layer swap, passages up/down pairs, depth bands, cave pops.
- Turn pipeline: needs (hunger/thirst/warnings/auto-eat), regen, poison, buffs, aging,
  illness, mob/NPC AI with factions/grudges/chase pathing, fauna (graze/hunt/flee),
  town economy ticks, rift spawns, burial, stock restock, drift relations.
- Combat: bump attacks, crits, dodges, ranged shots with blockers, corpses/meat/gold/loot,
  XP/level-ups, aggression marking, mob-vs-npc warfare.
- Items: gen (weapons/armor/trinkets/use/packs/ammo/mats), stacking to 99, tools,
  equip/stow, weight/carry caps, cook over campfire, wells/drinking.
- Sleep (bed/inn/camp), checkpoints, autosave, save/load roundtrip, permadeath,
  easy revive, reborn-ring specials.
- UI: HUD bars, clock/moon/depth, log with merging, action bar, 6-tab sheet
  (stats+points, gear+bag, skills tree, quests, factions, history), NPC talk/trade panels,
  death/resolution/ending/dilemma modals, pause/settings, title + 5-mode creator.
- Save slots (auto + numbered), encrypted optional, settings/achievements persisted.

## Ported in wave 2 (2026-11-08)

- Minimap + sector view (`render_sec*.js`) → `Scripts/Render/minimap.gd` (near/sector modes,
  budgeted texture queue); toggle with N. Travel system (`travel.js`) → `Scripts/Game/travel.gd`
  (routes, danger readout, halts, ambush events); movement/actions cancel travel.
- Adventurer bands (`adventurer.js`) → `Scripts/Game/adventurer.gd` (schedule, dives, loot,
  carry, leaders) ticked from `turn.gd` at JS cadence; companion follow + aid →
  `Scripts/Game/companion.gd`; romance/rival/marriage arcs → `talk.gd` + `townlife.gd`
  (proposal at bond 10, wedding, spouse housing, rival jealousy).
- BGM composer (`bgm.js`) → `Scripts/Core/bgm.gd` autoload `BGM` (menu/game kinds, seeded
  FNV per bar, 8-bit AudioStreamWAV rendering); positional falloff `SFX.play_at`; music
  settings keys (`music_on`, `music_vol`).
- Mods + forge + console (`mods.js`, `ui_mods.js`, `ui_forge.js`, `vfs.js`, `chat.js`) →
  `Scripts/Game/mods.gd`, `Scripts/Core/vfs.gd`, `Scripts/UI/ui_mods.gd`, `Scripts/UI/ui_forge.gd`,
  `Scripts/UI/console.gd` (F10; 15 dev commands; dev taint). Starter mod data at `res://mods/`.
  Structure planning/stamping hooked into `plan.gd`/`worldgen.gd`.
- Achievement perks + endings gallery + mode gating (`ACH`, `ui_ach.js`) → `ach.gd` rewrite +
  `Scripts/UI/ui_ach.gd` (pause menu → Feats). Mode select honors unlocks. Camp quest stage
  machine (explore/talk/fetch/descend tokens) → `quests.gd`; stage talk in NPC panels.
- Thrown items/gold (`throw_at`, `throw_gold`) → `items.gd`; build targeting flow → `act.gd`;
  inspect hold-panel → `Scripts/UI/ui_inspect.gd`; skill targeting arms → `skills.gd`;
  tap routing + long-press inspect → `world_renderer.gd` input; overlays (build/skill/throw/
  inspect) drawn as highlight states.
- Performance overlay (F3 in Main) + `Tests/Profile.tscn` / `Tests/TurnMicro.tscn` harnesses
  (frame/process/turn ms, memory, throttled runs via `--frame-delay`).

## Renderer (GPU offload)

- `world_renderer.gd` draws terrain + tile icons through `MultiMeshInstance2D` (one solid
  quad batch + one batch per icon texture), rebuilt on a `WorkerThreadPool` task only when
  the epoch changes (hero tile, turn, depth, tile edits); entities/objects/ground/overlays
  stay immediate-mode (sparse). Uncapped frame time ≈ 0.5ms at 720p.

## Not yet ported (next steps)

- Touch d-pad/joystick, pinch zoom (desktop-first for now).
- Sector rough-reveal generation side (`lod0` requests, `rough_reveal_area`) — minimap reads
  proximity + `rough_known` instead.
- JS `SHOOT_TGT` tile-shoot mode (Godot uses auto-target), `fx_say` floating text, mod-item
  injection into item pools, adventurer rumor popups (rumors log via LOG lines).
- The whole `fx.js` layer (`fx_attack`, `fx_dmg`, `FX.list` animations) — ported systems log
  via LOG lines instead; `allies_tick` port (2026-11-08) follows that pattern too.

## Conversion conventions

- JS snake_case globals → autoloads `STATE`/`WORLD`/`SET`/`DATA`/`LOG`/`Ach`/`SFX`/`UI`.
- Systems are `class_name` static helpers (`Act`, `Combat`, `Towns`, ...) — call via class,
  state lives in autoloads. `LOG.log` is `LOG.log_line` (built-in `log()` clash).
- Locals that can hold null are annotated `: Variant` — the analyzer otherwise narrows
  untyped-return helpers to null type. Keep that pattern for new code.
- JSON numbers arrive as float; wrap with `int()` when the JS used integers.
