import React, { useState } from 'react';
import { Gamepad2, Radio, Sparkles, User, Copy, Download, Upload, Trash2, Plus, Check } from 'lucide-react';
import { useProfileStore } from '../../stores/profileStore';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export const ProfileManager: React.FC = () => {
  const {
    profiles,
    activeProfileId,
    selectProfile,
    deleteProfile,
    duplicateProfile,
    exportProfile,
    importProfile,
    createProfile,
  } = useProfileStore();

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newIcon, setNewIcon] = useState('Gamepad2');

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportData, setExportData] = useState('');
  const [importJson, setImportJson] = useState('');
  const [copied, setCopied] = useState(false);

  const getProfileIcon = (iconName: string) => {
    switch (iconName) {
      case 'Gamepad2': return <Gamepad2 size={18} />;
      case 'Radio': return <Radio size={18} />;
      case 'Sparkles': return <Sparkles size={18} />;
      default: return <User size={18} />;
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName) return;
    createProfile(newName, newDesc, newIcon);
    setNewName('');
    setNewDesc('');
    setIsNewModalOpen(false);
  };

  const handleExport = (id: string) => {
    const data = exportProfile(id);
    setExportData(data);
    setIsExportModalOpen(true);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(exportData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col gap-4 select-none">
      {/* Header Actions */}
      <div className="flex items-center justify-between p-3.5 bg-surface border border-surface-border rounded-xl">
        <div>
          <h3 className="text-sm font-bold text-gray-100">Audio Profiles & Presets</h3>
          <p className="text-xs text-gray-400">Save and instantly switch entire DSP chains, mixer routing, and device settings</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => setIsNewModalOpen(true)}>
            <Plus size={14} /> New Profile
          </Button>
        </div>
      </div>

      {/* Profiles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {profiles.map(profile => {
          const isActive = profile.id === activeProfileId;
          return (
            <div
              key={profile.id}
              onClick={() => selectProfile(profile.id)}
              className={`p-4 rounded-xl border flex flex-col justify-between gap-4 cursor-pointer transition-all duration-150 relative ${
                isActive
                  ? 'bg-gradient-to-b from-blue-900/40 to-surface border-blue-500 ring-1 ring-blue-500 shadow-glow-accent'
                  : 'bg-surface hover:bg-surface-hover border-surface-border'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className={`p-2 rounded-lg ${isActive ? 'bg-blue-600 text-white' : 'bg-background-secondary text-blue-400'}`}>
                    {getProfileIcon(profile.icon)}
                  </div>
                  {isActive && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-500/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Check size={10} /> Active
                    </span>
                  )}
                </div>

                <h4 className="text-sm font-bold text-gray-100 truncate">{profile.name}</h4>
                <p className="text-xs text-gray-400 line-clamp-2 mt-1 leading-relaxed">{profile.description}</p>
              </div>

              {/* Profile Card Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-surface-border/60 text-xs">
                <span className="font-mono text-[10px] text-gray-500">{profile.sample_rate / 1000}kHz / {profile.buffer_size}smp</span>
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <Button size="sm" variant="ghost" className="p-1 h-7 w-7 text-gray-400 hover:text-white" onClick={() => duplicateProfile(profile.id)} title="Duplicate">
                    <Copy size={13} />
                  </Button>
                  <Button size="sm" variant="ghost" className="p-1 h-7 w-7 text-gray-400 hover:text-white" onClick={() => handleExport(profile.id)} title="Export JSON">
                    <Download size={13} />
                  </Button>
                  {profiles.length > 1 && (
                    <Button size="sm" variant="ghost" className="p-1 h-7 w-7 text-gray-400 hover:text-red-400" onClick={() => deleteProfile(profile.id)} title="Delete">
                      <Trash2 size={13} />
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* New Profile Modal */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Create New Profile"
        subtitle="Snapshot current audio settings into a new profile"
      >
        <form onSubmit={handleCreateSubmit} className="flex flex-col gap-3 text-xs">
          <div>
            <label className="block text-gray-300 font-medium mb-1">Profile Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Competitive Esports Voice"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 bg-background-secondary border border-surface-border rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-gray-300 font-medium mb-1">Description</label>
            <textarea
              rows={3}
              placeholder="Custom vocal routing for competitive gaming tournaments"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full px-3 py-2 bg-background-secondary border border-surface-border rounded-lg text-gray-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-surface-border">
            <Button variant="ghost" onClick={() => setIsNewModalOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit">Save Profile</Button>
          </div>
        </form>
      </Modal>

      {/* Export Profile Modal */}
      <Modal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        title="Export Profile JSON"
        subtitle="Versioned profile configuration for backup and sharing"
      >
        <div className="flex flex-col gap-3">
          <textarea
            readOnly
            rows={8}
            value={exportData}
            className="w-full p-2.5 bg-gray-950 font-mono text-[11px] text-emerald-400 border border-surface-border rounded-lg select-all"
          />
          <div className="flex justify-end gap-2">
            <Button variant="primary" onClick={handleCopy}>
              {copied ? 'Copied to Clipboard!' : 'Copy JSON'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
