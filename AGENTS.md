# Godot MCP Guide for AI Agents

Condensed guide for discovering, configuring, connecting to, and troubleshooting the **Godot MCP Toolkit** (Godot 4.x editor plugin + `@npgamedev/godot-mcp-server` bridge) in this repo.

## 0. Small-Local Model Rules (DeepSeek Harness / local SLMs)
MUST follow these 5 rules to avoid loops and failures:

1. **Test MCP** with one command — never HTTP calls to port 6550 or 52590:
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools/verify_godot_mcp.ps1
   ```
   (or `python tools/verify_godot_mcp.py`). It checks process status, port 6550, token, and auto-repairs corrupted `projects.json`.
2. **Never launch Godot with `--headless`** to start the editor. `--headless --check-only` exits in ~1s; `--headless` overwrites `projects.json` with a short-lived PID, breaking live MCP. If the editor isn't running, report: launch Godot Engine and open `world-day-zero` (never `--headless`).
3. **File paths** must be clean relative/absolute paths — never inner escaped quotes:
   ```
   ✅ ".mcp.json" or "Scripts/Main.gd"
   ❌ "\"C:\\...\\.mcp.json\""
   ```
4. **Check the editor** via `tools/verify_godot_mcp.ps1` (PID in `%APPDATA%\godot-mcp-toolkit\projects.json`) or `Get-Process` for `godot.windows.opt.tools.64`.
5. **Prevent repeats**: do not repeat identical tool calls on failure; read the error and fix the path, not the call.

## 1. Architecture
- **Godot Editor Plugin** (`addons/godot_mcp_toolkit`): WebSocket server in the live Godot 4.x editor on `127.0.0.1:6550`; writes PID/port/token to `%APPDATA%\godot-mcp-toolkit\projects.json` (+ `entries/<hash>.json`).
- **MCP Bridge** (`@npgamedev/godot-mcp-server`): Node stdio MCP server that auto-discovers the editor's active port/token; proxies tool calls.

## 2. MCP Configuration (project root `world-day-zero/.mcp.json`)
```json
{
  "mcpServers": {
    "godot-mcp": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "@npgamedev/godot-mcp-server@1.1.2"],
      "env": { "GODOT_MCP_CONFIG_VERSION": "1", "npm_config_prefer_offline": "true" }
    }
  }
}
```
Also supported: per-project override (`GODOT_MCP_PROJECT_PATH`), or the Antigravity/Gemini global config `~/.gemini/config/mcp_config.json`. After editing `.mcp.json`, reconnect (env is read at server start).

## 3. Verification
- **Automated**: `powershell -ExecutionPolicy Bypass -File tools/verify_godot_mcp.ps1`
- **Manual**: open port 6550 via `TcpClient.BeginConnect`; compare registry `pid`/`port`/`godot_version` to the active editor; verify token is 64 chars.

## 4. Known Pitfalls
- **Headless CLI overwrites registry**: never `--headless`/`--check-only` to start Godot; it can reset `projects.json`. Recover with `verify_godot_mcp.ps1` or toggle the MCP tab off/on.
- **Syntax check ≠ start editor**: only `--headless --check-only -s <gdscript>` for GDScript syntax; never use it to launch Godot.
- **Ports**: editor MCP `6550–6560`, runtime/Game `6570–6585`, LSP `6005`.
- **Lazy tools**: if "tool not found", use `call_mcp_tool` with `ServerName: godot-mcp` + `ToolName`, or activate groups via `discover_tools`.

## 5. Tool Usage Reference
| Task | Preferred Tool | Fallback |
|---|---|---|
| Verify MCP | `verify_godot_mcp.ps1` | `project_get_settings` |
| Scene hierarchy | `scene_get_tree` | read `.tscn` |
| Scene nodes/props | `node_get_property`, `node_get_property_list` | read `.tscn` |
| Open scene | `scene_open(res://...)` | - |
| Edit script | `script_edit` / `script_write` | `edit_file` / `write_file` |
| GDScript check/syntax | `script_check` | Godot CLI `--check-only` |
| Execute GDScript | `execute_code` | - |
| Console logs | `editor_get_console(source:"buffer")` | godot.log |
| Start game | `game_start` | `& $godot --scene res://Scenes/Main.tscn` |
| Stop game | `game_stop` | kill process |

## 6. Project Conventions & Coding Standards
- Engine: Godot 4.7.x (GL Compatibility); GDScript; root node path `"."`; children relative.
- Script conventions: always add `class_name`, use `@export` for inspector visibility, `load()` over `preload()` for PackedScenes; prefer `script_edit` for surgical edits.
- SVG assets at `res://Assets/icons/{entity,items,object,tiles,ui}/`; loaded via `load("res://Assets/icons/" + rel_path)`.
- Coordinate system: tile `24x24` px; grid positions `Vector2i`.

## 7. Testing Context
When debugging locally, always use `tools/verify_godot_mcp.ps1` (never HTTP to port 6550/52590, never rewrite `.mcp.json` loop) as the single source of truth.
