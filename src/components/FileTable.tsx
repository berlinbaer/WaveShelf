import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  FolderOpen,
  Pause,
  Play,
  Star,
  Upload,
} from 'lucide-react';
import { FolderNode, SortDirection, SortField, SoundFile, TagItem } from '../types/library';
import { formatBytes, formatDuration, formatSampleRate } from '../utils/audioParser';

interface FileTableProps {
  files: SoundFile[];
  foldersById: Map<string, FolderNode>;
  tagsById: Map<string, TagItem>;
  selectedIds: string[];
  focusedId: string | null;
  playingId: string | null;
  isPlaying: boolean;
  sortField: SortField;
  sortDirection: SortDirection;
  isLoading: boolean;
  searchQuery: string;
  hasActiveFilters: boolean;
  onSort: (field: SortField) => void;
  onRowSelect: (fileId: string, modifiers: { shift: boolean; ctrl: boolean }) => void;
  onToggleCheckbox: (fileId: string) => void;
  onToggleSelectAll: () => void;
  onTogglePlay: (file: SoundFile) => void;
  onToggleStarFile: (fileId: string) => void;
  onClearFilters: () => void;
  onAddFiles: () => void;
  onOpenFolder: () => void;
}

export function FileTable({
  files,
  foldersById,
  tagsById,
  selectedIds,
  focusedId,
  playingId,
  isPlaying,
  sortField,
  sortDirection,
  isLoading,
  searchQuery,
  hasActiveFilters,
  onSort,
  onRowSelect,
  onToggleCheckbox,
  onToggleSelectAll,
  onTogglePlay,
  onToggleStarFile,
  onClearFilters,
  onAddFiles,
  onOpenFolder,
}: FileTableProps) {
  const selectedSet = new Set(selectedIds);
  const allSelected = files.length > 0 && files.every((f) => selectedSet.has(f.id));
  const someSelected = files.some((f) => selectedSet.has(f.id)) && !allSelected;

  const renderSortHeader = (field: SortField, label: string, align: 'left' | 'right' = 'left', widthClass = '') => {
    const active = sortField === field;
    return (
      <th
        className={`h-9 px-3 text-[12px] font-medium text-[#556070] dark:text-[#94A3B8] select-none border-b border-[#DCE1E8] dark:border-[#242B37] bg-[#F5F7FA] dark:bg-[#141820] sticky top-0 z-10 whitespace-nowrap ${
          align === 'right' ? 'text-right' : 'text-left'
        } ${widthClass}`}
      >
        <button
          type="button"
          onClick={() => onSort(field)}
          className={`inline-flex items-center gap-1 hover:text-[#14171F] dark:hover:text-[#F1F5F9] transition-colors ${
            align === 'right' ? 'flex-row-reverse' : ''
          }`}
        >
          <span>{label}</span>
          {active &&
            (sortDirection === 'asc' ? (
              <ArrowUp className="w-3 h-3 text-[#0067C0] dark:text-[#4CC2FF]" />
            ) : (
              <ArrowDown className="w-3 h-3 text-[#0067C0] dark:text-[#4CC2FF]" />
            ))}
        </button>
      </th>
    );
  };

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto bg-white dark:bg-[#0F131A]">
        <div className="p-4 space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-9 rounded bg-[#F1F5F9] dark:bg-[#1A202B] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white dark:bg-[#0F131A] p-8">
        <div className="max-w-sm text-center space-y-3">
          <div className="w-11 h-11 mx-auto rounded-lg bg-[#EEF2F6] dark:bg-[#1A202B] flex items-center justify-center text-[#64748B] dark:text-[#94A3B8]">
            <FolderOpen className="w-5 h-5" />
          </div>
          <h3 className="font-display text-[15px] font-semibold text-[#14171F] dark:text-[#E6E9EF]">
            {hasActiveFilters || searchQuery ? 'No matching sound files' : 'This folder is empty'}
          </h3>
          <p className="text-[13px] leading-relaxed text-[#5B6574] dark:text-[#94A3B8]">
            {hasActiveFilters || searchQuery
              ? 'Try clearing your search or tag filters to view more sounds in this folder.'
              : 'Open a local Windows folder, drop WAV/MP3/FLAC files here, or drag items from another folder.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {hasActiveFilters || searchQuery ? (
              <button
                type="button"
                onClick={onClearFilters}
                className="h-9 px-4 rounded text-[13px] font-medium border border-[#CBD5E1] dark:border-[#334155] text-[#1E293B] dark:text-[#E2E8F0] hover:bg-[#F1F5F9] dark:hover:bg-[#1E242E] transition-colors whitespace-nowrap"
              >
                Clear filters
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenFolder}
                  className="h-9 px-4 rounded text-[13px] font-medium bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] hover:bg-[#0058A6] dark:hover:bg-[#6AD0FF] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Open folder</span>
                </button>
                <button
                  type="button"
                  onClick={onAddFiles}
                  className="h-9 px-4 rounded text-[13px] font-medium border border-[#CBD5E1] dark:border-[#334155] text-[#1E293B] dark:text-[#E2E8F0] hover:bg-[#F1F5F9] dark:hover:bg-[#1E242E] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Upload className="w-4 h-4" />
                  <span>Add files</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto bg-white dark:bg-[#0F131A]">
      <table className="w-full border-collapse text-left min-w-[680px]">
        <thead>
          <tr>
            <th className="w-10 h-9 px-3 border-b border-[#DCE1E8] dark:border-[#242B37] bg-[#F5F7FA] dark:bg-[#141820] sticky top-0 z-10">
              <input
                type="checkbox"
                aria-label="Select all visible sound files"
                checked={allSelected}
                ref={(el) => {
                  if (el) el.indeterminate = someSelected;
                }}
                onChange={onToggleSelectAll}
                className="w-3.5 h-3.5 rounded border-[#94A3B8] accent-[#0067C0] cursor-pointer align-middle"
              />
            </th>
            <th className="w-9 h-9 px-1 border-b border-[#DCE1E8] dark:border-[#242B37] bg-[#F5F7FA] dark:bg-[#141820] sticky top-0 z-10" />
            {renderSortHeader('name', 'Name', 'left', 'min-w-[200px]')}
            {renderSortHeader('folder', 'Folder', 'left', 'w-[125px]')}
            <th className="h-9 px-3 text-[12px] font-medium text-[#556070] dark:text-[#94A3B8] border-b border-[#DCE1E8] dark:border-[#242B37] bg-[#F5F7FA] dark:bg-[#141820] sticky top-0 z-10 min-w-[160px] whitespace-nowrap">
              Tags
            </th>
            {renderSortHeader('extension', 'Type', 'left', 'w-[68px]')}
            {renderSortHeader('duration', 'Length', 'right', 'w-[84px]')}
            {renderSortHeader('sampleRate', 'Rate', 'right', 'w-[84px] hidden xl:table-cell')}
            {renderSortHeader('sizeBytes', 'Size', 'right', 'w-[86px] hidden md:table-cell')}
            {renderSortHeader('rating', 'Rating', 'right', 'w-[76px] hidden sm:table-cell')}
          </tr>
        </thead>
        <tbody>
          {files.map((file) => {
            const isSelected = selectedSet.has(file.id);
            const isFocused = focusedId === file.id;
            const isRowPlaying = playingId === file.id && isPlaying;
            const folder = foldersById.get(file.folderId);
            const assignedTags = file.tagIds
              .map((id) => tagsById.get(id))
              .filter((t): t is TagItem => Boolean(t));
            const orderedTags = [...assignedTags].sort((a, b) => Number(b.favorite) - Number(a.favorite));

            return (
              <tr
                key={file.id}
                draggable
                onDragStart={(e) => {
                  const ids = selectedSet.has(file.id) ? selectedIds : [file.id];
                  e.dataTransfer.setData('application/x-waveshelf-files', JSON.stringify(ids));
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onClick={(e) =>
                  onRowSelect(file.id, {
                    shift: e.shiftKey,
                    ctrl: e.ctrlKey || e.metaKey,
                  })
                }
                onDoubleClick={() => onTogglePlay(file)}
                className={`group h-10 border-b border-[#EEF1F5] dark:border-[#1A202B] cursor-pointer transition-colors duration-100 ${
                  isSelected
                    ? 'bg-[#E6F1FB] dark:bg-[#192D42]'
                    : isFocused
                      ? 'bg-[#F1F6FB] dark:bg-[#161E29]'
                      : 'hover:bg-[#F7F9FB] dark:hover:bg-[#151B24]'
                }`}
              >
                <td
                  className="px-3 py-1"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCheckbox(file.id);
                  }}
                >
                  <input
                    type="checkbox"
                    aria-label={`Select ${file.name}`}
                    checked={isSelected}
                    onChange={() => {}}
                    className="w-3.5 h-3.5 rounded border-[#94A3B8] accent-[#0067C0] cursor-pointer align-middle"
                  />
                </td>

                <td className="px-1 py-1">
                  <button
                    type="button"
                    aria-label={isRowPlaying ? `Pause ${file.name}` : `Play ${file.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePlay(file);
                    }}
                    className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${
                      isRowPlaying
                        ? 'bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E]'
                        : 'text-[#5B6574] dark:text-[#94A3B8] hover:bg-[#E2E8F0] dark:hover:bg-[#232B38] hover:text-[#14171F] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    {isRowPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </button>
                </td>

                <td className="px-3 py-1 max-w-[260px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-[13px] truncate ${
                        isRowPlaying
                          ? 'font-semibold text-[#0058A6] dark:text-[#6AD0FF]'
                          : 'font-medium text-[#14171F] dark:text-[#E6E9EF]'
                      }`}
                      title={file.name}
                    >
                      {file.name}
                    </span>
                    <button
                      type="button"
                      aria-label={file.starred ? `Unstar ${file.name}` : `Star ${file.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStarFile(file.id);
                      }}
                      className={`shrink-0 transition-opacity ${
                        file.starred
                          ? 'text-[#C68A1E] dark:text-[#F0B442] opacity-100'
                          : 'text-[#94A3B8] opacity-0 group-hover:opacity-100 hover:text-[#C68A1E]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${file.starred ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </td>

                <td className="px-3 py-1 text-[12.5px] text-[#5B6574] dark:text-[#94A3B8] whitespace-nowrap truncate max-w-[140px]">
                  {folder?.name ?? 'Root'}
                </td>

                {/* Clean unboxed metadata separated by typographic middots */}
                <td className="px-3 py-1 text-[12.5px] max-w-[220px]">
                  {orderedTags.length === 0 ? (
                    <span className="text-[#94A3B8] dark:text-[#64748B]">Untagged</span>
                  ) : (
                    <div className="truncate text-[#475569] dark:text-[#AEB9C8]" title={orderedTags.map((t) => t.name).join(', ')}>
                      {orderedTags.map((tag, idx) => (
                        <React.Fragment key={tag.id}>
                          {idx > 0 && (
                            <span className="mx-1.5 text-[#CBD5E1] dark:text-[#475569]" aria-hidden="true">
                              ·
                            </span>
                          )}
                          <span
                            className={
                              tag.favorite
                                ? 'font-medium text-[#0058A6] dark:text-[#7CD0FF]'
                                : ''
                            }
                          >
                            {tag.name}
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </td>

                <td className="px-3 py-1 text-[11.5px] font-mono text-[#5B6574] dark:text-[#94A3B8] whitespace-nowrap">
                  {file.extension}
                </td>

                <td className="px-3 py-1 text-[12px] font-mono tabular-nums text-right text-[#334155] dark:text-[#CBD5E1] whitespace-nowrap">
                  {file.duration > 0 ? formatDuration(file.duration) : '—'}
                </td>

                <td className="px-3 py-1 text-[12px] font-mono tabular-nums text-right text-[#5B6574] dark:text-[#94A3B8] whitespace-nowrap hidden xl:table-cell">
                  {formatSampleRate(file.sampleRate)}
                </td>

                <td className="px-3 py-1 text-[12px] font-mono tabular-nums text-right text-[#5B6574] dark:text-[#94A3B8] whitespace-nowrap hidden md:table-cell">
                  {formatBytes(file.sizeBytes)}
                </td>

                <td className="px-3 py-1 text-[12px] font-mono tabular-nums text-right text-[#5B6574] dark:text-[#94A3B8] whitespace-nowrap hidden sm:table-cell">
                  {file.rating > 0 ? `${file.rating}/5` : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
