@echo off
title VoiceLab Pro - Launcher
echo ========================================================
echo       VOICELAB PRO - STARTING APPLICATION
echo ========================================================
echo.

cd /d "%~dp0"

if not exist "node_modules\" (
    echo [INFO] Installing Node.js dependencies...
    call npm install
    echo.
)

echo [INFO] Starting VoiceLab Pro Studio Interface...
echo [INFO] Opening application in your default browser...
start http://localhost:1420

call npm run dev
pause
