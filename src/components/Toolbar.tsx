import React, { RefObject } from 'react';
import {
  ChevronRight,
  Download,
  FolderOpen,
  FolderTree,
  Menu,
  Moon,
  Search,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FolderNode, SmartView } from '../types/library';
import { PWAInstallButton } from './PWAInstallButton';

interface ToolbarProps {
  breadcrumbFolders: FolderNode[];
  activeSmartView: SmartView | null;
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  includeSubfolders: boolean;
  selectedCount: number;
  visibleCount: number;
  isDark: boolean;
  onSearchChange: (q: string) => void;
  onSelectFolder: (id: string) => void;
  onSelectSmartView: (view: SmartView) => void;
  onToggleIncludeSubfolders: () => void;
  onOpenFolder: () => void;
  onAddFiles: () => void;
  onOpenExport: () => void;
  onOpenMobileSidebar: () => void;
  onToggleTheme: () => void;
  onDeleteSelected: () => void;
  onOpenTagManager: () => void;
}

const SMART_LABELS: Record<SmartView, string> = {
  all: 'All sounds',
  starred: 'Starred',
  untagged: 'Untagged',
  recent: 'Recently added',
};

export function Toolbar({
  breadcrumbFolders,
  activeSmartView,
  searchQuery,
  searchInputRef,
  includeSubfolders,
  selectedCount,
  visibleCount,
  isDark,
  onSearchChange,
  onSelectFolder,
  onSelectSmartView,
  onToggleIncludeSubfolders,
  onOpenFolder,
  onAddFiles,
  onOpenExport,
  onOpenMobileSidebar,
  onToggleTheme,
  onDeleteSelected,
  onOpenTagManager,
}: ToolbarProps) {
  return (
    <div className="shrink-0 bg-white dark:bg-[#13171F] border-b border-[#DCE1E8] dark:border-[#242B37]">
      {/* Row 1: Breadcrumb & file actions */}
      <div className="h-12 px-3 sm:px-4 flex items-center justify-between gap-3 border-b border-[#EEF1F5] dark:border-[#1E242E]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open folders and tags"
            className="lg:hidden w-8 h-8 flex items-center justify-center rounded hover:bg-[#F1F5F9] dark:hover:bg-[#1E242E] text-[#334155] dark:text-[#CBD5E1] shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <nav aria-label="Folder path" className="flex items-center gap-1 text-[13px] min-w-0 overflow-hidden">
            {activeSmartView ? (
              <span className="font-display font-semibold text-[#14171F] dark:text-[#E6E9EF] truncate whitespace-nowrap">
                {SMART_LABELS[activeSmartView]}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSelectSmartView('all')}
                  className="text-[#5B6574] dark:text-[#94A3B8] hover:text-[#14171F] dark:hover:text-[#E6E9EF] whitespace-nowrap shrink-0 transition-colors"
                >
                  Library
                </button>
                {breadcrumbFolders.map((folder, index) => {
                  const isLast = index === breadcrumbFolders.length - 1;
                  return (
                    <React.Fragment key={folder.id}>
                      <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                      <button
                        type="button"
                        onClick={() => onSelectFolder(folder.id)}
                        className={`truncate whitespace-nowrap ${
                          isLast
                            ? 'font-display font-semibold text-[#14171F] dark:text-[#E6E9EF]'
                            : 'text-[#5B6574] dark:text-[#94A3B8] hover:text-[#14171F] dark:hover:text-[#E6E9EF]'
                        }`}
                      >
                        {folder.name}
                      </button>
                    </React.Fragment>
                  );
                })}
              </>
            )}
            <span className="ml-2 text-[12px] font-mono tabular-nums text-[#64748B] dark:text-[#8E99AB] whitespace-nowrap shrink-0 hidden sm:inline">
              {visibleCount} item{visibleCount === 1 ? '' : 's'}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenFolder}
            title="Add a folder and its subfolder tree from your drive"
            className="h-8 px-3 rounded bg-[#0067C0] dark:bg-[#4CC2FF] text-white dark:text-[#0B121E] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[#0058A6] dark:hover:bg-[#6AD0FF] transition-colors whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Add folder</span>
          </button>

          <button
            type="button"
            onClick={onAddFiles}
            className="h-8 px-2.5 sm:px-3 rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#191F29] text-[#1E293B] dark:text-[#E2E8F0] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[#F5F7FA] dark:hover:bg-[#222936] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add files</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            title="Export tags, CSV, or Windows PowerShell script"
            className="h-8 px-2.5 sm:px-3 rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#191F29] text-[#1E293B] dark:text-[#E2E8F0] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[#F5F7FA] dark:hover:bg-[#222936] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Export</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Light theme' : 'Dark theme'}
            className="w-8 h-8 flex items-center justify-center rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#191F29] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F5F7FA] dark:hover:bg-[#222936] transition-colors shrink-0"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Row 2: Search, subfolder toggle & selection actions */}
      <div className="h-11 px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md min-w-0">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search sounds, tags, notes, or format..."
            aria-label="Search sounds, tags, notes, or format"
            className="w-full h-8 pl-8 pr-7 text-[12.5px] rounded border border-[#D4DAE3] dark:border-[#2C3544] bg-[#F8FAFC] dark:bg-[#0F131A] text-[#14171F] dark:text-[#E6E9EF] placeholder:text-[#7C8798] focus:bg-white dark:focus:bg-[#0D1117] focus:border-[#0067C0] dark:focus:border-[#4CC2FF] outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#14171F] dark:hover:text-[#E6E9EF]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!activeSmartView && (
            <button
              type="button"
              onClick={onToggleIncludeSubfolders}
              className={`h-7 px-2.5 rounded text-[12px] inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                includeSubfolders
                  ? 'bg-[#E3EEF8] dark:bg-[#1D3247] border-[#0067C0]/40 dark:border-[#4CC2FF]/40 text-[#004A8C] dark:text-[#7CD0FF]'
                  : 'bg-transparent border-[#D4DAE3] dark:border-[#2C3544] text-[#5B6574] dark:text-[#94A3B8] hover:bg-[#F5F7FA] dark:hover:bg-[#1E242E]'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Include subfolders</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenTagManager}
            className="h-7 px-2.5 rounded text-[12px] border border-[#D4DAE3] dark:border-[#2C3544] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F5F7FA] dark:hover:bg-[#1E242E] transition-colors whitespace-nowrap shrink-0 hidden sm:inline-flex items-center lg:hidden"
          >
            Tags
          </button>

          {selectedCount > 0 && (
            <button
              type="button"
              onClick={onDeleteSelected}
              className="h-7 px-2.5 rounded text-[12px] border border-[#E5B8B8] dark:border-[#5C2626] text-[#B91C1C] dark:text-[#F87171] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#3B1818] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove ({selectedCount})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
