import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  Folder,
  Pause,
  Play,
  Plus,
  Save,
  SkipForward,
  Star,
  X,
} from 'lucide-react';
import { FolderNode, SoundFile, TagItem } from '../types/library';
import {
  formatBytes,
  formatDurationLong,
  formatSampleRate,
  getFolderPathString,
} from '../utils/audioParser';
import { getTagBubbleColor } from '../utils/tagColors';
import { WaveformCanvas } from './WaveformCanvas';

interface InspectorPaneProps {
  width?: number;
  rootDriveLabel: string;
  selectedFiles: SoundFile[];
  folders: FolderNode[];
  foldersById: Map<string, FolderNode>;
  tags: TagItem[];
  playingId: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isDark: boolean;
  onTogglePlay: (file: SoundFile) => void;
  onSeekRatio: (ratio: number) => void;
  onToggleTagOnSelected: (tagId: string) => void;
  onToggleFavoriteTag: (tagId: string) => void;
  onCreateAndApplyTag: (name: string, favorite: boolean) => void;
  onMoveSelectedToFolder: (folderId: string) => void;
  onUpdateSelectedFile: (fileId: string, patch: Partial<SoundFile>) => void;
  onSetRatingForSelected: (rating: number) => void;
  onToggleStarForSelected: () => void;
  onClearSelection: () => void;
  writableSelectedCount: number;
  isWritingTags: boolean;
  onWriteTagsToFiles: () => void;
  dirtyTotalCount: number;
  dirtyReadyCount: number;
  onWriteAllChangedFiles: () => void;
  canSkipTrack: boolean;
  onNextTrack: () => void;
}

export function InspectorPane({
  width = 328,
  rootDriveLabel,
  selectedFiles,
  folders,
  foldersById,
  tags,
  playingId,
  isPlaying,
  currentTime,
  duration,
  isDark,
  onTogglePlay,
  onSeekRatio,
  onToggleTagOnSelected,
  onToggleFavoriteTag,
  onCreateAndApplyTag,
  onMoveSelectedToFolder,
  onUpdateSelectedFile,
  onSetRatingForSelected,
  onToggleStarForSelected,
  onClearSelection,
  writableSelectedCount,
  isWritingTags,
  onWriteTagsToFiles,
  dirtyTotalCount,
  dirtyReadyCount,
  onWriteAllChangedFiles,
  canSkipTrack,
  onNextTrack,
}: InspectorPaneProps) {
  const [newTagName, setNewTagName] = useState('');
  const [pinNewTag, setPinNewTag] = useState(true);
  const [tagSearch, setTagSearch] = useState('');

  const favoriteTags = useMemo(
    () => tags.filter((t) => t.favorite).sort((a, b) => a.name.localeCompare(b.name)),
    [tags]
  );

  const otherTags = useMemo(() => {
    const q = tagSearch.trim().toLowerCase();
    return tags
      .filter((t) => !t.favorite)
      .filter((t) => (!q ? true : t.name.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tags, tagSearch]);

  const sortedFolderOptions = useMemo(() => {
    return folders
      .map((f) => ({
        id: f.id,
        label: getFolderPathString(f.id, foldersById, ' \\ '),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [folders, foldersById]);

  const getTagAssignmentState = (tagId: string): 'all' | 'some' | 'none' => {
    if (selectedFiles.length === 0) return 'none';
    const matches = selectedFiles.filter((f) => f.tagIds.includes(tagId)).length;
    if (matches === selectedFiles.length) return 'all';
    if (matches > 0) return 'some';
    return 'none';
  };

  const handleCreateTag = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    onCreateAndApplyTag(trimmed, pinNewTag);
    setNewTagName('');
  };

  if (selectedFiles.length === 0) {
    return (
      <aside
        style={{ width: `${width}px` }}
        className="hidden lg:flex shrink-0 flex-col bg-[#F9FAFB] dark:bg-[#13171F] border-l border-[#DCE1E8] dark:border-[#242B37] h-full overflow-hidden"
      >
        <div className="flex-1 p-6 flex flex-col justify-center items-center text-center">
          <p className="font-display text-[14px] font-medium text-[#334155] dark:text-[#CBD5E1]">
            No file selected
          </p>
          <p className="text-[12.5px] text-[#64748B] dark:text-[#8E99AB] mt-1.5 leading-relaxed">
            Select one or more sound files to preview waveforms and apply favorite tags. Press 1–9 to toggle pinned tags quickly.
          </p>
        </div>
        {dirtyTotalCount > 0 && (
          <div className="shrink-0 px-4 py-3 border-t border-[#DCE1E8] dark:border-[#242B37] bg-[#F5F7FA] dark:bg-[#11151C] space-y-2">
            <button
              type="button"
              onClick={onWriteAllChangedFiles}
              disabled={isWritingTags || dirtyReadyCount === 0}
              className={`w-full h-9 px-3 rounded border text-[12.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                dirtyReadyCount > 0
                  ? 'border-[#C68A1E] dark:border-[#F0B442] bg-[#FDF6E7] dark:bg-[#2F2513] text-[#8F5E0C] dark:text-[#F6C868] hover:bg-[#F9EBC9] dark:hover:bg-[#3A2E17]'
                  : 'border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#5B6574] dark:text-[#8E99AB]'
              }`}
            >
              <CheckCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isWritingTags
                  ? 'Updating files...'
                  : dirtyReadyCount < dirtyTotalCount && dirtyReadyCount > 0
                    ? `Update changed tags (${dirtyReadyCount} of ${dirtyTotalCount})`
                    : `Update changed tags (${dirtyTotalCount} ${dirtyTotalCount === 1 ? 'file' : 'files'})`}
              </span>
            </button>
            <p className="text-[11px] text-[#64748B] dark:text-[#8E99AB] text-center leading-snug">
              {dirtyReadyCount === 0
                ? 'Relink folder in Edge to write uncommitted changes'
                : dirtyReadyCount < dirtyTotalCount
                  ? `Relink folder in Edge for remaining ${dirtyTotalCount - dirtyReadyCount}`
                  : 'Writes all uncommitted changes directly to disk'}
            </p>
          </div>
        )}
      </aside>
    );
  }

  const isBatch = selectedFiles.length > 1;
  const primaryFile = selectedFiles[0];
  const isThisPlaying = !isBatch && playingId === primaryFile.id && isPlaying;
  const activeDuration = playingId === primaryFile.id && duration > 0 ? duration : primaryFile.duration;
  const progress =
    !isBatch && playingId === primaryFile.id && activeDuration > 0
      ? currentTime / activeDuration
      : 0;

  const commonFolderId = selectedFiles.every((f) => f.folderId === primaryFile.folderId)
    ? primaryFile.folderId
    : '';
  const allStarred = selectedFiles.every((f) => f.starred);
  const sharedRating = selectedFiles.every((f) => f.rating === primaryFile.rating)
    ? primaryFile.rating
    : 0;

  return (
    <aside
      aria-label="Sound tag inspector"
      style={{ width: `${width}px` }}
      className="hidden lg:flex shrink-0 flex-col bg-[#F9FAFB] dark:bg-[#13171F] border-l border-[#DCE1E8] dark:border-[#242B37] h-full overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#DCE1E8] dark:border-[#242B37] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-[14px] font-semibold text-[#14171F] dark:text-[#E6E9EF] truncate">
            {isBatch ? `${selectedFiles.length} files selected` : primaryFile.name}
          </h2>
          <p className="text-[11.5px] font-mono text-[#64748B] dark:text-[#8E99AB] truncate mt-0.5">
            {isBatch
              ? 'Changes apply to all selected'
              : `${primaryFile.extension} · ${formatSampleRate(primaryFile.sampleRate)} · ${primaryFile.bitDepth}-bit · ${primaryFile.channels === 1 ? 'Mono' : 'Stereo'}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          aria-label="Clear selection"
          className="w-7 h-7 flex items-center justify-center rounded text-[#64748B] hover:bg-[#E4E9F0] dark:hover:bg-[#232A36] shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable inspector body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-5">
        {/* Waveform preview (single file) */}
        {!isBatch && (
          <div className="space-y-2">
            <div className="rounded-md bg-white dark:bg-[#0D1117] border border-[#DCE1E8] dark:border-[#242B37] p-2.5">
              <WaveformCanvas
                peaks={primaryFile.peaks}
                progress={progress}
                height={76}
                isDark={isDark}
                onSeek={onSeekRatio}
                ariaLabel={`Waveform for ${primaryFile.name}`}
              />
              <div className="mt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onTogglePlay(primaryFile)}
                  className="h-7 px-3 rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-[#0058A6] dark:hover:bg-[#6AD0FF] transition-colors whitespace-nowrap"
                >
                  {isThisPlaying ? (
                    <>
                      <Pause className="w-3 h-3 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <span className="text-[11.5px] font-mono tabular-nums text-[#5B6574] dark:text-[#94A3B8]">
                  {formatDurationLong(playingId === primaryFile.id ? currentTime : 0)} / {formatDurationLong(activeDuration)}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11.5px] text-[#64748B] dark:text-[#8E99AB] font-mono tabular-nums">
              <span>{formatBytes(primaryFile.sizeBytes)}</span>
              <span>{primaryFile.source === 'local' ? 'Local file' : 'Built-in sample'}</span>
            </div>
          </div>
        )}

        {/* Quick Favorite Tags */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
              Favorite tags
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#8E99AB]">Keys 1–9</span>
          </div>
          {favoriteTags.length === 0 ? (
            <p className="text-[12px] text-[#64748B] dark:text-[#8E99AB]">
              No favorite tags yet. Create one below with the star toggled on.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {favoriteTags.map((tag, idx) => {
                const state = getTagAssignmentState(tag.id);
                const color = getTagBubbleColor(tag);
                const isActive = state === 'all';
                const isPartial = state === 'some';
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => onToggleTagOnSelected(tag.id)}
                    title={
                      isActive
                        ? `Remove "${tag.name}"`
                        : isPartial
                          ? `Apply "${tag.name}" to all selected`
                          : `Add "${tag.name}"`
                    }
                    style={{
                      backgroundColor: isActive ? color : 'transparent',
                      borderColor: color,
                      borderWidth: '2px',
                      borderStyle: isPartial ? 'dashed' : 'solid',
                    }}
                    className={`h-7 px-3 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                      isActive
                        ? 'text-black'
                        : 'text-[#14171F] dark:text-white hover:opacity-85'
                    }`}
                  >
                    {isActive ? (
                      <Check className="w-3 h-3 stroke-[2.75] shrink-0" />
                    ) : (
                      idx < 9 && (
                        <span className="text-[10px] font-mono tabular-nums text-[#475569] dark:text-white/75">
                          {idx + 1}
                        </span>
                      )
                    )}
                    <span>{tag.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Create new tag inline + quick next track */}
        <div className="space-y-2">
          <form onSubmit={handleCreateTag} className="space-y-1.5">
            <label htmlFor="inspector-new-tag" className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
              Add tag
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="inspector-new-tag"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="Type a tag name..."
                className="flex-1 min-w-0 h-8 px-2.5 text-[12.5px] rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] focus:border-[#0067C0] dark:focus:border-[#4CC2FF] outline-none"
              />
              <button
                type="button"
                onClick={() => setPinNewTag((v) => !v)}
                aria-label={pinNewTag ? 'New tag will be favorited' : 'New tag will not be favorited'}
                title={pinNewTag ? 'Pin to Favorite tags' : 'Create as regular tag'}
                className={`w-8 h-8 flex items-center justify-center rounded border transition-colors shrink-0 ${
                  pinNewTag
                    ? 'border-[#C68A1E] bg-[#FDF6E7] dark:bg-[#2F2513] text-[#B37B16] dark:text-[#F0B442]'
                    : 'border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#94A3B8]'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${pinNewTag ? 'fill-current' : ''}`} />
              </button>
              <button
                type="submit"
                aria-label="Create and apply tag"
                className="w-8 h-8 flex items-center justify-center rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] hover:bg-[#0058A6] dark:hover:bg-[#6AD0FF] transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>

          <button
            type="button"
            onClick={onNextTrack}
            disabled={!canSkipTrack}
            className="w-full h-8 px-3 rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] text-[12px] font-semibold tracking-wide inline-flex items-center justify-center gap-1.5 hover:bg-[#EDF2F7] dark:hover:bg-[#1B2230] hover:border-[#0067C0]/60 dark:hover:border-[#4CC2FF]/60 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <SkipForward className="w-3.5 h-3.5 shrink-0" />
            <span>NEXT TRACK</span>
          </button>
        </div>

        {/* Other tags list */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
              Other tags
            </span>
            <input
              value={tagSearch}
              onChange={(e) => setTagSearch(e.target.value)}
              placeholder="Filter..."
              aria-label="Filter tags"
              className="w-28 h-6 px-2 text-[11.5px] rounded border border-[#DCE1E8] dark:border-[#242B37] bg-white dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] outline-none focus:border-[#0067C0]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1 py-0.5">
            {otherTags.map((tag) => {
              const state = getTagAssignmentState(tag.id);
              const color = getTagBubbleColor(tag);
              const isActive = state === 'all';
              const isPartial = state === 'some';
              return (
                <div
                  key={tag.id}
                  style={{
                    backgroundColor: isActive ? color : 'transparent',
                    borderColor: color,
                    borderWidth: '2px',
                    borderStyle: isPartial ? 'dashed' : 'solid',
                  }}
                  className={`inline-flex items-center rounded-full text-[12px] font-medium transition-all ${
                    isActive
                      ? 'text-black'
                      : 'text-[#14171F] dark:text-white hover:opacity-85'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleTagOnSelected(tag.id)}
                    className={`h-6 pl-2.5 pr-1 inline-flex items-center gap-1 whitespace-nowrap ${
                      isActive ? 'text-black' : 'text-[#14171F] dark:text-white'
                    }`}
                  >
                    {isActive && <Check className="w-3 h-3 stroke-[2.75] shrink-0" />}
                    <span>{tag.name}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Favorite tag ${tag.name}`}
                    title="Pin to Favorite tags"
                    onClick={() => onToggleFavoriteTag(tag.id)}
                    className={`h-6 pr-2 ${
                      isActive
                        ? 'text-black/55 hover:text-black'
                        : 'text-[#64748B] dark:text-white/65 hover:text-[#14171F] dark:hover:text-white'
                    }`}
                  >
                    <Star className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
            {otherTags.length === 0 && (
              <span className="text-[12px] text-[#94A3B8]">No matching tags</span>
            )}
          </div>
        </div>

        {/* Folder assignment & rating */}
        <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#222936] space-y-3">
          <div className="space-y-1">
            <label htmlFor="inspector-folder" className="flex items-center gap-1.5 text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
              <Folder className="w-3.5 h-3.5 text-[#C68A1E] dark:text-[#E0A941]" />
              <span>Folder</span>
            </label>
            <select
              id="inspector-folder"
              value={commonFolderId}
              onChange={(e) => {
                if (e.target.value) onMoveSelectedToFolder(e.target.value);
              }}
              className="w-full h-8 px-2 text-[12.5px] rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] outline-none focus:border-[#0067C0]"
            >
              {commonFolderId === '' && <option value="">Multiple folders...</option>}
              {sortedFolderOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            {!isBatch && (
              <p className="text-[11px] font-mono text-[#64748B] dark:text-[#7E899B] truncate" title={`${rootDriveLabel}\\${getFolderPathString(primaryFile.folderId, foldersById, '\\')}\\${primaryFile.name}`}>
                {rootDriveLabel}\{getFolderPathString(primaryFile.folderId, foldersById, '\\')}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                Rating
              </span>
              <div className="flex items-center gap-1 mt-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Rate ${value} out of 5`}
                    onClick={() => onSetRatingForSelected(sharedRating === value ? 0 : value)}
                    className={`w-7 h-7 rounded text-[12px] font-mono tabular-nums border transition-colors ${
                      value <= sharedRating
                        ? 'bg-[#0067C0] dark:bg-[#4CC2FF] border-[#0067C0] dark:border-[#4CC2FF] text-white dark:text-[#0B121E]'
                        : 'bg-white dark:bg-[#0F131A] border-[#CBD5E1] dark:border-[#2C3544] text-[#5B6574] dark:text-[#94A3B8] hover:border-[#0067C0]'
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-right">
              <span className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                Starred
              </span>
              <button
                type="button"
                onClick={onToggleStarForSelected}
                className={`mt-1 h-7 px-2.5 rounded border text-[12px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  allStarred
                    ? 'border-[#C68A1E] bg-[#FDF6E7] dark:bg-[#2F2513] text-[#B37B16] dark:text-[#F0B442]'
                    : 'border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#475569] dark:text-[#CBD5E1]'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${allStarred ? 'fill-current' : ''}`} />
                <span>{allStarred ? 'Starred' : 'Star'}</span>
              </button>
            </div>
          </div>

          {!isBatch && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="inspector-bpm" className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                    BPM
                  </label>
                  <input
                    id="inspector-bpm"
                    type="number"
                    min={20}
                    max={300}
                    placeholder="—"
                    value={primaryFile.bpm ?? ''}
                    onChange={(e) =>
                      onUpdateSelectedFile(primaryFile.id, {
                        bpm: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full h-8 px-2.5 text-[12.5px] font-mono tabular-nums rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] outline-none focus:border-[#0067C0]"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="inspector-key" className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                    Key
                  </label>
                  <input
                    id="inspector-key"
                    placeholder="e.g. Am"
                    value={primaryFile.musicalKey}
                    onChange={(e) =>
                      onUpdateSelectedFile(primaryFile.id, { musicalKey: e.target.value })
                    }
                    className="w-full h-8 px-2.5 text-[12.5px] font-mono rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] outline-none focus:border-[#0067C0]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="inspector-notes" className="block text-[12px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                  Notes
                </label>
                <textarea
                  id="inspector-notes"
                  rows={3}
                  placeholder="Recording mic, trim hints, usage notes..."
                  value={primaryFile.notes}
                  onChange={(e) =>
                    onUpdateSelectedFile(primaryFile.id, { notes: e.target.value })
                  }
                  className="w-full p-2.5 text-[12.5px] leading-relaxed rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] outline-none focus:border-[#0067C0] resize-none"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Direct Edge file-write footer */}
      <div className="shrink-0 px-4 py-3 border-t border-[#DCE1E8] dark:border-[#242B37] bg-[#F5F7FA] dark:bg-[#11151C] space-y-2">
        <button
          type="button"
          onClick={onWriteTagsToFiles}
          disabled={isWritingTags || writableSelectedCount === 0}
          className="w-full h-9 px-3 rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] text-[12.5px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#0058A6] dark:hover:bg-[#6AD0FF] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isWritingTags
              ? 'Writing tags...'
              : isBatch
                ? `Write tags to files (${writableSelectedCount})`
                : 'Write tags to file'}
          </span>
        </button>

        <button
          type="button"
          onClick={onWriteAllChangedFiles}
          disabled={isWritingTags || dirtyReadyCount === 0}
          className={`w-full h-9 px-3 rounded border text-[12.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
            dirtyReadyCount > 0
              ? 'border-[#C68A1E] dark:border-[#F0B442] bg-[#FDF6E7] dark:bg-[#2F2513] text-[#8F5E0C] dark:text-[#F6C868] hover:bg-[#F9EBC9] dark:hover:bg-[#3A2E17]'
              : 'border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#0F131A] text-[#5B6574] dark:text-[#8E99AB]'
          }`}
        >
          <CheckCheck className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isWritingTags
              ? 'Updating files...'
              : dirtyTotalCount === 0
                ? 'No uncommitted changes'
                : dirtyReadyCount < dirtyTotalCount && dirtyReadyCount > 0
                  ? `Update changed tags (${dirtyReadyCount} of ${dirtyTotalCount})`
                  : `Update changed tags (${dirtyTotalCount} ${dirtyTotalCount === 1 ? 'file' : 'files'})`}
          </span>
        </button>

        <p className="text-[11px] text-[#64748B] dark:text-[#8E99AB] text-center leading-snug">
          {dirtyTotalCount > 0 && dirtyReadyCount === 0
            ? 'Relink folder in Edge to write uncommitted changes'
            : dirtyTotalCount > 0 && dirtyReadyCount < dirtyTotalCount
              ? `Relink folder in Edge for remaining ${dirtyTotalCount - dirtyReadyCount} changed file${dirtyTotalCount - dirtyReadyCount === 1 ? '' : 's'}`
              : writableSelectedCount > 0 || dirtyReadyCount > 0
                ? 'Updates MP3 (ID3v2.3) & WAV (INFO) directly on disk'
                : 'Open an MP3/WAV folder in Edge to write tags directly'}
        </p>
      </div>
    </aside>
  );
}
