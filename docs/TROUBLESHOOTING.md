# VoiceLab Pro — Troubleshooting Guide

### 1. Discord or games cannot hear my processed voice
- **Cause**: Input device in the game is not pointing to the virtual cable capture endpoint.
- **Solution**: Open game settings and select `CABLE Output` as your microphone. Verify that the VoiceLab Pro top power switch is ON.

### 2. Audio crackling or buffer drops during heavy gaming
- **Cause**: CPU scheduler latency when game GPU load is maxed out.
- **Solution**: In **Settings → Audio Devices**, increase the **Buffer Size** from `128` to `256` or `512` samples.

### 3. Hearing an echo of your own voice
- **Cause**: Microphone channel has local monitoring enabled.
- **Solution**: In the **Mixer** tab, toggle off the **Monitor** button on the Microphone channel.

### 4. Microphone unplugged or re-plugged
- **Cause**: WASAPI device disconnection.
- **Solution**: Click **Refresh Devices** in the Audio Devices tab. VoiceLab Pro will re-acquire the endpoint without restarting the app.
