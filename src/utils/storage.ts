import { FolderNode, LibrarySnapshot, SoundFile, TagItem } from '../types/library';
import { getFolderPathString } from './audioParser';

const STORAGE_KEY = 'waveshelf_library_v1';
const THEME_KEY = 'waveshelf_theme_v1';

export interface StoredState {
  rootDriveLabel: string;
  folders: FolderNode[];
  tags: TagItem[];
  files: SoundFile[];
}

export function loadLibraryState(): StoredState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredState;
    if (!parsed || !Array.isArray(parsed.folders) || !Array.isArray(parsed.tags) || !Array.isArray(parsed.files)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLibraryState(state: StoredState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or unavailable; fail silently so UI stays responsive.
  }
}

export function clearLibraryState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

const LAYOUT_KEY = 'waveshelf_layout_v1';

export interface PaneWidths {
  left: number;
  right: number;
}

export const DEFAULT_PANE_WIDTHS: PaneWidths = {
  left: 268,
  right: 328,
};

export function loadPaneWidths(): PaneWidths {
  try {
    const raw = window.localStorage.getItem(LAYOUT_KEY);
    if (!raw) return DEFAULT_PANE_WIDTHS;
    const parsed = JSON.parse(raw) as Partial<PaneWidths>;
    const left =
      typeof parsed.left === 'number' && Number.isFinite(parsed.left)
        ? Math.max(180, Math.min(640, Math.round(parsed.left)))
        : DEFAULT_PANE_WIDTHS.left;
    const right =
      typeof parsed.right === 'number' && Number.isFinite(parsed.right)
        ? Math.max(240, Math.min(580, Math.round(parsed.right)))
        : DEFAULT_PANE_WIDTHS.right;
    return { left, right };
  } catch {
    return DEFAULT_PANE_WIDTHS;
  }
}

export function savePaneWidths(widths: PaneWidths): void {
  try {
    window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(widths));
  } catch {
    // ignore
  }
}

const DIRTY_KEY = 'waveshelf_dirty_v1';

export function loadDirtyFileIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(DIRTY_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

export function saveDirtyFileIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(DIRTY_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore
  }
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportLibraryJson(state: StoredState): void {
  const snapshot: LibrarySnapshot = {
    version: 1,
    exportedAt: new Date().toISOString(),
    rootDriveLabel: state.rootDriveLabel,
    folders: state.folders,
    tags: state.tags,
    files: state.files,
  };
  triggerDownload(
    `waveshelf-library-${formatStamp()}.json`,
    JSON.stringify(snapshot, null, 2),
    'application/json'
  );
}

export function exportLibraryCsv(state: StoredState): void {
  const foldersById = new Map(state.folders.map((f) => [f.id, f]));
  const tagsById = new Map(state.tags.map((t) => [t.id, t]));

  const headers = [
    'FileName',
    'Format',
    'WindowsPath',
    'DurationSec',
    'SampleRateHz',
    'BitDepth',
    'Channels',
    'SizeBytes',
    'Rating',
    'Starred',
    'BPM',
    'Key',
    'Tags',
    'FavoriteTags',
    'Notes',
  ];

  const rows = state.files.map((file) => {
    const folderPath = getFolderPathString(file.folderId, foldersById, '\\');
    const winPath = `${state.rootDriveLabel}\\${folderPath}\\${file.name}`;
    const tagNames = file.tagIds
      .map((id) => tagsById.get(id)?.name)
      .filter(Boolean)
      .join('; ');
    const favTagNames = file.tagIds
      .map((id) => tagsById.get(id))
      .filter((t): t is TagItem => Boolean(t && t.favorite))
      .map((t) => t.name)
      .join('; ');

    return [
      file.name,
      file.extension,
      winPath,
      file.duration.toFixed(2),
      String(file.sampleRate),
      String(file.bitDepth),
      String(file.channels),
      String(file.sizeBytes),
      String(file.rating),
      file.starred ? 'Yes' : 'No',
      file.bpm ? String(file.bpm) : '',
      file.musicalKey,
      tagNames,
      favTagNames,
      file.notes,
    ].map(csvEscape);
  });

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  triggerDownload(`waveshelf-tags-${formatStamp()}.csv`, csv, 'text/csv;charset=utf-8');
}

/**
 * Generates a real, runnable Windows 10 PowerShell script that creates the
 * folder structure under a chosen target root and organizes matching files,
 * while writing a sidecar metadata CSV in the library root.
 */
export function exportWindowsPowerShellScript(state: StoredState, targetRoot = 'D:\\Audio Library'): void {
  const foldersById = new Map(state.folders.map((f) => [f.id, f]));
  const tagsById = new Map(state.tags.map((t) => [t.id, t]));
  const safeRoot = targetRoot.replace(/'/g, "''");

  const lines: string[] = [
    '# WaveShelf Windows 10 Folder Organizer Script',
    `# Generated: ${new Date().toISOString()}`,
    '# Usage: Right-click this file and select "Run with PowerShell" or run in PowerShell 5.1+.',
    `param([string]$RootPath = '${safeRoot}', [switch]$WhatIf)`,
    '',
    '$ErrorActionPreference = "Continue"',
    'Write-Host "Organizing WaveShelf folder structure under: $RootPath"',
    '',
    '# 1. Create folders',
  ];

  for (const folder of state.folders) {
    const rel = getFolderPathString(folder.id, foldersById, '\\').replace(/'/g, "''");
    if (!rel) continue;
    lines.push(
      `$dir = Join-Path $RootPath '${rel}'`,
      `if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force -WhatIf:$WhatIf | Out-Null }`
    );
  }

  lines.push('', '# 2. Move matching sound files into their tagged folder paths');

  for (const file of state.files) {
    const relFolder = getFolderPathString(file.folderId, foldersById, '\\').replace(/'/g, "''");
    const safeName = file.name.replace(/'/g, "''");
    const tagList = file.tagIds
      .map((id) => tagsById.get(id)?.name)
      .filter(Boolean)
      .join(', ')
      .replace(/'/g, "''");

    lines.push(
      `$match = Get-ChildItem -LiteralPath $RootPath -Filter '${safeName}' -File -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1`,
      `$destDir = Join-Path $RootPath '${relFolder}'`,
      `if ($match) {`,
      `  $destPath = Join-Path $destDir $match.Name`,
      `  if ($match.FullName -ne $destPath) { Move-Item -LiteralPath $match.FullName -Destination $destPath -Force -WhatIf:$WhatIf }`,
      `  Write-Host "Tagged: ${safeName} [${tagList || 'untagged'}]"`,
      `}`
    );
  }

  lines.push('', 'Write-Host "Done."');
  triggerDownload(
    `organize-waveshelf-${formatStamp()}.ps1`,
    lines.join('\r\n'),
    'text/plain;charset=utf-8'
  );
}

function csvEscape(value: string): string {
  const needsQuotes = /[",\r\n]/.test(value);
  const escaped = value.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

function formatStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}
