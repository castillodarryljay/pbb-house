import React from 'react';
import { Play, RotateCcw, Home, Settings } from 'lucide-react';
import type { PlayerTelemetry } from '../engine/types';
import { PWAInstallButton } from './PWAInstallButton';

interface PauseModalProps {
  telemetry: PlayerTelemetry;
  litCount: number;
  totalRooms: number;
  onResume: () => void;
  onOpenSettings: () => void;
  onResetPosition: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  telemetry,
  litCount,
  totalRooms,
  onResume,
  onOpenSettings,
  onResetPosition,
  onReturnTitle,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PBB House Paused"
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/80"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto house-scroll rounded-lg bg-[#0d1420] border border-[#2d3b52] p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
            alt="PBB House Logo"
            className="w-10 h-8 object-contain shrink-0"
          />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#f8fafc] leading-tight">
              PBB House Paused
            </h2>
            <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
              Resume exploring or adjust your controls and settings.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 my-4 sm:my-5">
          <div className="p-3 rounded bg-[#121a28] border border-[#243247]">
            <div className="text-[11px] font-mono-tech uppercase text-[#94a3b8]">Zone</div>
            <div className="text-sm font-semibold text-[#f8fafc] mt-0.5 truncate">
              {telemetry.roomName}
            </div>
          </div>
          <div className="p-3 rounded bg-[#121a28] border border-[#243247]">
            <div className="text-[11px] font-mono-tech uppercase text-[#94a3b8]">
              Active Lights
            </div>
            <div className="text-sm font-semibold font-mono-tech text-[#f8fafc] mt-0.5">
              {litCount} / {totalRooms}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-md bg-[#f8fafc] hover:bg-[#38bdf8] text-[#0b0e13] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Resume Walkthrough</span>
          </button>

          <button
            type="button"
            data-testid="pause-settings-btn"
            onClick={onOpenSettings}
            className="w-full py-2.5 rounded-md bg-[#162235] hover:bg-[#1f314c] border border-[#38bdf8]/60 text-[#e0f2fe] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#38bdf8]" />
            <span>Game Settings &amp; Joystick</span>
          </button>

          <button
            type="button"
            onClick={onResetPosition}
            className="w-full py-2.5 rounded-md bg-[#162235] hover:bg-[#1f314c] border border-[#334155] text-[#f8fafc] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset to Living Area</span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 rounded-md bg-[#111824] hover:bg-[#1a2436] border border-[#243247] text-[#cbd5e1] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Return to Title</span>
          </button>
        </div>
      </div>
    </div>
  );
};
