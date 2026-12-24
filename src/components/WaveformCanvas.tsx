import React, { useCallback, useEffect, useRef } from 'react';

interface WaveformCanvasProps {
  peaks: number[];
  progress: number; // 0..1
  height?: number;
  interactive?: boolean;
  isDark?: boolean;
  onSeek?: (ratio: number) => void;
  ariaLabel?: string;
}

export function WaveformCanvas({
  peaks,
  progress,
  height = 84,
  interactive = true,
  isDark = false,
  onSeek,
  ariaLabel = 'Audio waveform scrubber',
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(10, Math.floor(rect.width));
    const dpr = window.devicePixelRatio || 1;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const midY = height / 2;
    const barCount = peaks.length || 64;
    const gap = width >= 220 ? 2 : 1;
    const barWidth = Math.max(1.5, (width - gap * (barCount - 1)) / barCount);

    // Subtle center baseline
    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.08)';
    ctx.fillRect(0, Math.floor(midY), width, 1);

    const clampedProgress = Math.max(0, Math.min(1, progress));
    const playheadX = clampedProgress * width;

    const playedColor = isDark ? '#4CC2FF' : '#0067C0';
    const unplayedColor = isDark ? '#475569' : '#B8C2D1';

    for (let i = 0; i < barCount; i++) {
      const peak = peaks[i] ?? 0.1;
      const x = i * (barWidth + gap);
      const barHeight = Math.max(3, peak * (height - 10));
      const y = midY - barHeight / 2;

      ctx.fillStyle = x + barWidth / 2 <= playheadX && clampedProgress > 0 ? playedColor : unplayedColor;
      ctx.fillRect(x, y, barWidth, barHeight);
    }

    // Playhead cursor line
    if (clampedProgress > 0 && clampedProgress < 1) {
      ctx.fillStyle = isDark ? '#E2E8F0' : '#0F172A';
      ctx.fillRect(Math.round(playheadX) - 0.5, 2, 1.5, height - 4);
    }
  }, [height, isDark, peaks, progress]);

  useEffect(() => {
    draw();
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => draw());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [draw]);

  const ratioFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !onSeek) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    onSeek(ratioFromEvent(e));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current || !interactive || !onSeek) return;
    onSeek(ratioFromEvent(e));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <canvas
      ref={canvasRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      tabIndex={interactive ? 0 : -1}
      style={{ height: `${height}px` }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onKeyDown={(e) => {
        if (!interactive || !onSeek) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          onSeek(Math.min(1, progress + 0.05));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onSeek(Math.max(0, progress - 0.05));
        }
      }}
      className={`w-full block select-none rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067C0] dark:focus-visible:outline-[#4CC2FF] ${
        interactive ? 'cursor-pointer touch-none' : ''
      }`}
    />
  );
}
