use super::biquad::{BiquadFilter, EQBandConfig, FilterType};
use super::compressor::{Compressor, CompressorConfig};
use super::delay::{DelayConfig, DelayLine};
use super::gate::{NoiseGate, NoiseGateConfig};
use super::limiter::{BrickwallLimiter, LimiterConfig};
use super::pitch::{PitchConfig, PitchShifter};
use super::reverb::{ReverbConfig, SchroederReverb};
use super::saturation::{SaturationConfig, Saturator};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DSPChainConfig {
    pub input_gain_db: f32,
    pub output_gain_db: f32,
    pub bypass: bool,
    pub gate: NoiseGateConfig,
    pub eq_bands: Vec<EQBandConfig>,
    pub pitch: PitchConfig,
    pub compressor: CompressorConfig,
    pub saturation: SaturationConfig,
    pub reverb: ReverbConfig,
    pub delay: DelayConfig,
    pub limiter: LimiterConfig,
}

impl Default for DSPChainConfig {
    fn default() -> Self {
        Self {
            input_gain_db: 0.0,
            output_gain_db: 0.0,
            bypass: false,
            gate: NoiseGateConfig::default(),
            eq_bands: vec![
                EQBandConfig {
                    id: "b1".into(),
                    name: "Low Cut".into(),
                    band_type: FilterType::LowShelf,
                    frequency: 90.0,
                    gain: -2.0,
                    q: 0.707,
                    enabled: true,
                },
                EQBandConfig {
                    id: "b2".into(),
                    name: "Low Mid".into(),
                    band_type: FilterType::Peaking,
                    frequency: 320.0,
                    gain: -1.5,
                    q: 1.2,
                    enabled: true,
                },
                EQBandConfig {
                    id: "b3".into(),
                    name: "Mid".into(),
                    band_type: FilterType::Peaking,
                    frequency: 1200.0,
                    gain: 1.0,
                    q: 1.0,
                    enabled: true,
                },
                EQBandConfig {
                    id: "b4".into(),
                    name: "High Mid".into(),
                    band_type: FilterType::Peaking,
                    frequency: 4000.0,
                    gain: 2.0,
                    q: 1.0,
                    enabled: true,
                },
                EQBandConfig {
                    id: "b5".into(),
                    name: "Air".into(),
                    band_type: FilterType::HighShelf,
                    frequency: 10000.0,
                    gain: 2.5,
                    q: 0.707,
                    enabled: true,
                },
            ],
            pitch: PitchConfig::default(),
            compressor: CompressorConfig::default(),
            saturation: SaturationConfig::default(),
            reverb: ReverbConfig::default(),
            delay: DelayConfig::default(),
            limiter: LimiterConfig::default(),
        }
    }
}

pub struct DSPChain {
    pub config: DSPChainConfig,
    sample_rate: f32,
    gate: NoiseGate,
    eq_filters: Vec<BiquadFilter>,
    pitch: PitchShifter,
    compressor: Compressor,
    saturation: Saturator,
    reverb: SchroederReverb,
    delay: DelayLine,
    limiter: BrickwallLimiter,
    input_gain_linear: f32,
    output_gain_linear: f32,
}

impl DSPChain {
    pub fn new(sample_rate: f32) -> Self {
        let config = DSPChainConfig::default();
        let eq_filters = config
            .eq_bands
            .iter()
            .map(|b| {
                let mut filter = BiquadFilter::new();
                filter.configure(b.band_type, b.frequency, b.gain, b.q, sample_rate);
                filter
            })
            .collect();

        Self {
            config,
            sample_rate,
            gate: NoiseGate::new(sample_rate),
            eq_filters,
            pitch: PitchShifter::new(sample_rate),
            compressor: Compressor::new(sample_rate),
            saturation: Saturator::new(),
            reverb: SchroederReverb::new(sample_rate),
            delay: DelayLine::new(sample_rate),
            limiter: BrickwallLimiter::new(sample_rate),
            input_gain_linear: 1.0,
            output_gain_linear: 1.0,
        }
    }

    pub fn set_config(&mut self, config: DSPChainConfig) {
        self.input_gain_linear = 10.0_f32.powf(config.input_gain_db / 20.0);
        self.output_gain_linear = 10.0_f32.powf(config.output_gain_db / 20.0);

        self.gate.set_config(config.gate.clone());
        self.pitch.set_config(config.pitch.clone());
        self.compressor.set_config(config.compressor.clone());
        self.saturation.config = config.saturation.clone();
        self.reverb.set_config(config.reverb.clone());
        self.delay.set_config(config.delay.clone());
        self.limiter.set_config(config.limiter.clone());

        // Reconfigure EQ Filters
        self.eq_filters.clear();
        for band in &config.eq_bands {
            let mut filter = BiquadFilter::new();
            if band.enabled {
                filter.configure(band.band_type, band.frequency, band.gain, band.q, self.sample_rate);
            }
            self.eq_filters.push(filter);
        }

        self.config = config;
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        self.sample_rate = sample_rate;
        self.gate.set_sample_rate(sample_rate);
        self.pitch.set_sample_rate(sample_rate);
        self.compressor.set_sample_rate(sample_rate);
        self.reverb.set_sample_rate(sample_rate);
        self.delay.set_sample_rate(sample_rate);
        self.limiter.set_sample_rate(sample_rate);
        self.set_config(self.config.clone());
    }

    #[inline(always)]
    pub fn process_sample(&mut self, input: f32) -> f32 {
        if self.config.bypass {
            return input;
        }

        // 1. Input Gain
        let mut sample = input * self.input_gain_linear;

        // 2. Noise Gate
        sample = self.gate.process_sample(sample);

        // 3. 5-Band Parametric EQ
        for (idx, filter) in self.eq_filters.iter_mut().enumerate() {
            if let Some(band) = self.config.eq_bands.get(idx) {
                if band.enabled {
                    sample = filter.process_sample(sample);
                }
            }
        }

        // 4. Pitch & Formant Shifter
        sample = self.pitch.process_sample(sample);

        // 5. Dynamic Compressor
        sample = self.compressor.process_sample(sample);

        // 6. Saturation / Tube Warmth
        sample = self.saturation.process_sample(sample);

        // 7. Spatial Reverb
        sample = self.reverb.process_sample(sample);

        // 8. Stereo / Mono Delay
        sample = self.delay.process_sample(sample);

        // 9. Output Post-Gain
        sample *= self.output_gain_linear;

        // 10. Safety Brickwall Limiter
        sample = self.limiter.process_sample(sample);

        sample
    }

    pub fn reset(&mut self) {
        self.gate.reset();
        for f in &mut self.eq_filters {
            f.reset();
        }
        self.pitch.reset();
        self.compressor.reset();
        self.saturation.reset();
        self.reverb.reset();
        self.delay.reset();
        self.limiter.reset();
    }
}
