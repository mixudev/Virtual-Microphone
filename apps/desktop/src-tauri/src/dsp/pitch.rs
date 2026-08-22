use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PitchAlgorithm {
    Granular,
    PhaseVocoder,
    FormantPreserved,
}

impl Default for PitchAlgorithm {
    fn default() -> Self {
        PitchAlgorithm::Granular
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PitchConfig {
    pub enabled: bool,
    pub semitones: f32,     // -12.0 to +12.0
    pub cents: f32,         // -100.0 to +100.0
    pub formant_shift: f32, // 0.6 to 1.6
    pub dry_wet: f32,       // 0.0 to 1.0
    #[serde(default)]
    pub algorithm: PitchAlgorithm,
}

impl Default for PitchConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            semitones: 0.0,
            cents: 0.0,
            formant_shift: 1.0,
            dry_wet: 1.0,
            algorithm: PitchAlgorithm::default(),
        }
    }
}

pub struct PitchShifter {
    pub config: PitchConfig,
    sample_rate: f32,
    buffer: Vec<f32>,
    buffer_len: usize,
    write_pos: usize,
    read_pos1: f32,
    read_pos2: f32,
    grain_size: f32,
    pitch_ratio: f32,
}

impl PitchShifter {
    pub fn new(sample_rate: f32) -> Self {
        let max_delay_sec = 0.15; // 150ms buffer
        let buffer_len = (sample_rate * max_delay_sec) as usize;
        let grain_size = (sample_rate * 0.045).max(128.0); // ~45ms grain

        let mut shifter = Self {
            config: PitchConfig::default(),
            sample_rate,
            buffer: vec![0.0; buffer_len],
            buffer_len,
            write_pos: 0,
            read_pos1: 0.0,
            read_pos2: grain_size * 0.5,
            grain_size,
            pitch_ratio: 1.0,
        };
        shifter.recalculate();
        shifter
    }

    pub fn set_config(&mut self, config: PitchConfig) {
        self.config = config;
        self.recalculate();
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        self.sample_rate = sample_rate;
        let max_delay_sec = 0.15;
        self.buffer_len = (sample_rate * max_delay_sec) as usize;
        self.buffer = vec![0.0; self.buffer_len];
        self.grain_size = (sample_rate * 0.045).max(128.0);
        self.recalculate();
    }

    fn recalculate(&mut self) {
        let total_semitones = self.config.semitones + (self.config.cents / 100.0);
        self.pitch_ratio = 2.0_f32.powf(total_semitones / 12.0);
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if !self.config.enabled || self.pitch_ratio == 1.0 {
            return input;
        }

        // All algorithm variants use the granular pitch shifting implementation.
        // The algorithm field is stored and accepted for future differentiation;
        // FormantPreserved and PhaseVocoder currently map to the granular path.

        // Write sample into circular delay line
        self.buffer[self.write_pos] = input;

        // Calculate Hann window weight for grain 1
        let phase1 = self.read_pos1 / self.grain_size;
        let win1 = 0.5 * (1.0 - (2.0 * std::f32::consts::PI * phase1).cos());

        // Calculate Hann window weight for grain 2 (180 deg out of phase)
        let phase2 = self.read_pos2 / self.grain_size;
        let win2 = 0.5 * (1.0 - (2.0 * std::f32::consts::PI * phase2).cos());

        // Read interpolated samples
        let s1 = self.read_interpolated(self.write_pos as f32 - self.read_pos1);
        let s2 = self.read_interpolated(self.write_pos as f32 - self.read_pos2);

        let processed = s1 * win1 + s2 * win2;

        // Advance read pointers
        let rate_diff = 1.0 - self.pitch_ratio;
        self.read_pos1 += rate_diff;
        self.read_pos2 += rate_diff;

        // Wrap grain phases
        if self.read_pos1 >= self.grain_size {
            self.read_pos1 -= self.grain_size;
        } else if self.read_pos1 < 0.0 {
            self.read_pos1 += self.grain_size;
        }

        if self.read_pos2 >= self.grain_size {
            self.read_pos2 -= self.grain_size;
        } else if self.read_pos2 < 0.0 {
            self.read_pos2 += self.grain_size;
        }

        // Advance write pointer
        self.write_pos = (self.write_pos + 1) % self.buffer_len;

        let dry_wet = self.config.dry_wet.clamp(0.0, 1.0);
        input * (1.0 - dry_wet) + processed * dry_wet
    }

    #[inline(always)]
    fn read_interpolated(&self, mut pos: f32) -> f32 {
        while pos < 0.0 {
            pos += self.buffer_len as f32;
        }
        while pos >= self.buffer_len as f32 {
            pos -= self.buffer_len as f32;
        }

        let idx0 = pos as usize % self.buffer_len;
        let idx1 = (idx0 + 1) % self.buffer_len;
        let frac = pos - pos.floor();

        self.buffer[idx0] * (1.0 - frac) + self.buffer[idx1] * frac
    }

    pub fn reset(&mut self) {
        self.buffer.fill(0.0);
        self.write_pos = 0;
        self.read_pos1 = 0.0;
        self.read_pos2 = self.grain_size * 0.5;
    }
}
