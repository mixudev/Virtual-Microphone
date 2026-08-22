import React from 'react';
import { Shield, Sparkles, Activity, Flame, Radio, Clock, Gauge, Sliders, Volume2 } from 'lucide-react';
import { useVoiceStore } from '../../stores/voiceStore';
import { webAudio } from '../../services/webAudioEngine';
import { Slider } from '../common/Slider';
import { Toggle } from '../common/Toggle';
import { Knob } from '../common/Knob';
import { Button } from '../common/Button';
import { BiquadEQVisualizer } from './BiquadEQVisualizer';

export const EffectChain: React.FC = () => {
  const {
    dspChain,
    activePresetId,
    updateGate,
    updateEQBand,
    updatePitch,
    updateCompressor,
    updateSaturation,
    updateReverb,
    updateDelay,
    updateLimiter,
    setInputGain,
    setOutputGain,
  } = useVoiceStore();

  const handleAudition = () => {
    webAudio.playDemoVocalPhrase(activePresetId, dspChain.pitch?.semitones || 0);
  };

  return (
    <div className="flex flex-col gap-4 select-none">
      {/* Master Input / Output Gain Bar + Audition Voice Button */}
      <div className="flex flex-col md:flex-row items-center gap-3 p-3.5 bg-surface border border-surface-border rounded-xl">
        <div className="grid grid-cols-2 gap-3 flex-1 w-full">
          <Slider
            label="Microphone Input Pre-Gain"
            value={dspChain.input_gain_db}
            min={-18}
            max={18}
            step={0.5}
            unit=" dB"
            onChange={setInputGain}
          />
          <Slider
            label="Voice Output Post-Gain"
            value={dspChain.output_gain_db}
            min={-18}
            max={18}
            step={0.5}
            unit=" dB"
            onChange={setOutputGain}
          />
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleAudition}
          className="w-full md:w-auto h-10 px-4 font-bold text-xs gap-1.5 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/10 shrink-0"
        >
          <Volume2 size={15} />
          <span>🗣️ Audition Voice FX</span>
        </Button>
      </div>

      {/* 5-Band Parametric EQ */}
      <BiquadEQVisualizer
        bands={dspChain.eq_bands}
        onChangeBand={updateEQBand}
      />

      {/* Modular DSP Processors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Pitch Shifter / Formant Shaper */}
        <div className={`p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
          dspChain.pitch.enabled ? 'bg-surface border-blue-500/50' : 'bg-surface/60 border-surface-border opacity-70'
        }`}>
          <div className="flex items-center justify-between border-b border-surface-border pb-2">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-blue-400" />
              <span className="text-sm font-semibold text-gray-100">Pitch & Formant Shifter</span>
            </div>
            <Toggle
              checked={dspChain.pitch.enabled}
              onChange={(enabled) => updatePitch({ enabled })}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 items-center justify-items-center py-1">
            <Knob
              label="Pitch Shift"
              value={dspChain.pitch.semitones}
              min={-12}
              max={12}
              step={0.5}
              unit=" st"
              onChange={(semitones) => updatePitch({ semitones })}
            />
            <Knob
              label="Formant Scale"
              value={dspChain.pitch.formant_shift}
              min={0.6}
              max={1.6}
              step={0.05}
              unit="x"
              color="#06b6d4"
              onChange={(formant_shift) => updatePitch({ formant_shift })}
            />
            <Knob
              label="Dry / Wet"
              value={dspChain.pitch.dry_wet * 100}
              min={0}
              max={100}
              step={1}
              unit="%"
              color="#8b5cf6"
              onChange={(v) => updatePitch({ dry_wet: v / 100 })}
            />
          </div>
        </div>

        {/* Dynamic Compressor */}
        <div className={`p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
          dspChain.compressor.enabled ? 'bg-surface border-blue-500/50' : 'bg-surface/60 border-surface-border opacity-70'
        }`}>
          <div className="flex items-center justify-between border-b border-surface-border pb-2">
            <div className="flex items-center gap-2">
              <Activity size={16} className="text-indigo-400" />
              <span className="text-sm font-semibold text-gray-100">Dynamics Compressor</span>
            </div>
            <Toggle
              checked={dspChain.compressor.enabled}
              onChange={(enabled) => updateCompressor({ enabled })}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Slider
              label="Threshold"
              value={dspChain.compressor.threshold_db}
              min={-40}
              max={0}
              step={1}
              unit=" dB"
              onChange={(threshold_db) => updateCompressor({ threshold_db })}
            />
            <Slider
              label="Ratio"
              value={dspChain.compressor.ratio}
              min={1}
              max={16}
              step={0.5}
              formatValue={(v) => `${v.toFixed(1)}:1`}
              onChange={(ratio) => updateCompressor({ ratio })}
            />
            <Slider
              label="Attack"
              value={dspChain.compressor.attack_ms}
              min={0.5}
              max={50}
              step={0.5}
              unit=" ms"
              onChange={(attack_ms) => updateCompressor({ attack_ms })}
            />
            <Slider
              label="Makeup Gain"
              value={dspChain.compressor.makeup_gain_db}
              min={0}
              max={18}
              step={0.5}
              unit=" dB"
              onChange={(makeup_gain_db) => updateCompressor({ makeup_gain_db })}
            />
          </div>
        </div>

        {/* Noise Gate */}
        <div className={`p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
          dspChain.gate.enabled ? 'bg-surface border-blue-500/50' : 'bg-surface/60 border-surface-border opacity-70'
        }`}>
          <div className="flex items-center justify-between border-b border-surface-border pb-2">
            <div className="flex items-center gap-2">
              <Shield size={16} className="text-emerald-400" />
              <span className="text-sm font-semibold text-gray-100">Noise Gate</span>
            </div>
            <Toggle
              checked={dspChain.gate.enabled}
              onChange={(enabled) => updateGate({ enabled })}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Slider
              label="Threshold"
              value={dspChain.gate.threshold_db}
              min={-70}
              max={-20}
              step={1}
              unit=" dB"
              onChange={(threshold_db) => updateGate({ threshold_db })}
            />
            <Slider
              label="Release"
              value={dspChain.gate.release_ms}
              min={20}
              max={400}
              step={5}
              unit=" ms"
              onChange={(release_ms) => updateGate({ release_ms })}
            />
          </div>
        </div>

        {/* Tube Saturation & Warmth */}
        <div className={`p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
          dspChain.saturation.enabled ? 'bg-surface border-blue-500/50' : 'bg-surface/60 border-surface-border opacity-70'
        }`}>
          <div className="flex items-center justify-between border-b border-surface-border pb-2">
            <div className="flex items-center gap-2">
              <Flame size={16} className="text-amber-400" />
              <span className="text-sm font-semibold text-gray-100">Saturation & Drive</span>
            </div>
            <Toggle
              checked={dspChain.saturation.enabled}
              onChange={(enabled) => updateSaturation({ enabled })}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Slider
              label="Drive"
              value={dspChain.saturation.drive}
              min={0}
              max={8}
              step={0.2}
              onChange={(drive) => updateSaturation({ drive })}
            />
            <Slider
              label="Mix"
              value={dspChain.saturation.mix * 100}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={(mix) => updateSaturation({ mix: mix / 100 })}
            />
          </div>
        </div>

        {/* Spatial Reverb */}
        <div className={`p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
          dspChain.reverb.enabled ? 'bg-surface border-blue-500/50' : 'bg-surface/60 border-surface-border opacity-70'
        }`}>
          <div className="flex items-center justify-between border-b border-surface-border pb-2">
            <div className="flex items-center gap-2">
              <Radio size={16} className="text-purple-400" />
              <span className="text-sm font-semibold text-gray-100">Spatial Reverb</span>
            </div>
            <Toggle
              checked={dspChain.reverb.enabled}
              onChange={(enabled) => updateReverb({ enabled })}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Slider
              label="Room Size"
              value={dspChain.reverb.room_size * 100}
              min={10}
              max={100}
              step={1}
              unit="%"
              onChange={(v) => updateReverb({ room_size: v / 100 })}
            />
            <Slider
              label="Decay Time"
              value={dspChain.reverb.decay_time}
              min={0.2}
              max={8.0}
              step={0.1}
              unit=" s"
              onChange={(decay_time) => updateReverb({ decay_time })}
            />
          </div>
        </div>

        {/* Stereo Delay */}
        <div className={`p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
          dspChain.delay.enabled ? 'bg-surface border-blue-500/50' : 'bg-surface/60 border-surface-border opacity-70'
        }`}>
          <div className="flex items-center justify-between border-b border-surface-border pb-2">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-cyan-400" />
              <span className="text-sm font-semibold text-gray-100">Stereo Echo / Delay</span>
            </div>
            <Toggle
              checked={dspChain.delay.enabled}
              onChange={(enabled) => updateDelay({ enabled })}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Slider
              label="Delay Time"
              value={dspChain.delay.delay_ms}
              min={20}
              max={800}
              step={10}
              unit=" ms"
              onChange={(delay_ms) => updateDelay({ delay_ms })}
            />
            <Slider
              label="Feedback"
              value={dspChain.delay.feedback * 100}
              min={0}
              max={90}
              step={1}
              unit="%"
              onChange={(v) => updateDelay({ feedback: v / 100 })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
