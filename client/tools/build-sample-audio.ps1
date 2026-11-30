$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$clientRoot = Split-Path $PSScriptRoot -Parent
$edition = Get-Content -LiteralPath (Join-Path $clientRoot 'src/data/edition.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$audioDir = Join-Path $clientRoot 'assets/audio'
$workDir = Join-Path $clientRoot '.audio-build'
New-Item -ItemType Directory -Force -Path $audioDir,$workDir | Out-Null
$speech = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $speech.SelectVoice('Microsoft Heami Desktop')
    $speech.Rate = 0
    foreach ($issue in $edition.issues) {
        $speech.SetOutputToWaveFile((Join-Path $workDir ($issue.id + '.wav')))
        $speech.Speak($issue.title + '. ' + $issue.summary + ' ' + ($issue.paragraphs -join ' '))
        $speech.SetOutputToNull()
    }
} finally { $speech.Dispose() }
python (Join-Path $PSScriptRoot 'package-sample-audio.py')
if ($LASTEXITCODE -ne 0) { throw 'Audio packaging failed' }
