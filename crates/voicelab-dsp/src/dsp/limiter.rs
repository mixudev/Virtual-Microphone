use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LimiterConfig {
    pub enabled: bool,
    pub ceiling_db: f32, // -12.0 to 0.0 dB
    pub release_ms: f32, // 5.0 to 500.0 ms
}

impl Default for LimiterConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            ceiling_db: -0.5,
            release_ms: 50.0,
        }
    }
}

pub struct BrickwallLimiter {
    pub config: LimiterConfig,
    sample_rate: f32,
    envelope: f32,
    release_coeff: f32,
}

impl BrickwallLimiter {
    pub fn new(sample_rate: f32) -> Self {
        let config = LimiterConfig::default();
        let mut lim = Self {
            config,
            sample_rate,
            envelope: 0.0,
            release_coeff: 0.0,
        };
        lim.recalculate();
        lim
    }

    pub fn set_config(&mut self, config: LimiterConfig) {
        self.config = config;
        self.recalculate();
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        self.sample_rate = sample_rate;
        self.recalculate();
    }

    fn recalculate(&mut self) {
        let release_sec = (self.config.release_ms * 0.001).max(0.001);
        self.release_coeff = (-1.0 / (release_sec * self.sample_rate)).exp();
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if !self.config.enabled {
            return input;
        }

        let ceiling_linear = 10.0_f32.powf(self.config.ceiling_db / 20.0);
        let abs_in = input.abs();

        // Fast peak attack, exponential decay release
        if abs_in > self.envelope {
            self.envelope = abs_in;
        } else {
            self.envelope = abs_in + self.release_coeff * (self.envelope - abs_in);
        }

        let gain = if self.envelope > ceiling_linear {
            ceiling_linear / self.envelope
        } else {
            1.0
        };

        (input * gain).clamp(-ceiling_linear, ceiling_linear)
    }

    pub fn reset(&mut self) {
        self.envelope = 0.0;
    }
}
