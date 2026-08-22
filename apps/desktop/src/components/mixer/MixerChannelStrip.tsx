import React from 'react';
import { Volume2, VolumeX, Headphones, Radio } from 'lucide-react';
import { MixerChannel } from '../../types';
import { useMixerStore } from '../../stores/mixerStore';
import { AudioMeter } from '../audio/AudioMeter';
import { Knob } from '../common/Knob';
import { Button } from '../common/Button';

interface MixerChannelStripProps {
  channel: MixerChannel;
  peak: number;
  rms: number;
  icon?: React.ReactNode;
}

export const MixerChannelStrip: React.FC<MixerChannelStripProps> = ({
  channel,
  peak,
  rms,
  icon,
}) => {
  const {
    setChannelVolume,
    setChannelPan,
    toggleChannelMute,
    toggleChannelSolo,
    toggleChannelRouteMonitor,
    toggleChannelRouteVirtual,
  } = useMixerStore();

  return (
    <div className="bg-surface border border-surface-border rounded-xl p-3 flex flex-col items-center gap-3 w-full select-none shadow-md">
      {/* Channel Header */}
      <div className="flex items-center gap-1.5 w-full justify-center pb-2 border-b border-surface-border">
        {icon && <span className="text-blue-400">{icon}</span>}
        <span className="text-xs font-bold text-gray-200 truncate">{channel.name}</span>
      </div>

      {/* Pan Rotary Knob */}
      <Knob
        label="Pan"
        value={channel.pan}
        min={-1.0}
        max={1.0}
        step={0.05}
        size={42}
        unit=""
        onChange={(pan) => setChannelPan(channel.id, pan)}
      />

      {/* Meter and Fader Area */}
      <div className="flex items-center gap-3 h-[170px]">
        {/* Precision Vertical Meter */}
        <AudioMeter
          peak={channel.mute ? 0 : peak}
          rms={channel.mute ? 0 : rms}
          height={140}
          width={12}
          showScale={false}
        />

        {/* Vertical Volume Slider Fader */}
        <div className="flex flex-col items-center justify-between h-full py-1">
          <span className="font-mono text-[10px] text-gray-400">
            {channel.volume_db > 0 ? `+${channel.volume_db.toFixed(1)}` : channel.volume_db.toFixed(1)}dB
          </span>
          <input
            type="range"
            min={-48}
            max={12}
            step={0.5}
            value={channel.volume_db}
            onChange={(e) => setChannelVolume(channel.id, parseFloat(e.target.value))}
            className="vertical-fader cursor-pointer h-[120px]"
          />
          <span className="text-[9px] font-mono text-gray-500">-inf</span>
        </div>
      </div>

      {/* Mute & Solo Buttons */}
      <div className="grid grid-cols-2 gap-1.5 w-full">
        <Button
          size="sm"
          variant={channel.mute ? 'danger' : 'secondary'}
          active={channel.mute}
          onClick={() => toggleChannelMute(channel.id)}
          className="text-[11px] font-bold py-1 h-7"
        >
          {channel.mute ? <VolumeX size={13} /> : <Volume2 size={13} />}
          MUTE
        </Button>
        <Button
          size="sm"
          variant={channel.solo ? 'accent' : 'secondary'}
          active={channel.solo}
          onClick={() => toggleChannelSolo(channel.id)}
          className="text-[11px] font-bold py-1 h-7"
        >
          SOLO
        </Button>
      </div>

      {/* Routing Selector Buttons */}
      <div className="flex flex-col gap-1 w-full pt-1 border-t border-surface-border">
        <span className="text-[10px] uppercase font-mono text-gray-400 text-center">Output Routing</span>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            active={channel.route_to_virtual}
            onClick={() => toggleChannelRouteVirtual(channel.id)}
            className={`text-[10px] py-1 h-6 px-1 ${
              channel.route_to_virtual ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'text-gray-500'
            }`}
          >
            <Radio size={11} /> Virtual
          </Button>
          <Button
            size="sm"
            variant="ghost"
            active={channel.route_to_monitor}
            onClick={() => toggleChannelRouteMonitor(channel.id)}
            className={`text-[10px] py-1 h-6 px-1 ${
              channel.route_to_monitor ? 'border-blue-500/50 bg-blue-500/10 text-blue-300' : 'text-gray-500'
            }`}
          >
            <Headphones size={11} /> Monitor
          </Button>
        </div>
      </div>
    </div>
  );
};
