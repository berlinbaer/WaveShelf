export type AudioFormat = 'WAV' | 'MP3' | 'FLAC' | 'OGG' | 'M4A' | 'AIFF';

export type SmartView = 'all' | 'starred' | 'untagged' | 'recent';

export type SynthPreset =
  | 'sub_impact'
  | 'metal_slam'
  | 'glass_shatter'
  | 'rain_loop'
  | 'city_wind'
  | 'forest_breeze'
  | 'ui_confirm'
  | 'ui_error'
  | 'ui_hover'
  | 'footstep_wood'
  | 'footstep_gravel'
  | 'door_latch'
  | 'synth_pad'
  | 'bass_pulse'
  | 'drum_groove'
  | 'vinyl_crackle'
  | 'radio_chime'
  | 'notify_bell';

export interface FolderNode {
  id: string;
  name: string;
  parentId: string | null;
  windowsDrivePath: string;
  createdAt: number;
  source?: 'sample' | 'local';
}

export interface TagItem {
  id: string;
  name: string;
  favorite: boolean;
  color: string;
  usageCount?: number;
  createdAt: number;
}

export interface SoundFile {
  id: string;
  name: string;
  extension: AudioFormat;
  folderId: string;
  relativePath: string;
  duration: number; // seconds
  sampleRate: number; // Hz
  bitDepth: number; // bits
  channels: number; // 1 mono, 2 stereo
  sizeBytes: number;
  tagIds: string[];
  starred: boolean;
  rating: number; // 0 to 5
  bpm: number | null;
  musicalKey: string;
  notes: string;
  dateAdded: number;
  lastModified: number;
  peaks: number[]; // normalized 0..1 waveform preview peaks
  source: 'sample' | 'local';
  synthPreset?: SynthPreset;
}

export type SortField =
  | 'name'
  | 'extension'
  | 'duration'
  | 'sampleRate'
  | 'sizeBytes'
  | 'folder'
  | 'rating'
  | 'dateAdded';

export type SortDirection = 'asc' | 'desc';

export type TagFilterMode = 'OR' | 'AND';

export interface LibrarySnapshot {
  version: number;
  exportedAt: string;
  rootDriveLabel: string;
  folders: FolderNode[];
  tags: TagItem[];
  files: SoundFile[];
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'success' | 'warning';
  undoAction?: () => void;
}
