pub mod audio;
pub mod commands;
pub mod dsp;
pub mod hotkeys;
pub mod mixer;
pub mod music;
pub mod profiles;
pub mod soundboard;
pub mod virtual_mic;

use audio::AudioEngine;
use commands::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::init();

    let engine = AudioEngine::new();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState {
            engine: std::sync::Mutex::new(engine),
        })
        .invoke_handler(tauri::generate_handler![
            // Engine lifecycle
            commands::get_audio_devices,
            commands::get_engine_status,
            commands::start_engine,
            commands::stop_engine,
            commands::set_bypass,
            commands::set_mute,
            // Device selection
            commands::select_input_device,
            commands::select_output_device,
            commands::select_virtual_device,
            commands::set_buffer_size,
            commands::set_sample_rate,
            // DSP chain
            commands::set_dsp_chain,
            commands::set_input_gain,
            commands::set_output_gain,
            // Mixer
            commands::set_channel_volume,
            commands::set_channel_pan,
            commands::set_channel_mute,
            commands::set_channel_solo,
            commands::set_master_volume,
            commands::set_master_mute,
            // Soundboard
            commands::play_sound,
            commands::stop_sound,
            commands::stop_all_sounds,
            // Music player
            commands::play_music,
            commands::pause_music,
            commands::stop_music,
            commands::seek_music,
            commands::set_music_volume,
            // Profiles
            commands::save_profile,
            commands::load_profile,
            commands::delete_profile,
            // Metrics & diagnostics
            commands::get_audio_metrics,
            commands::get_diagnostics,
        ])
        .run(tauri::generate_context!())
        .expect("error while running VoiceLab Pro application");
}
