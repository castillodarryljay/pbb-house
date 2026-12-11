import React, { useState } from 'react';
import { ArrowUpDown, Cctv, Lightbulb, Lock, Navigation, X } from 'lucide-react';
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
  const selectedRoom =
    mainFloorRooms.find((r) => r.id === selectedRoomId) ?? mainFloorRooms[0];
  const matchingCam =
    CCTV_CAMERAS.find((c) => c.roomId === selectedRoom.id) ?? CCTV_CAMERAS[0];
  const playerUv = worldToBlueprintUv(telemetry.x, telemetry.z);
  const isSelectedLit = systems.masterPower && systems.lights[selectedRoom.id]?.on;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PBB House Blueprint Floor Plan"
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-6 bg-[#070a10]/84"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] flex flex-col rounded-lg bg-[#0d1420] border border-[#2d3b52] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-[#1f2b3d] bg-[#101827]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
              alt="PBB House Logo"
              className="w-9 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-semibold text-[#f8fafc] truncate">
                PBB House — 1F Blueprint Floor Plan
              </h2>
              <p className="text-[11px] sm:text-xs text-[#94a3b8] mt-0.5 truncate">
                Main House 1F zones. Access 2F Control Room via the Elevator.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Blueprint Map"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-[#172030] hover:bg-[#233046] border border-[#334155] flex items-center justify-center text-[#cbd5e1] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto house-scroll grid grid-cols-1 lg:grid-cols-12">
          {/* Attached Original 1:1 Blueprint Reference with ONLY 1F Main Floor Pins (Control Room moved to 2F!) */}
          <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col items-center justify-center gap-2.5 bg-[#091832] border-b lg:border-b-0 lg:border-r border-[#1f2b3d]">
            {telemetry.floor === 2 && (
              <div className="px-3 py-1 rounded bg-[#0f2947] border border-[#38bdf8]/70 text-[11px] font-mono-tech text-[#bae6fd]">
                You are currently on 2F · Control Room (Elevator Floor)
              </div>
            )}

            <div className="relative max-h-[62dvh] aspect-[9/16] rounded overflow-hidden border border-[#2c5aa0]">
              <img
                src="/assets/aistudio/blueprint-ng-new-house-v0-cizw9a0l2x0i1_29834a7f.jpeg"
                alt="1:1 PBB House architectural blueprint"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain block"
              />

              {/* 1F Main Floor Room Pin Markers Only */}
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
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px] font-mono-tech font-semibold border transition-transform cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#facc15] text-[#0b0e13] border-white scale-110 z-20'
                        : room.id === 'elevator'
                          ? 'bg-[#b45309]/95 text-[#fef3c7] border-[#facc15] z-10'
                          : lit
                            ? 'bg-[#0b1526]/88 text-[#f8fafc] border-[#38bdf8]/70 hover:scale-105'
                            : 'bg-[#0b0e13]/85 text-[#94a3b8] border-[#475569]'
                    }`}
                  >
                    {room.shortName}
                  </button>
                );
              })}

              {/* Live Player Marker (shown when on 1F Main Floor) */}
              {telemetry.floor === 1 && (
                <div
                  style={{
                    left: `${playerUv.u * 100}%`,
                    top: `${playerUv.v * 100}%`,
                  }}
                  title="Your Current Position (1F)"
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#22c55e] border-2 border-white shadow pointer-events-none z-30"
                />
              )}
            </div>
          </div>

          {/* Right Inspector Panel */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <div className="text-xs font-mono-tech text-[#38bdf8] uppercase">
                  1F Selected Zone
                </div>
                <h3 className="text-2xl font-display font-semibold text-[#f8fafc] mt-1">
                  {selectedRoom.name}
                </h3>
                <div className="text-xs font-mono-tech text-[#94a3b8] mt-1">
                  Ceiling {selectedRoom.ceilingHeight.toFixed(1)}m · Light{' '}
                  {isSelectedLit
                    ? `ON (${systems.lights[selectedRoom.id].brightness}%)`
                    : 'OFF'}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onTeleportToRoom(selectedRoom.id);
                    onClose();
                  }}
                  className="w-full px-4 py-2.5 rounded-md bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#08101c] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Walk Directly to {selectedRoom.name}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenCctvCamera(matchingCam.id)}
                  className={`w-full px-4 py-2.5 rounded-md border font-medium text-sm flex items-center justify-center gap-2 cursor-pointer ${
                    canUseControlRoom
                      ? 'bg-[#16273d] hover:bg-[#1e3756] border-[#2d4868] text-[#f8fafc]'
                      : 'bg-[#101724] border-[#1f2937] text-[#94a3b8]'
                  }`}
                >
                  {canUseControlRoom ? (
                    <Cctv className="w-4 h-4 text-[#22c55e]" />
                  ) : (
                    <Lock className="w-4 h-4 text-[#64748b]" />
                  )}
                  <span>
                    {canUseControlRoom
                      ? `View Live CCTV (${matchingCam.code})`
                      : `CCTV (${matchingCam.code}) · 2F Control Room Only`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleRoomLight(selectedRoom.id)}
                  className="w-full px-4 py-2.5 rounded-md bg-[#121a28] hover:bg-[#1c283d] border border-[#2d3b52] text-[#f8fafc] font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lightbulb className="w-4 h-4 text-[#facc15]" />
                  <span>{isSelectedLit ? 'Turn Room Lights Off' : 'Turn Room Lights On'}</span>
                </button>
              </div>

              {/* Dedicated 2F Control Room Elevator Card */}
              <div className="p-3.5 rounded-md bg-[#0f1d31] border border-[#25456c] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-mono-tech uppercase text-[#38bdf8]">
                    2F · Elevator Floor
                  </div>
                  <span className="text-[11px] font-mono-tech text-[#94a3b8]">Control Room</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onRideToControlRoom}
                    className="flex-1 px-3 py-2 rounded bg-[#0284c7] hover:bg-[#0ea5e9] text-white font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    <span>Take Elevator to 2F Control Room</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCctvCamera('cam_control_room')}
                    className={`px-3 py-2 rounded border text-xs font-mono-tech cursor-pointer flex items-center gap-1 ${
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

              <div className="pt-3 border-t border-[#1f2b3d]">
                <div className="text-xs font-medium text-[#94a3b8] uppercase tracking-wider mb-2.5">
                  1F Main House Zones ({mainFloorRooms.length})
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {mainFloorRooms.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedRoomId(room.id)}
                      className={`px-2.5 py-1.5 rounded text-xs text-left truncate cursor-pointer ${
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

            <div className="text-xs text-[#94a3b8] font-mono-tech">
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
