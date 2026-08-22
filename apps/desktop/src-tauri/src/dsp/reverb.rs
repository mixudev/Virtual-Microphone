use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReverbConfig {
    pub enabled: bool,
    pub room_size: f32,  // 0.0 to 1.0
    pub decay_time: f32, // 0.1 to 10.0 s
    pub damping: f32,    // 0.0 to 1.0
    pub mix: f32,        // 0.0 to 1.0
}

impl Default for ReverbConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            room_size: 0.5,
            decay_time: 1.5,
            damping: 0.4,
            mix: 0.25,
        }
    }
}

// Lowpass feedback comb filter
struct CombFilter {
    buffer: Vec<f32>,
    pos: usize,
    filter_state: f32,
}

impl CombFilter {
    fn new(size: usize) -> Self {
        Self {
            buffer: vec![0.0; size],
            pos: 0,
            filter_state: 0.0,
        }
    }

    #[inline(always)]
    fn process(&mut self, input: f32, feedback: f32, damp: f32) -> f32 {
        let output = self.buffer[self.pos];
        self.filter_state = output * (1.0 - damp) + self.filter_state * damp;
        self.buffer[self.pos] = input + self.filter_state * feedback;
        self.pos = (self.pos + 1) % self.buffer.len();
        output
    }

    fn reset(&mut self) {
        self.buffer.fill(0.0);
        self.filter_state = 0.0;
        self.pos = 0;
    }
}

// Allpass diffuser filter
struct AllpassFilter {
    buffer: Vec<f32>,
    pos: usize,
}

impl AllpassFilter {
    fn new(size: usize) -> Self {
        Self {
            buffer: vec![0.0; size],
            pos: 0,
        }
    }

    #[inline(always)]
    fn process(&mut self, input: f32, feedback: f32) -> f32 {
        let buf_out = self.buffer[self.pos];
        let output = -input + buf_out;
        self.buffer[self.pos] = input + (buf_out * feedback);
        self.pos = (self.pos + 1) % self.buffer.len();
        output
    }

    fn reset(&mut self) {
        self.buffer.fill(0.0);
        self.pos = 0;
    }
}

pub struct SchroederReverb {
    pub config: ReverbConfig,
    sample_rate: f32,
    combs: Vec<CombFilter>,
    allpasses: Vec<AllpassFilter>,
}

impl SchroederReverb {
    pub fn new(sample_rate: f32) -> Self {
        // Tuned prime delays (scaled by sample rate relative to 44.1kHz)
        let scale = sample_rate / 44100.0;
        let comb_lengths = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
        let allpass_lengths = [556, 441, 341, 225];

        let combs = comb_lengths
            .iter()
            .map(|&l| CombFilter::new((l as f32 * scale) as usize))
            .collect();

        let allpasses = allpass_lengths
            .iter()
            .map(|&l| AllpassFilter::new((l as f32 * scale) as usize))
            .collect();

        Self {
            config: ReverbConfig::default(),
            sample_rate,
            combs,
            allpasses,
        }
    }

    pub fn set_config(&mut self, config: ReverbConfig) {
        self.config = config;
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        *self = Self::new(sample_rate);
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if !self.config.enabled || self.config.mix <= 0.01 {
            return input;
        }

        let feedback = (self.config.room_size * 0.28 + 0.7).clamp(0.0, 0.98);
        let damp = self.config.damping.clamp(0.0, 1.0) * 0.4;

        // Parallel Comb filters
        let mut out = 0.0;
        for comb in &mut self.combs {
            out += comb.process(input * 0.015, feedback, damp);
        }

        // Series Allpass filters
        for allpass in &mut self.allpasses {
            out = allpass.process(out, 0.5);
        }

        let mix = self.config.mix.clamp(0.0, 1.0);
        input * (1.0 - mix) + out * mix * 4.0
    }

    pub fn reset(&mut self) {
        for c in &mut self.combs {
            c.reset();
        }
        for a in &mut self.allpasses {
            a.reset();
        }
    }
}
