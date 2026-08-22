import React, { useState, useEffect } from 'react';
import { TopBar } from './TopBar';
import { SideNav, NavPage } from './SideNav';
import { StatusBar } from './StatusBar';
import { Dashboard } from './Dashboard';
import { EffectChain } from '../components/voice/EffectChain';
import { VoicePresetGrid } from '../components/voice/VoicePresetGrid';
import { MixerSection } from '../components/mixer/MixerSection';
import { SoundboardGrid } from '../components/soundboard/SoundboardGrid';
import { MusicPlayer } from '../components/music/MusicPlayer';
import { ProfileManager } from '../components/profiles/ProfileManager';
import { DeviceSelector } from '../components/devices/DeviceSelector';
import { GeneralSettings } from '../components/settings/GeneralSettings';
import { OnboardingWizard } from './OnboardingWizard';
import { useAudioStore } from '../stores/audioStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useSoundboardStore } from '../stores/soundboardStore';
import { useRecordStore } from '../stores/recordStore';
import { webAudio } from '../services/webAudioEngine';

export const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<NavPage>('dashboard');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const { init, status, setMute } = useAudioStore();
  const { onboardingCompleted } = useSettingsStore();
  const { playSound } = useSoundboardStore();
  const { isRecording, startRecording, stopRecording } = useRecordStore();

  useEffect(() => {
    init();
    if (!onboardingCompleted) {
      setShowOnboarding(true);
    }

    // Global Keybindings for Soundboard & Mic Controls
    const handleKeyDown = (e: KeyboardEvent) => {
      // Hotkeys F1 to F8 for instant Soundboard triggers
      const hotkeyMap: Record<string, string> = {
        F1: 'sb-1',
        F2: 'sb-2',
        F3: 'sb-3',
        F4: 'sb-4',
        F5: 'sb-5',
        F6: 'sb-6',
        F7: 'sb-7',
        F8: 'sb-8',
      };

      if (hotkeyMap[e.key]) {
        e.preventDefault();
        playSound(hotkeyMap[e.key]);
      }

      // Ctrl + Shift + M -> Toggle Mic Mute
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setMute(!status.is_muted);
      }

      // Ctrl + Shift + R -> Toggle Live Recording
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        if (isRecording) {
          stopRecording();
        } else {
          startRecording();
        }
      }
    };

    // User gesture handler to resume Web Audio Context
    const handleUserGesture = () => {
      webAudio.init();
      window.removeEventListener('click', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('click', handleUserGesture);
    window.addEventListener('keydown', handleUserGesture);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('click', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
    };
  }, [init, onboardingCompleted, playSound, status.is_muted, setMute, isRecording, startRecording, stopRecording]);

  return (
    <div className="flex flex-col h-screen w-screen bg-background overflow-hidden">
      {/* Onboarding Wizard Overlay */}
      {showOnboarding && (
        <OnboardingWizard onComplete={() => setShowOnboarding(false)} />
      )}

      {/* Top Application Header */}
      <TopBar />

      {/* Main Workspace Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Navigation Sidebar */}
        <SideNav currentPage={currentPage} onSelectPage={setCurrentPage} />

        {/* Content Viewport */}
        <main className="flex-1 overflow-y-auto p-5 bg-background-primary">
          <div className="max-w-6xl mx-auto h-full">
            {currentPage === 'dashboard' && <Dashboard onNavigate={setCurrentPage} />}

            {currentPage === 'voice' && (
              <div className="flex flex-col gap-6">
                <VoicePresetGrid />
                <EffectChain />
              </div>
            )}

            {currentPage === 'mixer' && <MixerSection />}

            {currentPage === 'soundboard' && <SoundboardGrid />}

            {currentPage === 'music' && <MusicPlayer />}

            {currentPage === 'profiles' && <ProfileManager />}

            {currentPage === 'devices' && <DeviceSelector />}

            {currentPage === 'settings' && <GeneralSettings />}
          </div>
        </main>
      </div>

      {/* Persistent Bottom Status & Meters Bar */}
      <StatusBar />
    </div>
  );
};
