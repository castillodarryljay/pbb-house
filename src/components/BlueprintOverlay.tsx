import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Cctv,
  Lightbulb,
  Lock,
  Maximize2,
  Minimize2,
  Navigation,
  X,
} from 'lucide-react';
import { CCTV_CAMERAS, ROOMS, worldToBlueprintUv } from '../engine/houseLayout';
import type { HouseSystemsState, PlayerTelemetry, RoomId } from '../engine/types';

interface BlueprintOverlayProps {
  telemetry: PlayerTelemetry;
  systems: HouseSystemsState;
  canUseControlRoom: boolean;
  onClose: () => void;
  onTeleportToRoom: (roomId: RoomId) => void;
  onRideToControlRoom: () => void;
  onOpenCctvCamera: (cameraId: string) => void;
  onToggleRoomLight: (roomId: RoomId) => void;
}

function readShortLandscape(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight < 560 && window.innerWidth > window.innerHeight;
}

export const BlueprintOverlay: React.FC<BlueprintOverlayProps> = ({
  telemetry,
  systems,
  canUseControlRoom,
  onClose,
  onTeleportToRoom,
  onRideToControlRoom,
  onOpenCctvCamera,
  onToggleRoomLight,
}) => {
  const mainFloorRooms = ROOMS.filter((r) => (r.floor ?? 1) === 1);
  const initialRoomId: RoomId =
    telemetry.roomId === 'control_room' ? 'elevator' : telemetry.roomId;
  const [selectedRoomId, setSelectedRoomId] = useState<RoomId>(initialRoomId);
  const [isShortLandscape, setIsShortLandscape] = useState<boolean>(readShortLandscape);
  // Default to zoomed-in pan-and-scroll on short phone landscape so room pins stay large & tappable
  const [zoomed, setZoomed] = useState<boolean>(readShortLandscape);
  const mapScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => setIsShortLandscape(readShortLandscape());
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    window.visualViewport?.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      window.visualViewport?.removeEventListener('resize', sync);
    };
  }, []);

  const selectedRoom =
    mainFloorRooms.find((r) => r.id === selectedRoomId) ?? mainFloorRooms[0];
  const matchingCam =
    CCTV_CAMERAS.find((c) => c.roomId === selectedRoom.id) ?? CCTV_CAMERAS[0];
  const playerUv = worldToBlueprintUv(telemetry.x, telemetry.z);
  const isSelectedLit = systems.masterPower && systems.lights[selectedRoom.id]?.on;

  // Auto-center the zoomed floor plan on the player's current position (or selected room)
  useEffect(() => {
    const el = mapScrollRef.current;
    if (!el || !zoomed) return;
    const focusU = telemetry.floor === 1 ? playerUv.u : selectedRoom.blueprintPin.u;
    const focusV = telemetry.floor === 1 ? playerUv.v : selectedRoom.blueprintPin.v;
    requestAnimationFrame(() => {
      const targetLeft = Math.max(0, el.scrollWidth * focusU - el.clientWidth * 0.5);
      const targetTop = Math.max(0, el.scrollHeight * focusV - el.clientHeight * 0.5);
      el.scrollTo({ left: targetLeft, top: targetTop, behavior: 'auto' });
    });
  }, [zoomed, isShortLandscape, telemetry.floor, playerUv.u, playerUv.v, selectedRoom.blueprintPin.u, selectedRoom.blueprintPin.v]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PBB House Blueprint Floor Plan"
      className={`fixed inset-0 z-30 flex items-center justify-center bg-[#070a10]/88 ${
        isShortLandscape ? 'p-1.5' : 'p-2.5 sm:p-6'
      }`}
    >
      <div
        className={`w-full max-w-5xl flex flex-col rounded-lg bg-[#0d1420] border border-[#2d3b52] shadow-2xl overflow-hidden ${
          isShortLandscape ? 'h-[96dvh]' : 'max-h-[94dvh]'
        }`}
      >
        {/* Header Bar */}
        <div
          className={`flex items-center justify-between gap-2 border-b border-[#1f2b3d] bg-[#101827] shrink-0 ${
            isShortLandscape ? 'px-3 py-1.5' : 'px-4 sm:px-6 py-3 sm:py-4'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
              alt="PBB House Logo"
              className={`${isShortLandscape ? 'w-7 h-5' : 'w-9 h-7'} object-contain shrink-0`}
            />
            <div className="min-w-0">
              <h2
                className={`font-display font-semibold text-[#f8fafc] truncate ${
                  isShortLandscape ? 'text-sm' : 'text-base sm:text-xl'
                }`}
              >
                PBB House — 1F Blueprint Floor Plan
              </h2>
              {!isShortLandscape && (
                <p className="text-[11px] sm:text-xs text-[#94a3b8] mt-0.5 truncate">
                  Main House 1F zones. Access 2F Control Room via the Elevator.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="blueprint-zoom-btn"
              onClick={() => setZoomed((z) => !z)}
              className="px-2.5 h-8 rounded-md bg-[#16273d] hover:bg-[#1e3756] border border-[#38bdf8]/60 text-[11px] font-mono-tech text-[#e0f2fe] flex items-center gap-1.5 cursor-pointer"
            >
              {zoomed ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>Fit</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>Zoom 1.8×</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Blueprint Map"
              className="w-8 h-8 rounded-md bg-[#172030] hover:bg-[#233046] border border-[#334155] flex items-center justify-center text-[#cbd5e1] hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Body: Side-by-side on both Desktop AND Phone Landscape so the map stays huge */}
        <div
          className={`flex-1 min-h-0 grid ${
            isShortLandscape
              ? 'grid-cols-12 overflow-hidden'
              : 'grid-cols-1 lg:grid-cols-12 overflow-y-auto house-scroll'
          }`}
        >
          {/* Blueprint Map Canvas */}
          <div
            className={`flex flex-col bg-[#091832] min-h-0 ${
              isShortLandscape
                ? 'col-span-7 p-2 border-r border-[#1f2b3d]'
                : 'lg:col-span-7 p-3 sm:p-5 border-b lg:border-b-0 lg:border-r border-[#1f2b3d]'
            }`}
          >
            {telemetry.floor === 2 && (
              <div className="mb-1.5 px-2.5 py-1 rounded bg-[#0f2947] border border-[#38bdf8]/70 text-[10px] sm:text-[11px] font-mono-tech text-[#bae6fd] text-center shrink-0">
                You are currently on 2F · Control Room (Elevator Floor)
              </div>
            )}

            <div
              ref={mapScrollRef}
              data-testid="blueprint-map-scroll"
              className={`flex-1 min-h-0 overflow-auto house-scroll rounded border border-[#2c5aa0]/80 bg-[#071329] flex ${
                zoomed ? 'items-start justify-start' : 'items-center justify-center'
              }`}
            >
              <div
                data-testid="blueprint-map-frame"
                className="relative shrink-0 rounded overflow-hidden"
                style={
                  zoomed
                    ? {
                        width: isShortLandscape ? '420px' : '540px',
                        aspectRatio: '9 / 16',
                      }
                    : {
                        height: isShortLandscape ? '100%' : 'min(64dvh, 560px)',
                        aspectRatio: '9 / 16',
                        maxWidth: '100%',
                      }
                }
              >
                <img
                  src="/assets/aistudio/blueprint-ng-new-house-v0-cizw9a0l2x0i1_29834a7f.jpeg"
                  alt="1:1 PBB House architectural blueprint"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain block select-none"
                />

                {/* 1F Main Floor Room Pin Markers */}
                {mainFloorRooms.map((room) => {
                  const isSelected = room.id === selectedRoomId;
                  const lit = systems.masterPower && systems.lights[room.id]?.on;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      style={{
                        left: `${room.blueprintPin.u * 100}%`,
                        top: `${room.blueprintPin.v * 100}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded font-mono-tech font-semibold border transition-transform cursor-pointer whitespace-nowrap ${
                        zoomed
                          ? 'px-2.5 py-1 text-[11px]'
                          : isShortLandscape
                            ? 'px-1.5 py-0.5 text-[9px]'
                            : 'px-2 py-0.5 text-[10px]'
                      } ${
                        isSelected
                          ? 'bg-[#facc15] text-[#0b0e13] border-white scale-110 z-20'
                          : room.id === 'elevator'
                            ? 'bg-[#b45309]/95 text-[#fef3c7] border-[#facc15] z-10'
                            : lit
                              ? 'bg-[#0b1526]/90 text-[#f8fafc] border-[#38bdf8]/75 hover:scale-105'
                              : 'bg-[#0b0e13]/88 text-[#94a3b8] border-[#475569]'
                      }`}
                    >
                      {room.shortName}
                    </button>
                  );
                })}

                {/* Live Player Marker */}
                {telemetry.floor === 1 && (
                  <div
                    style={{
                      left: `${playerUv.u * 100}%`,
                      top: `${playerUv.v * 100}%`,
                    }}
                    title="Your Current Position (1F)"
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#22c55e] border-2 border-white shadow pointer-events-none z-30 ${
                      zoomed ? 'w-4 h-4' : 'w-3.5 h-3.5'
                    }`}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Right Inspector Panel */}
          <div
            className={`flex flex-col justify-between gap-3 overflow-y-auto house-scroll min-h-0 ${
              isShortLandscape ? 'col-span-5 p-3' : 'lg:col-span-5 p-4 sm:p-6 gap-5'
            }`}
          >
            <div className={isShortLandscape ? 'space-y-2.5' : 'space-y-4'}>
              <div>
                <div className="text-[10px] sm:text-xs font-mono-tech text-[#38bdf8] uppercase">
                  1F Selected Zone
                </div>
                <h3
                  className={`font-display font-semibold text-[#f8fafc] mt-0.5 ${
                    isShortLandscape ? 'text-lg leading-tight' : 'text-2xl'
                  }`}
                >
                  {selectedRoom.name}
                </h3>
                <div className="text-[11px] font-mono-tech text-[#94a3b8] mt-0.5">
                  Ceiling {selectedRoom.ceilingHeight.toFixed(1)}m · Light{' '}
                  {isSelectedLit
                    ? `ON (${systems.lights[selectedRoom.id].brightness}%)`
                    : 'OFF'}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onTeleportToRoom(selectedRoom.id);
                    onClose();
                  }}
                  className={`w-full rounded-md bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#08101c] font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                    isShortLandscape ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
                  }`}
                >
                  <Navigation className="w-4 h-4 shrink-0" />
                  <span className="truncate">Walk Directly to {selectedRoom.name}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenCctvCamera(matchingCam.id)}
                  className={`w-full rounded-md border font-medium flex items-center justify-center gap-2 cursor-pointer ${
                    isShortLandscape ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'
                  } ${
                    canUseControlRoom
                      ? 'bg-[#16273d] hover:bg-[#1e3756] border-[#2d4868] text-[#f8fafc]'
                      : 'bg-[#101724] border-[#1f2937] text-[#94a3b8]'
                  }`}
                >
                  {canUseControlRoom ? (
                    <Cctv className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                  )}
                  <span className="truncate">
                    {canUseControlRoom
                      ? `View Live CCTV (${matchingCam.code})`
                      : `CCTV (${matchingCam.code}) · 2F Only`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleRoomLight(selectedRoom.id)}
                  className={`w-full rounded-md bg-[#121a28] hover:bg-[#1c283d] border border-[#2d3b52] text-[#f8fafc] font-medium flex items-center justify-center gap-2 cursor-pointer ${
                    isShortLandscape ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                  <span>{isSelectedLit ? 'Turn Room Lights Off' : 'Turn Room Lights On'}</span>
                </button>
              </div>

              {/* Dedicated 2F Control Room Elevator Card */}
              <div className="p-2.5 sm:p-3.5 rounded-md bg-[#0f1d31] border border-[#25456c] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] sm:text-xs font-mono-tech uppercase text-[#38bdf8]">
                    2F · Elevator Floor
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-mono-tech text-[#94a3b8]">
                    Control Room
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onRideToControlRoom}
                    className="flex-1 px-2.5 py-1.5 sm:py-2 rounded bg-[#0284c7] hover:bg-[#0ea5e9] text-white font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Elevator to 2F</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCctvCamera('cam_control_room')}
                    className={`px-2.5 py-1.5 sm:py-2 rounded border text-xs font-mono-tech cursor-pointer flex items-center gap-1 ${
                      canUseControlRoom
                        ? 'bg-[#16273d] hover:bg-[#1e3756] border-[#2d4868] text-[#e2e8f0]'
                        : 'bg-[#101724] border-[#1f2937] text-[#64748b]'
                    }`}
                  >
                    {!canUseControlRoom && <Lock className="w-3 h-3" />}
                    <span>CAM-14</span>
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#1f2b3d]">
                <div className="text-[10px] sm:text-xs font-medium text-[#94a3b8] uppercase tracking-wider mb-1.5">
                  1F Main House Zones ({mainFloorRooms.length})
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {mainFloorRooms.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`px-2 py-1.5 rounded text-[11px] sm:text-xs text-left truncate cursor-pointer ${
                        room.id === selectedRoomId
                          ? 'bg-[#17304d] text-white border border-[#38bdf8]'
                          : 'bg-[#111927] text-[#cbd5e1] border border-transparent hover:border-[#334155]'
                      }`}
                    >
                      {room.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[#94a3b8] font-mono-tech">
              {telemetry.floor === 1
                ? `1F coordinates (${telemetry.x.toFixed(1)}m, ${telemetry.z.toFixed(1)}m).`
                : 'On 2F Control Room — ride the Elevator to return to 1F Main House.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
