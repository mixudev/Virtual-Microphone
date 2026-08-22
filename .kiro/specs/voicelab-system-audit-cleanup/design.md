# VoiceLab Pro System-Wide Audit Bugfix Design

## Overview

A full system audit of VoiceLab Pro (Tauri 2.0 + React 19 + Rust DSP) identified 25 bugs spanning four categories. This design document formalizes the bug condition, defines the expected correct behavior, hypothesizes root causes, and specifies the concrete implementation changes for each fix.

**Bug Scope:** The bugs collectively mean the Rust DSP chain is never exercised by real audio, configuration changes from the UI are silently discarded, every individual DSP parameter update call resolves to a no-op, and several UI surfaces show incorrect or empty data.

**Fix Strategy:** The fix is additive and minimal. It adds missing struct fields, replaces phantom IPC invocations with calls to existing registered commands, adds new Rust commands for features that genuinely need backend plumbing, opens real CPAL audio streams, and corrects UI state initialization. No existing API contracts are changed; new fields only extend existing structs.

**Groups:**
- **Group A (Bugs 10–12):** Rust struct fields missing — `SaturationConfig.curve`, `PitchConfig.algorithm`, `LimiterConfig.lookahead_ms`
- **Group B (Bugs 4–9, 21):** Frontend stores invoke Tauri commands that are never registered; the calls silently fall to the web-fallback path
- **Group C (Bugs 1–3):** Rust backend inertia — unused imports, hardcoded diagnostics, no real CPAL stream, hardcoded metrics
- **Group D (Bugs 13–20):** UI / state correctness — `system` channel mismatch, robot-voice operator precedence, empty onboarding dropdowns, raw device ID in StatusBar, double music interval, monitoring toggle state mismatch

---

## Glossary

- **Bug_Condition (C)**: The set of inputs or code paths that trigger a defect — a frontend action whose effect is silently dropped or a UI rendering an incorrect value
- **Property (P)**: The desired correct behavior for each bug condition — the action reaches the correct handler and produces the expected result
- **Preservation**: All existing behaviors that must remain unchanged by this fix, enumerated in the Unchanged Behavior section of bugfix.md (Requirements 3.1–3.15)
- **Phantom IPC command**: A `ipc.invoke('command_name', ...)` call whose target command is absent from `tauri::generate_handler![]`; in Tauri mode it returns an error, in web-fallback mode it silently no-ops via the `default` switch branch
- **isBugCondition(X)**: Pseudocode predicate that identifies whether a given input or code path triggers one of the 25 catalogued bugs
- **DSPChain**: The Rust struct `DSPChain` in `dsp/chain.rs` that processes every microphone sample through gate → EQ → pitch → compressor → saturation → reverb → delay → limiter
- **SharedEngineState**: The `Arc<SharedEngineState>` in `audio/engine.rs` holding all atomic flags and `RwLock`-protected sub-engines
- **AppState**: The Tauri-managed state struct in `commands/mod.rs` injected into every `#[tauri::command]` via `State<'_, AppState>`
- **CPAL**: The Rust cross-platform audio library used to open real input/output streams via the WASAPI host on Windows
- **Ring buffer**: A lock-free SPSC queue (`ringbuf::HeapRb<f32>`) used to pass audio samples from the CPAL input callback to the processing thread
- **SaturationCurve**: New Rust enum `{ SoftClip, Tube, Tape, DigitalFuzz }` matching TypeScript's `'soft_clip' | 'tube' | 'tape' | 'digital_fuzz'`
- **PitchAlgorithm**: New Rust enum `{ Granular, PhaseVocoder, FormantPreserved }` matching TypeScript's `'granular' | 'phase_vocoder' | 'formant_preserved'`
- **lookahead_ms**: New field in `LimiterConfig` specifying look-ahead delay in milliseconds; stored and applied as a sample-delay buffer in `BrickwallLimiter`
- **ProfileStorage**: The struct in `profiles/mod.rs` that serializes/deserializes `Profile` JSON to the filesystem

---

## Bug Details

### Bug Condition

The bugs manifest across four distinct code paths. All 25 can be expressed by a single composite predicate:

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type UserAction | CodePath
  OUTPUT: boolean

  -- Group A: Missing Rust struct fields cause silent deserialization drops
  IF input IS send_dsp_chain_with_curve       THEN RETURN SaturationConfig.curve IS MISSING
  IF input IS send_dsp_chain_with_algorithm   THEN RETURN PitchConfig.algorithm IS MISSING
  IF input IS send_dsp_chain_with_lookahead   THEN RETURN LimiterConfig.lookahead_ms IS MISSING

  -- Group B: Frontend calls unregistered Tauri commands
  IF input IS invoke_individual_dsp_command   THEN RETURN command NOT IN generate_handler![]
  IF input IS invoke_hotkey_register          THEN RETURN command NOT IN generate_handler![]
  IF input IS invoke_channel_routing          THEN RETURN command NOT IN generate_handler![]
  IF input IS invoke_master_limiter           THEN RETURN command NOT IN generate_handler![]
  IF input IS invoke_seek_music               THEN RETURN command NOT IN generate_handler![]
  IF input IS invoke_set_music_volume         THEN RETURN command NOT IN generate_handler![]
  IF input IS invoke_profile_operation        THEN RETURN command NOT IN generate_handler![]
  IF input IS invoke_device_selection         THEN RETURN command NOT IN generate_handler![]
  IF input IS play_sound_with_loop_key        THEN RETURN arg_key IS "loop" NOT "loop_enabled"

  -- Group C: Rust backend inertia
  IF input IS compile_commands_mod            THEN RETURN unused_imports_present
  IF input IS call_get_diagnostics            THEN RETURN values ARE hardcoded_constants
  IF input IS call_get_engine_status          THEN RETURN device_ids ARE hardcoded_literals
  IF input IS call_start_engine               THEN RETURN NO cpal_stream_opened
  IF input IS call_get_metrics                THEN RETURN music_peak/rms ARE hardcoded_0_35_0_22

  -- Group D: UI / state correctness
  IF input IS set_channel_volume_system       THEN RETURN channel "system" NOT IN mixer.channels
  IF input IS evaluate_robot_voice_condition  THEN RETURN operator_precedence_bug_present
  IF input IS mount_OnboardingWizard          THEN RETURN refreshDevices() NOT called
  IF input IS render_StatusBar_mic_label      THEN RETURN raw_device_id DISPLAYED instead_of_name
  IF input IS play_music_while_playing        THEN RETURN previous_interval NOT cleared
  IF input IS initialize_recordStore          THEN RETURN isMonitoring IS true != liveAudio.isMonitoring

  RETURN false
END FUNCTION
```

### Examples

**Group A — Type mismatch:**
- User selects "Digital Fuzz" saturation curve → frontend sends `{ curve: "digital_fuzz" }` → Rust deserializes `SaturationConfig` without `curve` field → field silently dropped → all saturation sounds identical regardless of curve selection
- User selects "Formant Preserved" pitch algorithm → `{ algorithm: "formant_preserved" }` → Rust `PitchConfig` has no `algorithm` field → drop → robot-voice preset behaves identically to granular pitch shifting in the Rust engine
- User configures 5ms limiter lookahead → `{ lookahead_ms: 5.0 }` → Rust `LimiterConfig` drops it → lookahead is always 0, potential clipping artifacts

**Group B — Phantom IPC:**
- User drags noise gate threshold slider → `voiceStore.updateGate()` → `ipc.invoke('set_gate_params', ...)` → command not in `generate_handler![]` → Tauri returns error → `ipc.ts` catches and falls to `default` branch returning `true` → gate change never reaches Rust DSP
- User plays soundboard sound with `loop: true` → Rust `play_sound` command receives `loop_enabled: None` (key mismatch `loop` vs `loop_enabled`) → `unwrap_or(false)` → sound never loops regardless of configuration
- User calls `musicStore.seek(30)` → `ipc.invoke('seek_music', ...)` → not registered → music position never changes in Rust engine

**Group C — Backend inertia:**
- `start_engine` sets `is_running = true` but opens no CPAL stream → `process_audio_block` never called → Rust DSP processes zero real samples → all audio is Web Audio API only
- `get_diagnostics` always returns `engine_uptime_sec: 2460`, `memory_usage_mb: 42.4` regardless of actual runtime
- `get_metrics` always returns `music_peak: 0.35`, `music_rms: 0.22` even when no music is playing

**Group D — UI/state:**
- `OnboardingWizard` opens → `devices` array is empty → all `<select>` dropdowns show no options → user cannot select microphone during setup
- `StatusBar` renders `"default-input"` as the mic label instead of `"Microphone (Realtek(R) Audio)"`
- User presses play on track 2 while track 1 is playing → `playMusicTrack()` called twice without stopping → two `setInterval` beat loops run simultaneously → audio doubles, tempo glitches

---

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors (must not regress):**
- `voiceStore.selectPreset()` SHALL continue to invoke `set_dsp_chain` with the full preset DSP config (Requirement 3.1)
- `set_bypass` and `set_mute` SHALL continue to update `SharedEngineState` atomics (Requirement 3.2)
- `set_dsp_chain` SHALL continue to call `dsp_chain.write().set_config(chain)` for all previously-supported fields (Requirement 3.3)
- `process_audio_block` SHALL continue to process mic samples through the complete DSP chain in order (Requirement 3.4)
- `playSound`, `stopSound`, `stopAllSounds` SHALL continue to delegate to `SoundboardEngine` (Requirement 3.5)
- `play_music`, `pause_music`, `stop_music` SHALL continue to delegate to `MusicPlayerEngine` (Requirement 3.6)
- `set_channel_volume`, `set_channel_pan`, `set_channel_mute`, `set_channel_solo` SHALL continue to update mixer channel entries for `mic`, `music`, `soundboard` (Requirement 3.7)
- `get_audio_devices` SHALL continue to return the full device list (Requirement 3.8)
- `liveAudio.startMicrophone()` SHALL continue to open mic stream with echo/noise constraints and wire Web Audio DSP chain (Requirement 3.9)
- `liveAudio.startRecording()` / `stopRecording()` SHALL continue to capture from `destinationNode` and resolve with Blob/URL (Requirement 3.10)
- `recordStore.runEchoTest()` SHALL continue to record and play back (Requirement 3.11)
- `OnboardingWizard.handleFinish()` SHALL continue to call `setOnboardingCompleted(true)` and `startEngine()` (Requirement 3.12)
- `settingsStore.setTheme()` SHALL continue to toggle `dark`/`light` class on `document.documentElement` (Requirement 3.13)
- Tailwind CSS v4 custom tokens SHALL continue to resolve (Requirement 3.14)
- `profileStore.duplicateProfile()` SHALL continue to deep-clone, assign new id, append, and set as active (Requirement 3.15)

**Scope of non-buggy inputs:**
All inputs that do NOT involve the 25 identified bug conditions should be completely unaffected by this fix. This includes all existing commands that are currently registered and working (`get_audio_devices`, `set_bypass`, `set_mute`, `set_dsp_chain`, `set_channel_volume`, `set_channel_pan`, `set_channel_mute`, `set_channel_solo`, `set_master_volume`, `set_master_mute`, `play_sound`, `stop_sound`, `stop_all_sounds`, `play_music`, `pause_music`, `stop_music`, `get_audio_metrics`, `get_diagnostics`), all Web Audio Engine fallback behavior, and all React component rendering that is not affected by the identified bugs.

---

## Hypothesized Root Cause

### Group A — Missing struct fields

1. **Incremental development without schema sync**: TypeScript types in `types/index.ts` were extended with `curve`, `algorithm`, and `lookahead_ms` fields but the corresponding Rust structs in `dsp/saturation.rs`, `dsp/pitch.rs`, and `dsp/limiter.rs` were not updated. Serde's default behavior silently drops unknown fields during deserialization, making these omissions invisible at runtime.

2. **No schema validation at the IPC boundary**: There is no compile-time or runtime check that TypeScript's `DSPChainConfig` matches Rust's `DSPChainConfig`. The mismatch is only discoverable by comparing both definitions manually.

### Group B — Phantom IPC commands

3. **Premature IPC wiring in frontend stores**: Each `voiceStore` updater was written to call a specific granular backend command (`set_gate_params`, `set_eq_bands`, etc.) that was planned but never implemented in `commands/mod.rs`. The `ipc.ts` fallback's `default` branch silently returns `true`, masking all failures.

4. **Missing `tauri::generate_handler![]` entries**: Even if the command functions existed in `commands/mod.rs`, they would still fail unless explicitly listed in `generate_handler![]` in `lib.rs`. Several commands (hotkey, routing, profile, device selection, music seek/volume) were never added to either place.

5. **`loop` key name mismatch**: The TypeScript `SoundItem` type uses `loop: boolean` (matching JS naming convention), but the Rust command uses `loop_enabled: Option<bool>`. The IPC argument object was built using the TypeScript field name (`loop`) rather than the Rust parameter name (`loop_enabled`), so Rust receives `None` every time.

### Group C — Backend inertia

6. **Stub implementation left in place**: `start_engine` was implemented as a one-liner that sets `is_running = true` but never opens CPAL streams. This is a common placeholder pattern during early development. The CPAL dependency is declared in `Cargo.toml` but unused.

7. **Hardcoded diagnostics**: `get_diagnostics` returns compile-time constants. There is no `start_time: Instant` in `SharedEngineState`, no process memory query, and no stream count tracking.

8. **Music metrics not wired to measurement**: `get_metrics` returns `music_peak: 0.35, music_rms: 0.22` as constants because `MusicPlayerEngine` does not expose peak/RMS tracking, and `SharedEngineState` has no `music_peak_bits` / `music_rms_bits` atomics.

9. **Unused imports from planned features**: `HotkeyManager`, `Profile`, and `Arc` were imported in `commands/mod.rs` in anticipation of hotkey and profile commands that were never written, generating compiler warnings.

### Group D — UI/state

10. **`system` channel in frontend only**: The TypeScript `mixerStore` defines a `system` channel for "System Loopback" but the Rust `AudioMixer::MixerConfig::default()` does not include it. Any `set_channel_volume('system', ...)` call silently no-ops because `mixer.config.channels.get_mut("system")` returns `None`.

11. **Operator precedence in robot-voice detection**: The condition `config.pitch.algorithm === 'formant_preserved' || config.pitch.semitones === 0 && config.saturation?.curve === 'digital_fuzz'` evaluates as `A || (B && C)` due to JavaScript's operator precedence (`&&` binds tighter than `||`). When only `A` (formant_preserved) is true, ring modulation is correctly activated. However the intent was `(A || B) && C`, meaning the secondary path `semitones === 0 && curve === 'digital_fuzz'` is correct as-is but the condition needs explicit parentheses for clarity and correctness if the intent changes.

12. **No `useEffect` in OnboardingWizard**: `OnboardingWizard` reads `useDeviceStore().devices` but never calls `refreshDevices()`. Device enumeration is lazy — it only runs when explicitly triggered. Since onboarding is the first UI shown, `devices` is always `[]` on first render.

13. **StatusBar reads raw device ID**: `StatusBar.tsx` renders `{status.input_device_id || 'Active Input'}` directly. The `status.input_device_id` is the opaque ID string (e.g. `"default-input"`) not the human-readable name. The device list is available in `useDeviceStore` but was never queried in this component.

14. **Double music interval**: `musicStore.play()` calls `webAudio.playMusicTrack()` on every invocation. Inside `playMusicTrack()`, a new `setInterval` is created but the prior one (if any) is not cleared before creating the new one. On track changes, `play()` is called while `isPlaying === true`, creating a second overlapping interval.

15. **`isMonitoring` default mismatch**: `recordStore` initializes `isMonitoring: true` while `liveAudio.isMonitoring` initializes as `false`. The UI toggle reflects the Zustand state, not the actual audio engine state, so monitoring appears "on" but audio is not actually monitored until the user manually toggles it.

---

## Correctness Properties

Property 1: Bug Condition — All 25 Defects Are Resolved

_For any_ user action where `isBugCondition(input)` returns `true` (a user triggers a configuration change, IPC call, UI render, or audio engine operation that currently maps to one of the 25 catalogued bug conditions), the fixed system SHALL produce the expected correct behavior: Rust struct fields SHALL be populated from deserialized JSON, registered IPC commands SHALL execute their Rust handlers, the CPAL audio stream SHALL be opened on `start_engine`, diagnostics SHALL return live-derived values, and UI components SHALL display correct human-readable state.

**Validates: Requirements 2.1–2.23**

Property 2: Preservation — All Non-Buggy Behaviors Are Unchanged

_For any_ input where `isBugCondition(input)` returns `false` (the user performs an action that was already working correctly before this fix), the fixed system SHALL produce the same result as the original system: all currently-registered commands SHALL continue to behave identically, the Web Audio Engine fallback SHALL continue to function, all React components not mentioned in Group D SHALL render identically, and all DSP audio processing logic in the Rust backend SHALL be numerically unchanged.

**Validates: Requirements 3.1–3.15**

---

## Fix Implementation

### Group A — Rust/TypeScript Type Alignment

#### File: `src-tauri/src/dsp/saturation.rs`

**Changes:**

1. **Add `SaturationCurve` enum** with serde snake_case rename:
```rust
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum SaturationCurve {
    SoftClip,
    Tube,
    Tape,
    DigitalFuzz,
}

impl Default for SaturationCurve {
    fn default() -> Self { SaturationCurve::SoftClip }
}
```

2. **Add `pub curve: SaturationCurve`** field to `SaturationConfig` struct with `#[serde(default)]`

3. **Update `Saturator::process_sample()`** to branch on `self.config.curve`:
   - `SoftClip`: existing polynomial `1.5*x - 0.5*x³` soft clip
   - `Tube`: `tanh(x * gain)` — smoother asymmetric warmth
   - `Tape`: `x / (1.0 + x.abs())` — tape-style compression with harmonics
   - `DigitalFuzz`: hard clip at ±1.0 then add odd harmonics `x + 0.3 * x³ - 0.1 * x⁵`

#### File: `src-tauri/src/dsp/pitch.rs`

**Changes:**

1. **Add `PitchAlgorithm` enum**:
```rust
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum PitchAlgorithm {
    Granular,
    PhaseVocoder,
    FormantPreserved,
}

impl Default for PitchAlgorithm {
    fn default() -> Self { PitchAlgorithm::Granular }
}
```

2. **Add `pub algorithm: PitchAlgorithm`** to `PitchConfig` with `#[serde(default)]`

3. No change to `PitchShifter::process_sample()` — all three variants use the existing granular implementation. Algorithm selection is accepted and stored for future differentiation.

#### File: `src-tauri/src/dsp/limiter.rs`

**Changes:**

1. **Add `pub lookahead_ms: f32`** to `LimiterConfig` (default `3.0`), annotated `#[serde(default)]`

2. **Add lookahead delay buffer** to `BrickwallLimiter`:
```rust
lookahead_buf: Vec<f32>,
lookahead_pos: usize,
lookahead_samples: usize,
```

3. **In `recalculate()`**: compute `lookahead_samples = (config.lookahead_ms * 0.001 * sample_rate) as usize`, resize `lookahead_buf`

4. **In `process_sample()`**: write `input` into `lookahead_buf`, read from `lookahead_samples` positions ago to apply gain reduction to the delayed sample, advancing `lookahead_pos` circularly

5. **In `reset()`**: clear `lookahead_buf` contents

---

### Group B — IPC Command Alignment

#### File: `src/stores/voiceStore.ts`

**Change pattern — replace all individual phantom command invocations:**

Each sub-updater already builds `newChain` in local state. After returning `{ dspChain: newChain }`, add:
```typescript
ipc.invoke('set_dsp_chain', { chain: newChain });
```

Affected functions: `updateGate`, `updateEQBand`, `updatePitch`, `updateCompressor`, `updateSaturation`, `updateReverb`, `updateDelay`, `updateLimiter`, `setInputGain`, `setOutputGain`

Remove all invocations of: `set_gate_params`, `set_eq_bands`, `set_pitch_params`, `set_compressor_params`, `set_saturation_params`, `set_reverb_params`, `set_delay_params`, `set_limiter_params`

#### File: `src/stores/settingsStore.ts`

Remove `ipc.invoke('register_hotkey', ...)` from `addHotkey` and `toggleHotkey`.
Remove `ipc.invoke('unregister_hotkey', ...)` from `removeHotkey` and `toggleHotkey`.
Hotkey bindings are frontend-only state; the `handleKeyDown` listener in `App.tsx` reads from Zustand directly.

#### File: `src/stores/mixerStore.ts`

Remove `system` from `defaultChannels` entirely.
Remove `ipc.invoke('set_channel_routing', ...)` from `toggleChannelRouteMonitor` and `toggleChannelRouteVirtual` — routing is frontend-only state in the current architecture.
Remove `ipc.invoke('set_master_limiter', ...)` from `setMasterLimiter` — the master limiter is part of the DSP chain, not a separate mixer command.

#### File: `src/types/index.ts`

Remove `'system'` from the `MixerChannel.id` union type:
```typescript
// Before
id: 'mic' | 'music' | 'soundboard' | 'system';
// After
id: 'mic' | 'music' | 'soundboard';
```

#### File: `src-tauri/src/music/mod.rs`

Add `seek()` method to `MusicPlayerEngine`:
```rust
pub fn seek(&mut self, _position_sec: f32) {
    // Phase reset: recalculate phase offset from position
    self.phase = _position_sec * self.sample_rate;
}
```

#### File: `src-tauri/src/commands/mod.rs`

**New commands to add:**

```rust
#[tauri::command]
pub fn seek_music(state: State<'_, AppState>, position_sec: f32) -> bool {
    state.engine.lock().unwrap().state.music.write().seek(position_sec);
    true
}

#[tauri::command]
pub fn set_music_volume(state: State<'_, AppState>, volume: f32) -> bool {
    state.engine.lock().unwrap().state.music.write().set_volume(volume);
    true
}

#[tauri::command]
pub fn save_profile(state: State<'_, AppState>, profile: crate::profiles::Profile) -> Result<(), String> {
    state.engine.lock().unwrap().profile_storage.save_profile(&profile)
}

#[tauri::command]
pub fn load_profile(state: State<'_, AppState>, profile_id: String) -> Result<crate::profiles::Profile, String> {
    state.engine.lock().unwrap().profile_storage.load_profile(&profile_id)
}

#[tauri::command]
pub fn delete_profile(state: State<'_, AppState>, profile_id: String) -> Result<(), String> {
    state.engine.lock().unwrap().profile_storage.delete_profile(&profile_id)
}

#[tauri::command]
pub fn select_input_device(state: State<'_, AppState>, device_id: String) -> bool {
    *state.engine.lock().unwrap().state.selected_input_id.write() = device_id;
    true
}

#[tauri::command]
pub fn select_output_device(state: State<'_, AppState>, device_id: String) -> bool {
    *state.engine.lock().unwrap().state.selected_output_id.write() = device_id;
    true
}

#[tauri::command]
pub fn select_virtual_device(state: State<'_, AppState>, device_id: String) -> bool {
    *state.engine.lock().unwrap().state.selected_virtual_id.write() = device_id;
    true
}

#[tauri::command]
pub fn set_buffer_size(state: State<'_, AppState>, buffer_size: u32) -> bool {
    state.engine.lock().unwrap().state.buffer_size.store(buffer_size, Ordering::Relaxed);
    true
}

#[tauri::command]
pub fn set_sample_rate(state: State<'_, AppState>, sample_rate: u32) -> bool {
    state.engine.lock().unwrap().state.sample_rate.store(sample_rate, Ordering::Relaxed);
    true
}
```

**Remove dead imports:**
- Remove `use std::sync::Arc;`
- Remove `use crate::hotkeys::{HotkeyBinding, HotkeyManager};`
- Remove `use crate::profiles::Profile;`
- Add `use crate::profiles::Profile;` only in the `save_profile` / `load_profile` / `delete_profile` command block, or use fully qualified paths

#### File: `src/stores/soundboardStore.ts`

Fix `loop` → `loop_enabled` key and remove unused `file_path` from IPC arg:
```typescript
// Before
ipc.invoke('play_sound', { id, file_path: sound.file_path, volume: sound.volume * get().volume, pan: sound.pan, loop: sound.loop });
// After
ipc.invoke('play_sound', { id, volume: sound.volume * get().volume, pan: sound.pan, loop_enabled: sound.loop });
```

---

### Group C — Rust Backend with Real CPAL Streams

#### File: `src-tauri/src/audio/engine.rs`

**Add to `SharedEngineState`:**
```rust
pub selected_input_id: RwLock<String>,
pub selected_output_id: RwLock<String>,
pub selected_virtual_id: RwLock<String>,
pub music_peak_bits: AtomicU32,
pub music_rms_bits: AtomicU32,
pub start_time: std::time::Instant,
```

**Initialize in `SharedEngineState::new()`:**
```rust
selected_input_id: RwLock::new("default-input".into()),
selected_output_id: RwLock::new("default-output".into()),
selected_virtual_id: RwLock::new("vb-cable-in".into()),
music_peak_bits: AtomicU32::new(0),
music_rms_bits: AtomicU32::new(0),
start_time: std::time::Instant::now(),
```

**Update `get_metrics()`:** Replace hardcoded `music_peak: 0.35, music_rms: 0.22` with:
```rust
music_peak: f32::from_bits(self.music_peak_bits.load(Ordering::Relaxed)),
music_rms: f32::from_bits(self.music_rms_bits.load(Ordering::Relaxed)),
```

**Update `process_audio_block()`:** Add music metrics measurement after obtaining music frames:
```rust
let mut max_music = 0.0_f32;
let mut sum_sq_music = 0.0_f32;
// ... inside the frame loop after (music_l, music_r) = music.process_frame():
let music_mono = (music_l + music_r) * 0.5;
max_music = max_music.max(music_mono.abs());
sum_sq_music += music_mono * music_mono;
// ... after frame loop:
let rms_music = (sum_sq_music / count).sqrt();
self.state.music_peak_bits.store(max_music.to_bits(), Ordering::Relaxed);
self.state.music_rms_bits.store(rms_music.to_bits(), Ordering::Relaxed);
```

**Add `start_stream()` method to `AudioEngine`:**

```rust
pub fn start_stream(&mut self) -> Result<(), String> {
    use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
    use ringbuf::HeapRb;

    let host = cpal::default_host();
    let input_device = host.default_input_device()
        .ok_or("No default input device found")?;
    let output_device = host.default_output_device()
        .ok_or("No default output device found")?;

    // Prefer 48000 Hz mono f32 for input
    let in_config = cpal::StreamConfig {
        channels: 1,
        sample_rate: cpal::SampleRate(48000),
        buffer_size: cpal::BufferSize::Fixed(128),
    };

    // Stereo f32 for output
    let out_config = cpal::StreamConfig {
        channels: 2,
        sample_rate: cpal::SampleRate(48000),
        buffer_size: cpal::BufferSize::Fixed(256),
    };

    // Ring buffer: input callback -> output callback
    let ring = HeapRb::<f32>::new(8192);
    let (mut producer, mut consumer) = ring.split();

    let state_in = Arc::clone(&self.state);
    let input_stream = input_device.build_input_stream(
        &in_config,
        move |data: &[f32], _| {
            for &sample in data {
                let _ = producer.push(sample);
            }
        },
        |err| eprintln!("[CPAL Input Error] {:?}", err),
        None,
    ).map_err(|e| e.to_string())?;

    let state_out = Arc::clone(&self.state);
    let output_stream = output_device.build_output_stream(
        &out_config,
        move |data: &mut [f32], _| {
            let frames = data.len() / 2;
            let mut in_buf = vec![0.0f32; frames];
            for s in &mut in_buf {
                *s = consumer.pop().unwrap_or(0.0);
            }
            let mut monitor = vec![0.0f32; frames * 2];
            let mut virtual_out = vec![0.0f32; frames * 2];
            state_out.process_audio_block(&in_buf, &mut monitor, &mut virtual_out);
            for (i, s) in data.iter_mut().enumerate() {
                *s = monitor[i];
            }
        },
        |err| eprintln!("[CPAL Output Error] {:?}", err),
        None,
    ).map_err(|e| e.to_string())?;

    input_stream.play().map_err(|e| e.to_string())?;
    output_stream.play().map_err(|e| e.to_string())?;

    self._input_stream = Some(input_stream);
    self._output_stream = Some(output_stream);
    self.state.is_running.store(true, Ordering::Relaxed);
    Ok(())
}
```

**Add stream fields to `AudioEngine` struct:**
```rust
pub struct AudioEngine {
    pub state: Arc<SharedEngineState>,
    pub profile_storage: ProfileStorage,
    _input_stream: Option<cpal::Stream>,
    _output_stream: Option<cpal::Stream>,
}
```

**`AudioEngine::new()` initializes** `profile_storage` using a path relative to the executable, `_input_stream: None`, `_output_stream: None`

#### File: `src-tauri/src/commands/mod.rs`

**Wrap `AudioEngine` in `Mutex` in `AppState`:**
```rust
pub struct AppState {
    pub engine: std::sync::Mutex<AudioEngine>,
}
```

All commands that previously used `state.engine.state.*` become `state.engine.lock().unwrap().state.*`.

**Update `start_engine`:**
```rust
#[tauri::command]
pub fn start_engine(state: State<'_, AppState>) -> bool {
    match state.engine.lock().unwrap().start_stream() {
        Ok(_) => true,
        Err(e) => {
            eprintln!("[start_engine] CPAL error: {}", e);
            // Fall back to setting the flag anyway so UI stays consistent
            state.engine.lock().unwrap().state.is_running.store(true, Ordering::Relaxed);
            false
        }
    }
}
```

**Update `get_engine_status`** to read selected device IDs from `SharedEngineState` fields instead of hardcoded strings:
```rust
input_device_id: Some(state.engine.lock().unwrap().state.selected_input_id.read().clone()),
output_device_id: Some(state.engine.lock().unwrap().state.selected_output_id.read().clone()),
virtual_device_id: Some(state.engine.lock().unwrap().state.selected_virtual_id.read().clone()),
```

**Update `get_diagnostics`** to use live values:
```rust
engine_uptime_sec: state.engine.lock().unwrap().state.start_time.elapsed().as_secs(),
memory_usage_mb: 0.0, // Platform memory APIs require platform-specific crates; deferred
active_audio_threads: if state.engine.lock().unwrap().state.is_running.load(Ordering::Relaxed) { 3 } else { 1 },
```
All other hardcoded constants (`audio_thread_jitter_us`, `buffer_underruns`, `buffer_overruns`, `processing_load_pct`) remain as `0.0` / `0` as accurate values require profiling instrumentation outside scope.

#### File: `src-tauri/src/lib.rs`

**Update `AppState` construction:**
```rust
.manage(AppState { engine: std::sync::Mutex::new(engine) })
```

**Register all new commands in `generate_handler![]`:**
```rust
commands::seek_music,
commands::set_music_volume,
commands::save_profile,
commands::load_profile,
commands::delete_profile,
commands::select_input_device,
commands::select_output_device,
commands::select_virtual_device,
commands::set_buffer_size,
commands::set_sample_rate,
```

---

### Group D — UI / State Correctness

#### File: `src/stores/recordStore.ts`

Change initial state:
```typescript
// Before
isMonitoring: true,
// After
isMonitoring: false,
```

#### File: `src/services/liveAudio.ts`

Fix operator precedence in robot-voice detection. The corrected condition checks if the pitch algorithm is explicitly `formant_preserved`:
```typescript
// Before (ambiguous precedence, may activate ring mod unintentionally)
const isRobot = config.pitch.algorithm === 'formant_preserved' || config.pitch.semitones === 0 && config.saturation?.curve === 'digital_fuzz';
// After (explicit: algorithm must be formant_preserved to activate robot ring mod)
const isRobot = config.pitch.algorithm === 'formant_preserved';
```

#### File: `src/services/webAudioEngine.ts`

Add `this.stopMusic()` as first line of `playMusicTrack()`:
```typescript
public playMusicTrack(trackIndex: number = 0, volume: number = 0.7) {
    this.ensureContext();
    if (!this.ctx || !this.musicBusGain) return;

    this.stopMusic(); // Clear any existing interval before starting new one
    // ... rest of method unchanged
```

#### File: `src/stores/musicStore.ts`

Add `webAudio.stopMusic()` before `webAudio.playMusicTrack()` in `play()`:
```typescript
play: () => {
    const { playlist, currentTrackIndex, volume } = get();
    const track = playlist[currentTrackIndex];
    if (!track) return;

    webAudio.stopMusic(); // Stop any existing music before starting
    set({ isPlaying: true });
    webAudio.playMusicTrack(currentTrackIndex, volume);
    // ... rest unchanged
```

#### File: `src/app/OnboardingWizard.tsx`

Add `useEffect` to call `refreshDevices` on mount:
```typescript
import React, { useState, useEffect } from 'react';
// ...
const { devices, selectedInputId, selectedOutputId, selectedVirtualId,
        selectInputDevice, selectOutputDevice, selectVirtualDevice,
        refreshDevices } = useDeviceStore();
// ...
useEffect(() => {
    refreshDevices();
}, [refreshDevices]);
```

#### File: `src/app/StatusBar.tsx`

Import `useDeviceStore` and look up the human-readable device name:
```typescript
import { useDeviceStore } from '../stores/deviceStore';
// ...
const { devices } = useDeviceStore();
const inputDevice = devices.find(d => d.id === status.input_device_id);
// ...
// Replace: {status.input_device_id || 'Active Input'}
// With:
{inputDevice?.name || status.input_device_id || 'Active Input'}
```

---

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, write exploratory tests against the **unfixed** code to confirm each bug is reproducible and to verify the root cause hypothesis; then apply the fix and run fix-checking and preservation-checking tests. Property-based tests are used for preservation to generate broad input coverage with minimal test authoring.

---

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate each bug BEFORE implementing the fix. Confirm or refute the root cause analysis.

**Test Plan**: Write unit/integration tests that exercise each bug condition against the unfixed codebase and assert the expected-but-currently-broken behavior. All these tests should FAIL on unfixed code.

**Test Cases:**

1. **Group A — Saturation curve deserialization**: Serialize a `DSPChainConfig` JSON string containing `"curve": "digital_fuzz"`, deserialize into Rust `DSPChainConfig`, assert `saturation.curve == DigitalFuzz` — will fail because `curve` field is absent from `SaturationConfig`

2. **Group A — Pitch algorithm deserialization**: Serialize `"algorithm": "formant_preserved"`, deserialize, assert `pitch.algorithm == FormantPreserved` — will fail because `algorithm` field is absent from `PitchConfig`

3. **Group A — Limiter lookahead deserialization**: Serialize `"lookahead_ms": 5.0`, deserialize, assert `limiter.lookahead_ms == 5.0` — will fail

4. **Group B — Phantom IPC: `set_gate_params`**: Call `voiceStore.updateGate({ threshold_db: -30 })`, inspect the IPC call made, assert command name is `set_dsp_chain` — will fail because it currently calls `set_gate_params`

5. **Group B — Phantom IPC: `loop_enabled` key**: Inspect `ipc.invoke` argument from `soundboardStore.playSound('sb-1')` for a looping sound, assert the argument object contains key `loop_enabled` — will fail because it currently sends `loop`

6. **Group C — CPAL stream not opened**: Call `start_engine` on unfixed code, assert that `process_audio_block` is invoked at least once within 500ms — will fail because no stream is opened

7. **Group C — Hardcoded diagnostics**: Call `get_diagnostics` after 2 seconds, assert `engine_uptime_sec < 10` — will fail because it always returns `2460`

8. **Group C — Hardcoded music metrics**: Call `get_metrics` when `MusicPlayerEngine.is_playing == false`, assert `music_peak == 0.0` — will fail because it returns `0.35`

9. **Group D — OnboardingWizard empty devices**: Mount `OnboardingWizard`, assert `inputDevices.length > 0` after render — will fail because `refreshDevices()` is never called

10. **Group D — StatusBar raw ID**: Render `StatusBar` with `status.input_device_id = "default-input"`, assert displayed text does not equal `"default-input"` — will fail

11. **Group D — Double music interval**: Call `musicStore.play()` twice in succession, assert only one `setInterval` is active in `webAudio` — will fail because two intervals accumulate

12. **Group D — Monitoring default mismatch**: Assert `recordStore.getState().isMonitoring === liveAudio.isMonitoring` at initialization — will fail because store is `true`, engine is `false`

**Expected Counterexamples:**
- Deserialization tests: serde panics or `Default` value used silently for missing fields
- IPC tests: wrong command name observed in intercepted `ipc.invoke` calls
- CPAL test: timeout waiting for audio callback invocations
- Diagnostics/metrics: wrong constant values
- UI tests: empty arrays, raw ID strings, multiple timer instances

---

### Fix Checking

**Goal**: Verify that for all inputs where `isBugCondition(input)` holds, the fixed system produces the expected behavior defined in Requirements 2.1–2.23.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  result := fixedSystem(input)
  ASSERT expectedBehavior(result)
END FOR
```

**Specific fix checks:**

- Rust: deserialize DSPChainConfig with `curve`, `algorithm`, `lookahead_ms` → assert all fields populated correctly
- Rust: call `set_dsp_chain` with all fields → assert `dsp_chain.config` matches exactly
- Rust: `start_engine` → assert `_input_stream` and `_output_stream` are `Some`
- Rust: advance `start_time` 5 seconds → `get_diagnostics().engine_uptime_sec >= 5`
- Rust: `play_music` then `get_metrics` → `music_peak > 0.0`
- Rust: `select_input_device("usb-mic-1")` → `get_engine_status().input_device_id == "usb-mic-1"`
- TS: `voiceStore.updateGate(...)` → verify last `ipc.invoke` call uses `"set_dsp_chain"` not `"set_gate_params"`
- TS: `soundboardStore.playSound('sb-1')` (loop sound) → verify IPC arg has key `loop_enabled`
- TS: `recordStore` initial state → `isMonitoring === false`
- TS: mount `OnboardingWizard` → verify `refreshDevices` called in `useEffect`
- TS: render `StatusBar` with matching device in store → human-readable name displayed
- TS: call `musicStore.play()` twice → only one `setInterval` active

---

### Preservation Checking

**Goal**: Verify that for all inputs where `isBugCondition(input)` is false, the fixed system behaves identically to the original system.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT originalSystem(input) = fixedSystem(input)
END FOR
```

**Testing Approach**: Property-based testing is used for preservation checking because it generates inputs across the entire domain automatically, catching edge cases that manual tests miss, and provides strong assurance that the fix introduces no regressions.

**Test Plan**: For each preserved behavior category, generate random valid inputs and assert identical outputs.

**Preservation Test Cases:**

1. **DSP chain processing is numerically unchanged**: Generate random audio sample arrays. Process through `DSPChain` before and after fix using identical `DSPChainConfig` (with only previously-supported fields). Assert sample-accurate identical output. PBT generates: random f32 samples ∈ [-1, 1], random enabled/disabled flag combinations for each DSP stage.

2. **All registered commands return correct types**: For each command in the pre-fix `generate_handler![]` list, generate random valid argument values. Assert return type and value range are unchanged. PBT generates: random `volume_db` ∈ [-60, 12], random `pan` ∈ [-1, 1], random `channel` from `{mic, music, soundboard}`.

3. **Mixer channel output is unchanged for mic/music/soundboard**: Generate random per-channel gain/pan/mute/solo combinations excluding the `system` channel. Assert `mix_channels()` output is bit-identical. PBT generates: random f32 channel strip configs.

4. **`set_channel_volume` for mic/music/soundboard**: Verify that removing the `system` channel from the frontend store does not affect volume control of the three remaining channels. Generate random `volume_db` values and assert `set_channel_volume` updates the correct channel.

5. **`playMusicTrack()` starts correctly**: Verify that adding `this.stopMusic()` at the top does not change the beat-pattern output when called from a stopped state. Assert that `isMusicPlaying === true` and first beat fires within one interval period.

6. **`voiceStore.selectPreset()` still calls `set_dsp_chain`**: For each of the built-in voice presets, verify `selectPreset(id)` still invokes `ipc.invoke('set_dsp_chain', { chain: ... })` with the full preset config. PBT generates: random preset IDs from the known preset list.

7. **Saturation processing with `SoftClip` is numerically equivalent**: The `SoftClip` curve uses the identical polynomial as the pre-fix `Saturator::process_sample()`. Assert sample-accurate identical output when `curve: SoftClip`. PBT generates: random `drive` ∈ [0.01, 10.0], random `warmth` ∈ [0, 1], random `mix` ∈ [0, 1], random f32 input samples.

8. **Limiter with `lookahead_ms: 0.0`**: The lookahead buffer with zero length should produce output equivalent to the pre-fix limiter (pure peak-follower, no delay). Assert sample-accurate output for `lookahead_ms: 0`. PBT generates: random `ceiling_db` ∈ [-12, 0], random `release_ms` ∈ [5, 500], random f32 bursts.

---

### Unit Tests

- Rust: serde round-trip for `SaturationConfig`, `PitchConfig`, `LimiterConfig` with all new fields
- Rust: `Saturator::process_sample()` for each `SaturationCurve` variant with known input/output pairs
- Rust: `BrickwallLimiter::process_sample()` with lookahead — verify delayed output at index `lookahead_samples`
- Rust: `MusicPlayerEngine::seek()` — verify `phase` is set correctly
- Rust: `SharedEngineState` device ID round-trip via `select_input_device` → `get_engine_status`
- Rust: `get_diagnostics` uptime increases monotonically over successive calls
- TS: `voiceStore` updater functions — verify each calls `ipc.invoke` with command `'set_dsp_chain'`
- TS: `soundboardStore.playSound` — verify `loop_enabled` key present in IPC args
- TS: `recordStore` initial state — verify `isMonitoring === false`
- TS: `musicStore.play()` — verify `webAudio.stopMusic()` called before `webAudio.playMusicTrack()`

### Property-Based Tests

- Generate random `DSPChainConfig` JSON payloads; assert Rust deserialization never panics regardless of field presence/absence (graceful serde defaults)
- Generate random audio sample buffers; assert `DSPChain::process_sample()` output is within [-1.1, 1.1] for all inputs (limiter holds)
- Generate random `SaturationCurve` variants with random drive values; assert output is finite and within [-2.0, 2.0]
- Generate random mixer configs (random gains, pan values, mute/solo combinations for mic/music/soundboard); assert `mix_channels()` output is finite
- Generate random sequences of `voiceStore` update calls; assert the Zustand `dspChain` state and the last `ipc.invoke` argument are always consistent (no stale state divergence)
- Generate random sequences of `musicStore.play()` / `pause()` / `nextTrack()` calls; assert only one `musicInterval` is active at any time

### Integration Tests

- Start Tauri app, open `OnboardingWizard` → assert device dropdowns are populated
- Start Tauri app, drag noise gate threshold slider → assert `get_engine_status` reflects the change was applied (via `set_dsp_chain` reaching `dsp_chain.config.gate`)
- Select "Digital Fuzz" saturation curve → apply DSP to a test signal → assert output waveform shows hard-clipping characteristics (peak amplitude at ±1.0 with harmonic content)
- Select "Formant Preserved" pitch algorithm → assert ring modulator activates (robot voice audible)
- Play music track → observe `StatusBar` music meter shows non-zero peak
- Play then immediately change track → assert no doubling of audio beat patterns
- Verify `StatusBar` shows human-readable device name after device selection in `OnboardingWizard`
- Start engine → verify CPAL stream opens (no error dialog, `is_running === true`, metrics show non-zero signal within 2 seconds of speaking)
