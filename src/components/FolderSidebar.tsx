import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { FolderNode, SmartView, TagFilterMode, TagItem } from '../types/library';
import { getTagBubbleColor } from '../utils/tagColors';

interface FolderSidebarProps {
  width?: number;
  folders: FolderNode[];
  tags: TagItem[];
  filesCountByFolder: Map<string, number>;
  recursiveCountByFolder: Map<string, number>;
  fileCountByTag: Map<string, number>;
  smartCounts: {
    all: number;
    starred: number;
    untagged: number;
    recent: number;
  };
  activeSmartView: SmartView | null;
  selectedFolderId: string | null;
  selectedTagIds: string[];
  tagFilterMode: TagFilterMode;
  expandRequest: { ids: string[]; nonce: number } | null;
  onSelectSmartView: (view: SmartView) => void;
  onSelectFolder: (folderId: string) => void;
  onToggleTagFilter: (tagId: string) => void;
  onClearTagFilters: () => void;
  onChangeTagFilterMode: (mode: TagFilterMode) => void;
  onToggleFavoriteTag: (tagId: string) => void;
  onAddDriveFolder: () => void;
  onCreateFolder: (parentId: string | null, name: string) => void;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onDropFilesToFolder: (fileIds: string[], folderId: string) => void;
  onOpenTagManager: () => void;
  onQuickCreateTag: (name: string, favorite: boolean) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function FolderSidebar({
  width = 268,
  folders,
  tags,
  filesCountByFolder,
  recursiveCountByFolder,
  fileCountByTag,
  smartCounts,
  activeSmartView,
  selectedFolderId,
  selectedTagIds,
  tagFilterMode,
  expandRequest,
  onSelectSmartView,
  onSelectFolder,
  onToggleTagFilter,
  onClearTagFilters,
  onChangeTagFilterMode,
  onToggleFavoriteTag,
  onAddDriveFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onDropFilesToFolder,
  onOpenTagManager,
  onQuickCreateTag,
  mobileOpen,
  onCloseMobile,
}: FolderSidebarProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(folders.filter((f) => f.parentId === null).map((f) => f.id))
  );
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [menuFolderId, setMenuFolderId] = useState<string | null>(null);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [creatingUnderParentId, setCreatingUnderParentId] = useState<string | null | undefined>(undefined);
  const [newFolderDraft, setNewFolderDraft] = useState('');
  const [showAllTags, setShowAllTags] = useState(true);
  const [newTagDraft, setNewTagDraft] = useState('');
  const [addingTag, setAddingTag] = useState(false);

  // Auto-expand newly added or relinked drive folder trees
  useEffect(() => {
    if (!expandRequest || expandRequest.ids.length === 0) return;
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const id of expandRequest.ids) next.add(id);
      return next;
    });
  }, [expandRequest]);

  const childrenMap = useMemo(() => {
    const map = new Map<string | null, FolderNode[]>();
    const validIds = new Set(folders.map((f) => f.id));
    for (const folder of folders) {
      // Treat orphaned folders whose parent was removed as root nodes so they never disappear
      const key = folder.parentId && validIds.has(folder.parentId) ? folder.parentId : null;
      const list = map.get(key) ?? [];
      list.push(folder);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        // Keep real drive folders grouped before built-in sample folders at root level
        if (a.parentId === null && b.parentId === null) {
          const aLocal = a.source === 'local' ? 0 : 1;
          const bLocal = b.source === 'local' ? 0 : 1;
          if (aLocal !== bLocal) return aLocal - bLocal;
        }
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      });
    }
    return map;
  }, [folders]);

  const expandableFolderIds = useMemo(
    () => folders.filter((f) => (childrenMap.get(f.id)?.length ?? 0) > 0).map((f) => f.id),
    [childrenMap, folders]
  );

  const allExpanded =
    expandableFolderIds.length > 0 && expandableFolderIds.every((id) => expandedIds.has(id));

  const favoriteTags = useMemo(
    () => tags.filter((t) => t.favorite).sort((a, b) => a.name.localeCompare(b.name)),
    [tags]
  );

  const otherTags = useMemo(
    () => tags.filter((t) => !t.favorite).sort((a, b) => a.name.localeCompare(b.name)),
    [tags]
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const commitNewFolder = () => {
    const trimmed = newFolderDraft.trim();
    if (trimmed && creatingUnderParentId !== undefined) {
      onCreateFolder(creatingUnderParentId, trimmed);
      if (creatingUnderParentId) {
        setExpandedIds((prev) => new Set(prev).add(creatingUnderParentId));
      }
    }
    setCreatingUnderParentId(undefined);
    setNewFolderDraft('');
  };

  const commitRenameFolder = () => {
    const trimmed = renameDraft.trim();
    if (trimmed && renamingFolderId) {
      onRenameFolder(renamingFolderId, trimmed);
    }
    setRenamingFolderId(null);
    setRenameDraft('');
  };

  const commitQuickTag = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTagDraft.trim();
    if (!trimmed) return;
    onQuickCreateTag(trimmed, true);
    setNewTagDraft('');
    setAddingTag(false);
  };

  const renderFolderBranch = (parentId: string | null, depth: number) => {
    const list = childrenMap.get(parentId) ?? [];
    return list.map((folder) => {
      const children = childrenMap.get(folder.id) ?? [];
      const isExpanded = expandedIds.has(folder.id);
      const isSelected = !activeSmartView && selectedFolderId === folder.id;
      const isDragOver = dragOverFolderId === folder.id;
      const count = recursiveCountByFolder.get(folder.id) ?? filesCountByFolder.get(folder.id) ?? 0;
      const isRootLocal = depth === 0 && folder.source === 'local';

      return (
        <div key={folder.id}>
          {renamingFolderId === folder.id ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitRenameFolder();
              }}
              className="flex items-center gap-1 pr-2 py-1 pl-1"
            >
              <Folder className="w-4 h-4 shrink-0 text-[#0067C0] dark:text-[#4CC2FF]" />
              <input
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onBlur={commitRenameFolder}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setRenamingFolderId(null);
                    setRenameDraft('');
                  }
                }}
                aria-label="Rename folder"
                className="flex-1 min-w-0 h-7 px-1.5 text-[13px] rounded border border-[#0067C0] dark:border-[#4CC2FF] bg-white dark:bg-[#1A1F28] text-[#14171F] dark:text-[#E6E9EF] outline-none"
              />
            </form>
          ) : (
            <div
              className={`group relative flex items-center gap-1 pr-2 pl-1 h-8 rounded cursor-pointer transition-colors duration-150 ${
                isDragOver
                  ? 'bg-[#0067C0]/15 ring-1 ring-inset ring-[#0067C0] dark:bg-[#4CC2FF]/15 dark:ring-[#4CC2FF]'
                  : isSelected
                    ? 'bg-[#E3EEF8] dark:bg-[#1D3247] text-[#004A8C] dark:text-[#7CD0FF] font-medium'
                    : 'text-[#2C333F] dark:text-[#CBD5E1] hover:bg-[#ECEFF3] dark:hover:bg-[#1E242E]'
              }`}
              title={folder.windowsDrivePath || folder.name}
              onClick={() => {
                onSelectFolder(folder.id);
                onCloseMobile();
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (children.length > 0) toggleExpand(folder.id);
              }}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('application/x-waveshelf-files')) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  setDragOverFolderId(folder.id);
                }
              }}
              onDragLeave={() => {
                if (dragOverFolderId === folder.id) setDragOverFolderId(null);
              }}
              onDrop={(e) => {
                const payload = e.dataTransfer.getData('application/x-waveshelf-files');
                setDragOverFolderId(null);
                if (payload) {
                  e.preventDefault();
                  try {
                    const ids = JSON.parse(payload) as string[];
                    if (Array.isArray(ids) && ids.length > 0) {
                      onDropFilesToFolder(ids, folder.id);
                    }
                  } catch {
                    // ignore invalid drop payload
                  }
                }
              }}
            >
              <button
                type="button"
                aria-label={isExpanded ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpand(folder.id);
                }}
                className={`w-5 h-5 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0 ${
                  children.length === 0 ? 'invisible pointer-events-none' : ''
                }`}
              >
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[#64748B]" />
                )}
              </button>

              {isRootLocal ? (
                <HardDrive
                  className={`w-4 h-4 shrink-0 ${
                    isSelected ? 'text-[#0067C0] dark:text-[#4CC2FF]' : 'text-[#0067C0]/80 dark:text-[#4CC2FF]/80'
                  }`}
                />
              ) : isSelected || isExpanded ? (
                <FolderOpen
                  className={`w-4 h-4 shrink-0 ${
                    isSelected ? 'text-[#0067C0] dark:text-[#4CC2FF]' : 'text-[#C68A1E] dark:text-[#E0A941]'
                  }`}
                />
              ) : (
                <Folder className="w-4 h-4 shrink-0 text-[#C68A1E] dark:text-[#E0A941]" />
              )}

              <span className="flex-1 min-w-0 truncate text-[13px] ml-1">{folder.name}</span>

              <span className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#94A3B8] group-hover:hidden">
                {count}
              </span>

              <button
                type="button"
                aria-label={`Folder actions for ${folder.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuFolderId((cur) => (cur === folder.id ? null : folder.id));
                }}
                className="hidden group-hover:flex items-center justify-center w-6 h-6 rounded hover:bg-black/10 dark:hover:bg-white/10 text-[#475569] dark:text-[#CBD5E1] shrink-0"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {menuFolderId === folder.id && (
                <div
                  className="absolute right-2 top-8 z-30 w-44 rounded-md border border-[#D4DAE3] dark:border-[#2C3544] bg-white dark:bg-[#191E27] shadow-lg py-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isRootLocal && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuFolderId(null);
                        onAddDriveFolder();
                        onCloseMobile();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[12.5px] text-[#1E293B] dark:text-[#E2E8F0] hover:bg-[#F1F5F9] dark:hover:bg-[#232A36]"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#64748B]" />
                      <span>Relink / rescan</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuFolderId(null);
                      setCreatingUnderParentId(folder.id);
                      setNewFolderDraft('');
                      setExpandedIds((prev) => new Set(prev).add(folder.id));
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[12.5px] text-[#1E293B] dark:text-[#E2E8F0] hover:bg-[#F1F5F9] dark:hover:bg-[#232A36]"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>New subfolder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuFolderId(null);
                      setRenamingFolderId(folder.id);
                      setRenameDraft(folder.name);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[12.5px] text-[#1E293B] dark:text-[#E2E8F0] hover:bg-[#F1F5F9] dark:hover:bg-[#232A36]"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>Rename</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuFolderId(null);
                      onDeleteFolder(folder.id);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-[12.5px] text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#451A1A]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove from library</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {((isExpanded && children.length > 0) || creatingUnderParentId === folder.id) && (
            <div className="ml-[14px] pl-[10px] border-l border-[#D4DAE3] dark:border-[#2A3342] space-y-0.5">
              {creatingUnderParentId === folder.id && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitNewFolder();
                  }}
                  className="flex items-center gap-1.5 pr-2 py-1 pl-1"
                >
                  <FolderPlus className="w-4 h-4 shrink-0 text-[#0067C0] dark:text-[#4CC2FF]" />
                  <input
                    autoFocus
                    placeholder="Subfolder name"
                    value={newFolderDraft}
                    onChange={(e) => setNewFolderDraft(e.target.value)}
                    onBlur={commitNewFolder}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setCreatingUnderParentId(undefined);
                        setNewFolderDraft('');
                      }
                    }}
                    className="flex-1 min-w-0 h-7 px-1.5 text-[13px] rounded border border-[#0067C0] dark:border-[#4CC2FF] bg-white dark:bg-[#1A1F28] text-[#14171F] dark:text-[#E6E9EF] outline-none"
                  />
                </form>
              )}

              {isExpanded && children.length > 0 && renderFolderBranch(folder.id, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  const smartItems: Array<{ id: SmartView; label: string; count: number; icon: React.ReactNode }> = [
    { id: 'all', label: 'All sounds', count: smartCounts.all, icon: <HardDrive className="w-4 h-4 shrink-0" /> },
    { id: 'starred', label: 'Starred', count: smartCounts.starred, icon: <Star className="w-4 h-4 shrink-0" /> },
    { id: 'untagged', label: 'Untagged', count: smartCounts.untagged, icon: <Tag className="w-4 h-4 shrink-0" /> },
    { id: 'recent', label: 'Recently added', count: smartCounts.recent, icon: <Clock className="w-4 h-4 shrink-0" /> },
  ];

  const sidebarContent = (
    <aside
      aria-label="Library navigation"
      onClick={() => setMenuFolderId(null)}
      className="h-full flex flex-col bg-[#F9FAFB] dark:bg-[#13171F] border-r border-[#DCE1E8] dark:border-[#242B37] select-none"
    >
      {/* Mobile drawer close row */}
      <div className="flex lg:hidden items-center justify-between px-4 h-12 border-b border-[#DCE1E8] dark:border-[#242B37]">
        <span className="font-display font-semibold text-sm text-[#14171F] dark:text-[#E6E9EF]">
          Folders & Tags
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="p-1.5 rounded hover:bg-[#E2E8F0] dark:hover:bg-[#1E242E]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {/* Smart views */}
        <div>
          <div className="px-2 pb-1.5 text-[12px] font-medium text-[#5B6574] dark:text-[#8E99AB]">
            Library
          </div>
          <div className="space-y-0.5">
            {smartItems.map((item) => {
              const active = activeSmartView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSmartView(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 h-8 rounded text-[13px] transition-colors duration-150 ${
                    active
                      ? 'bg-[#E3EEF8] dark:bg-[#1D3247] text-[#004A8C] dark:text-[#7CD0FF] font-medium'
                      : 'text-[#2C333F] dark:text-[#CBD5E1] hover:bg-[#ECEFF3] dark:hover:bg-[#1E242E]'
                  }`}
                >
                  <span className={active ? 'text-[#0067C0] dark:text-[#4CC2FF]' : 'text-[#64748B] dark:text-[#8E99AB]'}>
                    {item.icon}
                  </span>
                  <span className="flex-1 text-left truncate whitespace-nowrap">{item.label}</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#8E99AB]">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Folder structure */}
        <div>
          <div className="flex items-center justify-between gap-1.5 px-2 pb-1.5">
            <span className="text-[12px] font-medium text-[#5B6574] dark:text-[#8E99AB] truncate">
              Folders
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {expandableFolderIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (allExpanded) {
                      setExpandedIds(new Set());
                    } else {
                      setExpandedIds(new Set(expandableFolderIds));
                    }
                  }}
                  aria-label={allExpanded ? 'Collapse all folders' : 'Expand all folders'}
                  title={allExpanded ? 'Collapse all' : 'Expand all'}
                  className="w-6 h-6 flex items-center justify-center rounded text-[#5B6574] dark:text-[#8E99AB] hover:bg-[#E4E9F0] dark:hover:bg-[#232A36] hover:text-[#14171F] dark:hover:text-[#E6E9EF] transition-colors"
                >
                  {allExpanded ? (
                    <ChevronsDownUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronsUpDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onAddDriveFolder();
                  onCloseMobile();
                }}
                title="Add a folder and its subfolder tree from your drive"
                className="h-6 px-2 flex items-center gap-1 rounded bg-[#0067C0]/10 dark:bg-[#4CC2FF]/15 text-[#0058A6] dark:text-[#7CD0FF] hover:bg-[#0067C0]/20 dark:hover:bg-[#4CC2FF]/25 text-[11.5px] font-medium transition-colors whitespace-nowrap"
              >
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <span>Add folder</span>
              </button>
            </div>
          </div>

          {folders.length === 0 ? (
            <div className="mx-1.5 mt-1 p-3 rounded border border-dashed border-[#CBD5E1] dark:border-[#2C3544] text-center space-y-2">
              <p className="text-[12px] text-[#64748B] dark:text-[#8E99AB] leading-snug">
                No folders added yet.
              </p>
              <button
                type="button"
                onClick={() => {
                  onAddDriveFolder();
                  onCloseMobile();
                }}
                className="h-7 px-3 rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] text-[12px] font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Add folder from drive</span>
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">{renderFolderBranch(null, 0)}</div>
          )}
        </div>

        {/* Favorite Tags (pinned) */}
        <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#222936]">
          <div className="flex items-center justify-between px-2 pb-1.5">
            <span className="text-[12px] font-medium text-[#5B6574] dark:text-[#8E99AB]">
              Favorite tags
            </span>
            <div className="flex items-center gap-0.5">
              {selectedTagIds.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChangeTagFilterMode(tagFilterMode === 'OR' ? 'AND' : 'OR')}
                  title={`Match ${tagFilterMode === 'OR' ? 'any' : 'all'} selected tags`}
                  className="px-1.5 h-5 rounded text-[11px] font-mono text-[#0067C0] dark:text-[#4CC2FF] hover:bg-[#E3EEF8] dark:hover:bg-[#1D3247] transition-colors"
                >
                  {tagFilterMode}
                </button>
              )}
              <button
                type="button"
                onClick={() => setAddingTag((v) => !v)}
                aria-label="Add favorite tag"
                title="Add favorite tag"
                className="w-6 h-6 flex items-center justify-center rounded text-[#5B6574] dark:text-[#8E99AB] hover:bg-[#E4E9F0] dark:hover:bg-[#232A36] hover:text-[#14171F] dark:hover:text-[#E6E9EF] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {addingTag && (
            <form onSubmit={commitQuickTag} className="px-1 pb-2 flex items-center gap-1">
              <input
                autoFocus
                value={newTagDraft}
                onChange={(e) => setNewTagDraft(e.target.value)}
                placeholder="New favorite tag..."
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setAddingTag(false);
                    setNewTagDraft('');
                  }
                }}
                className="flex-1 min-w-0 h-7 px-2 text-[12.5px] rounded border border-[#0067C0] dark:border-[#4CC2FF] bg-white dark:bg-[#1A1F28] text-[#14171F] dark:text-[#E6E9EF] outline-none"
              />
              <button
                type="submit"
                className="h-7 px-2.5 rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] text-[12px] font-medium shrink-0"
              >
                Add
              </button>
            </form>
          )}

          {selectedTagIds.length > 0 && (
            <div className="px-2 pb-1.5 flex items-center justify-between text-[11.5px] text-[#0067C0] dark:text-[#4CC2FF]">
              <span className="truncate">Filtering by {selectedTagIds.length} tag{selectedTagIds.length > 1 ? 's' : ''}</span>
              <button
                type="button"
                onClick={onClearTagFilters}
                className="hover:underline whitespace-nowrap shrink-0 ml-2"
              >
                Clear
              </button>
            </div>
          )}

          <div className="space-y-0.5">
            {favoriteTags.length === 0 ? (
              <p className="px-2 py-1 text-[12px] text-[#64748B] dark:text-[#8E99AB]">
                Star a tag below to pin it here.
              </p>
            ) : (
              favoriteTags.map((tag, idx) => {
                const active = selectedTagIds.includes(tag.id);
                const count = fileCountByTag.get(tag.id) ?? 0;
                return (
                  <div
                    key={tag.id}
                    className={`group flex items-center gap-1.5 px-2 h-8 rounded cursor-pointer transition-colors duration-150 ${
                      active
                        ? 'bg-[#E3EEF8] dark:bg-[#1D3247] text-[#004A8C] dark:text-[#7CD0FF] font-medium'
                        : 'text-[#2C333F] dark:text-[#CBD5E1] hover:bg-[#ECEFF3] dark:hover:bg-[#1E242E]'
                    }`}
                    onClick={() => onToggleTagFilter(tag.id)}
                  >
                    <button
                      type="button"
                      aria-label={`Remove ${tag.name} from favorite tags`}
                      title="Unfavorite tag"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavoriteTag(tag.id);
                      }}
                      className="text-[#C68A1E] dark:text-[#F0B442] hover:scale-110 transition-transform shrink-0"
                    >
                      <Star className="w-3.5 h-3.5 fill-current" />
                    </button>
                    <span className="flex-1 min-w-0 flex items-center">
                      <span
                        className={`inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-[12px] font-medium text-black leading-tight ${
                          active ? 'ring-2 ring-[#0067C0] dark:ring-[#4CC2FF] ring-offset-1 ring-offset-[#E3EEF8] dark:ring-offset-[#1D3247]' : ''
                        }`}
                        style={{ backgroundColor: getTagBubbleColor(tag) }}
                      >
                        {tag.name}
                      </span>
                    </span>
                    {idx < 9 && (
                      <span
                        title={`Press ${idx + 1} to toggle this tag on selected file`}
                        className="hidden group-hover:inline-block text-[10px] font-mono tabular-nums text-[#64748B] dark:text-[#8E99AB] border border-[#CBD5E1] dark:border-[#334155] rounded px-1"
                      >
                        {idx + 1}
                      </span>
                    )}
                    <span className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#8E99AB]">
                      {count}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* All Tags */}
        <div className="pt-3 border-t border-[#E4E8EF] dark:border-[#222936]">
          <div className="flex items-center justify-between px-2 pb-1.5">
            <button
              type="button"
              onClick={() => setShowAllTags((v) => !v)}
              className="flex items-center gap-1 text-[12px] font-medium text-[#5B6574] dark:text-[#8E99AB] hover:text-[#14171F] dark:hover:text-[#E6E9EF]"
            >
              {showAllTags ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              <span>More tags</span>
            </button>
            <button
              type="button"
              onClick={onOpenTagManager}
              className="text-[12px] text-[#0067C0] dark:text-[#4CC2FF] hover:underline whitespace-nowrap shrink-0"
            >
              Manage
            </button>
          </div>

          {showAllTags && (
            <div className="space-y-0.5">
              {otherTags.map((tag) => {
                const active = selectedTagIds.includes(tag.id);
                const count = fileCountByTag.get(tag.id) ?? 0;
                return (
                  <div
                    key={tag.id}
                    className={`group flex items-center gap-1.5 px-2 h-7 rounded cursor-pointer transition-colors duration-150 ${
                      active
                        ? 'bg-[#E3EEF8] dark:bg-[#1D3247] text-[#004A8C] dark:text-[#7CD0FF] font-medium'
                        : 'text-[#3F4856] dark:text-[#B5C0D0] hover:bg-[#ECEFF3] dark:hover:bg-[#1E242E]'
                    }`}
                    onClick={() => onToggleTagFilter(tag.id)}
                  >
                    <button
                      type="button"
                      aria-label={`Favorite ${tag.name}`}
                      title="Pin to favorite tags"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavoriteTag(tag.id);
                      }}
                      className="text-[#94A3B8] hover:text-[#C68A1E] dark:hover:text-[#F0B442] transition-colors shrink-0"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                    <span className="flex-1 min-w-0 flex items-center">
                      <span
                        className={`inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-[11.5px] font-medium text-black leading-tight ${
                          active ? 'ring-2 ring-[#0067C0] dark:ring-[#4CC2FF] ring-offset-1 ring-offset-[#E3EEF8] dark:ring-offset-[#1D3247]' : ''
                        }`}
                        style={{ backgroundColor: getTagBubbleColor(tag) }}
                      >
                        {tag.name}
                      </span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#8E99AB]">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent resizable pane */}
      <div
        className="hidden lg:block shrink-0 h-full overflow-hidden"
        style={{ width: `${width}px` }}
      >
        {sidebarContent}
      </div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={onCloseMobile} />
          <div className="relative w-[280px] max-w-[85vw] h-full shadow-xl z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
