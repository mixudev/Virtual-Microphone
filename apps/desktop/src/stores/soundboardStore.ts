import { create } from 'zustand';
import { SoundItem } from '../types';
import { ipc } from '../services/ipc';

interface SoundboardStoreState {
  sounds: SoundItem[];
  categories: string[];
  activeCategory: string;
  searchQuery: string;
  volume: number;
  playSound: (id: string) => void;
  stopSound: (id: string) => void;
  stopAllSounds: () => void;
  addSound: (sound: Omit<SoundItem, 'id'>) => void;
  removeSound: (id: string) => void;
  updateSound: (id: string, updates: Partial<SoundItem>) => void;
  setActiveCategory: (category: string) => void;
  setSearchQuery: (query: string) => void;
  setVolume: (volume: number) => void;
}

const defaultSounds: SoundItem[] = [
  { id: 'sb-1', name: 'Stadium Airhorn', file_path: 'sfx/airhorn.wav', category: 'Gaming', icon: 'Volume2', color: '#ef4444', hotkey: 'F1', volume: 0.85, pan: 0, loop: false, fade_in_ms: 0, fade_out_ms: 50, duration_sec: 2.1 },
  { id: 'sb-2', name: 'Crowd Laugh', file_path: 'sfx/laugh.wav', category: 'Reaction', icon: 'Smile', color: '#f59e0b', hotkey: 'F2', volume: 0.8, pan: 0, loop: false, fade_in_ms: 20, fade_out_ms: 100, duration_sec: 3.4 },
  { id: 'sb-3', name: 'Dramatic Drum Roll', file_path: 'sfx/drumroll.wav', category: 'Gaming', icon: 'Zap', color: '#3b82f6', hotkey: 'F3', volume: 0.75, pan: 0, loop: false, fade_in_ms: 0, fade_out_ms: 80, duration_sec: 4.2 },
  { id: 'sb-4', name: 'Sad Trombone (Wah)', file_path: 'sfx/trombone.wav', category: 'Reaction', icon: 'Frown', color: '#8b5cf6', hotkey: 'F4', volume: 0.8, pan: 0, loop: false, fade_in_ms: 0, fade_out_ms: 50, duration_sec: 2.8 },
  { id: 'sb-5', name: 'Victory Fanfare', file_path: 'sfx/victory.wav', category: 'Gaming', icon: 'Trophy', color: '#10b981', hotkey: 'F5', volume: 0.85, pan: 0, loop: false, fade_in_ms: 10, fade_out_ms: 150, duration_sec: 5.0 },
  { id: 'sb-6', name: 'Laser Blaster', file_path: 'sfx/laser.wav', category: 'Sci-Fi', icon: 'Crosshair', color: '#ec4899', hotkey: 'F6', volume: 0.7, pan: 0, loop: false, fade_in_ms: 0, fade_out_ms: 30, duration_sec: 1.2 },
  { id: 'sb-7', name: 'Record Scratch', file_path: 'sfx/scratch.wav', category: 'Reaction', icon: 'Disc', color: '#64748b', hotkey: 'F7', volume: 0.75, pan: 0, loop: false, fade_in_ms: 0, fade_out_ms: 20, duration_sec: 0.9 },
  { id: 'sb-8', name: 'Level Up Chime', file_path: 'sfx/levelup.wav', category: 'Gaming', icon: 'Sparkles', color: '#06b6d4', hotkey: 'F8', volume: 0.8, pan: 0, loop: false, fade_in_ms: 0, fade_out_ms: 80, duration_sec: 2.0 },
];

export const useSoundboardStore = create<SoundboardStoreState>((set, get) => ({
  sounds: defaultSounds,
  categories: ['All', 'Gaming', 'Reaction', 'Sci-Fi'],
  activeCategory: 'All',
  searchQuery: '',
  volume: 0.8,

  playSound: (id: string) => {
    const sound = get().sounds.find(s => s.id === id);
    if (!sound) return;

    set(state => ({
      sounds: state.sounds.map(s => (s.id === id ? { ...s, is_playing: true, progress: 0 } : s)),
    }));

    ipc.invoke('play_sound', { id, file_path: sound.file_path, volume: sound.volume * get().volume, pan: sound.pan, loop: sound.loop });

    // Mock progress timeout for visual feedback
    const duration = (sound.duration_sec || 2) * 1000;
    setTimeout(() => {
      set(state => ({
        sounds: state.sounds.map(s => (s.id === id ? { ...s, is_playing: false, progress: 100 } : s)),
      }));
    }, duration);
  },

  stopSound: (id: string) => {
    ipc.invoke('stop_sound', { id });
    set(state => ({
      sounds: state.sounds.map(s => (s.id === id ? { ...s, is_playing: false, progress: 0 } : s)),
    }));
  },

  stopAllSounds: () => {
    ipc.invoke('stop_all_sounds');
    set(state => ({
      sounds: state.sounds.map(s => ({ ...s, is_playing: false, progress: 0 })),
    }));
  },

  addSound: (soundData) => {
    const newSound: SoundItem = {
      ...soundData,
      id: `sb-${Date.now()}`,
    };
    set(state => {
      const cats = state.categories.includes(soundData.category)
        ? state.categories
        : [...state.categories, soundData.category];
      return {
        sounds: [...state.sounds, newSound],
        categories: cats,
      };
    });
  },

  removeSound: (id: string) => {
    set(state => ({
      sounds: state.sounds.filter(s => s.id !== id),
    }));
  },

  updateSound: (id: string, updates: Partial<SoundItem>) => {
    set(state => ({
      sounds: state.sounds.map(s => (s.id === id ? { ...s, ...updates } : s)),
    }));
  },

  setActiveCategory: (activeCategory: string) => set({ activeCategory }),
  setSearchQuery: (searchQuery: string) => set({ searchQuery }),
  setVolume: (volume: number) => set({ volume }),
}));
