# scripts/verify_godot_mcp.py
# Cross-platform Python diagnostics & self-repair for Godot MCP connection.
import os
import sys
import json
import socket
import subprocess

def check_port(host="127.0.0.1", port=6550, timeout=1.0):
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False

def check_process():
    # Windows tasklist / PowerShell check
    editor_proc = None
    try:
        output = subprocess.check_output(
            ["powershell", "-NoProfile", "-Command", 
             "Get-Process | Where-Object { $_.ProcessName -match 'godot' -or $_.MainWindowTitle -match 'Godot Engine' } | Select-Object Id, ProcessName, MainWindowTitle | ConvertTo-Json -Compress"],
            stderr=subprocess.DEVNULL,
            text=True
        ).strip()
        if output:
            data = json.loads(output)
            if isinstance(data, dict):
                editor_proc = data
            elif isinstance(data, list) and len(data) > 0:
                editor_proc = data[0]
    except Exception:
        pass
    return editor_proc

def check_registry(editor_pid=None, port=6550):
    appdata = os.environ.get("APPDATA", "")
    if not appdata:
        return None
    reg_path = os.path.join(appdata, "godot-mcp-toolkit", "projects.json")
    if not os.path.exists(reg_path):
        return None
    
    try:
        with open(reg_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        
        project_key = "c:/users/ash/documents/_storage/projects/godot/projects/world-day-zero"
        entry = data.get("by_path", {}).get(project_key)
        
        # Auto-repair if PID/Port mismatch with running editor
        if entry and editor_pid and (entry.get("pid") != editor_pid or entry.get("port") != port):
            entry["pid"] = float(editor_pid)
            entry["port"] = float(port)
            with open(reg_path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
            print(f"[REPAIR] projects.json updated with PID {editor_pid} and Port {port}")
            
        return entry
    except Exception as e:
        print(f"[ERROR] Reading registry: {e}")
        return None

def main():
    print("========================================")
    print(" Godot MCP Connection & Registry Check ")
    print("========================================")
    
    port_open = check_port(port=6550)
    editor = check_process()
    editor_pid = editor.get("Id") if editor else None
    
    reg_entry = check_registry(editor_pid=editor_pid)
    
    print(f"Editor Process : {'PID ' + str(editor_pid) + ' (' + str(editor.get('ProcessName')) + ')' if editor else 'NOT FOUND'}")
    print(f"TCP Port 6550  : {'OPEN (Listening)' if port_open else 'CLOSED'}")
    if reg_entry:
        print(f"Registry Status: PID={reg_entry.get('pid')}, Port={reg_entry.get('port')}")
    
    print("\n---------------- Verdict ----------------")
    if port_open and editor:
        print("[SUCCESS] Godot MCP is RUNNING and READY!")
        print(f"WebSocket URL: ws://127.0.0.1:6550")
        sys.exit(0)
    elif not editor and not port_open:
        print("[STATUS: GODOT_NOT_RUNNING]")
        print("The Godot editor is NOT running.")
        print("ACTION REQUIRED: Please open the Godot editor manually with this project.")
        print("CRITICAL: DO NOT launch Godot with --headless mode.")
        sys.exit(1)
    elif editor and not port_open:
        print("[STATUS: MCP_PLUGIN_NOT_LISTENING]")
        print(f"Godot editor is running (PID {editor_pid}), but MCP WebSocket port 6550 is closed.")
        print("ACTION REQUIRED: In Godot editor, enable 'godot_mcp_toolkit' in Project Settings -> Plugins,")
        print("or toggle the server ON in the bottom 'MCP' dock.")
        sys.exit(2)
    else:
        print(f"[STATUS: PORT_OPEN] Port 6550 is open.")
        sys.exit(0)

if __name__ == "__main__":
    main()
