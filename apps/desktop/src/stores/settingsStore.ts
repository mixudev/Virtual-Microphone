import { create } from 'zustand';
import { HotkeyBinding, DiagnosticMetrics } from '../types';
import { ipc } from '../services/ipc';

interface SettingsStoreState {
  theme: 'dark' | 'light';
  startWithWindows: boolean;
  startMinimized: boolean;
  minimizeToTray: boolean;
  closeToTray: boolean;
  showTooltips: boolean;
  exclusiveWASAPI: boolean;
  onboardingCompleted: boolean;
  hotkeys: HotkeyBinding[];
  diagnostics: DiagnosticMetrics | null;
  setTheme: (theme: 'dark' | 'light') => void;
  setStartWithWindows: (v: boolean) => void;
  setStartMinimized: (v: boolean) => void;
  setMinimizeToTray: (v: boolean) => void;
  setCloseToTray: (v: boolean) => void;
  setShowTooltips: (v: boolean) => void;
  setExclusiveWASAPI: (v: boolean) => void;
  setOnboardingCompleted: (v: boolean) => void;
  addHotkey: (hotkey: Omit<HotkeyBinding, 'id'>) => void;
  removeHotkey: (id: string) => void;
  toggleHotkey: (id: string) => void;
  fetchDiagnostics: () => Promise<void>;
}

const defaultHotkeys: HotkeyBinding[] = [
  { id: 'hk-1', key_combination: 'F1', action_type: 'play_sound', target_id: 'sb-1', description: 'Play Stadium Airhorn', enabled: true },
  { id: 'hk-2', key_combination: 'F2', action_type: 'play_sound', target_id: 'sb-2', description: 'Play Crowd Laugh', enabled: true },
  { id: 'hk-3', key_combination: 'Ctrl+Shift+M', action_type: 'toggle_mute', target_id: 'master', description: 'Master Microphone Mute', enabled: true },
  { id: 'hk-4', key_combination: 'Ctrl+Shift+V', action_type: 'toggle_voice', target_id: 'voice-bypass', description: 'Bypass Voice Effects', enabled: true },
  { id: 'hk-5', key_combination: 'Ctrl+Shift+E', action_type: 'toggle_engine', target_id: 'engine', description: 'Toggle Audio Engine', enabled: true },
];

export const useSettingsStore = create<SettingsStoreState>((set) => ({
  theme: 'dark',
  startWithWindows: false,
  startMinimized: false,
  minimizeToTray: true,
  closeToTray: true,
  showTooltips: true,
  exclusiveWASAPI: false,
  onboardingCompleted: true,
  hotkeys: defaultHotkeys,
  diagnostics: null,

  setTheme: (theme) => {
    set({ theme });
    if (typeof document !== 'undefined') {
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      }
    }
  },

  setStartWithWindows: (startWithWindows) => set({ startWithWindows }),
  setStartMinimized: (startMinimized) => set({ startMinimized }),
  setMinimizeToTray: (minimizeToTray) => set({ minimizeToTray }),
  setCloseToTray: (closeToTray) => set({ closeToTray }),
  setShowTooltips: (showTooltips) => set({ showTooltips }),
  setExclusiveWASAPI: (exclusiveWASAPI) => set({ exclusiveWASAPI }),
  setOnboardingCompleted: (onboardingCompleted) => set({ onboardingCompleted }),

  addHotkey: (hotkeyData) => {
    const newHk: HotkeyBinding = {
      ...hotkeyData,
      id: `hk-${Date.now()}`,
    };
    set(state => ({ hotkeys: [...state.hotkeys, newHk] }));
    ipc.invoke('register_hotkey', newHk as unknown as Record<string, unknown>);
  },

  removeHotkey: (id) => {
    set(state => ({ hotkeys: state.hotkeys.filter(h => h.id !== id) }));
    ipc.invoke('unregister_hotkey', { hotkey_id: id });
  },

  toggleHotkey: (id) => {
    set(state => {
      const updated = state.hotkeys.map(h => (h.id === id ? { ...h, enabled: !h.enabled } : h));
      const target = updated.find(h => h.id === id);
      if (target) {
        if (target.enabled) {
          ipc.invoke('register_hotkey', target as unknown as Record<string, unknown>);
        } else {
          ipc.invoke('unregister_hotkey', { hotkey_id: id });
        }
      }
      return { hotkeys: updated };
    });
  },

  fetchDiagnostics: async () => {
    const diag = await ipc.invoke<DiagnosticMetrics>('get_diagnostics');
    if (diag) set({ diagnostics: diag });
  },
}));
