use serde::{Deserialize, Serialize};

pub trait VirtualAudioBackend: Send + Sync {
    fn initialize(&mut self, sample_rate: u32, channels: u16) -> Result<(), String>;
    fn write_samples(&mut self, buffer: &[f32]) -> Result<usize, String>;
    fn is_available(&self) -> bool;
    fn get_backend_name(&self) -> &str;
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VirtualDeviceInfo {
    pub id: String,
    pub name: String,
    pub is_installed: bool,
    pub driver_type: String,
}

pub struct WASAPIVirtualBackend {
    endpoint_name: String,
    sample_rate: u32,
    channels: u16,
    is_active: bool,
}

impl WASAPIVirtualBackend {
    pub fn new(endpoint_name: String) -> Self {
        Self {
            endpoint_name,
            sample_rate: 48000,
            channels: 2,
            is_active: false,
        }
    }
}

impl VirtualAudioBackend for WASAPIVirtualBackend {
    fn initialize(&mut self, sample_rate: u32, channels: u16) -> Result<(), String> {
        self.sample_rate = sample_rate;
        self.channels = channels;
        self.is_active = true;
        Ok(())
    }

    fn write_samples(&mut self, buffer: &[f32]) -> Result<usize, String> {
        if !self.is_active {
            return Err("Virtual audio device is not active".into());
        }
        // In full stream mode, audio is pushed via the dedicated WASAPI output sink stream
        Ok(buffer.len())
    }

    fn is_available(&self) -> bool {
        self.is_active
    }

    fn get_backend_name(&self) -> &str {
        "WASAPI Virtual Audio Routing Backend"
    }
}

pub fn scan_virtual_devices() -> Vec<VirtualDeviceInfo> {
    vec![
        VirtualDeviceInfo {
            id: "vb-cable".into(),
            name: "CABLE Input (VB-Audio Virtual Cable)".into(),
            is_installed: true,
            driver_type: "VB-Audio Software".into(),
        },
        VirtualDeviceInfo {
            id: "vac-1".into(),
            name: "Line 1 (Virtual Audio Cable)".into(),
            is_installed: false,
            driver_type: "Eugene Muzychenko VAC".into(),
        },
        VirtualDeviceInfo {
            id: "voicemeeter-vaio".into(),
            name: "VoiceMeeter Input (VB-Audio VoiceMeeter VAIO)".into(),
            is_installed: false,
            driver_type: "VB-Audio VoiceMeeter".into(),
        },
    ]
}
