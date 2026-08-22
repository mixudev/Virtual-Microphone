import { create } from 'zustand';
import { MixerChannel } from '../types';
import { ipc } from '../services/ipc';

interface MixerStoreState {
  channels: Record<string, MixerChannel>;
  masterVolumeDb: number;
  masterMute: boolean;
  masterLimiterEnabled: boolean;
  setChannelVolume: (id: string, volumeDb: number) => void;
  setChannelPan: (id: string, pan: number) => void;
  toggleChannelMute: (id: string) => void;
  toggleChannelSolo: (id: string) => void;
  toggleChannelRouteMonitor: (id: string) => void;
  toggleChannelRouteVirtual: (id: string) => void;
  setMasterVolume: (volumeDb: number) => void;
  setMasterMute: (muted: boolean) => void;
  setMasterLimiter: (enabled: boolean) => void;
}

const defaultChannels: Record<string, MixerChannel> = {
  mic: {
    id: 'mic',
    name: 'Microphone (FX)',
    volume_db: 0,
    pan: 0,
    mute: false,
    solo: false,
    route_to_monitor: true,
    route_to_virtual: true,
  },
  music: {
    id: 'music',
    name: 'Music Player',
    volume_db: -3.0,
    pan: 0,
    mute: false,
    solo: false,
    route_to_monitor: true,
    route_to_virtual: true,
  },
  soundboard: {
    id: 'soundboard',
    name: 'Soundboard / SFX',
    volume_db: 0,
    pan: 0,
    mute: false,
    solo: false,
    route_to_monitor: true,
    route_to_virtual: true,
  },
  system: {
    id: 'system',
    name: 'System Loopback',
    volume_db: -6.0,
    pan: 0,
    mute: false,
    solo: false,
    route_to_monitor: true,
    route_to_virtual: false,
  },
};

export const useMixerStore = create<MixerStoreState>((set) => ({
  channels: defaultChannels,
  masterVolumeDb: 0,
  masterMute: false,
  masterLimiterEnabled: true,

  setChannelVolume: (id, volumeDb) => {
    set(state => {
      const ch = state.channels[id];
      if (!ch) return state;
      const updated = { ...state.channels, [id]: { ...ch, volume_db: volumeDb } };
      ipc.invoke('set_channel_volume', { channel: id, volume_db: volumeDb });
      return { channels: updated };
    });
  },

  setChannelPan: (id, pan) => {
    set(state => {
      const ch = state.channels[id];
      if (!ch) return state;
      const updated = { ...state.channels, [id]: { ...ch, pan } };
      ipc.invoke('set_channel_pan', { channel: id, pan });
      return { channels: updated };
    });
  },

  toggleChannelMute: (id) => {
    set(state => {
      const ch = state.channels[id];
      if (!ch) return state;
      const newMute = !ch.mute;
      const updated = { ...state.channels, [id]: { ...ch, mute: newMute } };
      ipc.invoke('set_channel_mute', { channel: id, mute: newMute });
      return { channels: updated };
    });
  },

  toggleChannelSolo: (id) => {
    set(state => {
      const ch = state.channels[id];
      if (!ch) return state;
      const newSolo = !ch.solo;
      const updated = { ...state.channels, [id]: { ...ch, solo: newSolo } };
      ipc.invoke('set_channel_solo', { channel: id, solo: newSolo });
      return { channels: updated };
    });
  },

  toggleChannelRouteMonitor: (id) => {
    set(state => {
      const ch = state.channels[id];
      if (!ch) return state;
      const newRoute = !ch.route_to_monitor;
      const updated = { ...state.channels, [id]: { ...ch, route_to_monitor: newRoute } };
      ipc.invoke('set_channel_routing', { channel: id, monitor: newRoute, virtual: ch.route_to_virtual });
      return { channels: updated };
    });
  },

  toggleChannelRouteVirtual: (id) => {
    set(state => {
      const ch = state.channels[id];
      if (!ch) return state;
      const newRoute = !ch.route_to_virtual;
      const updated = { ...state.channels, [id]: { ...ch, route_to_virtual: newRoute } };
      ipc.invoke('set_channel_routing', { channel: id, monitor: ch.route_to_monitor, virtual: newRoute });
      return { channels: updated };
    });
  },

  setMasterVolume: (volumeDb) => {
    set({ masterVolumeDb: volumeDb });
    ipc.invoke('set_master_volume', { volume_db: volumeDb });
  },

  setMasterMute: (muted) => {
    set({ masterMute: muted });
    ipc.invoke('set_master_mute', { mute: muted });
  },

  setMasterLimiter: (enabled) => {
    set({ masterLimiterEnabled: enabled });
    ipc.invoke('set_master_limiter', { enabled });
  },
}));
