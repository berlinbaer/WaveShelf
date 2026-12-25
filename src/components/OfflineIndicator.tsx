import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 z-40 flex items-center gap-2 h-8 px-3 rounded-md border border-[#D9A441] dark:border-[#8C6821] bg-[#FDF6E7] dark:bg-[#2B2212] text-[#7A520B] dark:text-[#F5CA6E] shadow-md text-[12px] font-medium whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — using cached app</span>
    </div>
  );
};
