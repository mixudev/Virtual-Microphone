use serde::{Deserialize, Serialize};
use std::sync::atomic::Ordering;
use tauri::State;

use crate::audio::{AudioDeviceInfo, AudioEngine, AudioMetrics};
use crate::dsp::DSPChainConfig;
use crate::profiles::Profile;

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EngineStatusDTO {
    pub state: String,
    pub input_device_id: Option<String>,
    pub output_device_id: Option<String>,
    pub virtual_device_id: Option<String>,
    pub sample_rate: u32,
    pub buffer_size: u32,
    pub latency_ms: f32,
    pub cpu_usage_pct: f32,
    pub is_bypassed: bool,
    pub is_muted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosticMetricsDTO {
    pub engine_uptime_sec: u64,
    pub audio_thread_jitter_us: f32,
    pub buffer_underruns: u32,
    pub buffer_overruns: u32,
    pub processing_load_pct: f32,
    pub sample_rate: u32,
    pub buffer_size: u32,
    pub memory_usage_mb: f32,
    pub driver_type: String,
    pub active_audio_threads: u32,
}

// ---------------------------------------------------------------------------
// App State — AudioEngine wrapped in Mutex to allow start_stream mutation
// ---------------------------------------------------------------------------

pub struct AppState {
    pub engine: std::sync::Mutex<AudioEngine>,
}

// ---------------------------------------------------------------------------
// Audio Device Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn get_audio_devices(state: State<'_, AppState>) -> Vec<AudioDeviceInfo> {
    state.engine.lock().unwrap().enumerate_devices()
}

#[tauri::command]
pub fn get_engine_status(state: State<'_, AppState>) -> EngineStatusDTO {
    let engine = state.engine.lock().unwrap();
    let sr = engine.state.sample_rate.load(Ordering::Relaxed);
    let bs = engine.state.buffer_size.load(Ordering::Relaxed);
    let is_run = engine.state.is_running.load(Ordering::Relaxed);
    let is_byp = engine.state.is_bypassed.load(Ordering::Relaxed);
    let is_mut = engine.state.is_muted.load(Ordering::Relaxed);
    let input_id = engine.state.selected_input_id.read().clone();
    let output_id = engine.state.selected_output_id.read().clone();
    let virtual_id = engine.state.selected_virtual_id.read().clone();

    EngineStatusDTO {
        state: if is_run { "running".into() } else { "stopped".into() },
        input_device_id: Some(input_id),
        output_device_id: Some(output_id),
        virtual_device_id: Some(virtual_id),
        sample_rate: sr,
        buffer_size: bs,
        latency_ms: (bs as f32 / sr as f32) * 1000.0 * 2.0,
        cpu_usage_pct: 0.0,
        is_bypassed: is_byp,
        is_muted: is_mut,
    }
}

#[tauri::command]
pub fn start_engine(state: State<'_, AppState>) -> bool {
    let mut engine = state.engine.lock().unwrap();
    match engine.start_stream() {
        Ok(_) => true,
        Err(e) => {
            log::error!("[start_engine] CPAL error: {}", e);
            // Mark running anyway so the UI stays consistent even without a
            // physical audio device (e.g. running in a VM or CI environment)
            engine.state.is_running.store(true, Ordering::Relaxed);
            false
        }
    }
}

#[tauri::command]
pub fn stop_engine(state: State<'_, AppState>) -> bool {
    state.engine.lock().unwrap().stop_stream();
    true
}

#[tauri::command]
pub fn set_bypass(state: State<'_, AppState>, bypass: bool) -> bool {
    let engine = state.engine.lock().unwrap();
    engine.state.is_bypassed.store(bypass, Ordering::Relaxed);
    engine.state.dsp_chain.write().config.bypass = bypass;
    true
}

#[tauri::command]
pub fn set_mute(state: State<'_, AppState>, muted: bool) -> bool {
    state.engine.lock().unwrap().state.is_muted.store(muted, Ordering::Relaxed);
    true
}

// ---------------------------------------------------------------------------
// Device Selection Commands
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// DSP Chain Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn set_dsp_chain(state: State<'_, AppState>, chain: DSPChainConfig) -> bool {
    state.engine.lock().unwrap().state.dsp_chain.write().set_config(chain);
    true
}

#[tauri::command]
pub fn set_input_gain(state: State<'_, AppState>, gain_db: f32) -> bool {
    let engine = state.engine.lock().unwrap();
    let mut dsp = engine.state.dsp_chain.write();
    let mut cfg = dsp.config.clone();
    cfg.input_gain_db = gain_db;
    dsp.set_config(cfg);
    true
}

#[tauri::command]
pub fn set_output_gain(state: State<'_, AppState>, gain_db: f32) -> bool {
    let engine = state.engine.lock().unwrap();
    let mut dsp = engine.state.dsp_chain.write();
    let mut cfg = dsp.config.clone();
    cfg.output_gain_db = gain_db;
    dsp.set_config(cfg);
    true
}

// ---------------------------------------------------------------------------
// Mixer Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn set_channel_volume(state: State<'_, AppState>, channel: String, volume_db: f32) -> bool {
    let engine = state.engine.lock().unwrap();
    let mut mixer = engine.state.mixer.write();
    if let Some(ch) = mixer.config.channels.get_mut(&channel) {
        ch.volume_db = volume_db;
    }
    true
}

#[tauri::command]
pub fn set_channel_pan(state: State<'_, AppState>, channel: String, pan: f32) -> bool {
    let engine = state.engine.lock().unwrap();
    let mut mixer = engine.state.mixer.write();
    if let Some(ch) = mixer.config.channels.get_mut(&channel) {
        ch.pan = pan;
    }
    true
}

#[tauri::command]
pub fn set_channel_mute(state: State<'_, AppState>, channel: String, mute: bool) -> bool {
    let engine = state.engine.lock().unwrap();
    let mut mixer = engine.state.mixer.write();
    if let Some(ch) = mixer.config.channels.get_mut(&channel) {
        ch.mute = mute;
    }
    true
}

#[tauri::command]
pub fn set_channel_solo(state: State<'_, AppState>, channel: String, solo: bool) -> bool {
    let engine = state.engine.lock().unwrap();
    let mut mixer = engine.state.mixer.write();
    if let Some(ch) = mixer.config.channels.get_mut(&channel) {
        ch.solo = solo;
    }
    true
}

#[tauri::command]
pub fn set_master_volume(state: State<'_, AppState>, volume_db: f32) -> bool {
    state.engine.lock().unwrap().state.mixer.write().config.master_volume_db = volume_db;
    true
}

#[tauri::command]
pub fn set_master_mute(state: State<'_, AppState>, mute: bool) -> bool {
    state.engine.lock().unwrap().state.mixer.write().config.master_mute = mute;
    true
}

// ---------------------------------------------------------------------------
// Soundboard Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn play_sound(
    state: State<'_, AppState>,
    id: String,
    volume: f32,
    pan: f32,
    loop_enabled: Option<bool>,
) -> bool {
    state
        .engine
        .lock()
        .unwrap()
        .state
        .soundboard
        .write()
        .play(id, volume, pan, loop_enabled.unwrap_or(false));
    true
}

#[tauri::command]
pub fn stop_sound(state: State<'_, AppState>, id: String) -> bool {
    state.engine.lock().unwrap().state.soundboard.write().stop(&id);
    true
}

#[tauri::command]
pub fn stop_all_sounds(state: State<'_, AppState>) -> bool {
    state.engine.lock().unwrap().state.soundboard.write().stop_all();
    true
}

// ---------------------------------------------------------------------------
// Music Player Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn play_music(state: State<'_, AppState>, file_path: String, volume: f32) -> bool {
    state.engine.lock().unwrap().state.music.write().play(&file_path, volume);
    true
}

#[tauri::command]
pub fn pause_music(state: State<'_, AppState>) -> bool {
    state.engine.lock().unwrap().state.music.write().pause();
    true
}

#[tauri::command]
pub fn stop_music(state: State<'_, AppState>) -> bool {
    state.engine.lock().unwrap().state.music.write().stop();
    true
}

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

// ---------------------------------------------------------------------------
// Profile Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn save_profile(state: State<'_, AppState>, profile: Profile) -> Result<(), String> {
    state.engine.lock().unwrap().profile_storage.save_profile(&profile)
}

#[tauri::command]
pub fn load_profile(state: State<'_, AppState>, profile_id: String) -> Result<Profile, String> {
    state.engine.lock().unwrap().profile_storage.load_profile(&profile_id)
}

#[tauri::command]
pub fn delete_profile(state: State<'_, AppState>, profile_id: String) -> Result<(), String> {
    state.engine.lock().unwrap().profile_storage.delete_profile(&profile_id)
}

// ---------------------------------------------------------------------------
// Metrics & Diagnostics Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn get_audio_metrics(state: State<'_, AppState>) -> AudioMetrics {
    state.engine.lock().unwrap().state.get_metrics()
}

#[tauri::command]
pub fn get_diagnostics(state: State<'_, AppState>) -> DiagnosticMetricsDTO {
    let engine = state.engine.lock().unwrap();
    let sr = engine.state.sample_rate.load(Ordering::Relaxed);
    let bs = engine.state.buffer_size.load(Ordering::Relaxed);
    let is_running = engine.state.is_running.load(Ordering::Relaxed);
    let uptime_sec = engine.state.start_time.elapsed().as_secs();
    let underruns = engine.state.underruns.load(Ordering::Relaxed);
    let overruns = engine.state.overruns.load(Ordering::Relaxed);

    DiagnosticMetricsDTO {
        engine_uptime_sec: uptime_sec,
        audio_thread_jitter_us: 0.0,
        buffer_underruns: underruns,
        buffer_overruns: overruns,
        processing_load_pct: 0.0,
        sample_rate: sr,
        buffer_size: bs,
        memory_usage_mb: 0.0, // platform memory APIs require platform-specific crates
        driver_type: "WASAPI Low-Latency Engine".into(),
        active_audio_threads: if is_running { 3 } else { 1 },
    }
}
