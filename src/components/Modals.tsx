import React, { useState } from 'react';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Terminal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { TagItem } from '../types/library';
import { getTagBubbleColor } from '../utils/tagColors';

interface TagManagerModalProps {
  open: boolean;
  tags: TagItem[];
  fileCountByTag: Map<string, number>;
  onClose: () => void;
  onCreateTag: (name: string, favorite: boolean) => void;
  onRenameTag: (id: string, name: string) => void;
  onChangeTagColor: (id: string, color: string) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteTag: (id: string) => void;
}

export function TagManagerModal({
  open,
  tags,
  fileCountByTag,
  onClose,
  onCreateTag,
  onRenameTag,
  onChangeTagColor,
  onToggleFavorite,
  onDeleteTag,
}: TagManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [newFav, setNewFav] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  if (!open) return null;

  const sortedTags = [...tags].sort((a, b) => {
    if (a.favorite !== b.favorite) return Number(b.favorite) - Number(a.favorite);
    return a.name.localeCompare(b.name);
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateTag(trimmed, newFav);
    setNewName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manage tags"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-lg border border-[#D4DAE3] dark:border-[#2C3544] bg-white dark:bg-[#141820] shadow-xl flex flex-col max-h-[82vh]"
      >
        <div className="px-5 py-3.5 border-b border-[#DCE1E8] dark:border-[#242B37] flex items-center justify-between">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-[#14171F] dark:text-[#E6E9EF]">
              Manage tags
            </h2>
            <p className="text-[12px] text-[#64748B] dark:text-[#8E99AB]">
              Starred tags stay pinned in the sidebar and respond to number keys 1–9.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#F1F5F9] dark:hover:bg-[#232A36]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="px-5 py-3 border-b border-[#EEF1F5] dark:border-[#1E242E] flex items-center gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Create new tag..."
            className="flex-1 min-w-0 h-9 px-3 text-[13px] rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-[#F8FAFC] dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] outline-none focus:border-[#0067C0]"
          />
          <button
            type="button"
            onClick={() => setNewFav((v) => !v)}
            title="Pin to Favorite tags"
            className={`h-9 px-3 rounded border text-[12.5px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              newFav
                ? 'border-[#C68A1E] bg-[#FDF6E7] dark:bg-[#2F2513] text-[#B37B16] dark:text-[#F0B442]'
                : 'border-[#CBD5E1] dark:border-[#2C3544] text-[#5B6574] dark:text-[#94A3B8]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${newFav ? 'fill-current' : ''}`} />
            <span>Favorite</span>
          </button>
          <button
            type="submit"
            className="h-9 px-3.5 rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </form>

        <div className="flex-1 overflow-y-auto px-5 py-2 divide-y divide-[#EEF1F5] dark:divide-[#1E242E]">
          {sortedTags.map((tag) => {
            const count = fileCountByTag.get(tag.id) ?? 0;
            return (
              <div key={tag.id} className="h-11 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(tag.id)}
                  aria-label={tag.favorite ? `Unfavorite ${tag.name}` : `Favorite ${tag.name}`}
                  className={`p-1 rounded transition-colors ${
                    tag.favorite
                      ? 'text-[#C68A1E] dark:text-[#F0B442]'
                      : 'text-[#94A3B8] hover:text-[#C68A1E]'
                  }`}
                >
                  <Star className={`w-4 h-4 ${tag.favorite ? 'fill-current' : ''}`} />
                </button>

                <input
                  type="color"
                  aria-label={`Color for ${tag.name}`}
                  title="Pick tag bubble color"
                  value={getTagBubbleColor(tag)}
                  onChange={(e) => onChangeTagColor(tag.id, e.target.value)}
                  className="w-6 h-6 rounded-full cursor-pointer border border-[#CBD5E1] dark:border-[#334155] bg-transparent p-0 shrink-0"
                />

                {editingId === tag.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = editDraft.trim();
                      if (trimmed) onRenameTag(tag.id, trimmed);
                      setEditingId(null);
                    }}
                    className="flex-1 flex items-center gap-2"
                  >
                    <input
                      autoFocus
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      onBlur={() => {
                        const trimmed = editDraft.trim();
                        if (trimmed) onRenameTag(tag.id, trimmed);
                        setEditingId(null);
                      }}
                      className="flex-1 h-7 px-2 text-[13px] rounded border border-[#0067C0] bg-white dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] outline-none"
                    />
                  </form>
                ) : (
                  <div className="flex-1 min-w-0 flex items-center">
                    <span
                      className="inline-block max-w-full truncate rounded-full px-3 py-0.5 text-[12.5px] font-medium text-black leading-tight"
                      style={{ backgroundColor: getTagBubbleColor(tag) }}
                    >
                      {tag.name}
                    </span>
                  </div>
                )}

                <span className="text-[12px] font-mono tabular-nums text-[#64748B] dark:text-[#8E99AB] w-16 text-right">
                  {count} file{count === 1 ? '' : 's'}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setEditingId(tag.id);
                    setEditDraft(tag.name);
                  }}
                  aria-label={`Rename ${tag.name}`}
                  className="p-1.5 rounded text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#232A36] hover:text-[#14171F] dark:hover:text-[#E6E9EF]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteTag(tag.id)}
                  aria-label={`Delete ${tag.name}`}
                  className="p-1.5 rounded text-[#64748B] hover:bg-[#FEE2E2] dark:hover:bg-[#3B1818] hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-[#DCE1E8] dark:border-[#242B37] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded border border-[#CBD5E1] dark:border-[#2C3544] text-[13px] font-medium hover:bg-[#F5F7FA] dark:hover:bg-[#222936]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

interface ExportModalProps {
  open: boolean;
  rootDriveLabel: string;
  fileCount: number;
  folderCount: number;
  tagCount: number;
  onClose: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onExportPowerShell: (targetRoot: string) => void;
  onImportJson: () => void;
  onResetSampleLibrary: () => void;
}

export function ExportModal({
  open,
  rootDriveLabel,
  fileCount,
  folderCount,
  tagCount,
  onClose,
  onExportJson,
  onExportCsv,
  onExportPowerShell,
  onImportJson,
  onResetSampleLibrary,
}: ExportModalProps) {
  const [targetRoot, setTargetRoot] = useState(rootDriveLabel);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export and backup library"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-lg border border-[#D4DAE3] dark:border-[#2C3544] bg-white dark:bg-[#141820] shadow-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#DCE1E8] dark:border-[#242B37] flex items-center justify-between">
          <div>
            <h2 className="font-display text-[15px] font-semibold text-[#14171F] dark:text-[#E6E9EF]">
              Export &amp; organize
            </h2>
            <p className="text-[12px] text-[#64748B] dark:text-[#8E99AB] font-mono tabular-nums mt-0.5">
              {fileCount} files · {folderCount} folders · {tagCount} tags
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#F1F5F9] dark:hover:bg-[#232A36]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {/* JSON Backup */}
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#EEF1F5] dark:border-[#1E242E]">
            <div className="flex items-start gap-3 min-w-0">
              <FileJson className="w-5 h-5 text-[#0067C0] dark:text-[#4CC2FF] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[#14171F] dark:text-[#E6E9EF]">
                  Library backup (JSON)
                </div>
                <p className="text-[12px] text-[#64748B] dark:text-[#8E99AB]">
                  Full folder tree, favorite tags, ratings, and notes.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onExportJson}
              className="h-8 px-3 rounded border border-[#CBD5E1] dark:border-[#2C3544] text-[12.5px] font-medium hover:bg-[#F5F7FA] dark:hover:bg-[#222936] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>

          {/* CSV */}
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#EEF1F5] dark:border-[#1E242E]">
            <div className="flex items-start gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-[#15803D] dark:text-[#4ADE80] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[#14171F] dark:text-[#E6E9EF]">
                  Metadata spreadsheet (CSV)
                </div>
                <p className="text-[12px] text-[#64748B] dark:text-[#8E99AB]">
                  Opens in Excel or imports into DAW asset managers.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="h-8 px-3 rounded border border-[#CBD5E1] dark:border-[#2C3544] text-[12.5px] font-medium hover:bg-[#F5F7FA] dark:hover:bg-[#222936] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>

          {/* Windows 10 PowerShell script */}
          <div className="space-y-2.5 pb-3 border-b border-[#EEF1F5] dark:border-[#1E242E]">
            <div className="flex items-start gap-3">
              <Terminal className="w-5 h-5 text-[#334155] dark:text-[#CBD5E1] shrink-0 mt-0.5" />
              <div>
                <div className="text-[13px] font-medium text-[#14171F] dark:text-[#E6E9EF]">
                  Windows 10 PowerShell organizer (.ps1)
                </div>
                <p className="text-[12px] text-[#64748B] dark:text-[#8E99AB]">
                  Creates your folder structure on disk and moves matching files into place. Supports <code className="font-mono text-[11px]">-WhatIf</code> preview.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pl-8">
              <input
                value={targetRoot}
                onChange={(e) => setTargetRoot(e.target.value)}
                aria-label="Target Windows folder path"
                className="flex-1 min-w-0 h-8 px-2.5 text-[12px] font-mono rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-[#F8FAFC] dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] outline-none focus:border-[#0067C0]"
              />
              <button
                type="button"
                onClick={() => onExportPowerShell(targetRoot.trim() || rootDriveLabel)}
                className="h-8 px-3 rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] text-[12.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download script</span>
              </button>
            </div>
          </div>

          {/* Import / Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onImportJson}
              className="h-8 px-3 rounded border border-[#CBD5E1] dark:border-[#2C3544] text-[12.5px] text-[#1E293B] dark:text-[#E2E8F0] hover:bg-[#F5F7FA] dark:hover:bg-[#222936] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import JSON backup</span>
            </button>

            <button
              type="button"
              onClick={onResetSampleLibrary}
              className="h-8 px-3 rounded text-[12.5px] text-[#64748B] dark:text-[#94A3B8] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#FEE2E2]/40 dark:hover:bg-[#3B1818]/50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset sample library</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;
  const rows = [
    { key: 'Space', desc: 'Play or pause the selected sound file' },
    { key: '↑ / ↓', desc: 'Select previous or next sound in the list' },
    { key: '1 – 9', desc: 'Toggle favorite tags 1–9 on selected file(s)' },
    { key: 'Ctrl + A', desc: 'Select all visible sound files' },
    { key: 'Shift + Click', desc: 'Select a range of sound files for batch tagging' },
    { key: 'Drag row', desc: 'Move selected sound(s) into any sidebar folder' },
    { key: '/', desc: 'Focus the search box' },
    { key: 'Esc', desc: 'Close dialog or clear active focus' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg border border-[#D4DAE3] dark:border-[#2C3544] bg-white dark:bg-[#141820] shadow-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#DCE1E8] dark:border-[#242B37] flex items-center justify-between">
          <h2 className="font-display text-[15px] font-semibold text-[#14171F] dark:text-[#E6E9EF]">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#F1F5F9] dark:hover:bg-[#232A36]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-2 divide-y divide-[#EEF1F5] dark:divide-[#1E242E]">
          {rows.map((row) => (
            <div key={row.key} className="py-2.5 flex items-center justify-between gap-4 text-[13px]">
              <span className="text-[#334155] dark:text-[#CBD5E1]">{row.desc}</span>
              <kbd className="px-2 py-0.5 rounded border border-[#CBD5E1] dark:border-[#334155] bg-[#F5F7FA] dark:bg-[#1C222D] font-mono text-[11.5px] text-[#14171F] dark:text-[#E6E9EF] whitespace-nowrap shrink-0">
                {row.key}
              </kbd>
            </div>
          ))}
        </div>
        <div className="px-5 py-3 border-t border-[#DCE1E8] dark:border-[#242B37] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded border border-[#CBD5E1] dark:border-[#2C3544] text-[13px] font-medium hover:bg-[#F5F7FA] dark:hover:bg-[#222936]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
