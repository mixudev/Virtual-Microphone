Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "       VOICELAB PRO - PRODUCTION BUILD SCRIPT          " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

$RootPath = $PSScriptRoot

# Ensure Cargo is on PATH if in standard location
if (Test-Path "$env:USERPROFILE\.cargo\bin") {
    $env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"
}

Write-Host "[1/2] Building Frontend Bundle..." -ForegroundColor Yellow
Set-Location "$RootPath\apps\desktop"
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Frontend build failed!" -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host "`n[2/2] Running Audio DSP Tests..." -ForegroundColor Yellow
Set-Location "$RootPath\crates\voicelab-dsp"
if (Get-Command cargo -ErrorAction SilentlyContinue) {
    cargo test
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] DSP tests failed!" -ForegroundColor Red
        exit $LASTEXITCODE
    }
} else {
    Write-Host "[INFO] Cargo not found in PATH, skipping DSP tests (frontend build OK)." -ForegroundColor Yellow
}

Write-Host "`n========================================================" -ForegroundColor Green
Write-Host "   SUCCESS! All builds completed cleanly.              " -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green
Write-Host "Output bundle: apps\desktop\dist\"
