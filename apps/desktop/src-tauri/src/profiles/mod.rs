use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

use crate::dsp::DSPChainConfig;
use crate::mixer::ChannelStrip;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub description: String,
    pub icon: String,
    pub created_at: String,
    pub updated_at: String,
    pub voice_preset_id: String,
    pub dsp_chain: DSPChainConfig,
    pub mixer_channels: HashMap<String, ChannelStrip>,
    pub selected_input_device: Option<String>,
    pub selected_output_device: Option<String>,
    pub selected_virtual_device: Option<String>,
    pub sample_rate: u32,
    pub buffer_size: u32,
}

pub struct ProfileStorage {
    storage_dir: PathBuf,
}

impl ProfileStorage {
    pub fn new(app_data_dir: PathBuf) -> Self {
        let storage_dir = app_data_dir.join("profiles");
        let _ = fs::create_dir_all(&storage_dir);
        Self { storage_dir }
    }

    pub fn save_profile(&self, profile: &Profile) -> Result<(), String> {
        let file_path = self.storage_dir.join(format!("{}.json", profile.id));
        let json = serde_json::to_string_pretty(profile).map_err(|e| e.to_string())?;
        fs::write(file_path, json).map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn load_profile(&self, id: &str) -> Result<Profile, String> {
        let file_path = self.storage_dir.join(format!("{}.json", id));
        let json = fs::read_to_string(file_path).map_err(|e| e.to_string())?;
        serde_json::from_str(&json).map_err(|e| e.to_string())
    }

    pub fn delete_profile(&self, id: &str) -> Result<(), String> {
        let file_path = self.storage_dir.join(format!("{}.json", id));
        if file_path.exists() {
            fs::remove_file(file_path).map_err(|e| e.to_string())?;
        }
        Ok(())
    }
}
