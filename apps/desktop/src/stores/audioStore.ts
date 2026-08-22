import { create } from 'zustand';
import { EngineStatus, AudioMetrics, TestSignalConfig } from '../types';
import { ipc } from '../services/ipc';

interface AudioStoreState {
  status: EngineStatus;
  metrics: AudioMetrics;
  testSignal: TestSignalConfig;
  init: () => void;
  toggleEngine: () => Promise<void>;
  startEngine: () => Promise<void>;
  stopEngine: () => Promise<void>;
  setBypass: (bypass: boolean) => Promise<void>;
  setMute: (muted: boolean) => Promise<void>;
  setBufferSize: (bufferSize: number) => Promise<void>;
  setSampleRate: (sampleRate: number) => Promise<void>;
  setTestSignal: (config: Partial<TestSignalConfig>) => void;
}

export const useAudioStore = create<AudioStoreState>((set, get) => ({
  status: {
    state: 'running',
    input_device_id: 'default-input',
    output_device_id: 'default-output',
    virtual_device_id: 'vb-cable-in',
    sample_rate: 48000,
    buffer_size: 128,
    latency_ms: 5.3,
    cpu_usage_pct: 1.8,
    is_bypassed: false,
    is_muted: false,
  },
  metrics: {
    mic_peak: 0,
    mic_rms: 0,
    processed_peak: 0,
    processed_rms: 0,
    music_peak: 0,
    music_rms: 0,
    soundboard_peak: 0,
    soundboard_rms: 0,
    master_peak: 0,
    master_rms: 0,
    is_clipping: false,
    underruns: 0,
    overruns: 0,
  },
  testSignal: {
    signal_type: 'silence',
    volume: 0.5,
    enabled: false,
  },

  init: () => {
    ipc.invoke<EngineStatus>('get_engine_status').then(status => {
      if (status) set({ status });
    });

    ipc.onStatus(status => set({ status }));
    ipc.onMetrics(metrics => set({ metrics }));
  },

  toggleEngine: async () => {
    const { status } = get();
    if (status.state === 'running') {
      await ipc.invoke('stop_engine');
      set({ status: { ...status, state: 'stopped' } });
    } else {
      await ipc.invoke('start_engine');
      set({ status: { ...status, state: 'running' } });
    }
  },

  startEngine: async () => {
    await ipc.invoke('start_engine');
    set(state => ({ status: { ...state.status, state: 'running' } }));
  },

  stopEngine: async () => {
    await ipc.invoke('stop_engine');
    set(state => ({ status: { ...state.status, state: 'stopped' } }));
  },

  setBypass: async (bypass: boolean) => {
    await ipc.invoke('set_bypass', { bypass });
    set(state => ({ status: { ...state.status, is_bypassed: bypass } }));
  },

  setMute: async (muted: boolean) => {
    await ipc.invoke('set_mute', { muted });
    set(state => ({ status: { ...state.status, is_muted: muted } }));
  },

  setBufferSize: async (buffer_size: number) => {
    await ipc.invoke('set_buffer_size', { buffer_size });
    set(state => ({
      status: {
        ...state.status,
        buffer_size,
        latency_ms: (buffer_size / state.status.sample_rate) * 1000 * 2,
      },
    }));
  },

  setSampleRate: async (sample_rate: number) => {
    await ipc.invoke('set_sample_rate', { sample_rate });
    set(state => ({ status: { ...state.status, sample_rate } }));
  },

  setTestSignal: (config) => {
    set(state => {
      const updated = { ...state.testSignal, ...config };
      ipc.invoke('set_test_signal', updated);
      return { testSignal: updated };
    });
  },
}));
