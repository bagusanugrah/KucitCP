<#
.SYNOPSIS
  KucitCP One-Shot Persistent Installer for Windows
  Auto-installs Node.js 22 LTS (if missing), installs deps, builds UI,
  runs hidden in background on login (zero black console window),
  creates Desktop/Start Menu shortcuts with Kucit icon, and opens browser.
#>
param(
  [int]$Port = $(if ($env:KUCITCP_PORT) { [int]$env:KUCITCP_PORT } else { 47831 }),
  [string]$HostAddr = $(if ($env:KUCITCP_HOST) { $env:KUCITCP_HOST } else { '127.0.0.1' })
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $env:USERPROFILE '.kucitcp'
$LogFile = Join-Path $DataDir 'kucitcp.log'
$VbsLauncher = Join-Path $DataDir 'start-hidden.vbs'
$RunnerBat = Join-Path $DataDir 'run-server.bat'
$CtlCmd = Join-Path $DataDir 'kucitcp.cmd'
$IconFile = Join-Path $ScriptDir 'client\public\favicon.ico'
$Url = "http://${HostAddr}:${Port}"

Write-Host ''
Write-Host '  ================================================' -ForegroundColor DarkYellow
Write-Host '         KucitCP — Windows One-Shot Installer     ' -ForegroundColor Yellow
Write-Host '  ================================================' -ForegroundColor DarkYellow
Write-Host ''

function Refresh-EnvPath {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$machine;$user"
}

function Get-NodeMajor {
  try {
    $ver = & node -p "process.versions.node.split('.')[0]" 2>$null
    return [int]($ver.Trim())
  } catch {
    return 0
  }
}

function Install-NodeIfNeeded {
  Refresh-EnvPath
  $hasNode = (Get-Command node -ErrorAction SilentlyContinue) -and (Get-Command npm -ErrorAction SilentlyContinue)
  if ($hasNode -and (Get-NodeMajor) -ge 18) {
    return
  }

  Write-Host '-> Node.js >= 18 not found. Installing Node.js 22 LTS automatically...' -ForegroundColor Cyan

  if (Get-Command winget -ErrorAction SilentlyContinue) {
    Write-Host '-> Installing Node.js LTS via winget...' -ForegroundColor Cyan
    & winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
    Refresh-EnvPath
  }

  $hasNode = (Get-Command node -ErrorAction SilentlyContinue) -and (Get-Command npm -ErrorAction SilentlyContinue)
  if (-not ($hasNode -and (Get-NodeMajor) -ge 18)) {
    Write-Host '-> Downloading official Node.js 22 LTS installer (.msi)...' -ForegroundColor Cyan
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
    $index = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -TimeoutSec 30
    $lts = $index | Where-Object { $_.lts -and $_.version -like 'v22.*' } | Select-Object -First 1
    if (-not $lts) { throw 'Failed to locate Node.js 22 LTS version from nodejs.org' }
    $msiName = "node-$($lts.version)-$arch.msi"
    $msiPath = Join-Path $env:TEMP $msiName
    Invoke-WebRequest -Uri "https://nodejs.org/dist/$($lts.version)/$msiName" -OutFile $msiPath -UseBasicParsing
    Write-Host "-> Installing $msiName (silent)..." -ForegroundColor Cyan
    $proc = Start-Process msiexec.exe -ArgumentList "/i `"$msiPath`" /qn /norestart" -Wait -PassThru
    Remove-Item $msiPath -Force -ErrorAction SilentlyContinue
    if ($proc.ExitCode -ne 0) {
      throw "Node.js MSI installation failed (exit code $($proc.ExitCode)). Please install manually from https://nodejs.org"
    }
    Refresh-EnvPath
  }

  if (-not ((Get-Command node -ErrorAction SilentlyContinue) -and (Get-NodeMajor) -ge 18)) {
    throw 'Node.js >= 18 is still not detected. Close this window, re-run install.bat, or install Node.js from https://nodejs.org.'
  }
}

# 1. Ensure Node.js >= 18 & npm
Install-NodeIfNeeded
$NodeBin = (Get-Command node).Source
$NodeVer = & $NodeBin -v
Write-Host "OK Node.js $NodeVer detected ($NodeBin)" -ForegroundColor Green

# 2. Prepare data dir
if (-not (Test-Path $DataDir)) {
  New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
}

# Save config JSON
@{
  port = $Port
  host = $HostAddr
  root = $ScriptDir
  nodeBin = $NodeBin
  dataDir = $DataDir
} | ConvertTo-Json | Set-Content -Path (Join-Path $DataDir 'config.json') -Encoding UTF8

# 3. Install dependencies & build frontend
Write-Host '-> Installing backend dependencies (server)...' -ForegroundColor Cyan
& npm --prefix (Join-Path $ScriptDir 'server') install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Failed to install server dependencies' }

Write-Host '-> Installing frontend dependencies (client)...' -ForegroundColor Cyan
& npm --prefix (Join-Path $ScriptDir 'client') install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'Failed to install client dependencies' }

Write-Host '-> Building React + Tailwind CSS frontend...' -ForegroundColor Cyan
& npm --prefix (Join-Path $ScriptDir 'client') run build
if ($LASTEXITCODE -ne 0) { throw 'Failed to build React frontend' }

# 4. Write hidden background launcher (run-server.bat + start-hidden.vbs)
$ServerEntry = Join-Path $ScriptDir 'server\src\index.js'
$RunnerContent = @"
@echo off
set "KUCITCP_PORT=$Port"
set "KUCITCP_HOST=$HostAddr"
set "KUCITCP_DATA_DIR=$DataDir"
cd /d "$ScriptDir\server"
"$NodeBin" "$ServerEntry" >> "$LogFile" 2>&1
"@
Set-Content -Path $RunnerBat -Value $RunnerContent -Encoding ASCII

$VbsContent = @"
Set WshShell = CreateObject("WScript.Shell")
WshShell.Run """$RunnerBat""", 0, False
"@
Set-Content -Path $VbsLauncher -Value $VbsContent -Encoding ASCII

# 5. Write CLI wrapper: kucitcp.cmd
$CtlContent = @"
@echo off
setlocal
set "DATA_DIR=%USERPROFILE%\.kucitcp"
set "URL=$Url"
set "CMD=%~1"
if "%CMD%"=="" set "CMD=open"

if /I "%CMD%"=="open" (
  start "" "%URL%"
  goto :eof
)
if /I "%CMD%"=="start" (
  wscript.exe "%DATA_DIR%\start-hidden.vbs"
  echo KucitCP started at %URL%
  goto :eof
)
if /I "%CMD%"=="stop" (
  powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { `$_.CommandLine -like '*kucit-cp*server*index.js*' -or `$_.CommandLine -like '*server\src\index.js*' } | ForEach-Object { Stop-Process -Id `$_.ProcessId -Force }"
  echo KucitCP stopped.
  goto :eof
)
if /I "%CMD%"=="restart" (
  call "%~f0" stop
  timeout /t 1 /nobreak >nul
  call "%~f0" start
  goto :eof
)
if /I "%CMD%"=="status" (
  powershell -NoProfile -Command "try { `$r = Invoke-RestMethod '%URL%/api/health' -TimeoutSec 3; Write-Host ('ACTIVE: ' + (`$r | ConvertTo-Json -Compress)) -ForegroundColor Green } catch { Write-Host 'STOPPED' -ForegroundColor Red }"
  goto :eof
)
if /I "%CMD%"=="logs" (
  powershell -NoProfile -Command "Get-Content '%DATA_DIR%\kucitcp.log' -Tail 80 -Wait"
  goto :eof
)
if /I "%CMD%"=="url" (
  echo %URL%
  goto :eof
)
if /I "%CMD%"=="uninstall" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "$ScriptDir\uninstall.ps1"
  goto :eof
)
echo Usage: kucitcp {open^|start^|stop^|restart^|status^|logs^|url^|uninstall}
"@
Set-Content -Path $CtlCmd -Value $CtlContent -Encoding ASCII

# Add %USERPROFILE%\.kucitcp to User PATH if missing
$UserPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if (-not $UserPath) { $UserPath = '' }
if ($UserPath.Split(';') -notcontains $DataDir) {
  $NewPath = if ($UserPath) { "$UserPath;$DataDir" } else { $DataDir }
  [Environment]::SetEnvironmentVariable('Path', $NewPath, 'User')
  $env:Path = "$env:Path;$DataDir"
  Write-Host "OK Added to User PATH: $DataDir" -ForegroundColor Green
}

# 6. Create Startup, Desktop, and Start Menu shortcuts (with Kucit icon!)
$WshShell = New-Object -ComObject WScript.Shell
$StartupDir = [Environment]::GetFolderPath('Startup')
$DesktopDir = [Environment]::GetFolderPath('Desktop')
$StartMenuDir = Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs'

$StartupLink = $WshShell.CreateShortcut((Join-Path $StartupDir 'KucitCP.lnk'))
$StartupLink.TargetPath = 'wscript.exe'
$StartupLink.Arguments = "`"$VbsLauncher`""
$StartupLink.WorkingDirectory = $DataDir
if (Test-Path $IconFile) { $StartupLink.IconLocation = $IconFile }
$StartupLink.Description = 'KucitCP Auto-Start Background Service'
$StartupLink.Save()

foreach ($Dir in @($DesktopDir, $StartMenuDir)) {
  if (Test-Path $Dir) {
    $Lnk = $WshShell.CreateShortcut((Join-Path $Dir 'KucitCP.lnk'))
    $Lnk.TargetPath = $Url
    if (Test-Path $IconFile) { $Lnk.IconLocation = $IconFile }
    $Lnk.Description = 'Open KucitCP Control Panel'
    $Lnk.Save()
  }
}
Write-Host 'OK Startup, Desktop & Start Menu shortcuts created!' -ForegroundColor Green

# 7. Stop old instance (if any) and launch hidden background server now
Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like "*$ServerEntry*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

Start-Sleep -Milliseconds 500
Start-Process -FilePath 'wscript.exe' -ArgumentList "`"$VbsLauncher`"" -WindowStyle Hidden

# 8. Wait for health check & auto-open browser
Write-Host "-> Verifying server at $Url ..." -ForegroundColor Cyan
$Ready = $false
for ($i = 0; $i -lt 20; $i++) {
  try {
    $res = Invoke-RestMethod -Uri "$Url/api/health" -TimeoutSec 2
    if ($res.ok) { $Ready = $true; break }
  } catch {}
  Start-Sleep -Seconds 1
}

if ($Ready) {
  Write-Host ''
  Write-Host '  KucitCP INSTALLED & ACTIVE!' -ForegroundColor Green
  Write-Host '  ------------------------------------------------' -ForegroundColor DarkGray
  Write-Host "  Browser URL : $Url" -ForegroundColor White
  Write-Host '  CLI Command : kucitcp {open|status|restart|stop|logs|uninstall}' -ForegroundColor White
  Write-Host "  Local Data  : $DataDir" -ForegroundColor White
  Write-Host '  Auto-Start  : Enabled on Windows login (hidden)' -ForegroundColor White
  Write-Host '  ------------------------------------------------' -ForegroundColor DarkGray
  Write-Host '  KucitCP now runs automatically in the background!' -ForegroundColor Green
  Write-Host ''
  Start-Process $Url
} else {
  Write-Host "WARN: Server did not respond yet. Check logs at: $LogFile" -ForegroundColor Yellow
  exit 1
}
