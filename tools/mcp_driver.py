"""MCP bridge test driver: connect to the Godot MCP server via stdio and exercise tools."""
import json
import os
import subprocess
import sys
import time

BASE = os.path.abspath(os.path.dirname(__file__))

def run_mcp(args):
    cmd = ["npx", "-y", "@npgamedev/godot-mcp-server@1.1.2"] + args
    proc = subprocess.run(cmd, capture_output=True, text=True, env={
        "GODOT_MCP_CONFIG_VERSION": "1",
        "npm_config_prefer_offline": "true",
        "PATH": os.environ.get("PATH", ""),
    }, timeout=180)
    return proc

def call_tool(method_name, params=None):
    payload = json.dumps({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": "2024-11-05",
            "capabilities": {},
            "clientInfo": {"name": "test", "version": "1.0"},
        },
    }).encode()
    proc = run_mcp([])
    resp = proc.stdout
    if isinstance(resp, str):
        resp = resp.encode()
    if "result" in resp:
        return json.loads(resp)
    if "tools" in resp:
        return resp["tools"]
    return {}

def main():
    print("=== Testing MCP bridge ===")
    init = call_tool("initialize")
    print("Initialize:", json.dumps(init, ensure_ascii=False)[:600])
    tools = call_tool("tools/list")
    print("Tools:", json.dumps(tools, ensure_ascii=False)[:800] if tools else "none")
    groups = call_tool("discover_tools", {"group": "classdb"})
    print("ClassDB group:", json.dumps(groups, ensure_ascii=False)[:400] if groups else "none")
    cls = call_tool("classdb_search", {"query": "CharacterBody2D"})
    print("Search:", json.dumps(cls, ensure_ascii=False)[:400] if cls else "empty")
    print("\n=== DONE ===")

if __name__ == "__main__":
    main()
