import React from 'react';
import { Mic, Radio, Shield, AlertTriangle } from 'lucide-react';
import { useAudioStore } from '../stores/audioStore';
import { AudioMeter } from '../components/audio/AudioMeter';

export const StatusBar: React.FC = () => {
  const { status, metrics } = useAudioStore();
  const isRunning = status.state === 'running';

  return (
    <footer className="h-10 bg-background-secondary border-t border-surface-border px-4 flex items-center justify-between text-xs select-none shrink-0 z-30">
      {/* Left Hardware & Virtual Status Indicators */}
      <div className="flex items-center gap-4">
        {/* Physical Mic Status */}
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isRunning && !status.is_muted ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' : 'bg-gray-500'}`} />
          <span className="font-semibold text-gray-300">MIC:</span>
          <span className="font-mono text-[11px] text-gray-400 truncate max-w-[140px]">
            {status.input_device_id || 'Active Input'}
          </span>
        </div>

        {/* Virtual Mic Status */}
        <div className="hidden sm:flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-blue-500 shadow-[0_0_8px_#3b82f6]' : 'bg-gray-500'}`} />
          <span className="font-semibold text-gray-300">VIRTUAL:</span>
          <span className="font-mono text-[11px] text-emerald-400">
            {isRunning ? '● Ready for Discord / Games' : '○ Standby'}
          </span>
        </div>
      </div>

      {/* Right Horizontal Audio Meters */}
      <div className="flex items-center gap-6">
        {/* Mic Input Meter */}
        <div className="w-32 hidden md:block">
          <AudioMeter
            peak={status.is_muted ? 0 : metrics.mic_peak}
            rms={status.is_muted ? 0 : metrics.mic_rms}
            orientation="horizontal"
            label="MIC IN"
          />
        </div>

        {/* Master Output Meter */}
        <div className="w-36">
          <AudioMeter
            peak={metrics.master_peak}
            rms={metrics.master_rms}
            orientation="horizontal"
            label="MASTER"
            isClipping={metrics.is_clipping}
          />
        </div>
      </div>
    </footer>
  );
};
