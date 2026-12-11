import React, { useState } from 'react';
import {
  BookOpen,
  Cctv,
  Gamepad2,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  Settings,
  SlidersHorizontal,
  Smile,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type { ActivePanel, PlayerPose, PlayerTelemetry } from '../../engine/types';

interface HudQuickMenuProps {
  telemetry: PlayerTelemetry;
  canUseControlRoom: boolean;
  isLoggedIn: boolean;
  lobbyCode: string | null;
  playerCount: number;
  onlineFriendsCount: number;
  pendingSocialCount: number;
  poseTrayOpen: boolean;
  isCompactHud: boolean;
  onTogglePoseTray: () => void;
  onToggleCrouch: () => void;
  onSelectPose: (pose: PlayerPose) => void;
  onClearPose: () => void;
  onOpenPanel: (panel: ActivePanel) => void;
}

const POSE_OPTIONS: Array<{ id: PlayerPose | 'crouch'; label: string }> = [
  { id: 'crouch', label: 'Crouch' },
  { id: 'sit_floor', label: 'Sit' },
  { id: 'lie_floor', label: 'Lie Down' },
  { id: 'wave', label: 'Wave' },
  { id: 'cheer', label: 'Cheer' },
  { id: 'pushups', label: 'Push-Ups' },
  { id: 'situps', label: 'Sit-Ups' },
];

export const HudQuickMenu: React.FC<HudQuickMenuProps> = ({
  telemetry,
  canUseControlRoom,
  isLoggedIn,
  lobbyCode,
  playerCount,
  onlineFriendsCount,
  pendingSocialCount,
  poseTrayOpen,
  isCompactHud,
  onTogglePoseTray,
  onToggleCrouch,
  onSelectPose,
  onClearPose,
  onOpenPanel,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const hasActiveCustomPose =
    telemetry.pose !== 'none' && telemetry.pose !== 'interact';
  const btnPad = isCompactHud ? 'px-2.5 py-1.5' : 'px-3 py-2';

  const openFromDrawer = (panel: ActivePanel) => {
    setDrawerOpen(false);
    onOpenPanel(panel);
  };

  return (
    <div
      data-testid="hud-bottom-dock"
      className="flex flex-col items-center gap-1.5 max-w-full min-w-0 pointer-events-auto"
    >
      {/* Contextual 2F Control Room Quick Unlock Bar (only appears when physically in 2F Control Room) */}
      {canUseControlRoom && !drawerOpen && !poseTrayOpen && (
        <div className="game-panel-enter flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#070c16]/88 backdrop-blur-md border border-[#38bdf8]/45 shadow-lg">
          <span className="font-mono-tech text-[10px] text-[#7dd3fc] px-1 hidden sm:inline">
            2F Control Deck
          </span>
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-control-room-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPanel('control_room');
            }}
            className="px-2.5 py-1 rounded-lg bg-[#0ea5e9]/22 hover:bg-[#0ea5e9]/35 border border-[#38bdf8]/60 text-[#e0f2fe] text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>House Controls</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-cctv-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPanel('cctv');
            }}
            className="px-2.5 py-1 rounded-lg bg-[#22c55e]/20 hover:bg-[#22c55e]/32 border border-[#4ade80]/60 text-[#dcfce7] text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Cctv className="w-3.5 h-3.5 text-[#4ade80]" />
            <span>Live CCTV</span>
          </button>
        </div>
      )}

      {/* Slide-Up Unified House Menu Drawer */}
      {drawerOpen && (
        <div
          data-testid="hud-house-menu-drawer"
          className="game-panel-enter w-[min(92vw,340px)] p-2.5 rounded-xl bg-[#080d18]/95 backdrop-blur-xl border border-white/14 shadow-[0_20px_50px_rgba(0,0,0,0.68)] space-y-2"
        >
          <div className="flex items-center justify-between px-1">
            <span className="font-display font-bold text-xs text-[#e2e8f0]">House Menu</span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close House Menu"
              className="w-6 h-6 rounded-md bg-white/6 hover:bg-white/14 text-[#94a3b8] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-character-btn"
              onClick={() => openFromDrawer('character')}
              className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/8 text-left transition-colors cursor-pointer"
            >
              <UserRound className="w-4 h-4 text-[#f472b6] shrink-0" />
              <div className="min-w-0">
                <div className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                  Chibi Studio
                </div>
                <div className="text-[10px] text-[#94a3b8] font-mono-tech">[U] Customize</div>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-blueprint-btn"
              onClick={() => openFromDrawer('blueprint')}
              className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/8 text-left transition-colors cursor-pointer"
            >
              <MapIcon className="w-4 h-4 text-[#facc15] shrink-0" />
              <div className="min-w-0">
                <div className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                  Floor Map
                </div>
                <div className="text-[10px] text-[#94a3b8] font-mono-tech">[M] 16 Rooms</div>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-handbook-btn"
              onClick={() => openFromDrawer('handbook')}
              className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/8 text-left transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#fde047] shrink-0" />
              <div className="min-w-0">
                <div className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                  Handbook
                </div>
                <div className="text-[10px] text-[#94a3b8] font-mono-tech">[H] Rules</div>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-settings-drawer-btn"
              onClick={() => openFromDrawer('settings')}
              className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/8 text-left transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4 text-[#94a3b8] shrink-0" />
              <div className="min-w-0">
                <div className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                  Settings
                </div>
                <div className="text-[10px] text-[#94a3b8] font-mono-tech">[O] Controls</div>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-control-room-drawer-btn"
              onClick={() => openFromDrawer('control_room')}
              className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                canUseControlRoom
                  ? 'bg-[#0ea5e9]/15 hover:bg-[#0ea5e9]/25 border-[#38bdf8]/45'
                  : 'bg-white/[0.02] border-white/6 opacity-70'
              }`}
            >
              {canUseControlRoom ? (
                <SlidersHorizontal className="w-4 h-4 text-[#38bdf8] shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-[#64748b] shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                  Controls
                </div>
                <div className="text-[10px] text-[#94a3b8] font-mono-tech">
                  {canUseControlRoom ? '[L] Unlocked' : '2F Only'}
                </div>
              </div>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-cctv-drawer-btn"
              onClick={() => openFromDrawer('cctv')}
              className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                canUseControlRoom
                  ? 'bg-[#22c55e]/15 hover:bg-[#22c55e]/25 border-[#4ade80]/45'
                  : 'bg-white/[0.02] border-white/6 opacity-70'
              }`}
            >
              {canUseControlRoom ? (
                <Cctv className="w-4 h-4 text-[#4ade80] shrink-0" />
              ) : (
                <Lock className="w-4 h-4 text-[#64748b] shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                  Live CCTV
                </div>
                <div className="text-[10px] text-[#94a3b8] font-mono-tech">
                  {canUseControlRoom ? '[C] 14 Cams' : '2F Only'}
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Emote / Pose Quick Strip */}
      {poseTrayOpen && (
        <div
          data-testid="hud-pose-tray"
          className="game-panel-enter flex items-center gap-1 p-1 rounded-xl bg-[#080d18]/92 backdrop-blur-md border border-[#facc15]/45 shadow-[0_12px_32px_rgba(0,0,0,0.55)] overflow-x-auto max-w-full"
        >
          {POSE_OPTIONS.map((item) => {
            const isActive =
              item.id === 'crouch' ? telemetry.crouching : telemetry.pose === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`pose-btn-${item.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (item.id === 'crouch') {
                    onToggleCrouch();
                  } else {
                    onSelectPose(item.id);
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#facc15] text-[#08101c]'
                    : 'bg-white/[0.05] hover:bg-white/[0.12] text-[#f1f5f9]'
                }`}
              >
                {item.id === 'crouch' && telemetry.crouching ? 'Uncrouch' : item.label}
              </button>
            );
          })}
          {(hasActiveCustomPose || telemetry.crouching || telemetry.posture !== 'standing') && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onClearPose();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#ef4444]/22 hover:bg-[#ef4444]/35 border border-[#ef4444]/50 text-[11px] sm:text-xs font-semibold text-[#fecaca] cursor-pointer whitespace-nowrap shrink-0"
            >
              Stand
            </button>
          )}
        </div>
      )}

      {/* Clean 4-Button Primary Game Action Bar */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#070c16]/82 backdrop-blur-md border border-white/12 shadow-[0_12px_32px_rgba(0,0,0,0.48)] max-w-full">
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-lobby-btn"
          title="Game Modes & Multiplayer Lobby [G]"
          onClick={(e) => {
            e.currentTarget.blur();
            setDrawerOpen(false);
            onOpenPanel('lobby');
          }}
          className={`${btnPad} rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
            lobbyCode
              ? 'bg-[#0ea5e9]/22 border border-[#38bdf8]/65 text-[#e0f2fe]'
              : 'bg-white/[0.06] hover:bg-white/[0.14] text-[#f8fafc]'
          }`}
        >
          <Gamepad2
            className={`w-3.5 h-3.5 shrink-0 ${isLoggedIn ? 'text-[#4ade80]' : 'text-[#38bdf8]'}`}
          />
          <span>{lobbyCode ? `${lobbyCode} (${playerCount})` : 'Play'}</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-friends-btn"
          title="Friends, Online Presence & Game Invites [F]"
          onClick={(e) => {
            e.currentTarget.blur();
            setDrawerOpen(false);
            onOpenPanel('friends');
          }}
          className={`relative ${btnPad} rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
            pendingSocialCount > 0
              ? 'bg-[#22c55e]/20 border border-[#4ade80]/65 text-[#dcfce7]'
              : 'bg-white/[0.06] hover:bg-white/[0.14] text-[#f8fafc]'
          }`}
        >
          <Users className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
          <span>{onlineFriendsCount > 0 ? `Friends (${onlineFriendsCount})` : 'Friends'}</span>
          {pendingSocialCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white font-mono-tech font-bold text-[9px] leading-none">
              {pendingSocialCount}
            </span>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-pose-btn"
          title="Poses, Crouch & Emotes [B]"
          onClick={(e) => {
            e.currentTarget.blur();
            setDrawerOpen(false);
            onTogglePoseTray();
          }}
          className={`${btnPad} rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
            poseTrayOpen || hasActiveCustomPose || telemetry.crouching
              ? 'bg-[#facc15]/20 border border-[#facc15]/70 text-[#fef08a]'
              : 'bg-white/[0.06] hover:bg-white/[0.14] text-[#f8fafc]'
          }`}
        >
          <Smile className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
          <span>Emotes</span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-menu-drawer-btn"
          title="House Menu (Chibi, Map, Handbook, 2F Controls & Settings)"
          onClick={(e) => {
            e.currentTarget.blur();
            if (poseTrayOpen) onTogglePoseTray();
            setDrawerOpen((v) => !v);
          }}
          className={`${btnPad} rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
            drawerOpen
              ? 'bg-[#f8fafc] text-[#08101c]'
              : 'bg-white/[0.06] hover:bg-white/[0.14] text-[#f8fafc]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
          <span>Menu</span>
        </button>
      </div>
    </div>
  );
};
