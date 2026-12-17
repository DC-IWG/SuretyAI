# Opens the SuretyAI plan in the JMeter GUI with live graphs. Loads creds from ..\.env.
# Press the green Start button in JMeter to run. Usage: .\open-in-jmeter-gui.ps1 [-Users 20] [-Duration 300] [-Ramp 60]
param([int]$Users = 20, [int]$Duration = 300, [int]$Ramp = 60)
$root = Split-Path $PSScriptRoot -Parent
$e = @{}
Get-Content (Join-Path $root '.env') | ForEach-Object {
  if ($_ -match '^\s*([^#=\s]+)\s*=\s*(.*)$') { $e[$matches[1]] = $matches[2].Trim().Trim('"') }
}
$jm = if ($env:JMETER_HOME) { $env:JMETER_HOME } else { 'C:\Tools\apache-jmeter-5.6.3' }
$h = ([uri]$e['SURETY_STAGING_URL']).Host
Start-Process "$jm\bin\jmeter.bat" -WorkingDirectory "$jm\bin" -ArgumentList @(
  '-t', "`"$(Join-Path $PSScriptRoot 'SuretyAI_Load_Test_GUI.jmx')`"",
  "-Jhost=$h", "-Jemail=$($e['SURETY_STAGING_EMAIL'])", "-Jpassword=$($e['SURETY_STAGING_PASSWORD'])",
  "-Jusers=$Users", "-Jduration=$Duration", "-Jramp=$Ramp")
