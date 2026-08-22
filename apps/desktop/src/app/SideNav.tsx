import React from 'react';
import { LayoutDashboard, Sparkles, Sliders, Volume2, Music, User, Headphones, Settings } from 'lucide-react';

export type NavPage = 'dashboard' | 'voice' | 'mixer' | 'soundboard' | 'music' | 'profiles' | 'devices' | 'settings';

interface SideNavProps {
  currentPage: NavPage;
  onSelectPage: (page: NavPage) => void;
}

export const SideNav: React.FC<SideNavProps> = ({ currentPage, onSelectPage }) => {
  const navItems: { id: NavPage; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
    { id: 'voice', label: 'Voice FX', icon: <Sparkles size={17} /> },
    { id: 'mixer', label: 'Audio Mixer', icon: <Sliders size={17} /> },
    { id: 'soundboard', label: 'Soundboard', icon: <Volume2 size={17} /> },
    { id: 'music', label: 'Music Player', icon: <Music size={17} /> },
    { id: 'profiles', label: 'Profiles', icon: <User size={17} /> },
    { id: 'devices', label: 'Audio Devices', icon: <Headphones size={17} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={17} /> },
  ];

  return (
    <nav className="w-52 bg-background-secondary border-r border-surface-border p-3 flex flex-col justify-between select-none shrink-0">
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-mono uppercase tracking-wider text-gray-400 px-3 py-1 font-bold">
          Navigation
        </span>
        {navItems.map(item => {
          const isActive = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectPage(item.id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 text-left ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md font-bold'
                  : 'text-gray-300 hover:bg-surface hover:text-white'
              }`}
            >
              <span className={isActive ? 'text-white' : 'text-gray-400'}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Footer Version Info */}
      <div className="pt-3 border-t border-surface-border/60 px-3 flex flex-col gap-0.5 text-[10px] text-gray-400 font-mono">
        <div className="flex items-center justify-between">
          <span>VoiceLab Engine</span>
          <span className="text-emerald-400 font-bold">v1.0.0</span>
        </div>
        <span>x86_64 WASAPI Pro</span>
      </div>
    </nav>
  );
};
