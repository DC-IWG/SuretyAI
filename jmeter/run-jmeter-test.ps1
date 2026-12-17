# Runs the SuretyAI JMeter plan (staging, read-only). Loads creds from ..\.env.
# Usage: .\run-jmeter-test.ps1 [-Users 5] [-Duration 60] [-Ramp 15]
param([int]$Users = 5, [int]$Duration = 60, [int]$Ramp = 15)
$root = Split-Path $PSScriptRoot -Parent
$e = @{}
Get-Content (Join-Path $root '.env') | ForEach-Object {
  if ($_ -match '^\s*([^#=\s]+)\s*=\s*(.*)$') { $e[$matches[1]] = $matches[2].Trim().Trim('"') }
}
$h = ([uri]$e['SURETY_STAGING_URL']).Host
$out = Join-Path $PSScriptRoot ("results_" + (Get-Date -Format 'yyyyMMdd_HHmmss'))
New-Item -ItemType Directory $out | Out-Null
& "$env:JMETER_HOME\bin\jmeter.bat" -n -t (Join-Path $PSScriptRoot 'SuretyAI_Load_Test.jmx') `
  "-Jhost=$h" "-Jemail=$($e['SURETY_STAGING_EMAIL'])" "-Jpassword=$($e['SURETY_STAGING_PASSWORD'])" `
  "-Jusers=$Users" "-Jduration=$Duration" "-Jramp=$Ramp" `
  -l "$out\results.jtl" -e -o "$out\report"
