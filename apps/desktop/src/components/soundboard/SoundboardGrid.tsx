import React, { useState } from 'react';
import { Search, Plus, StopCircle, Volume2, FolderPlus } from 'lucide-react';
import { useSoundboardStore } from '../../stores/soundboardStore';
import { SoundCard } from './SoundCard';
import { Button } from '../common/Button';
import { Slider } from '../common/Slider';
import { Modal } from '../common/Modal';

export const SoundboardGrid: React.FC = () => {
  const {
    sounds,
    categories,
    activeCategory,
    searchQuery,
    volume,
    setActiveCategory,
    setSearchQuery,
    setVolume,
    stopAllSounds,
    addSound,
  } = useSoundboardStore();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newSoundName, setNewSoundName] = useState('');
  const [newSoundCategory, setNewSoundCategory] = useState('Gaming');
  const [newSoundHotkey, setNewSoundHotkey] = useState('F9');
  const [newSoundColor, setNewSoundColor] = useState('#3b82f6');

  const filteredSounds = sounds.filter(sound => {
    const matchesCat = activeCategory === 'All' || sound.category === activeCategory;
    const matchesSearch = sound.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (sound.hotkey && sound.hotkey.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSoundName) return;
    addSound({
      name: newSoundName,
      file_path: `sfx/${newSoundName.toLowerCase().replace(/\s+/g, '_')}.wav`,
      category: newSoundCategory,
      icon: 'Volume2',
      color: newSoundColor,
      hotkey: newSoundHotkey || null,
      volume: 0.8,
      pan: 0,
      loop: false,
      fade_in_ms: 0,
      fade_out_ms: 50,
      duration_sec: 2.5,
    });
    setNewSoundName('');
    setIsAddModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-4 select-none">
      {/* Soundboard Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-surface border border-surface-border rounded-xl">
        {/* Search Bar */}
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search sound effects or hotkeys (e.g. F1)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-background-secondary border border-surface-border rounded-lg text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* Global Soundboard Volume & Actions */}
        <div className="flex items-center gap-3">
          <div className="w-36">
            <Slider
              label="SFX Master"
              value={volume * 100}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={(v) => setVolume(v / 100)}
            />
          </div>

          <Button
            variant="danger"
            size="sm"
            onClick={stopAllSounds}
            className="h-8 text-xs font-bold"
          >
            <StopCircle size={14} /> STOP ALL
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            className="h-8 text-xs"
          >
            <Plus size={14} /> Add Sound
          </Button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all shrink-0 ${
              activeCategory === cat
                ? 'bg-blue-600 text-white shadow-sm font-semibold'
                : 'bg-surface hover:bg-surface-hover text-gray-300 border border-surface-border'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Soundboard Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {filteredSounds.map(sound => (
          <SoundCard key={sound.id} sound={sound} />
        ))}
      </div>

      {/* Add Sound Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Soundboard Item"
        subtitle="Import an audio clip and bind a global hotkey"
      >
        <form onSubmit={handleAddSubmit} className="flex flex-col gap-3 text-xs">
          <div>
            <label className="block text-gray-300 font-medium mb-1">Sound Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Headshot Sound"
              value={newSoundName}
              onChange={(e) => setNewSoundName(e.target.value)}
              className="w-full px-3 py-2 bg-background-secondary border border-surface-border rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-gray-300 font-medium mb-1">Category</label>
              <input
                type="text"
                value={newSoundCategory}
                onChange={(e) => setNewSoundCategory(e.target.value)}
                className="w-full px-3 py-2 bg-background-secondary border border-surface-border rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-gray-300 font-medium mb-1">Global Hotkey</label>
              <input
                type="text"
                placeholder="e.g. F9, Ctrl+Alt+1"
                value={newSoundHotkey}
                onChange={(e) => setNewSoundHotkey(e.target.value)}
                className="w-full px-3 py-2 bg-background-secondary border border-surface-border rounded-lg font-mono text-yellow-400 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-gray-300 font-medium mb-1">Accent Color</label>
            <div className="flex gap-2">
              {['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'].map(c => (
                <div
                  key={c}
                  onClick={() => setNewSoundColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    newSoundColor === c ? 'ring-2 ring-white scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-surface-border mt-2">
            <Button variant="ghost" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">Create Soundboard Button</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
