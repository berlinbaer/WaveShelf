/**
 * Pure TypeScript binary metadata writers for WAV (RIFF LIST/INFO) and MP3 (ID3v2.3).
 * Both preserve original audio payload bytes verbatim and validate boundaries before writing.
 */

export interface EmbeddedTagPayload {
  title?: string;
  tags: string[]; // All assigned tag names
  genre?: string; // Typically first favorite or primary tag
  comments: string; // Combined notes / tag summary
  rating: number; // 0..5
  bpm: number | null;
  musicalKey: string;
}

const WINDOWS_STAR_RATINGS = [0, 1, 64, 128, 196, 255]; // Windows 10 Explorer POPM mapping

function writeAscii(target: Uint8Array, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    target[offset + i] = str.charCodeAt(i) & 0x7f;
  }
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(bytes[offset + i]);
  }
  return out;
}

function encodeLatin1Null(str: string): Uint8Array {
  const clean = str.replace(/\0/g, '');
  const out = new Uint8Array(clean.length + 1);
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    out[i] = code <= 0xff ? code : 0x3f; // '?' for non-latin1 chars in RIFF INFO
  }
  out[clean.length] = 0;
  return out;
}

function buildSubChunk(id: string, value: string): Uint8Array {
  const payload = encodeLatin1Null(value);
  const pad = payload.length % 2;
  const chunk = new Uint8Array(8 + payload.length + pad);
  writeAscii(chunk, 0, id);
  const view = new DataView(chunk.buffer);
  view.setUint32(4, payload.length, true);
  chunk.set(payload, 8);
  return chunk;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/**
 * Writes standard RIFF LIST/INFO metadata into a WAV file while preserving
 * fmt, data, cue, smpl, bext, iXML, and all other non-INFO chunks byte-for-byte.
 */
export function writeWavTags(original: ArrayBuffer, meta: EmbeddedTagPayload): ArrayBuffer {
  const bytes = new Uint8Array(original);
  if (bytes.length < 12) {
    throw new Error('File is too small to be a valid WAV.');
  }
  if (readAscii(bytes, 0, 4) !== 'RIFF' || readAscii(bytes, 8, 4) !== 'WAVE') {
    throw new Error('Not a standard RIFF/WAVE file.');
  }

  const view = new DataView(original);
  const keptChunks: Uint8Array[] = [];
  let offset = 12;

  while (offset + 8 <= bytes.length) {
    const id = readAscii(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const paddedSize = size + (size % 2);
    const chunkEnd = offset + 8 + paddedSize;

    // Guard against truncated/corrupt chunk lengths
    if (chunkEnd > bytes.length) {
      // Preserve remaining bytes safely only if final chunk lacks trailing pad byte
      if (offset + 8 + size === bytes.length) {
        const isInfoList =
          id === 'LIST' && size >= 4 && readAscii(bytes, offset + 8, 4) === 'INFO';
        if (!isInfoList) {
          const copy = new Uint8Array(8 + paddedSize);
          copy.set(bytes.subarray(offset, bytes.length), 0);
          keptChunks.push(copy);
        }
        break;
      }
      throw new Error('WAV chunk size extends past end of file.');
    }

    const isInfoList =
      id === 'LIST' && size >= 4 && readAscii(bytes, offset + 8, 4) === 'INFO';
    if (!isInfoList) {
      keptChunks.push(bytes.subarray(offset, chunkEnd));
    }

    offset = chunkEnd;
  }

  const infoSubChunks: Uint8Array[] = [];
  if (meta.title?.trim()) {
    infoSubChunks.push(buildSubChunk('INAM', meta.title.trim()));
  }
  const genreText = (meta.genre || meta.tags[0] || '').trim();
  if (genreText) {
    infoSubChunks.push(buildSubChunk('IGNR', genreText));
  }
  if (meta.tags.length > 0) {
    infoSubChunks.push(buildSubChunk('IKEY', meta.tags.join('; ')));
  }

  const commentParts: string[] = [];
  if (meta.tags.length > 0) commentParts.push(`Tags: ${meta.tags.join(', ')}`);
  if (meta.bpm) commentParts.push(`BPM: ${meta.bpm}`);
  if (meta.musicalKey.trim()) commentParts.push(`Key: ${meta.musicalKey.trim()}`);
  if (meta.rating > 0) commentParts.push(`Rating: ${meta.rating}/5`);
  if (meta.comments.trim()) commentParts.push(meta.comments.trim());
  if (commentParts.length > 0) {
    infoSubChunks.push(buildSubChunk('ICMT', commentParts.join(' | ')));
  }

  infoSubChunks.push(buildSubChunk('ISFT', 'WaveShelf'));

  const infoBody = concatBytes(infoSubChunks);
  const listSize = 4 + infoBody.length;
  const listChunk = new Uint8Array(8 + listSize);
  writeAscii(listChunk, 0, 'LIST');
  new DataView(listChunk.buffer).setUint32(4, listSize, true);
  writeAscii(listChunk, 8, 'INFO');
  listChunk.set(infoBody, 12);

  const body = concatBytes([...keptChunks, listChunk]);
  const output = new Uint8Array(12 + body.length);
  writeAscii(output, 0, 'RIFF');
  new DataView(output.buffer).setUint32(4, 4 + body.length, true);
  writeAscii(output, 8, 'WAVE');
  output.set(body, 12);

  return output.buffer;
}

function readSynchsafe(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function writeSynchsafe(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >> 21) & 0x7f;
  target[offset + 1] = (value >> 14) & 0x7f;
  target[offset + 2] = (value >> 7) & 0x7f;
  target[offset + 3] = value & 0x7f;
}

function encodeUtf16LeWithBom(str: string): Uint8Array {
  const out = new Uint8Array(2 + str.length * 2);
  out[0] = 0xff;
  out[1] = 0xfe;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    out[2 + i * 2] = code & 0xff;
    out[2 + i * 2 + 1] = (code >> 8) & 0xff;
  }
  return out;
}

function buildId3Frame(id: string, payload: Uint8Array): Uint8Array {
  const frame = new Uint8Array(10 + payload.length);
  writeAscii(frame, 0, id);
  new DataView(frame.buffer).setUint32(4, payload.length, false); // big-endian in ID3v2.3
  frame[8] = 0;
  frame[9] = 0;
  frame.set(payload, 10);
  return frame;
}

function buildTextFrame(id: string, value: string): Uint8Array {
  const encoded = encodeUtf16LeWithBom(value);
  const payload = new Uint8Array(1 + encoded.length);
  payload[0] = 0x01; // UTF-16 with BOM (best Windows 10 Explorer compatibility)
  payload.set(encoded, 1);
  return buildId3Frame(id, payload);
}

function buildCommentFrame(text: string): Uint8Array {
  const descBom = new Uint8Array([0xff, 0xfe, 0x00, 0x00]); // empty UTF-16LE description + null
  const body = encodeUtf16LeWithBom(text);
  const payload = concatBytes([
    new Uint8Array([0x01]), // UTF-16 with BOM
    new Uint8Array([0x65, 0x6e, 0x67]), // 'eng'
    descBom,
    body,
  ]);
  return buildId3Frame('COMM', payload);
}

function buildPopmFrame(rating: number): Uint8Array {
  const email = new TextEncoder().encode('Windows Media Player 9 Series');
  const clamped = Math.max(0, Math.min(5, Math.round(rating)));
  const popmVal = WINDOWS_STAR_RATINGS[clamped] ?? 0;
  const payload = new Uint8Array(email.length + 2);
  payload.set(email, 0);
  payload[email.length] = 0x00;
  payload[email.length + 1] = popmVal;
  return buildId3Frame('POPM', payload);
}

/**
 * Writes ID3v2.3 metadata into an MP3 file (readable directly by Windows 10 File Explorer)
 * while preserving the raw MPEG audio bytes and existing non-replaced ID3v2.3 frames (e.g. cover art).
 */
export function writeMp3Tags(original: ArrayBuffer, meta: EmbeddedTagPayload): ArrayBuffer {
  const bytes = new Uint8Array(original);
  const replacedIds = new Set(['TCON', 'COMM', 'POPM', 'TBPM', 'TKEY']);
  if (meta.title?.trim()) replacedIds.add('TIT2');

  const preservedFrames: Uint8Array[] = [];
  let audioStart = 0;

  if (bytes.length >= 10 && readAscii(bytes, 0, 3) === 'ID3') {
    const majorVersion = bytes[3];
    const tagFlags = bytes[5];
    const tagSize = readSynchsafe(bytes, 6);
    const hasFooter = (tagFlags & 0x10) !== 0;
    const totalHeaderSize = 10 + tagSize + (hasFooter ? 10 : 0);

    if (totalHeaderSize <= bytes.length) {
      audioStart = totalHeaderSize;

      // Preserve existing ID3v2.3 frames (album art APIC, artist TPE1, album TALB, etc.)
      if (majorVersion === 3) {
        let pos = 10;
        const limit = 10 + tagSize;
        if ((tagFlags & 0x40) !== 0 && pos + 4 <= limit) {
          const extSize = new DataView(original).getUint32(pos, false);
          pos += 4 + extSize;
        }
        while (pos + 10 <= limit) {
          const frameId = readAscii(bytes, pos, 4);
          if (!/^[A-Z0-9]{4}$/.test(frameId)) break; // hit padding
          const frameSize = new DataView(original).getUint32(pos + 4, false);
          const frameEnd = pos + 10 + frameSize;
          if (frameEnd > limit) break;
          if (!replacedIds.has(frameId)) {
            preservedFrames.push(bytes.subarray(pos, frameEnd));
          }
          pos = frameEnd;
        }
      }
    }
  }

  const newFrames: Uint8Array[] = [];
  if (meta.title?.trim()) {
    newFrames.push(buildTextFrame('TIT2', meta.title.trim()));
  }
  const genreText = (meta.genre || meta.tags[0] || '').trim();
  if (genreText) {
    newFrames.push(buildTextFrame('TCON', genreText));
  }
  if (meta.bpm && Number.isFinite(meta.bpm)) {
    newFrames.push(buildTextFrame('TBPM', String(Math.round(meta.bpm))));
  }
  if (meta.musicalKey.trim()) {
    newFrames.push(buildTextFrame('TKEY', meta.musicalKey.trim()));
  }
  if (meta.rating > 0) {
    newFrames.push(buildPopmFrame(meta.rating));
  }

  const commentParts: string[] = [];
  if (meta.tags.length > 0) commentParts.push(`Tags: ${meta.tags.join(', ')}`);
  if (meta.comments.trim()) commentParts.push(meta.comments.trim());
  if (commentParts.length > 0) {
    newFrames.push(buildCommentFrame(commentParts.join(' | ')));
  }

  const framesData = concatBytes([...preservedFrames, ...newFrames]);
  const padding = new Uint8Array(256);
  const tagPayloadSize = framesData.length + padding.length;

  const header = new Uint8Array(10);
  writeAscii(header, 0, 'ID3');
  header[3] = 3; // ID3v2.3 (widest Windows 10 Explorer support)
  header[4] = 0;
  header[5] = 0;
  writeSynchsafe(header, 6, tagPayloadSize);

  const audioBytes = bytes.subarray(audioStart);
  const output = concatBytes([header, framesData, padding, audioBytes]);
  return output.buffer;
}

export function canWriteFormat(extension: string): boolean {
  const upper = extension.toUpperCase();
  return upper === 'WAV' || upper === 'MP3';
}
