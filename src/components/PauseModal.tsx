import React from 'react';
import {
  BookOpen,
  Gamepad2,
  Home,
  Map as MapIcon,
  Play,
  RotateCcw,
  Settings,
  UserRound,
  Users,
} from 'lucide-react';
import type { ActivePanel, PlayerTelemetry } from '../engine/types';
import { PWAInstallButton } from './PWAInstallButton';

interface PauseModalProps {
  telemetry: PlayerTelemetry;
  litCount: number;
  totalRooms: number;
  onResume: () => void;
  onOpenPanel: (panel: ActivePanel) => void;
  onResetPosition: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  telemetry,
  litCount,
  totalRooms,
  onResume,
  onOpenPanel,
  onResetPosition,
  onReturnTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
      onClick={(e) => {
        if (e.target === e.currentTarget) onResume();
      }}
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#04070e]/78 backdrop-blur-md select-none"
    >
      <div className="game-panel-enter w-full max-w-md max-h-[92dvh] overflow-y-auto house-scroll rounded-xl bg-[#080d18]/96 border border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.72)] overflow-hidden">
        <div className="h-[2px] w-full bg-gradient-to-r from-[#facc15] via-[#38bdf8] to-transparent" />

        <div className="p-5 sm:p-6 space-y-5">
          {/* Header with clean unboxed location metadata */}
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
              alt="PBB House Logo"
              className="w-11 h-9 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold text-[#f8fafc] leading-tight">
                Paused
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-[#94a3b8] mt-0.5 truncate">
                <span className="text-[#e2e8f0] font-medium truncate">{telemetry.roomName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tech">{telemetry.floor}F</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tech">
                  {litCount}/{totalRooms} Lights
                </span>
              </div>
            </div>
          </div>

          {/* Primary Resume CTA */}
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] text-[#08101c] font-display font-extrabold text-sm tracking-wide uppercase flex items-center justify-center gap-2 shadow-[0_10px_26px_rgba(250,204,21,0.24)] cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-[#08101c]" />
            <span>Resume Game</span>
          </button>

          {/* Organized 2x2 Quick Navigation Grid */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenPanel('lobby')}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4 text-[#38bdf8] shrink-0" />
              <span className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                Modes &amp; Lobby
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('friends')}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-[#4ade80] shrink-0" />
              <span className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                Friends
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('character')}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <UserRound className="w-4 h-4 text-[#f472b6] shrink-0" />
              <span className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                Chibi Studio
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('blueprint')}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-left transition-colors cursor-pointer"
            >
              <MapIcon className="w-4 h-4 text-[#facc15] shrink-0" />
              <span className="font-display font-semibold text-xs text-[#f8fafc] truncate">
                Floor Map
              </span>
            </button>
          </div>

          {/* Secondary Utility Actions */}
          <div className="pt-2 border-t border-white/8 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="pause-settings-btn"
                onClick={() => onOpenPanel('settings')}
                className="py-2.5 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[#e2e8f0] font-display font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-[#94a3b8]" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPanel('handbook')}
                className="py-2.5 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[#e2e8f0] font-display font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#fde047]" />
                <span>Handbook</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onResetPosition}
                className="py-2.5 px-3 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/8 text-[#cbd5e1] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Respawn</span>
              </button>

              <button
                type="button"
                onClick={onReturnTitle}
                className="py-2.5 px-3 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/8 text-[#94a3b8] hover:text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Main Menu</span>
              </button>
            </div>

            <PWAInstallButton compact />
          </div>
        </div>
      </div>
    </div>
  );
};
