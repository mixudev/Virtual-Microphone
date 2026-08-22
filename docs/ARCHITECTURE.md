# VoiceLab Pro — System Architecture

VoiceLab Pro is a high-performance, real-time voice processor, audio mixer, and virtual microphone router built for Windows 10/11 x64.

---

## 1. System Overview

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         React 19 + TypeScript UI                         │
│  [Dashboard] [Voice FX] [Mixer] [Soundboard] [Music] [Profiles] [Devices]│
└────────────────────────────────────┬─────────────────────────────────────┘
                                     │ Strongly-typed Tauri IPC
┌────────────────────────────────────▼─────────────────────────────────────┐
│                            Rust Backend Core                             │
│  ├── Command Handlers (Tauri 2 IPC dispatch)                             │
│  ├── Device Manager (WASAPI Hardware Scanner & Hot-plug Monitor)         │
│  ├── Global Hotkeys (Windows Keyboard Hooks)                             │
│  └── Profile Storage (Versioned Atomic JSON Persistence)                 │
└────────────────────────────────────┬─────────────────────────────────────┘
                                     │ Lock-free RingBuffers & Atomics
┌────────────────────────────────────▼─────────────────────────────────────┐
│                      Real-Time Audio Engine Thread                       │
│                                                                          │
│  [ Physical Mic Capture (WASAPI / CPAL) ]                                │
│                     ↓                                                    │
│  [ Modular DSP Chain ]                                                   │
│    • Noise Gate (Envelope follower with hysteresis)                      │
│    • 5-Band Parametric EQ (Direct Form II Transposed Biquads)            │
│    • Granular Pitch & Formant Shifter (Hann Window Dual Grain Crossfade) │
│    • Dynamics Compressor (Logarithmic feed-forward with soft knee)       │
│    • Tube Saturation & Warmth (Cubic polynomial overdrive)              │
│    • Spatial Reverb (Schroeder-Moorer 8-comb + 4-allpass network)        │
│    • Stereo Delay Line (Feedback with high-cut damping)                  │
│    • True-Peak Lookahead Brickwall Limiter                               │
│                     ↓                                                    │
│  [ Multi-Channel Mixer Engine ]                                          │
│    • Microphone (DSP Processed) Bus                                      │
│    • Music Player (Local Audio Streaming) Bus                            │
│    • Soundboard / SFX (Low-Latency Cached Trigger) Bus                   │
│    • Master Summing Bus with Peak / RMS Telemetry                        │
│                     ↓                                                    │
│  [ Output Matrix Routing ]                                               │
│    ├── Local Monitor Output (Physical Headphones / Speakers)             │
│    └── Virtual Audio Endpoint (VB-Audio CABLE / VAC for Discord & Games) │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Thread Safety & Real-Time Constraints

Real-time audio processing callbacks require deterministic execution without dropouts:
- **Zero Allocations**: Dynamic vectors and arrays are pre-allocated during initialization.
- **Lock-Free Telemetry**: Meter levels (Peak/RMS) and operational flags are communicated via atomic 32-bit floating-point bit representations (`AtomicU32`) without mutex locking on the audio callback.
- **No Blocking I/O**: File reads, database queries, and IPC messaging execute on background worker threads.

---

## 3. Signal Flow & Routing Matrix

| Source Channel | Default Route to Monitor | Default Route to Virtual Mic | Description |
| :--- | :---: | :---: | :--- |
| **Microphone (FX)** | Optional (Off by default for zero echo) | **Yes** | Studio-processed vocal stream into Discord/Games |
| **Music Player** | **Yes** | **Yes** | Background music heard locally and by stream/party |
| **Soundboard** | **Yes** | **Yes** | Quick reaction sound effects with global hotkeys |
| **Master Bus** | **Yes** | **Yes** | Master fader with safety brickwall limiting |
