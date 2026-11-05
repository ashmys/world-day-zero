# scripts/verify_godot_mcp.ps1
# Diagnostics and self-repair tool for Godot MCP connection.
# Designed to be safe, reliable, and runnable by any AI agent (SLM, LLM, or user).

[CmdletBinding()]
param(
    [switch]$RepairOnly,
    [int]$Port = 6550
)

$ErrorActionPreference = "Continue"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Godot MCP Connection & Registry Check " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# 1. Process Check
Write-Host "[1/4] Checking Godot Editor Process..." -ForegroundColor Yellow
$godotProcesses = Get-Process | Where-Object { 
    $_.ProcessName -match "godot" -or $_.MainWindowTitle -match "Godot Engine" 
}

$editorProc = $null
if ($godotProcesses) {
    foreach ($p in $godotProcesses) {
        Write-Host "  Found process: PID=$($p.Id), Name=$($p.ProcessName), Title='$($p.MainWindowTitle)'" -ForegroundColor Gray
        if ($p.MainWindowTitle -match "Godot" -or $p.ProcessName -match "tools") {
            $editorProc = $p
        }
    }
    if (-not $editorProc) {
        $editorProc = $godotProcesses[0]
    }
    Write-Host "  -> Selected Editor Process: PID=$($editorProc.Id) ($($editorProc.ProcessName))" -ForegroundColor Green
} else {
    Write-Host "  [WARN] No Godot process detected with active window or matching 'godot'." -ForegroundColor Yellow
}

# 2. Port Check using TcpClient (reliable across all Windows environments & sandboxes)
Write-Host "`n[2/4] Testing TCP Port $Port..." -ForegroundColor Yellow
$portOpen = $false
try {
    $tcpClient = New-Object System.Net.Sockets.TcpClient
    $asyncResult = $tcpClient.BeginConnect("127.0.0.1", $Port, $null, $null)
    $waitSuccess = $asyncResult.AsyncWaitHandle.WaitOne(1000, $false)
    if ($waitSuccess -and $tcpClient.Connected) {
        $portOpen = $true
        $tcpClient.EndConnect($asyncResult)
        Write-Host "  -> Port $Port is OPEN and accepting connections!" -ForegroundColor Green
    } else {
        Write-Host "  -> Port $Port is CLOSED (not listening)." -ForegroundColor Red
    }
    $tcpClient.Close()
} catch {
    Write-Host "  -> Port $Port is CLOSED." -ForegroundColor Red
}

# 3. Registry & Token Verification
Write-Host "`n[3/4] Verifying Registry & Token..." -ForegroundColor Yellow
$appData = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::ApplicationData)
$regPath = Join-Path $appData "godot-mcp-toolkit\projects.json"
$entriesDir = Join-Path $appData "godot-mcp-toolkit\entries"
$projectKey = "c:/users/ash/documents/_storage/projects/godot/projects/world-day-zero"

$tokenValid = $false
$tokenPath = ""
if (Test-Path $regPath) {
    try {
        $regJson = Get-Content $regPath -Raw | ConvertFrom-Json
        $entry = $regJson.by_path.$projectKey
        if ($entry) {
            Write-Host "  Registry PID: $($entry.pid), Port: $($entry.port), GodotVer: $($entry.godot_version)" -ForegroundColor Gray
            $tokenPath = $entry.token_path
            if ($tokenPath -and (Test-Path $tokenPath)) {
                $tokenContent = (Get-Content $tokenPath -Raw).Trim()
                if ($tokenContent.Length -eq 64) {
                    $tokenValid = $true
                    Write-Host "  -> Auth token found and valid ($($tokenContent.Substring(0, 8))...)" -ForegroundColor Green
                } else {
                    Write-Host "  [WARN] Auth token format unexpected length ($($tokenContent.Length))" -ForegroundColor Yellow
                }
            } else {
                Write-Host "  [WARN] Token file missing at: $tokenPath" -ForegroundColor Yellow
            }

            # Check if Registry needs repair (e.g. PID dead or mismatched)
            if ($editorProc -and ($entry.pid -ne $editorProc.Id -or $entry.port -ne $Port)) {
                Write-Host "  [!] Registry entry PID/Port out of sync with running editor. Repairing..." -ForegroundColor Yellow
                $entry.pid = [double]$editorProc.Id
                $entry.port = [double]$Port
                $regJson | ConvertTo-Json -Depth 5 | Set-Content $regPath -Encoding UTF8
                Write-Host "  -> projects.json repaired with active PID $($editorProc.Id) and Port $Port" -ForegroundColor Green
            }
        } else {
            Write-Host "  [WARN] No registry entry for '$projectKey' in projects.json" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "  [ERROR] Reading projects.json: $_" -ForegroundColor Red
    }
} else {
    Write-Host "  [WARN] projects.json does not exist at $regPath" -ForegroundColor Yellow
}

# 4. Status Verdict
Write-Host "`n[4/4] Connection Summary:" -ForegroundColor Yellow
if ($portOpen -and $editorProc) {
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host " [SUCCESS] Godot MCP is RUNNING and READY!" -ForegroundColor Green
    Write-Host "   Editor PID : $($editorProc.Id)" -ForegroundColor Green
    Write-Host "   WebSocket  : ws://127.0.0.1:$Port" -ForegroundColor Green
    Write-Host "==========================================================" -ForegroundColor Green
    exit 0
} elseif (-not $editorProc -and -not $portOpen) {
    Write-Host "==========================================================" -ForegroundColor Red
    Write-Host " [STATUS: GODOT_NOT_RUNNING]" -ForegroundColor Red
    Write-Host " The Godot editor is NOT currently running." -ForegroundColor Red
    Write-Host " ACTION REQUIRED: Open Godot Engine and open this project." -ForegroundColor Yellow
    Write-Host " CRITICAL: DO NOT attempt to run Godot with --headless." -ForegroundColor Yellow
    Write-Host "==========================================================" -ForegroundColor Red
    exit 1
} elseif ($editorProc -and -not $portOpen) {
    Write-Host "==========================================================" -ForegroundColor Yellow
    Write-Host " [STATUS: MCP_PLUGIN_NOT_LISTENING]" -ForegroundColor Yellow
    Write-Host " Godot editor is running (PID $($editorProc.Id)), but port $Port is closed." -ForegroundColor Yellow
    Write-Host " ACTION REQUIRED: In Godot editor, check Project Settings -> Plugins -> godot_mcp_toolkit (Enable it)," -ForegroundColor Yellow
    Write-Host " or switch to the bottom 'MCP' tab in Godot and toggle the server ON." -ForegroundColor Yellow
    Write-Host "==========================================================" -ForegroundColor Yellow
    exit 2
} else {
    Write-Host " [STATUS: PORT_OPEN_UNKNOWN_PROCESS] Port $Port is open." -ForegroundColor Cyan
    exit 0
}
