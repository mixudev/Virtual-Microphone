import React from 'react';
import { Mic, Radio, Sparkles, Bot, RadioTower, Orbit, Flame, Megaphone, Church, Volume2, Play } from 'lucide-react';
import { useVoiceStore } from '../../stores/voiceStore';
import { webAudio } from '../../services/webAudioEngine';
import { Button } from '../common/Button';

export const VoicePresetGrid: React.FC = () => {
  const { presets, activePresetId, selectPreset, selectedCategory, setCategory } = useVoiceStore();

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Mic': return <Mic size={18} />;
      case 'Radio': return <Radio size={18} />;
      case 'Sparkles': return <Sparkles size={18} />;
      case 'Bot': return <Bot size={18} />;
      case 'RadioTower': return <RadioTower size={18} />;
      case 'Orbit': return <Orbit size={18} />;
      case 'Flame': return <Flame size={18} />;
      case 'Megaphone': return <Megaphone size={18} />;
      case 'Church': return <Church size={18} />;
      default: return <Mic size={18} />;
    }
  };

  const categories = ['all', 'natural', 'character', 'gaming', 'scifi', 'effects', 'custom'];

  const filteredPresets = selectedCategory === 'all'
    ? presets
    : presets.filter(p => p.category === selectedCategory);

  const handleTestDemoVoice = (e: React.MouseEvent, presetId: string, pitchShift: number = 0) => {
    e.stopPropagation();
    selectPreset(presetId);
    webAudio.playDemoVocalPhrase(presetId, pitchShift);
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Top Bar: Categories + Test Speech Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface p-2.5 rounded-xl border border-surface-border">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-all shrink-0 ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-sm font-semibold'
                  : 'bg-background-secondary hover:bg-surface-hover text-gray-300 border border-surface-border'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Test Speech Sample Button */}
        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            const active = presets.find(p => p.id === activePresetId) || presets[0];
            handleTestDemoVoice(e, active.id, active.dsp_chain.pitch?.semitones || 0);
          }}
          className="gap-1.5 py-1.5 text-xs font-bold text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/10"
          title="Plays a synthetic human voice through the selected DSP effect"
        >
          <Volume2 size={14} />
          <span>🗣️ Test Active Voice Effect</span>
        </Button>
      </div>

      {/* Presets Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {filteredPresets.map(preset => {
          const isActive = preset.id === activePresetId;
          return (
            <div
              key={preset.id}
              onClick={() => selectPreset(preset.id)}
              className={`p-3.5 rounded-xl border flex flex-col gap-2.5 cursor-pointer transition-all duration-150 relative overflow-hidden group ${
                isActive
                  ? 'bg-gradient-to-b from-blue-900/40 to-surface border-blue-500 ring-1 ring-blue-500 shadow-glow-accent'
                  : 'bg-surface hover:bg-surface-hover border-surface-border hover:border-gray-600'
              }`}
            >
              {/* Active Corner Glow */}
              {isActive && (
                <div className="absolute top-0 right-0 w-12 h-12 bg-blue-500/20 rounded-bl-full pointer-events-none" />
              )}

              <div className="flex items-center justify-between">
                <div className={`p-2 rounded-lg ${isActive ? 'bg-blue-600 text-white' : 'bg-background-secondary text-blue-400 group-hover:text-blue-300'}`}>
                  {getIcon(preset.icon)}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => handleTestDemoVoice(e, preset.id, preset.dsp_chain.pitch?.semitones || 0)}
                    className="p-1 rounded-md bg-background-secondary hover:bg-emerald-600 hover:text-white border border-surface-border text-gray-400 transition-all"
                    title={`Hear ${preset.name} voice sample`}
                  >
                    <Play size={11} className="fill-current" />
                  </button>
                  <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border ${
                    isActive ? 'bg-blue-500/20 text-blue-300 border-blue-400/40' : 'bg-background-secondary text-gray-400 border-surface-border'
                  }`}>
                    {preset.category}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-gray-100 group-hover:text-white truncate">{preset.name}</h4>
                <p className="text-[11px] text-gray-400 line-clamp-2 mt-0.5 leading-snug">{preset.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
