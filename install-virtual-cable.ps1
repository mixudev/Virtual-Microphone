Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "       VOICELAB PRO - VIRTUAL AUDIO CABLE HELPER       " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host ""

# Check if VB-Audio Virtual Cable or VAC is installed in Windows
$AudioEndpoints = Get-CimInstance Win32_SoundDevice | Select-Object -ExpandProperty Name

$HasVirtualCable = $AudioEndpoints | Where-Object { $_ -like "*CABLE*" -or $_ -like "*Virtual Audio*" -or $_ -like "*VoiceMeeter*" }

if ($HasVirtualCable) {
    Write-Host "[STATUS: INSTALLED] Virtual Audio Cable detected on your Windows system:" -ForegroundColor Green
    $HasVirtualCable | ForEach-Object { Write-Host "  -> $_" -ForegroundColor White }
    Write-Host ""
    Write-Host "[SETUP INSTRUCTIONS FOR DISCORD & GAMES]:" -ForegroundColor Yellow
    Write-Host "  1. In VoiceLab Pro: Set Output to 'CABLE Input'" -ForegroundColor White
    Write-Host "  2. In Discord / Game / OBS: Set Microphone to 'CABLE Output'" -ForegroundColor White
    Write-Host "  3. You are ready to stream your voice with real-time effects!" -ForegroundColor Green
} else {
    Write-Host "[STATUS: NOT FOUND] Virtual Audio Cable driver not detected." -ForegroundColor Yellow
    Write-Host "To send voice effects directly into Discord, Valorant, CS2, or Steam:" -ForegroundColor White
    Write-Host "  1. Download VB-Audio Virtual Cable (Free official driver):" -ForegroundColor Cyan
    Write-Host "     https://vb-audio.com/Cable/" -ForegroundColor White
    Write-Host ""
    Write-Host "Opening download page in your browser now..." -ForegroundColor Yellow
    Start-Process "https://vb-audio.com/Cable/"
}

Write-Host ""
Write-Host "Press any key to close..." -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
