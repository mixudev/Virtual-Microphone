import { create } from 'zustand';
import { Profile } from '../types';
import { VOICE_PRESETS, createDefaultDSPChain } from '../lib/presets';
import { ipc } from '../services/ipc';

interface ProfileStoreState {
  profiles: Profile[];
  activeProfileId: string;
  createProfile: (name: string, description: string, icon: string) => void;
  selectProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
  duplicateProfile: (id: string) => void;
  exportProfile: (id: string) => string;
  importProfile: (jsonString: string) => boolean;
}

const defaultProfiles: Profile[] = [
  {
    id: 'prof-gaming',
    name: 'Gaming & Discord',
    description: 'Crisp, noise-gated studio voice with punchy vocal presence, tailored for multiplayer voice chat.',
    icon: 'Gamepad2',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    voice_preset_id: 'natural',
    dsp_chain: VOICE_PRESETS[0].dsp_chain,
    mixer_channels: {},
    selected_input_device: 'default-input',
    selected_output_device: 'default-output',
    selected_virtual_device: 'vb-cable-in',
    sample_rate: 48000,
    buffer_size: 128,
  },
  {
    id: 'prof-streaming',
    name: 'Streaming Broadcast',
    description: 'Warm broadcast EQ, multi-bus music ducking, and transparent brickwall limiting for Twitch/YouTube.',
    icon: 'Radio',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    voice_preset_id: 'deep_voice',
    dsp_chain: VOICE_PRESETS[1].dsp_chain,
    mixer_channels: {},
    selected_input_device: 'default-input',
    selected_output_device: 'default-output',
    selected_virtual_device: 'vb-cable-in',
    sample_rate: 48000,
    buffer_size: 128,
  },
  {
    id: 'prof-fun',
    name: 'Party Soundboard & Effects',
    description: 'Dynamic character pitching with SFX hotkeys enabled for comedy and roleplaying sessions.',
    icon: 'Sparkles',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    voice_preset_id: 'robot',
    dsp_chain: VOICE_PRESETS[3].dsp_chain,
    mixer_channels: {},
    selected_input_device: 'default-input',
    selected_output_device: 'default-output',
    selected_virtual_device: 'vb-cable-in',
    sample_rate: 48000,
    buffer_size: 256,
  },
];

export const useProfileStore = create<ProfileStoreState>((set, get) => ({
  profiles: defaultProfiles,
  activeProfileId: 'prof-gaming',

  createProfile: (name, description, icon) => {
    const newProf: Profile = {
      id: `prof-${Date.now()}`,
      name,
      description,
      icon: icon || 'User',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      voice_preset_id: 'natural',
      dsp_chain: createDefaultDSPChain(),
      mixer_channels: {},
      selected_input_device: 'default-input',
      selected_output_device: 'default-output',
      selected_virtual_device: 'vb-cable-in',
      sample_rate: 48000,
      buffer_size: 128,
    };
    set(state => ({
      profiles: [...state.profiles, newProf],
      activeProfileId: newProf.id,
    }));
    ipc.invoke('save_profile', { profile: newProf });
  },

  selectProfile: (id) => {
    const prof = get().profiles.find(p => p.id === id);
    if (!prof) return;
    set({ activeProfileId: id });
    ipc.invoke('load_profile', { profile_id: id });
  },

  deleteProfile: (id) => {
    set(state => ({
      profiles: state.profiles.filter(p => p.id !== id),
      activeProfileId: state.activeProfileId === id ? (state.profiles[0]?.id || '') : state.activeProfileId,
    }));
    ipc.invoke('delete_profile', { profile_id: id });
  },

  duplicateProfile: (id) => {
    const prof = get().profiles.find(p => p.id === id);
    if (!prof) return;
    const duplicated: Profile = {
      ...JSON.parse(JSON.stringify(prof)),
      id: `prof-${Date.now()}`,
      name: `${prof.name} (Copy)`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    set(state => ({
      profiles: [...state.profiles, duplicated],
      activeProfileId: duplicated.id,
    }));
    ipc.invoke('save_profile', { profile: duplicated });
  },

  exportProfile: (id) => {
    const prof = get().profiles.find(p => p.id === id);
    return prof ? JSON.stringify(prof, null, 2) : '';
  },

  importProfile: (jsonString) => {
    try {
      const parsed = JSON.parse(jsonString) as Profile;
      if (!parsed.name || !parsed.dsp_chain) return false;
      parsed.id = `prof-${Date.now()}`;
      parsed.updated_at = new Date().toISOString();
      set(state => ({
        profiles: [...state.profiles, parsed],
        activeProfileId: parsed.id,
      }));
      ipc.invoke('save_profile', { profile: parsed });
      return true;
    } catch {
      return false;
    }
  },
}));
