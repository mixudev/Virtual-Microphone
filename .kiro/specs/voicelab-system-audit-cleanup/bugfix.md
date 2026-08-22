# Bugfix Requirements Document

## Introduction

A full system audit of VoiceLab Pro (Tauri 2.0 + React 19 + Rust DSP) identified 21 bugs spanning three
categories:

1. **Rust/TypeScript type mismatches** — struct fields present in one layer but absent in the other cause
   silently dropped data or serialization failures when the frontend sends DSP configuration to the backend.
2. **Phantom IPC commands** — the frontend stores invoke Tauri commands that are never registered in
   `lib.rs`, meaning every call silently falls through to the web-fallback path regardless of whether a real
   Tauri runtime is present.
3. **UI/state correctness defects** — stale device lists, raw ID strings displayed as device names, duplicate
   audio engine intervals, monitoring toggle state mismatch, and a missing `useEffect` that leaves dropdowns
   empty during onboarding.

Together these bugs mean the Rust DSP chain is never exercised by real audio, configuration changes from
the UI are silently discarded, and several UI surfaces show incorrect or empty data. The goal of this fix
is to produce a fully wired, type-aligned system where real audio flows through the Rust pipeline, every
IPC call lands on a registered handler, and the UI accurately reflects live system state.

---

## Bug Analysis

### Current Behavior (Defect)

**Group A — Rust / TypeScript type mismatches (Bugs 10, 11, 12)**

1.1 WHEN the frontend sends a `DSPChainConfig` containing `saturation.curve` via `set_dsp_chain` THEN the
    Rust `SaturationConfig` struct silently drops the `curve` field because it is not declared, making
    saturation curve selection permanently ineffective

1.2 WHEN the frontend sends a `DSPChainConfig` containing `pitch.algorithm` via `set_dsp_chain` THEN the
    Rust `PitchConfig` struct silently drops the `algorithm` field, making algorithm selection permanently
    ineffective

1.3 WHEN the frontend sends a `DSPChainConfig` containing `limiter.lookahead_ms` via `set_dsp_chain` THEN
    the Rust `LimiterConfig` struct silently drops the field, making lookahead configuration permanently
    ineffective

**Group B — Phantom IPC commands (Bugs 4, 5, 6, 7, 8, 9, 21)**

1.4 WHEN `voiceStore.updateGate()` is called THEN the system invokes `set_gate_params` which is not
    registered in `lib.rs`, so the gate change is never applied to the Rust DSP chain

1.5 WHEN `voiceStore.updateEQBand()` is called THEN the system invokes `set_eq_bands` which is not
    registered, so individual band edits never reach the backend

1.6 WHEN `voiceStore.updatePitch()` is called THEN the system invokes `set_pitch_params` which is not
    registered, so pitch changes never reach the backend

1.7 WHEN `voiceStore.updateCompressor()` is called THEN the system invokes `set_compressor_params` which
    is not registered, so compressor edits never reach the backend

1.8 WHEN `voiceStore.updateSaturation()` is called THEN the system invokes `set_saturation_params` which
    is not registered, so saturation edits never reach the backend

1.9 WHEN `voiceStore.updateReverb()` is called THEN the system invokes `set_reverb_params` which is not
    registered, so reverb edits never reach the backend

1.10 WHEN `voiceStore.updateDelay()` is called THEN the system invokes `set_delay_params` which is not
     registered, so delay edits never reach the backend

1.11 WHEN `voiceStore.updateLimiter()` is called THEN the system invokes `set_limiter_params` which is not
     registered, so limiter edits never reach the backend

1.12 WHEN `settingsStore.addHotkey()` is called THEN the system invokes `register_hotkey` which is not
     registered, so hotkeys are never bound in the backend

1.13 WHEN `settingsStore.removeHotkey()` or `toggleHotkey()` is called THEN the system invokes
     `unregister_hotkey` which is not registered

1.14 WHEN `mixerStore.toggleChannelRouteMonitor/Virtual()` is called THEN the system invokes
     `set_channel_routing` which is not registered

1.15 WHEN `mixerStore.setMasterLimiter()` is called THEN the system invokes `set_master_limiter` which is
     not registered

1.16 WHEN `musicStore.seek()` is called THEN the system invokes `seek_music` which is not registered

1.17 WHEN `musicStore.setVolume()` is called THEN the system invokes `set_music_volume` which is not
     registered

1.18 WHEN `profileStore.createProfile()`, `selectProfile()`, `deleteProfile()`, `duplicateProfile()`, or
     `importProfile()` is called THEN the system invokes `save_profile`, `load_profile`, or
     `delete_profile`, none of which are registered

1.19 WHEN `ipc.ts` processes `select_input_device`, `select_output_device`, `select_virtual_device`,
     `set_buffer_size`, or `set_sample_rate` inside a real Tauri context THEN the backend Tauri handler
     returns an error because these commands are absent from `tauri::generate_handler!`

1.20 WHEN `soundboardStore.playSound()` sends `{ loop: ... }` THEN the Rust `play_sound` command receives
     no value for `loop_enabled` because the frontend key is `loop` not `loop_enabled`, so the loop flag
     is always `None` (treated as `false`) regardless of the sound's configured loop setting

**Group C — Rust backend inertia (Bugs 1, 2, 3)**

1.21 WHEN the Rust project is compiled THEN `commands/mod.rs` emits unused-import warnings for
     `HotkeyManager`, `Profile`, and `Arc` because these symbols are imported but never referenced

1.22 WHEN `get_diagnostics` is called THEN the system returns hardcoded constants
     (`engine_uptime_sec: 2460`, `memory_usage_mb: 42.4`, etc.) regardless of actual runtime state

1.23 WHEN `get_engine_status` is called THEN `cpu_usage_pct` is hardcoded to `1.8` and
     `input_device_id` always returns `"default-input"` regardless of which device was selected

1.24 WHEN the audio engine is started via `start_engine` THEN `is_running` is set to `true` but no CPAL
     audio stream is opened, no background thread is spawned, and `process_audio_block` is never called,
     meaning the Rust DSP chain processes zero real audio samples

1.25 WHEN `get_metrics` is called from `engine.rs::get_metrics()` THEN `music_peak` and `music_rms` are
     returned as hardcoded `0.35` and `0.22` even when no music is playing

**Group D — UI / state correctness defects (Bugs 13–20)**

1.26 WHEN the mixer renders the `system` channel and calls `set_channel_volume('system', ...)` THEN the
     Rust `AudioMixer` has no `system` key in its channel map so the volume change is silently ignored

1.27 WHEN `liveAudio.ts` evaluates the robot-voice condition THEN operator precedence causes
     `(A || B && C)` to evaluate as `(A) || (B && C)`, potentially enabling ring modulation
     unintentionally when only `A` is true

1.28 WHEN `OnboardingWizard` mounts THEN `useDeviceStore.devices` is an empty array because
     `refreshDevices()` is never called, so all device dropdowns are empty on first open

1.29 WHEN `StatusBar` renders the microphone label THEN it displays the raw device ID string
     (e.g. `"default-input"`) instead of the human-readable device name (e.g. `"Microphone (Realtek Audio)"`)

1.30 WHEN `musicStore.play()` is called while music is already playing (e.g. on track change) THEN
     `webAudio.playMusicTrack()` is invoked again without stopping the prior instance, and inside
     `playMusicTrack()` the previous `musicInterval` is not cleared before creating a new one, resulting
     in two overlapping beat-pattern loops running simultaneously

1.31 WHEN `recordStore` initializes THEN `isMonitoring` defaults to `true` but `liveAudio.isMonitoring`
     defaults to `false`, so the UI shows "Monitoring: ON" while audio monitoring is actually off

---

### Expected Behavior (Correct)

**Group A — Rust / TypeScript type alignment**

2.1 WHEN the frontend sends `saturation.curve` in a `DSPChainConfig` THEN the Rust `SaturationConfig`
    SHALL deserialize and store the `curve` value using a matching Rust enum
    (`SoftClip | Tube | Tape | DigitalFuzz`)

2.2 WHEN the frontend sends `pitch.algorithm` in a `DSPChainConfig` THEN the Rust `PitchConfig` SHALL
    deserialize and store the `algorithm` value using a matching Rust enum
    (`Granular | PhaseVocoder | FormantPreserved`)

2.3 WHEN the frontend sends `limiter.lookahead_ms` in a `DSPChainConfig` THEN the Rust `LimiterConfig`
    SHALL deserialize, store, and apply the lookahead value

**Group B — IPC command alignment**

2.4 WHEN any `voiceStore` updater (`updateGate`, `updateEQBand`, `updatePitch`, `updateCompressor`,
    `updateSaturation`, `updateReverb`, `updateDelay`, `updateLimiter`) is called THEN the store SHALL
    consolidate the change into the full `dspChain` state and invoke the existing `set_dsp_chain` command
    with the complete updated config, removing all individual phantom command invocations

2.5 WHEN `settingsStore.addHotkey()` / `removeHotkey()` / `toggleHotkey()` is called THEN the IPC calls
    SHALL either be removed (frontend-only state) or the corresponding `register_hotkey` /
    `unregister_hotkey` commands SHALL be added to `commands/mod.rs` and registered in `lib.rs`

2.6 WHEN `mixerStore.toggleChannelRouteMonitor/Virtual()` is called THEN either the `set_channel_routing`
    command SHALL be added and registered, or the call SHALL be removed if routing is frontend-only state

2.7 WHEN `mixerStore.setMasterLimiter()` is called THEN the `set_master_limiter` command SHALL be added
    and registered, or the call removed if handled via the existing limiter field in `set_dsp_chain`

2.8 WHEN `musicStore.seek()` is called THEN the `seek_music` command SHALL be added to the backend and
    registered, accepting `position_sec: f32`

2.9 WHEN `musicStore.setVolume()` is called THEN the `set_music_volume` command SHALL be added to the
    backend and registered, accepting `volume: f32`

2.10 WHEN any profile operation (`createProfile`, `selectProfile`, `deleteProfile`, `duplicateProfile`,
     `importProfile`) is called THEN the corresponding `save_profile`, `load_profile`, `delete_profile`
     commands SHALL be added to the backend and registered in `lib.rs`

2.11 WHEN `ipc.ts` is running inside a real Tauri context and `select_input_device`,
     `select_output_device`, `select_virtual_device`, `set_buffer_size`, or `set_sample_rate` is invoked
     THEN the command SHALL resolve successfully because it is registered via `tauri::generate_handler!`

2.12 WHEN `soundboardStore.playSound()` invokes `play_sound` THEN the argument key SHALL be `loop_enabled`
     matching the Rust command parameter name, so the loop flag is correctly forwarded

**Group C — Real Rust audio backend**

2.13 WHEN the Rust project compiles THEN it SHALL produce zero unused-import warnings in
     `commands/mod.rs`; `HotkeyManager`, `Profile`, and `Arc` SHALL be removed from the import list

2.14 WHEN `get_diagnostics` is called THEN the response SHALL derive `engine_uptime_sec` from a
     monotonic start time stored at engine initialization, `memory_usage_mb` from process RSS, and
     `active_audio_threads` from the actual thread count; hardcoded constants SHALL be replaced

2.15 WHEN `get_engine_status` is called THEN `input_device_id`, `output_device_id`, and
     `virtual_device_id` SHALL reflect the currently selected device IDs stored in `SharedEngineState`,
     not hardcoded string literals

2.16 WHEN `start_engine` is called THEN the backend SHALL open real CPAL input and output streams,
     spawn a background audio processing thread that calls `process_audio_block` for each buffer, and
     store the stream handles so they remain alive for the duration of the session

2.17 WHEN no music is playing THEN `get_metrics` SHALL return `music_peak: 0.0` and `music_rms: 0.0`
     derived from actual `MusicPlayerEngine` state rather than hardcoded constants

**Group D — UI / state correctness**

2.18 WHEN `set_channel_volume('system', ...)` is called THEN the Rust `AudioMixer` SHALL either include a
     `system` channel OR the `system` channel SHALL be removed from the TypeScript mixer store so no
     unmatched commands are sent

2.19 WHEN `liveAudio.ts` evaluates robot-voice detection THEN the condition SHALL use explicit parentheses
     to express `(A || B) && C` or whichever grouping is semantically intended, eliminating the
     operator-precedence ambiguity

2.20 WHEN `OnboardingWizard` mounts THEN it SHALL call `refreshDevices()` inside a `useEffect` so that
     device dropdowns are populated before the user reaches the device selection steps

2.21 WHEN `StatusBar` renders the microphone label THEN it SHALL look up the device name from
     `useDeviceStore` by matching `status.input_device_id` against the device list and display the
     human-readable `name` field, falling back to `"Active Input"` only when no match is found

2.22 WHEN `musicStore.play()` is called while music is already playing THEN the store SHALL call
     `webAudio.stopMusic()` before invoking `webAudio.playMusicTrack()`, and `playMusicTrack()` itself
     SHALL clear any existing `musicInterval` at the top of its body before creating a new one

2.23 WHEN `recordStore` initializes THEN `isMonitoring` SHALL default to `false` to match
     `liveAudio.isMonitoring`, keeping UI state and audio engine state synchronized from startup

---

### Unchanged Behavior (Regression Prevention)

3.1 WHEN `voiceStore.selectPreset()` is called THEN the system SHALL CONTINUE TO invoke `set_dsp_chain`
    with the full preset DSP config exactly as it does today

3.2 WHEN `set_bypass` or `set_mute` is called THEN the system SHALL CONTINUE TO update the corresponding
    `AtomicBool` in `SharedEngineState` and return `true`

3.3 WHEN `set_dsp_chain` is called with a complete `DSPChainConfig` THEN the system SHALL CONTINUE TO
    call `dsp_chain.write().set_config(chain)` and apply all previously-supported fields

3.4 WHEN the audio engine is running and `process_audio_block` is invoked THEN the system SHALL CONTINUE
    TO process mic samples through the full DSP chain (gate → EQ → compressor → saturation → pitch →
    reverb → delay → limiter) and write outputs to both monitor and virtual output buffers

3.5 WHEN `playSound`, `stopSound`, or `stopAllSounds` commands are invoked THEN the system SHALL
    CONTINUE TO delegate to `SoundboardEngine` as today

3.6 WHEN `play_music`, `pause_music`, or `stop_music` commands are invoked THEN the system SHALL
    CONTINUE TO delegate to `MusicPlayerEngine` as today

3.7 WHEN `set_channel_volume`, `set_channel_pan`, `set_channel_mute`, or `set_channel_solo` commands
    are invoked for `mic`, `music`, or `soundboard` channels THEN the system SHALL CONTINUE TO update
    the corresponding mixer channel entry as today

3.8 WHEN `get_audio_devices` is called THEN the system SHALL CONTINUE TO return the full list of
    available audio device descriptors

3.9 WHEN `liveAudio.startMicrophone()` is called THEN the system SHALL CONTINUE TO open a microphone
    stream with echo cancellation and noise suppression constraints and wire the full Web Audio DSP chain

3.10 WHEN `liveAudio.startRecording()` / `stopRecording()` is called THEN the system SHALL CONTINUE TO
     capture audio from the processed `destinationNode` stream and resolve with a Blob and object URL

3.11 WHEN `recordStore.runEchoTest()` is called THEN the system SHALL CONTINUE TO record for the
     specified duration and immediately play back the captured audio

3.12 WHEN `OnboardingWizard` completes THEN the system SHALL CONTINUE TO call `setOnboardingCompleted(true)`
     and `startEngine()` before invoking the `onComplete` callback

3.13 WHEN `settingsStore.setTheme()` is called THEN the system SHALL CONTINUE TO toggle the `dark` /
     `light` class on `document.documentElement`

3.14 WHEN the Tailwind CSS v4 build runs THEN all custom tokens used in JSX (`bg-background-secondary`,
     `border-surface-border`, `shadow-glow-accent`, etc.) SHALL CONTINUE TO resolve to the CSS variables
     defined in `index.css`

3.15 WHEN `profileStore.duplicateProfile()` is called THEN the system SHALL CONTINUE TO deep-clone the
     source profile, assign a new `id`, append it to the store, and set it as the active profile
