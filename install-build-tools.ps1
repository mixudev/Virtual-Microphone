Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "       VOICELAB PRO - C++ BUILD TOOLS HELPER           " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "To build VoiceLab Pro into a standalone Windows .exe installer," -ForegroundColor White
Write-Host "Windows requires Visual Studio C++ Build Tools (MSVC link.exe)." -ForegroundColor White
Write-Host ""

# Try installing via winget if available
if (Get-Command winget -ErrorAction SilentlyContinue) {
    Write-Host "[INFO] Installing Visual Studio 2022 Build Tools via winget..." -ForegroundColor Yellow
    winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--passive --config vs_BuildTools.json --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
} else {
    Write-Host "[INFO] Opening official Microsoft VS Build Tools download page..." -ForegroundColor Yellow
    Start-Process "https://aka.ms/vs/17/release/vs_BuildTools.exe"
}

Write-Host ""
Write-Host "After installation finishes, run: npx tauri build to get your .exe!" -ForegroundColor Green
Write-Host "Press any key to close..." -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
