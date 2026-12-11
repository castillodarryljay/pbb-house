import React from 'react';
import {
  BookOpen,
  ChevronRight,
  Play,
  Settings,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onOpenHandbook: () => void;
  onCustomizeChibi: () => void;
  onOpenSettings: () => void;
  activeLobbyCode?: string | null;
  userDisplayName?: string | null;
  userPhotoURL?: string | null;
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
  userPhotoURL,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none overflow-y-auto"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      {/* Cinematic asymmetrical scrim: deep anchor behind left menu rail, wide open 3D House showcase on right */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(100deg, rgba(6, 10, 18, 0.94) 0%, rgba(8, 14, 26, 0.80) 34%, rgba(9, 15, 28, 0.24) 64%, rgba(6, 10, 18, 0.42) 100%)',
        }}
      />
      <div
        className="fixed inset-x-0 bottom-0 h-28 pointer-events-none"
        style={{
          background:
            'linear-gradient(0deg, rgba(6, 10, 18, 0.88) 0%, rgba(6, 10, 18, 0) 100%)',
        }}
      />

      {/* TOP BAR: Authentic Game Header + Account Badge + Quick Utility */}
      <header className="relative z-10 w-full flex items-center justify-between gap-2 sm:px-3 md:px-6 shrink-0 pointer-events-auto">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2 h-2 rounded-full bg-[#22c55e] shadow-[0_0_8px_#22c55e] shrink-0" />
          <span className="font-mono-tech text-[10px] sm:text-xs tracking-[0.2em] uppercase text-[#cbd5e1] truncate">
            Bahay ni Kuya · Live 3D
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMultiplayer();
            }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0c1424]/95 border border-[#2b3f5e] hover:border-[#38bdf8] transition-colors cursor-pointer max-w-[175px] sm:max-w-[230px]"
            title="Account & Multiplayer Profile"
          >
            {userPhotoURL ? (
              <img
                src={userPhotoURL}
                alt={userDisplayName ?? 'Housemate'}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover border border-[#38bdf8]/70 shrink-0"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-[#17304d] border border-[#38bdf8]/70 flex items-center justify-center text-[10px] font-bold text-[#38bdf8] shrink-0">
                {(userDisplayName ?? 'H').slice(0, 1).toUpperCase()}
              </div>
            )}
            <span className="text-[11px] sm:text-xs font-semibold text-[#f8fafc] truncate">
              {userDisplayName ? userDisplayName : 'Sign In / Profile'}
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="Game Settings"
            title="Game Settings"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-[#0c1424]/95 border border-[#2b3f5e] hover:border-[#38bdf8] text-[#cbd5e1] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* CENTER STAGE: Vertical Game Main Menu Rail on the Left, Unobstructed 3D House on the Right */}
      <main className="relative z-10 my-auto py-3 sm:py-5 sm:px-3 md:px-6 w-full max-w-[430px] pointer-events-auto">
        {/* Iconic PBB Brand Emblem */}
        <div className="flex items-center gap-3 sm:gap-4 mb-3 sm:mb-5">
          <div className="relative shrink-0 w-14 h-11 sm:w-20 sm:h-16 flex items-center justify-center">
            <img
              src={PBB_LOGO_URL}
              alt="Pinoy Big Brother Eye"
              className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(250,204,21,0.4)] select-none"
              draggable={false}
            />
          </div>
          <div className="min-w-0">
            <div className="font-mono-tech text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] text-[#facc15] uppercase">
              Official 3D House Edition
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-[0.03em] text-[#f8fafc] leading-none mt-0.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
              PBB HOUSE
            </h1>
          </div>
        </div>

        {/* Accent Rule */}
        <div className="h-[2px] w-full max-w-[320px] bg-gradient-to-r from-[#facc15] via-[#38bdf8] to-transparent mb-4 sm:mb-5" />

        {/* Vertical Game Menu Stack */}
        <nav aria-label="Main Game Menu" className="flex flex-col gap-2 sm:gap-2.5">
          {/* Primary PLAY CTA */}
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="group w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3 sm:py-4 rounded-lg bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] text-[#08101c] shadow-[0_10px_28px_rgba(250,204,21,0.28)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#facc15]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-[#08101c]/15 flex items-center justify-center shrink-0">
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-[#08101c] text-[#08101c] ml-0.5" />
              </div>
              <div className="text-left min-w-0">
                <div className="font-display font-extrabold text-sm sm:text-base tracking-wide uppercase leading-tight">
                  Enter House
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-[#08101c]/75 truncate">
                  {activeLobbyCode
                    ? `Return to Live Room ${activeLobbyCode}`
                    : 'Free Roam · All 16 Rooms · Offline Ready'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          {/* Multiplayer & QR */}
          <button
            type="button"
            data-testid="title-multiplayer-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMultiplayer();
            }}
            className="group w-full flex items-center justify-between gap-3 px-4 py-2.5 sm:py-3 rounded-lg bg-[#0d192b]/95 hover:bg-[#132742] border border-[#2c4a70] hover:border-[#38bdf8] text-[#f8fafc] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-md bg-[#38bdf8]/15 border border-[#38bdf8]/40 flex items-center justify-center text-[#38bdf8] shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="font-display font-bold text-xs sm:text-sm tracking-wide uppercase leading-tight flex items-center gap-2">
                  <span>{activeLobbyCode ? `Room: ${activeLobbyCode}` : 'Multiplayer Lobby'}</span>
                  {activeLobbyCode && (
                    <span className="px-1.5 py-0.5 rounded bg-[#22c55e]/20 text-[#4ade80] font-mono-tech text-[9px]">
                      LIVE
                    </span>
                  )}
                </div>
                <div className="text-[10px] sm:text-[11px] text-[#94a3b8] truncate">
                  7 Modes · Hide &amp; Seek · Freeze Tag · Impostor · Kuya Says
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748b] group-hover:text-[#38bdf8] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          {/* Chibi Studio */}
          <button
            type="button"
            data-testid="title-customize-chibi-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onCustomizeChibi();
            }}
            className="group w-full flex items-center justify-between gap-3 px-4 py-2.5 sm:py-3 rounded-lg bg-[#0c1424]/95 hover:bg-[#172136] border border-[#293548] hover:border-[#f472b6] text-[#f8fafc] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-md bg-[#f472b6]/15 border border-[#f472b6]/40 flex items-center justify-center text-[#f472b6] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="font-display font-bold text-xs sm:text-sm tracking-wide uppercase leading-tight">
                  Chibi Studio
                </div>
                <div className="text-[10px] sm:text-[11px] text-[#94a3b8] truncate">
                  Hair, Outfits, Hats, Wings &amp; True-to-Size Height
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748b] group-hover:text-[#f472b6] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          {/* Compact Secondary Row: Handbook + Settings */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="title-handbook-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenHandbook();
              }}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#0c1424]/95 hover:bg-[#192233] border border-[#293548] hover:border-[#facc15] text-[#fde047] font-display font-semibold text-xs tracking-wide uppercase transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Handbook</span>
            </button>

            <button
              type="button"
              data-testid="title-settings-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#0c1424]/95 hover:bg-[#192233] border border-[#293548] hover:border-[#38bdf8] text-[#e2e8f0] font-display font-semibold text-xs tracking-wide uppercase transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Settings</span>
            </button>
          </div>
        </nav>
      </main>

      {/* BOTTOM BAR: Clean Control Legend */}
      <footer className="relative z-10 w-full sm:px-3 md:px-6 pt-2 flex items-center justify-between gap-3 text-[10px] sm:text-[11px] text-[#cbd5e1]/85 font-mono-tech shrink-0">
        <span className="hidden lg:inline truncate">
          WASD Move · Space Jump · V Crouch · B Poses · E Interact · T Chase/POV · G Multiplayer · O Settings
        </span>
        <span className="lg:hidden truncate">
          Thumb Joystick · Drag to Look · Tap Pose for Crouch, Sit &amp; Emotes
        </span>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-[#94a3b8] shrink-0">
          <UserRound className="w-3 h-3 text-[#38bdf8]" />
          16 Rooms · 2F CCTV
        </span>
      </footer>
    </div>
  );
};
