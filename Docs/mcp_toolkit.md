# Godot MCP Toolkit (world-day-zero)

Agent-facing reference for driving Godot through the MCP toolkit (`addons/godot_mcp_toolkit/`
+ npm bridge `@npgamedev/godot-mcp-server`, pinned 1.1.2). Use it alongside the CLI path —
edits/inspection through MCP, everything else through files and `godot` commands.

## Stack
```
agent (ZCode) ──stdio──> npx bridge ──ws──> editor plugin (MCP dock)
```
- Editor plugin: WebSocket server on `127.0.0.1:6550` (scans 6550-6560); log line
  `[MCPServer] listening on ...`. Session token in `user://addons/godot_mcp_toolkit/`.
- Runtime server: a running game opens `6570-6585` (`MCPRuntimeServer`, also up in headless runs).
- The bridge authenticates automatically when launched from the project root.

## Configuration
- Server is registered in **`.zcode/config.json` → `mcp.servers`** (stdio, `cmd /c npx`).
  The root `.mcp.json` written by the addon's "Write .mcp.json" is a Claude-Code convention —
  this harness does **not** read it.
- MCP tools attach to a session only at session start; after config edits, restart the
  session (Settings → MCP shows connection status).
- Group tools are NOT in the eager tool list. Per connection: call
  `discover_tools({request: "<group>"})` first (accepts one name or array); add
  `include_schemas: true` to get parameter schemas in the response. Activation does not
  persist across bridge connections.

## Doc / fix workflow (verified)
| Task | Tools |
|---|---|
| Inspect a class | `classdb_get_info` (group `classdb`) — live ClassDB, inheritance chain, paged sections; includes project `class_name` scripts (`classdb_search` finds both native + user classes) |
| Warnings in one file | `lsp_diagnostics` / `script_check` |
| Whole-project audit | `lsp_project_diagnostics` (`include_warnings: true`) — 54 files ≈ 40 s; the zero-warning-rule audit |
| Symbol map of a file | `lsp_symbols` — structured tree, cheaper than reading source |
| Prose docs for a symbol | `lsp_hover` — returns full descriptions; the engine XML dump from the Steam build has **empty `<description>` bodies**, so this is the local prose source |
| Edit a script | `script_edit` (exact old/new spans, optional `edits` array) — returns inline `valid` + diagnostics, keeps editor undo/reindex |
| Editor vs runtime errors | `editor_get_console` for editor-side; `debugger_get_log` for game output incl. post-crash cache |

## Driving the bridge without attached tools
When the harness has not attached `mcp__godot-mcp-toolkit__*` tools, the bridge still works:
spawn `npx -y @npgamedev/godot-mcp-server@1.1.2` (env `GODOT_MCP_CONFIG_VERSION=1`,
`npm_config_prefer_offline=true`), write JSON-RPC lines to stdin —
`initialize` → `notifications/initialized` → `tools/call` — and read stdout (skip non-JSON
log lines). Shell pipes close stdin too early for tool calls; a small Python driver with
`subprocess` holds the connection open reliably. Group tools need their `discover_tools`
call inside the same connection.

## Notes
- The addon folder contains **no XML** — its docs are Markdown (`docs/`, `CompanionSkills/`).
  Engine API XML lives in `godot_docs_xml/` (see `godot_docs.md` for query patterns).
- `CompanionSkills/godot-mcp-toolkit/SKILL.md` ships tool-selection and batching patterns.
- Read-only mode: dock toggle or `GODOT_MCP_READ_ONLY=1` in the server env block.
- Mutating tools carry `destructiveHint`; `script_edit`/`scene_*` keep editor undo entries.
