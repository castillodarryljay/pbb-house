import React, { useState } from 'react';
import { RefreshCw, Rocket, Sparkles, X } from 'lucide-react';
import type { LiveUpdateAnnouncement } from '../services/appMetaService';

interface UpdateNotificationBannerProps {
  hasNewBuild: boolean;
  newBuildVersion?: string | null;
  announcement: LiveUpdateAnnouncement | null;
  onReloadNow: () => Promise<void>;
  onDismiss: () => void;
}

/**
 * Floating frosted-glass Update Notification Banner.
 * Shown cleanly at the top-center whenever a new app build is pushed OR the
 * developer broadcasts a live game update announcement.
 */
export const UpdateNotificationBanner: React.FC<UpdateNotificationBannerProps> = ({
  hasNewBuild,
  newBuildVersion,
  announcement,
  onReloadNow,
  onDismiss,
}) => {
  const [reloading, setReloading] = useState(false);

  if (!hasNewBuild && !announcement) return null;

  const showReloadButton = hasNewBuild || Boolean(announcement?.forceReload);
  const badgeText = announcement
    ? `NEW UPDATE · ${announcement.version}`
    : `NEW BUILD READY${newBuildVersion ? ` · v${newBuildVersion}` : ''}`;
  const headline = announcement?.title || 'A New PBB House Update Is Live!';
  const body =
    announcement?.message ||
    'A fresh update was just pushed with new improvements and fixes. Reload now to play the latest version.';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="update-notification-banner"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[65] w-[calc(100vw-1.5rem)] max-w-[440px] rounded-xl ui-surface-drawer border border-[#38bdf8]/75 shadow-[0_18px_48px_rgba(0,0,0,0.75)] overflow-hidden pointer-events-auto game-panel-enter"
      style={{
        marginTop: 'env(safe-area-inset-top)',
      }}
    >
      {/* Top accent shimmer bar */}
      <div className="h-1 w-full bg-gradient-to-r from-[#38bdf8] via-[#facc15] to-[#22c55e]" />

      <div className="p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#38bdf8]/18 border border-[#38bdf8]/50 text-[#38bdf8] flex items-center justify-center shrink-0 mt-0.5">
              {showReloadButton ? (
                <Rocket className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#facc15]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
                {badgeText}
              </div>
              <div className="font-display font-extrabold text-xs sm:text-sm text-white leading-snug mt-0.5">
                {headline}
              </div>
              <p className="text-[11px] sm:text-xs text-[#cbd5e1] leading-relaxed mt-1">
                {body}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss update notification"
            className="w-6 h-6 rounded-md bg-white/8 hover:bg-white/16 text-[#94a3b8] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          {showReloadButton ? (
            <>
              <button
                type="button"
                data-testid="apply-update-reload-btn"
                disabled={reloading}
                onClick={async () => {
                  setReloading(true);
                  await onReloadNow();
                }}
                className="flex-1 py-2 px-3 rounded-lg bg-gradient-to-r from-[#38bdf8] to-[#0ea5e9] hover:from-[#7dd3fc] hover:to-[#38bdf8] disabled:opacity-60 text-[#06101f] font-display font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${reloading ? 'animate-spin' : ''}`} />
                <span>{reloading ? 'Updating...' : 'Update & Reload Now'}</span>
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-[#cbd5e1] font-display font-bold text-xs uppercase cursor-pointer"
              >
                Later
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="flex-1 py-2 px-3 rounded-lg bg-[#facc15] hover:bg-[#fde047] text-[#08101c] font-display font-extrabold text-xs uppercase tracking-wider cursor-pointer"
            >
              Got It
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
