use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HotkeyBinding {
    pub id: String,
    pub key_combination: String,
    pub action_type: String,
    pub target_id: String,
    pub description: String,
    pub enabled: bool,
}

pub struct HotkeyManager {
    bindings: HashMap<String, HotkeyBinding>,
}

impl HotkeyManager {
    pub fn new() -> Self {
        Self {
            bindings: HashMap::new(),
        }
    }

    pub fn register(&mut self, binding: HotkeyBinding) -> Result<(), String> {
        self.bindings.insert(binding.id.clone(), binding);
        Ok(())
    }

    pub fn unregister(&mut self, id: &str) -> Result<(), String> {
        self.bindings.remove(id);
        Ok(())
    }

    pub fn get_bindings(&self) -> Vec<HotkeyBinding> {
        self.bindings.values().cloned().collect()
    }
}
