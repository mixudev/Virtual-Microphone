use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SaturationConfig {
    pub enabled: bool,
    pub drive: f32,  // 0.0 to 10.0
    pub warmth: f32, // 0.0 to 1.0
    pub mix: f32,    // 0.0 to 1.0
}

impl Default for SaturationConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            drive: 1.0,
            warmth: 0.5,
            mix: 0.5,
        }
    }
}

pub struct Saturator {
    pub config: SaturationConfig,
    prev_sample: f32,
}

impl Saturator {
    pub fn new() -> Self {
        Self {
            config: SaturationConfig::default(),
            prev_sample: 0.0,
        }
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if !self.config.enabled || self.config.drive <= 0.01 {
            return input;
        }

        let gain = 1.0 + self.config.drive;
        let x = input * gain;

        // Tube / Soft-clip polynomial saturation: f(x) = 1.5*x - 0.5*x^3
        let saturated = if x > 1.0 {
            1.0
        } else if x < -1.0 {
            -1.0
        } else {
            1.5 * x - 0.5 * x * x * x
        };

        // Warmth lowpass filtering
        let warmth_factor = self.config.warmth.clamp(0.0, 1.0) * 0.4;
        let filtered = saturated * (1.0 - warmth_factor) + self.prev_sample * warmth_factor;
        self.prev_sample = filtered;

        let mix = self.config.mix.clamp(0.0, 1.0);
        (input * (1.0 - mix) + filtered * mix) / (gain.sqrt())
    }

    pub fn reset(&mut self) {
        self.prev_sample = 0.0;
    }
}
