import React from 'react';
import { Play, Pause, SkipBack, SkipForward, Square, Repeat, Shuffle, Volume2, Music, Upload, Trash2 } from 'lucide-react';
import { useMusicStore } from '../../stores/musicStore';
import { Slider } from '../common/Slider';
import { Button } from '../common/Button';

export const MusicPlayer: React.FC = () => {
  const {
    playlist,
    currentTrackIndex,
    isPlaying,
    volume,
    isLooping,
    isShuffle,
    currentTime,
    duration,
    play,
    pause,
    stop,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleLoop,
    toggleShuffle,
    selectTrack,
    removeTrack,
  } = useMusicStore();

  const currentTrack = playlist[currentTrackIndex];

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="flex flex-col gap-4 select-none">
      {/* Active Track Player Deck */}
      <div className="p-5 bg-gradient-to-r from-surface via-background-secondary to-surface border border-surface-border rounded-2xl shadow-xl flex flex-col md:flex-row items-center gap-6">
        {/* Track Artwork / Vinyl Icon */}
        <div className="relative w-24 h-24 rounded-xl bg-gradient-to-tr from-blue-900 to-indigo-700 flex items-center justify-center shadow-lg shrink-0 overflow-hidden border border-blue-500/30">
          <Music size={40} className={`text-white ${isPlaying ? 'animate-bounce' : ''}`} />
          {isPlaying && (
            <div className="absolute inset-0 bg-blue-500/20 animate-pulse pointer-events-none" />
          )}
        </div>

        {/* Track Info & Transport */}
        <div className="flex-1 flex flex-col gap-3 w-full">
          <div>
            <span className="text-[10px] font-mono uppercase text-blue-400 font-bold">Now Playing</span>
            <h3 className="text-lg font-bold text-gray-100 truncate">
              {currentTrack?.title || 'No Track Selected'}
            </h3>
            <p className="text-xs text-gray-400 truncate">
              {currentTrack?.artist || 'VoiceLab Audio Player'}
            </p>
          </div>

          {/* Progress Seek Bar */}
          <div className="flex items-center gap-3 w-full">
            <span className="font-mono text-[10px] text-gray-400 w-9 text-right">{formatTime(currentTime)}</span>
            <div className="flex-1">
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => seek(parseFloat(e.target.value))}
                className="w-full cursor-pointer"
              />
            </div>
            <span className="font-mono text-[10px] text-gray-400 w-9">{formatTime(duration)}</span>
          </div>

          {/* Transport Controls & Volume */}
          <div className="flex items-center justify-between">
            {/* Playback Controls */}
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                active={isShuffle}
                onClick={toggleShuffle}
                className="rounded-full w-8 h-8 p-0"
              >
                <Shuffle size={14} />
              </Button>

              <Button size="sm" variant="secondary" onClick={prevTrack} className="rounded-full w-8 h-8 p-0">
                <SkipBack size={14} />
              </Button>

              <Button
                variant="primary"
                onClick={isPlaying ? pause : play}
                className="rounded-full w-10 h-10 p-0 bg-blue-600 hover:bg-blue-500 text-white shadow-lg"
              >
                {isPlaying ? <Pause size={18} /> : <Play size={18} className="translate-x-0.5" />}
              </Button>

              <Button size="sm" variant="secondary" onClick={nextTrack} className="rounded-full w-8 h-8 p-0">
                <SkipForward size={14} />
              </Button>

              <Button
                size="sm"
                variant="ghost"
                active={isLooping}
                onClick={toggleLoop}
                className="rounded-full w-8 h-8 p-0"
              >
                <Repeat size={14} />
              </Button>
            </div>

            {/* Track Player Volume */}
            <div className="w-36">
              <Slider
                label="Music Level"
                value={volume * 100}
                min={0}
                max={100}
                step={1}
                unit="%"
                onChange={(v) => setVolume(v / 100)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Playlist Tracks List */}
      <div className="bg-surface border border-surface-border rounded-xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between pb-2 border-b border-surface-border">
          <h4 className="text-xs font-bold text-gray-200 uppercase tracking-wider">Music Playlist ({playlist.length})</h4>
          <Button size="sm" variant="outline" className="text-xs h-7 gap-1">
            <Upload size={12} /> Import Audio File
          </Button>
        </div>

        <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto pr-1">
          {playlist.map((track, idx) => {
            const isCurrent = idx === currentTrackIndex;
            return (
              <div
                key={track.id}
                onClick={() => selectTrack(idx)}
                className={`p-2.5 rounded-lg border flex items-center justify-between cursor-pointer transition-colors ${
                  isCurrent
                    ? 'bg-blue-600/15 border-blue-500/50 text-blue-300'
                    : 'bg-background-secondary border-surface-border text-gray-300 hover:bg-surface-hover'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-mono font-semibold ${
                    isCurrent ? 'bg-blue-600 text-white' : 'bg-surface text-gray-400'
                  }`}>
                    {isCurrent && isPlaying ? <Volume2 size={12} className="animate-pulse" /> : idx + 1}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-gray-100">{track.title}</div>
                    <div className="text-[10px] text-gray-400">{track.artist}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-gray-400">{formatTime(track.duration_sec)}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeTrack(track.id);
                    }}
                    className="p-1 h-6 w-6 text-gray-500 hover:text-red-400"
                  >
                    <Trash2 size={12} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
