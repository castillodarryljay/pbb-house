import React from 'react';
import {
  BookOpen,
  ChevronRight,
  Megaphone,
  Play,
  Settings,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  CommunityStats,
  LiveUpdateAnnouncement,
} from '../services/appMetaService';
import { PWAInstallButton } from './PWAInstallButton';
import { PlayerAvatar } from './ui/PlayerAvatar';

interface TitleOverlayProps {
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onOpenFriends: () => void;
  onOpenHandbook: () => void;
  onCustomizeChibi: () => void;
  onOpenSettings: () => void;
  onOpenUpdatePublisher?: () => void;
  onShowLatestUpdate?: () => void;
  isOwner?: boolean;
  communityStats?: CommunityStats;
  latestUpdate?: LiveUpdateAnnouncement | null;
  activeLobbyCode?: string | null;
  userUid?: string | null;
  userDisplayName?: string | null;
  userPhotoURL?: string | null;
  onlineFriendsCount?: number;
  pendingSocialCount?: number;
}

export const PBB_LOGO_URL =
  '/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png';

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  onStart,
  onOpenMultiplayer,
  onOpenFriends,
  onOpenHandbook,
  onCustomizeChibi,
  onOpenSettings,
  onOpenUpdatePublisher,
  onShowLatestUpdate,
  isOwner = false,
  communityStats = { registeredCount: 0, onlineCount: 0, loaded: false },
  latestUpdate = null,
  activeLobbyCode,
  userUid,
  userDisplayName,
  userPhotoURL,
  onlineFriendsCount = 0,
  pendingSocialCount = 0,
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
      {/* Cinematic asymmetrical scrim keeping the 3D House showcase wide open on the right */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(100deg, rgba(6, 10, 18, 0.94) 0%, rgba(8, 13, 24, 0.78) 34%, rgba(8, 13, 24, 0.22) 64%, rgba(6, 10, 18, 0.4) 100%)',
        }}
      />
      <div
        className="fixed inset-x-0 bottom-0 h-24 pointer-events-none"
        style={{
          background: 'linear-gradient(0deg, rgba(6, 10, 18, 0.85) 0%, rgba(6, 10, 18, 0) 100%)',
        }}
      />

      {/* TOP BAR: Clean Wordmark Left, Unified Utility Bar Right */}
      <header className="relative z-10 w-full flex items-center justify-between gap-3 sm:px-3 md:px-6 shrink-0 pointer-events-auto">
        <span className="font-mono-tech text-[10px] sm:text-xs tracking-[0.2em] uppercase text-[#cbd5e1]/90 whitespace-nowrap shrink-0">
          Bahay ni Kuya
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton />

          <div className="flex items-center gap-1 p-1 rounded-xl ui-surface-hud border shadow-lg">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenMultiplayer();
              }}
              className="flex items-center gap-2 px-2.5 py-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer max-w-[165px] sm:max-w-[210px]"
              title="Account & Multiplayer Profile"
            >
              {userDisplayName ? (
                <PlayerAvatar
                  avatar={userPhotoURL}
                  name={userDisplayName}
                  uid={userUid ?? undefined}
                  size="xs"
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-[#17304d] border border-[#38bdf8]/60 flex items-center justify-center text-[10px] font-bold text-[#38bdf8] shrink-0">
                  H
                </div>
              )}
              <span className="text-[11px] sm:text-xs font-semibold text-[#f8fafc] truncate">
                {userDisplayName ? userDisplayName : 'Sign In'}
              </span>
            </button>

            <div className="w-px h-4 bg-white/12 shrink-0" aria-hidden="true" />

            <button
              type="button"
              data-testid="title-friends-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenFriends();
              }}
              className="relative flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-white/10 text-[#e2e8f0] hover:text-white transition-colors cursor-pointer shrink-0"
              title="Friends, Online Status & Game Invites"
            >
              <Users className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
              <span className="text-[11px] sm:text-xs font-semibold">Friends</span>
              {onlineFriendsCount > 0 && (
                <span className="font-mono-tech text-[10px] text-[#4ade80] font-semibold">
                  {onlineFriendsCount}
                </span>
              )}
              {pendingSocialCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white font-mono-tech font-bold text-[9px] leading-none">
                  {pendingSocialCount}
                </span>
              )}
            </button>

            {isOwner && onOpenUpdatePublisher && (
              <button
                type="button"
                data-testid="title-push-update-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenUpdatePublisher();
                }}
                aria-label="Push Update Notice"
                title="Push Update Notice to All Players"
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#facc15]/15 hover:bg-[#facc15]/25 border border-[#facc15]/45 text-[#fde047] transition-colors cursor-pointer shrink-0"
              >
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline text-[11px] font-display font-bold">
                  Push Update
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Game Settings"
              title="Game Settings"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg hover:bg-white/10 text-[#cbd5e1] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* CENTER STAGE: Clean Vertical Game Menu Rail */}
      <main className="relative z-10 my-auto py-3 sm:py-5 sm:px-3 md:px-6 w-full max-w-[420px] pointer-events-auto">
        {/* Brand Emblem */}
        <div className="flex items-center gap-3 sm:gap-4 mb-3.5 sm:mb-5">
          <div className="relative shrink-0 w-14 h-11 sm:w-20 sm:h-16 flex items-center justify-center">
            <img
              src={PBB_LOGO_URL}
              alt="Pinoy Big Brother Eye"
              className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(250,204,21,0.35)] select-none"
              draggable={false}
            />
          </div>
          <div className="min-w-0">
            <div className="font-mono-tech text-[10px] sm:text-[11px] font-semibold tracking-[0.2em] text-[#facc15] uppercase">
              Interactive 3D Edition
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-[0.02em] text-[#f8fafc] leading-none mt-0.5 drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
              PBB HOUSE
            </h1>
          </div>
        </div>

        <div className="h-[2px] w-full max-w-[300px] bg-gradient-to-r from-[#facc15] via-[#38bdf8] to-transparent mb-3.5 sm:mb-4" />

        {/* Live Registered & Online Players Indicator */}
        <div
          data-testid="title-community-status"
          className="mb-3 sm:mb-3.5 px-3.5 py-2 rounded-xl ui-surface-hud border flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5" title="Players currently online">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4ade80] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22c55e]" />
              </span>
              <span
                data-testid="title-online-count"
                className="font-mono-tech text-xs font-bold tabular-nums text-[#4ade80]"
              >
                {communityStats.loaded ? communityStats.onlineCount.toLocaleString() : '—'}
              </span>
              <span className="text-[11px] font-medium text-[#cbd5e1]">Online</span>
            </div>

            <span className="w-px h-3.5 bg-white/15 shrink-0" aria-hidden="true" />

            <div className="flex items-center gap-1.5" title="Total registered Housemates">
              <UserCheck className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              <span
                data-testid="title-registered-count"
                className="font-mono-tech text-xs font-bold tabular-nums text-[#f8fafc]"
              >
                {communityStats.loaded ? communityStats.registeredCount.toLocaleString() : '—'}
              </span>
              <span className="text-[11px] font-medium text-[#94a3b8]">Registered</span>
            </div>
          </div>

          {latestUpdate && onShowLatestUpdate && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onShowLatestUpdate();
              }}
              title={latestUpdate.title}
              className="px-2 py-0.5 rounded-md bg-[#facc15]/15 hover:bg-[#facc15]/25 border border-[#facc15]/40 text-[#fde047] font-mono-tech text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Megaphone className="w-3 h-3" />
              <span>{latestUpdate.version}</span>
            </button>
          )}
        </div>

        {/* Disciplined Game Navigation Stack */}
        <nav aria-label="Main Game Menu" className="flex flex-col gap-2 sm:gap-2.5">
          {/* 1 Dominant Primary CTA */}
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="group w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 rounded-xl bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] text-[#08101c] shadow-[0_12px_32px_rgba(250,204,21,0.26)] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#08101c]/15 flex items-center justify-center shrink-0">
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-[#08101c] text-[#08101c] ml-0.5" />
              </div>
              <div className="text-left min-w-0">
                <div className="font-display font-extrabold text-sm sm:text-base tracking-wide uppercase leading-tight">
                  Enter House
                </div>
                <div className="text-[11px] font-semibold text-[#08101c]/75 truncate">
                  {activeLobbyCode
                    ? `Return to Room ${activeLobbyCode}`
                    : 'Free Roam · 16 Rooms · Solo & Online'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          {/* Secondary Mode Cards */}
          <button
            type="button"
            data-testid="title-multiplayer-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMultiplayer();
            }}
            className="group w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl ui-surface-hud hover:bg-[#101c31] border hover:border-[#38bdf8]/70 text-[#f8fafc] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#38bdf8]/12 border border-[#38bdf8]/35 flex items-center justify-center text-[#38bdf8] shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="font-display font-bold text-xs sm:text-sm tracking-wide leading-tight flex items-center gap-2">
                  <span>{activeLobbyCode ? `Room ${activeLobbyCode}` : 'Game Modes & Multiplayer'}</span>
                </div>
                <div className="text-[11px] text-[#94a3b8] truncate">
                  7 Modes · Hide &amp; Seek · Freeze Tag · Impostor · Kuya Says
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748b] group-hover:text-[#38bdf8] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          <button
            type="button"
            data-testid="title-customize-chibi-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onCustomizeChibi();
            }}
            className="group w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl ui-surface-hud hover:bg-[#151d30] border hover:border-[#f472b6]/70 text-[#f8fafc] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#f472b6]/12 border border-[#f472b6]/35 flex items-center justify-center text-[#f472b6] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="font-display font-bold text-xs sm:text-sm tracking-wide leading-tight">
                  Chibi Studio
                </div>
                <div className="text-[11px] text-[#94a3b8] truncate">
                  Customize Hair, Outfits, Hats, Wings &amp; Height
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#64748b] group-hover:text-[#f472b6] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          {/* Balanced 2-Item Utility Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="title-handbook-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenHandbook();
              }}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl ui-surface-hud hover:bg-[#131d30] border hover:border-[#facc15]/65 text-[#fde047] font-display font-semibold text-xs tracking-wide transition-colors cursor-pointer"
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
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl ui-surface-hud hover:bg-[#131d30] border hover:border-[#38bdf8]/65 text-[#e2e8f0] font-display font-semibold text-xs tracking-wide transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Settings</span>
            </button>
          </div>
        </nav>
      </main>

      {/* BOTTOM BAR: Quiet Control Hints */}
      <footer className="relative z-10 w-full sm:px-3 md:px-6 pt-2 flex items-center justify-between gap-3 text-[10px] sm:text-[11px] text-[#94a3b8] font-mono-tech shrink-0">
        <span className="hidden lg:inline truncate">
          WASD Move · Space Jump · E Interact · T Camera · G Modes · F Friends · B Emotes · Esc Pause
        </span>
        <span className="lg:hidden truncate">
          Joystick Move · Drag Look · Tap Menu for Chibi, Map &amp; Controls
        </span>
        <span className="hidden sm:inline shrink-0 text-[#cbd5e1]/80">
          16 Rooms · 2F Control Deck
        </span>
      </footer>
    </div>
  );
};
