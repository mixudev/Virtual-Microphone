use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompressorConfig {
    pub enabled: bool,
    pub threshold_db: f32,   // -40 to 0 dB
    pub ratio: f32,          // 1.0 to 20.0
    pub attack_ms: f32,      // 0.1 to 100.0 ms
    pub release_ms: f32,     // 10.0 to 1000.0 ms
    pub knee_db: f32,        // 0.0 to 12.0 dB
    pub makeup_gain_db: f32, // 0.0 to 24.0 dB
}

impl Default for CompressorConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            threshold_db: -18.0,
            ratio: 3.5,
            attack_ms: 10.0,
            release_ms: 100.0,
            knee_db: 4.0,
            makeup_gain_db: 2.5,
        }
    }
}

pub struct Compressor {
    pub config: CompressorConfig,
    sample_rate: f32,
    envelope_db: f32,
    attack_coeff: f32,
    release_coeff: f32,
    makeup_linear: f32,
}

impl Compressor {
    pub fn new(sample_rate: f32) -> Self {
        let config = CompressorConfig::default();
        let mut comp = Self {
            config,
            sample_rate,
            envelope_db: -96.0,
            attack_coeff: 0.0,
            release_coeff: 0.0,
            makeup_linear: 1.0,
        };
        comp.recalculate();
        comp
    }

    pub fn set_config(&mut self, config: CompressorConfig) {
        self.config = config;
        self.recalculate();
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        self.sample_rate = sample_rate;
        self.recalculate();
    }

    fn recalculate(&mut self) {
        let attack_sec = (self.config.attack_ms * 0.001).max(0.0001);
        let release_sec = (self.config.release_ms * 0.001).max(0.001);
        self.attack_coeff = (-1.0 / (attack_sec * self.sample_rate)).exp();
        self.release_coeff = (-1.0 / (release_sec * self.sample_rate)).exp();
        self.makeup_linear = 10.0_f32.powf(self.config.makeup_gain_db / 20.0);
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if !self.config.enabled {
            return input;
        }

        let abs_in = input.abs().max(1e-6);
        let input_db = 20.0 * abs_in.log10();

        // Envelope detection in log/dB domain
        if input_db > self.envelope_db {
            self.envelope_db = input_db + self.attack_coeff * (self.envelope_db - input_db);
        } else {
            self.envelope_db = input_db + self.release_coeff * (self.envelope_db - input_db);
        }

        // Static compression curve with soft knee
        let t = self.config.threshold_db;
        let r = self.config.ratio.max(1.0);
        let w = self.config.knee_db.max(0.0);

        let gr_db = if w > 0.0 && 2.0 * (self.envelope_db - t).abs() <= w {
            // Soft knee quadratic region
            let x = self.envelope_db - t + w * 0.5;
            -((1.0 - 1.0 / r) * (x * x) / (2.0 * w))
        } else if self.envelope_db > t + w * 0.5 {
            // Linear ratio region
            -(self.envelope_db - t) * (1.0 - 1.0 / r)
        } else {
            0.0
        };

        let gain_linear = 10.0_f32.powf(gr_db / 20.0);
        input * gain_linear * self.makeup_linear
    }

    pub fn reset(&mut self) {
        self.envelope_db = -96.0;
    }
}
