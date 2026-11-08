# World Day Zero — Agent Rules

Godot 4.7.x project (`godot` alias on PATH). Use both paths for Godot work: the MCP toolkit
(**Docs/mcp_toolkit.md**) for editor-driven edits/inspection/validation, and files + CLI —
verify either way. Read **Docs/architecture.md** before exploring code, and
**Docs/godot_docs.md** for the CLI. Changelog lives in **Docs/changelog/** — AGENTS.md is
rules only, not a changelog or manual.

## 0. Hard rules
1. **Tabs only** for GDScript indentation. Space indentation is a bug.
2. **Zero comments** — none, anywhere.
3. **Zero ternaries** — `x if c else y` is forbidden. Use `if` / `elif` / `else` blocks on
   separate indented lines. Ternaries inside dict/array literals or call arguments: hoist
   temp vars before the statement.
4. **Preserve the RNG stream.** Refactors must not change how many times `STATE.rng.*` runs
   or in what order. Only the chosen branch of a former ternary may run its side effects.
   Never use `randi()/randf()`/Time in game logic.
5. **Readable dictionaries**: hot/repeated dictionary keys should use `StringName` constants
   (`&"key"`) with typed locals; annotate nullable locals `: Variant`.
6. **Rendering on GPU**: per-frame CPU work must stay logic-only. Prefer RenderingServer /
   MultiMesh / shaders / canvas batching over per-tile CPU draw loops.
7. **Threads**: game logic is main-thread only (determinism). `WorkerThreadPool` is allowed
   for pure, read-only data prep (textures, images) — never for RNG-consuming simulation.
8. **Final debugging is windowed** — no `--headless`. Headless is for fast iteration
   (tests, imports) only.
9. **Bounded commands**: prefer scenes that quit themselves and `--quit-after N` over long
   shell timeouts. A timeout hides stuck loops — keep it small (60-120s windowed, ≤240s
   tests) and never treat it as a wait.
10. Don't repeat a failed identical call — read the error, fix the cause.
11. **Autoload statics go through the class, not the instance.** Static helpers on an
    autoload script are called via its `class_name` (e.g. `WorldStore.gkey(...)`, never
    `WORLD.gkey(...)`) — instance calls warn `STATIC_CALLED_ON_INSTANCE` and dispatch slower.
12. **JS object identity is `is_same()`.** GDScript `==` on Dictionaries is deep-value
    comparison; the JS `a == b` entity check must be ported as `is_same(a, b)`.
13. **Zero GDScript analyzer warnings.** Unused vars/params get underscore prefixes or are
    deleted; shadowed names get renamed (check the WHOLE function — a rename that un-shadows
    can silently rebind later uses of the old name to a base-class member/method). Intended
    integer division gets `@warning_ignore("integer_division")` on the line above. Warnings
	show in the editor debugger, not the runtime console — don't trust a clean headless run
	to prove they're gone.

## 1. Docs map (read before working)
| File | Purpose |
|---|---|
| `Docs/architecture.md` | System map, data model, turn pipeline, conventions. Read this instead of scanning every file. |
| `Docs/godot_docs.md` | Condensed CLI reference + pointers for reading further (`godot -h`, official docs, `--doctool`). |
| `Docs/mcp_toolkit.md` | MCP toolkit: config location, tool groups, doc/fix workflow, driving the bridge directly. |
| `Docs/changelog/*.md` | Changelog entries. **Keep only the latest 3**; move nothing here into AGENTS.md. |
| `CONVERSION.md` | JS→Godot port status and file mapping. |

## 2. Regression policy
- Only the **last 3 changelog entries** are supported.
- Regression tests tied to entries older than that are triaged: promote still-relevant
  checks into a kept module (e.g. `Tests/Smoke.tscn` = core regression) or delete the rest.
- Every test scene self-quits with exit code = failure count.

## 3. CLI quick reference (details: Docs/godot_docs.md)
```bash
godot --headless --path . res://Tests/Smoke.tscn      # core regression
godot --headless --import --path .                    # import + refresh class cache
godot --path . res://Scenes/Main.tscn -- --auto-run --capture=3 --capture-every=60 --capture-dir="C:/tmp/shots"
godot --path . --resolution 1280x720 res://Tests/Profile.tscn -- --profile-frames=400 --profile-turns=50
godot --path . --frame-delay 18 --print-fps res://Tests/Profile.tscn   # 10x CPU throttle
godot --doctool godot_docs_xml                        # dump engine API XML (gitignored) for grep/xmlstarlet lookups
python -I tools/docquery.py <cmd> ...                 # query godot_docs_xml without godot/xmlstarlet (Docs/godot_docs.md)
```
- Test scenes: `Smoke`, `TestTravel`, `TestBgm`, `TestMods`, `TestAdv`, `TestInteract`,
  `LoadAll` (compile check), `Profile`/`TurnMicro` (budgets), `UiTour` (windowed UI walkthrough
  via `-- --tour --tour-dir=<dir>`).
- After adding new scripts/SVGs run the import command (refreshes global class cache).
- Budgets: per-frame `_process` 1-3ms target; memory growth < 256MB per soak.

## 4. Project conventions
- Engine: Godot 4.7.x, GL Compatibility renderer, root node path `"."`, tile 24x24 px, grid `Vector2i`.
- Always `class_name`; `@export` for inspector fields; `load()` over `preload()`.
- Systems are `class_name` static helpers; state lives in autoloads (`STATE`, `WORLD`, `SET`,
  `DATA`, `LOG`, `Ach`, `SFX`, `BGM`, `UI`). `LOG.log_line` (built-in `log` clash).
- Entities are Dictionaries (data-oriented), never Node2D. Chunks mirror the JS layout.
- SVG assets: `res://Assets/icons/{entity,items,object,tiles,ui}/`, white-base `#ffffff`
  (tinting needs a white base). After icon edits: `python -I tools/recolor_svg.py` then import.
- JS source of truth in `javascript-project/` — when porting, the JS file is the spec.
