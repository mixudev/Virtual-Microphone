import React, { useState } from 'react';
import { Mic, Power, VolumeX, Sliders, Sparkles, Circle } from 'lucide-react';
import { useAudioStore } from '../stores/audioStore';
import { useProfileStore } from '../stores/profileStore';
import { useRecordStore } from '../stores/recordStore';
import { Button } from '../components/common/Button';
import { StudioRecorderModal } from '../components/audio/StudioRecorderModal';

export const TopBar: React.FC = () => {
  const { status, toggleEngine, setBypass, setMute } = useAudioStore();
  const { profiles, activeProfileId } = useProfileStore();
  const { isRecording, recordingDuration } = useRecordStore();
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);

  const isRunning = status.state === 'running';
  const activeProfile = profiles.find(p => p.id === activeProfileId);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <>
      <header className="h-14 bg-background-secondary border-b border-surface-border px-5 flex items-center justify-between select-none shrink-0 z-30">
        {/* Left: Brand & Logo */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-glow-accent">
            <Mic size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight text-white">VOICELAB</span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-blue-600/20 text-blue-400 border border-blue-500/30">PRO</span>
            </div>
            <div className="text-[10px] text-gray-400 font-medium">Real-Time Audio Engine</div>
          </div>
        </div>

        {/* Center: Clean & Essential Quick Controls */}
        <div className="flex items-center gap-3">
          {/* Master Power Switch */}
          <Button
            variant={isRunning ? 'primary' : 'secondary'}
            onClick={toggleEngine}
            className={`h-8 px-4 text-xs font-bold gap-2 rounded-full transition-all ${
              isRunning
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                : 'bg-surface hover:bg-surface-hover text-gray-300'
            }`}
          >
            <Power size={13} className={isRunning ? 'animate-pulse' : ''} />
            <span>{isRunning ? 'ONLINE' : 'STOPPED'}</span>
          </Button>

          {/* Master Microphone Mute */}
          <Button
            size="sm"
            variant={status.is_muted ? 'danger' : 'secondary'}
            active={status.is_muted}
            onClick={() => setMute(!status.is_muted)}
            className="h-8 px-3 text-xs font-semibold gap-1.5"
            title="Mute microphone input completely (Ctrl+Shift+M)"
          >
            <VolumeX size={13} />
            <span>{status.is_muted ? 'MUTED' : 'MUTE'}</span>
          </Button>

          {/* DSP Bypass Toggle */}
          <Button
            size="sm"
            variant="secondary"
            active={status.is_bypassed}
            onClick={() => setBypass(!status.is_bypassed)}
            className={`h-8 px-3 text-xs font-semibold gap-1.5 ${
              status.is_bypassed ? 'border-amber-500 text-amber-300 bg-amber-500/10' : ''
            }`}
            title="Bypass DSP effects to hear raw microphone"
          >
            <Sliders size={13} />
            <span>{status.is_bypassed ? 'RAW' : 'FX ACTIVE'}</span>
          </Button>

          {/* Compact Live REC Button */}
          <button
            onClick={() => setIsRecorderOpen(true)}
            className={`h-8 px-3 rounded-full border text-xs font-bold flex items-center gap-1.5 transition-all ${
              isRecording
                ? 'bg-red-600 border-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)] animate-pulse'
                : 'bg-surface hover:bg-surface-hover border-surface-border text-red-400 hover:text-red-300'
            }`}
            title="Live Voice Recorder (Ctrl+Shift+R)"
          >
            <Circle size={9} className="fill-current text-red-400" />
            <span>{isRecording ? formatTimer(recordingDuration) : 'REC'}</span>
          </button>
        </div>

        {/* Right: Active Profile Pill & Telemetry */}
        <div className="flex items-center gap-3">
          {/* Active Profile Pill */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-surface border border-surface-border rounded-full text-xs">
            <Sparkles size={12} className="text-yellow-400" />
            <span className="text-gray-400 text-[11px]">Profile:</span>
            <span className="font-semibold text-gray-200">{activeProfile?.name || 'Default'}</span>
          </div>

          {/* Latency Telemetry */}
          <div className="hidden md:flex items-center gap-2 font-mono text-[11px] bg-background-tertiary px-2.5 py-1 rounded-md border border-surface-border">
            <span className="text-emerald-400 font-bold">{status.latency_ms.toFixed(1)}ms</span>
            <span className="text-gray-500">|</span>
            <span className="text-gray-300">{status.sample_rate / 1000}k</span>
          </div>
        </div>
      </header>

      {/* Studio Recorder Modal */}
      <StudioRecorderModal isOpen={isRecorderOpen} onClose={() => setIsRecorderOpen(false)} />
    </>
  );
};
