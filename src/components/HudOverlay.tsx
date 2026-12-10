import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Cctv,
  ChevronDown,
  ChevronUp,
  Hand,
  Map as MapIcon,
  Pause,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ROOMS } from '../engine/houseLayout';
import type { ActivePanel, HouseSystemsState, PlayerTelemetry } from '../engine/types';

interface HudOverlayProps {
  telemetry: PlayerTelemetry;
  systems: HouseSystemsState;
  toastMessage: string | null;
  onOpenPanel: (panel: ActivePanel) => void;
  onToggleAudio: () => void;
  onPause: () => void;
  onInteractClick: () => void;
  onVirtualMove: (forward: number, right: number) => void;
  onJump: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  telemetry,
  systems,
  toastMessage,
  onOpenPanel,
  onToggleAudio,
  onPause,
  onInteractClick,
  onVirtualMove,
  onJump,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Ensure virtual movement resets if HUD unmounts while a touch button is held
  useEffect(() => {
    return () => {
      onVirtualMove(0, 0);
    };
  }, [onVirtualMove]);

  const stopMove = () => onVirtualMove(0, 0);

  // Convert world (x,z) to minimap SVG viewBox [0..140, 0..190]
  const mapX = (x: number) => ((x - -17) / (17.5 - -17)) * 130 + 5;
  const mapY = (z: number) => ((z - -26.5) / (23 - -26.5)) * 180 + 5;
  const px = mapX(telemetry.x);
  const py = mapY(telemetry.z);
  const headingDeg = (-telemetry.yaw * 180) / Math.PI;

  const activeLightCount = Object.values(systems.lights).filter((l) => l.on).length;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top-Left Perimeter Cluster: Current Room + Architectural Minimap */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex items-start gap-2 sm:gap-3 pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenPanel('blueprint');
          }}
          aria-label="Open interactive blueprint floor plan"
          className="group relative bg-[#0c121d]/90 border border-[#334155]/90 rounded-md p-1 sm:p-1.5 hover:border-[#38bdf8] transition-colors cursor-pointer shrink-0"
        >
          <svg
            viewBox="0 0 140 190"
            className="w-[62px] h-[84px] sm:w-[82px] sm:h-[112px] block"
            aria-hidden="true"
          >
            <rect width="140" height="190" fill="#0b1830" rx="2" />
            {ROOMS.map((r) => {
              const x = mapX(r.bounds.minX);
              const y = mapY(r.bounds.minZ);
              const w = mapX(r.bounds.maxX) - x;
              const h = mapY(r.bounds.maxZ) - y;
              const isCurrent = r.id === telemetry.roomId;
              const isLit = systems.masterPower && systems.lights[r.id]?.on;
              const isControl = r.id === 'control_room';
              return (
                <rect
                  key={r.id}
                  x={x}
                  y={y}
                  width={Math.max(2, w)}
                  height={Math.max(2, h)}
                  fill={
                    isCurrent
                      ? '#38bdf8'
                      : isControl
                        ? '#1e3a5f'
                        : isLit
                          ? '#1b4a8a'
                          : '#0f213d'
                  }
                  fillOpacity={isCurrent ? 0.52 : 0.72}
                  stroke={isControl ? '#38bdf8' : '#7cb7ff'}
                  strokeOpacity={isCurrent ? 1 : 0.48}
                  strokeWidth={isCurrent ? 1.4 : 0.8}
                />
              );
            })}
            {/* Live Player Position & Look Heading Arrow */}
            <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
              <polygon points="0,-6 4,4 0,2 -4,4" fill="#facc15" stroke="#0b0e13" strokeWidth="0.9" />
            </g>
          </svg>
        </button>

        <div className="bg-[#0c121d]/90 border border-[#334155]/85 rounded-md px-2.5 py-2 sm:px-3.5 sm:py-2.5 min-w-[132px] sm:min-w-[172px] max-w-[180px] sm:max-w-none">
          <div className="text-[10px] sm:text-[11px] font-mono-tech uppercase tracking-wider text-[#94a3b8]">
            Current Zone
          </div>
          <div
            data-testid="current-room-name"
            className="text-sm sm:text-base font-display font-semibold text-[#f8fafc] leading-tight mt-0.5 truncate"
          >
            {telemetry.roomName}
          </div>
          <div className="text-[11px] sm:text-xs text-[#94a3b8] mt-1 font-mono-tech truncate">
            Lights {activeLightCount}/{ROOMS.length} · {systems.activePreset}
          </div>
        </div>
      </div>

      {/* Top-Right Compact Utility Icons */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleAudio();
          }}
          aria-label={systems.ambientAudio ? 'Mute audio' : 'Unmute audio'}
          className="w-10 h-10 rounded-md bg-[#0c121d]/90 border border-[#334155]/90 flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer"
        >
          {systems.ambientAudio ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#f87171]" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          aria-label="Pause walkthrough"
          className="w-10 h-10 rounded-md bg-[#0c121d]/90 border border-[#334155]/90 flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Center Reticle & Contextual Interact Prompt */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
        <div
          className={`w-2 h-2 rounded-full border transition-transform duration-150 ${
            telemetry.interactPrompt
              ? 'bg-[#38bdf8] border-white scale-125'
              : 'bg-white/80 border-[#0b0e13]'
          }`}
        />

        {telemetry.holdingPropLabel ? (
          <div className="mt-5 px-3.5 py-1.5 rounded bg-[#0c121d]/92 border border-[#38bdf8]/70 text-xs text-[#f8fafc] font-medium whitespace-nowrap">
            Holding {telemetry.holdingPropLabel} · [F] Throw · [E] Drop
          </div>
        ) : telemetry.interactPrompt ? (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteractClick();
            }}
            className="mt-5 px-3.5 py-1.5 rounded bg-[#0c121d]/94 border border-[#38bdf8] text-xs text-[#f8fafc] font-medium whitespace-nowrap pointer-events-auto cursor-pointer"
          >
            <span className="font-mono-tech text-[#38bdf8] mr-1.5">[E]</span>
            {telemetry.interactPrompt.label} · {telemetry.interactPrompt.actionHint}
          </button>
        ) : null}
      </div>

      {/* Subtle Transient Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          className="absolute top-20 left-1/2 -translate-x-1/2 px-4 py-2 rounded-md bg-[#0f172a]/95 border border-[#38bdf8]/60 text-xs text-[#f1f5f9] font-medium"
        >
          {toastMessage}
        </div>
      )}

      {/* Mobile / Android APK Touch Controls (visible on narrow/touch viewports) */}
      <div className="md:hidden absolute bottom-24 left-3 pointer-events-auto">
        <div
          aria-label="Touch movement pad"
          className="grid grid-cols-3 gap-1.5 w-[138px] touch-none"
        >
          <div />
          <button
            type="button"
            aria-label="Walk forward"
            onPointerDown={(e) => {
              e.preventDefault();
              onVirtualMove(1, 0);
            }}
            onPointerUp={stopMove}
            onPointerLeave={stopMove}
            onPointerCancel={stopMove}
            className="h-11 rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] flex items-center justify-center text-[#f8fafc]"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Strafe left"
            onPointerDown={(e) => {
              e.preventDefault();
              onVirtualMove(0, -1);
            }}
            onPointerUp={stopMove}
            onPointerLeave={stopMove}
            onPointerCancel={stopMove}
            className="h-11 rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] flex items-center justify-center text-[#f8fafc]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Walk backward"
            onPointerDown={(e) => {
              e.preventDefault();
              onVirtualMove(-1, 0);
            }}
            onPointerUp={stopMove}
            onPointerLeave={stopMove}
            onPointerCancel={stopMove}
            className="h-11 rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] flex items-center justify-center text-[#f8fafc]"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Strafe right"
            onPointerDown={(e) => {
              e.preventDefault();
              onVirtualMove(0, 1);
            }}
            onPointerUp={stopMove}
            onPointerLeave={stopMove}
            onPointerCancel={stopMove}
            className="h-11 rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] flex items-center justify-center text-[#f8fafc]"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="md:hidden absolute bottom-24 right-3 flex flex-col gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onInteractClick();
          }}
          aria-label="Interact with object"
          className={`px-3.5 h-11 rounded-md border text-xs font-semibold flex items-center justify-center gap-1.5 ${
            telemetry.interactPrompt || telemetry.holdingPropLabel
              ? 'bg-[#0ea5e9] border-[#7dd3fc] text-[#08101c]'
              : 'bg-[#0c121d]/88 border-[#334155] text-[#cbd5e1]'
          }`}
        >
          <Hand className="w-4 h-4" />
          <span>Use</span>
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onJump();
          }}
          aria-label="Jump"
          className="px-3.5 h-11 rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] text-[#f8fafc] text-xs font-semibold"
        >
          Jump
        </button>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 max-w-[calc(100vw-16px)] flex flex-col items-center pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setDockCollapsed((v) => !v);
          }}
          aria-label={dockCollapsed ? 'Show controls dock' : 'Hide controls dock'}
          className="mb-1.5 px-3 py-1 rounded-t bg-[#0c121d]/90 border border-[#334155]/90 text-[11px] font-mono-tech text-[#cbd5e1] hover:text-white flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-[#0c121d]/94 border border-[#334155]/95 shadow-lg">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('control_room');
              }}
              className="px-2.5 sm:px-3.5 py-2 rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span className="hidden sm:inline">Control Room</span>
              <span className="sm:hidden">Controls</span>
              <span className="hidden sm:inline font-mono-tech text-[10px] text-[#94a3b8]">[L]</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('cctv');
              }}
              className="px-2.5 sm:px-3.5 py-2 rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Cctv className="w-3.5 h-3.5 text-[#22c55e]" />
              <span className="hidden sm:inline">CCTV Cameras (14)</span>
              <span className="sm:hidden">CCTV (14)</span>
              <span className="hidden sm:inline font-mono-tech text-[10px] text-[#94a3b8]">[C]</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('blueprint');
              }}
              className="px-2.5 sm:px-3.5 py-2 rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#facc15]" />
              <span className="hidden sm:inline">Blueprint Map</span>
              <span className="sm:hidden">Map</span>
              <span className="hidden sm:inline font-mono-tech text-[10px] text-[#94a3b8]">[M]</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
