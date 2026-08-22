use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SaturationCurve {
    SoftClip,
    Tube,
    Tape,
    DigitalFuzz,
}

impl Default for SaturationCurve {
    fn default() -> Self {
        SaturationCurve::SoftClip
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SaturationConfig {
    pub enabled: bool,
    pub drive: f32,  // 0.0 to 10.0
    pub warmth: f32, // 0.0 to 1.0
    pub mix: f32,    // 0.0 to 1.0
    #[serde(default)]
    pub curve: SaturationCurve,
}

impl Default for SaturationConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            drive: 1.0,
            warmth: 0.5,
            mix: 0.5,
            curve: SaturationCurve::default(),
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

        // Apply curve-specific saturation algorithm
        let saturated = match self.config.curve {
            SaturationCurve::SoftClip => {
                // Polynomial soft clip: f(x) = 1.5*x - 0.5*x^3
                if x > 1.0 {
                    1.0
                } else if x < -1.0 {
                    -1.0
                } else {
                    1.5 * x - 0.5 * x * x * x
                }
            }
            SaturationCurve::Tube => {
                // Tube/tanh saturation: smooth asymmetric warmth
                let k = gain.ln().max(0.5);
                (x * k).tanh() / k.tanh().max(0.001)
            }
            SaturationCurve::Tape => {
                // Tape saturation: x / (1 + |x|) — compresses without hard clip
                x / (1.0 + x.abs())
            }
            SaturationCurve::DigitalFuzz => {
                // Hard clip + odd harmonic content
                let clipped = x.clamp(-1.0, 1.0);
                let x2 = clipped * clipped;
                let x3 = clipped * x2;
                let x5 = x3 * x2;
                // Add odd harmonics: fundamental + 3rd + 5th
                (clipped + 0.3 * x3 - 0.1 * x5).clamp(-1.0, 1.0)
            }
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
