import { create } from 'zustand';
import { AudioDevice } from '../types';
import { ipc } from '../services/ipc';

interface DeviceStoreState {
  devices: AudioDevice[];
  selectedInputId: string | null;
  selectedOutputId: string | null;
  selectedVirtualId: string | null;
  refreshDevices: () => Promise<void>;
  selectInputDevice: (id: string) => Promise<void>;
  selectOutputDevice: (id: string) => Promise<void>;
  selectVirtualDevice: (id: string) => Promise<void>;
}

export const useDeviceStore = create<DeviceStoreState>((set) => ({
  devices: [],
  selectedInputId: 'default-input',
  selectedOutputId: 'default-output',
  selectedVirtualId: 'vb-cable-in',

  refreshDevices: async () => {
    const devices = await ipc.invoke<AudioDevice[]>('get_audio_devices');
    if (devices && devices.length > 0) {
      set({ devices });
    }
  },

  selectInputDevice: async (id: string) => {
    await ipc.invoke('select_input_device', { device_id: id });
    set({ selectedInputId: id });
  },

  selectOutputDevice: async (id: string) => {
    await ipc.invoke('select_output_device', { device_id: id });
    set({ selectedOutputId: id });
  },

  selectVirtualDevice: async (id: string) => {
    await ipc.invoke('select_virtual_device', { device_id: id });
    set({ selectedVirtualId: id });
  },
}));
