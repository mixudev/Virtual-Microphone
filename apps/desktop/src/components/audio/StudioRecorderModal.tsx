import React from 'react';
import { Circle, Square, Play, Pause, Download, Trash2, Mic, Volume2, Radio, CheckCircle2 } from 'lucide-react';
import { useRecordStore } from '../../stores/recordStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

interface StudioRecorderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StudioRecorderModal: React.FC<StudioRecorderModalProps> = ({ isOpen, onClose }) => {
  const {
    isRecording,
    recordingDuration,
    isMonitoring,
    activeMicLabel,
    availableMics,
    selectedMicDeviceId,
    recordedTakes,
    currentPlayingId,
    startRecording,
    stopRecording,
    toggleMonitoring,
    playTestTone,
    selectMicrophone,
    deleteTake,
    playTake,
  } = useRecordStore();

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleDownload = (take: { name: string; blob: Blob }) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(take.blob);
    a.download = `${take.name.replace(/[^a-z0-9]/gi, '_')}.webm`;
    a.click();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Live Studio Recorder & Output Tester" maxWidth="max-w-2xl">
      <div className="flex flex-col gap-5 text-gray-200 select-none">
        {/* Top Control Bar: Live Recording Deck */}
        <div className="p-4 bg-background-secondary border border-surface-border rounded-xl flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={`p-2 rounded-lg ${isRecording ? 'bg-red-500/20 text-red-400 animate-pulse' : 'bg-blue-600/15 text-blue-400'}`}>
                <Radio size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-gray-100">Live Voice Take Deck</h4>
                <p className="text-[11px] text-gray-400">Record processed microphone audio in 48kHz HD</p>
              </div>
            </div>

            {/* Timer Counter */}
            <div className="font-mono text-xl font-black px-3 py-1 rounded-lg bg-surface border border-surface-border text-emerald-400">
              {formatTime(recordingDuration)}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Record / Stop Toggle */}
            {!isRecording ? (
              <Button variant="danger" onClick={startRecording} className="flex items-center justify-center gap-2 py-2.5">
                <Circle size={14} className="fill-current text-white animate-pulse" />
                <span>Start Live REC</span>
              </Button>
            ) : (
              <Button variant="secondary" onClick={stopRecording} className="flex items-center justify-center gap-2 py-2.5 bg-red-600 text-white border-red-500 hover:bg-red-700 animate-pulse">
                <Square size={14} className="fill-current" />
                <span>Stop Recording</span>
              </Button>
            )}

            {/* Hear Myself Loopback Toggle */}
            <Button
              variant={isMonitoring ? 'primary' : 'secondary'}
              onClick={toggleMonitoring}
              className={`flex items-center justify-center gap-2 py-2.5 ${isMonitoring ? 'shadow-glow-accent' : ''}`}
            >
              <Mic size={14} />
              <span>{isMonitoring ? 'Hear Myself: ON' : 'Hear Myself: OFF'}</span>
            </Button>

            {/* Output Speaker Test Tone */}
            <Button variant="secondary" onClick={playTestTone} className="flex items-center justify-center gap-2 py-2.5">
              <Volume2 size={14} className="text-indigo-400" />
              <span>Test Speaker Tone</span>
            </Button>
          </div>

          {/* Mic Selection Quick Picker */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-surface-border text-xs">
            <label className="text-[11px] text-gray-400 font-medium">Selected Physical Input Microphone:</label>
            <select
              value={selectedMicDeviceId}
              onChange={(e) => selectMicrophone(e.target.value)}
              className="p-2 bg-surface border border-surface-border rounded-lg text-xs text-gray-200 focus:outline-none focus:border-blue-500"
            >
              {availableMics.length > 0 ? (
                availableMics.map((m) => (
                  <option key={m.deviceId} value={m.deviceId}>
                    {m.label || `Microphone (${m.deviceId.slice(0, 8)}...)`}
                  </option>
                ))
              ) : (
                <option value="default">{activeMicLabel}</option>
              )}
            </select>
          </div>
        </div>

        {/* Recorded Takes History */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider">
              Recorded Studio Takes ({recordedTakes.length})
            </h4>
            <span className="text-[11px] text-gray-500">Audio saved in memory ready for download</span>
          </div>

          {recordedTakes.length === 0 ? (
            <div className="p-8 border border-dashed border-surface-border rounded-xl text-center flex flex-col items-center justify-center gap-2 text-gray-400">
              <Radio size={28} className="text-gray-600" />
              <p className="text-xs">No takes recorded yet. Click &quot;Start Live REC&quot; above to record your voice!</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1">
              {recordedTakes.map((take) => (
                <div
                  key={take.id}
                  className="p-3 bg-surface border border-surface-border hover:border-blue-500/40 rounded-xl flex items-center justify-between transition-all"
                >
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => playTake(take.id)}
                      className={`p-2 rounded-lg border transition-all ${
                        currentPlayingId === take.id
                          ? 'bg-emerald-500 text-white border-emerald-400 shadow-glow-emerald animate-pulse'
                          : 'bg-background-secondary border-surface-border text-gray-300 hover:text-white hover:border-blue-500'
                      }`}
                    >
                      {currentPlayingId === take.id ? <Pause size={14} /> : <Play size={14} />}
                    </button>

                    <div>
                      <div className="text-xs font-bold text-gray-200">{take.name}</div>
                      <div className="text-[10px] text-gray-400 font-mono">
                        Duration: {take.durationSec}s • {take.timestamp}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => handleDownload(take)} title="Download Audio File">
                      <Download size={13} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => deleteTake(take.id)} className="text-red-400 hover:bg-red-500/10">
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
