import React from 'react';
import { Play, Square, Repeat, Volume2, Smile, Zap, Frown, Trophy, Crosshair, Disc, Sparkles } from 'lucide-react';
import { SoundItem } from '../../types';
import { useSoundboardStore } from '../../stores/soundboardStore';

interface SoundCardProps {
  sound: SoundItem;
}

export const SoundCard: React.FC<SoundCardProps> = ({ sound }) => {
  const { playSound, stopSound, updateSound } = useSoundboardStore();

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Smile': return <Smile size={16} />;
      case 'Zap': return <Zap size={16} />;
      case 'Frown': return <Frown size={16} />;
      case 'Trophy': return <Trophy size={16} />;
      case 'Crosshair': return <Crosshair size={16} />;
      case 'Disc': return <Disc size={16} />;
      case 'Sparkles': return <Sparkles size={16} />;
      default: return <Volume2 size={16} />;
    }
  };

  const handleToggle = () => {
    if (sound.is_playing) {
      stopSound(sound.id);
    } else {
      playSound(sound.id);
    }
  };

  return (
    <div
      onClick={handleToggle}
      className={`p-3 rounded-xl border flex flex-col justify-between h-[105px] cursor-pointer transition-all duration-150 relative overflow-hidden group select-none ${
        sound.is_playing
          ? 'bg-gradient-to-b from-blue-900/60 to-surface border-blue-500 shadow-glow-accent ring-1 ring-blue-400'
          : 'bg-surface hover:bg-surface-hover border-surface-border'
      }`}
    >
      {/* Playback progress bar */}
      {sound.is_playing && (
        <div
          className="absolute bottom-0 left-0 h-1 bg-blue-400 animate-pulse transition-all duration-100"
          style={{ width: '100%' }}
        />
      )}

      {/* Card Header */}
      <div className="flex items-center justify-between">
        <div
          className="p-1.5 rounded-lg text-white"
          style={{ backgroundColor: sound.color || '#3b82f6' }}
        >
          {getIcon(sound.icon)}
        </div>

        {/* Global Hotkey Badge */}
        {sound.hotkey && (
          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-background-secondary border border-surface-border text-yellow-400">
            {sound.hotkey}
          </span>
        )}
      </div>

      {/* Title and duration */}
      <div>
        <h4 className="text-xs font-bold text-gray-100 truncate group-hover:text-white">{sound.name}</h4>
        <div className="flex items-center justify-between text-[10px] text-gray-400 mt-0.5">
          <span>{sound.category}</span>
          <span className="font-mono">{sound.duration_sec ? `${sound.duration_sec}s` : 'SFX'}</span>
        </div>
      </div>
    </div>
  );
};
