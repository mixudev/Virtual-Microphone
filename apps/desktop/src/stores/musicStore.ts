import { create } from 'zustand';
import { TrackItem } from '../types';
import { ipc } from '../services/ipc';
import { webAudio } from '../services/webAudioEngine';

interface MusicStoreState {
  playlist: TrackItem[];
  currentTrackIndex: number;
  isPlaying: boolean;
  volume: number;
  isLooping: boolean;
  isShuffle: boolean;
  currentTime: number;
  duration: number;
  play: () => void;
  pause: () => void;
  stop: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleLoop: () => void;
  toggleShuffle: () => void;
  addTrack: (track: Omit<TrackItem, 'id' | 'progress_sec'>) => void;
  removeTrack: (id: string) => void;
  selectTrack: (index: number) => void;
}

const defaultPlaylist: TrackItem[] = [
  { id: 'trk-1', title: 'Cyberpunk Neon Drift (120 BPM)', artist: 'SynthWave Labs', file_path: 'music/synthwave.mp3', duration_sec: 194, progress_sec: 0 },
  { id: 'trk-2', title: 'Lo-Fi Chill Gaming Beats', artist: 'StreamAura', file_path: 'music/lofi.mp3', duration_sec: 160, progress_sec: 0 },
  { id: 'trk-3', title: 'Epic Orchestral Battle Anthem', artist: 'Symphonic Games', file_path: 'music/epic.mp3', duration_sec: 228, progress_sec: 0 },
  { id: 'trk-4', title: 'Future Bass Electro Voltage', artist: 'HyperBeats', file_path: 'music/futurebass.mp3', duration_sec: 185, progress_sec: 0 },
];

let musicTimer: number | null = null;

export const useMusicStore = create<MusicStoreState>((set, get) => ({
  playlist: defaultPlaylist,
  currentTrackIndex: 0,
  isPlaying: false,
  volume: 0.7,
  isLooping: false,
  isShuffle: false,
  currentTime: 0,
  duration: 194,

  play: () => {
    const { playlist, currentTrackIndex, volume } = get();
    const track = playlist[currentTrackIndex];
    if (!track) return;

    set({ isPlaying: true });
    webAudio.playMusicTrack(currentTrackIndex, volume);
    ipc.invoke('play_music', { file_path: track.file_path, track_index: currentTrackIndex, volume });

    if (musicTimer) clearInterval(musicTimer);
    musicTimer = window.setInterval(() => {
      const state = get();
      if (!state.isPlaying) return;
      const nextTime = state.currentTime + 1;
      if (nextTime >= state.duration) {
        if (state.isLooping) {
          set({ currentTime: 0 });
        } else {
          state.nextTrack();
        }
      } else {
        set({ currentTime: nextTime });
      }
    }, 1000);
  },

  pause: () => {
    set({ isPlaying: false });
    webAudio.pauseMusic();
    ipc.invoke('pause_music');
    if (musicTimer) clearInterval(musicTimer);
  },

  stop: () => {
    set({ isPlaying: false, currentTime: 0 });
    webAudio.stopMusic();
    ipc.invoke('stop_music');
    if (musicTimer) clearInterval(musicTimer);
  },

  nextTrack: () => {
    const { playlist, currentTrackIndex, isShuffle } = get();
    if (playlist.length === 0) return;
    const nextIdx = isShuffle
      ? Math.floor(Math.random() * playlist.length)
      : (currentTrackIndex + 1) % playlist.length;
    set({
      currentTrackIndex: nextIdx,
      currentTime: 0,
      duration: playlist[nextIdx]?.duration_sec || 180,
    });
    if (get().isPlaying) get().play();
  },

  prevTrack: () => {
    const { playlist, currentTrackIndex } = get();
    if (playlist.length === 0) return;
    const prevIdx = (currentTrackIndex - 1 + playlist.length) % playlist.length;
    set({
      currentTrackIndex: prevIdx,
      currentTime: 0,
      duration: playlist[prevIdx]?.duration_sec || 180,
    });
    if (get().isPlaying) get().play();
  },

  seek: (seconds: number) => {
    set({ currentTime: seconds });
    ipc.invoke('seek_music', { position_sec: seconds });
  },

  setVolume: (volume: number) => {
    set({ volume });
    webAudio.setMusicVolume(volume);
    ipc.invoke('set_music_volume', { volume });
  },

  toggleLoop: () => set(state => ({ isLooping: !state.isLooping })),
  toggleShuffle: () => set(state => ({ isShuffle: !state.isShuffle })),

  addTrack: (trackData) => {
    const newTrack: TrackItem = {
      ...trackData,
      id: `trk-${Date.now()}`,
      progress_sec: 0,
    };
    set(state => ({ playlist: [...state.playlist, newTrack] }));
  },

  removeTrack: (id: string) => {
    set(state => ({
      playlist: state.playlist.filter(t => t.id !== id),
    }));
  },

  selectTrack: (index: number) => {
    const { playlist } = get();
    if (index >= 0 && index < playlist.length) {
      set({
        currentTrackIndex: index,
        currentTime: 0,
        duration: playlist[index].duration_sec,
      });
      if (get().isPlaying) get().play();
    }
  },
}));
