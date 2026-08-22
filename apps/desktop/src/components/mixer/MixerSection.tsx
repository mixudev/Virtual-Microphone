import React from 'react';
import { Mic, Music, Volume2, Laptop } from 'lucide-react';
import { useMixerStore } from '../../stores/mixerStore';
import { useAudioStore } from '../../stores/audioStore';
import { MixerChannelStrip } from './MixerChannelStrip';
import { MasterFader } from './MasterFader';
import { RoutingDiagram } from '../audio/RoutingDiagram';

export const MixerSection: React.FC = () => {
  const { channels } = useMixerStore();
  const { metrics } = useAudioStore();

  return (
    <div className="flex flex-col gap-5 select-none">
      {/* Routing Overview */}
      <RoutingDiagram />

      {/* Mixer Channel Strips Console */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 items-start">
        {/* Channel 1: Microphone (FX) */}
        <MixerChannelStrip
          channel={channels.mic}
          peak={metrics.processed_peak}
          rms={metrics.processed_rms}
          icon={<Mic size={14} />}
        />

        {/* Channel 2: Music Player */}
        <MixerChannelStrip
          channel={channels.music}
          peak={metrics.music_peak}
          rms={metrics.music_rms}
          icon={<Music size={14} />}
        />

        {/* Channel 3: Soundboard */}
        <MixerChannelStrip
          channel={channels.soundboard}
          peak={metrics.soundboard_peak}
          rms={metrics.soundboard_rms}
          icon={<Volume2 size={14} />}
        />

        {/* Channel 4: System Audio */}
        <MixerChannelStrip
          channel={channels.system}
          peak={0.15}
          rms={0.08}
          icon={<Laptop size={14} />}
        />

        {/* Channel 5: Master Bus */}
        <MasterFader />
      </div>
    </div>
  );
};
