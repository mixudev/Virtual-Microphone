use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DelayConfig {
    pub enabled: bool,
    pub delay_ms: f32,    // 10.0 to 1000.0 ms
    pub feedback: f32,    // 0.0 to 0.95
    pub high_cut_hz: f32, // 1000.0 to 20000.0 Hz
    pub ping_pong: bool,
    pub mix: f32,         // 0.0 to 1.0
}

impl Default for DelayConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            delay_ms: 180.0,
            feedback: 0.3,
            high_cut_hz: 5000.0,
            ping_pong: false,
            mix: 0.2,
        }
    }
}

pub struct DelayLine {
    pub config: DelayConfig,
    sample_rate: f32,
    buffer: Vec<f32>,
    write_pos: usize,
    damp_state: f32,
}

impl DelayLine {
    pub fn new(sample_rate: f32) -> Self {
        let max_samples = (sample_rate * 2.0) as usize; // 2 seconds max
        Self {
            config: DelayConfig::default(),
            sample_rate,
            buffer: vec![0.0; max_samples],
            write_pos: 0,
            damp_state: 0.0,
        }
    }

    pub fn set_config(&mut self, config: DelayConfig) {
        self.config = config;
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        self.sample_rate = sample_rate;
        let max_samples = (sample_rate * 2.0) as usize;
        self.buffer = vec![0.0; max_samples];
        self.write_pos = 0;
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if !self.config.enabled || self.config.mix <= 0.01 {
            return input;
        }

        let delay_samples = ((self.config.delay_ms * 0.001 * self.sample_rate) as usize)
            .clamp(1, self.buffer.len() - 1);

        let read_pos = (self.write_pos + self.buffer.len() - delay_samples) % self.buffer.len();
        let delayed = self.buffer[read_pos];

        // Lowpass damping filter
        let cutoff = (self.config.high_cut_hz / (self.sample_rate * 0.5)).clamp(0.01, 1.0);
        self.damp_state = delayed * cutoff + self.damp_state * (1.0 - cutoff);

        // Feedback
        let fb = self.config.feedback.clamp(0.0, 0.95);
        self.buffer[self.write_pos] = input + self.damp_state * fb;

        self.write_pos = (self.write_pos + 1) % self.buffer.len();

        let mix = self.config.mix.clamp(0.0, 1.0);
        input * (1.0 - mix) + delayed * mix
    }

    pub fn reset(&mut self) {
        self.buffer.fill(0.0);
        self.write_pos = 0;
        self.damp_state = 0.0;
    }
}
