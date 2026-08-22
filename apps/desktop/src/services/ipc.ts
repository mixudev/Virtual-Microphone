import { AudioDevice, EngineStatus, AudioMetrics, HotkeyBinding, DSPChainConfig } from '../types';
import { webAudio } from './webAudioEngine';
import { liveAudio } from './liveAudio';

class IPCService {
  private isTauri: boolean;
  private metricsListeners: ((metrics: AudioMetrics) => void)[] = [];
  private statusListeners: ((status: EngineStatus) => void)[] = [];
  private hotkeyListeners: ((binding: HotkeyBinding) => void)[] = [];

  // In-Memory Engine State (Dev & Fallback Loop)
  private mockStatus: EngineStatus = {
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
  };

  private mockDevices: AudioDevice[] = [
    {
      id: 'default-input',
      name: 'Microphone (Realtek(R) Audio)',
      host: 'WASAPI',
      is_default: true,
      channels: 2,
      sample_rates: [44100, 48000, 96000],
      is_input: true,
    },
    {
      id: 'usb-mic-1',
      name: 'HyperX QuadCast S (USB Audio)',
      host: 'WASAPI',
      is_default: false,
      channels: 2,
      sample_rates: [48000, 96000],
      is_input: true,
    },
    {
      id: 'default-output',
      name: 'Headphones / Speakers (Realtek Audio)',
      host: 'WASAPI',
      is_default: true,
      channels: 2,
      sample_rates: [44100, 48000, 96000],
      is_input: false,
    },
    {
      id: 'vb-cable-in',
      name: 'CABLE Input (VB-Audio Virtual Cable)',
      host: 'WASAPI',
      is_default: false,
      channels: 2,
      sample_rates: [44100, 48000, 96000],
      is_input: false,
    },
  ];

  constructor() {
    this.isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    this.startMockMetricsLoop();
  }

  private startMockMetricsLoop() {
    setInterval(() => {
      if (this.mockStatus.state === 'running' && !this.mockStatus.is_muted) {
        // Read REAL live microphone and output levels
        const micPeak = liveAudio.isRunning ? liveAudio.inputPeak : 0;
        const micRMS = liveAudio.isRunning ? liveAudio.inputRMS : 0;
        const procPeak = liveAudio.isRunning ? liveAudio.processedPeak : 0;
        const procRMS = liveAudio.isRunning ? liveAudio.processedRMS : 0;

        const metrics: AudioMetrics = {
          mic_peak: micPeak,
          mic_rms: micRMS,
          processed_peak: procPeak,
          processed_rms: procRMS,
          music_peak: 0,
          music_rms: 0,
          soundboard_peak: 0,
          soundboard_rms: 0,
          master_peak: Math.max(procPeak, micPeak),
          master_rms: Math.max(procRMS, micRMS),
          is_clipping: procPeak >= 0.98,
          underruns: 0,
          overruns: 0,
        };
        this.metricsListeners.forEach(cb => cb(metrics));
      } else {
        const zeroMetrics: AudioMetrics = {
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
        };
        this.metricsListeners.forEach(cb => cb(zeroMetrics));
      }
    }, 40);
  }

  public async invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
    if (this.isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        return await invoke<T>(command, args);
      } catch (err) {
        console.warn(`[Tauri IPC] ${command} error, falling back to Web Audio:`, err);
      }
    }

    // High fidelity fallback implementation using Web Audio Engine
    switch (command) {
      case 'get_audio_devices':
        return this.mockDevices as unknown as T;

      case 'get_engine_status':
        return this.mockStatus as unknown as T;

      case 'start_engine':
        this.mockStatus = { ...this.mockStatus, state: 'running' };
        this.notifyStatus();
        return true as unknown as T;

      case 'stop_engine':
        this.mockStatus = { ...this.mockStatus, state: 'stopped' };
        this.notifyStatus();
        return true as unknown as T;

      case 'toggle_engine':
        this.mockStatus = {
          ...this.mockStatus,
          state: this.mockStatus.state === 'running' ? 'stopped' : 'running',
        };
        this.notifyStatus();
        return (this.mockStatus.state === 'running') as unknown as T;

      case 'set_bypass':
        this.mockStatus = { ...this.mockStatus, is_bypassed: !!args?.bypass };
        this.notifyStatus();
        return true as unknown as T;

      case 'set_mute':
        this.mockStatus = { ...this.mockStatus, is_muted: !!args?.muted };
        this.notifyStatus();
        return true as unknown as T;

      case 'select_input_device':
        this.mockStatus = { ...this.mockStatus, input_device_id: (args?.device_id as string) || null };
        this.notifyStatus();
        return true as unknown as T;

      case 'select_output_device':
        this.mockStatus = { ...this.mockStatus, output_device_id: (args?.device_id as string) || null };
        this.notifyStatus();
        return true as unknown as T;

      case 'select_virtual_device':
        this.mockStatus = { ...this.mockStatus, virtual_device_id: (args?.device_id as string) || null };
        this.notifyStatus();
        return true as unknown as T;

      case 'set_buffer_size':
        this.mockStatus = {
          ...this.mockStatus,
          buffer_size: (args?.buffer_size as number) || 128,
          latency_ms: (((args?.buffer_size as number) || 128) / 48000) * 1000 * 2,
        };
        this.notifyStatus();
        return true as unknown as T;

      case 'set_sample_rate':
        this.mockStatus = { ...this.mockStatus, sample_rate: (args?.sample_rate as number) || 48000 };
        this.notifyStatus();
        return true as unknown as T;

      case 'set_dsp_chain':
        if (args?.chain) {
          const cfg = args.chain as unknown as DSPChainConfig;
          webAudio.updateDSPChain(cfg);
          liveAudio.updateDSP(cfg);
        }
        return true as unknown as T;

      case 'play_sound':
        webAudio.playSoundEffect(
          (args?.id as string) || 'sb-1',
          (args?.volume as number) || 1.0,
          (args?.pan as number) || 0.0
        );
        return true as unknown as T;

      case 'play_music':
        webAudio.playMusicTrack(0, (args?.volume as number) || 0.7);
        return true as unknown as T;

      case 'pause_music':
        webAudio.pauseMusic();
        return true as unknown as T;

      case 'stop_music':
        webAudio.stopMusic();
        return true as unknown as T;

      case 'set_channel_volume':
        webAudio.setChannelVolume(
          (args?.channel as 'mic' | 'music' | 'soundboard') || 'mic',
          (args?.volume_db as number) || 0,
          false
        );
        return true as unknown as T;

      case 'set_master_volume':
        webAudio.setChannelVolume('master', (args?.volume_db as number) || 0, false);
        return true as unknown as T;

      case 'get_diagnostics':
        return {
          engine_uptime_sec: 1420,
          audio_thread_jitter_us: 12.4,
          buffer_underruns: 0,
          buffer_overruns: 0,
          processing_load_pct: 2.1,
          sample_rate: this.mockStatus.sample_rate,
          buffer_size: this.mockStatus.buffer_size,
          memory_usage_mb: 48.6,
          driver_type: 'WASAPI Low-Latency Engine',
          active_audio_threads: 3,
        } as unknown as T;

      default:
        return true as unknown as T;
    }
  }

  private notifyStatus() {
    this.statusListeners.forEach(cb => cb(this.mockStatus));
  }

  public onMetrics(callback: (metrics: AudioMetrics) => void) {
    this.metricsListeners.push(callback);
    return () => {
      this.metricsListeners = this.metricsListeners.filter(cb => cb !== callback);
    };
  }

  public onStatus(callback: (status: EngineStatus) => void) {
    this.statusListeners.push(callback);
    return () => {
      this.statusListeners = this.statusListeners.filter(cb => cb !== callback);
    };
  }

  public onHotkey(callback: (binding: HotkeyBinding) => void) {
    this.hotkeyListeners.push(callback);
    return () => {
      this.hotkeyListeners = this.hotkeyListeners.filter(cb => cb !== callback);
    };
  }
}

export const ipc = new IPCService();
