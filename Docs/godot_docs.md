# Godot CLI & Engine Quick Reference (world-day-zero)

Condensed, project-verified notes for Godot 4.7.x. The `godot` alias is on PATH.
This is the short version — for anything deeper see "Reading further" below.

## Read further
- `godot -h` — full, authoritative flag list for the installed build (start here).
- `godot --version` — exact engine version.
- Official manual: https://docs.godotengine.org/en/stable/ (GDScript, RenderingServer, threads, import pipeline).
- `godot --doctool <path>` — dump the full engine API reference as XML from the installed binary.
- `godot --dump-extension-api` — JSON API dump (useful for tooling/IDE completions).

## Run modes (bounded — never let a command hang)
| Command | Use |
|---|---|
| `godot --path .` | Run main scene (opens window). Bound it: harnesses that quit themselves, or `--quit-after N`. |
| `godot --headless --path . res://Tests/<X>.tscn` | CI-style test run; every Tests/* scene quits itself with exit code = failures. |
| `godot --path . res://Tests/<X>.tscn` | Windowed run of a test scene — use this for FINAL debugging (no `--headless`). |
| `godot --headless --import --path .` | Import/reimport assets, refresh global class cache, quit. Run after adding new files/SVGs. |
| `godot --headless --path . -s res://tool.gd` | Standalone script (must extend `SceneTree`/`MainLoop`); NO autoloads available. |
| `godot -v <run>` | Verbose — use when debugging startup/import problems. |

## Anti-hang rules
- Prefer scenes that quit themselves (`get_tree().quit(failures)`) over wall-clock timeouts.
- Use `--quit-after <frames>` for runs without a quit path; keep shell `timeout` small (60-120s for windowed captures, 240s max for tests) — a timeout is not a wait mechanism, it hides stuck loops.
- Never launch `-e` (editor) or `-p` (project manager) from automation: they run forever.

## Measurement / throttle flags
| Flag | Effect |
|---|---|
| `--frame-delay <ms>` | Simulates slow CPU (10x throttle ≈ 18ms). |
| `--max-fps <fps>` / `--print-fps` | FPS cap / live FPS log. |
| `--fixed-fps <fps>` | Constant delta; forced by `--write-movie`. |
| `--write-movie out.png` | PNG frame sequence (also `--quit-after N`). |
| `--resolution WxH`, `-w`, `-f`, `--position X,Y` | Window control. |
| `--profiling`, `--gpu-profile`, `--benchmark` | Engine profilers. |

## User args
Everything after `--` reaches `OS.get_cmdline_user_args()`. Project harnesses use:
`--capture=N --capture-every=M --capture-dir=<dir> --auto-run` (screenshots via Main.gd),
`--profile-frames=N --profile-turns=N` (Tests/Profile), `--profile-turns=N` (Tests/TurnMicro).

## Dumped API XML (grep/xmlstarlet lookups)
`godot --doctool godot_docs_xml` regenerates `godot_docs_xml/` (gitignored, ~1000 class XMLs).
The schema is `<class name="X" inherits="Y">` with `<brief_description>`, `<methods>`,
`<members>`, `<signals>`, `<constants>`, plus `<annotation>` entries in `@GDScript.xml`.
`--gdscript-docs` needs the `res://` path form (`--doctool <out> --gdscript-docs res://Scripts`);
a bare relative path crashes 4.7.2-steam. It dumps one XML per script class (structure only in
this zero-comment project).
Query patterns:
```bash
grep -rn "method name=\"queue_free\"" godot_docs_xml/                     # find a method
python -I tools/docquery.py method CharacterBody2D move_and_slide          # project helper
python -I tools/docquery.py enum INLINE_ALIGNMENT                          # enums live in @GlobalScope.xml
MSYS_NO_PATHCONV=1 xmlstarlet sel -t -v "/class/@inherits" godot_docs_xml/doc/classes/CharacterBody2D.xml
find godot_docs_xml -iname "*button*.xml"                                 # class by name
```
xmlstarlet is installed (choco) as **`xml.exe`**; in Git Bash every XPath starting with `/`
needs the `MSYS_NO_PATHCONV=1` prefix or it is rewritten to `C:/Program Files/Git/...`.
`tools/docquery.py` subcommands: brief, inherits, methods, method, signals, members,
constants, enum, find, search, subclasses.
Note: the dump's `<description>` bodies are empty in Steam builds — for prose use the
official docs or MCP `lsp_hover` (see `mcp_toolkit.md`). Signals appear only in the class
that declares them (`pressed`/`toggled` are BaseButton's, not Button's). GDScript analyzer
warnings (`STATIC_CALLED_ON_INSTANCE`, …) are editor-side only — they never appear in
runtime/headless console output; audit with MCP `lsp_project_diagnostics`.

## Engine conventions enforced in this project
- Indentation: TABS ONLY (Godot default; space-indented GDScript is a bug).
- Rendering: prefer RenderingServer/GPU-batched paths (MultiMesh, shaders, canvas item batching); CPU per-frame work stays logic-only.
- Dictionary hot keys: prefer `StringName` (`&"key"`) constants + typed locals for readable, faster repeated lookups.
- Threads: game logic (RNG stream) stays on the main thread; only pure read-only work (e.g. texture/image prep) may use `WorkerThreadPool`.
