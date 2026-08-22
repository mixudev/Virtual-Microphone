import React, { useEffect } from 'react';
import { Mic, Sparkles, Sliders, Volume2, Gauge, Cpu, Radio, Headphones, Play, Zap, ArrowRight, CheckCircle2, AlertCircle, Shield } from 'lucide-react';
import { useAudioStore } from '../stores/audioStore';
import { useVoiceStore } from '../stores/voiceStore';
import { useSoundboardStore } from '../stores/soundboardStore';
import { useMixerStore } from '../stores/mixerStore';
import { useRecordStore } from '../stores/recordStore';
import { liveAudio } from '../services/liveAudio';
import { webAudio } from '../services/webAudioEngine';
import { SpectrumVisualizer } from '../components/audio/SpectrumVisualizer';
import { RoutingDiagram } from '../components/audio/RoutingDiagram';
import { Button } from '../components/common/Button';
import { NavPage } from './SideNav';

interface DashboardProps {
  onNavigate: (page: NavPage) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { status, metrics } = useAudioStore();
  const { presets, activePresetId, selectPreset } = useVoiceStore();
  const { sounds, playSound } = useSoundboardStore();
  const { channels } = useMixerStore();
  const { isMonitoring, toggleMonitoring, playTestTone, selectMicrophone, availableMics, fetchAvailableMics, runEchoTest, isEchoTesting, echoCountdown } = useRecordStore();

  const activePreset = presets.find(p => p.id === activePresetId);
  const isRunning = status.state === 'running';

  useEffect(() => {
    fetchAvailableMics();
  }, [fetchAvailableMics]);

  const handleConnectMic = async () => {
    await selectMicrophone(availableMics[0]?.deviceId || 'default');
  };

  const handleTestVoice = () => {
    webAudio.playDemoVocalPhrase(activePresetId, activePreset?.dsp_chain.pitch?.semitones || 0);
  };

  return (
    <div className="flex flex-col gap-5 select-none pb-4">
      {/* Real Live Microphone & Audio Calibration Bar */}
      <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4 transition-all ${
        liveAudio.isRunning
          ? 'bg-gradient-to-r from-emerald-950/40 via-surface to-background-secondary border-emerald-500/40 shadow-glow-emerald'
          : 'bg-gradient-to-r from-blue-950/50 via-surface to-background-secondary border-blue-500/50 shadow-glow-accent'
      }`}>
        <div className="flex items-center gap-3.5">
          <div className={`p-3 rounded-xl border ${
            liveAudio.isRunning
              ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-400 animate-pulse'
              : 'bg-blue-600/20 border-blue-500/50 text-blue-400'
          }`}>
            <Mic size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-gray-100">
                {liveAudio.isRunning ? 'Live Physical Microphone: CONNECTED' : 'Connect Your Real Microphone'}
              </h3>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                liveAudio.isRunning
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : 'bg-blue-500/20 text-blue-300 border-blue-400/40'
              }`}>
                {liveAudio.isRunning ? 'LIVE STREAMING' : 'CLICK TO CONNECT'}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {liveAudio.isRunning
                ? 'Speak into your mic to see the meters move and hear effects in your headphones!'
                : 'Click "Start Microphone" to stream your real voice through the 5-band EQ & Voice Changer.'}
            </p>
          </div>
        </div>

        {/* Live Action Controls */}
        <div className="flex items-center gap-2.5">
          {!liveAudio.isRunning ? (
            <Button variant="primary" onClick={handleConnectMic} className="gap-2 px-4 py-2 font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-glow-accent">
              <Mic size={15} />
              <span>Start Real Microphone</span>
            </Button>
          ) : (
            <Button
              variant={isMonitoring ? 'primary' : 'secondary'}
              onClick={toggleMonitoring}
              className={`gap-1.5 px-3.5 py-2 text-xs font-bold ${
                isMonitoring ? 'bg-emerald-600 border-emerald-500 text-white shadow-glow-emerald' : ''
              }`}
            >
              <Headphones size={14} />
              <span>{isMonitoring ? 'Monitoring: ON (Hear Myself)' : 'Hear Myself: OFF'}</span>
            </Button>
          )}

          <Button
            variant="secondary"
            onClick={() => liveAudio.setNoiseSuppression(!liveAudio.enableNoiseSuppression)}
            className={`gap-1.5 px-3.5 py-2 text-xs font-bold ${
              liveAudio.enableNoiseSuppression ? 'border-cyan-500 text-cyan-300 bg-cyan-500/10' : 'text-gray-400'
            }`}
            title="AI Noise Suppression (Silences background room fans, AC, keyboard clicks)"
          >
            <Shield size={14} className={liveAudio.enableNoiseSuppression ? 'text-cyan-400' : 'text-gray-500'} />
            <span>{liveAudio.enableNoiseSuppression ? 'AI Noise Filter: ON' : 'Noise Filter: OFF'}</span>
          </Button>

          <Button
            variant="secondary"
            onClick={() => runEchoTest(3)}
            className={`gap-1.5 px-3.5 py-2 text-xs font-bold text-amber-400 border-amber-500/40 hover:bg-amber-500/10 ${
              isEchoTesting ? 'bg-amber-500/20 text-white animate-pulse' : ''
            }`}
            title="Records 3 seconds of your voice and immediately plays it back with full effects"
          >
            <Zap size={14} className="fill-current text-amber-400" />
            <span>{isEchoTesting ? `Recording (${echoCountdown}s)...` : '⚡ 3s Mic Echo Test'}</span>
          </Button>

          <Button variant="secondary" onClick={handleTestVoice} className="gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/10">
            <Volume2 size={14} />
            <span>🗣️ Audition Voice FX</span>
          </Button>

          <Button variant="secondary" onClick={playTestTone} className="gap-1.5 px-3.5 py-2 text-xs font-bold text-indigo-400">
            <Radio size={14} />
            <span>Test Tone</span>
          </Button>
        </div>
      </div>

      {/* Hero Telemetry & Engine Overview Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Engine Status Card */}
        <div className="p-4 bg-surface border border-surface-border rounded-2xl flex flex-col justify-between gap-3 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gray-400">Engine State</span>
            <span className={`w-2.5 h-2.5 rounded-full ${isRunning ? 'bg-emerald-500 shadow-[0_0_10px_#10b981]' : 'bg-gray-500'}`} />
          </div>
          <div>
            <div className="text-lg font-extrabold text-white">
              {isRunning ? 'Audio Processing Active' : 'Engine Suspended'}
            </div>
            <div className="text-xs text-gray-400 mt-0.5">
              {isRunning ? 'Routing to Virtual Microphone' : 'Click top power button to start'}
            </div>
          </div>
        </div>

        {/* Active Voice Preset */}
        <div
          onClick={() => onNavigate('voice')}
          className="p-4 bg-surface hover:bg-surface-hover border border-surface-border hover:border-blue-500/50 rounded-2xl flex flex-col justify-between gap-3 shadow-md cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gray-400">Current Voice FX</span>
            <Sparkles size={14} className="text-blue-400 group-hover:scale-110 transition-transform" />
          </div>
          <div>
            <div className="text-lg font-extrabold text-blue-300 truncate">
              {activePreset?.name || 'Natural Studio'}
            </div>
            <div className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
              <span>{status.is_bypassed ? 'DSP Bypassed' : 'Active Character Preset'}</span>
              <ArrowRight size={11} className="text-blue-400" />
            </div>
          </div>
        </div>

        {/* Ultra Low Latency Telemetry */}
        <div
          onClick={() => onNavigate('devices')}
          className="p-4 bg-surface hover:bg-surface-hover border border-surface-border rounded-2xl flex flex-col justify-between gap-3 shadow-md cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gray-400">Processing Latency</span>
            <Gauge size={14} className="text-emerald-400" />
          </div>
          <div>
            <div className="text-lg font-mono font-extrabold text-emerald-400">
              {status.latency_ms.toFixed(1)} ms
            </div>
            <div className="text-xs text-gray-400 mt-0.5">
              {status.sample_rate / 1000}kHz / {status.buffer_size} samples buffer
            </div>
          </div>
        </div>

        {/* Virtual Mic Destination */}
        <div
          onClick={() => onNavigate('settings')}
          className="p-4 bg-surface hover:bg-surface-hover border border-surface-border rounded-2xl flex flex-col justify-between gap-3 shadow-md cursor-pointer transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gray-400">Virtual Audio Cable</span>
            <Radio size={14} className="text-purple-400" />
          </div>
          <div>
            <div className="text-lg font-extrabold text-gray-200 truncate">
              VB-Audio CABLE
            </div>
            <div className="text-xs text-gray-400 mt-0.5">
              Discord & Game Ready
            </div>
          </div>
        </div>
      </div>

      {/* Main Signal Flow & Real-Time Spectrum Visualizer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left 2 Cols: Real-Time Spectrum & Live VU Meters */}
        <div className="lg:col-span-2 bg-surface border border-surface-border rounded-2xl p-4 flex flex-col gap-3 shadow-md">
          <div className="flex items-center justify-between pb-2 border-b border-surface-border">
            <div className="flex items-center gap-2">
              <Zap size={16} className="text-blue-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-200">
                Real-Time Audio Frequency Spectrum & Dynamic Meters
              </h3>
            </div>
            <span className="text-[10px] font-mono text-emerald-400 font-bold">48.0 kHz 32-bit Float</span>
          </div>

          {/* Canvas Spectrum Visualizer */}
          <div className="h-44 w-full bg-background-secondary rounded-xl overflow-hidden border border-surface-border">
            <SpectrumVisualizer />
          </div>
        </div>

        {/* Right 1 Col: Quick Voice Presets Picker */}
        <div className="bg-surface border border-surface-border rounded-2xl p-4 flex flex-col gap-3 shadow-md">
          <div className="flex items-center justify-between pb-2 border-b border-surface-border">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-200">Quick Voice FX</h3>
            <Button size="sm" variant="ghost" onClick={() => onNavigate('voice')} className="text-[11px] h-6 px-2 text-blue-400">
              View All
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-0.5">
            {presets.slice(0, 6).map((p) => {
              const isSelected = p.id === activePresetId;
              return (
                <button
                  key={p.id}
                  onClick={() => selectPreset(p.id)}
                  className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all ${
                    isSelected
                      ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm'
                      : 'bg-background-secondary border-surface-border text-gray-300 hover:bg-surface-hover'
                  }`}
                >
                  <span className="text-xs font-bold truncate">{p.name}</span>
                  <span className="text-[10px] text-gray-400 uppercase font-mono">{p.category}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Signal Routing Diagram */}
      <div className="bg-surface border border-surface-border rounded-2xl p-4 flex flex-col gap-3 shadow-md">
        <div className="flex items-center justify-between pb-2 border-b border-surface-border">
          <div className="flex items-center gap-2">
            <Radio size={16} className="text-indigo-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-200">
              Audio Routing Matrix (Input → DSP → Mixer → Discord/Game)
            </h3>
          </div>
          <span className="text-[11px] text-gray-400">Lock-Free WASAPI Pipeline</span>
        </div>
        <RoutingDiagram />
      </div>
    </div>
  );
};
