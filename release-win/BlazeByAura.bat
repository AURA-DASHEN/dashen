@echo off
title Blaze by Aura - Desktop App
color 0C
cd /d "%~dp0"
echo ========================================================
echo       BLAZE BY AURA - DESKTOP APP LAUNCHER
echo ========================================================
echo.
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is required. Install it from https://nodejs.org
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing runtime dependencies...
    call npm install --omit=dev
)

set NODE_ENV=production
start /b node server.mjs

timeout /t 2 /nobreak >nul
start "" "msedge.exe" --app="http://localhost:3000" --window-size=1440,900 --disable-pinch --overscroll-history-navigation=0
if %errorlevel% neq 0 (
    start "" "chrome.exe" --app="http://localhost:3000" --window-size=1440,900
)

echo.
echo Blaze Desktop is running on http://localhost:3000
pause
