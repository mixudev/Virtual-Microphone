# VoiceLab Pro — Virtual Audio & Device Routing Architecture

VoiceLab Pro routes real-time processed audio to Windows communication software, streaming suites, and multiplayer games.

---

## 1. The Windows Audio Routing Challenge

In Windows 10/11, an audio application cannot simply output audio to normal speakers and expect other applications (like Discord or Valorant) to read it as a microphone input. Windows requires an endpoint configured as an Audio Capture device (`eCapture`).

---

## 2. Supported Virtual Audio Drivers

VoiceLab Pro interfaces seamlessly with standard Windows audio loopback drivers:

1. **VB-Audio Virtual Cable (Recommended)**
   - *Playback Endpoint*: `CABLE Input (VB-Audio Virtual Cable)`
   - *Capture Endpoint*: `CABLE Output (VB-Audio Virtual Cable)`
2. **Virtual Audio Cable (VAC)**
   - *Playback Endpoint*: `Line 1 (Virtual Audio Cable)`
   - *Capture Endpoint*: `Line 1 (Virtual Audio Cable)`
3. **VB-Audio VoiceMeeter VAIO / AUX**
   - *Playback Endpoint*: `VoiceMeeter Input`
   - *Capture Endpoint*: `VoiceMeeter Output`

---

## 3. Step-by-Step Setup Guide

```
[ Your Microphone ] ───► [ VoiceLab Pro Engine ] ───► [ CABLE Input (Playback) ]
                                                              │
                                                              ▼ (Internal Loopback)
[ Discord / Steam / OBS ] ◄─────────────────────────── [ CABLE Output (Recording) ]
```

1. **In VoiceLab Pro**:
   - Go to **Audio Devices**.
   - Set **Microphone** to your real hardware microphone.
   - Set **Monitoring Output** to your Headphones.
   - Set **Virtual Mic Endpoint** to `CABLE Input`.
2. **In Discord / Game / OBS**:
   - Set **Input Device (Microphone)** to `CABLE Output (VB-Audio Virtual Cable)`.
   - Set **Output Device (Speakers)** to your normal Headphones (do NOT select Cable).
   - Turn OFF standard noise reduction in Discord to preserve VoiceLab Pro's studio dynamic range.
