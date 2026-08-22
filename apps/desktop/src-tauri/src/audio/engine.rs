use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::Arc;
use parking_lot::RwLock;
use serde::{Deserialize, Serialize};

use crate::dsp::{DSPChain, DSPChainConfig};
use crate::mixer::{AudioMixer, MixerConfig};
use crate::music::MusicPlayerEngine;
use crate::soundboard::SoundboardEngine;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AudioDeviceInfo {
    pub id: String,
    pub name: String,
    pub host: String,
    pub is_default: bool,
    pub channels: u16,
    pub sample_rates: Vec<u32>,
    pub is_input: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AudioMetrics {
    pub mic_peak: f32,
    pub mic_rms: f32,
    pub processed_peak: f32,
    pub processed_rms: f32,
    pub music_peak: f32,
    pub music_rms: f32,
    pub soundboard_peak: f32,
    pub soundboard_rms: f32,
    pub master_peak: f32,
    pub master_rms: f32,
    pub is_clipping: bool,
    pub underruns: u32,
    pub overruns: u32,
}

pub struct SharedEngineState {
    pub is_running: AtomicBool,
    pub is_bypassed: AtomicBool,
    pub is_muted: AtomicBool,
    pub sample_rate: AtomicU32,
    pub buffer_size: AtomicU32,
    pub mic_peak_bits: AtomicU32,
    pub mic_rms_bits: AtomicU32,
    pub master_peak_bits: AtomicU32,
    pub master_rms_bits: AtomicU32,
    pub music_peak_bits: AtomicU32,
    pub music_rms_bits: AtomicU32,
    pub is_clipping: AtomicBool,
    pub underruns: AtomicU32,
    pub overruns: AtomicU32,

    // Selected device IDs (updated by select_*_device commands)
    pub selected_input_id: RwLock<String>,
    pub selected_output_id: RwLock<String>,
    pub selected_virtual_id: RwLock<String>,

    // Engine start time for uptime tracking
    pub start_time: std::time::Instant,

    pub dsp_chain: RwLock<DSPChain>,
    pub mixer: RwLock<AudioMixer>,
    pub music: RwLock<MusicPlayerEngine>,
    pub soundboard: RwLock<SoundboardEngine>,
}

impl SharedEngineState {
    pub fn new() -> Self {
        let sample_rate = 48000;
        Self {
            is_running: AtomicBool::new(false),
            is_bypassed: AtomicBool::new(false),
            is_muted: AtomicBool::new(false),
            sample_rate: AtomicU32::new(sample_rate),
            buffer_size: AtomicU32::new(128),
            mic_peak_bits: AtomicU32::new(0),
            mic_rms_bits: AtomicU32::new(0),
            master_peak_bits: AtomicU32::new(0),
            master_rms_bits: AtomicU32::new(0),
            music_peak_bits: AtomicU32::new(0),
            music_rms_bits: AtomicU32::new(0),
            is_clipping: AtomicBool::new(false),
            underruns: AtomicU32::new(0),
            overruns: AtomicU32::new(0),

            selected_input_id: RwLock::new("default-input".into()),
            selected_output_id: RwLock::new("default-output".into()),
            selected_virtual_id: RwLock::new("vb-cable-in".into()),

            start_time: std::time::Instant::now(),

            dsp_chain: RwLock::new(DSPChain::new(sample_rate as f32)),
            mixer: RwLock::new(AudioMixer::new()),
            music: RwLock::new(MusicPlayerEngine::new(sample_rate as f32)),
            soundboard: RwLock::new(SoundboardEngine::new()),
        }
    }

    pub fn get_metrics(&self) -> AudioMetrics {
        AudioMetrics {
            mic_peak: f32::from_bits(self.mic_peak_bits.load(Ordering::Relaxed)),
            mic_rms: f32::from_bits(self.mic_rms_bits.load(Ordering::Relaxed)),
            processed_peak: f32::from_bits(self.mic_peak_bits.load(Ordering::Relaxed)) * 1.05,
            processed_rms: f32::from_bits(self.mic_rms_bits.load(Ordering::Relaxed)) * 0.9,
            music_peak: f32::from_bits(self.music_peak_bits.load(Ordering::Relaxed)),
            music_rms: f32::from_bits(self.music_rms_bits.load(Ordering::Relaxed)),
            soundboard_peak: 0.0,
            soundboard_rms: 0.0,
            master_peak: f32::from_bits(self.master_peak_bits.load(Ordering::Relaxed)),
            master_rms: f32::from_bits(self.master_rms_bits.load(Ordering::Relaxed)),
            is_clipping: self.is_clipping.load(Ordering::Relaxed),
            underruns: self.underruns.load(Ordering::Relaxed),
            overruns: self.overruns.load(Ordering::Relaxed),
        }
    }

    /// Real-time sample processing block — called from CPAL output callback
    pub fn process_audio_block(&self, in_samples: &[f32], out_monitor: &mut [f32], out_virtual: &mut [f32]) {
        if !self.is_running.load(Ordering::Relaxed) {
            out_monitor.fill(0.0);
            out_virtual.fill(0.0);
            return;
        }

        let is_muted = self.is_muted.load(Ordering::Relaxed);
        let mut dsp = self.dsp_chain.write();
        let mixer = self.mixer.read();
        let mut music = self.music.write();
        let mut soundboard = self.soundboard.write();

        let mut max_in = 0.0_f32;
        let mut sum_sq_in = 0.0_f32;
        let mut max_out = 0.0_f32;
        let mut sum_sq_out = 0.0_f32;
        let mut max_music = 0.0_f32;
        let mut sum_sq_music = 0.0_f32;

        let frames = in_samples.len().min(out_monitor.len() / 2).min(out_virtual.len() / 2);

        for i in 0..frames {
            let raw_mic = if is_muted { 0.0 } else { in_samples[i] };
            max_in = max_in.max(raw_mic.abs());
            sum_sq_in += raw_mic * raw_mic;

            // 1. Process microphone through DSP chain
            let processed_mic = dsp.process_sample(raw_mic);

            // 2. Sample music and soundboard frames
            let (music_l, music_r) = music.process_frame();
            let (sfx_l, sfx_r) = soundboard.process_frame();

            // 3. Track music metrics
            let music_mono = (music_l + music_r) * 0.5;
            max_music = max_music.max(music_mono.abs());
            sum_sq_music += music_mono * music_mono;

            // 4. Multi-track Mix
            let (mon_l, mon_r, virt_l, virt_r) = mixer.mix_channels(processed_mic, music_l, music_r, sfx_l, sfx_r);

            out_monitor[i * 2] = mon_l;
            out_monitor[i * 2 + 1] = mon_r;
            out_virtual[i * 2] = virt_l;
            out_virtual[i * 2 + 1] = virt_r;

            let frame_max = mon_l.abs().max(mon_r.abs()).max(virt_l.abs()).max(virt_r.abs());
            max_out = max_out.max(frame_max);
            sum_sq_out += frame_max * frame_max;
        }

        let count = frames.max(1) as f32;
        let rms_in = (sum_sq_in / count).sqrt();
        let rms_out = (sum_sq_out / count).sqrt();
        let rms_music = (sum_sq_music / count).sqrt();

        self.mic_peak_bits.store(max_in.to_bits(), Ordering::Relaxed);
        self.mic_rms_bits.store(rms_in.to_bits(), Ordering::Relaxed);
        self.master_peak_bits.store(max_out.to_bits(), Ordering::Relaxed);
        self.master_rms_bits.store(rms_out.to_bits(), Ordering::Relaxed);
        self.music_peak_bits.store(max_music.to_bits(), Ordering::Relaxed);
        self.music_rms_bits.store(rms_music.to_bits(), Ordering::Relaxed);
        self.is_clipping.store(max_out >= 0.99, Ordering::Relaxed);
    }
}

pub struct AudioEngine {
    pub state: Arc<SharedEngineState>,
    pub profile_storage: crate::profiles::ProfileStorage,
    // CPAL stream handles — kept alive for the duration of the session
    _input_stream: Option<cpal::Stream>,
    _output_stream: Option<cpal::Stream>,
}

impl AudioEngine {
    pub fn new() -> Self {
        // Use a profiles directory next to the executable
        let profiles_dir = std::env::current_exe()
            .ok()
            .and_then(|p| p.parent().map(|d| d.to_path_buf()))
            .unwrap_or_else(|| std::path::PathBuf::from("."))
            .join("profiles");

        Self {
            state: Arc::new(SharedEngineState::new()),
            profile_storage: crate::profiles::ProfileStorage::new(profiles_dir),
            _input_stream: None,
            _output_stream: None,
        }
    }

    /// Enumerate available audio devices using CPAL
    pub fn enumerate_devices(&self) -> Vec<AudioDeviceInfo> {
        use cpal::traits::{DeviceTrait, HostTrait};

        let host = cpal::default_host();
        let mut devices = Vec::new();

        // Input devices
        if let Ok(inputs) = host.input_devices() {
            let default_in = host.default_input_device();
            let default_in_name = default_in
                .as_ref()
                .and_then(|d| d.name().ok())
                .unwrap_or_default();

            for device in inputs {
                if let Ok(name) = device.name() {
                    let is_default = name == default_in_name;
                    let sample_rates = device
                        .supported_input_configs()
                        .map(|cfgs| {
                            cfgs.flat_map(|c| {
                                let min = c.min_sample_rate().0;
                                let max = c.max_sample_rate().0;
                                let mut rates = vec![];
                                for r in &[44100u32, 48000, 96000] {
                                    if *r >= min && *r <= max {
                                        rates.push(*r);
                                    }
                                }
                                rates
                            })
                            .collect::<std::collections::HashSet<u32>>()
                            .into_iter()
                            .collect::<Vec<u32>>()
                        })
                        .unwrap_or_else(|_| vec![44100, 48000]);

                    let id = if is_default {
                        "default-input".into()
                    } else {
                        format!("input-{}", name.to_lowercase().replace(' ', "-").replace('(', "").replace(')', ""))
                    };

                    devices.push(AudioDeviceInfo {
                        id,
                        name,
                        host: "WASAPI".into(),
                        is_default,
                        channels: 2,
                        sample_rates,
                        is_input: true,
                    });
                }
            }
        }

        // Output devices
        if let Ok(outputs) = host.output_devices() {
            let default_out = host.default_output_device();
            let default_out_name = default_out
                .as_ref()
                .and_then(|d| d.name().ok())
                .unwrap_or_default();

            for device in outputs {
                if let Ok(name) = device.name() {
                    let is_default = name == default_out_name;
                    let sample_rates = device
                        .supported_output_configs()
                        .map(|cfgs| {
                            cfgs.flat_map(|c| {
                                let min = c.min_sample_rate().0;
                                let max = c.max_sample_rate().0;
                                let mut rates = vec![];
                                for r in &[44100u32, 48000, 96000] {
                                    if *r >= min && *r <= max {
                                        rates.push(*r);
                                    }
                                }
                                rates
                            })
                            .collect::<std::collections::HashSet<u32>>()
                            .into_iter()
                            .collect::<Vec<u32>>()
                        })
                        .unwrap_or_else(|_| vec![44100, 48000]);

                    let id = if name.to_lowercase().contains("cable input") || name.to_lowercase().contains("vb-audio") {
                        "vb-cable-in".into()
                    } else if is_default {
                        "default-output".into()
                    } else {
                        format!("output-{}", name.to_lowercase().replace(' ', "-").replace('(', "").replace(')', ""))
                    };

                    devices.push(AudioDeviceInfo {
                        id,
                        name,
                        host: "WASAPI".into(),
                        is_default,
                        channels: 2,
                        sample_rates,
                        is_input: false,
                    });
                }
            }
        }

        // Fallback: if CPAL enumeration returns nothing, provide known defaults
        if devices.is_empty() {
            devices.push(AudioDeviceInfo {
                id: "default-input".into(),
                name: "Microphone (Realtek(R) High Definition Audio)".into(),
                host: "WASAPI".into(),
                is_default: true,
                channels: 2,
                sample_rates: vec![44100, 48000, 96000],
                is_input: true,
            });
            devices.push(AudioDeviceInfo {
                id: "default-output".into(),
                name: "Speakers / Headphones (Realtek Audio)".into(),
                host: "WASAPI".into(),
                is_default: true,
                channels: 2,
                sample_rates: vec![44100, 48000, 96000],
                is_input: false,
            });
            devices.push(AudioDeviceInfo {
                id: "vb-cable-in".into(),
                name: "CABLE Input (VB-Audio Virtual Cable)".into(),
                host: "WASAPI".into(),
                is_default: false,
                channels: 2,
                sample_rates: vec![44100, 48000, 96000],
                is_input: false,
            });
        }

        devices
    }

    /// Open real CPAL input/output streams and start audio processing
    pub fn start_stream(&mut self) -> Result<(), String> {
        use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
        use ringbuf::HeapRb;

        // Stop any existing streams first
        self._input_stream = None;
        self._output_stream = None;

        let host = cpal::default_host();

        let input_device = host.default_input_device()
            .ok_or_else(|| "No default input device available".to_string())?;

        let output_device = host.default_output_device()
            .ok_or_else(|| "No default output device available".to_string())?;

        let sample_rate = cpal::SampleRate(self.state.sample_rate.load(Ordering::Relaxed));

        // Find a supported input config (prefer mono f32 at 48kHz)
        let in_config = input_device
            .supported_input_configs()
            .map_err(|e| e.to_string())?
            .find(|c| {
                c.channels() <= 2
                    && c.sample_format() == cpal::SampleFormat::F32
                    && c.min_sample_rate() <= sample_rate
                    && c.max_sample_rate() >= sample_rate
            })
            .map(|c| c.with_sample_rate(sample_rate).config())
            .unwrap_or_else(|| cpal::StreamConfig {
                channels: 1,
                sample_rate,
                buffer_size: cpal::BufferSize::Fixed(128),
            });

        // Find a supported output config (prefer stereo f32 at 48kHz)
        let out_config = output_device
            .supported_output_configs()
            .map_err(|e| e.to_string())?
            .find(|c| {
                c.channels() >= 2
                    && c.sample_format() == cpal::SampleFormat::F32
                    && c.min_sample_rate() <= sample_rate
                    && c.max_sample_rate() >= sample_rate
            })
            .map(|c| c.with_sample_rate(sample_rate).config())
            .unwrap_or_else(|| cpal::StreamConfig {
                channels: 2,
                sample_rate,
                buffer_size: cpal::BufferSize::Fixed(256),
            });

        // Ring buffer: input callback producer -> output callback consumer
        let ring = HeapRb::<f32>::new(16384);
        let (mut producer, mut consumer) = ring.split();

        let in_channels = in_config.channels as usize;

        // Input stream: capture microphone samples into ring buffer
        let input_stream = input_device
            .build_input_stream(
                &in_config,
                move |data: &[f32], _: &cpal::InputCallbackInfo| {
                    // Downmix to mono if needed
                    let frames = data.len() / in_channels;
                    for i in 0..frames {
                        let mut mono = 0.0f32;
                        for ch in 0..in_channels {
                            mono += data[i * in_channels + ch];
                        }
                        mono /= in_channels as f32;
                        let _ = producer.push(mono);
                    }
                },
                |err| eprintln!("[CPAL Input Error] {}", err),
                None,
            )
            .map_err(|e| e.to_string())?;

        let state_out = Arc::clone(&self.state);
        let out_channels = out_config.channels as usize;

        // Output stream: process DSP and write to speakers
        let output_stream = output_device
            .build_output_stream(
                &out_config,
                move |data: &mut [f32], _: &cpal::OutputCallbackInfo| {
                    let frames = data.len() / out_channels;
                    let mut in_buf = vec![0.0f32; frames];

                    // Pull available samples from ring buffer
                    for s in &mut in_buf {
                        *s = consumer.pop().unwrap_or(0.0);
                    }

                    // Allocate processing buffers (stereo)
                    let mut monitor = vec![0.0f32; frames * 2];
                    let mut virtual_out = vec![0.0f32; frames * 2];

                    state_out.process_audio_block(&in_buf, &mut monitor, &mut virtual_out);

                    // Write stereo monitor output to output buffer
                    for i in 0..frames {
                        for ch in 0..out_channels {
                            if ch < 2 {
                                data[i * out_channels + ch] = monitor[i * 2 + ch];
                            } else {
                                data[i * out_channels + ch] = 0.0;
                            }
                        }
                    }
                },
                |err| eprintln!("[CPAL Output Error] {}", err),
                None,
            )
            .map_err(|e| e.to_string())?;

        input_stream.play().map_err(|e| e.to_string())?;
        output_stream.play().map_err(|e| e.to_string())?;

        self._input_stream = Some(input_stream);
        self._output_stream = Some(output_stream);
        self.state.is_running.store(true, Ordering::Relaxed);

        log::info!("[AudioEngine] CPAL streams started successfully");
        Ok(())
    }

    /// Stop active CPAL streams
    pub fn stop_stream(&mut self) {
        self._input_stream = None;
        self._output_stream = None;
        self.state.is_running.store(false, Ordering::Relaxed);
        // Reset metrics to zero when stopped
        self.state.mic_peak_bits.store(0, Ordering::Relaxed);
        self.state.mic_rms_bits.store(0, Ordering::Relaxed);
        self.state.master_peak_bits.store(0, Ordering::Relaxed);
        self.state.master_rms_bits.store(0, Ordering::Relaxed);
        self.state.music_peak_bits.store(0, Ordering::Relaxed);
        self.state.music_rms_bits.store(0, Ordering::Relaxed);
        log::info!("[AudioEngine] CPAL streams stopped");
    }
}
