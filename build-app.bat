@echo off
title VoiceLab Pro - Builder
echo ========================================================
echo       VOICELAB PRO - PRODUCTION BUILD SCRIPT
echo ========================================================
echo.

set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"

cd /d "%~dp0apps\desktop"

echo [1/2] Building Frontend Bundle (HTML/JS/CSS)...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Frontend build failed!
    pause
    exit /b %errorlevel%
)

echo.
echo [2/2] Running Audio DSP Engine Unit Tests...
cd /d "%~dp0crates\voicelab-dsp"
where cargo >nul 2>nul
if %errorlevel% equ 0 (
    cargo test
    if %errorlevel% neq 0 (
        echo [ERROR] DSP tests failed!
        pause
        exit /b %errorlevel%
    )
) else (
    echo [INFO] Cargo not found, skipping DSP test step (frontend build OK).
)

echo.
echo ========================================================
echo    SUCCESS! All builds completed cleanly.
echo ========================================================
echo Output is available in: apps\desktop\dist\
echo.
pause
