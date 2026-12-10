import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically suppress install UI when already running as an installed PWA / APK
  if (isInstalled) {
    return null;
  }

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'w-full py-2.5 rounded-md bg-[#12263d] hover:bg-[#193554] border border-[#38bdf8]/50 text-[#e0f2fe] font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap'
            : 'px-4 py-2.5 sm:px-5 sm:py-3.5 rounded-md bg-[#12263d]/95 hover:bg-[#1a3758] border border-[#38bdf8]/60 text-[#e0f2fe] font-medium text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]'
        }
      >
        <Download className="w-4 h-4 text-[#38bdf8]" />
        <span>{isInstallable ? 'Install App' : 'Install PWA / APK'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install PBB House as App or Android APK"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/85 pointer-events-auto"
        >
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto house-scroll rounded-lg bg-[#0d1420] border border-[#2d3b52] p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
                  alt="PBB House Logo"
                  className="w-8 h-6 object-contain shrink-0"
                />
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#f8fafc]">
                  Install PBB House on Your Device
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="w-8 h-8 rounded bg-[#172030] hover:bg-[#233046] flex items-center justify-center text-[#cbd5e1] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-2.5 text-sm text-[#cbd5e1] leading-relaxed">
                <p>1. Tap the <strong className="text-white">Share</strong> button in Safari.</p>
                <p>2. Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.</p>
                <p>3. Tap <strong className="text-white">Add</strong> to launch fullscreen offline.</p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-[#cbd5e1] leading-relaxed">
                <p>
                  <strong className="text-white">Direct Android / Chrome Install:</strong>{' '}
                  Open the deployed Vercel URL in Chrome, open the browser menu, and tap{' '}
                  <strong className="text-white">Install app</strong> to install it directly on your home screen with offline caching.
                </p>
                <p>
                  <strong className="text-white">Package as an Android APK:</strong>{' '}
                  After deploying to Vercel, paste your live HTTPS URL into{' '}
                  <span className="font-mono-tech text-[#38bdf8]">pwabuilder.com</span> and click{' '}
                  <strong className="text-white">Package for Stores → Android</strong> to download a ready-to-install APK.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 rounded-md bg-[#f8fafc] hover:bg-[#38bdf8] text-[#0b0e13] font-semibold text-sm transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
