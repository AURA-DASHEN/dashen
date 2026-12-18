import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

console.log("[Blaze by Aura] Building frontend & server for Windows desktop...");
execSync("npx vite build", { stdio: "inherit" });

const distDir = path.resolve("dist");
const releaseDir = path.resolve("release-win");
if (!fs.existsSync(releaseDir)) {
  fs.mkdirSync(releaseDir, { recursive: true });
}

execSync(
  "npx esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=release-win/server.mjs",
  { stdio: "inherit" }
);

fs.copyFileSync(path.resolve("server.ts"), path.join(releaseDir, "server.ts"));
fs.copyFileSync(path.resolve("package.json"), path.join(releaseDir, "package.json"));
fs.copyFileSync(path.resolve("tsconfig.json"), path.join(releaseDir, "tsconfig.json"));

if (fs.existsSync(path.resolve("firebase-applet-config.json"))) {
  fs.copyFileSync(path.resolve("firebase-applet-config.json"), path.join(releaseDir, "firebase-applet-config.json"));
}

const releaseDist = path.join(releaseDir, "dist");
if (fs.existsSync(releaseDist)) {
  fs.rmSync(releaseDist, { recursive: true, force: true });
}
fs.mkdirSync(releaseDist, { recursive: true });

function copyRecursive(src, dest) {
  const stats = fs.statSync(src);
  if (stats.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const file of fs.readdirSync(src)) {
      copyRecursive(path.join(src, file), path.join(dest, file));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

copyRecursive(distDir, releaseDist);
copyRecursive(path.resolve("server"), path.join(releaseDir, "server"));

const batContent = `@echo off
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
`;

fs.writeFileSync(path.join(releaseDir, "BlazeByAura.bat"), batContent, "utf8");

console.log("SUCCESS: Updated desktop package at /release-win");

