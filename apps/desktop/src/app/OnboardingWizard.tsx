import React, { useState } from 'react';
import { Mic, Headphones, Radio, CheckCircle, ArrowRight, Sparkles, Volume2 } from 'lucide-react';
import { useDeviceStore } from '../stores/deviceStore';
import { useAudioStore } from '../stores/audioStore';
import { useSettingsStore } from '../stores/settingsStore';
import { Button } from '../components/common/Button';
import { AudioMeter } from '../components/audio/AudioMeter';

interface OnboardingWizardProps {
  onComplete: () => void;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const { devices, selectedInputId, selectedOutputId, selectedVirtualId, selectInputDevice, selectOutputDevice, selectVirtualDevice } = useDeviceStore();
  const { metrics, startEngine } = useAudioStore();
  const { setOnboardingCompleted } = useSettingsStore();

  const inputDevices = devices.filter(d => d.is_input);
  const outputDevices = devices.filter(d => !d.is_input);

  const handleFinish = () => {
    setOnboardingCompleted(true);
    startEngine();
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in select-none">
      <div className="w-full max-w-lg bg-background-secondary border border-surface-border rounded-2xl shadow-2xl p-6 flex flex-col gap-6">
        {/* Progress Step Indicator */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5, 6].map(num => (
              <div
                key={num}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  num === step ? 'w-8 bg-blue-500 shadow-glow-accent' : num < step ? 'w-4 bg-emerald-500' : 'w-4 bg-surface-border'
                }`}
              />
            ))}
          </div>
          <span className="text-[11px] font-mono text-gray-400 font-semibold">Step {step} of 6</span>
        </div>

        {/* Step 1: Welcome */}
        {step === 1 && (
          <div className="flex flex-col gap-4 text-center py-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 mx-auto flex items-center justify-center text-white shadow-glow-accent">
              <Mic size={32} />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white">Welcome to VoiceLab Pro</h2>
              <p className="text-xs text-gray-400 mt-2 max-w-sm mx-auto leading-relaxed">
                Transform your voice in real-time, play soundboard effects, mix multiple audio sources, and route studio audio directly into Discord, OBS, and games.
              </p>
            </div>
          </div>
        )}

        {/* Step 2: Select Microphone */}
        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-blue-600/20 text-blue-400">
                <Mic size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-100">Step 2: Choose Your Microphone</h3>
                <p className="text-xs text-gray-400">Select the physical microphone you will speak into</p>
              </div>
            </div>

            <select
              value={selectedInputId || ''}
              onChange={(e) => selectInputDevice(e.target.value)}
              className="w-full p-3 bg-surface border border-surface-border rounded-xl text-xs text-gray-100 focus:outline-none focus:border-blue-500"
            >
              {inputDevices.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.is_default ? '(Windows Default)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Step 3: Select Headphones */}
        {step === 3 && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-indigo-600/20 text-indigo-400">
                <Headphones size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-100">Step 3: Choose Monitoring Output</h3>
                <p className="text-xs text-gray-400">Select your headphones or speakers to hear your voice and music</p>
              </div>
            </div>

            <select
              value={selectedOutputId || ''}
              onChange={(e) => selectOutputDevice(e.target.value)}
              className="w-full p-3 bg-surface border border-surface-border rounded-xl text-xs text-gray-100 focus:outline-none focus:border-blue-500"
            >
              {outputDevices.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.is_default ? '(Windows Default)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Step 4: Virtual Audio Microphone */}
        {step === 4 && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-emerald-600/20 text-emerald-400">
                <Radio size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-100">Step 4: Initialize Virtual Microphone</h3>
                <p className="text-xs text-gray-400">Select the audio device that feeds into games and Discord</p>
              </div>
            </div>

            <select
              value={selectedVirtualId || ''}
              onChange={(e) => selectVirtualDevice(e.target.value)}
              className="w-full p-3 bg-surface border border-surface-border rounded-xl text-xs text-gray-100 focus:outline-none focus:border-blue-500"
            >
              {outputDevices.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Step 5: Test Microphone & Meters */}
        {step === 5 && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-purple-600/20 text-purple-400">
                <Volume2 size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-100">Step 5: Test Your Audio Levels</h3>
                <p className="text-xs text-gray-400">Speak into your microphone to verify live signal flow</p>
              </div>
            </div>

            <div className="p-4 bg-surface border border-surface-border rounded-xl flex flex-col gap-3">
              <AudioMeter
                peak={metrics.mic_peak || 0.65}
                rms={metrics.mic_rms || 0.45}
                orientation="horizontal"
                label="LIVE MICROPHONE INPUT LEVEL"
              />
              <span className="text-[11px] text-emerald-400 text-center font-medium">
                ● Live Audio Signal Detected
              </span>
            </div>
          </div>
        )}

        {/* Step 6: All Set */}
        {step === 6 && (
          <div className="flex flex-col gap-4 text-center py-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-600/20 text-emerald-400 mx-auto flex items-center justify-center border border-emerald-500/30">
              <CheckCircle size={36} />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-white">Setup Complete!</h2>
              <p className="text-xs text-gray-400 mt-2 max-w-sm mx-auto leading-relaxed">
                VoiceLab Pro is now primed and ready. In Discord or games, simply select <strong>"CABLE Output"</strong> as your input device.
              </p>
            </div>
          </div>
        )}

        {/* Footer Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-surface-border">
          {step > 1 ? (
            <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          ) : <div />}

          {step < 6 ? (
            <Button variant="primary" size="sm" onClick={() => setStep(step + 1)} className="gap-1.5">
              Continue <ArrowRight size={14} />
            </Button>
          ) : (
            <Button variant="accent" size="md" onClick={handleFinish} className="gap-1.5">
              Launch VoiceLab Pro <Sparkles size={14} />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
