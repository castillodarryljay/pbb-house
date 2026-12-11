import React from 'react';
import { ArrowDown, ArrowUp, DoorOpen, Lock } from 'lucide-react';
import type { ElevatorFloor } from '../engine/types';
import { GamePanelShell } from './ui/GamePanelShell';

interface ElevatorPanelModalProps {
  currentFloor: ElevatorFloor;
  elevatorLocked: boolean;
  controlRoomLocked: boolean;
  onSelectFloor: (floor: ElevatorFloor) => void;
  onToggleDoors: () => void;
  onClose: () => void;
}

export const ElevatorPanelModal: React.FC<ElevatorPanelModalProps> = ({
  currentFloor,
  elevatorLocked,
  controlRoomLocked,
  onSelectFloor,
  onToggleDoors,
  onClose,
}) => {
  return (
    <GamePanelShell
      title="PBB House Elevator"
      subtitle="Select destination floor"
      icon={
        <img
          src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
          alt="PBB House"
          className="w-6 h-4 object-contain"
        />
      }
      accent="sky"
      maxWidthClass="max-w-sm"
      ariaLabel="PBB House Elevator Floor Panel"
      onClose={onClose}
    >
      <div className="p-4 sm:p-5 space-y-4">
        {/* Digital LED Floor Indicator */}
        <div className="rounded-lg bg-[#050912] border border-white/10 px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono-tech uppercase tracking-widest text-[#64748b]">
              Current Floor
            </div>
            <div
              data-testid="elevator-current-floor"
              className="font-mono-tech text-base sm:text-lg font-bold text-[#38bdf8] tracking-wide mt-0.5"
            >
              {currentFloor === '2F' ? '2F · CONTROL ROOM' : '1F · MAIN HOUSE'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center text-[#facc15]">
            {currentFloor === '1F' ? (
              <ArrowUp className="w-4 h-4" />
            ) : (
              <ArrowDown className="w-4 h-4" />
            )}
          </div>
        </div>

        {/* Floor Selection Buttons */}
        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="elevator-btn-2f"
            onClick={() => onSelectFloor('2F')}
            className={`w-full p-3.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
              currentFloor === '2F'
                ? 'bg-[#38bdf8]/12 border-[#38bdf8]/70 text-white'
                : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-[#e2e8f0] hover:border-[#38bdf8]/60'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-full border-2 font-mono-tech font-bold text-sm flex items-center justify-center shrink-0 ${
                  currentFloor === '2F'
                    ? 'bg-[#38bdf8] border-[#bae6fd] text-[#08101c]'
                    : 'bg-[#050912] border-[#38bdf8]/60 text-[#38bdf8]'
                }`}
              >
                2F
              </div>
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm sm:text-base text-[#f8fafc] leading-tight">
                  Control Room
                </div>
                <div className="text-[11px] text-[#94a3b8] mt-0.5 truncate">
                  Master Lighting, Locks &amp; Live CCTV Deck
                </div>
              </div>
            </div>
            {elevatorLocked || controlRoomLocked ? (
              <Lock className="w-4 h-4 text-[#f87171] shrink-0" />
            ) : currentFloor === '2F' ? (
              <span className="text-[10px] font-mono-tech uppercase text-[#38bdf8] shrink-0">
                Here
              </span>
            ) : null}
          </button>

          <button
            type="button"
            data-testid="elevator-btn-1f"
            onClick={() => onSelectFloor('1F')}
            className={`w-full p-3.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
              currentFloor === '1F'
                ? 'bg-[#facc15]/12 border-[#facc15]/70 text-white'
                : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-[#e2e8f0] hover:border-[#facc15]/60'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-full border-2 font-mono-tech font-bold text-sm flex items-center justify-center shrink-0 ${
                  currentFloor === '1F'
                    ? 'bg-[#facc15] border-[#fef08a] text-[#0b0e13]'
                    : 'bg-[#050912] border-[#facc15]/60 text-[#facc15]'
                }`}
              >
                1F
              </div>
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm sm:text-base text-[#f8fafc] leading-tight">
                  Main House
                </div>
                <div className="text-[11px] text-[#94a3b8] mt-0.5 truncate">
                  Living, Kitchen, Bedrooms, Bath &amp; Activity
                </div>
              </div>
            </div>
            {elevatorLocked ? (
              <Lock className="w-4 h-4 text-[#f87171] shrink-0" />
            ) : currentFloor === '1F' ? (
              <span className="text-[10px] font-mono-tech uppercase text-[#facc15] shrink-0">
                Here
              </span>
            ) : null}
          </button>
        </div>

        {/* Door Open / Close Utility */}
        <div className="pt-3 border-t border-white/8 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onToggleDoors();
              onClose();
            }}
            className="flex-1 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-[#e2e8f0] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <DoorOpen className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>Open / Close Doors</span>
          </button>
        </div>
      </div>
    </GamePanelShell>
  );
};
