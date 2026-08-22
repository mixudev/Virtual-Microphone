pub mod biquad;
pub mod compressor;
pub mod delay;
pub mod gate;
pub mod limiter;
pub mod pitch;
pub mod reverb;
pub mod saturation;
pub mod chain;

pub use biquad::{BiquadFilter, EQBandConfig, FilterType};
pub use compressor::{Compressor, CompressorConfig};
pub use delay::{DelayConfig, DelayLine};
pub use gate::{NoiseGate, NoiseGateConfig};
pub use limiter::{BrickwallLimiter, LimiterConfig};
pub use pitch::{PitchAlgorithm, PitchConfig, PitchShifter};
pub use reverb::{ReverbConfig, SchroederReverb};
pub use saturation::{SaturationConfig, SaturationCurve, Saturator};
pub use chain::{DSPChain, DSPChainConfig};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_biquad_stability_and_no_nan() {
        let mut filter = BiquadFilter::new();
        filter.configure(FilterType::Peaking, 1000.0, 6.0, 1.0, 48000.0);

        for i in 0..1000 {
            let input = (i as f32 * 0.1).sin();
            let output = filter.process_sample(input);
            assert!(!output.is_nan(), "Filter output should never be NaN");
            assert!(!output.is_infinite(), "Filter output should never be Infinity");
        }
    }

    #[test]
    fn test_noise_gate_attenuation() {
        let mut gate = NoiseGate::new(48000.0);
        gate.set_config(NoiseGateConfig {
            enabled: true,
            threshold_db: -30.0,
            attack_ms: 1.0,
            hold_ms: 10.0,
            release_ms: 50.0,
        });

        // Feed quiet signal (-50 dB = ~0.00316)
        for _ in 0..1000 {
            let _ = gate.process_sample(0.002);
        }
        let quiet_out = gate.process_sample(0.002);
        assert!(quiet_out < 0.001, "Gate should attenuate signal below threshold");

        // Feed loud signal (0 dB = 1.0)
        let mut loud_out = 0.0;
        for _ in 0..500 {
            loud_out = gate.process_sample(0.8);
        }
        assert!(loud_out > 0.7, "Gate should open on loud signal");
    }

    #[test]
    fn test_compressor_gain_reduction() {
        let mut comp = Compressor::new(48000.0);
        comp.set_config(CompressorConfig {
            enabled: true,
            threshold_db: -12.0,
            ratio: 4.0,
            attack_ms: 2.0,
            release_ms: 50.0,
            knee_db: 0.0,
            makeup_gain_db: 0.0,
        });

        // Feed hot signal (+6 dB equivalent = 2.0)
        let mut output = 0.0;
        for _ in 0..1000 {
            output = comp.process_sample(2.0);
        }
        assert!(output < 2.0, "Compressor must reduce loud signal level");
        assert!(!output.is_nan());
    }

    #[test]
    fn test_limiter_brickwall_ceiling() {
        let mut limiter = BrickwallLimiter::new(48000.0);
        limiter.set_config(LimiterConfig {
            enabled: true,
            ceiling_db: -0.5,
            release_ms: 20.0,
            lookahead_ms: 0.0,
        });

        let max_allowed = 10.0_f32.powf(-0.5 / 20.0) + 1e-4;

        // Feed massive overload signals (+20 dB)
        for _ in 0..500 {
            let out = limiter.process_sample(10.0);
            assert!(out.abs() <= max_allowed, "Limiter must strictly protect the ceiling: got {}", out);
        }
    }

    #[test]
    fn test_dsp_chain_full_pipeline() {
        let mut chain = DSPChain::new(48000.0);
        let mut buffer = vec![0.0; 256];

        for (i, sample) in buffer.iter_mut().enumerate() {
            let input = (i as f32 * 0.05).sin() * 0.8;
            *sample = chain.process_sample(input);
            assert!(!sample.is_nan());
            assert!(!sample.is_infinite());
        }
    }
}
