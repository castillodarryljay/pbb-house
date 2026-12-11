import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="offline-indicator"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-lg ui-surface-alert-warn border border-[#f59e0b] px-3.5 py-1.5 text-xs font-medium text-[#fef3c7] shadow-lg pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#fbbf24]" />
      <span>Offline Mode — Running from local PWA cache</span>
    </div>
  );
};
