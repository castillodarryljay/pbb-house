import React from 'react';
import { ArrowDown, ArrowUp, DoorOpen, Lock, X } from 'lucide-react';
import type { ElevatorFloor } from '../engine/types';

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PBB House Elevator Floor Panel"
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/80"
    >
      <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto house-scroll rounded-lg bg-[#0d1420] border border-[#334155] shadow-2xl overflow-hidden">
        {/* Brushed Steel Top Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#243247] bg-[#111b2c]">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
              alt="PBB House"
              className="w-8 h-6 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#f8fafc] leading-tight">
                PBB House Elevator
              </h2>
              <p className="text-[11px] font-mono-tech text-[#94a3b8]">
                Select destination floor
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close elevator panel"
            className="w-8 h-8 rounded-md bg-[#182336] hover:bg-[#23324a] border border-[#334155] flex items-center justify-center text-[#cbd5e1] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Digital LED Floor Indicator */}
          <div className="rounded-md bg-[#070c14] border border-[#1e2d44] px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono-tech uppercase tracking-widest text-[#64748b]">
                Current Floor
              </div>
              <div
                data-testid="elevator-current-floor"
                className="font-mono-tech text-lg font-bold text-[#38bdf8] tracking-wide mt-0.5"
              >
                {currentFloor === '2F' ? '2F · CONTROL ROOM' : '1F · MAIN HOUSE'}
              </div>
            </div>
            <div className="w-9 h-9 rounded bg-[#0f1d31] border border-[#243c5c] flex items-center justify-center text-[#facc15]">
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
              className={`w-full p-3.5 rounded-md border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                currentFloor === '2F'
                  ? 'bg-[#132c47] border-[#38bdf8] text-white'
                  : 'bg-[#121c2c] hover:bg-[#192840] border-[#2a3b55] text-[#e2e8f0] hover:border-[#38bdf8]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-full border-2 font-mono-tech font-bold text-sm flex items-center justify-center shrink-0 ${
                    currentFloor === '2F'
                      ? 'bg-[#38bdf8] border-[#bae6fd] text-[#08101c]'
                      : 'bg-[#0b1320] border-[#38bdf8]/70 text-[#38bdf8]'
                  }`}
                >
                  2F
                </div>
                <div className="min-w-0">
                  <div className="font-display font-semibold text-sm sm:text-base text-[#f8fafc] leading-tight">
                    Control Room
                  </div>
                  <div className="text-[11px] text-[#94a3b8] mt-0.5 truncate">
                    Master Lighting, Locks & Live CCTV Deck
                  </div>
                </div>
              </div>
              {(elevatorLocked || controlRoomLocked) ? (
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
              className={`w-full p-3.5 rounded-md border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                currentFloor === '1F'
                  ? 'bg-[#2a2410] border-[#facc15] text-white'
                  : 'bg-[#121c2c] hover:bg-[#192840] border-[#2a3b55] text-[#e2e8f0] hover:border-[#facc15]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-full border-2 font-mono-tech font-bold text-sm flex items-center justify-center shrink-0 ${
                    currentFloor === '1F'
                      ? 'bg-[#facc15] border-[#fef08a] text-[#0b0e13]'
                      : 'bg-[#0b1320] border-[#facc15]/70 text-[#facc15]'
                  }`}
                >
                  1F
                </div>
                <div className="min-w-0">
                  <div className="font-display font-semibold text-sm sm:text-base text-[#f8fafc] leading-tight">
                    Main House
                  </div>
                  <div className="text-[11px] text-[#94a3b8] mt-0.5 truncate">
                    Living, Kitchen, Bedrooms, Bath & Activity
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
          <div className="pt-2 border-t border-[#1f2b3d] flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onToggleDoors();
                onClose();
              }}
              className="flex-1 py-2 rounded-md bg-[#162235] hover:bg-[#1e3250] border border-[#334155] text-xs font-medium text-[#e2e8f0] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <DoorOpen className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>Open / Close Doors</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-[#111824] hover:bg-[#1a2436] border border-[#243247] text-xs font-medium text-[#cbd5e1] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
