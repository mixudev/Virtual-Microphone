import { create } from 'zustand';
import { liveAudio } from '../services/liveAudio';

export interface RecordedTake {
  id: string;
  name: string;
  timestamp: string;
  durationSec: number;
  url: string;
  blob: Blob;
}

interface RecordStoreState {
  isRecording: boolean;
  isEchoTesting: boolean;
  echoCountdown: number;
  recordingDuration: number;
  isMonitoring: boolean;
  activeMicLabel: string;
  availableMics: MediaDeviceInfo[];
  selectedMicDeviceId: string;
  recordedTakes: RecordedTake[];
  currentPlayingId: string | null;

  startRecording: () => void;
  stopRecording: () => Promise<void>;
  runEchoTest: (durationSec?: number) => Promise<void>;
  toggleMonitoring: () => void;
  playTestTone: () => void;
  selectMicrophone: (deviceId: string) => Promise<void>;
  fetchAvailableMics: () => Promise<void>;
  deleteTake: (id: string) => void;
  playTake: (id: string) => void;
}

let timerInterval: number | null = null;

export const useRecordStore = create<RecordStoreState>((set, get) => ({
  isRecording: false,
  isEchoTesting: false,
  echoCountdown: 0,
  recordingDuration: 0,
  isMonitoring: true,
  activeMicLabel: 'Default System Microphone',
  availableMics: [],
  selectedMicDeviceId: 'default',
  recordedTakes: [],
  currentPlayingId: null,

  fetchAvailableMics: async () => {
    const mics = await liveAudio.getAvailableMicrophones();
    set({ availableMics: mics });
    if (mics.length > 0 && get().selectedMicDeviceId === 'default') {
      set({
        selectedMicDeviceId: mics[0].deviceId,
        activeMicLabel: mics[0].label || 'Microphone 1',
      });
    }
  },

  selectMicrophone: async (deviceId: string) => {
    set({ selectedMicDeviceId: deviceId });
    const target = get().availableMics.find(m => m.deviceId === deviceId);
    if (target) {
      set({ activeMicLabel: target.label || 'Selected Microphone' });
    }
    await liveAudio.startMicrophone(deviceId);
  },

  toggleMonitoring: () => {
    const next = !get().isMonitoring;
    set({ isMonitoring: next });
    liveAudio.setMonitoring(next);
  },

  playTestTone: () => {
    liveAudio.playOutputTestTone();
  },

  startRecording: () => {
    const ok = liveAudio.startRecording();
    if (ok) {
      set({ isRecording: true, recordingDuration: 0 });
      if (timerInterval) clearInterval(timerInterval);
      timerInterval = window.setInterval(() => {
        set(state => ({ recordingDuration: state.recordingDuration + 1 }));
      }, 1000);
    }
  },

  stopRecording: async () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    const result = await liveAudio.stopRecording();
    const duration = get().recordingDuration;
    set({ isRecording: false, recordingDuration: 0 });

    if (result) {
      const take: RecordedTake = {
        id: `take-${Date.now()}`,
        name: `Take #${get().recordedTakes.length + 1} (${new Date().toLocaleTimeString()})`,
        timestamp: new Date().toLocaleTimeString(),
        durationSec: Math.max(duration, 1),
        url: result.url,
        blob: result.blob,
      };
      set(state => ({ recordedTakes: [take, ...state.recordedTakes] }));
    }
  },

  /**
   * Records 3 seconds from the microphone, then immediately plays it back with full voice effects
   */
  runEchoTest: async (durationSec: number = 3) => {
    if (!liveAudio.isRunning) {
      await liveAudio.startMicrophone();
    }

    set({ isEchoTesting: true, echoCountdown: durationSec });
    liveAudio.startRecording();

    let remaining = durationSec;
    const interval = window.setInterval(() => {
      remaining -= 1;
      set({ echoCountdown: remaining });
      if (remaining <= 0) {
        clearInterval(interval);
      }
    }, 1000);

    setTimeout(async () => {
      clearInterval(interval);
      const result = await liveAudio.stopRecording();
      set({ isEchoTesting: false, echoCountdown: 0 });

      if (result) {
        const audio = new Audio(result.url);
        audio.volume = 1.0;
        audio.play();
      }
    }, durationSec * 1000);
  },

  deleteTake: (id: string) => {
    set(state => ({
      recordedTakes: state.recordedTakes.filter(t => t.id !== id),
      currentPlayingId: state.currentPlayingId === id ? null : state.currentPlayingId,
    }));
  },

  playTake: (id: string) => {
    const take = get().recordedTakes.find(t => t.id === id);
    if (!take) return;

    set({ currentPlayingId: id });
    const audio = new Audio(take.url);
    audio.onended = () => {
      set({ currentPlayingId: null });
    };
    audio.play();
  },
}));
