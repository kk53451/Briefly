# Run this interactively in PowerShell. Google sign-in is performed by the user.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot
$python = Join-Path $backendRoot 'venv\Scripts\python.exe'
$whaleCandidates = @(
    (Join-Path $env:ProgramFiles 'Naver\Naver Whale\Application\whale.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Naver\Naver Whale\Application\whale.exe'),
    (Join-Path $env:LOCALAPPDATA 'Naver\Naver Whale\Application\whale.exe')
)
$whale = $whaleCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $whale) { throw 'Naver Whale was not found.' }
if (-not (Test-Path -LiteralPath $python)) { throw "Backend Python was not found: $python" }

# Check both IPv4 and IPv6 listeners before opening our dedicated browser.
$port = 9227
$listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
if ($listeners | Where-Object Port -eq $port) {
    throw "Port $port is already in use. Close the previous NotebookLM login window, then retry."
}

$profile = Join-Path $env:USERPROFILE '.notebooklm\whale-browser'
$arguments = @(
    '--remote-debugging-address=127.0.0.1',
    "--remote-debugging-port=$port",
    ('--user-data-dir="' + $profile + '"'),
    '--no-first-run',
    '--no-default-browser-check',
    '--new-window',
    'https://notebooklm.google.com/'
)

Write-Host 'Opening a dedicated Whale window for NotebookLM.'
Write-Host 'Sign in to Google and reach the NotebookLM notebook list.'
Start-Process -FilePath $whale -ArgumentList $arguments | Out-Null
Read-Host 'When the notebook list is visible, return here and press Enter' | Out-Null

$previousEndpoint = $env:NOTEBOOKLM_HEADLESS_REAUTH_CDP_URL
try {
    # Supported SDK recovery path: only attach to the local browser we opened.
    $env:NOTEBOOKLM_HEADLESS_REAUTH_CDP_URL = "http://127.0.0.1:$port"
    & $python -X utf8 -m notebooklm auth refresh --allow-headless --verify
    if ($LASTEXITCODE -ne 0) {
        throw 'Session recovery failed. Keep the Whale window open and inspect the error above.'
    }

    Push-Location $backendRoot
    try {
        # Pipe source through stdin: Windows PowerShell 5.1 strips nested quotes
        # in native `python -c` arguments, even when PowerShell quotes are valid.
        @'
from app.services.notebooklm_service import check_auth
import sys
ok = check_auth()
print("Briefly authentication:", "OK" if ok else "FAILED")
sys.exit(0 if ok else 1)
'@ | & $python -X utf8 -
        if ($LASTEXITCODE -ne 0) { throw 'Briefly could not access the NotebookLM API.' }
    } finally {
        Pop-Location
    }
} finally {
    $env:NOTEBOOKLM_HEADLESS_REAUTH_CDP_URL = $previousEndpoint
    Write-Host 'Close the dedicated Whale window when finished to end the local debugging session.'
}
