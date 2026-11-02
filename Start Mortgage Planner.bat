@echo off
setlocal

title Mortgage Runway
cd /d "%~dp0"

rem Find a fresh Node.js installation even before Explorer refreshes PATH.
if exist "%ProgramFiles%\nodejs\npm.cmd" set "PATH=%ProgramFiles%\nodejs;%PATH%"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js and npm are required to run the planner.
  echo Install Node.js, then double-click this file again.
  pause
  exit /b 1
)

if not exist ".env.local" (
  if not exist ".env.example" (
    echo The settings template .env.example is missing. Download the complete project again.
    pause
    exit /b 1
  )
  copy /y ".env.example" ".env.local" >nul
  if errorlevel 1 (
    echo Could not create local settings. Check that this folder is writable.
    pause
    exit /b 1
  )
  echo Created local settings with sample figures. Edit .env.local to enter your own values.
)

if not exist "node_modules\.bin\vinext.cmd" (
  echo Preparing Mortgage Runway for first use...
  call npm ci
  if errorlevel 1 (
    echo Installation failed.
    pause
    exit /b 1
  )
)

powershell -NoProfile -Command "try { $page = Invoke-WebRequest -UseBasicParsing 'http://localhost:4173/' -TimeoutSec 2; if ($page.Content -match 'Mortgage Runway') { exit 0 } } catch {}; exit 1" >nul 2>nul
if not errorlevel 1 (
  start "" "http://localhost:4173"
  exit /b 0
)

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 4; Start-Process 'http://localhost:4173'"
call npm run dev -- --port 4173

pause
endlocal
