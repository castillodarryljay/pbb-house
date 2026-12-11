import React, { useState } from 'react';
import {
  AlertTriangle,
  Cctv,
  DoorClosed,
  DoorOpen,
  Flame,
  Lightbulb,
  Lock,
  Navigation,
  Power,
  ShieldCheck,
  Tv,
  Unlock,
  X,
} from 'lucide-react';
import { ROOMS } from '../engine/houseLayout';
import type { SabotageKind } from '../engine/gameModes';
import type {
  DoorLockGroup,
  HouseSystemsState,
  LightingPresetId,
  RoomId,
} from '../engine/types';

interface ControlRoomModalProps {
  systems: HouseSystemsState;
  currentRoomId: RoomId;
  activeSabotage?: SabotageKind;
  onFixSabotage?: () => void;
  onClose: () => void;
  onApplyPreset: (preset: LightingPresetId) => void;
  onToggleMasterPower: () => void;
  onSetDaylight: (val: number) => void;
  onToggleRoomLight: (roomId: RoomId) => void;
  onSetRoomBrightness: (roomId: RoomId, brightness: number) => void;
  onSetRoomColor: (roomId: RoomId, color: string) => void;
  onToggleDoorLock: (group: DoorLockGroup) => void;
  onOpenAllDoors: (open: boolean) => void;
  onSystemAction: (action: 'tv' | 'sauna' | 'treadmill' | 'faucet' | 'confession' | 'elevator') => void;
  onTeleportToRoom: (roomId: RoomId) => void;
  onOpenCctv: () => void;
}

const PRESETS: Array<{ id: LightingPresetId; label: string; swatch: string }> = [
  { id: 'daylight', label: 'Daylight', swatch: '#fff5e4' },
  { id: 'evening', label: 'Evening Lounge', swatch: '#ffcf96' },
  { id: 'night', label: 'Night Sleep', swatch: '#8cb4ff' },
  { id: 'drama', label: 'Eviction Drama', swatch: '#ff5a3c' },
  { id: 'lockdown', label: 'Lockdown Alert', swatch: '#ef4444' },
  { id: 'blackout', label: 'Blackout', swatch: '#1e293b' },
];

const DOOR_GROUPS: Array<{ id: DoorLockGroup; label: string }> = [
  { id: 'bedrooms', label: 'Boys & Girls Bedrooms' },
  { id: 'activity', label: 'Activity Area Doors' },
  { id: 'confession', label: 'Confession Room' },
  { id: 'control_room', label: 'Control Room Security' },
  { id: 'storage', label: 'Storage Room' },
  { id: 'exterior', label: 'External Den & Sauna' },
  { id: 'elevator', label: 'Elevator Entrance' },
  { id: 'bathroom', label: 'Bath Rooms' },
];

const LIGHT_SWATCHES = ['#fff5e4', '#eef6ff', '#ffcf96', '#ff6347', '#38bdf8'];

export const ControlRoomModal: React.FC<ControlRoomModalProps> = ({
  systems,
  currentRoomId,
  activeSabotage = 'none',
  onFixSabotage,
  onClose,
  onApplyPreset,
  onToggleMasterPower,
  onSetDaylight,
  onToggleRoomLight,
  onSetRoomBrightness,
  onSetRoomColor,
  onToggleDoorLock,
  onOpenAllDoors,
  onSystemAction,
  onTeleportToRoom,
  onOpenCctv,
}) => {
  const [tab, setTab] = useState<'lights' | 'doors' | 'systems'>('lights');

  const litCount = ROOMS.filter((r) => systems.masterPower && systems.lights[r.id]?.on).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PBB House Control Room Console"
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-6 bg-[#070a10]/82"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] flex flex-col rounded-lg bg-[#0d1420] border border-[#2d3b52] shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-[#1f2b3d] bg-[#101827]">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
              alt="PBB House Logo"
              className="w-9 h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-semibold text-[#f8fafc] truncate">
                PBB House — Control Room
              </h2>
              <p className="text-[11px] sm:text-xs text-[#94a3b8] mt-0.5 font-mono-tech truncate">
                {litCount}/{ROOMS.length} zones lit · Preset: {systems.activePreset} · Power:{' '}
                {systems.masterPower ? 'ON' : 'STANDBY'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenCctv}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md bg-[#16273d] hover:bg-[#1e3756] border border-[#2d4868] text-xs font-medium text-[#e2e8f0] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Cctv className="w-3.5 h-3.5 text-[#22c55e]" />
              <span>CCTV Wall</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTeleportToRoom('control_room');
                onClose();
              }}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md bg-[#16273d] hover:bg-[#1e3756] border border-[#2d4868] text-xs font-medium text-[#e2e8f0] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span className="hidden sm:inline">Walk Inside Control Room</span>
              <span className="sm:hidden">Walk Here</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Control Room Console"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-[#172030] hover:bg-[#233046] border border-[#334155] flex items-center justify-center text-[#cbd5e1] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs & Master Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 px-4 sm:px-6 py-2.5 sm:py-3 border-b border-[#1f2b3d] bg-[#0b111b]">
          <div className="flex items-center gap-1 p-1 rounded-md bg-[#131c2b] border border-[#233046]">
            <button
              type="button"
              onClick={() => setTab('lights')}
              className={`px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                tab === 'lights'
                  ? 'bg-[#38bdf8] text-[#08101c]'
                  : 'text-[#cbd5e1] hover:text-white'
              }`}
            >
              Lighting Matrix ({ROOMS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('doors')}
              className={`px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                tab === 'doors'
                  ? 'bg-[#38bdf8] text-[#08101c]'
                  : 'text-[#cbd5e1] hover:text-white'
              }`}
            >
              Doors & Security Locks
            </button>
            <button
              type="button"
              onClick={() => setTab('systems')}
              className={`px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                tab === 'systems'
                  ? 'bg-[#38bdf8] text-[#08101c]'
                  : 'text-[#cbd5e1] hover:text-white'
              }`}
            >
              Appliances & Room Warp
            </button>
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-[#cbd5e1]">
              <span>Daylight</span>
              <input
                type="range"
                min={0}
                max={100}
                value={systems.daylightIntensity}
                onChange={(e) => onSetDaylight(Number(e.target.value))}
                className="w-24 accent-[#38bdf8] cursor-pointer"
              />
              <span className="font-mono-tech w-9 text-right">{systems.daylightIntensity}%</span>
            </label>

            <button
              type="button"
              onClick={onToggleMasterPower}
              className={`px-3.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                systems.masterPower
                  ? 'bg-[#14532d] text-[#dcfce7] border border-[#22c55e]/60'
                  : 'bg-[#7f1d1d] text-[#fee2e2] border border-[#ef4444]/60'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{systems.masterPower ? 'Master Power ON' : 'Master Power OFF'}</span>
            </button>
          </div>
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto house-scroll p-6 space-y-6">
          {activeSabotage !== 'none' && onFixSabotage && (
            <div className="p-4 rounded-md bg-[#45141b] border border-[#ef4444] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-[#facc15] shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#fee2e2]">
                    {activeSabotage === 'lights_out'
                      ? 'SABOTAGE ALERT: House Power Cut'
                      : 'SABOTAGE ALERT: Emergency Door Lockdown'}
                  </div>
                  <div className="text-xs text-[#fca5a5]">
                    Only the 2F Control Room master override can restore full house systems immediately.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onFixSabotage}
                className="px-4 py-2 rounded-md bg-[#22c55e] hover:bg-[#4ade80] text-[#05140b] font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Restore All Systems</span>
              </button>
            </div>
          )}

          {tab === 'lights' && (
            <>
              {/* Scene Presets */}
              <div>
                <h3 className="text-xs font-medium text-[#94a3b8] uppercase tracking-wider mb-3">
                  House Lighting Presets
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {PRESETS.map((p) => {
                    const active = systems.activePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onApplyPreset(p.id)}
                        className={`px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#17304d] border-[#38bdf8] text-white'
                            : 'bg-[#121a28] border-[#253247] text-[#cbd5e1] hover:border-[#475569]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                            style={{ backgroundColor: p.swatch }}
                          />
                          <span className="text-xs font-medium truncate">{p.label}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Per-Room Lighting Controls */}
              <div>
                <h3 className="text-xs font-medium text-[#94a3b8] uppercase tracking-wider mb-3">
                  Individual Room Lights & Dimmers
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {ROOMS.map((room) => {
                    const cfg = systems.lights[room.id];
                    const effectiveOn = systems.masterPower && cfg.on;
                    return (
                      <div
                        key={room.id}
                        className={`p-3.5 rounded-md border transition-colors ${
                          effectiveOn
                            ? 'bg-[#121c2c] border-[#2b3f5e]'
                            : 'bg-[#0e141f] border-[#1f2937]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#f8fafc] truncate">
                              {room.name}
                            </div>
                            <div className="text-[11px] text-[#94a3b8] font-mono-tech">
                              {effectiveOn ? `ON · ${cfg.brightness}%` : 'OFF'}
                              {room.id === currentRoomId ? ' · You are here' : ''}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onToggleRoomLight(room.id)}
                            aria-label={`Toggle ${room.name} lights`}
                            className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0 ${
                              effectiveOn
                                ? 'bg-[#facc15] text-[#0b0e13]'
                                : 'bg-[#1f2937] text-[#cbd5e1] hover:bg-[#334155]'
                            }`}
                          >
                            <Lightbulb className="w-3.5 h-3.5" />
                            <span>{effectiveOn ? 'ON' : 'OFF'}</span>
                          </button>
                        </div>

                        <div className="mt-3 flex items-center gap-2.5">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={cfg.brightness}
                            aria-label={`${room.name} brightness`}
                            onChange={(e) => onSetRoomBrightness(room.id, Number(e.target.value))}
                            className="flex-1 accent-[#38bdf8] cursor-pointer"
                          />
                          <div className="flex items-center gap-1">
                            {LIGHT_SWATCHES.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`Set ${room.name} light tint ${hex}`}
                                onClick={() => onSetRoomColor(room.id, hex)}
                                className={`w-4 h-4 rounded-sm border cursor-pointer ${
                                  cfg.color.toLowerCase() === hex
                                    ? 'border-white scale-110'
                                    : 'border-white/25'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'doors' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1f2b3d]">
                <div>
                  <h3 className="text-sm font-medium text-[#f8fafc]">Master Door Override</h3>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    Open or close all unlocked interior and exterior doors across the house.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenAllDoors(true)}
                    className="px-4 py-2 rounded-md bg-[#16273d] hover:bg-[#1e3756] border border-[#2d4868] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <DoorOpen className="w-3.5 h-3.5 text-[#22c55e]" />
                    <span>Open All Doors</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAllDoors(false)}
                    className="px-4 py-2 rounded-md bg-[#16273d] hover:bg-[#1e3756] border border-[#2d4868] text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <DoorClosed className="w-3.5 h-3.5 text-[#facc15]" />
                    <span>Close All Doors</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {DOOR_GROUPS.map((g) => {
                  const locked = systems.doorLocks[g.id];
                  return (
                    <div
                      key={g.id}
                      className="p-4 rounded-md bg-[#121a28] border border-[#243247] flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#f8fafc]">{g.label}</div>
                        <div
                          className={`text-xs font-mono-tech mt-1 ${
                            locked ? 'text-[#f87171]' : 'text-[#4ade80]'
                          }`}
                        >
                          {locked ? 'LOCKED' : 'UNLOCKED'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleDoorLock(g.id)}
                        className={`w-full py-2 rounded text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                          locked
                            ? 'bg-[#7f1d1d] hover:bg-[#991b1b] text-[#fee2e2]'
                            : 'bg-[#1a2940] hover:bg-[#243957] text-[#e2e8f0]'
                        }`}
                      >
                        {locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>{locked ? 'Unlock Zone' : 'Lock Zone'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'systems' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-medium text-[#94a3b8] uppercase tracking-wider mb-3">
                  Interactive House Appliances & Effects
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => onSystemAction('tv')}
                    className="p-4 rounded-md bg-[#121a28] hover:bg-[#192438] border border-[#253247] text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#f8fafc]">Living Room 85" TV</span>
                      <Tv className="w-4 h-4 text-[#38bdf8]" />
                    </div>
                    <div className="text-xs font-mono-tech text-[#94a3b8] mt-1">
                      Channel: {systems.tvChannel.replace('_', ' ').toUpperCase()} (Click to cycle)
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSystemAction('sauna')}
                    className="p-4 rounded-md bg-[#121a28] hover:bg-[#192438] border border-[#253247] text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#f8fafc]">Sauna Steam Heater</span>
                      <Flame className="w-4 h-4 text-[#fb923c]" />
                    </div>
                    <div className="text-xs font-mono-tech text-[#94a3b8] mt-1">
                      Status: {systems.saunaSteam ? 'HEATING + STEAM ON' : 'STANDBY'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSystemAction('elevator')}
                    className="p-4 rounded-md bg-[#121a28] hover:bg-[#192438] border border-[#253247] text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#f8fafc]">Elevator Entrance Doors</span>
                      <DoorOpen className="w-4 h-4 text-[#facc15]" />
                    </div>
                    <div className="text-xs font-mono-tech text-[#94a3b8] mt-1">
                      Click to trigger arrival chime & slide doors
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSystemAction('treadmill')}
                    className="p-4 rounded-md bg-[#121a28] hover:bg-[#192438] border border-[#253247] text-left cursor-pointer"
                  >
                    <div className="text-sm font-medium text-[#f8fafc]">Gym Treadmill Belt</div>
                    <div className="text-xs font-mono-tech text-[#94a3b8] mt-1">
                      Status: {systems.treadmillOn ? 'RUNNING' : 'STOPPED'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSystemAction('faucet')}
                    className="p-4 rounded-md bg-[#121a28] hover:bg-[#192438] border border-[#253247] text-left cursor-pointer"
                  >
                    <div className="text-sm font-medium text-[#f8fafc]">Kitchen Island Faucet</div>
                    <div className="text-xs font-mono-tech text-[#94a3b8] mt-1">
                      Water Flow: {systems.faucetRunning ? 'RUNNING' : 'OFF'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSystemAction('confession')}
                    className="p-4 rounded-md bg-[#121a28] hover:bg-[#192438] border border-[#253247] text-left cursor-pointer"
                  >
                    <div className="text-sm font-medium text-[#f8fafc]">Confession Eye Spotlight</div>
                    <div className="text-xs font-mono-tech text-[#94a3b8] mt-1">
                      Status: {systems.confessionSpotlight ? 'ACTIVE' : 'DIMMED'}
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-medium text-[#94a3b8] uppercase tracking-wider mb-3">
                  Quick Room Teleport (Instant Inspection)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ROOMS.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        onTeleportToRoom(room.id);
                        onClose();
                      }}
                      className={`px-3 py-2 rounded border text-xs font-medium text-left truncate cursor-pointer ${
                        room.id === currentRoomId
                          ? 'bg-[#17304d] border-[#38bdf8] text-white'
                          : 'bg-[#121a28] border-[#253247] text-[#cbd5e1] hover:border-[#475569] hover:text-white'
                      }`}
                    >
                      {room.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
