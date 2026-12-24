import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundFile } from '../types/library';
import { synthesizePresetBuffer } from '../utils/audioSynth';

interface AudioPlayerControls {
  playingId: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  loop: boolean;
  setVolume: (v: number) => void;
  setLoop: (loop: boolean) => void;
  playFile: (file: SoundFile, startOffset?: number) => Promise<void>;
  pause: () => void;
  togglePlay: (file: SoundFile) => Promise<void>;
  seek: (seconds: number) => void;
  stop: () => void;
  registerDecodedBuffer: (fileId: string, buffer: AudioBuffer) => void;
  getAudioContext: () => AudioContext;
}

export function useAudioPlayer(onTrackEnded?: (fileId: string) => void): AudioPlayerControls {
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const bufferCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const rafRef = useRef<number | null>(null);
  const activeFileRef = useRef<SoundFile | null>(null);
  const startedAtRef = useRef<number>(0);
  const offsetRef = useRef<number>(0);
  const loopRef = useRef<boolean>(false);
  const onEndedRef = useRef(onTrackEnded);

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [loop, setLoopState] = useState(false);

  useEffect(() => {
    onEndedRef.current = onTrackEnded;
  }, [onTrackEnded]);

  useEffect(() => {
    loopRef.current = loop;
    if (sourceRef.current) {
      sourceRef.current.loop = loop;
    }
  }, [loop]);

  const getAudioContext = useCallback(() => {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.value = volume;
      gain.connect(ctx.destination);
      ctxRef.current = ctx;
      gainRef.current = gain;
    }
    if (ctxRef.current.state === 'suspended') {
      void ctxRef.current.resume();
    }
    return ctxRef.current;
  }, [volume]);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const stopSourceNode = useCallback(() => {
    if (sourceRef.current) {
      try {
        sourceRef.current.onended = null;
        sourceRef.current.stop();
        sourceRef.current.disconnect();
      } catch {
        // already stopped
      }
      sourceRef.current = null;
    }
  }, []);

  const getOrCreateBuffer = useCallback(
    (file: SoundFile): AudioBuffer | null => {
      const cached = bufferCacheRef.current.get(file.id);
      if (cached) return cached;
      if (file.source === 'sample' && file.synthPreset) {
        const ctx = getAudioContext();
        const synthesized = synthesizePresetBuffer(ctx, file.synthPreset, file.duration);
        bufferCacheRef.current.set(file.id, synthesized);
        return synthesized;
      }
      return null;
    },
    [getAudioContext]
  );

  const registerDecodedBuffer = useCallback((fileId: string, buffer: AudioBuffer) => {
    bufferCacheRef.current.set(fileId, buffer);
  }, []);

  const tick = useCallback(() => {
    const ctx = ctxRef.current;
    const active = activeFileRef.current;
    if (!ctx || !active) return;

    const elapsed = ctx.currentTime - startedAtRef.current + offsetRef.current;
    const buf = bufferCacheRef.current.get(active.id);
    const total = buf ? buf.duration : active.duration;

    if (loopRef.current && total > 0) {
      setCurrentTime(elapsed % total);
      rafRef.current = requestAnimationFrame(tick);
    } else if (elapsed >= total) {
      setCurrentTime(total);
      setIsPlaying(false);
      offsetRef.current = 0;
      stopRaf();
    } else {
      setCurrentTime(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [stopRaf]);

  const playFile = useCallback(
    async (file: SoundFile, startOffset = 0) => {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      stopSourceNode();
      stopRaf();

      const buffer = getOrCreateBuffer(file);
      activeFileRef.current = file;
      setPlayingId(file.id);

      if (!buffer) {
        // Local file handle not loaded into memory yet (e.g. after refresh)
        setIsPlaying(false);
        setDuration(file.duration);
        setCurrentTime(0);
        return;
      }

      const safeOffset = Math.max(0, Math.min(startOffset, Math.max(0, buffer.duration - 0.01)));
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = loopRef.current;
      src.connect(gainRef.current!);

      sourceRef.current = src;
      offsetRef.current = safeOffset;
      startedAtRef.current = ctx.currentTime;
      setDuration(buffer.duration);
      setCurrentTime(safeOffset);
      setIsPlaying(true);

      src.onended = () => {
        if (sourceRef.current === src && !loopRef.current) {
          sourceRef.current = null;
          setIsPlaying(false);
          setCurrentTime(0);
          offsetRef.current = 0;
          stopRaf();
          if (onEndedRef.current) {
            onEndedRef.current(file.id);
          }
        }
      };

      src.start(0, safeOffset);
      rafRef.current = requestAnimationFrame(tick);
    },
    [getAudioContext, getOrCreateBuffer, stopRaf, stopSourceNode, tick]
  );

  const pause = useCallback(() => {
    const ctx = ctxRef.current;
    if (ctx && isPlaying) {
      offsetRef.current = Math.min(
        duration,
        ctx.currentTime - startedAtRef.current + offsetRef.current
      );
    }
    stopSourceNode();
    stopRaf();
    setIsPlaying(false);
  }, [duration, isPlaying, stopRaf, stopSourceNode]);

  const stop = useCallback(() => {
    stopSourceNode();
    stopRaf();
    offsetRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(false);
  }, [stopRaf, stopSourceNode]);

  const togglePlay = useCallback(
    async (file: SoundFile) => {
      if (playingId === file.id && isPlaying) {
        pause();
      } else if (playingId === file.id && !isPlaying && offsetRef.current > 0 && offsetRef.current < (duration || file.duration) - 0.05) {
        await playFile(file, offsetRef.current);
      } else {
        await playFile(file, 0);
      }
    },
    [duration, isPlaying, pause, playFile, playingId]
  );

  const seek = useCallback(
    (seconds: number) => {
      const active = activeFileRef.current;
      if (!active) return;
      const target = Math.max(0, Math.min(seconds, duration || active.duration));
      offsetRef.current = target;
      setCurrentTime(target);
      if (isPlaying) {
        void playFile(active, target);
      }
    },
    [duration, isPlaying, playFile]
  );

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (gainRef.current) {
      gainRef.current.gain.value = clamped;
    }
  }, []);

  const setLoop = useCallback((next: boolean) => {
    setLoopState(next);
  }, []);

  useEffect(() => {
    return () => {
      stopSourceNode();
      stopRaf();
      if (ctxRef.current) {
        void ctxRef.current.close();
      }
    };
  }, [stopRaf, stopSourceNode]);

  return {
    playingId,
    isPlaying,
    currentTime,
    duration,
    volume,
    loop,
    setVolume,
    setLoop,
    playFile,
    pause,
    togglePlay,
    seek,
    stop,
    registerDecodedBuffer,
    getAudioContext,
  };
}
