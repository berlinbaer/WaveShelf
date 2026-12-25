import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Star, Upload, X } from 'lucide-react';
import {
  FolderNode,
  LibrarySnapshot,
  SmartView,
  SortDirection,
  SortField,
  SoundFile,
  TagFilterMode,
  TagItem,
  ToastMessage,
} from './types/library';
import {
  DEFAULT_DRIVE_LABEL,
  SEED_FILES,
  SEED_FOLDERS,
  SEED_TAGS,
} from './data/seedLibrary';
import {
  detectAudioFormat,
  getDescendantFolderIds,
  getFolderPathString,
  isAudioFileName,
  readWavHeaderMeta,
} from './utils/audioParser';
import {
  clearLibraryState,
  DEFAULT_PANE_WIDTHS,
  exportLibraryCsv,
  exportLibraryJson,
  exportWindowsPowerShellScript,
  loadLibraryState,
  loadPaneWidths,
  loadThemePreference,
  saveLibraryState,
  savePaneWidths,
  saveThemePreference,
} from './utils/storage';
import {
  ensureUniqueTagColors,
  getTagBubbleColor,
  pickUniqueTagColor,
} from './utils/tagColors';
import {
  canWriteFormat,
  writeMp3Tags,
  writeWavTags,
} from './utils/audioTagWriter';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { FolderSidebar } from './components/FolderSidebar';
import { Toolbar } from './components/Toolbar';
import { FileTable } from './components/FileTable';
import { InspectorPane } from './components/InspectorPane';
import { TransportBar } from './components/TransportBar';
import { ExportModal, ShortcutsModal, TagManagerModal } from './components/Modals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ResizeHandle } from './components/ResizeHandle';

interface FileSystemWritableLike {
  write: (data: BufferSource | Blob | string) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemHandleLike {
  kind: 'file' | 'directory';
  name: string;
}

interface FileSystemFileHandleLike extends FileSystemHandleLike {
  kind: 'file';
  getFile: () => Promise<File>;
  createWritable?: () => Promise<FileSystemWritableLike>;
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

interface FileSystemDirectoryHandleLike extends FileSystemHandleLike {
  kind: 'directory';
  values: () => AsyncIterable<FileSystemHandleLike>;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  // Initial persistent state
  const initialState = useMemo(() => loadLibraryState(), []);
  const [rootDriveLabel, setRootDriveLabel] = useState<string>(
    initialState?.rootDriveLabel ?? DEFAULT_DRIVE_LABEL
  );
  const [folders, setFolders] = useState<FolderNode[]>(
    initialState?.folders ?? SEED_FOLDERS
  );
  const [tags, setTags] = useState<TagItem[]>(() =>
    ensureUniqueTagColors(initialState?.tags ?? SEED_TAGS)
  );
  const [files, setFiles] = useState<SoundFile[]>(initialState?.files ?? SEED_FILES);

  // Resizable desktop frame widths (persisted)
  const [paneWidths, setPaneWidths] = useState(() => loadPaneWidths());

  // UI & theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const isDark = theme === 'dark';

  const [activeSmartView, setActiveSmartView] = useState<SmartView | null>('all');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [includeSubfolders, setIncludeSubfolders] = useState(true);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [tagFilterMode, setTagFilterMode] = useState<TagFilterMode>('OR');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    (initialState?.files ?? SEED_FILES).length > 0 ? [(initialState?.files ?? SEED_FILES)[0].id] : []
  );
  const [focusedId, setFocusedId] = useState<string | null>(() =>
    (initialState?.files ?? SEED_FILES).length > 0 ? (initialState?.files ?? SEED_FILES)[0].id : null
  );
  const [autoPlayOnSelect, setAutoPlayOnSelect] = useState(false);
  const [startAt20Percent, setStartAt20Percent] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  // Modals & drawers
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Hidden file inputs for fallback folder/files & JSON import
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dirInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const lastClickedIdRef = useRef<string | null>(null);
  const fileHandleMapRef = useRef<Map<string, FileSystemFileHandleLike>>(new Map());
  const [handleVersion, setHandleVersion] = useState(0);
  const [isWritingTags, setIsWritingTags] = useState(false);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'neutral', undoAction?: () => void) => {
      const id = makeId('toast');
      setToasts((prev) => [...prev.slice(-2), { id, text, tone, undoAction }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const handleLocalDecoded = useCallback(
    (
      fileId: string,
      meta: { duration: number; sampleRate: number; channels: number; peaks: number[] }
    ) => {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileId
            ? {
                ...f,
                duration: meta.duration,
                sampleRate: meta.sampleRate,
                channels: meta.channels,
                peaks: meta.peaks,
              }
            : f
        )
      );
    },
    []
  );

  const handlePlaybackError = useCallback(
    (file: SoundFile, reason: 'missing_file' | 'decode_error' | 'context_error') => {
      if (reason === 'missing_file') {
        showToast(
          `Re-open the folder to play "${file.name}" — browsers clear local file access after closing.`,
          'warning'
        );
      } else if (reason === 'decode_error') {
        showToast(`Could not decode "${file.name}" in this browser.`, 'warning');
      } else {
        showToast('Audio device unavailable. Click Play again to restart audio.', 'warning');
      }
    },
    [showToast]
  );

  const player = useAudioPlayer(undefined, handleLocalDecoded, handlePlaybackError);

  useEffect(() => {
    player.setStartRatio(startAt20Percent ? 0.2 : 0);
  }, [player, startAt20Percent]);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  // Auto-persist library state
  useEffect(() => {
    saveLibraryState({ rootDriveLabel, folders, tags, files });
  }, [rootDriveLabel, folders, tags, files]);

  // Auto-persist pane widths
  useEffect(() => {
    savePaneWidths(paneWidths);
  }, [paneWidths]);

  // Fast lookup maps
  const foldersById = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const tagsById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const favoriteTags = useMemo(
    () => tags.filter((t) => t.favorite).sort((a, b) => a.name.localeCompare(b.name)),
    [tags]
  );

  // Counts
  const filesCountByFolder = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of files) {
      map.set(f.folderId, (map.get(f.folderId) ?? 0) + 1);
    }
    return map;
  }, [files]);

  const recursiveCountByFolder = useMemo(() => {
    const map = new Map<string, number>();
    for (const folder of folders) {
      const desc = getDescendantFolderIds(folder.id, folders);
      let count = 0;
      for (const id of desc) {
        count += filesCountByFolder.get(id) ?? 0;
      }
      map.set(folder.id, count);
    }
    return map;
  }, [filesCountByFolder, folders]);

  const fileCountByTag = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of files) {
      for (const tid of f.tagIds) {
        map.set(tid, (map.get(tid) ?? 0) + 1);
      }
    }
    return map;
  }, [files]);

  const smartCounts = useMemo(() => {
    const recentCutoff = Date.now() - 7 * 86400 * 1000;
    return {
      all: files.length,
      starred: files.filter((f) => f.starred).length,
      untagged: files.filter((f) => f.tagIds.length === 0).length,
      recent: files.filter((f) => f.dateAdded >= recentCutoff).length,
    };
  }, [files]);

  // Breadcrumb path for current folder
  const breadcrumbFolders = useMemo(() => {
    if (!selectedFolderId) return [];
    const chain: FolderNode[] = [];
    let cur = foldersById.get(selectedFolderId);
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      chain.unshift(cur);
      cur = cur.parentId ? foldersById.get(cur.parentId) : undefined;
    }
    return chain;
  }, [foldersById, selectedFolderId]);

  // Filtered + sorted file rows
  const visibleFiles = useMemo(() => {
    let list = files;

    if (activeSmartView === 'starred') {
      list = list.filter((f) => f.starred);
    } else if (activeSmartView === 'untagged') {
      list = list.filter((f) => f.tagIds.length === 0);
    } else if (activeSmartView === 'recent') {
      const recentCutoff = Date.now() - 7 * 86400 * 1000;
      list = list.filter((f) => f.dateAdded >= recentCutoff);
    } else if (selectedFolderId) {
      if (includeSubfolders) {
        const desc = getDescendantFolderIds(selectedFolderId, folders);
        list = list.filter((f) => desc.has(f.folderId));
      } else {
        list = list.filter((f) => f.folderId === selectedFolderId);
      }
    }

    if (selectedTagIds.length > 0) {
      list = list.filter((f) =>
        tagFilterMode === 'AND'
          ? selectedTagIds.every((id) => f.tagIds.includes(id))
          : selectedTagIds.some((id) => f.tagIds.includes(id))
      );
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((f) => {
        if (f.name.toLowerCase().includes(q)) return true;
        if (f.extension.toLowerCase().includes(q)) return true;
        if (f.notes.toLowerCase().includes(q)) return true;
        if (f.musicalKey.toLowerCase().includes(q)) return true;
        const folderName = foldersById.get(f.folderId)?.name.toLowerCase() ?? '';
        if (folderName.includes(q)) return true;
        for (const tid of f.tagIds) {
          const tName = tagsById.get(tid)?.name.toLowerCase() ?? '';
          if (tName.includes(q)) return true;
        }
        return false;
      });
    }

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'extension':
          cmp = a.extension.localeCompare(b.extension);
          break;
        case 'duration':
          cmp = a.duration - b.duration;
          break;
        case 'sampleRate':
          cmp = a.sampleRate - b.sampleRate;
          break;
        case 'sizeBytes':
          cmp = a.sizeBytes - b.sizeBytes;
          break;
        case 'folder':
          cmp = (foldersById.get(a.folderId)?.name ?? '').localeCompare(
            foldersById.get(b.folderId)?.name ?? ''
          );
          break;
        case 'rating':
          cmp = a.rating - b.rating;
          break;
        case 'dateAdded':
          cmp = a.dateAdded - b.dateAdded;
          break;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [
    activeSmartView,
    files,
    folders,
    foldersById,
    includeSubfolders,
    searchQuery,
    selectedFolderId,
    selectedTagIds,
    sortDirection,
    sortField,
    tagFilterMode,
    tagsById,
  ]);

  const selectedFiles = useMemo(() => {
    const set = new Set(selectedIds);
    return files.filter((f) => set.has(f.id));
  }, [files, selectedIds]);

  const activePlaybackFile = useMemo(() => {
    if (player.playingId) {
      return files.find((f) => f.id === player.playingId) ?? null;
    }
    if (focusedId) {
      return files.find((f) => f.id === focusedId) ?? null;
    }
    return selectedFiles[0] ?? visibleFiles[0] ?? null;
  }, [files, focusedId, player.playingId, selectedFiles, visibleFiles]);

  // Folder CRUD
  const ensureFolderPath = useCallback(
    (segments: string[], existing: FolderNode[], baseParentId: string | null = null) => {
      const next = [...existing];
      let parentId = baseParentId;
      for (const rawName of segments) {
        const name = rawName.trim();
        if (!name) continue;
        const found = next.find(
          (f) => f.parentId === parentId && f.name.toLowerCase() === name.toLowerCase()
        );
        if (found) {
          parentId = found.id;
        } else {
          const id = makeId('f');
          const parentPath = parentId
            ? next.find((f) => f.id === parentId)?.windowsDrivePath ?? rootDriveLabel
            : rootDriveLabel;
          next.push({
            id,
            name,
            parentId,
            windowsDrivePath: `${parentPath}\\${name}`,
            createdAt: Date.now(),
          });
          parentId = id;
        }
      }
      return { folders: next, leafId: parentId };
    },
    [rootDriveLabel]
  );

  const handleCreateFolder = useCallback(
    (parentId: string | null, name: string) => {
      const parentPath = parentId
        ? foldersById.get(parentId)?.windowsDrivePath ?? rootDriveLabel
        : rootDriveLabel;
      const newFolder: FolderNode = {
        id: makeId('f'),
        name,
        parentId,
        windowsDrivePath: `${parentPath}\\${name}`,
        createdAt: Date.now(),
      };
      setFolders((prev) => [...prev, newFolder]);
      setActiveSmartView(null);
      setSelectedFolderId(newFolder.id);
      showToast(`Created folder "${name}"`);
    },
    [foldersById, rootDriveLabel, showToast]
  );

  const handleRenameFolder = useCallback(
    (folderId: string, name: string) => {
      setFolders((prev) => prev.map((f) => (f.id === folderId ? { ...f, name } : f)));
      showToast(`Renamed folder to "${name}"`);
    },
    [showToast]
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const target = foldersById.get(folderId);
      if (!target) return;
      const descIds = getDescendantFolderIds(folderId, folders);
      const prevFolders = folders;
      const prevFiles = files;

      const remainingFolders = folders.filter((f) => !descIds.has(f.id));
      const fallbackFolderId = target.parentId ?? remainingFolders[0]?.id ?? null;

      if (!fallbackFolderId) {
        showToast('At least one folder must remain in the library.', 'warning');
        return;
      }

      setFolders(remainingFolders);
      setFiles((prev) =>
        prev.map((file) =>
          descIds.has(file.folderId) ? { ...file, folderId: fallbackFolderId } : file
        )
      );
      if (selectedFolderId && descIds.has(selectedFolderId)) {
        setSelectedFolderId(null);
        setActiveSmartView('all');
      }

      showToast(`Removed folder "${target.name}"`, 'neutral', () => {
        setFolders(prevFolders);
        setFiles(prevFiles);
      });
    },
    [files, folders, foldersById, selectedFolderId, showToast]
  );

  const handleMoveFilesToFolder = useCallback(
    (fileIds: string[], targetFolderId: string) => {
      const dest = foldersById.get(targetFolderId);
      if (!dest || fileIds.length === 0) return;
      const idSet = new Set(fileIds);
      const nextRelBase = getFolderPathString(targetFolderId, foldersById, '\\');
      setFiles((prev) =>
        prev.map((file) =>
          idSet.has(file.id)
            ? {
                ...file,
                folderId: targetFolderId,
                relativePath: `${nextRelBase}\\${file.name}`,
              }
            : file
        )
      );
      showToast(
        `Moved ${fileIds.length} file${fileIds.length === 1 ? '' : 's'} to "${dest.name}"`
      );
    },
    [foldersById, showToast]
  );

  // Tag CRUD
  const handleToggleFavoriteTag = useCallback((tagId: string) => {
    setTags((prev) =>
      prev.map((t) => (t.id === tagId ? { ...t, favorite: !t.favorite } : t))
    );
  }, []);

  const handleCreateTag = useCallback(
    (name: string, favorite: boolean, applyToSelected = false) => {
      const existing = tags.find((t) => t.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        if (favorite && !existing.favorite) {
          setTags((prev) =>
            prev.map((t) => (t.id === existing.id ? { ...t, favorite: true } : t))
          );
        }
        if (applyToSelected && selectedIds.length > 0) {
          const idSet = new Set(selectedIds);
          setFiles((prev) =>
            prev.map((f) =>
              idSet.has(f.id) && !f.tagIds.includes(existing.id)
                ? { ...f, tagIds: [...f.tagIds, existing.id] }
                : f
            )
          );
        }
        showToast(`Tag "${existing.name}" already exists`);
        return;
      }

      const newTag: TagItem = {
        id: makeId('t'),
        name,
        favorite,
        color: pickUniqueTagColor(tags.map((t) => t.color)),
        createdAt: Date.now(),
      };
      setTags((prev) => [...prev, newTag]);

      if (applyToSelected && selectedIds.length > 0) {
        const idSet = new Set(selectedIds);
        setFiles((prev) =>
          prev.map((f) =>
            idSet.has(f.id) ? { ...f, tagIds: [...f.tagIds, newTag.id] } : f
          )
        );
      }

      showToast(
        favorite ? `Added favorite tag "${name}"` : `Added tag "${name}"`,
        'success'
      );
    },
    [selectedIds, showToast, tags]
  );

  const handleRenameTag = useCallback((tagId: string, name: string) => {
    setTags((prev) => prev.map((t) => (t.id === tagId ? { ...t, name } : t)));
  }, []);

  const handleChangeTagColor = useCallback((tagId: string, color: string) => {
    setTags((prev) => prev.map((t) => (t.id === tagId ? { ...t, color } : t)));
  }, []);

  const handleDeleteTag = useCallback(
    (tagId: string) => {
      const target = tagsById.get(tagId);
      setTags((prev) => prev.filter((t) => t.id !== tagId));
      setFiles((prev) =>
        prev.map((f) => ({ ...f, tagIds: f.tagIds.filter((id) => id !== tagId) }))
      );
      setSelectedTagIds((prev) => prev.filter((id) => id !== tagId));
      if (target) showToast(`Deleted tag "${target.name}"`);
    },
    [showToast, tagsById]
  );

  const handleToggleTagOnSelected = useCallback(
    (tagId: string) => {
      if (selectedIds.length === 0) return;
      const idSet = new Set(selectedIds);
      const selectedList = files.filter((f) => idSet.has(f.id));
      const allHaveIt = selectedList.every((f) => f.tagIds.includes(tagId));
      setFiles((prev) =>
        prev.map((f) => {
          if (!idSet.has(f.id)) return f;
          if (allHaveIt) {
            return { ...f, tagIds: f.tagIds.filter((id) => id !== tagId) };
          }
          if (f.tagIds.includes(tagId)) return f;
          return { ...f, tagIds: [...f.tagIds, tagId] };
        })
      );
    },
    [files, selectedIds]
  );

  // Fast folder indexing: registers local File references without upfront PCM decoding.
  // Audio buffers and waveforms are decoded lazily when played so large folders open instantly.
  const importAudioEntries = useCallback(
    async (
      entries: Array<{
        file: File;
        pathSegments: string[];
        handle?: FileSystemFileHandleLike;
      }>,
      customRootLabel?: string
    ) => {
      const audioEntries = entries.filter((e) => isAudioFileName(e.file.name));
      if (audioEntries.length === 0) {
        showToast('No supported audio files found (WAV, MP3, FLAC, OGG, M4A, AIFF).', 'warning');
        return;
      }

      setIsImporting(true);
      try {
        let nextFolders = [...folders];
        const newFiles: SoundFile[] = [];
        const fallbackFolderId =
          selectedFolderId ?? folders[0]?.id ?? 'f-sfx';

        if (customRootLabel) {
          setRootDriveLabel(customRootLabel);
        }

        const placeholderPeaks = Array.from({ length: 96 }, () => 0.14);
        const existingByPath = new Map<string, SoundFile>();
        const existingByNameSize = new Map<string, SoundFile>();
        for (const f of files) {
          if (f.source !== 'local') continue;
          if (f.relativePath) existingByPath.set(f.relativePath.toLowerCase(), f);
          existingByNameSize.set(`${f.name.toLowerCase()}::${f.sizeBytes}`, f);
        }

        let relinkedCount = 0;
        let firstTouchedId: string | null = null;
        let handlesUpdated = false;

        for (let i = 0; i < audioEntries.length; i++) {
          const entry = audioEntries[i];
          const relPath = [...entry.pathSegments, entry.file.name].join('\\');
          const matched =
            existingByPath.get(relPath.toLowerCase()) ??
            existingByNameSize.get(`${entry.file.name.toLowerCase()}::${entry.file.size}`);

          if (matched) {
            player.registerLocalFile(matched.id, entry.file);
            if (entry.handle) {
              fileHandleMapRef.current.set(matched.id, entry.handle);
              handlesUpdated = true;
            }
            relinkedCount++;
            if (!firstTouchedId) firstTouchedId = matched.id;
            continue;
          }

          const folderRes =
            entry.pathSegments.length > 0
              ? ensureFolderPath(entry.pathSegments, nextFolders, null)
              : { folders: nextFolders, leafId: fallbackFolderId };
          nextFolders = folderRes.folders;
          const folderId = folderRes.leafId ?? fallbackFolderId;

          const id = makeId('local');
          const ext = detectAudioFormat(entry.file.name);
          player.registerLocalFile(id, entry.file);
          if (entry.handle) {
            fileHandleMapRef.current.set(id, entry.handle);
            handlesUpdated = true;
          }

          let duration = 0;
          let sampleRate = 0;
          let channels = 2;
          let bitDepth = 16;

          // Read lightweight WAV header only (<=64 KB, no PCM decoding)
          if (ext === 'WAV' && audioEntries.length <= 500) {
            const wavMeta = await readWavHeaderMeta(entry.file);
            if (wavMeta) {
              duration = wavMeta.duration;
              sampleRate = wavMeta.sampleRate;
              channels = wavMeta.channels;
              bitDepth = wavMeta.bitDepth;
            }
          }

          newFiles.push({
            id,
            name: entry.file.name,
            extension: ext,
            folderId,
            relativePath: relPath,
            duration,
            sampleRate,
            bitDepth,
            channels,
            sizeBytes: entry.file.size,
            tagIds: [],
            starred: false,
            rating: 0,
            bpm: null,
            musicalKey: '',
            notes: '',
            dateAdded: Date.now(),
            lastModified: entry.file.lastModified || Date.now(),
            peaks: placeholderPeaks,
            source: 'local',
          });
        }

        if (handlesUpdated) {
          setHandleVersion((v) => v + 1);
        }

        if (newFiles.length > 0) {
          setFolders(nextFolders);
          setFiles((prev) => [...newFiles, ...prev]);
          setSelectedIds([newFiles[0].id]);
          setFocusedId(newFiles[0].id);
          setActiveSmartView('all');
          setSelectedFolderId(null);
        } else if (firstTouchedId) {
          setSelectedIds([firstTouchedId]);
          setFocusedId(firstTouchedId);
        }

        if (newFiles.length > 0 && relinkedCount > 0) {
          showToast(
            `Added ${newFiles.length} new file${newFiles.length === 1 ? '' : 's'} and re-linked ${relinkedCount} existing`,
            'success'
          );
        } else if (relinkedCount > 0) {
          showToast(
            `Re-linked ${relinkedCount} existing file${relinkedCount === 1 ? '' : 's'} — tags preserved and ready to play`,
            'success'
          );
        } else {
          showToast(
            `Added ${newFiles.length} audio file${newFiles.length === 1 ? '' : 's'} — click play to load waveform`,
            'success'
          );
        }
      } finally {
        setIsImporting(false);
      }
    },
    [ensureFolderPath, files, folders, player, selectedFolderId, showToast]
  );

  const handleOpenLocalFolder = useCallback(async () => {
    const picker = (
      window as unknown as {
        showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandleLike>;
      }
    ).showDirectoryPicker;

    if (typeof picker === 'function') {
      try {
        // Request readwrite permission in Edge/Chrome so tags can be written directly to MP3/WAV files
        let dirHandle: FileSystemDirectoryHandleLike;
        try {
          dirHandle = await picker({ mode: 'readwrite' });
        } catch (permErr) {
          if ((permErr as DOMException)?.name === 'AbortError') return;
          dirHandle = await picker({ mode: 'read' });
        }

        const collected: Array<{
          file: File;
          pathSegments: string[];
          handle: FileSystemFileHandleLike;
        }> = [];

        const walk = async (handle: FileSystemDirectoryHandleLike, rel: string[]) => {
          for await (const entry of handle.values()) {
            if (entry.kind === 'directory') {
              await walk(entry as FileSystemDirectoryHandleLike, [...rel, entry.name]);
            } else if (entry.kind === 'file' && isAudioFileName(entry.name)) {
              const fh = entry as FileSystemFileHandleLike;
              const file = await fh.getFile();
              collected.push({ file, pathSegments: rel, handle: fh });
            }
          }
        };

        await walk(dirHandle, [dirHandle.name]);
        await importAudioEntries(collected, dirHandle.name);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
        // Fallback to webkitdirectory input if blocked by iframe/permissions
      }
    }

    dirInputRef.current?.click();
  }, [importAudioEntries]);

  const handleWriteTagsToSelected = useCallback(async () => {
    if (selectedFiles.length === 0) return;

    const candidates = selectedFiles.filter(
      (f) => f.source === 'local' && canWriteFormat(f.extension) && fileHandleMapRef.current.has(f.id)
    );

    if (candidates.length === 0) {
      showToast(
        'Open an MP3 or WAV folder in Microsoft Edge to write tags directly into files.',
        'warning'
      );
      return;
    }

    setIsWritingTags(true);
    let written = 0;
    let failed = 0;
    const skipped = selectedFiles.length - candidates.length;

    try {
      const updatedSizes = new Map<string, number>();

      for (const file of candidates) {
        const handle = fileHandleMapRef.current.get(file.id);
        if (!handle || typeof handle.createWritable !== 'function') {
          failed++;
          continue;
        }

        try {
          if (typeof handle.queryPermission === 'function') {
            const state = await handle.queryPermission({ mode: 'readwrite' });
            if (state !== 'granted' && typeof handle.requestPermission === 'function') {
              const requested = await handle.requestPermission({ mode: 'readwrite' });
              if (requested !== 'granted') {
                failed++;
                continue;
              }
            }
          }

          const currentFile = await handle.getFile();
          const buffer = await currentFile.arrayBuffer();
          const assignedTags = file.tagIds
            .map((id) => tagsById.get(id))
            .filter((t): t is TagItem => Boolean(t));
          const orderedTags = [...assignedTags].sort(
            (a, b) => Number(b.favorite) - Number(a.favorite)
          );

          const payload = {
            title: file.name.replace(/\.[^.]+$/, ''),
            tags: orderedTags.map((t) => t.name),
            genre: orderedTags[0]?.name || '',
            comments: file.notes,
            rating: file.rating,
            bpm: file.bpm,
            musicalKey: file.musicalKey,
          };

          const updatedBuffer =
            file.extension === 'WAV'
              ? writeWavTags(buffer, payload)
              : writeMp3Tags(buffer, payload);

          const writable = await handle.createWritable();
          await writable.write(updatedBuffer);
          await writable.close();

          const freshFile = await handle.getFile();
          player.registerLocalFile(file.id, freshFile);
          updatedSizes.set(file.id, freshFile.size);
          written++;
        } catch {
          failed++;
        }
      }

      if (updatedSizes.size > 0) {
        setFiles((prev) =>
          prev.map((f) =>
            updatedSizes.has(f.id)
              ? { ...f, sizeBytes: updatedSizes.get(f.id)!, lastModified: Date.now() }
              : f
          )
        );
      }

      if (written > 0) {
        const extra: string[] = [];
        if (skipped > 0) extra.push(`${skipped} skipped`);
        if (failed > 0) extra.push(`${failed} failed`);
        showToast(
          `Wrote tags to ${written} file${written === 1 ? '' : 's'} on disk${extra.length ? ` (${extra.join(', ')})` : ''}`,
          failed > 0 ? 'warning' : 'success'
        );
      } else {
        showToast('Could not write tags to the selected file(s). Check write permission.', 'warning');
      }
    } finally {
      setIsWritingTags(false);
    }
  }, [player, selectedFiles, showToast, tagsById]);

  // Row selection (single, Ctrl, Shift range)
  const handleRowSelect = useCallback(
    (fileId: string, modifiers: { shift: boolean; ctrl: boolean }) => {
      setFocusedId(fileId);

      if (modifiers.shift && lastClickedIdRef.current) {
        const startIdx = visibleFiles.findIndex((f) => f.id === lastClickedIdRef.current);
        const endIdx = visibleFiles.findIndex((f) => f.id === fileId);
        if (startIdx !== -1 && endIdx !== -1) {
          const [lo, hi] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
          const rangeIds = visibleFiles.slice(lo, hi + 1).map((f) => f.id);
          setSelectedIds(rangeIds);
          return;
        }
      }

      if (modifiers.ctrl) {
        setSelectedIds((prev) =>
          prev.includes(fileId) ? prev.filter((id) => id !== fileId) : [...prev, fileId]
        );
        lastClickedIdRef.current = fileId;
        return;
      }

      setSelectedIds([fileId]);
      lastClickedIdRef.current = fileId;

      if (autoPlayOnSelect) {
        const target = files.find((f) => f.id === fileId);
        if (target) void player.playFile(target);
      }
    },
    [autoPlayOnSelect, files, player, visibleFiles]
  );

  const handleSort = useCallback((field: SortField) => {
    setSortField((prev) => {
      if (prev === field) {
        setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
        return prev;
      }
      setSortDirection('asc');
      return field;
    });
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) return;
    const prevFiles = files;
    const idSet = new Set(selectedIds);
    setFiles((prev) => prev.filter((f) => !idSet.has(f.id)));
    if (player.playingId && idSet.has(player.playingId)) {
      player.stop();
    }
    setSelectedIds([]);
    setFocusedId(null);
    showToast(`Removed ${idSet.size} sound file${idSet.size === 1 ? '' : 's'}`, 'neutral', () => {
      setFiles(prevFiles);
    });
  }, [files, player, selectedIds, showToast]);

  const handleStepTrack = useCallback(
    (delta: number) => {
      if (visibleFiles.length === 0) return;
      const curId = activePlaybackFile?.id ?? focusedId;
      const idx = visibleFiles.findIndex((f) => f.id === curId);
      const nextIdx =
        idx === -1
          ? 0
          : (idx + delta + visibleFiles.length) % visibleFiles.length;
      const nextFile = visibleFiles[nextIdx];
      setFocusedId(nextFile.id);
      setSelectedIds([nextFile.id]);
      lastClickedIdRef.current = nextFile.id;
      void player.playFile(nextFile);
    },
    [activePlaybackFile, focusedId, player, visibleFiles]
  );

  // Global keyboard shortcuts (Space, Arrows, 1-9 favorite tags, /, Ctrl+A, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        setTagManagerOpen(false);
        setExportModalOpen(false);
        setShortcutsOpen(false);
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        if (visibleFiles.length > 0) {
          e.preventDefault();
          setSelectedIds(visibleFiles.map((f) => f.id));
        }
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        if (activePlaybackFile) {
          void player.togglePlay(activePlaybackFile);
        }
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (visibleFiles.length === 0) return;
        const idx = visibleFiles.findIndex((f) => f.id === (focusedId ?? selectedIds[0]));
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          idx === -1 ? 0 : Math.max(0, Math.min(visibleFiles.length - 1, idx + delta));
        const nextFile = visibleFiles[nextIdx];
        setFocusedId(nextFile.id);
        setSelectedIds([nextFile.id]);
        lastClickedIdRef.current = nextFile.id;
        if (autoPlayOnSelect) {
          void player.playFile(nextFile);
        }
        return;
      }

      if (e.key >= '1' && e.key <= '9' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = favoriteTags[Number(e.key) - 1];
        if (tag && selectedIds.length > 0) {
          e.preventDefault();
          handleToggleTagOnSelected(tag.id);
          showToast(`Toggled tag "${tag.name}"`);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePlaybackFile,
    autoPlayOnSelect,
    favoriteTags,
    focusedId,
    handleToggleTagOnSelected,
    player,
    selectedIds,
    showToast,
    visibleFiles,
  ]);

  // JSON Import handler
  const handleJsonImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as LibrarySnapshot;
        if (!Array.isArray(data.folders) || !Array.isArray(data.tags) || !Array.isArray(data.files)) {
          throw new Error('Invalid format');
        }
        setRootDriveLabel(data.rootDriveLabel || DEFAULT_DRIVE_LABEL);
        setFolders(data.folders);
        setTags(ensureUniqueTagColors(data.tags));
        setFiles(data.files);
        setSelectedIds(data.files[0] ? [data.files[0].id] : []);
        setFocusedId(data.files[0]?.id ?? null);
        setExportModalOpen(false);
        showToast(`Imported ${data.files.length} sound records`, 'success');
      } catch {
        showToast('Could not read backup JSON file.', 'warning');
      }
    };
    reader.readAsText(file);
  };

  // Drag & drop audio files from Windows Explorer anywhere onto the app
  const handleWindowDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      if (!isDraggingFiles) setIsDraggingFiles(true);
    }
  };

  const handleWindowDrop = (e: React.DragEvent) => {
    setIsDraggingFiles(false);
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    if (e.dataTransfer.types.includes('application/x-waveshelf-files')) return;
    e.preventDefault();
    const dropped = Array.from(e.dataTransfer.files).map((file) => ({
      file,
      pathSegments: [],
    }));
    void importAudioEntries(dropped);
  };

  const hasActiveFilters =
    selectedTagIds.length > 0 || activeSmartView === 'starred' || activeSmartView === 'untagged';

  return (
    <div
      className="h-screen w-full flex flex-col overflow-hidden bg-[#F5F6F8] dark:bg-[#0D1117] text-[#14171F] dark:text-[#E6E9EF]"
      onDragOver={handleWindowDragOver}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFiles(false);
      }}
      onDrop={handleWindowDrop}
    >
      {/* Clean 3-zone Top Bar */}
      <header className="h-12 shrink-0 px-4 sm:px-5 flex items-center justify-between gap-8 bg-white dark:bg-[#13171F] border-b border-[#DCE1E8] dark:border-[#242B37]">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveSmartView('all');
            setSelectedFolderId(null);
            setSelectedTagIds([]);
          }}
          className="font-display text-[17px] font-bold tracking-tight text-[#14171F] dark:text-[#F1F5F9] whitespace-nowrap shrink-0"
        >
          WaveShelf
        </a>

        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#5B6574] dark:text-[#94A3B8]">
          <button
            type="button"
            onClick={() => {
              setActiveSmartView('all');
              setSelectedFolderId(null);
            }}
            className={`hover:text-[#14171F] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 ${
              activeSmartView === 'all' ? 'text-[#0067C0] dark:text-[#4CC2FF]' : ''
            }`}
          >
            All Sounds
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSmartView('starred');
              setSelectedFolderId(null);
            }}
            className={`hover:text-[#14171F] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 ${
              activeSmartView === 'starred' ? 'text-[#0067C0] dark:text-[#4CC2FF]' : ''
            }`}
          >
            Starred
          </button>
          <button
            type="button"
            onClick={() => setTagManagerOpen(true)}
            className="hover:text-[#14171F] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
          >
            Favorite Tags
          </button>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="hover:text-[#14171F] dark:hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Shortcuts</span>
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setTagManagerOpen(true)}
            className="h-8 px-3.5 rounded bg-[#14171F] dark:bg-[#E6E9EF] text-white dark:text-[#0F131A] text-[12.5px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            Manage Tags
          </button>
        </div>
      </header>

      {/* Main 3-pane Windows 10 Explorer workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <FolderSidebar
          width={paneWidths.left}
          rootDriveLabel={rootDriveLabel}
          folders={folders}
          tags={tags}
          filesCountByFolder={filesCountByFolder}
          recursiveCountByFolder={recursiveCountByFolder}
          fileCountByTag={fileCountByTag}
          smartCounts={smartCounts}
          activeSmartView={activeSmartView}
          selectedFolderId={selectedFolderId}
          selectedTagIds={selectedTagIds}
          tagFilterMode={tagFilterMode}
          onSelectSmartView={(view) => {
            setActiveSmartView(view);
            setSelectedFolderId(null);
          }}
          onSelectFolder={(folderId) => {
            setActiveSmartView(null);
            setSelectedFolderId(folderId);
          }}
          onToggleTagFilter={(tagId) =>
            setSelectedTagIds((prev) =>
              prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
            )
          }
          onClearTagFilters={() => setSelectedTagIds([])}
          onChangeTagFilterMode={setTagFilterMode}
          onToggleFavoriteTag={handleToggleFavoriteTag}
          onCreateFolder={handleCreateFolder}
          onRenameFolder={handleRenameFolder}
          onDeleteFolder={handleDeleteFolder}
          onDropFilesToFolder={handleMoveFilesToFolder}
          onOpenTagManager={() => setTagManagerOpen(true)}
          onQuickCreateTag={(name, fav) => handleCreateTag(name, fav, false)}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <ResizeHandle
          side="left"
          ariaLabel="Resize folder sidebar"
          onResize={(dx) =>
            setPaneWidths((prev) => ({
              ...prev,
              left: Math.max(180, Math.min(640, prev.left + dx)),
            }))
          }
          onReset={() =>
            setPaneWidths((prev) => ({ ...prev, left: DEFAULT_PANE_WIDTHS.left }))
          }
        />

        {/* Center workspace column */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <Toolbar
            breadcrumbFolders={breadcrumbFolders}
            activeSmartView={activeSmartView}
            searchQuery={searchQuery}
            searchInputRef={searchInputRef}
            includeSubfolders={includeSubfolders}
            selectedCount={selectedIds.length}
            visibleCount={visibleFiles.length}
            isDark={isDark}
            onSearchChange={setSearchQuery}
            onSelectFolder={(id) => {
              setActiveSmartView(null);
              setSelectedFolderId(id);
            }}
            onSelectSmartView={(view) => {
              setActiveSmartView(view);
              setSelectedFolderId(null);
            }}
            onToggleIncludeSubfolders={() => setIncludeSubfolders((v) => !v)}
            onOpenFolder={handleOpenLocalFolder}
            onAddFiles={() => fileInputRef.current?.click()}
            onOpenExport={() => setExportModalOpen(true)}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            onDeleteSelected={handleDeleteSelected}
            onOpenTagManager={() => setTagManagerOpen(true)}
          />

          {/* Compact favorite tags quick-apply strip for smaller screens where inspector is hidden */}
          {selectedIds.length > 0 && favoriteTags.length > 0 && (
            <div className="lg:hidden shrink-0 px-3 py-2 flex items-center gap-1.5 overflow-x-auto bg-[#F8FAFC] dark:bg-[#141820] border-b border-[#DCE1E8] dark:border-[#242B37]">
              <Star className="w-3.5 h-3.5 text-[#C68A1E] dark:text-[#F0B442] shrink-0 fill-current" />
              {favoriteTags.map((tag) => {
                const allHave = selectedFiles.every((f) => f.tagIds.includes(tag.id));
                const color = getTagBubbleColor(tag);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleToggleTagOnSelected(tag.id)}
                    style={{
                      backgroundColor: allHave ? color : 'transparent',
                      borderColor: color,
                      borderWidth: '2px',
                      borderStyle: 'solid',
                    }}
                    className={`h-7 px-3 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 transition-all ${
                      allHave ? 'text-black' : 'text-[#14171F] dark:text-white hover:opacity-85'
                    }`}
                  >
                    {tag.name}
                  </button>
                );
              })}
            </div>
          )}

          <FileTable
            files={visibleFiles}
            foldersById={foldersById}
            tagsById={tagsById}
            selectedIds={selectedIds}
            focusedId={focusedId}
            playingId={player.playingId}
            isPlaying={player.isPlaying}
            sortField={sortField}
            sortDirection={sortDirection}
            isLoading={isImporting}
            searchQuery={searchQuery}
            hasActiveFilters={hasActiveFilters}
            onSort={handleSort}
            onRowSelect={handleRowSelect}
            onToggleCheckbox={(fileId) =>
              setSelectedIds((prev) =>
                prev.includes(fileId) ? prev.filter((id) => id !== fileId) : [...prev, fileId]
              )
            }
            onToggleSelectAll={() => {
              const allSelected =
                visibleFiles.length > 0 && visibleFiles.every((f) => selectedIds.includes(f.id));
              setSelectedIds(allSelected ? [] : visibleFiles.map((f) => f.id));
            }}
            onTogglePlay={(file) => {
              setFocusedId(file.id);
              if (!selectedIds.includes(file.id)) setSelectedIds([file.id]);
              void player.togglePlay(file);
            }}
            onToggleStarFile={(fileId) =>
              setFiles((prev) =>
                prev.map((f) => (f.id === fileId ? { ...f, starred: !f.starred } : f))
              )
            }
            onClearFilters={() => {
              setSearchQuery('');
              setSelectedTagIds([]);
              setActiveSmartView('all');
              setSelectedFolderId(null);
            }}
            onAddFiles={() => fileInputRef.current?.click()}
            onOpenFolder={handleOpenLocalFolder}
          />
        </main>

        <ResizeHandle
          side="right"
          ariaLabel="Resize tag inspector panel"
          onResize={(dx) =>
            setPaneWidths((prev) => ({
              ...prev,
              right: Math.max(240, Math.min(580, prev.right + dx)),
            }))
          }
          onReset={() =>
            setPaneWidths((prev) => ({ ...prev, right: DEFAULT_PANE_WIDTHS.right }))
          }
        />

        <InspectorPane
          width={paneWidths.right}
          rootDriveLabel={rootDriveLabel}
          selectedFiles={selectedFiles}
          folders={folders}
          foldersById={foldersById}
          tags={tags}
          playingId={player.playingId}
          isPlaying={player.isPlaying}
          currentTime={player.currentTime}
          duration={player.duration}
          isDark={isDark}
          onTogglePlay={(file) => void player.togglePlay(file)}
          onSeekRatio={(ratio) => {
            const inspected = selectedFiles[0];
            if (!inspected) return;
            const targetDur =
              player.playingId === inspected.id && player.duration > 0
                ? player.duration
                : inspected.duration;
            if (player.playingId !== inspected.id) {
              void player.playFile(inspected, ratio * targetDur);
            } else {
              player.seek(ratio * targetDur);
            }
          }}
          onToggleTagOnSelected={handleToggleTagOnSelected}
          onToggleFavoriteTag={handleToggleFavoriteTag}
          onCreateAndApplyTag={(name, favorite) => handleCreateTag(name, favorite, true)}
          onMoveSelectedToFolder={(folderId) => handleMoveFilesToFolder(selectedIds, folderId)}
          onUpdateSelectedFile={(fileId, patch) =>
            setFiles((prev) =>
              prev.map((f) => (f.id === fileId ? { ...f, ...patch } : f))
            )
          }
          onSetRatingForSelected={(rating) => {
            const idSet = new Set(selectedIds);
            setFiles((prev) =>
              prev.map((f) => (idSet.has(f.id) ? { ...f, rating } : f))
            );
          }}
          onToggleStarForSelected={() => {
            const idSet = new Set(selectedIds);
            const allStarred = selectedFiles.every((f) => f.starred);
            setFiles((prev) =>
              prev.map((f) => (idSet.has(f.id) ? { ...f, starred: !allStarred } : f))
            );
          }}
          onClearSelection={() => setSelectedIds([])}
          writableSelectedCount={
            // handleVersion ensures memoization updates when writable handles are attached
            handleVersion >= 0
              ? selectedFiles.filter(
                  (f) =>
                    f.source === 'local' &&
                    canWriteFormat(f.extension) &&
                    typeof fileHandleMapRef.current.get(f.id)?.createWritable === 'function'
                ).length
              : 0
          }
          isWritingTags={isWritingTags}
          onWriteTagsToFiles={() => void handleWriteTagsToSelected()}
          canSkipTrack={visibleFiles.length > 0}
          onNextTrack={() => handleStepTrack(1)}
        />
      </div>

      {/* Bottom docked playback transport */}
      <TransportBar
        activeFile={activePlaybackFile}
        isPlaying={player.isPlaying}
        currentTime={
          activePlaybackFile && player.playingId === activePlaybackFile.id ? player.currentTime : 0
        }
        duration={
          activePlaybackFile && player.playingId === activePlaybackFile.id
            ? player.duration
            : activePlaybackFile?.duration ?? 0
        }
        volume={player.volume}
        loop={player.loop}
        autoPlayOnSelect={autoPlayOnSelect}
        startAt20Percent={startAt20Percent}
        isDark={isDark}
        onTogglePlay={() => {
          if (activePlaybackFile) void player.togglePlay(activePlaybackFile);
        }}
        onPrev={() => handleStepTrack(-1)}
        onNext={() => handleStepTrack(1)}
        onSeekRatio={(ratio) => {
          if (!activePlaybackFile) return;
          const targetDur = player.duration > 0 ? player.duration : activePlaybackFile.duration;
          if (player.playingId !== activePlaybackFile.id) {
            void player.playFile(activePlaybackFile, ratio * targetDur);
          } else {
            player.seek(ratio * targetDur);
          }
        }}
        onVolumeChange={player.setVolume}
        onToggleLoop={() => player.setLoop(!player.loop)}
        onToggleAutoPlay={() => setAutoPlayOnSelect((v) => !v)}
        onToggleStartAt20Percent={() => setStartAt20Percent((v) => !v)}
      />

      {/* Hidden local file/folder/JSON inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aiff,.aif"
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []).map((file) => ({
            file,
            pathSegments: [],
          }));
          e.target.value = '';
          if (picked.length > 0) void importAudioEntries(picked);
        }}
      />
      <input
        ref={dirInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        className="hidden"
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (picked.length === 0) return;
          const entries = picked.map((file) => {
            const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath ?? '';
            const parts = rel ? rel.split('/').slice(0, -1) : [];
            return { file, pathSegments: parts };
          });
          const rootName = entries[0]?.pathSegments[0];
          void importAudioEntries(entries, rootName);
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleJsonImport}
      />

      {/* Drag & drop overlay for local audio files */}
      {isDraggingFiles && (
        <div
          className="fixed inset-0 z-50 bg-[#0067C0]/12 dark:bg-[#4CC2FF]/12 backdrop-blur-[1px] flex items-center justify-center p-6 pointer-events-none"
        >
          <div className="px-8 py-6 rounded-lg border-2 border-dashed border-[#0067C0] dark:border-[#4CC2FF] bg-white dark:bg-[#141820] shadow-xl text-center space-y-2">
            <Upload className="w-7 h-7 mx-auto text-[#0067C0] dark:text-[#4CC2FF]" />
            <div className="font-display text-[15px] font-semibold text-[#14171F] dark:text-[#E6E9EF]">
              Drop audio files to add to library
            </div>
            <p className="text-[12.5px] text-[#64748B] dark:text-[#8E99AB]">
              Supports WAV, MP3, FLAC, OGG, M4A, and AIFF
            </p>
          </div>
        </div>
      )}

      {/* Modals */}
      <TagManagerModal
        open={tagManagerOpen}
        tags={tags}
        fileCountByTag={fileCountByTag}
        onClose={() => setTagManagerOpen(false)}
        onCreateTag={(name, fav) => handleCreateTag(name, fav, false)}
        onRenameTag={handleRenameTag}
        onChangeTagColor={handleChangeTagColor}
        onToggleFavorite={handleToggleFavoriteTag}
        onDeleteTag={handleDeleteTag}
      />

      <ExportModal
        open={exportModalOpen}
        rootDriveLabel={rootDriveLabel}
        fileCount={files.length}
        folderCount={folders.length}
        tagCount={tags.length}
        onClose={() => setExportModalOpen(false)}
        onExportJson={() => {
          exportLibraryJson({ rootDriveLabel, folders, tags, files });
          showToast('Exported JSON library backup', 'success');
        }}
        onExportCsv={() => {
          exportLibraryCsv({ rootDriveLabel, folders, tags, files });
          showToast('Exported CSV metadata spreadsheet', 'success');
        }}
        onExportPowerShell={(targetRoot) => {
          exportWindowsPowerShellScript({ rootDriveLabel, folders, tags, files }, targetRoot);
          showToast('Downloaded Windows PowerShell (.ps1) script', 'success');
        }}
        onImportJson={() => jsonInputRef.current?.click()}
        onResetSampleLibrary={() => {
          clearLibraryState();
          setRootDriveLabel(DEFAULT_DRIVE_LABEL);
          setFolders(SEED_FOLDERS);
          setTags(SEED_TAGS);
          setFiles(SEED_FILES);
          setSelectedFolderId(null);
          setActiveSmartView('all');
          setSelectedTagIds([]);
          setSearchQuery('');
          setSelectedIds([SEED_FILES[0].id]);
          setFocusedId(SEED_FILES[0].id);
          setExportModalOpen(false);
          showToast('Restored default sample library');
        }}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <OfflineIndicator />

      {/* Toast notifications with Undo */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto h-9 px-3.5 rounded-md border border-[#2C3544] bg-[#1A202B] dark:bg-[#E6E9EF] text-white dark:text-[#0F131A] shadow-lg text-[12.5px] flex items-center gap-3 whitespace-nowrap"
            >
              <span>{toast.text}</span>
              {toast.undoAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.undoAction?.();
                    setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                  }}
                  className="font-semibold text-[#7CD0FF] dark:text-[#0067C0] hover:underline"
                >
                  Undo
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
