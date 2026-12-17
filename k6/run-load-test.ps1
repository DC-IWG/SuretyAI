# Runs the SuretyAI k6 test from any folder. Loads creds from ..\.env.
# Usage: .\run-load-test.ps1 [smoke|load|stress]
param([string]$Profile = 'load')

$root = Split-Path $PSScriptRoot -Parent
Get-Content (Join-Path $root '.env') | ForEach-Object {
  if ($_ -match '^\s*([^#=\s]+)\s*=\s*(.*)$') { Set-Item -Path "env:$($matches[1])" -Value $matches[2].Trim() }
}
k6 run -e PROFILE=$Profile (Join-Path $PSScriptRoot 'suretyai-load-test.js')
