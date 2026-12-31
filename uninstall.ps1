param(
  [switch]$Purge
)
$ErrorActionPreference = 'SilentlyContinue'
$DataDir = Join-Path $env:USERPROFILE '.kucitcp'
$CfgPath = Join-Path $DataDir 'config.json'

# Stop running KucitCP Node process
if (Test-Path $CfgPath) {
  $cfg = Get-Content $CfgPath | ConvertFrom-Json
  $entry = Join-Path $cfg.root 'server\src\index.js'
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
    Where-Object { $_.CommandLine -like "*$entry*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
}

# Remove shortcuts
$StartupDir = [Environment]::GetFolderPath('Startup')
$DesktopDir = [Environment]::GetFolderPath('Desktop')
$StartMenuDir = Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs'
foreach ($p in @(
  (Join-Path $StartupDir 'KucitCP.lnk'),
  (Join-Path $DesktopDir 'KucitCP.lnk'),
  (Join-Path $StartMenuDir 'KucitCP.lnk')
)) {
  if (Test-Path $p) { Remove-Item $p -Force }
}

# Remove helper scripts (keep profiles.enc & secret unless -Purge is passed)
if ($Purge) {
  if (Test-Path $DataDir) { Remove-Item $DataDir -Recurse -Force }
} else {
  foreach ($f in @('start-hidden.vbs', 'run-server.bat', 'kucitcp.cmd', 'config.json')) {
    $p = Join-Path $DataDir $f
    if (Test-Path $p) { Remove-Item $p -Force }
  }
}

# Remove from User PATH
$UserPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if ($UserPath) {
  $filtered = ($UserPath.Split(';') | Where-Object { $_ -and $_ -ne $DataDir }) -join ';'
  [Environment]::SetEnvironmentVariable('Path', $filtered, 'User')
}

if ($Purge) {
  Write-Host 'OK KucitCP service, shortcuts, and ~/.kucitcp data removed (source files remain safe).' -ForegroundColor Green
} else {
  Write-Host 'OK KucitCP service & shortcuts removed (source files & saved SSH profiles remain safe; use -Purge to delete data).' -ForegroundColor Green
}
