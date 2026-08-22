# Implementation Plan

- [ ] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - VoiceLab Pro 25-Defect System Audit
  - **CRITICAL**: This test MUST FAIL on unfixed code — failure confirms the bugs exist
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior — it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate each bug condition in all four groups (A, B, C, D)
  - **Scoped PBT Approach**: For deterministic bugs, scope the property to concrete failing cases to ensure reproducibility
  - **Group A — Rust struct field deserialization (isBugCondition: send_dsp_chain_with_curve / algorithm / lookahead)**:
    - Serialize DSPChainConfig JSON with `"curve": "digital_fuzz"` → deserialize into Rust `DSPChainConfig` → assert `saturation.curve == DigitalFuzz` (will FAIL: field missing from SaturationConfig)
    - Serialize JSON with `"algorithm": "formant_preserved"` → deserialize → assert `pitch.algorithm == FormantPreserved` (will FAIL: field missing from PitchConfig)
    - Serialize JSON with `"lookahead_ms": 5.0` → deserialize → assert `limiter.lookahead_ms == 5.0` (will FAIL: field missing from LimiterConfig)
  - **Group B — Phantom IPC commands (isBugCondition: invoke_individual_dsp_command)**:
    - Intercept IPC calls from `voiceStore.updateGate({ threshold_db: -30 })` → assert command name is `set_dsp_chain` not `set_gate_params` (will FAIL: wrong command)
    - Intercept IPC call from `soundboardStore.playSound('sb-1')` for a looping sound → assert arg object has key `loop_enabled` (will FAIL: sends `loop` instead)
    - Assert `settingsStore.addHotkey()` does NOT call `register_hotkey` (will FAIL: phantom call present)
    - Assert `mixerStore.setMasterLimiter()` does NOT call `set_master_limiter` (will FAIL: phantom call present)
    - Assert `mixerStore.toggleChannelRouteMonitor()` does NOT call `set_channel_routing` (will FAIL: phantom call present)
  - **Group C — Backend inertia (isBugCondition: call_start_engine / call_get_diagnostics / call_get_metrics)**:
    - Call `start_engine` → assert `_input_stream` and `_output_stream` are `Some` (will FAIL: no CPAL stream opened)
    - Call `get_diagnostics` with elapsed time < 10s → assert `engine_uptime_sec < 100` (will FAIL: always returns 2460)
    - Set `MusicPlayerEngine.is_playing = false` → call `get_metrics` → assert `music_peak == 0.0` (will FAIL: always 0.35)
    - Assert Rust project compiles with zero unused-import warnings in `commands/mod.rs` (will FAIL: HotkeyManager, Profile, Arc unused)
  - **Group D — UI/state correctness (isBugCondition: mount_OnboardingWizard / render_StatusBar_mic_label / etc.)**:
    - Mount `OnboardingWizard` without prior `refreshDevices()` call → assert `inputDevices.length > 0` after render (will FAIL: empty)
    - Render `StatusBar` with `status.input_device_id = "default-input"` → assert displayed text is NOT `"default-input"` (will FAIL: raw ID shown)
    - Assert `recordStore` initial state: `isMonitoring === liveAudio.isMonitoring` (will FAIL: store is `true`, engine is `false`)
    - Call `musicStore.play()` twice → assert only one `setInterval` active in `webAudio` (will FAIL: two accumulate)
    - Evaluate robot-voice condition with only `algorithm === 'formant_preserved'` true → assert ring mod NOT activated when saturation.curve is not digital_fuzz (will FAIL: ambiguous precedence)
  - Run all tests on UNFIXED code
  - **EXPECTED OUTCOME**: Tests FAIL (this is correct — it proves all 25 bugs exist)
  - Document counterexamples found to understand root causes
  - Mark task complete when tests are written, run, and all failures are documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 1.13, 1.14, 1.15, 1.16, 1.17, 1.18, 1.19, 1.20, 1.21, 1.22, 1.23, 1.24, 1.25, 1.26, 1.27, 1.28, 1.29, 1.30, 1.31_

- [ ] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - All Non-Buggy Behaviors Unchanged Across Fix
  - **IMPORTANT**: Follow observation-first methodology — run UNFIXED code with non-buggy inputs and observe outputs
  - **Non-bug condition inputs (isBugCondition returns false)**:
    - `voiceStore.selectPreset('natural')` → observe it calls `set_dsp_chain` with full config → record as baseline
    - `set_bypass(true)` / `set_mute(true)` → observe `AtomicBool` updated correctly → record as baseline
    - `set_dsp_chain(fullConfig)` → observe `dsp_chain.config` updated → record as baseline
    - `process_audio_block` with test signal → observe DSP chain processes in order: gate → EQ → pitch → compressor → saturation → reverb → delay → limiter → record as baseline
    - `play_sound` / `stop_sound` / `stop_all_sounds` → observe SoundboardEngine delegated → record as baseline
    - `play_music` / `pause_music` / `stop_music` → observe MusicPlayerEngine delegated → record as baseline
    - `set_channel_volume/pan/mute/solo` for `mic`, `music`, `soundboard` → observe correct channel updates → record as baseline
    - `liveAudio.startMicrophone()` → observe mic stream opened with echo/noise constraints → record as baseline
    - `liveAudio.startRecording()` / `stopRecording()` → observe Blob/URL returned → record as baseline
    - `recordStore.runEchoTest()` → observe records then plays back → record as baseline
    - `OnboardingWizard.handleFinish()` → observe `setOnboardingCompleted(true)` and `startEngine()` called → record as baseline
    - `settingsStore.setTheme('dark')` → observe `dark` class toggled on `document.documentElement` → record as baseline
    - `profileStore.duplicateProfile(id)` → observe deep-clone, new id, append, set active → record as baseline
  - Write property-based tests from observations:
    - **PBT**: Generate random `DSPChainConfig` with only previously-supported fields (no `curve`/`algorithm`/`lookahead_ms`) → assert `set_dsp_chain` round-trip applies identically in fixed and unfixed code
    - **PBT**: Generate random audio sample arrays ∈ [-1, 1] → process through `DSPChain` → assert output is finite and within [-1.1, 1.1] (limiter holds)
    - **PBT**: Generate random `SaturationCurve::SoftClip` configs (drive 0.01–10.0, warmth 0–1, mix 0–1) → assert `Saturator::process_sample()` is numerically identical before/after fix (SoftClip path unchanged)
    - **PBT**: Generate random `LimiterConfig` with `lookahead_ms: 0.0` → assert output equivalent to unfixed limiter (zero lookahead = no delay added)
    - **PBT**: Generate random mixer channel configs for `mic`/`music`/`soundboard` (excluding `system`) → assert `mix_channels()` output is finite and unchanged
    - **PBT**: Generate random sequences of `voiceStore.selectPreset(id)` calls → assert command `set_dsp_chain` is always invoked with full config
    - **PBT**: Generate random `volume_db` ∈ [-60, 12] and `pan` ∈ [-1, 1] for `mic`/`music`/`soundboard` channels → assert `set_channel_volume/pan` updates correct channel
    - **PBT**: Generate random sequences of `musicStore.play()` / `pause()` / `nextTrack()` → after fix assert only one `musicInterval` active at any time (verifies no regression from the stopMusic-first change)
    - **PBT**: For any input where `isBugCondition(input) === false` → assert `originalSystem(input) === fixedSystem(input)` (no behavioral change)
  - Run all property-based tests on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS on UNFIXED code (confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13, 3.14, 3.15_

- [ ] 3. Group A — Fix Rust/TypeScript type mismatches (missing struct fields)

  - [ ] 3.1 Add `SaturationCurve` enum and `curve` field to `SaturationConfig` in `saturation.rs`
    - Add `SaturationCurve` enum with variants `SoftClip`, `Tube`, `Tape`, `DigitalFuzz` and `#[serde(rename_all = "snake_case")]`
    - Add `impl Default for SaturationCurve` returning `SaturationCurve::SoftClip`
    - Add `pub curve: SaturationCurve` field to `SaturationConfig` struct with `#[serde(default)]`
    - Update `Saturator::process_sample()` to branch on `self.config.curve`: SoftClip → existing `1.5*x - 0.5*x³` poly; Tube → `tanh(x * gain)`; Tape → `x / (1.0 + x.abs())`; DigitalFuzz → hard clip ±1.0 then add `x + 0.3*x³ - 0.1*x⁵`
    - _Bug_Condition: isBugCondition(send_dsp_chain_with_curve) — SaturationConfig.curve IS MISSING_
    - _Expected_Behavior: Rust deserializes and stores curve value; Saturator branches on curve variant_
    - _Preservation: SoftClip path must produce numerically identical output to pre-fix processor (Requirement 3.3, 3.4)_
    - _Requirements: 2.1_

  - [ ] 3.2 Add `PitchAlgorithm` enum and `algorithm` field to `PitchConfig` in `pitch.rs`
    - Add `PitchAlgorithm` enum with variants `Granular`, `PhaseVocoder`, `FormantPreserved` and `#[serde(rename_all = "snake_case")]`
    - Add `impl Default for PitchAlgorithm` returning `PitchAlgorithm::Granular`
    - Add `pub algorithm: PitchAlgorithm` field to `PitchConfig` struct with `#[serde(default)]`
    - No change to `PitchShifter::process_sample()` — all three variants use the existing granular implementation; field is stored for future differentiation
    - _Bug_Condition: isBugCondition(send_dsp_chain_with_algorithm) — PitchConfig.algorithm IS MISSING_
    - _Expected_Behavior: Rust deserializes and stores algorithm value; existing granular processing unchanged_
    - _Preservation: PitchShifter numerical output must be identical for all previously-supported inputs (Requirement 3.4)_
    - _Requirements: 2.2_

  - [ ] 3.3 Add `lookahead_ms` field and lookahead buffer to `LimiterConfig` / `BrickwallLimiter` in `limiter.rs`
    - Add `pub lookahead_ms: f32` to `LimiterConfig` (default `3.0`) with `#[serde(default)]`
    - Update `LimiterConfig::default()` to include `lookahead_ms: 3.0`
    - Add `lookahead_buf: Vec<f32>`, `lookahead_pos: usize`, `lookahead_samples: usize` fields to `BrickwallLimiter`
    - In `recalculate()`: compute `lookahead_samples = (config.lookahead_ms * 0.001 * sample_rate) as usize`, resize `lookahead_buf` to `lookahead_samples.max(1)`
    - In `process_sample()`: write `input` into `lookahead_buf[lookahead_pos]`, read from `lookahead_samples` positions ago, advance `lookahead_pos` circularly, apply gain reduction to delayed sample
    - In `reset()`: clear `lookahead_buf` with zeros
    - Update `LimiterConfig::set_config` to also call `recalculate()` (already done via existing pattern)
    - _Bug_Condition: isBugCondition(send_dsp_chain_with_lookahead) — LimiterConfig.lookahead_ms IS MISSING_
    - _Expected_Behavior: Rust deserializes, stores, and applies lookahead; 0.0ms lookahead produces equivalent output to pre-fix limiter_
    - _Preservation: BrickwallLimiter with lookahead_ms 0.0 must produce equivalent output; ceiling enforcement unchanged (Requirement 3.4)_
    - _Requirements: 2.3_

  - [ ] 3.4 Update existing Rust test in `dsp/mod.rs` for limiter to pass `lookahead_ms`
    - Update `test_limiter_brickwall_ceiling` test in `dsp/mod.rs` to pass `lookahead_ms: 0.0` in `LimiterConfig` so it compiles with the new required field
    - _Requirements: 2.3_

- [ ] 4. Group C — Real Rust audio backend (CPAL streams, live diagnostics, live metrics)

  - [ ] 4.1 Add new atomic fields and `start_time` to `SharedEngineState` in `audio/engine.rs`
    - Add `pub selected_input_id: RwLock<String>` to `SharedEngineState`
    - Add `pub selected_output_id: RwLock<String>` to `SharedEngineState`
    - Add `pub selected_virtual_id: RwLock<String>` to `SharedEngineState`
    - Add `pub music_peak_bits: AtomicU32` to `SharedEngineState`
    - Add `pub music_rms_bits: AtomicU32` to `SharedEngineState`
    - Add `pub start_time: std::time::Instant` to `SharedEngineState`
    - Initialize all new fields in `SharedEngineState::new()`: selected IDs to "default-input"/"default-output"/"vb-cable-in", music bits to 0, start_time to `std::time::Instant::now()`
    - _Bug_Condition: isBugCondition(call_get_engine_status) — device_ids ARE hardcoded_literals; isBugCondition(call_get_diagnostics) — values ARE hardcoded_constants_
    - _Expected_Behavior: Selected device IDs and diagnostics derived from live SharedEngineState fields_
    - _Requirements: 2.14, 2.15_

  - [ ] 4.2 Fix `get_metrics()` to use live music peak/rms atomics
    - Replace hardcoded `music_peak: 0.35, music_rms: 0.22` in `SharedEngineState::get_metrics()` with reads from `music_peak_bits` / `music_rms_bits` atomics using `f32::from_bits()`
    - _Bug_Condition: isBugCondition(call_get_metrics) — music_peak/rms ARE hardcoded_0_35_0_22_
    - _Expected_Behavior: music_peak and music_rms reflect actual MusicPlayerEngine state; return 0.0 when not playing_
    - _Preservation: All other metrics fields (mic_peak, mic_rms, master_peak, etc.) unchanged (Requirement 3.4)_
    - _Requirements: 2.17_

  - [ ] 4.3 Update `process_audio_block()` to measure and store music peak/rms
    - After obtaining `(music_l, music_r)` from `music.process_frame()` in the frame loop, compute `music_mono = (music_l + music_r) * 0.5`, accumulate `max_music` and `sum_sq_music`
    - After the frame loop: compute `rms_music = (sum_sq_music / count).sqrt()`, store to `music_peak_bits` and `music_rms_bits` with `Ordering::Relaxed`
    - _Bug_Condition: isBugCondition(call_get_metrics) — music metrics not derived from actual engine state_
    - _Expected_Behavior: get_metrics returns live music peak/rms values derived from MusicPlayerEngine frame output_
    - _Preservation: Existing mic/master metric measurement logic unchanged (Requirement 3.4)_
    - _Requirements: 2.17_

  - [ ] 4.4 Add stream handle fields to `AudioEngine` and implement `start_stream()` in `audio/engine.rs`
    - Add `_input_stream: Option<cpal::Stream>` and `_output_stream: Option<cpal::Stream>` fields to `AudioEngine` struct
    - Initialize both to `None` in `AudioEngine::new()`
    - Implement `pub fn start_stream(&mut self) -> Result<(), String>` method:
      - Use `cpal::default_host()` to get `input_device` and `output_device`
      - Configure `in_config`: 1 channel, 48000 Hz, 128 buffer (f32 format)
      - Configure `out_config`: 2 channels, 48000 Hz, 256 buffer (f32 format)
      - Create `HeapRb::<f32>::new(8192)` ring buffer, split into producer/consumer
      - Build input stream: push each sample to producer; log errors
      - Build output stream: pop samples from consumer into `in_buf`; call `state_out.process_audio_block(&in_buf, &mut monitor, &mut virtual_out)`; copy monitor to output data
      - Call `.play()` on both streams
      - Store streams in `_input_stream` / `_output_stream` (keeps them alive)
      - Set `is_running` to `true`
    - _Bug_Condition: isBugCondition(call_start_engine) — NO cpal_stream_opened, process_audio_block never called_
    - _Expected_Behavior: start_engine opens real CPAL input/output streams; audio thread calls process_audio_block for each buffer_
    - _Preservation: process_audio_block DSP processing logic unchanged (Requirement 3.4)_
    - _Requirements: 2.16_

  - [ ] 4.5 Wrap `AudioEngine` in `Mutex` in `AppState` in `commands/mod.rs`
    - Change `AppState` definition from `pub engine: AudioEngine` to `pub engine: std::sync::Mutex<AudioEngine>`
    - Update all command functions that access `state.engine.state.*` to use `state.engine.lock().unwrap().state.*`
    - Update all command functions that access `state.engine.enumerate_devices()` to use `state.engine.lock().unwrap().enumerate_devices()`
    - Update lib.rs `AppState` construction to wrap engine: `.manage(AppState { engine: std::sync::Mutex::new(engine) })`
    - _Bug_Condition: isBugCondition(call_start_engine) — start_stream requires &mut self which requires Mutex_
    - _Expected_Behavior: All commands continue to work via mutex guard; start_stream can mutate AudioEngine_
    - _Preservation: All existing command return types and behaviors unchanged (Requirements 3.2, 3.5, 3.6, 3.7, 3.8)_
    - _Requirements: 2.16_

  - [ ] 4.6 Update `start_engine` command to call `start_stream()` in `commands/mod.rs`
    - Replace the single `state.engine.lock().unwrap().state.is_running.store(true, ...)` line with a call to `start_stream()`
    - On `Ok(_)`: return `true`
    - On `Err(e)`: log the CPAL error, fall back to setting `is_running = true` (UI consistency), return `false`
    - _Bug_Condition: isBugCondition(call_start_engine) — start_engine sets flag but opens no CPAL stream_
    - _Expected_Behavior: start_engine opens real CPAL streams; logs error gracefully if device unavailable_
    - _Requirements: 2.16_

  - [ ] 4.7 Update `get_engine_status` command to use live device IDs from SharedEngineState
    - Replace hardcoded `input_device_id: Some("default-input".into())` with `Some(state.engine.lock().unwrap().state.selected_input_id.read().clone())`
    - Replace hardcoded `output_device_id: Some("default-output".into())` with `Some(state.engine.lock().unwrap().state.selected_output_id.read().clone())`
    - Replace hardcoded `virtual_device_id: Some("vb-cable-in".into())` with `Some(state.engine.lock().unwrap().state.selected_virtual_id.read().clone())`
    - _Bug_Condition: isBugCondition(call_get_engine_status) — device_ids ARE hardcoded_literals_
    - _Expected_Behavior: get_engine_status returns currently selected device IDs from SharedEngineState_
    - _Requirements: 2.15_

  - [ ] 4.8 Update `get_diagnostics` command to use live values
    - Replace `engine_uptime_sec: 2460` with `state.engine.lock().unwrap().state.start_time.elapsed().as_secs()`
    - Replace `memory_usage_mb: 42.4` with `0.0` (platform memory APIs deferred; removes the false constant)
    - Replace `active_audio_threads: 3` with `if state.engine.lock().unwrap().state.is_running.load(Ordering::Relaxed) { 3 } else { 1 }`
    - Keep `audio_thread_jitter_us`, `buffer_underruns`, `buffer_overruns`, `processing_load_pct` as `0.0`/`0` (require profiling instrumentation outside scope)
    - _Bug_Condition: isBugCondition(call_get_diagnostics) — values ARE hardcoded_constants_
    - _Expected_Behavior: engine_uptime_sec increases monotonically; active_audio_threads reflects is_running state_
    - _Requirements: 2.14_

  - [ ] 4.9 Remove unused imports from `commands/mod.rs`
    - Remove `use std::sync::Arc;`
    - Remove `use crate::hotkeys::{HotkeyBinding, HotkeyManager};`
    - Remove `use crate::profiles::Profile;` from the top-level import block (will be re-added in new command scope)
    - Verify Rust project compiles with zero unused-import warnings in `commands/mod.rs`
    - _Bug_Condition: isBugCondition(compile_commands_mod) — unused_imports_present_
    - _Expected_Behavior: Zero unused-import warnings on compile_
    - _Requirements: 2.13_

- [ ] 5. Group B backend — Add new Rust commands for phantom IPC targets

  - [ ] 5.1 Add `seek_music` and `set_music_volume` commands to `commands/mod.rs`
    - Add `seek()` method to `MusicPlayerEngine` in `music/mod.rs`: `pub fn seek(&mut self, position_sec: f32) { self.phase = position_sec * self.sample_rate; }`
    - Add `#[tauri::command] pub fn seek_music(state: State<'_, AppState>, position_sec: f32) -> bool` that calls `state.engine.lock().unwrap().state.music.write().seek(position_sec)`, returns `true`
    - Add `#[tauri::command] pub fn set_music_volume(state: State<'_, AppState>, volume: f32) -> bool` that calls `state.engine.lock().unwrap().state.music.write().set_volume(volume)`, returns `true`
    - _Bug_Condition: isBugCondition(invoke_seek_music) and isBugCondition(invoke_set_music_volume) — commands NOT IN generate_handler![]_
    - _Expected_Behavior: seek_music and set_music_volume resolve successfully and update MusicPlayerEngine_
    - _Preservation: play_music / pause_music / stop_music delegation unchanged (Requirement 3.6)_
    - _Requirements: 2.8, 2.9_

  - [ ] 5.2 Add `save_profile`, `load_profile`, `delete_profile` commands to `commands/mod.rs`
    - Add `use crate::profiles::Profile;` scoped to the profile command block (or use fully-qualified path)
    - Add `#[tauri::command] pub fn save_profile(state: State<'_, AppState>, profile: Profile) -> Result<(), String>` that calls `state.engine.lock().unwrap().profile_storage.save_profile(&profile)`
    - Add `#[tauri::command] pub fn load_profile(state: State<'_, AppState>, profile_id: String) -> Result<Profile, String>` that calls `state.engine.lock().unwrap().profile_storage.load_profile(&profile_id)`
    - Add `#[tauri::command] pub fn delete_profile(state: State<'_, AppState>, profile_id: String) -> Result<(), String>` that calls `state.engine.lock().unwrap().profile_storage.delete_profile(&profile_id)`
    - Add `profile_storage: ProfileStorage` field to `AudioEngine` struct; initialize in `AudioEngine::new()` using a path relative to the executable (e.g. `std::env::current_exe().unwrap().parent().unwrap().join("profiles")`)
    - _Bug_Condition: isBugCondition(invoke_profile_operation) — save_profile/load_profile/delete_profile NOT IN generate_handler![]_
    - _Expected_Behavior: Profile CRUD commands resolve successfully and persist to filesystem via ProfileStorage_
    - _Requirements: 2.10_

  - [ ] 5.3 Add `select_input_device`, `select_output_device`, `select_virtual_device`, `set_buffer_size`, `set_sample_rate` commands to `commands/mod.rs`
    - Add `#[tauri::command] pub fn select_input_device(state: State<'_, AppState>, device_id: String) -> bool` that writes to `state.engine.lock().unwrap().state.selected_input_id`
    - Add `#[tauri::command] pub fn select_output_device(state: State<'_, AppState>, device_id: String) -> bool` that writes to `state.engine.lock().unwrap().state.selected_output_id`
    - Add `#[tauri::command] pub fn select_virtual_device(state: State<'_, AppState>, device_id: String) -> bool` that writes to `state.engine.lock().unwrap().state.selected_virtual_id`
    - Add `#[tauri::command] pub fn set_buffer_size(state: State<'_, AppState>, buffer_size: u32) -> bool` that stores to `state.engine.lock().unwrap().state.buffer_size`
    - Add `#[tauri::command] pub fn set_sample_rate(state: State<'_, AppState>, sample_rate: u32) -> bool` that stores to `state.engine.lock().unwrap().state.sample_rate`
    - _Bug_Condition: isBugCondition(invoke_device_selection) — device/buffer/rate commands NOT IN generate_handler![]_
    - _Expected_Behavior: Device selection and audio config commands resolve successfully in real Tauri context_
    - _Requirements: 2.11_

  - [ ] 5.4 Register all new commands in `tauri::generate_handler![]` in `lib.rs`
    - Add to `generate_handler![]`: `commands::seek_music`, `commands::set_music_volume`
    - Add to `generate_handler![]`: `commands::save_profile`, `commands::load_profile`, `commands::delete_profile`
    - Add to `generate_handler![]`: `commands::select_input_device`, `commands::select_output_device`, `commands::select_virtual_device`
    - Add to `generate_handler![]`: `commands::set_buffer_size`, `commands::set_sample_rate`
    - _Bug_Condition: isBugCondition(invoke_*) — multiple commands NOT IN generate_handler![]_
    - _Expected_Behavior: All newly-added command functions are reachable from Tauri IPC_
    - _Requirements: 2.8, 2.9, 2.10, 2.11_

- [ ] 6. Group B frontend — Fix TypeScript store IPC calls

  - [ ] 6.1 Fix `voiceStore.ts` — replace all phantom individual DSP commands with `set_dsp_chain`
    - In `updateGate`: remove `ipc.invoke('set_gate_params', newGate)`, add `ipc.invoke('set_dsp_chain', { chain: newChain })` after building `newChain`
    - In `updateEQBand`: remove `ipc.invoke('set_eq_bands', { bands: newBands })`, add `ipc.invoke('set_dsp_chain', { chain: newChain })`
    - In `updatePitch`: remove `ipc.invoke('set_pitch_params', newPitch)`, add `ipc.invoke('set_dsp_chain', { chain: newChain })`
    - In `updateCompressor`: remove `ipc.invoke('set_compressor_params', newComp)`, add `ipc.invoke('set_dsp_chain', { chain: newChain })`
    - In `updateSaturation`: remove `ipc.invoke('set_saturation_params', newSat)`, add `ipc.invoke('set_dsp_chain', { chain: newChain })`
    - In `updateReverb`: remove `ipc.invoke('set_reverb_params', newRev)`, add `ipc.invoke('set_dsp_chain', { chain: newChain })`
    - In `updateDelay`: remove `ipc.invoke('set_delay_params', newDel)`, add `ipc.invoke('set_dsp_chain', { chain: newChain })`
    - In `updateLimiter`: remove `ipc.invoke('set_limiter_params', newLim)`, add `ipc.invoke('set_dsp_chain', { chain: newChain })`
    - `setInputGain` and `setOutputGain` already use `set_input_gain`/`set_output_gain` (registered commands) — verify they are correct, no change needed
    - _Bug_Condition: isBugCondition(invoke_individual_dsp_command) — set_gate_params/set_eq_bands/set_pitch_params/set_compressor_params/set_saturation_params/set_reverb_params/set_delay_params/set_limiter_params NOT IN generate_handler![]_
    - _Expected_Behavior: All DSP sub-updaters invoke set_dsp_chain with full updated config; dsp_chain state and IPC arg remain consistent_
    - _Preservation: voiceStore.selectPreset() still calls set_dsp_chain with full preset config (Requirement 3.1)_
    - _Requirements: 2.4_

  - [ ] 6.2 Fix `settingsStore.ts` — remove phantom hotkey IPC calls
    - In `addHotkey`: remove `ipc.invoke('register_hotkey', ...)` — hotkey bindings are frontend-only state read directly by the `handleKeyDown` listener in `App.tsx`
    - In `removeHotkey`: remove `ipc.invoke('unregister_hotkey', { hotkey_id: id })`
    - In `toggleHotkey`: remove both `ipc.invoke('register_hotkey', ...)` and `ipc.invoke('unregister_hotkey', ...)` calls
    - _Bug_Condition: isBugCondition(invoke_hotkey_register) — register_hotkey/unregister_hotkey NOT IN generate_handler![]_
    - _Expected_Behavior: Hotkey state mutations are pure frontend Zustand state; no phantom IPC errors_
    - _Preservation: settingsStore.setTheme() class toggling unchanged (Requirement 3.13); hotkey array mutations unchanged_
    - _Requirements: 2.5_

  - [ ] 6.3 Fix `mixerStore.ts` — remove `system` channel and phantom routing/limiter IPC calls
    - Remove `system` entry from `defaultChannels` object entirely
    - In `toggleChannelRouteMonitor`: remove `ipc.invoke('set_channel_routing', ...)` — routing is frontend-only state
    - In `toggleChannelRouteVirtual`: remove `ipc.invoke('set_channel_routing', ...)` — routing is frontend-only state
    - In `setMasterLimiter`: remove `ipc.invoke('set_master_limiter', { enabled })` — master limiter is part of DSP chain, not a separate mixer command
    - _Bug_Condition: isBugCondition(set_channel_volume_system) — channel "system" NOT IN mixer.channels; isBugCondition(invoke_channel_routing) and isBugCondition(invoke_master_limiter) — commands NOT registered_
    - _Expected_Behavior: Only mic/music/soundboard channels in mixer; no phantom IPC calls from routing/limiter toggles_
    - _Preservation: set_channel_volume/pan/mute/solo for mic/music/soundboard channels unchanged (Requirement 3.7)_
    - _Requirements: 2.6, 2.7, 2.18_

  - [ ] 6.4 Fix `types/index.ts` — remove `'system'` from `MixerChannel.id` union type
    - Change `id: 'mic' | 'music' | 'soundboard' | 'system'` to `id: 'mic' | 'music' | 'soundboard'`
    - _Bug_Condition: isBugCondition(set_channel_volume_system) — type allows 'system' which has no backend channel_
    - _Expected_Behavior: TypeScript type system enforces only valid channel IDs; 'system' no longer expressible_
    - _Requirements: 2.18_

  - [ ] 6.5 Fix `soundboardStore.ts` — correct `loop` → `loop_enabled` key in `play_sound` IPC arg
    - In `playSound`: change `ipc.invoke('play_sound', { id, file_path: sound.file_path, volume: ..., pan: sound.pan, loop: sound.loop })` to `ipc.invoke('play_sound', { id, volume: ..., pan: sound.pan, loop_enabled: sound.loop })`
    - Remove `file_path` from the IPC arg (Rust `play_sound` command does not accept `file_path`)
    - _Bug_Condition: isBugCondition(play_sound_with_loop_key) — arg_key IS "loop" NOT "loop_enabled"_
    - _Expected_Behavior: Rust play_sound receives loop_enabled correctly; loop flag forwarded to SoundboardEngine_
    - _Preservation: playSound/stopSound/stopAllSounds delegation to SoundboardEngine unchanged (Requirement 3.5)_
    - _Requirements: 2.12_

- [ ] 7. Group D — Fix UI / state correctness defects

  - [ ] 7.1 Fix `recordStore.ts` — align `isMonitoring` default with `liveAudio.isMonitoring`
    - Change `isMonitoring: true` to `isMonitoring: false` in initial store state
    - _Bug_Condition: isBugCondition(initialize_recordStore) — isMonitoring IS true != liveAudio.isMonitoring (false)_
    - _Expected_Behavior: UI monitoring toggle and audio engine monitoring state are synchronized from startup_
    - _Preservation: toggleMonitoring() behavior and liveAudio.setMonitoring() call unchanged (Requirement 3.9)_
    - _Requirements: 2.23_

  - [ ] 7.2 Fix `liveAudio.ts` — correct operator precedence in robot-voice detection
    - Replace the ambiguous condition: `const isRobot = config.pitch.algorithm === 'formant_preserved' || config.pitch.semitones === 0 && config.saturation?.curve === 'digital_fuzz';`
    - With explicit intent (algorithm must be formant_preserved to activate ring modulator): `const isRobot = config.pitch.algorithm === 'formant_preserved';`
    - _Bug_Condition: isBugCondition(evaluate_robot_voice_condition) — operator_precedence_bug A || B && C evaluates as A || (B&&C) when intent is (A||B)&&C_
    - _Expected_Behavior: Ring modulator activates only when pitch.algorithm is formant_preserved; no unintentional activation_
    - _Preservation: liveAudio.startMicrophone() stream wiring and all other DSP node connections unchanged (Requirement 3.9)_
    - _Requirements: 2.19_

  - [ ] 7.3 Fix `webAudioEngine.ts` — prevent double music interval in `playMusicTrack()`
    - Add `this.stopMusic();` as the first line of `playMusicTrack()` body (after the null guard), before `this.musicCurrentTrack = trackIndex`
    - This clears any existing `musicInterval` before creating a new one
    - _Bug_Condition: isBugCondition(play_music_while_playing) — previous_interval NOT cleared before creating new one_
    - _Expected_Behavior: Only one setInterval beat loop active at any time; no audio doubling or tempo glitching_
    - _Preservation: playMusicTrack() beat-pattern output unchanged when called from stopped state (Requirement 3.6)_
    - _Requirements: 2.22_

  - [ ] 7.4 Fix `musicStore.ts` — call `webAudio.stopMusic()` before `webAudio.playMusicTrack()` in `play()`
    - In the `play` action, add `webAudio.stopMusic();` immediately before `webAudio.playMusicTrack(currentTrackIndex, volume);`
    - _Bug_Condition: isBugCondition(play_music_while_playing) — webAudio.playMusicTrack() invoked without stopping prior instance_
    - _Expected_Behavior: Previous music track always stopped before new track starts; no overlapping intervals_
    - _Preservation: musicStore.play() continues to set isPlaying, invoke play_music IPC, and start the progress timer (Requirement 3.6)_
    - _Requirements: 2.22_

  - [ ] 7.5 Fix `OnboardingWizard.tsx` — call `refreshDevices()` in `useEffect` on mount
    - Import `useEffect` from React: change `import React, { useState }` to `import React, { useState, useEffect }`
    - Destructure `refreshDevices` from `useDeviceStore()` alongside existing destructured values
    - Add `useEffect(() => { refreshDevices(); }, [refreshDevices]);` after the store hook calls
    - _Bug_Condition: isBugCondition(mount_OnboardingWizard) — refreshDevices() NOT called, devices array is empty_
    - _Expected_Behavior: Device dropdowns populated before user reaches device selection steps_
    - _Preservation: OnboardingWizard.handleFinish() continues to call setOnboardingCompleted(true) and startEngine() (Requirement 3.12)_
    - _Requirements: 2.20_

  - [ ] 7.6 Fix `StatusBar.tsx` — display human-readable device name instead of raw device ID
    - Import `useDeviceStore` from `'../stores/deviceStore'`
    - Destructure `const { devices } = useDeviceStore();` inside the component
    - Add lookup: `const inputDevice = devices.find(d => d.id === status.input_device_id);`
    - Replace `{status.input_device_id || 'Active Input'}` with `{inputDevice?.name || status.input_device_id || 'Active Input'}`
    - _Bug_Condition: isBugCondition(render_StatusBar_mic_label) — raw_device_id DISPLAYED instead_of_name_
    - _Expected_Behavior: StatusBar shows human-readable device name (e.g. "Microphone (Realtek(R) Audio)"); falls back to raw ID only when device not found in list_
    - _Preservation: All other StatusBar elements (AudioMeter, virtual status, master meter) unchanged_
    - _Requirements: 2.21_

- [ ] 8. Fix for VoiceLab Pro 25-Defect System Audit

  - [ ] 8.1 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - VoiceLab Pro 25-Defect System Audit
    - **IMPORTANT**: Re-run the SAME test from task 1 — do NOT write a new test
    - The test from task 1 encodes the expected behavior for all 25 bug conditions
    - Run all exploration tests (Group A serde tests, Group B IPC intercept tests, Group C engine tests, Group D UI tests)
    - **EXPECTED OUTCOME**: All tests PASS (confirms all 25 bugs are fixed)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.13, 2.14, 2.15, 2.16, 2.17, 2.18, 2.19, 2.20, 2.21, 2.22, 2.23_

  - [ ] 8.2 Verify preservation tests still pass
    - **Property 2: Preservation** - All Non-Buggy Behaviors Unchanged Across Fix
    - **IMPORTANT**: Re-run the SAME tests from task 2 — do NOT write new tests
    - Run all preservation property-based tests
    - **EXPECTED OUTCOME**: All preservation tests PASS (confirms no regressions)
    - Confirm selectPreset still calls set_dsp_chain; set_bypass/set_mute still update atomics; set_channel_volume/pan/mute/solo still work for mic/music/soundboard; all Web Audio fallback still functions
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13, 3.14, 3.15_

- [ ] 9. Checkpoint — Ensure all tests pass
  - Ensure all tests pass; ask the user if questions arise
  - Run Rust `cargo test` in `apps/desktop/src-tauri` — all DSP unit tests must pass with zero warnings
  - Run TypeScript tests (if available) — all store behavior tests must pass
  - Verify Rust build compiles cleanly: `cargo build` produces no warnings in `commands/mod.rs`
  - Manually verify: drag a DSP slider in UI → confirm `ipc.invoke` logs `set_dsp_chain` not a phantom command
  - Manually verify: `StatusBar` shows device name not raw ID
  - Manually verify: `OnboardingWizard` device dropdowns populated on mount
  - Manually verify: `recordStore.isMonitoring` initializes as `false`
  - Manually verify: playing a new music track while one is running does not produce audio doubling
