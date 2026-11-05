# Godot MCP Guide for AI Agents

This guide explains how any AI coding agent (Antigravity, Claude Code, Cursor, Copilot, DeepSeek Harness, local SLMs like Qwen/LFM, etc.) can discover, configure, connect to, and troubleshoot the **Godot MCP Toolkit** in this repository.

---

## 0. Strict Rules for Small Local Models (1.5B–3B SLMs) & DeepSeek Harness

If you are running locally (e.g. `Qwen3.5-2B`, `LFM3-1.7B`, `DeepSeek-R1-Distill`, etc.) inside **DeepSeek Harness** or similar local runners, you **MUST** follow these 5 rules to prevent loops and failures:

### Rule 1: How to Test Godot MCP (One-Command Test)
In DeepSeek Harness, Godot MCP tools (`scene_get_tree`, `project_get_settings`, etc.) are **NOT** automatically injected into your tool list.
- **DO NOT** attempt to make HTTP calls (`web_fetch` or `Invoke-WebRequest`) to port 6550 or port 52590. Godot MCP is a WebSocket (`ws://`), and 52590 is DeepSeek Harness's internal Web GUI.
- **DO NOT** loop or attempt to repeatedly rewrite `.mcp.json`.
- **TO TEST MCP:** Simply execute the automated verification script:
  ```powershell
  powershell -ExecutionPolicy Bypass -File tools/verify_godot_mcp.ps1
  ```
  *(or `python tools/verify_godot_mcp.py`)*. This script checks process status, tests port 6550, validates the token, auto-repairs any corrupted `projects.json`, and outputs the verdict.

### Rule 2: NEVER Launch Godot with `--headless` to "Start the Editor"
- Commands containing `--headless --check-only` (such as syntax checks) **exit immediately (within 1 second)**.
- Running `--headless` also triggers the editor plugin to overwrite `%APPDATA%\godot-mcp-toolkit\projects.json` with a short-lived PID, breaking the live connection!
- **If the Godot editor is not running:** DO NOT try to start it with `--headless`. Simply report to the user:
  > *"Godot editor is not running. Please launch Godot Engine and open the 'world-day-zero' project."*

### Rule 3: File Path Arguments Must NEVER Contain Extra Escaped Quotes
- When calling `read`, `write`, or `edit` tools, provide clean relative or absolute paths without wrapping quotation marks inside the string value.
- ❌ **BROKEN**: `"file_path": "\"C:\\Users\\...\\.mcp.json\""` (causes `ENOENT: no such file or directory, mkdir ...\"C:...`)
- ✅ **CORRECT**: `"file_path": ".mcp.json"` or `"file_path": "Scripts/Main.gd"`

### Rule 4: Checking if Godot is Running
In Windows sandboxed environments, `Get-Process -Name "godot*"` often returns empty because Steam Godot runs as `godot.windows.opt.tools.64` and sandboxes isolate process lists.
- Instead, run `powershell -ExecutionPolicy Bypass -File tools/verify_godot_mcp.ps1`.
- Or check the PID recorded in `%APPDATA%\godot-mcp-toolkit\projects.json`:
  ```powershell
  $p = (Get-Content "$env:APPDATA\godot-mcp-toolkit\projects.json" | ConvertFrom-Json).by_path.'c:/users/ash/documents/_storage/projects/godot/projects/world-day-zero'.pid; if ($p) { Get-Process -Id [int]$p -ErrorAction SilentlyContinue }
  ```

### Rule 5: Repeated Tool Call Prevention
If a tool call (`write`, `edit`, `pwsh`) fails with an error:
- **DO NOT repeat the exact same call with identical arguments.**
- Read the error message carefully. If it mentions `mkdir '...\"...'`, your path has illegal quotes (Rule 3).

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
   - A Node.js stdio MCP server that the AI agent host launches.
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

When starting a session or verifying the connection:

### Primary Method: Automated Check Script
Run:
```powershell
powershell -ExecutionPolicy Bypass -File tools/verify_godot_mcp.ps1
```
This handles process inspection, port verification, token validation, and auto-repair.

### Manual Verification Steps:
1. **Check if Port 6550 is Open**:
   In PowerShell:
   ```powershell
   $t = New-Object System.Net.Sockets.TcpClient; $ar = $t.BeginConnect("127.0.0.1", 6550, $null, $null); if ($ar.AsyncWaitHandle.WaitOne(1000, $false) -and $t.Connected) { Write-Host "MCP Port 6550 is OPEN" } else { Write-Host "MCP Port 6550 is CLOSED" }; $t.Close()
   ```
2. **Verify Registry State**:
   ```powershell
   Get-Content "$env:APPDATA\godot-mcp-toolkit\projects.json"
   ```
   Ensure `pid` and `port` (6550) match the active Godot process.
3. **If MCP Tools Are Injected (Antigravity / Claude Code)**:
   Invoke any safe read tool:
   - `project_get_settings`
   - `scene_get_tree`
   - `editor_get_console`

---

## 4. Known Pitfalls & Troubleshooting (CRITICAL)

### ⚠️ Pitfall 1: Headless Godot CLI Runs Overwrite Registry
**The Problem**:
When executing Godot via command line in headless mode (e.g., `--check-only`, `--headless`, or running tests), the headless process also initializes the plugin and may overwrite `projects.json` with its own short-lived PID or secondary port (`6551`), or delete the active `entries/<hash>.json`. When that headless process exits, subsequent MCP bridge connections fail with `ECONNREFUSED 127.0.0.1:6550`.

**How to Recover**:
Run the self-repair script:
```powershell
powershell -ExecutionPolicy Bypass -File tools/verify_godot_mcp.ps1
```
Or toggle the MCP tab in the bottom dock of the Godot editor off and on.

### ⚠️ Pitfall 2: Syntax Checking vs Starting Godot
The following command is strictly for **GDScript static syntax checking**. It is NOT a background server and must **NEVER** be used to start the Godot editor:

```powershell
# [SYNTAX CHECK ONLY - DO NOT USE TO START GODOT]
& "C:\Program Files (x86)\Steam\steamapps\common\Godot Engine\godot.exe" --headless --path . --check-only -s res://Scripts/Main.gd
```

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
| Verify MCP connection | `powershell -ExecutionPolicy Bypass -File tools/verify_godot_mcp.ps1` | `project_get_settings` |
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
