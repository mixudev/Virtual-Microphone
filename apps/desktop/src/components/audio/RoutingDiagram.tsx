import React from 'react';
import { Mic, Music, Volume2, Sliders, Radio, Headphones } from 'lucide-react';
import { clsx } from 'clsx';
import { useAudioStore } from '../../stores/audioStore';
import { useMixerStore } from '../../stores/mixerStore';

export const RoutingDiagram: React.FC = () => {
  const { status } = useAudioStore();
  const { channels } = useMixerStore();
  const isRunning = status.state === 'running';

  return (
    <div className="w-full bg-background-secondary/90 border border-surface-border rounded-xl p-4 flex flex-col gap-3 select-none">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-gray-300 uppercase tracking-wider">Audio Routing Matrix</h4>
        <span className={clsx('text-[11px] font-mono font-medium', isRunning ? 'text-emerald-400' : 'text-gray-500')}>
          {isRunning ? '● Real-Time Flow Active' : '○ Engine Suspended'}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-3 items-center text-xs">
        {/* Source Column */}
        <div className="flex flex-col gap-2">
          <div className="p-2.5 rounded-lg bg-surface border border-surface-border flex items-center gap-2">
            <Mic size={14} className="text-blue-400" />
            <div className="truncate">
              <div className="font-semibold text-gray-200">Physical Mic</div>
              <div className="text-[10px] text-gray-400 truncate">WASAPI Input</div>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface border border-surface-border flex items-center gap-2">
            <Music size={14} className="text-indigo-400" />
            <div className="truncate">
              <div className="font-semibold text-gray-200">Music Player</div>
              <div className="text-[10px] text-gray-400 truncate">Symphonia Bus</div>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-surface border border-surface-border flex items-center gap-2">
            <Volume2 size={14} className="text-emerald-400" />
            <div className="truncate">
              <div className="font-semibold text-gray-200">Soundboard</div>
              <div className="text-[10px] text-gray-400 truncate">Low-Latency SFX</div>
            </div>
          </div>
        </div>

        {/* Processing Node */}
        <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-blue-950/30 border border-blue-500/30 h-full text-center gap-1.5 shadow-inner">
          <Sliders size={20} className={clsx(status.is_bypassed ? 'text-gray-500' : 'text-blue-400 animate-pulse')} />
          <span className="font-semibold text-blue-200 text-xs">Voice DSP Chain</span>
          <span className="text-[10px] text-blue-400/80">
            {status.is_bypassed ? 'Bypassed' : 'Gate • EQ • Pitch • Comp'}
          </span>
        </div>

        {/* Master Summing Node */}
        <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-surface border border-surface-border h-full text-center gap-1.5 shadow-inner">
          <div className="w-6 h-6 rounded-full bg-indigo-600/30 text-indigo-300 flex items-center justify-center font-mono font-bold text-xs">
            ∑
          </div>
          <span className="font-semibold text-gray-200 text-xs">Master Mixer</span>
          <span className="text-[10px] text-gray-400">Peak Limiter Safety</span>
        </div>

        {/* Output Destinations */}
        <div className="flex flex-col gap-2">
          {/* Virtual Microphone Destination */}
          <div className={clsx(
            'p-2.5 rounded-lg border flex items-center gap-2 transition-all',
            isRunning && channels.mic.route_to_virtual
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
              : 'bg-surface border-surface-border text-gray-400'
          )}>
            <Radio size={14} className={isRunning ? 'text-emerald-400' : 'text-gray-500'} />
            <div className="truncate">
              <div className="font-semibold text-xs">Virtual Mic</div>
              <div className="text-[10px] text-gray-400 truncate">Discord / Games / OBS</div>
            </div>
          </div>

          {/* Local Monitor Destination */}
          <div className={clsx(
            'p-2.5 rounded-lg border flex items-center gap-2 transition-all',
            isRunning && channels.mic.route_to_monitor
              ? 'bg-blue-950/40 border-blue-500/40 text-blue-300'
              : 'bg-surface border-surface-border text-gray-400'
          )}>
            <Headphones size={14} className="text-blue-400" />
            <div className="truncate">
              <div className="font-semibold text-xs">Headphones</div>
              <div className="text-[10px] text-gray-400 truncate">Direct Monitor</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
