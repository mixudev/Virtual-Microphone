use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NoiseGateConfig {
    pub enabled: bool,
    pub threshold_db: f32, // e.g. -45 dB
    pub attack_ms: f32,    // e.g. 2.0 ms
    pub hold_ms: f32,      // e.g. 50.0 ms
    pub release_ms: f32,   // e.g. 100.0 ms
}

impl Default for NoiseGateConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            threshold_db: -45.0,
            attack_ms: 2.0,
            hold_ms: 50.0,
            release_ms: 120.0,
        }
    }
}

pub struct NoiseGate {
    pub config: NoiseGateConfig,
    sample_rate: f32,
    envelope: f32,
    gain: f32,
    hold_counter: usize,
    attack_coeff: f32,
    release_coeff: f32,
    hold_samples: usize,
}

impl NoiseGate {
    pub fn new(sample_rate: f32) -> Self {
        let config = NoiseGateConfig::default();
        let mut gate = Self {
            config,
            sample_rate,
            envelope: 0.0,
            gain: 0.0,
            hold_counter: 0,
            attack_coeff: 0.0,
            release_coeff: 0.0,
            hold_samples: 0,
        };
        gate.recalculate();
        gate
    }

    pub fn set_config(&mut self, config: NoiseGateConfig) {
        self.config = config;
        self.recalculate();
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        self.sample_rate = sample_rate;
        self.recalculate();
    }

    fn recalculate(&mut self) {
        let attack_time_sec = (self.config.attack_ms * 0.001).max(0.0001);
        let release_time_sec = (self.config.release_ms * 0.001).max(0.001);
        self.attack_coeff = (-1.0 / (attack_time_sec * self.sample_rate)).exp();
        self.release_coeff = (-1.0 / (release_time_sec * self.sample_rate)).exp();
        self.hold_samples = ((self.config.hold_ms * 0.001) * self.sample_rate) as usize;
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if !self.config.enabled {
            return input;
        }

        let abs_in = input.abs();
        let thresh_linear = 10.0_f32.powf(self.config.threshold_db / 20.0);
        let hyst_low = thresh_linear * 0.8; // 2dB hysteresis to prevent chatter

        // Envelope detection
        if abs_in > self.envelope {
            self.envelope = abs_in + self.attack_coeff * (self.envelope - abs_in);
        } else {
            self.envelope = abs_in + self.release_coeff * (self.envelope - abs_in);
        }

        let target_gain = if self.envelope >= thresh_linear {
            self.hold_counter = self.hold_samples;
            1.0
        } else if self.hold_counter > 0 {
            self.hold_counter -= 1;
            1.0
        } else if self.envelope <= hyst_low {
            0.0
        } else {
            self.gain
        };

        // Smooth gain transition
        if target_gain > self.gain {
            self.gain = target_gain + self.attack_coeff * (self.gain - target_gain);
        } else {
            self.gain = target_gain + self.release_coeff * (self.gain - target_gain);
        }

        input * self.gain
    }

    pub fn reset(&mut self) {
        self.envelope = 0.0;
        self.gain = 0.0;
        self.hold_counter = 0;
    }
}
