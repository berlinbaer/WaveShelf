import { SynthPreset } from '../types/library';

/**
 * Generates realistic playable PCM AudioBuffers for the starter sample library
 * using Web Audio synthesis so every clip works immediately offline.
 */
export function synthesizePresetBuffer(
  ctx: BaseAudioContext,
  preset: SynthPreset,
  durationHint?: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const duration = Math.max(0.18, durationHint ?? getPresetDefaultDuration(preset));
  const length = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  let seed = hashString(preset);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const p = t / duration;
    let l = 0;
    let r = 0;

    switch (preset) {
      case 'sub_impact': {
        const freq = 130 * Math.exp(-t * 4.8) + 34;
        const env = Math.exp(-t * 2.2) * (1 - Math.exp(-t * 280));
        const body = Math.sin(2 * Math.PI * freq * t);
        const punch = rand() * Math.exp(-t * 26) * 0.45;
        const val = Math.tanh((body * 1.35 + punch) * env) * 0.85;
        l = val;
        r = val * 0.96 + rand() * Math.exp(-t * 18) * 0.08;
        break;
      }
      case 'metal_slam': {
        const env = Math.exp(-t * 3.1) * (1 - Math.exp(-t * 400));
        const clang =
          Math.sin(2 * Math.PI * 240 * t) * 0.4 +
          Math.sin(2 * Math.PI * 587 * t) * 0.35 +
          Math.sin(2 * Math.PI * 1019 * t) * 0.25 +
          Math.sin(2 * Math.PI * 1680 * t) * 0.15;
        const noise = rand() * Math.exp(-t * 14) * 0.6;
        l = Math.tanh((clang + noise) * env) * 0.72;
        r = Math.tanh((clang * 0.95 + rand() * Math.exp(-t * 14) * 0.55) * env) * 0.72;
        break;
      }
      case 'glass_shatter': {
        const env = Math.exp(-t * 4.5);
        const ping1 = Math.sin(2 * Math.PI * 3120 * t) * Math.exp(-t * 9);
        const ping2 = Math.sin(2 * Math.PI * 4680 * t + 0.7) * Math.exp(-Math.max(0, t - 0.04) * 12);
        const ping3 = Math.sin(2 * Math.PI * 6240 * t) * Math.exp(-Math.max(0, t - 0.12) * 16);
        const tinkle = rand() * env * 0.42;
        l = (ping1 * 0.4 + ping2 * 0.3 + tinkle) * 0.65;
        r = (ping1 * 0.25 + ping3 * 0.4 + rand() * env * 0.38) * 0.65;
        break;
      }
      case 'rain_loop': {
        const fade = Math.min(1, t / 0.15) * Math.min(1, (duration - t) / 0.15);
        const base = rand() * 0.18;
        const dropTrigger = (i % 1973 === 0 || i % 3217 === 0) ? 1 : 0;
        const drop = dropTrigger * 0.35;
        const mod = 0.75 + 0.25 * Math.sin(2 * Math.PI * 0.35 * t);
        l = (base * mod + drop * 0.6) * fade;
        r = (rand() * 0.18 * (0.75 + 0.25 * Math.cos(2 * Math.PI * 0.31 * t)) + drop * 0.4) * fade;
        break;
      }
      case 'city_wind': {
        const fade = Math.min(1, t / 0.25) * Math.min(1, (duration - t) / 0.25);
        const swell = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 0.42 * t), 2);
        const low = Math.sin(2 * Math.PI * 68 * t) * 0.08 + Math.sin(2 * Math.PI * 102 * t) * 0.05;
        l = (rand() * 0.22 * swell + low) * fade;
        r = (rand() * 0.22 * swell + low * 0.9) * fade;
        break;
      }
      case 'forest_breeze': {
        const fade = Math.min(1, t / 0.2) * Math.min(1, (duration - t) / 0.2);
        const chirpEnv =
          Math.exp(-Math.pow((t - 0.85) / 0.09, 2)) +
          Math.exp(-Math.pow((t - 1.15) / 0.07, 2)) +
          Math.exp(-Math.pow((t - 2.35) / 0.1, 2));
        const chirpFreq = 2600 + 650 * Math.sin(2 * Math.PI * 14 * t);
        const chirp = Math.sin(2 * Math.PI * chirpFreq * t) * chirpEnv * 0.22;
        const rustle = rand() * 0.1 * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.5 * t));
        l = (rustle + chirp * 0.8) * fade;
        r = (rand() * 0.1 * (0.6 + 0.4 * Math.cos(2 * Math.PI * 0.47 * t)) + chirp * 0.45) * fade;
        break;
      }
      case 'ui_confirm': {
        const step = t < 0.09 ? 587.33 : 880.0;
        const localT = t < 0.09 ? t : t - 0.09;
        const env = Math.exp(-localT * 14) * (1 - Math.exp(-localT * 450));
        const val = (Math.sin(2 * Math.PI * step * t) * 0.75 + Math.sin(4 * Math.PI * step * t) * 0.15) * env;
        l = val * 0.65;
        r = val * 0.65;
        break;
      }
      case 'ui_error': {
        const freq = t < 0.14 ? 260 : 196;
        const localT = t < 0.14 ? t : t - 0.14;
        const env = Math.exp(-localT * 12) * (1 - Math.exp(-localT * 300));
        const sq = Math.tanh(Math.sin(2 * Math.PI * freq * t) * 2.4) * env;
        l = sq * 0.42;
        r = sq * 0.42;
        break;
      }
      case 'ui_hover': {
        const env = Math.exp(-t * 48) * (1 - Math.exp(-t * 900));
        const val = Math.sin(2 * Math.PI * (1240 + 420 * p) * t) * env * 0.55;
        l = val;
        r = val;
        break;
      }
      case 'footstep_wood': {
        const hit1 = t < 0.18 ? Math.exp(-t * 32) : 0;
        const hit2 = t > 0.34 ? Math.exp(-(t - 0.34) * 34) : 0;
        const env = hit1 + hit2 * 0.85;
        const thud = Math.sin(2 * Math.PI * 112 * t) * 0.65 + rand() * 0.45;
        l = thud * env * 0.72;
        r = thud * env * 0.68;
        break;
      }
      case 'footstep_gravel': {
        const hit1 = t < 0.25 ? Math.exp(-t * 16) : 0;
        const hit2 = t > 0.42 ? Math.exp(-(t - 0.42) * 18) : 0;
        const env = hit1 + hit2 * 0.9;
        l = (rand() * 0.65 + Math.sin(2 * Math.PI * 160 * t) * 0.15) * env * 0.6;
        r = (rand() * 0.65 + Math.sin(2 * Math.PI * 160 * t) * 0.15) * env * 0.6;
        break;
      }
      case 'door_latch': {
        const click1 = Math.exp(-t * 65);
        const click2 = t > 0.16 ? Math.exp(-(t - 0.16) * 40) : 0;
        const metal = Math.sin(2 * Math.PI * 840 * t) * 0.4 + Math.sin(2 * Math.PI * 1490 * t) * 0.25;
        const body = Math.sin(2 * Math.PI * 140 * t) * 0.45;
        l = ((metal + rand() * 0.5) * click1 + (body + metal * 0.6 + rand() * 0.4) * click2) * 0.7;
        r = l * 0.94;
        break;
      }
      case 'synth_pad': {
        const fade = Math.min(1, t / 0.35) * Math.min(1, (duration - t) / 0.45);
        const lfo = 1 + 0.004 * Math.sin(2 * Math.PI * 1.4 * t);
        const c4 = Math.sin(2 * Math.PI * 261.63 * lfo * t);
        const e4 = Math.sin(2 * Math.PI * 329.63 * t);
        const g4 = Math.sin(2 * Math.PI * 392.0 * (2 - lfo) * t);
        const b4 = Math.sin(2 * Math.PI * 493.88 * t) * 0.55;
        l = (c4 * 0.32 + e4 * 0.24 + g4 * 0.24 + b4 * 0.18) * fade * 0.68;
        r = (c4 * 0.28 + e4 * 0.28 + g4 * 0.22 + b4 * 0.22) * fade * 0.68;
        break;
      }
      case 'bass_pulse': {
        const beat = (t % 0.5) / 0.5;
        const env = Math.exp(-beat * 5.8) * (1 - Math.exp(-beat * 120));
        const freq = t % 2 < 1 ? 55 : t % 2 < 1.5 ? 65.41 : 73.42;
        const wave = Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(4 * Math.PI * freq * t);
        l = Math.tanh(wave * 1.6) * env * 0.66;
        r = l;
        break;
      }
      case 'drum_groove': {
        const stepDur = 0.25;
        const stepIdx = Math.floor(t / stepDur) % 8;
        const lt = t % stepDur;
        let kick = 0;
        let snare = 0;
        let hat = 0;
        if (stepIdx === 0 || stepIdx === 3 || stepIdx === 4) {
          kick = Math.sin(2 * Math.PI * (140 * Math.exp(-lt * 24) + 46) * lt) * Math.exp(-lt * 11);
        }
        if (stepIdx === 2 || stepIdx === 6) {
          snare = (rand() * 0.75 + Math.sin(2 * Math.PI * 190 * lt) * 0.35) * Math.exp(-lt * 16);
        }
        hat = rand() * Math.exp(-lt * 42) * 0.28;
        l = Math.tanh(kick * 0.85 + snare * 0.65 + hat) * 0.78;
        r = Math.tanh(kick * 0.85 + snare * 0.6 + rand() * Math.exp(-lt * 42) * 0.28) * 0.78;
        break;
      }
      case 'vinyl_crackle': {
        const fade = Math.min(1, t / 0.1) * Math.min(1, (duration - t) / 0.15);
        const pop = Math.abs(rand()) > 0.996 ? rand() * 0.75 : 0;
        const hiss = rand() * 0.055;
        const hum = Math.sin(2 * Math.PI * 60 * t) * 0.015;
        l = (hiss + pop + hum) * fade;
        r = (rand() * 0.055 + pop * 0.8 + hum) * fade;
        break;
      }
      case 'radio_chime': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const idx = Math.min(notes.length - 1, Math.floor(t / 0.22));
        const lt = t - idx * 0.22;
        const env = Math.exp(-lt * 6.5) * (1 - Math.exp(-lt * 400));
        const val = (Math.sin(2 * Math.PI * notes[idx] * t) + 0.22 * Math.sin(6 * Math.PI * notes[idx] * t)) * env;
        l = val * 0.56;
        r = val * 0.52;
        break;
      }
      case 'notify_bell': {
        const env = Math.exp(-t * 3.8) * (1 - Math.exp(-t * 500));
        const val =
          Math.sin(2 * Math.PI * 1046.5 * t) * 0.55 +
          Math.sin(2 * Math.PI * 2093 * t) * 0.25 +
          Math.sin(2 * Math.PI * 3148 * t) * 0.12;
        l = val * env * 0.68;
        r = val * env * 0.64;
        break;
      }
    }
  }

  return buffer;
}

export function getPresetDefaultDuration(preset: SynthPreset): number {
  switch (preset) {
    case 'ui_hover':
      return 0.22;
    case 'ui_confirm':
      return 0.42;
    case 'ui_error':
      return 0.46;
    case 'door_latch':
      return 0.52;
    case 'footstep_wood':
      return 0.78;
    case 'footstep_gravel':
      return 0.86;
    case 'glass_shatter':
      return 1.15;
    case 'notify_bell':
      return 1.25;
    case 'radio_chime':
      return 1.35;
    case 'sub_impact':
      return 1.85;
    case 'metal_slam':
      return 1.55;
    case 'bass_pulse':
      return 2.0;
    case 'drum_groove':
      return 2.0;
    case 'synth_pad':
      return 2.8;
    case 'vinyl_crackle':
      return 2.4;
    case 'rain_loop':
      return 3.0;
    case 'city_wind':
      return 3.0;
    case 'forest_breeze':
      return 3.0;
  }
}

export function extractPeaksFromBuffer(buffer: AudioBuffer, bars = 96): number[] {
  const ch0 = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(ch0.length / bars));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    const end = Math.min(ch0.length, start + blockSize);
    let max = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(ch0[j]);
      if (abs > max) max = abs;
    }
    if (max > maxPeak) maxPeak = max;
    peaks.push(max);
  }

  return peaks.map((v) => Math.max(0.06, Math.min(1, v / maxPeak)));
}

/**
 * Deterministic waveform preview peaks generator for immediate rendering
 * without decoding all AudioBuffers on first load.
 */
export function generateDeterministicPeaks(seedKey: string, preset?: SynthPreset, bars = 96): number[] {
  let seed = hashString(seedKey);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const out: number[] = [];
  for (let i = 0; i < bars; i++) {
    const p = i / (bars - 1);
    let env = 0.5;
    if (preset === 'sub_impact' || preset === 'metal_slam' || preset === 'glass_shatter' || preset === 'notify_bell') {
      env = Math.pow(1 - p, 1.8) * (0.85 + rand() * 0.25);
      if (i < 3) env = 0.8 + rand() * 0.2;
    } else if (preset === 'ui_confirm' || preset === 'ui_error') {
      const first = Math.exp(-Math.pow((p - 0.14) / 0.12, 2));
      const second = Math.exp(-Math.pow((p - 0.55) / 0.18, 2));
      env = Math.max(first, second * 0.85);
    } else if (preset === 'ui_hover') {
      env = Math.exp(-p * 3.8);
    } else if (preset === 'footstep_wood' || preset === 'footstep_gravel' || preset === 'door_latch') {
      const h1 = Math.exp(-Math.pow((p - 0.14) / 0.08, 2));
      const h2 = Math.exp(-Math.pow((p - 0.58) / 0.09, 2)) * 0.85;
      env = Math.max(h1, h2) * (0.7 + rand() * 0.45);
    } else if (preset === 'drum_groove' || preset === 'bass_pulse') {
      const beat = Math.abs(Math.sin(p * Math.PI * 4));
      env = 0.25 + beat * 0.7 * (0.75 + rand() * 0.3);
    } else if (preset === 'synth_pad') {
      env = Math.sin(p * Math.PI) * (0.7 + rand() * 0.22);
    } else if (preset === 'radio_chime') {
      const step = (i % 24) / 24;
      env = Math.exp(-step * 2.2) * (0.65 + rand() * 0.35);
    } else {
      env = 0.38 + rand() * 0.42;
    }
    out.push(Math.max(0.06, Math.min(1, env)));
  }
  return out;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
