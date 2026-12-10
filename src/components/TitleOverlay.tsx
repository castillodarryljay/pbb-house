import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  onStart: () => void;
  onStartControlRoom: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  onStart,
  onStartControlRoom,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Measured left-to-right scrim preserving calm negative space for title lockup */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(9, 13, 21, 0.88) 0%, rgba(9, 13, 21, 0.56) 38%, rgba(9, 13, 21, 0.14) 72%, rgba(9, 13, 21, 0.34) 100%)',
        }}
      />

      {/* Top safe margin spacer */}
      <div className="relative z-10 h-10" />

      {/* Left-third Architectural Title Lockup */}
      <div className="relative z-10 px-5 sm:px-8 md:px-14 max-w-xl pointer-events-auto">
        <svg
          viewBox="0 0 380 124"
          className="w-[260px] sm:w-[340px] max-w-full h-auto mb-5"
          role="img"
          aria-label="House 1:1 Blueprint Interactive Walkthrough"
        >
          {/* Architectural blueprint floorplan crest emblem */}
          <g fill="none" stroke="#38bdf8" strokeWidth="2.2">
            <rect x="4" y="14" width="66" height="94" rx="2" strokeOpacity="0.9" />
            <line x1="4" y1="54" x2="46" y2="54" strokeOpacity="0.65" />
            <line x1="46" y1="14" x2="46" y2="108" strokeOpacity="0.65" />
            <line x1="46" y1="74" x2="70" y2="74" strokeOpacity="0.65" />
            <rect x="14" y="24" width="22" height="20" fill="#38bdf8" fillOpacity="0.16" />
            <circle cx="58" cy="40" r="6" stroke="#facc15" strokeWidth="2" />
          </g>
          {/* Wordmark */}
          <text
            x="90"
            y="58"
            fill="#f8fafc"
            fontFamily="Outfit, sans-serif"
            fontSize="48"
            fontWeight="700"
            letterSpacing="0.04em"
          >
            HOUSE 1:1
          </text>
          <text
            x="92"
            y="84"
            fill="#94a3b8"
            fontFamily="JetBrains Mono, monospace"
            fontSize="12.5"
            fontWeight="500"
            letterSpacing="0.18em"
          >
            ARCHITECTURAL WALKTHROUGH
          </text>
          <line x1="92" y1="98" x2="348" y2="98" stroke="#38bdf8" strokeOpacity="0.4" strokeWidth="1.5" />
          <text
            x="92"
            y="114"
            fill="#cbd5e1"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="12.5"
          >
            16 Rooms · Control Room · 14-Cam Live CCTV
          </text>
        </svg>

        <div className="flex flex-wrap items-center gap-3 mt-6">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3.5 rounded-md bg-[#f8fafc] text-[#0b0e13] font-display font-semibold text-base tracking-wide hover:bg-[#38bdf8] hover:text-[#08101c] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
          >
            Enter House
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartControlRoom();
            }}
            className="px-5 py-3.5 rounded-md bg-[#111927]/90 text-[#e2e8f0] border border-[#334155] font-medium text-sm hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
          >
            Start in Control Room
          </button>

          <PWAInstallButton />
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="relative z-10 px-5 sm:px-8 md:px-14 pb-6 flex items-center justify-between text-[11px] sm:text-xs text-[#cbd5e1]/85 font-mono-tech">
        <span className="hidden sm:inline">
          WASD Move · Mouse / Arrows Look · Space Jump · E Interact · F Throw · C CCTV · L Control Room · M Blueprint · Esc Pause
        </span>
        <span className="sm:hidden">
          Drag screen to look · Touch pad to walk · Tap Control Room, CCTV, or Map
        </span>
      </div>
    </div>
  );
};
