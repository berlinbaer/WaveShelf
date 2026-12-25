import React from 'react';
import {
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SoundFile } from '../types/library';
import { formatDurationLong, formatSampleRate } from '../utils/audioParser';
import { WaveformCanvas } from './WaveformCanvas';

interface TransportBarProps {
  activeFile: SoundFile | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  loop: boolean;
  autoPlayOnSelect: boolean;
  startAt20Percent: boolean;
  isDark: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekRatio: (ratio: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleLoop: () => void;
  onToggleAutoPlay: () => void;
  onToggleStartAt20Percent: () => void;
}

export function TransportBar({
  activeFile,
  isPlaying,
  currentTime,
  duration,
  volume,
  loop,
  autoPlayOnSelect,
  startAt20Percent,
  isDark,
  onTogglePlay,
  onPrev,
  onNext,
  onSeekRatio,
  onVolumeChange,
  onToggleLoop,
  onToggleAutoPlay,
  onToggleStartAt20Percent,
}: TransportBarProps) {
  const effectiveDuration = duration > 0 ? duration : activeFile?.duration ?? 0;
  const progress = effectiveDuration > 0 ? currentTime / effectiveDuration : 0;

  return (
    <footer
      aria-label="Audio playback controls"
      className="h-16 shrink-0 bg-[#F9FAFB] dark:bg-[#13171F] border-t border-[#DCE1E8] dark:border-[#242B37] px-3 sm:px-4 flex items-center gap-3 sm:gap-5"
    >
      {/* Track info */}
      <div className="w-[150px] sm:w-[210px] shrink-0 min-w-0">
        {activeFile ? (
          <>
            <div className="text-[13px] font-medium text-[#14171F] dark:text-[#E6E9EF] truncate">
              {activeFile.name}
            </div>
            <div className="text-[11px] font-mono text-[#64748B] dark:text-[#8E99AB] truncate">
              {activeFile.extension}
              {activeFile.sampleRate > 0 ? ` · ${formatSampleRate(activeFile.sampleRate)}` : ''}
              {activeFile.duration > 0 ? ` · ${activeFile.channels === 1 ? 'Mono' : 'Stereo'}` : ''}
            </div>
          </>
        ) : (
          <div className="text-[12.5px] text-[#64748B] dark:text-[#8E99AB]">
            Select a sound to play
          </div>
        )}
      </div>

      {/* Transport buttons */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous sound"
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#E4E9F0] dark:hover:bg-[#232A36] text-[#334155] dark:text-[#CBD5E1] transition-colors"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!activeFile}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="w-9 h-9 flex items-center justify-center rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] hover:bg-[#0058A6] dark:hover:bg-[#6AD0FF] disabled:opacity-40 transition-colors"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          aria-label="Next sound"
          className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#E4E9F0] dark:hover:bg-[#232A36] text-[#334155] dark:text-[#CBD5E1] transition-colors"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Waveform scrubber */}
      <div className="flex-1 min-w-0 hidden sm:flex items-center gap-3">
        <span className="text-[11.5px] font-mono tabular-nums text-[#5B6574] dark:text-[#94A3B8] w-14 text-right shrink-0">
          {formatDurationLong(currentTime)}
        </span>
        <div className="flex-1 min-w-[120px]">
          <WaveformCanvas
            peaks={activeFile?.peaks ?? Array.from({ length: 64 }, () => 0.08)}
            progress={progress}
            height={36}
            interactive={Boolean(activeFile)}
            isDark={isDark}
            onSeek={onSeekRatio}
            ariaLabel="Playback position"
          />
        </div>
        <span className="text-[11.5px] font-mono tabular-nums text-[#5B6574] dark:text-[#94A3B8] w-14 shrink-0">
          {formatDurationLong(effectiveDuration)}
        </span>
      </div>

      {/* Right options: loop, auto-play, volume */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto sm:ml-0">
        <button
          type="button"
          onClick={onToggleLoop}
          aria-label={loop ? 'Disable loop' : 'Enable loop'}
          title="Loop playback"
          className={`w-8 h-8 flex items-center justify-center rounded border transition-colors ${
            loop
              ? 'border-[#0067C0] dark:border-[#4CC2FF] bg-[#E3EEF8] dark:bg-[#1D3247] text-[#0067C0] dark:text-[#4CC2FF]'
              : 'border-transparent text-[#5B6574] dark:text-[#94A3B8] hover:bg-[#E4E9F0] dark:hover:bg-[#232A36]'
          }`}
        >
          <Repeat className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleAutoPlay}
          aria-pressed={autoPlayOnSelect}
          title="Automatically play sounds when selected"
          className={`hidden md:inline-flex h-8 px-2.5 items-center rounded border text-[12px] transition-colors whitespace-nowrap ${
            autoPlayOnSelect
              ? 'border-[#0067C0]/50 dark:border-[#4CC2FF]/50 bg-[#E3EEF8] dark:bg-[#1D3247] text-[#004A8C] dark:text-[#7CD0FF] font-medium'
              : 'border-[#D4DAE3] dark:border-[#2C3544] text-[#5B6574] dark:text-[#94A3B8] hover:bg-[#ECEFF3] dark:hover:bg-[#1E242E]'
          }`}
        >
          Auto-play
        </button>

        <button
          type="button"
          onClick={onToggleStartAt20Percent}
          aria-pressed={startAt20Percent}
          title="Start track playback at 20% of the track"
          className={`hidden md:inline-flex h-8 px-2.5 items-center rounded border text-[12px] font-mono tabular-nums transition-colors whitespace-nowrap ${
            startAt20Percent
              ? 'border-[#0067C0]/50 dark:border-[#4CC2FF]/50 bg-[#E3EEF8] dark:bg-[#1D3247] text-[#004A8C] dark:text-[#7CD0FF] font-medium'
              : 'border-[#D4DAE3] dark:border-[#2C3544] text-[#5B6574] dark:text-[#94A3B8] hover:bg-[#ECEFF3] dark:hover:bg-[#1E242E]'
          }`}
        >
          20%
        </button>

        <div className="hidden md:flex items-center gap-1.5 pl-1">
          <button
            type="button"
            aria-label={volume === 0 ? 'Unmute' : 'Mute'}
            onClick={() => onVolumeChange(volume === 0 ? 0.8 : 0)}
            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#E4E9F0] dark:hover:bg-[#232A36] text-[#475569] dark:text-[#CBD5E1]"
          >
            {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Playback volume"
            className="w-20 accent-[#0067C0] dark:accent-[#4CC2FF] cursor-pointer"
          />
        </div>
      </div>
    </footer>
  );
}
