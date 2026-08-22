import { create } from 'zustand';
import { VoicePreset, DSPChainConfig, EQBand, NoiseGateParams, CompressorParams, PitchParams, SaturationParams, ReverbParams, DelayParams, LimiterParams } from '../types';
import { VOICE_PRESETS, createDefaultDSPChain } from '../lib/presets';
import { ipc } from '../services/ipc';

interface VoiceStoreState {
  presets: VoicePreset[];
  activePresetId: string;
  dspChain: DSPChainConfig;
  selectedCategory: string;
  selectPreset: (presetId: string) => void;
  updateDSPChain: (chain: Partial<DSPChainConfig>) => void;
  updateGate: (gate: Partial<NoiseGateParams>) => void;
  updateEQBand: (bandId: string, band: Partial<EQBand>) => void;
  updatePitch: (pitch: Partial<PitchParams>) => void;
  updateCompressor: (comp: Partial<CompressorParams>) => void;
  updateSaturation: (sat: Partial<SaturationParams>) => void;
  updateReverb: (rev: Partial<ReverbParams>) => void;
  updateDelay: (del: Partial<DelayParams>) => void;
  updateLimiter: (lim: Partial<LimiterParams>) => void;
  setInputGain: (db: number) => void;
  setOutputGain: (db: number) => void;
  setCategory: (cat: string) => void;
  saveCustomPreset: (name: string, description: string, icon: string) => void;
  deleteCustomPreset: (id: string) => void;
}

export const useVoiceStore = create<VoiceStoreState>((set, get) => ({
  presets: VOICE_PRESETS,
  activePresetId: 'natural',
  dspChain: VOICE_PRESETS[0].dsp_chain,
  selectedCategory: 'all',

  selectPreset: (presetId: string) => {
    const preset = get().presets.find(p => p.id === presetId);
    if (preset) {
      set({ activePresetId: presetId, dspChain: JSON.parse(JSON.stringify(preset.dsp_chain)) });
      ipc.invoke('set_dsp_chain', { chain: preset.dsp_chain });
    }
  },

  updateDSPChain: (chain) => {
    set(state => {
      const newChain = { ...state.dspChain, ...chain };
      ipc.invoke('set_dsp_chain', { chain: newChain });
      return { dspChain: newChain };
    });
  },

  updateGate: (gate) => {
    set(state => {
      const newGate = { ...state.dspChain.gate, ...gate };
      const newChain = { ...state.dspChain, gate: newGate };
      ipc.invoke('set_gate_params', newGate);
      return { dspChain: newChain };
    });
  },

  updateEQBand: (bandId, band) => {
    set(state => {
      const newBands = state.dspChain.eq_bands.map(b => (b.id === bandId ? { ...b, ...band } : b));
      const newChain = { ...state.dspChain, eq_bands: newBands };
      ipc.invoke('set_eq_bands', { bands: newBands });
      return { dspChain: newChain };
    });
  },

  updatePitch: (pitch) => {
    set(state => {
      const newPitch = { ...state.dspChain.pitch, ...pitch };
      const newChain = { ...state.dspChain, pitch: newPitch };
      ipc.invoke('set_pitch_params', newPitch);
      return { dspChain: newChain };
    });
  },

  updateCompressor: (comp) => {
    set(state => {
      const newComp = { ...state.dspChain.compressor, ...comp };
      const newChain = { ...state.dspChain, compressor: newComp };
      ipc.invoke('set_compressor_params', newComp);
      return { dspChain: newChain };
    });
  },

  updateSaturation: (sat) => {
    set(state => {
      const newSat = { ...state.dspChain.saturation, ...sat };
      const newChain = { ...state.dspChain, saturation: newSat };
      ipc.invoke('set_saturation_params', newSat);
      return { dspChain: newChain };
    });
  },

  updateReverb: (rev) => {
    set(state => {
      const newRev = { ...state.dspChain.reverb, ...rev };
      const newChain = { ...state.dspChain, reverb: newRev };
      ipc.invoke('set_reverb_params', newRev);
      return { dspChain: newChain };
    });
  },

  updateDelay: (del) => {
    set(state => {
      const newDel = { ...state.dspChain.delay, ...del };
      const newChain = { ...state.dspChain, delay: newDel };
      ipc.invoke('set_delay_params', newDel);
      return { dspChain: newChain };
    });
  },

  updateLimiter: (lim) => {
    set(state => {
      const newLim = { ...state.dspChain.limiter, ...lim };
      const newChain = { ...state.dspChain, limiter: newLim };
      ipc.invoke('set_limiter_params', newLim);
      return { dspChain: newChain };
    });
  },

  setInputGain: (db: number) => {
    set(state => {
      const newChain = { ...state.dspChain, input_gain_db: db };
      ipc.invoke('set_input_gain', { gain_db: db });
      return { dspChain: newChain };
    });
  },

  setOutputGain: (db: number) => {
    set(state => {
      const newChain = { ...state.dspChain, output_gain_db: db };
      ipc.invoke('set_output_gain', { gain_db: db });
      return { dspChain: newChain };
    });
  },

  setCategory: (cat: string) => set({ selectedCategory: cat }),

  saveCustomPreset: (name: string, description: string, icon: string) => {
    const id = `custom-${Date.now()}`;
    const newPreset: VoicePreset = {
      id,
      name,
      description,
      icon: icon || 'Sliders',
      category: 'custom',
      dsp_chain: JSON.parse(JSON.stringify(get().dspChain)),
    };
    set(state => ({
      presets: [...state.presets, newPreset],
      activePresetId: id,
    }));
  },

  deleteCustomPreset: (id: string) => {
    set(state => ({
      presets: state.presets.filter(p => p.id !== id),
      activePresetId: state.activePresetId === id ? 'natural' : state.activePresetId,
    }));
  },
}));
