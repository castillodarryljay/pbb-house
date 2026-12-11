import React from 'react';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onOpenHandbook: () => void;
  onCustomizeChibi: () => void;
  onOpenSettings: () => void;
  activeLobbyCode?: string | null;
  userDisplayName?: string | null;
}

export const PBB_LOGO_URL =
  '/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png';

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  onStart,
  onOpenMultiplayer,
  onOpenHandbook,
  onCustomizeChibi,
  onOpenSettings,
  activeLobbyCode,
  userDisplayName,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none overflow-y-auto"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
      }}
    >
      {/* Measured left-to-right scrim preserving calm negative space for title lockup */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(9, 13, 21, 0.9) 0%, rgba(9, 13, 21, 0.62) 42%, rgba(9, 13, 21, 0.16) 74%, rgba(9, 13, 21, 0.34) 100%)',
        }}
      />

      {/* Top safe margin spacer */}
      <div className="relative z-10 h-2 sm:h-6 shrink-0" />

      {/* Left-third PBB House Brand Lockup — adapts seamlessly to portrait, short landscape, tablet, and desktop */}
      <div className="relative z-10 sm:px-4 md:px-10 max-w-2xl pointer-events-auto my-auto">
        <div className="flex items-center gap-3.5 sm:gap-5 mb-3 sm:mb-5">
          <div className="relative shrink-0 w-16 h-12 sm:w-24 sm:h-[72px] md:w-28 md:h-[84px] flex items-center justify-center">
            <img
              src={PBB_LOGO_URL}
              alt="PBB House Logo"
              className="w-full h-full object-contain drop-shadow-[0_4px_18px_rgba(250,204,21,0.32)] select-none"
              draggable={false}
            />
          </div>

          <div className="min-w-0">
            <h1 className="font-display font-bold text-3xl sm:text-5xl md:text-6xl tracking-[0.04em] text-[#f8fafc] leading-none">
              PBB HOUSE
            </h1>
            <p className="font-mono-tech text-[10px] sm:text-xs font-medium tracking-[0.18em] text-[#facc15] uppercase mt-1.5">
              OFFICIAL HOUSEMATES MULTIPLAYER &amp; 3D WALKTHROUGH
            </p>
          </div>
        </div>

        <div className="h-px w-full max-w-[380px] bg-gradient-to-r from-[#38bdf8]/70 via-[#facc15]/50 to-transparent mb-2.5 sm:mb-3" />

        <p className="text-xs sm:text-sm text-[#cbd5e1] font-medium">
          {userDisplayName
            ? `Signed in as ${userDisplayName}${activeLobbyCode ? ` · Room ${activeLobbyCode}` : ''} · `
            : ''}
          Hide &amp; Seek · Secret Impostor · Ligtask Tasks · 2F Control Room CCTV
        </p>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-4 sm:mt-6">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-5 py-2.5 sm:px-7 sm:py-3.5 rounded-md bg-[#f8fafc] text-[#0b0e13] font-display font-semibold text-sm sm:text-base tracking-wide hover:bg-[#38bdf8] hover:text-[#08101c] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
          >
            Enter House
          </button>

          <button
            type="button"
            data-testid="title-multiplayer-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMultiplayer();
            }}
            className="px-4 py-2.5 sm:px-5 sm:py-3.5 rounded-md bg-[#0f2947] text-[#f8fafc] border border-[#38bdf8]/80 font-medium text-xs sm:text-sm hover:bg-[#38bdf8] hover:text-[#08101c] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8]"
          >
            {activeLobbyCode ? `Room: ${activeLobbyCode}` : 'Multiplayer & QR'}
          </button>

          <button
            type="button"
            data-testid="title-customize-chibi-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onCustomizeChibi();
            }}
            className="px-4 py-2.5 sm:px-5 sm:py-3.5 rounded-md bg-[#17253a] text-[#f8fafc] border border-[#f472b6]/70 font-medium text-xs sm:text-sm hover:bg-[#f472b6] hover:text-[#08101c] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6]"
          >
            Customize Chibi
          </button>

          <button
            type="button"
            data-testid="title-handbook-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenHandbook();
            }}
            className="px-4 py-2.5 sm:px-5 sm:py-3.5 rounded-md bg-[#111927] text-[#fde047] border border-[#facc15]/55 font-medium text-xs sm:text-sm hover:bg-[#facc15] hover:text-[#08101c] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#facc15]"
          >
            PBB Handbook
          </button>

          <button
            type="button"
            data-testid="title-settings-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="px-4 py-2.5 sm:px-5 sm:py-3.5 rounded-md bg-[#111927] text-[#cbd5e1] border border-[#334155] font-medium text-xs sm:text-sm hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Settings
          </button>

          <PWAInstallButton />
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="relative z-10 sm:px-4 md:px-10 pt-3 pb-1 flex items-center justify-between text-[10px] sm:text-xs text-[#cbd5e1]/85 font-mono-tech shrink-0">
        <span className="hidden lg:inline">
          WASD Move · Mouse Look · E Interact · T POV/Chase Cam · O Settings · G Multiplayer · H Handbook · U Chibi · M Map
        </span>
        <span className="lg:hidden">
          Thumb joystick to walk · Drag to look · Tap Settings for controls &amp; camera
        </span>
      </div>
    </div>
  );
};
