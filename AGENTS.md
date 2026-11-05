# Godot MCP Guide for AI Agents

This guide explains how any AI coding agent (Antigravity, Claude Code, Cursor, Copilot, etc.) can discover, configure, connect to, and troubleshoot the **Godot MCP Toolkit** in this repository.

---

## 1. Quick Architecture Overview

The Godot MCP integration consists of two components:

1. **Godot Editor Plugin (`addons/godot_mcp_toolkit`)**:
   - Runs a local WebSocket server inside the live Godot 4.x editor.
   - Listens on `127.0.0.1:6550` (scans range `6550`–`6560` if 6550 is busy).
   - Writes connection metadata (PID, port, auth token path) to a central registry:
     - **Windows**: `%APPDATA%\godot-mcp-toolkit\projects.json` and `%APPDATA%\godot-mcp-toolkit\entries\<project_hash>.json`
     - **Linux/macOS**: `~/.config/godot-mcp-toolkit/projects.json`
2. **MCP Bridge (`@npgamedev/godot-mcp-server`)**:
   - A Node.js stdio MCP server that the AI agent launches.
   - Auto-discovers the editor's active port and auth token from `projects.json` by matching the current working directory.
   - Proxies tool calls between the AI agent and the live Godot editor.

---

## 2. Agent MCP Configuration

### Option A: Per-Project Configuration (`.mcp.json`)
Placed at the project root (`world-day-zero/.mcp.json`):

```json
{
  "mcpServers": {
    "godot-mcp": {
      "command": "cmd",
      "args": ["/c", "npx", "-y", "@npgamedev/godot-mcp-server@1.1.2"],
      "env": {
        "GODOT_MCP_CONFIG_VERSION": "1",
        "npm_config_prefer_offline": "true"
      }
    }
  }
}
```

*(On macOS / Linux, use `"command": "npx"` with `"args": ["-y", "@npgamedev/godot-mcp-server@1.1.2"]`)*

### Option B: Antigravity / Gemini CLI Global Config
Location: `~/.gemini/config/mcp_config.json`:

```json
{
  "mcpServers": {
    "godot-mcp": {
      "command": "cmd",
      "args": [
        "/c",
        "npx",
        "-y",
        "@npgamedev/godot-mcp-server@1.1.2"
      ],
      "env": {
        "GODOT_MCP_CONFIG_VERSION": "1",
        "npm_config_prefer_offline": "true"
      }
    }
  }
}
```

### Option C: Explicit Project Path Override
If an agent starts in a different working directory or a subfolder, set `GODOT_MCP_PROJECT_PATH` in the environment block:

```json
"env": {
  "GODOT_MCP_PROJECT_PATH": "c:/users/ash/documents/_storage/projects/godot/projects/world-day-zero"
}
```
*(Always use lowercase forward slashes for the path in config / registry matching).*

---

## 3. Diagnostic & Connection Verification

When starting a session, verify the connection before attempting MCP calls:

### Step 1: Check if the Godot Editor is Running
In PowerShell:
```powershell
Get-Process -Name "godot*" -ErrorAction SilentlyContinue | Select-Object Id, ProcessName, MainWindowTitle
```
The live Godot editor should be running with the project open.

### Step 2: Verify Registry State
Check `%APPDATA%\godot-mcp-toolkit\projects.json`:
```powershell
Get-Content "$env:APPDATA\godot-mcp-toolkit\projects.json"
```
Ensure the entry for this project has:
- A non-null `pid` matching the live editor process.
- `port` set to `6550` (or `6550.0`).
- Valid `token_path`.

### Step 3: Test MCP Connection
Invoke any safe read tool via MCP:
- `project_get_settings`
- `scene_get_tree`
- `editor_get_console`

---

## 4. Known Pitfalls & Troubleshooting (CRITICAL)

### ⚠️ Pitfall 1: Headless Godot CLI Runs Overwrite Registry
**The Problem**:
When executing Godot via command line in headless mode (e.g., `--check-only`, `--headless`, or running tests), the headless process also initializes the plugin and may overwrite `projects.json` with its own short-lived PID or secondary port (`6551`), or delete the active `entries/<hash>.json`. When that headless process exits, subsequent MCP bridge connections fail with `ECONNREFUSED 127.0.0.1:6550`.

**How to Recover**:
1. Check the live editor's PID (`Get-Process godot*`).
2. Repair `%APPDATA%\godot-mcp-toolkit\projects.json` and `%APPDATA%\godot-mcp-toolkit\entries\51611c3eedd9.json`:
   ```powershell
   # Quick PowerShell repair script:
   $editorPid = (Get-Process -Name "godot*" | Where-Object { $_.MainWindowTitle -ne "" } | Select-Object -First 1).Id
   $regPath = "$env:APPDATA\godot-mcp-toolkit\projects.json"
   if (Test-Path $regPath) {
       $json = Get-Content $regPath | ConvertFrom-Json
       $key = "c:/users/ash/documents/_storage/projects/godot/projects/world-day-zero"
       if ($json.by_path.$key) {
           $json.by_path.$key.port = 6550.0
           $json.by_path.$key.pid = [double]$editorPid
           $json | ConvertTo-Json -Depth 5 | Set-Content $regPath
       }
   }
   ```
3. Alternatively: In the Godot editor, switch to the **MCP** tab in the bottom dock and toggle it off/on, or restart the editor.

### ⚠️ Pitfall 2: Windows PowerShell Quoting for Godot CLI
Godot's executable on Windows is commonly installed under Program Files with spaces and parentheses:
`C:\Program Files (x86)\Steam\steamapps\common\Godot Engine\godot.exe`

- **Correct PowerShell execution**:
  ```powershell
  & "C:\Program Files (x86)\Steam\steamapps\common\Godot Engine\godot.exe" --headless --path . --check-only -s res://Scripts/Main.gd
  ```
- **Do NOT** run bare `cmd.exe /c "\"C:\Program Files (x86)...\""` inside PowerShell without proper escaping, as PowerShell interprets `(x86)` as a subexpression and aborts with `The term 'x86' is not recognized`.

### ⚠️ Pitfall 3: Port Ranges
- **Editor MCP WebSocket**: `6550`–`6560` (Default: `6550`).
- **Runtime/Game WebSocket**: `6570`–`6585` (Only active when the game is launched with `game_start` or F5).
- **LSP Port**: `6005`.

### ⚠️ Pitfall 4: Lazy vs Eager MCP Tools
In Antigravity / Gemini environments, `godot-mcp` tools may be registered as lazy-loaded tools.
If direct tool calls fail with "tool not found", use `call_mcp_tool`:
```json
{
  "ServerName": "godot-mcp",
  "ToolName": "scene_get_tree",
  "Arguments": {}
}
```

---

## 5. Tool Usage Reference for Agents

| Task | Preferred MCP Tool | Fallback / Alternative |
|---|---|---|
| Inspect scene hierarchy | `scene_get_tree` | Read `.tscn` file directly |
| Inspect scene nodes & properties | `node_get_property`, `node_get_property_list` | Inspect `.tscn` |
| Open a scene in editor | `scene_open(path: "res://...")` | - |
| Save current scene in editor | `editor_save_scene` | - |
| Read script with analysis | `script_read(path: "res://...")` | `read_file` |
| Check GDScript syntax | `script_check(path: "res://...")` | Godot CLI: `& $godot --headless --path . --check-only -s res://...` |
| Edit script | `script_edit` / `script_write` | `edit_file` / `write_file` |
| Execute GDScript in editor context | `execute_code(code: "...")` | - |
| Read editor logs / errors | `editor_get_console(source: "buffer")` | `%APPDATA%\Godot\app_userdata\World Day Zero\logs\godot.log` |
| Start game instance | `game_start` | CLI: `& $godot --scene res://Scenes/Main.tscn` |
| Stop running game | `game_stop` | Kill process |
| Take runtime screenshot | `runtime_screenshot` | - |

---

## 6. Project Conventions & Coding Standards

- **Engine Version**: Godot 4.7.x (GL Compatibility renderer).
- **Language**: GDScript.
- **Inheritance vs Class Names**:
  - Inheriting base entities should use string paths: `extends "res://Scripts/Entities/Entity.gd"`.
  - For static factory methods (`create_goblin()`, etc.), instantiate using `load("res://...").new()`, not direct class name self-references.
  - In `Main.gd` or managers, use preloaded script consts (`const MobScript = preload(...)`) rather than typed node exports to avoid cyclic preload issues.
- **SVG Assets**:
  - Located at `res://Assets/icons/{entity,items,object,tiles,ui}/`.
  - Loaded dynamically via `load("res://Assets/icons/" + rel_path)`.
- **Coordinate System**:
  - Tile size: `24x24` pixels.
  - Grid positions are `Vector2i`.
