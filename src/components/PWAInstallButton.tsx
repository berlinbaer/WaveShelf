import React, { useState } from 'react';
import { MonitorDown, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Install WaveShelf as a desktop app"
        className="h-8 px-2.5 sm:px-3 rounded border border-[#0067C0]/40 dark:border-[#4CC2FF]/40 bg-[#E3EEF8] dark:bg-[#1D3247] text-[#004A8C] dark:text-[#7CD0FF] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[#D4E6F6] dark:hover:bg-[#233D57] transition-colors whitespace-nowrap shrink-0"
      >
        <MonitorDown className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="h-8 px-2.5 rounded border border-[#CBD5E1] dark:border-[#2C3544] bg-white dark:bg-[#191F29] text-[#1E293B] dark:text-[#E2E8F0] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[#F5F7FA] dark:hover:bg-[#222936] transition-colors whitespace-nowrap shrink-0"
        >
          <MonitorDown className="w-3.5 h-3.5" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Install WaveShelf on iPhone or iPad"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-lg border border-[#D4DAE3] dark:border-[#2C3544] bg-white dark:bg-[#141820] shadow-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[15px] font-semibold text-[#14171F] dark:text-[#E6E9EF]">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#F1F5F9] dark:hover:bg-[#232A36]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[13px] leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                1. Tap the <strong>Share</strong> button in the Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full h-9 rounded border border-[#CBD5E1] dark:border-[#2C3544] text-[13px] font-medium hover:bg-[#F5F7FA] dark:hover:bg-[#222936]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
