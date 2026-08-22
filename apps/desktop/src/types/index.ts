// Strongly-typed contracts for VoiceLab Pro

export interface AudioDevice {
  id: string;
  name: string;
  host: string;
  is_default: boolean;
  channels: number;
  sample_rates: number[];
  is_input: boolean;
}

export type EngineState = 'stopped' | 'running' | 'starting' | 'stopping' | 'error';

export interface EngineStatus {
  state: EngineState;
  input_device_id: string | null;
  output_device_id: string | null;
  virtual_device_id: string | null;
  sample_rate: number;
  buffer_size: number;
  latency_ms: number;
  cpu_usage_pct: number;
  is_bypassed: boolean;
  is_muted: boolean;
  error_message?: string;
}

export interface AudioMetrics {
  mic_peak: number;
  mic_rms: number;
  processed_peak: number;
  processed_rms: number;
  music_peak: number;
  music_rms: number;
  soundboard_peak: number;
  soundboard_rms: number;
  master_peak: number;
  master_rms: number;
  is_clipping: boolean;
  underruns: number;
  overruns: number;
}

export type EQBandType = 'low_shelf' | 'peaking' | 'high_shelf' | 'low_pass' | 'high_pass';

export interface EQBand {
  id: string;
  name: string;
  band_type: EQBandType;
  frequency: number; // Hz (20 - 20000)
  gain: number;      // dB (-24 to +24)
  q: number;         // Quality factor (0.1 to 10.0)
  enabled: boolean;
}

export interface NoiseGateParams {
  enabled: boolean;
  threshold_db: number; // -80 to 0 dB
  attack_ms: number;    // 0.1 to 100 ms
  hold_ms: number;      // 0 to 500 ms
  release_ms: number;   // 10 to 1000 ms
}

export interface CompressorParams {
  enabled: boolean;
  threshold_db: number;   // -60 to 0 dB
  ratio: number;          // 1:1 to 20:1
  attack_ms: number;      // 0.1 to 100 ms
  release_ms: number;     // 10 to 1000 ms
  knee_db: number;        // 0 to 12 dB
  makeup_gain_db: number; // -12 to +24 dB
}

export interface PitchParams {
  enabled: boolean;
  semitones: number;     // -24 to +24
  cents: number;         // -100 to +100
  formant_shift: number; // 0.5 to 2.0
  dry_wet: number;       // 0.0 to 1.0
  algorithm: 'granular' | 'phase_vocoder' | 'formant_preserved';
}

export interface SaturationParams {
  enabled: boolean;
  drive: number; // 0.0 to 10.0
  warmth: number; // 0.0 to 1.0
  curve: 'soft_clip' | 'tube' | 'tape' | 'digital_fuzz';
  mix: number; // 0.0 to 1.0
}

export interface ReverbParams {
  enabled: boolean;
  room_size: number; // 0.0 to 1.0
  decay_time: number; // 0.1 to 10.0 s
  damping: number; // 0.0 to 1.0
  mix: number; // 0.0 to 1.0
}

export interface DelayParams {
  enabled: boolean;
  delay_ms: number; // 10 to 2000 ms
  feedback: number; // 0.0 to 0.95
  high_cut_hz: number; // 1000 to 20000 Hz
  ping_pong: boolean;
  mix: number; // 0.0 to 1.0
}

export interface LimiterParams {
  enabled: boolean;
  ceiling_db: number; // -12.0 to 0.0 dB
  release_ms: number; // 5 to 500 ms
  lookahead_ms: number; // 0 to 10 ms
}

export interface DSPChainConfig {
  input_gain_db: number;
  output_gain_db: number;
  bypass: boolean;
  gate: NoiseGateParams;
  eq_bands: EQBand[];
  pitch: PitchParams;
  compressor: CompressorParams;
  saturation: SaturationParams;
  reverb: ReverbParams;
  delay: DelayParams;
  limiter: LimiterParams;
}

export interface VoicePreset {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: 'natural' | 'character' | 'gaming' | 'scifi' | 'effects' | 'custom';
  dsp_chain: DSPChainConfig;
}

export interface MixerChannel {
  id: 'mic' | 'music' | 'soundboard' | 'system';
  name: string;
  volume_db: number; // -60 to +12 dB
  pan: number; // -1.0 (Left) to +1.0 (Right)
  mute: boolean;
  solo: boolean;
  route_to_monitor: boolean;
  route_to_virtual: boolean;
}

export interface SoundItem {
  id: string;
  name: string;
  file_path: string;
  category: string;
  icon: string;
  color: string;
  hotkey: string | null;
  volume: number; // 0.0 to 1.0
  pan: number;
  loop: boolean;
  fade_in_ms: number;
  fade_out_ms: number;
  is_playing?: boolean;
  progress?: number;
  duration_sec?: number;
}

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  file_path: string;
  duration_sec: number;
  progress_sec: number;
  artwork_url?: string;
}

export interface Profile {
  id: string;
  name: string;
  description: string;
  icon: string;
  created_at: string;
  updated_at: string;
  voice_preset_id: string;
  dsp_chain: DSPChainConfig;
  mixer_channels: Record<string, MixerChannel>;
  selected_input_device: string | null;
  selected_output_device: string | null;
  selected_virtual_device: string | null;
  sample_rate: number;
  buffer_size: number;
}

export interface HotkeyBinding {
  id: string;
  key_combination: string;
  action_type: 'play_sound' | 'switch_profile' | 'toggle_mute' | 'toggle_voice' | 'toggle_engine';
  target_id: string;
  description: string;
  enabled: boolean;
}

export interface DiagnosticMetrics {
  engine_uptime_sec: number;
  audio_thread_jitter_us: number;
  buffer_underruns: number;
  buffer_overruns: number;
  processing_load_pct: number;
  sample_rate: number;
  buffer_size: number;
  memory_usage_mb: number;
  driver_type: string;
  active_audio_threads: number;
}

export interface TestSignalConfig {
  signal_type: 'sine_440' | 'white_noise' | 'pink_noise' | 'mic_loopback' | 'silence';
  volume: number;
  enabled: boolean;
}
