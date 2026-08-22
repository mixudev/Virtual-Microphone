use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LimiterConfig {
    pub enabled: bool,
    pub ceiling_db: f32, // -12.0 to 0.0 dB
    pub release_ms: f32, // 5.0 to 500.0 ms
    #[serde(default = "default_lookahead_ms")]
    pub lookahead_ms: f32, // 0.0 to 10.0 ms
}

fn default_lookahead_ms() -> f32 {
    3.0
}

impl Default for LimiterConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            ceiling_db: -0.5,
            release_ms: 50.0,
            lookahead_ms: 3.0,
        }
    }
}

pub struct BrickwallLimiter {
    pub config: LimiterConfig,
    sample_rate: f32,
    envelope: f32,
    release_coeff: f32,
    // Lookahead delay buffer
    lookahead_buf: Vec<f32>,
    lookahead_pos: usize,
    lookahead_samples: usize,
}

impl BrickwallLimiter {
    pub fn new(sample_rate: f32) -> Self {
        let config = LimiterConfig::default();
        let lookahead_samples = ((config.lookahead_ms * 0.001 * sample_rate) as usize).max(1);
        let mut lim = Self {
            config,
            sample_rate,
            envelope: 0.0,
            release_coeff: 0.0,
            lookahead_buf: vec![0.0; lookahead_samples],
            lookahead_pos: 0,
            lookahead_samples,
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

        // Resize lookahead buffer when parameters change
        let new_lookahead = ((self.config.lookahead_ms * 0.001 * self.sample_rate) as usize).max(1);
        if new_lookahead != self.lookahead_samples {
            self.lookahead_samples = new_lookahead;
            self.lookahead_buf = vec![0.0; self.lookahead_samples];
            self.lookahead_pos = 0;
        }
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if !self.config.enabled {
            return input;
        }

        let ceiling_linear = 10.0_f32.powf(self.config.ceiling_db / 20.0);

        // Write current input into lookahead delay buffer
        self.lookahead_buf[self.lookahead_pos] = input;

        // Read the delayed sample (lookahead_samples positions ago)
        let delayed_pos = (self.lookahead_pos + 1) % self.lookahead_samples;
        let delayed = self.lookahead_buf[delayed_pos];

        self.lookahead_pos = (self.lookahead_pos + 1) % self.lookahead_samples;

        // Peak detection on the current (non-delayed) input for look-ahead gain calculation
        let abs_in = input.abs();
        if abs_in > self.envelope {
            self.envelope = abs_in;
        } else {
            self.envelope = abs_in + self.release_coeff * (self.envelope - abs_in);
        }

        // Apply gain reduction to the delayed output
        let gain = if self.envelope > ceiling_linear {
            ceiling_linear / self.envelope
        } else {
            1.0
        };

        (delayed * gain).clamp(-ceiling_linear, ceiling_linear)
    }

    pub fn reset(&mut self) {
        self.envelope = 0.0;
        self.lookahead_buf.fill(0.0);
        self.lookahead_pos = 0;
    }
}
