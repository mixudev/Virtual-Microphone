use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChannelStrip {
    pub id: String,
    pub name: String,
    pub volume_db: f32,
    pub pan: f32, // -1.0 (Left) to +1.0 (Right)
    pub mute: bool,
    pub solo: bool,
    pub route_to_monitor: bool,
    pub route_to_virtual: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MixerConfig {
    pub channels: HashMap<String, ChannelStrip>,
    pub master_volume_db: f32,
    pub master_mute: bool,
    pub limiter_enabled: bool,
}

impl Default for MixerConfig {
    fn default() -> Self {
        let mut channels = HashMap::new();
        channels.insert(
            "mic".into(),
            ChannelStrip {
                id: "mic".into(),
                name: "Microphone (FX)".into(),
                volume_db: 0.0,
                pan: 0.0,
                mute: false,
                solo: false,
                route_to_monitor: true,
                route_to_virtual: true,
            },
        );
        channels.insert(
            "music".into(),
            ChannelStrip {
                id: "music".into(),
                name: "Music Player".into(),
                volume_db: -3.0,
                pan: 0.0,
                mute: false,
                solo: false,
                route_to_monitor: true,
                route_to_virtual: true,
            },
        );
        channels.insert(
            "soundboard".into(),
            ChannelStrip {
                id: "soundboard".into(),
                name: "Soundboard / SFX".into(),
                volume_db: 0.0,
                pan: 0.0,
                mute: false,
                solo: false,
                route_to_monitor: true,
                route_to_virtual: true,
            },
        );

        Self {
            channels,
            master_volume_db: 0.0,
            master_mute: false,
            limiter_enabled: true,
        }
    }
}

pub struct AudioMixer {
    pub config: MixerConfig,
}

impl AudioMixer {
    pub fn new() -> Self {
        Self {
            config: MixerConfig::default(),
        }
    }

    /// Sums individual channel stereo frames into monitor and virtual outputs
    #[inline(always)]
    pub fn mix_channels(
        &self,
        mic_sample: f32,
        music_l: f32,
        music_r: f32,
        sfx_l: f32,
        sfx_r: f32,
    ) -> (f32, f32, f32, f32) {
        let has_any_solo = self.config.channels.values().any(|c| c.solo);

        let mut monitor_l = 0.0;
        let mut monitor_r = 0.0;
        let mut virtual_l = 0.0;
        let mut virtual_r = 0.0;

        // 1. Microphone Channel
        if let Some(ch) = self.config.channels.get("mic") {
            if !ch.mute && (!has_any_solo || ch.solo) {
                let gain = 10.0_f32.powf(ch.volume_db / 20.0);
                let (pan_l, pan_r) = calculate_pan_laws(ch.pan);
                let l = mic_sample * gain * pan_l;
                let r = mic_sample * gain * pan_r;
                if ch.route_to_monitor {
                    monitor_l += l;
                    monitor_r += r;
                }
                if ch.route_to_virtual {
                    virtual_l += l;
                    virtual_r += r;
                }
            }
        }

        // 2. Music Channel
        if let Some(ch) = self.config.channels.get("music") {
            if !ch.mute && (!has_any_solo || ch.solo) {
                let gain = 10.0_f32.powf(ch.volume_db / 20.0);
                let (pan_l, pan_r) = calculate_pan_laws(ch.pan);
                let l = music_l * gain * pan_l;
                let r = music_r * gain * pan_r;
                if ch.route_to_monitor {
                    monitor_l += l;
                    monitor_r += r;
                }
                if ch.route_to_virtual {
                    virtual_l += l;
                    virtual_r += r;
                }
            }
        }

        // 3. Soundboard Channel
        if let Some(ch) = self.config.channels.get("soundboard") {
            if !ch.mute && (!has_any_solo || ch.solo) {
                let gain = 10.0_f32.powf(ch.volume_db / 20.0);
                let (pan_l, pan_r) = calculate_pan_laws(ch.pan);
                let l = sfx_l * gain * pan_l;
                let r = sfx_r * gain * pan_r;
                if ch.route_to_monitor {
                    monitor_l += l;
                    monitor_r += r;
                }
                if ch.route_to_virtual {
                    virtual_l += l;
                    virtual_r += r;
                }
            }
        }

        // Apply Master Bus Gain & Mute
        if self.config.master_mute {
            (0.0, 0.0, 0.0, 0.0)
        } else {
            let master_gain = 10.0_f32.powf(self.config.master_volume_db / 20.0);
            (
                monitor_l * master_gain,
                monitor_r * master_gain,
                virtual_l * master_gain,
                virtual_r * master_gain,
            )
        }
    }
}

#[inline(always)]
fn calculate_pan_laws(pan: f32) -> (f32, f32) {
    let p = pan.clamp(-1.0, 1.0);
    // Constant power pan law (equal energy)
    let angle = (p + 1.0) * (std::f32::consts::PI / 4.0);
    (angle.cos(), angle.sin())
}
