@echo off
rem Nig-Pet launcher - runs the game on http://127.0.0.1:5194/ and opens the browser. Close this window to stop.
title Nig-Pet server (http://127.0.0.1:5194/)
cd /d "%~dp0"
powershell -NoProfile -Command "try { Invoke-WebRequest 'http://127.0.0.1:5194/' -UseBasicParsing -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
if not errorlevel 1 (
  echo Nig-Pet is already running - opening browser.
  if not defined NOBROWSER start "" "http://127.0.0.1:5194/"
  exit /b 0
)
if not exist node_modules call npm install --no-audit --no-fund
if not defined NOBROWSER start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 90; $i++) { try { Invoke-WebRequest 'http://127.0.0.1:5194/' -UseBasicParsing -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep 1 } }; Start-Process 'http://127.0.0.1:5194/'"
call npm run dev
