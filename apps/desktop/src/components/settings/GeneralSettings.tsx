import React, { useState } from 'react';
import { Settings, Keyboard, Shield, HelpCircle, Activity, Download, Plus, Trash2 } from 'lucide-react';
import { useSettingsStore } from '../../stores/settingsStore';
import { Toggle } from '../common/Toggle';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { DiagnosticsView } from './DiagnosticsView';
import { VirtualMicSetup } from './VirtualMicSetup';
import { TroubleshootingGuide } from './TroubleshootingGuide';

export const GeneralSettings: React.FC = () => {
  const {
    theme,
    startWithWindows,
    startMinimized,
    minimizeToTray,
    closeToTray,
    exclusiveWASAPI,
    hotkeys,
    setTheme,
    setStartWithWindows,
    setStartMinimized,
    setMinimizeToTray,
    setCloseToTray,
    setExclusiveWASAPI,
    addHotkey,
    removeHotkey,
    toggleHotkey,
  } = useSettingsStore();

  const [activeTab, setActiveTab] = useState<'general' | 'hotkeys' | 'virtual' | 'diagnostics' | 'help'>('general');
  const [isAddHkModalOpen, setIsAddHkModalOpen] = useState(false);
  const [newHkKey, setNewHkKey] = useState('');
  const [newHkDesc, setNewHkDesc] = useState('');

  return (
    <div className="flex flex-col md:flex-row gap-4 h-full select-none">
      {/* Settings Navigation Sidebar */}
      <div className="w-full md:w-48 bg-surface border border-surface-border rounded-xl p-2 flex flex-col gap-1 shrink-0">
        <button
          onClick={() => setActiveTab('general')}
          className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 text-left transition-colors ${
            activeTab === 'general' ? 'bg-blue-600 text-white font-semibold' : 'text-gray-300 hover:bg-surface-hover'
          }`}
        >
          <Settings size={14} /> General & System
        </button>

        <button
          onClick={() => setActiveTab('hotkeys')}
          className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 text-left transition-colors ${
            activeTab === 'hotkeys' ? 'bg-blue-600 text-white font-semibold' : 'text-gray-300 hover:bg-surface-hover'
          }`}
        >
          <Keyboard size={14} /> Global Hotkeys
        </button>

        <button
          onClick={() => setActiveTab('virtual')}
          className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 text-left transition-colors ${
            activeTab === 'virtual' ? 'bg-blue-600 text-white font-semibold' : 'text-gray-300 hover:bg-surface-hover'
          }`}
        >
          <Shield size={14} /> Virtual Mic Driver
        </button>

        <button
          onClick={() => setActiveTab('diagnostics')}
          className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 text-left transition-colors ${
            activeTab === 'diagnostics' ? 'bg-blue-600 text-white font-semibold' : 'text-gray-300 hover:bg-surface-hover'
          }`}
        >
          <Activity size={14} /> Diagnostics & DSP
        </button>

        <button
          onClick={() => setActiveTab('help')}
          className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 text-left transition-colors ${
            activeTab === 'help' ? 'bg-blue-600 text-white font-semibold' : 'text-gray-300 hover:bg-surface-hover'
          }`}
        >
          <HelpCircle size={14} /> Troubleshooting
        </button>
      </div>

      {/* Settings Content Area */}
      <div className="flex-1 bg-surface border border-surface-border rounded-xl p-4 overflow-y-auto max-h-[560px]">
        {activeTab === 'general' && (
          <div className="flex flex-col gap-4 text-xs">
            <h3 className="text-sm font-bold text-gray-100 pb-2 border-b border-surface-border">Application Behavior</h3>

            <div className="flex items-center justify-between py-2 border-b border-surface-border/60">
              <div>
                <div className="font-semibold text-gray-200">Start with Windows</div>
                <div className="text-gray-400 text-[11px]">Automatically launch VoiceLab in background when Windows boots</div>
              </div>
              <Toggle checked={startWithWindows} onChange={setStartWithWindows} />
            </div>

            <div className="flex items-center justify-between py-2 border-b border-surface-border/60">
              <div>
                <div className="font-semibold text-gray-200">Start Minimized to System Tray</div>
                <div className="text-gray-400 text-[11px]">Keep window hidden on startup</div>
              </div>
              <Toggle checked={startMinimized} onChange={setStartMinimized} />
            </div>

            <div className="flex items-center justify-between py-2 border-b border-surface-border/60">
              <div>
                <div className="font-semibold text-gray-200">Minimize to System Tray</div>
                <div className="text-gray-400 text-[11px]">Clicking minimize sends application to the Windows taskbar notification area</div>
              </div>
              <Toggle checked={minimizeToTray} onChange={setMinimizeToTray} />
            </div>

            <div className="flex items-center justify-between py-2 border-b border-surface-border/60">
              <div>
                <div className="font-semibold text-gray-200">Close Button Minimizes to Tray</div>
                <div className="text-gray-400 text-[11px]">Prevent accidental audio cutoff when closing window</div>
              </div>
              <Toggle checked={closeToTray} onChange={setCloseToTray} />
            </div>

            <div className="flex items-center justify-between py-2 border-b border-surface-border/60">
              <div>
                <div className="font-semibold text-gray-200">WASAPI Exclusive Mode (Pro)</div>
                <div className="text-gray-400 text-[11px]">Bypasses all Windows OS audio mixing for absolute minimum latency (1-2 ms)</div>
              </div>
              <Toggle checked={exclusiveWASAPI} onChange={setExclusiveWASAPI} />
            </div>
          </div>
        )}

        {activeTab === 'hotkeys' && (
          <div className="flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-surface-border">
              <div>
                <h3 className="text-sm font-bold text-gray-100">Global Windows Hotkeys</h3>
                <p className="text-gray-400 text-[11px]">Trigger soundboard effects, mute microphone, or bypass DSP while in-game</p>
              </div>
              <Button size="sm" variant="primary" onClick={() => setIsAddHkModalOpen(true)}>
                <Plus size={13} /> Add Shortcut
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              {hotkeys.map(hk => (
                <div key={hk.id} className="p-3 bg-background-secondary border border-surface-border rounded-lg flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 bg-surface border border-surface-border rounded text-yellow-400 shadow-sm">
                      {hk.key_combination}
                    </span>
                    <div>
                      <div className="font-semibold text-gray-200">{hk.description}</div>
                      <div className="text-[10px] text-gray-400 font-mono capitalize">{hk.action_type.replace('_', ' ')}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Toggle size="sm" checked={hk.enabled} onChange={() => toggleHotkey(hk.id)} />
                    <Button size="sm" variant="ghost" onClick={() => removeHotkey(hk.id)} className="p-1 h-6 w-6 text-gray-500 hover:text-red-400">
                      <Trash2 size={12} />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'virtual' && <VirtualMicSetup />}
        {activeTab === 'diagnostics' && <DiagnosticsView />}
        {activeTab === 'help' && <TroubleshootingGuide />}
      </div>
    </div>
  );
};
