use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use parking_lot::RwLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SoundboardItem {
    pub id: String,
    pub name: String,
    pub file_path: String,
    pub volume: f32,
    pub pan: f32,
    pub loop_enabled: bool,
}

pub struct ActiveVoice {
    pub sound_id: String,
    pub samples: Vec<f32>,
    pub position: usize,
    pub volume: f32,
    pub pan: f32,
    pub loop_enabled: bool,
}

pub struct SoundboardEngine {
    cached_sounds: HashMap<String, Vec<f32>>,
    active_voices: Vec<ActiveVoice>,
}

impl SoundboardEngine {
    pub fn new() -> Self {
        let mut engine = Self {
            cached_sounds: HashMap::new(),
            active_voices: Vec::new(),
        };
        // Pre-generate standard low-latency synthesized demo SFX (Airhorn, Chime, Zap)
        engine.init_demo_sounds();
        engine
    }

    fn init_demo_sounds(&mut self) {
        let sample_rate = 48000;
        
        // 1. Chime / Level Up (harmonically rich sine chime)
        let mut chime = Vec::with_capacity(sample_rate);
        for i in 0..sample_rate {
            let t = i as f32 / sample_rate as f32;
            let env = (-t * 4.0).exp();
            let s = ((2.0 * std::f32::consts::PI * 880.0 * t).sin() * 0.5
                + (2.0 * std::f32::consts::PI * 1760.0 * t).sin() * 0.3
                + (2.0 * std::f32::consts::PI * 2640.0 * t).sin() * 0.2)
                * env;
            chime.push(s * 0.6);
        }
        self.cached_sounds.insert("sb-8".into(), chime);

        // 2. Airhorn (synthesized brass blast)
        let horn_len = (sample_rate as f32 * 1.5) as usize;
        let mut airhorn = Vec::with_capacity(horn_len);
        for i in 0..horn_len {
            let t = i as f32 / sample_rate as f32;
            let env = if t < 0.1 { t / 0.1 } else { (-(t - 0.1) * 2.0).exp() };
            let f = 466.16; // Bb4
            let s = (2.0 * std::f32::consts::PI * f * t).sin().signum() * 0.4
                + (2.0 * std::f32::consts::PI * (f * 1.5) * t).sin() * 0.3;
            airhorn.push(s * env * 0.5);
        }
        self.cached_sounds.insert("sb-1".into(), airhorn);
    }

    pub fn play(&mut self, id: String, volume: f32, pan: f32, loop_enabled: bool) {
        // Find cached audio or synthesize fallback
        let samples = if let Some(cached) = self.cached_sounds.get(&id) {
            cached.clone()
        } else {
            // Default 1s burst
            let mut s = vec![0.0; 48000];
            for (i, x) in s.iter_mut().enumerate() {
                let t = i as f32 / 48000.0;
                *x = (2.0 * std::f32::consts::PI * 440.0 * t).sin() * (-t * 3.0).exp() * 0.5;
            }
            s
        };

        self.active_voices.push(ActiveVoice {
            sound_id: id,
            samples,
            position: 0,
            volume,
            pan,
            loop_enabled,
        });
    }

    pub fn stop(&mut self, sound_id: &str) {
        self.active_voices.retain(|v| v.sound_id != sound_id);
    }

    pub fn stop_all(&mut self) {
        self.active_voices.clear();
    }

    /// Render next stereo frame on real-time audio thread (Lock-free)
    #[inline(always)]
    pub fn process_frame(&mut self) -> (f32, f32) {
        let mut out_l = 0.0;
        let mut out_r = 0.0;

        self.active_voices.retain_mut(|voice| {
            if voice.position < voice.samples.len() {
                let s = voice.samples[voice.position];
                let p = voice.pan.clamp(-1.0, 1.0);
                let pan_l = ((1.0 - p) * 0.5).sqrt();
                let pan_r = ((1.0 + p) * 0.5).sqrt();

                out_l += s * voice.volume * pan_l;
                out_r += s * voice.volume * pan_r;
                voice.position += 1;
                true
            } else if voice.loop_enabled {
                voice.position = 0;
                true
            } else {
                false
            }
        });

        (out_l, out_r)
    }
}
