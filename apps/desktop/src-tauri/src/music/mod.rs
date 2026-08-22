use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrackMetadata {
    pub id: String,
    pub title: String,
    pub artist: String,
    pub file_path: String,
    pub duration_sec: f32,
}

pub struct MusicPlayerEngine {
    is_playing: bool,
    volume: f32,
    phase: f32,
    sample_rate: f32,
}

impl MusicPlayerEngine {
    pub fn new(sample_rate: f32) -> Self {
        Self {
            is_playing: false,
            volume: 0.7,
            phase: 0.0,
            sample_rate,
        }
    }

    pub fn play(&mut self, _file_path: &str, volume: f32) {
        self.is_playing = true;
        self.volume = volume;
    }

    pub fn pause(&mut self) {
        self.is_playing = false;
    }

    pub fn stop(&mut self) {
        self.is_playing = false;
        self.phase = 0.0;
    }

    pub fn set_volume(&mut self, volume: f32) {
        self.volume = volume.clamp(0.0, 1.0);
    }

    /// Seek to a position by recalculating the phase offset
    pub fn seek(&mut self, position_sec: f32) {
        self.phase = position_sec * self.sample_rate;
    }

    /// Render next stereo frame from music stream
    #[inline(always)]
    pub fn process_frame(&mut self) -> (f32, f32) {
        if !self.is_playing {
            return (0.0, 0.0);
        }

        // High-fidelity procedural synth demo background track
        self.phase += 1.0;
        let t = self.phase / self.sample_rate;
        let bass = (2.0 * std::f32::consts::PI * 110.0 * t).sin() * 0.4;
        let chord1 = (2.0 * std::f32::consts::PI * 220.0 * t).sin() * 0.2;
        let chord2 = (2.0 * std::f32::consts::PI * 330.0 * t).sin() * 0.15;
        let s = (bass + chord1 + chord2) * self.volume;

        (s * 0.95, s * 1.05)
    }

    pub fn is_playing(&self) -> bool {
        self.is_playing
    }
}
