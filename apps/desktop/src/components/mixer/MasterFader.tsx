import React from 'react';
import { ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { useMixerStore } from '../../stores/mixerStore';
import { useAudioStore } from '../../stores/audioStore';
import { AudioMeter } from '../audio/AudioMeter';
import { Button } from '../common/Button';
import { Toggle } from '../common/Toggle';

export const MasterFader: React.FC = () => {
  const { masterVolumeDb, masterMute, masterLimiterEnabled, setMasterVolume, setMasterMute, setMasterLimiter } = useMixerStore();
  const { metrics } = useAudioStore();

  return (
    <div className="bg-gradient-to-b from-surface to-background-secondary border border-blue-500/30 rounded-xl p-3.5 flex flex-col items-center gap-3 w-full shadow-glow-accent select-none">
      {/* Master Header */}
      <div className="flex items-center justify-between w-full pb-2 border-b border-surface-border">
        <span className="text-xs font-black tracking-wider text-blue-300 uppercase">Master Bus</span>
        <span className={`w-2 h-2 rounded-full ${masterMute ? 'bg-rose-500' : 'bg-emerald-500 shadow-[0_0_8px_#10b981]'}`} />
      </div>

      {/* Safety Limiter Status */}
      <div className="flex items-center justify-between w-full px-2 py-1 rounded bg-surface border border-surface-border text-xs">
        <div className="flex items-center gap-1.5">
          <ShieldCheck size={14} className={masterLimiterEnabled ? 'text-emerald-400' : 'text-gray-500'} />
          <span className="text-[11px] font-medium text-gray-200">Brickwall Limiter</span>
        </div>
        <Toggle
          size="sm"
          checked={masterLimiterEnabled}
          onChange={setMasterLimiter}
        />
      </div>

      {/* Master Meter and Fader */}
      <div className="flex items-center gap-4 h-[170px] my-1">
        {/* Master Stereo Peak Meter */}
        <AudioMeter
          peak={masterMute ? 0 : metrics.master_peak}
          rms={masterMute ? 0 : metrics.master_rms}
          height={140}
          width={18}
          showScale={true}
          isClipping={metrics.is_clipping}
        />

        {/* Master Fader */}
        <div className="flex flex-col items-center justify-between h-full py-1">
          <span className="font-mono text-xs text-blue-400 font-bold">
            {masterVolumeDb > 0 ? `+${masterVolumeDb.toFixed(1)}` : masterVolumeDb.toFixed(1)}dB
          </span>
          <input
            type="range"
            min={-48}
            max={6}
            step={0.5}
            value={masterVolumeDb}
            onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
            className="vertical-fader cursor-pointer h-[120px]"
          />
          <span className="text-[9px] font-mono text-gray-500">-inf</span>
        </div>
      </div>

      {/* Master Mute Button */}
      <Button
        variant={masterMute ? 'danger' : 'secondary'}
        active={masterMute}
        onClick={() => setMasterMute(!masterMute)}
        className="w-full text-xs font-bold py-1.5 h-8"
      >
        {masterMute ? <VolumeX size={14} /> : <Volume2 size={14} />}
        {masterMute ? 'MUTED' : 'MUTE MASTER'}
      </Button>
    </div>
  );
};
