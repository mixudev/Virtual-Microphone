import React, { useEffect, useState } from 'react';
import { Mic, Volume2, Radio, RefreshCw, Cpu, Gauge, Circle, Play, VolumeX, CheckCircle } from 'lucide-react';
import { useDeviceStore } from '../../stores/deviceStore';
import { useAudioStore } from '../../stores/audioStore';
import { useRecordStore } from '../../stores/recordStore';
import { Button } from '../common/Button';
import { StudioRecorderModal } from '../audio/StudioRecorderModal';

export const DeviceSelector: React.FC = () => {
  const { devices, selectedInputId, selectedOutputId, selectedVirtualId, refreshDevices, selectInputDevice, selectOutputDevice, selectVirtualDevice } = useDeviceStore();
  const { status, setBufferSize, setSampleRate } = useAudioStore();
  const {
    isRecording,
    recordingDuration,
    isMonitoring,
    activeMicLabel,
    availableMics,
    selectedMicDeviceId,
    fetchAvailableMics,
    selectMicrophone,
    toggleMonitoring,
    playTestTone,
    startRecording,
    stopRecording,
  } = useRecordStore();

  const [isRecorderOpen, setIsRecorderOpen] = useState(false);

  useEffect(() => {
    refreshDevices();
    fetchAvailableMics();
  }, [refreshDevices, fetchAvailableMics]);

  const outputDevices = devices.filter(d => !d.is_input);

  const bufferSizes = [64, 128, 256, 512, 1024];
  const sampleRates = [44100, 48000, 96000];

  return (
    <div className="flex flex-col gap-4 select-none">
      {/* Quick Test & Monitor Action Bar */}
      <div className="p-4 bg-gradient-to-r from-blue-900/30 via-indigo-900/20 to-purple-900/30 border border-blue-500/30 rounded-xl flex flex-wrap items-center justify-between gap-3 shadow-glow-accent">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-400">
            <Radio size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-100">Live Studio Testing & Microphone Calibration</h3>
            <p className="text-xs text-gray-300">Test audio output in real-time, hear your microphone loopback, or record a voice take</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Test Speaker Tone */}
          <Button variant="secondary" size="sm" onClick={playTestTone} className="gap-1.5 py-2">
            <Volume2 size={14} className="text-indigo-400" />
            <span>Test Output Tone</span>
          </Button>

          {/* Hear Myself Loopback Toggle */}
          <Button
            variant={isMonitoring ? 'primary' : 'secondary'}
            size="sm"
            onClick={toggleMonitoring}
            className={`gap-1.5 py-2 ${isMonitoring ? 'bg-emerald-600 border-emerald-500 text-white shadow-glow-emerald' : ''}`}
          >
            <Mic size={14} />
            <span>{isMonitoring ? 'Monitoring: ON' : 'Hear Myself (Loopback)'}</span>
          </Button>

          {/* Open Studio Recorder */}
          <Button variant="danger" size="sm" onClick={() => setIsRecorderOpen(true)} className="gap-1.5 py-2">
            <Circle size={12} className="fill-current text-white animate-pulse" />
            <span>{isRecording ? `REC (${recordingDuration}s)` : 'Live Voice REC'}</span>
          </Button>
        </div>
      </div>

      {/* Device Health Status Header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 bg-surface border border-surface-border rounded-xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-blue-600/15 border border-blue-500/30 text-blue-400">
            <Gauge size={20} />
          </div>
          <div>
            <div className="text-xs text-gray-400">Estimated Latency</div>
            <div className="text-base font-bold font-mono text-emerald-400">{status.latency_ms.toFixed(1)} ms</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-indigo-600/15 border border-indigo-500/30 text-indigo-400">
            <Cpu size={20} />
          </div>
          <div>
            <div className="text-xs text-gray-400">Engine CPU Load</div>
            <div className="text-base font-bold font-mono text-blue-400">{status.cpu_usage_pct.toFixed(1)}%</div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-gray-400">Audio System</div>
            <div className="text-xs font-bold text-gray-200">WASAPI Low-Latency Engine</div>
          </div>
          <Button variant="secondary" size="sm" onClick={refreshDevices}>
            <RefreshCw size={13} /> Refresh Devices
          </Button>
        </div>
      </div>

      {/* Hardware Device Selection */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Microphone Input */}
        <div className="p-4 bg-surface border border-blue-500/40 rounded-xl flex flex-col gap-3 shadow-glow-accent">
          <div className="flex items-center gap-2 pb-2 border-b border-surface-border">
            <Mic size={16} className="text-blue-400" />
            <h4 className="text-xs font-bold text-gray-100">1. Physical Microphone (Live Input)</h4>
          </div>

          <select
            value={selectedMicDeviceId}
            onChange={(e) => {
              selectMicrophone(e.target.value);
              selectInputDevice(e.target.value);
            }}
            className="w-full p-2 bg-background-secondary border border-surface-border rounded-lg text-xs text-gray-200 focus:outline-none focus:border-blue-500"
          >
            {availableMics.length > 0 ? (
              availableMics.map(m => (
                <option key={m.deviceId} value={m.deviceId}>
                  {m.label || `Microphone (${m.deviceId.slice(0, 10)}...)`}
                </option>
              ))
            ) : (
              <option value="default">{activeMicLabel}</option>
            )}
          </select>

          <p className="text-[11px] text-gray-400 leading-relaxed">
            Select any connected hardware microphone to process with live voice effects and low latency.
          </p>
        </div>

        {/* 2. Monitor Output (Headphones) */}
        <div className="p-4 bg-surface border border-surface-border rounded-xl flex flex-col gap-3">
          <div className="flex items-center gap-2 pb-2 border-b border-surface-border">
            <Volume2 size={16} className="text-indigo-400" />
            <h4 className="text-xs font-bold text-gray-100">2. Local Monitor (Headphones)</h4>
          </div>

          <select
            value={selectedOutputId || ''}
            onChange={(e) => selectOutputDevice(e.target.value)}
            className="w-full p-2 bg-background-secondary border border-surface-border rounded-lg text-xs text-gray-200 focus:outline-none focus:border-blue-500"
          >
            {outputDevices.map(d => (
              <option key={d.id} value={d.id}>
                {d.name} {d.is_default ? '(Default)' : ''}
              </option>
            ))}
          </select>

          <p className="text-[11px] text-gray-400 leading-relaxed">
            Your physical headphones or desktop speakers for direct vocal & music monitoring.
          </p>
        </div>

        {/* 3. Virtual Microphone Endpoint */}
        <div className="p-4 bg-surface border border-emerald-500/40 rounded-xl flex flex-col gap-3 shadow-glow-emerald">
          <div className="flex items-center gap-2 pb-2 border-b border-surface-border">
            <Radio size={16} className="text-emerald-400" />
            <h4 className="text-xs font-bold text-gray-100">3. Virtual Mic Endpoint</h4>
          </div>

          <select
            value={selectedVirtualId || ''}
            onChange={(e) => selectVirtualDevice(e.target.value)}
            className="w-full p-2 bg-background-secondary border border-surface-border rounded-lg text-xs text-gray-200 focus:outline-none focus:border-blue-500"
          >
            {outputDevices.map(d => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <p className="text-[11px] text-gray-400 leading-relaxed">
            Feed processed voice into games & Discord by selecting this device in your game settings.
          </p>
        </div>
      </div>

      {/* Latency & Buffer Configuration */}
      <div className="p-4 bg-surface border border-surface-border rounded-xl flex flex-col gap-3">
        <h4 className="text-xs font-bold text-gray-100 uppercase tracking-wider">Audio Engine Buffer & Sample Rate</h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Buffer Size */}
          <div>
            <label className="block text-gray-300 font-medium mb-1.5">
              Buffer Size (Samples) — Lower = Less Latency, Higher = More Stability
            </label>
            <div className="flex items-center gap-2">
              {bufferSizes.map(bs => (
                <button
                  key={bs}
                  onClick={() => setBufferSize(bs)}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-all ${
                    status.buffer_size === bs
                      ? 'bg-blue-600 border-blue-500 text-white shadow-sm'
                      : 'bg-background-secondary border-surface-border text-gray-300 hover:bg-surface-hover'
                  }`}
                >
                  {bs}
                </button>
              ))}
            </div>
          </div>

          {/* Sample Rate */}
          <div>
            <label className="block text-gray-300 font-medium mb-1.5">
              Target Sample Rate (48 kHz Recommended for Gaming & Discord)
            </label>
            <div className="flex items-center gap-2">
              {sampleRates.map(sr => (
                <button
                  key={sr}
                  onClick={() => setSampleRate(sr)}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-all ${
                    status.sample_rate === sr
                      ? 'bg-blue-600 border-blue-500 text-white shadow-sm'
                      : 'bg-background-secondary border-surface-border text-gray-300 hover:bg-surface-hover'
                  }`}
                >
                  {sr / 1000} kHz
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Studio Recorder Modal */}
      <StudioRecorderModal isOpen={isRecorderOpen} onClose={() => setIsRecorderOpen(false)} />
    </div>
  );
};
