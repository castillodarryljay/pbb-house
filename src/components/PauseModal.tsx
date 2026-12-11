import React from 'react';
import { Gamepad2, Home, Play, RotateCcw, Settings } from 'lucide-react';
import type { PlayerTelemetry } from '../engine/types';
import { PWAInstallButton } from './PWAInstallButton';

interface PauseModalProps {
  telemetry: PlayerTelemetry;
  litCount: number;
  totalRooms: number;
  onResume: () => void;
  onOpenModes: () => void;
  onOpenSettings: () => void;
  onResetPosition: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  telemetry,
  litCount,
  totalRooms,
  onResume,
  onOpenModes,
  onOpenSettings,
  onResetPosition,
  onReturnTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PBB House Paused"
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#050912]/82 backdrop-blur-sm"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto house-scroll rounded-xl bg-[#090f1d]/96 border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
            alt="PBB House Logo"
            className="w-11 h-9 object-contain shrink-0"
          />
          <div>
            <div className="text-[10px] font-mono-tech uppercase tracking-[0.2em] text-[#facc15]">
              Bahay ni Kuya
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#f8fafc] leading-tight">
              Game Paused
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 my-4 sm:my-5">
          <div className="p-3 rounded-lg bg-white/5 border border-white/10">
            <div className="text-[10px] font-mono-tech uppercase text-[#94a3b8]">Current Zone</div>
            <div className="text-sm font-display font-bold text-[#f8fafc] mt-0.5 truncate">
              {telemetry.roomName}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-white/5 border border-white/10">
            <div className="text-[10px] font-mono-tech uppercase text-[#94a3b8]">
              Active Lights
            </div>
            <div className="text-sm font-semibold font-mono-tech tabular-nums text-[#f8fafc] mt-0.5">
              {litCount} / {totalRooms}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-lg bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] text-[#08101c] font-display font-extrabold text-sm tracking-wide uppercase flex items-center justify-center gap-2 shadow-[0_8px_22px_rgba(250,204,21,0.25)] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-[#08101c]" />
            <span>Resume Game</span>
          </button>

          <button
            type="button"
            onClick={onOpenModes}
            className="w-full py-2.5 rounded-lg bg-[#0ea5e9]/18 hover:bg-[#0ea5e9]/28 border border-[#38bdf8]/60 text-[#e0f2fe] font-display font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4 text-[#38bdf8]" />
            <span>Game Modes &amp; Multiplayer</span>
          </button>

          <button
            type="button"
            data-testid="pause-settings-btn"
            onClick={onOpenSettings}
            className="w-full py-2.5 rounded-lg bg-white/6 hover:bg-white/12 border border-white/15 text-[#f8fafc] font-display font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#94a3b8]" />
            <span>Settings &amp; Controls</span>
          </button>

          <button
            type="button"
            onClick={onResetPosition}
            className="w-full py-2.5 rounded-lg bg-white/6 hover:bg-white/12 border border-white/12 text-[#e2e8f0] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Respawn in Living Area</span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 rounded-lg bg-white/4 hover:bg-white/10 border border-white/10 text-[#94a3b8] hover:text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
