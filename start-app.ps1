Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "       VOICELAB PRO - STARTING APPLICATION             " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

$RootPath = $PSScriptRoot
Set-Location "$RootPath\apps\desktop"

if (-not (Test-Path "node_modules")) {
    Write-Host "[INFO] Installing Node.js dependencies..." -ForegroundColor Yellow
    npm install
}

Write-Host "[INFO] Launching VoiceLab Pro Interface..." -ForegroundColor Green
Start-Process "http://localhost:1420"

npm run dev
