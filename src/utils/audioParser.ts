import { AudioFormat } from '../types/library';
import { extractPeaksFromBuffer } from './audioSynth';

export const AUDIO_EXTENSIONS = new Set([
  'wav',
  'mp3',
  'flac',
  'ogg',
  'm4a',
  'aiff',
  'aif',
]);

export function isAudioFileName(name: string): boolean {
  const dot = name.lastIndexOf('.');
  if (dot === -1) return false;
  const ext = name.slice(dot + 1).toLowerCase();
  return AUDIO_EXTENSIONS.has(ext);
}

export function detectAudioFormat(name: string): AudioFormat {
  const dot = name.lastIndexOf('.');
  const ext = dot === -1 ? 'wav' : name.slice(dot + 1).toLowerCase();
  switch (ext) {
    case 'mp3':
      return 'MP3';
    case 'flac':
      return 'FLAC';
    case 'ogg':
      return 'OGG';
    case 'm4a':
      return 'M4A';
    case 'aiff':
    case 'aif':
      return 'AIFF';
    default:
      return 'WAV';
  }
}

export interface DecodedAudioMeta {
  duration: number;
  sampleRate: number;
  channels: number;
  peaks: number[];
  buffer: AudioBuffer;
}

export async function decodeAudioFile(
  file: File,
  audioCtx: AudioContext
): Promise<DecodedAudioMeta> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = await audioCtx.decodeAudioData(arrayBuffer);
  return {
    duration: buffer.duration,
    sampleRate: buffer.sampleRate,
    channels: buffer.numberOfChannels,
    peaks: extractPeaksFromBuffer(buffer, 96),
    buffer,
  };
}

/**
 * Reads RIFF/WAVE header metadata (sample rate, channels, bit depth, duration)
 * from the start of the file without decoding PCM audio into memory.
 */
export async function readWavHeaderMeta(
  file: File
): Promise<{ duration: number; sampleRate: number; channels: number; bitDepth: number } | null> {
  try {
    const sliceLen = Math.min(file.size, 65536);
    const buf = await file.slice(0, sliceLen).arrayBuffer();
    const view = new DataView(buf);
    if (view.byteLength < 44) return null;

    const readTag = (offset: number) =>
      String.fromCharCode(
        view.getUint8(offset),
        view.getUint8(offset + 1),
        view.getUint8(offset + 2),
        view.getUint8(offset + 3)
      );

    if (readTag(0) !== 'RIFF' || readTag(8) !== 'WAVE') return null;

    let offset = 12;
    let channels = 0;
    let sampleRate = 0;
    let byteRate = 0;
    let bitDepth = 0;
    let dataSize = 0;

    while (offset + 8 <= view.byteLength) {
      const id = readTag(offset);
      const size = view.getUint32(offset + 4, true);
      const payload = offset + 8;

      if (id === 'fmt ' && payload + 16 <= view.byteLength) {
        channels = view.getUint16(payload + 2, true);
        sampleRate = view.getUint32(payload + 4, true);
        byteRate = view.getUint32(payload + 8, true);
        bitDepth = view.getUint16(payload + 14, true);
      } else if (id === 'data') {
        dataSize = size;
        break;
      }

      offset = payload + size + (size % 2);
    }

    if (!sampleRate || !channels) return null;
    const duration = byteRate > 0 && dataSize > 0 ? dataSize / byteRate : 0;
    return { duration, sampleRate, channels, bitDepth: bitDepth || 16 };
  } catch {
    return null;
  }
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatDurationLong(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 1 : 2)} MB`;
}

export function formatSampleRate(hz: number): string {
  if (!hz) return '—';
  const khz = hz / 1000;
  return `${Number.isInteger(khz) ? khz : khz.toFixed(1)} kHz`;
}

export function getFolderPathString(
  folderId: string,
  foldersById: Map<string, { id: string; name: string; parentId: string | null }>,
  separator = ' \\ '
): string {
  const parts: string[] = [];
  let current = foldersById.get(folderId);
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    parts.unshift(current.name);
    current = current.parentId ? foldersById.get(current.parentId) : undefined;
  }
  return parts.join(separator);
}

export function getDescendantFolderIds(
  rootId: string,
  folders: Array<{ id: string; parentId: string | null }>
): Set<string> {
  const ids = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of folders) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id);
        added = true;
      }
    }
  }
  return ids;
}
