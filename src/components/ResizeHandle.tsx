import React, { useRef, useState } from 'react';

interface ResizeHandleProps {
  side: 'left' | 'right';
  onResize: (deltaX: number) => void;
  onReset: () => void;
  ariaLabel: string;
}

/**
 * Smooth vertical drag splitter for resizing adjacent desktop panes.
 * Double-click resets the pane to its default width.
 */
export function ResizeHandle({ side, onResize, onReset, ariaLabel }: ResizeHandleProps) {
  const [dragging, setDragging] = useState(false);
  const lastXRef = useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    lastXRef.current = e.clientX;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = e.clientX - lastXRef.current;
    if (dx !== 0) {
      lastXRef.current = e.clientX;
      onResize(side === 'left' ? dx : -dx);
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={ariaLabel}
      tabIndex={0}
      title="Drag to resize · Double-click to reset"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          onResize(side === 'left' ? 16 : -16);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onResize(side === 'left' ? -16 : 16);
        }
      }}
      className={`hidden lg:flex relative w-1.5 -mx-[2px] z-20 shrink-0 cursor-col-resize items-center justify-center group select-none touch-none focus-visible:outline-none`}
    >
      <span
        className={`w-[2px] h-full transition-colors duration-150 ${
          dragging
            ? 'bg-[#0067C0] dark:bg-[#4CC2FF]'
            : 'bg-transparent group-hover:bg-[#0067C0]/60 dark:group-hover:bg-[#4CC2FF]/60 group-focus-visible:bg-[#0067C0]'
        }`}
      />
    </div>
  );
}
