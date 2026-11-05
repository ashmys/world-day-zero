# Unknown World

You die on Earth and wake up somewhere else. Nobody explains the rules, because there are none worth trusting — just a turn, a tile, and whatever the seed feels like growing today. Version v1.37.0.

Vanilla HTML/CSS/JS. Zero dependencies, no build step, no framework — double-click `index.html` and it runs from `file://`, or host the folder anywhere, itch.io included. A `mods/` folder ships next to the game: drop a subfolder with a `mod.json` inside and it loads on boot, no code required.

## A world that does not explain itself

Every world is seeded and continental: coastlines, climate bands, rivers, named regions, ruins, rifts and lairs scattered across the whole map (not just the spawn corner), plus megastructure ruins of an advanced magic civilization guarded by undead warlocks, undead mages and knightmages — all generated and none of it labeled for your convenience. One terrain function feeds every view through a LOD pyramid — full tiles, sector previews and a fast rough continent layer — so zooming out stays seamless. Rough continent previews stream in circularly around you, nearest sector first, out to 8 sectors (~1 km) by default so streaming stays tight; when someone in the world tells you about a place — a traveler naming the nearest town, an elder pointing at the goal — that sector's rough shape is revealed permanently on your map. Towns, ruins, megastructures and cave mouths show on the rough layer too, and dim rough terrain fills every not-yet-seen tile instead of black voids: unexplored ground reads as shadowed terrain, not a black hole, and both fog depths are adjustable in Settings > Graphics. Unexplored caves stay honestly pitch dark. Anything you have not seen stays exactly as honest as the fog allows.

## Turn-based, streaming, infinite

One move is one turn is one in-world minute; the world acts when you do, chunks stream in a few per turn, far chunks unload from memory, and diagonal steps path and walk everywhere the same way — hold a direction with Instant turn speed and it barely pauses. Dawn breaks at 05:00, sunset lands at 18:00 and the moon waxes and wanes through eight phases, so a new-moon night is far darker than a full-moon one. Swap places with any calm creature instead of shoving past it, and while your arms are free you can wield a weapon in each hand. Animals roam and migrate, entities age and sleep through the night, and sickness is real — festering wounds need medicine, and old things eventually leave a corpse behind. Arrows, food, corpses and materials stack up to 99 in any pack. Cook your meat or gamble with it — and when the dark takes you, the death panel says exactly what killed you. Doors hang closed by default: tap one to swing it open or shut, walking through always shuts it again behind you, and a closed door bars sight. Interact reaches the wall tiles too — drink from an adjacent well, cook raw meat or a corpse over a campfire beside you, and open the campfire's own items panel. Ranged attacks hit anything you aim at — creatures, objects, walls — and whatever stands in the way soaks the shot. Ground, chests and campfires open a take-and-stow items panel; raw food carries its own Cook button. Sleeping runs eight in-game hours turn by turn on a live chip, wakes you the moment anything hurts you or you decide to move, and tucks in every idle beast and wanderer around you. When the game loses focus or the tab hides, rendering drops to a single frame per second to spare the battery.

## Towns, factions, roads

Towns now span four tiers — villages, towns, cities and rare grand cities — grown like a living settlement: winding three-tile roads drift out from the well, houses cluster along the lanes the way a Minecraft village sprawls, spur paths branch off to the inn, temple and shop, and the wall ring simply hugs whatever the roads and buildings grew into, so no two shapes are alike and none of them is a filled circle. Every building stays openable behind a 3x3-or-better interior: villages keep a townsquare, blacksmith, general shop, inn and town hall; towns add a manor, temple, library, prison, barracks, market stalls and a walled middle-class district; cities and grand cities add a castle with king, queen and staff, a magic tower, a school, and four class districts from slums to high town, each with better walls, roads and houses. Gates widen as walls grow and gate towers flank every exit; farmland patchwork rings the walls, orchards grow in rows outside, walled towns keep a graveyard and some a pond, and green yards scatter trees between houses. Guards patrol outer beats on day and night shifts, animals are factionless wanderers (tap them to hunt; wolves only turn on you if they see you make a kill), and nine factions drift between rivalry and alliance based on what you do, not what you click — with default tendencies: bandits, undead, riftspawn and the rust legion start hostile, townfolk and free drifters start friendly, wanderers, beasts and the hollow cult start neutral. Towns grow two ways: immigrants walk in and claim empty beds when beds and food allow it, and settled townsfolk raise children who grow up in town. Merchants sell the only three tools that matter — axe, pickaxe, shovel — plus backpacks for the road, and the goods you sell them turn into coin on their next restock. Sector travel routes chunk by chunk now, refusing sealed or nearly-solid chunks the way it refuses ocean, and reading out danger before you commit. Adventurer bands keep their own schedule — they march for the nearest caves or dungeons by day, dive below to fight and pocket loot, climb out laden, and camp come night. Roleplay mode leans into talk-first runs.

## The deep below

Mountain and rocky ground hides cave mouths, and dungeons (Barrow Deep and friends) mark their own entrances on the surface. Interact on a cave mouth to climb down into a noise-carved cave network — and keep descending: passage-down tiles (Z) lead to depth 2, 3, 4... indefinitely, each level its own stashed map with its own fog, entities and minimap, with tougher mobs and richer dungeon chests the deeper you go. Some cave floors hold lit torches that really cast light; the rest is always dark — bring or build torches and campfires. Passage-up tiles sit exactly under every entrance, and each layer keeps its own chunks, fog, entities, minimap and save data, so you can commute between sun and stone.

## Modes & saves

Easy, Normal, Hard, Nightmare, Roleplay, Random and Custom dials, picked from a near-fullscreen wall of journey cards. Saves are run folders (`saves/slot_N/` holding the save plus that run's chunk cache), 100 slots plus autosave, encrypted by default, exportable as text. Death is a locked panel with per-mode options — no escape hatch unless the mode allows one.

## Settings that respect the player

Graphics holds a real render-distance slider (8-56 tiles) instead of vague presets, plus unexplored-fog and shadowed-tile alpha dials — and a Device performance row that auto-detects your hardware at boot and applies a matching profile (render resolution, render distance, streaming budgets, effect caps), easing itself down further if the device still runs slow or hot. Developer mode is opt-in with a confirmation popup: while it is on, a hidden Advanced tab exposes engine dials that are not meant for gameplay (rough sector radius, chunk keep radius, streaming budgets, world cache), the chat becomes a command console — and achievements, endings and mode unlocks stay disabled in every regular mode for the rest of that run. Custom mode never taints. Turning developer mode off does not un-taint the run.

## Sound

Settings has a dedicated Audio tab for sound effects, music on/off and music volume. All audio is a tiny WebAudio 8-bit synthesizer — no sound files at all. Nine voices: attack, shoot, hurt, death, heal, click, level up, step and UI hover, with positional falloff for world events. On top of that a live composer writes the main-menu and in-game BGM bar by bar in medieval modes (dorian, aeolian, ionian, mixolydian) with drones, bass, melody, harmony and percussion — seeded per section, so it never loops the same way twice. Music toggle and volume live in Settings beside the sound dials, and it all works headless and offline.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows / QEZC | Move (diagonals on QEZC, rebindable) |
| Tap a tile | Attack, talk, loot or auto-walk by context |
| Hold a tile / right click | Inspect panel: portraits, verbs, climb prompts |
| 1-9 | Low-bar shortcuts |
| Sword icon / F | Context action |
| Get / G | Overload pickup |
| Drag / pinch / wheel | Pan and smooth zoom, tiles to sector view |
| R / V / B | Attack, Shoot, Build (pick a tile, walk close, it goes up) |
| Esc | Pause menu: Saves, Help, Feats, Mods, Settings |

Touch is a first-class citizen: real pointer events, hold-to-inspect, pinch zoom, hold-to-repeat actions, no tap-on-down surprises.

## Mods & structure forge

The Mods panel grows a structure forge: paint a block map tile by tile, set where and how often it spawns (wild, coast, forest, snow and more), save it as a local mod or export it as a data script for `mods/<folder>/mod.js`. A starter pack with two example structures ships in `mods/starter/`.

## For agents

Read `AGENTS.md` before touching anything — it holds the house rules. `docs/` holds the architecture map, the gotchas list, content recipes and per-version changelogs.

## Build & tests

`node tests/runner.js` runs the headless suite (987 checks), `node scripts/dev/smoke.js` is the browser check, and `build/build.bat` or `build.sh` zip release and debug packages. Everything ships as plain files because plain files still work.

## Panels that make sense

The side panel is six tabs. Equipment holds Gear and Inventory as vertical sub-tabs, with the two backup weapon slots rendered as side-carry slots on the gear doll itself; Skills holds Use skills and the Learn tree (a compact 3-column grid); Quests is the world map with the objective list on its left — every objective carries a description, tap one and it highlights with a live distance line, the legend folds away, the main quest reveals one stage at a time and both archives start collapsed; Folks splits into vertical tabs (Factions, Companions, Unknown); Others keeps History and World as vertical sub-tabs. Every inventory-style panel shares one compact control row — search, tag chips, sort with an ascending/descending toggle — and pages through long lists with Prev/Next pagination. Errors surface as toasts so a bug never hides.
