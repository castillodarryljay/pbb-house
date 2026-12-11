import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Camera,
  Cctv,
  ChevronDown,
  ChevronUp,
  Eye,
  Gamepad2,
  Hand,
  HeartHandshake,
  Lock,
  Map as MapIcon,
  Pause,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Swords,
  UserRound,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { ROOMS } from '../engine/houseLayout';
import type { ActivePanel, HouseSystemsState, InteractPrompt, PlayerPose, PlayerTelemetry } from '../engine/types';
import { getJoystickBaseDiameter, type UserSettings } from '../engine/userSettings';
import { VirtualJoystick } from './VirtualJoystick';

export interface RadarMarker {
  id: string;
  x: number;
  z: number;
  kind: 'task' | 'medallion' | 'teammate' | 'frozen' | 'seeker';
}

interface HudOverlayProps {
  telemetry: PlayerTelemetry;
  systems: HouseSystemsState;
  settings: UserSettings;
  isOnline: boolean;
  toastMessage: string | null;
  canUseControlRoom: boolean;
  isLoggedIn: boolean;
  lobbyCode: string | null;
  playerCount: number;
  currentViolations: number;
  radarMarkers?: RadarMarker[];
  poseTrayOpen: boolean;
  onTogglePoseTray: () => void;
  onToggleCrouch: () => void;
  onSelectPose: (pose: PlayerPose) => void;
  onClearPose: () => void;
  onOpenPanel: (panel: ActivePanel) => void;
  onToggleCameraMode: () => void;
  onToggleAudio: () => void;
  onPause: () => void;
  onInteractClick: () => void;
  onStandUp: () => void;
  onVirtualMove: (forward: number, right: number, sprinting: boolean) => void;
  onJump: () => void;
}

interface ViewportProfile {
  width: number;
  height: number;
  isTouch: boolean;
  isNarrowPortrait: boolean;
  isShortLandscape: boolean;
  useStackedBottom: boolean;
}

function readViewportProfile(): ViewportProfile {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isTouch =
    window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const isShortLandscape = h < 500 && w > h;
  const isNarrowPortrait = w < 430 && h >= w;
  return {
    width: w,
    height: h,
    isTouch,
    isNarrowPortrait,
    isShortLandscape,
    useStackedBottom: w < 720 && !isShortLandscape,
  };
}

function getCompassLabel(yaw: number): string {
  const deg = (((-yaw * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function getPromptStyle(prompt: InteractPrompt | null): {
  accentBorder: string;
  keycapBg: string;
  btnClass: string;
  shortAction: string;
  icon: 'hand' | 'swords' | 'rescue' | 'alert' | 'sparkle';
} {
  if (!prompt) {
    return {
      accentBorder: 'border-white/20',
      keycapBg: 'bg-[#38bdf8] text-[#06101f]',
      btnClass: 'bg-[#090f1d]/80 border-white/20 text-[#cbd5e1]',
      shortAction: 'Use',
      icon: 'hand',
    };
  }
  if (prompt.kind === 'eliminate_player' || prompt.kind === 'report_body' || prompt.kind === 'sabotage_fix') {
    return {
      accentBorder: 'border-[#ef4444]/85',
      keycapBg: 'bg-[#ef4444] text-white',
      btnClass: 'bg-gradient-to-br from-[#ef4444] to-[#b91c1c] border-[#fca5a5] text-white shadow-[0_0_20px_rgba(239,68,68,0.45)]',
      shortAction:
        prompt.kind === 'eliminate_player'
          ? 'Eliminate'
          : prompt.kind === 'report_body'
            ? 'Report'
            : 'Restore',
      icon: prompt.kind === 'eliminate_player' ? 'swords' : 'alert',
    };
  }
  if (prompt.kind === 'rescue_player') {
    return {
      accentBorder: 'border-[#22d3ee]/90',
      keycapBg: 'bg-[#22d3ee] text-[#05131c]',
      btnClass: 'bg-gradient-to-br from-[#22d3ee] to-[#0891b2] border-[#a5f3fc] text-[#04141d] shadow-[0_0_20px_rgba(34,211,238,0.45)]',
      shortAction: 'Rescue',
      icon: 'rescue',
    };
  }
  if (prompt.kind === 'tag_player' || prompt.kind === 'meeting_bell') {
    return {
      accentBorder: 'border-[#facc15]/90',
      keycapBg: 'bg-[#facc15] text-[#08101c]',
      btnClass: 'bg-gradient-to-br from-[#facc15] to-[#d97706] border-[#fef08a] text-[#08101c] shadow-[0_0_20px_rgba(250,204,21,0.4)]',
      shortAction: prompt.kind === 'tag_player' ? 'Tag!' : 'Meeting',
      icon: prompt.kind === 'tag_player' ? 'swords' : 'alert',
    };
  }
  if (prompt.kind === 'task_station') {
    return {
      accentBorder: 'border-[#facc15]/85',
      keycapBg: 'bg-[#facc15] text-[#08101c]',
      btnClass: 'bg-gradient-to-br from-[#facc15] to-[#eab308] border-[#fef08a] text-[#08101c] shadow-[0_0_18px_rgba(250,204,21,0.38)]',
      shortAction: prompt.actionHint.includes('Medallion') ? 'Claim' : 'Task',
      icon: 'sparkle',
    };
  }
  return {
    accentBorder: 'border-[#38bdf8]/85',
    keycapBg: 'bg-[#38bdf8] text-[#06101f]',
    btnClass: 'bg-gradient-to-br from-[#38bdf8] to-[#0284c7] border-[#bae6fd] text-[#06101f] shadow-[0_0_16px_rgba(56,189,248,0.38)]',
    shortAction: 'Use',
    icon: 'hand',
  };
}

export const HudOverlay: React.FC<HudOverlayProps> = React.memo(
  ({
    telemetry,
    systems,
    settings,
    isOnline,
    toastMessage,
    canUseControlRoom,
    isLoggedIn,
    lobbyCode,
    playerCount,
    currentViolations,
    radarMarkers = [],
    poseTrayOpen,
    onTogglePoseTray,
    onToggleCrouch,
    onSelectPose,
    onClearPose,
    onOpenPanel,
    onToggleCameraMode,
    onToggleAudio,
    onPause,
    onInteractClick,
    onStandUp,
    onVirtualMove,
    onJump,
  }) => {
    const [dockCollapsed, setDockCollapsed] = useState(false);
    const [vp, setVp] = useState<ViewportProfile>(readViewportProfile);

    useEffect(() => {
      const syncViewport = () => setVp(readViewportProfile());
      window.addEventListener('resize', syncViewport);
      window.addEventListener('orientationchange', syncViewport);
      window.visualViewport?.addEventListener('resize', syncViewport);
      return () => {
        window.removeEventListener('resize', syncViewport);
        window.removeEventListener('orientationchange', syncViewport);
        window.visualViewport?.removeEventListener('resize', syncViewport);
      };
    }, []);

    useEffect(() => {
      return () => {
        onVirtualMove(0, 0, false);
      };
    }, [onVirtualMove]);

    const showTouchControls =
      settings.touchControls === 'on'
        ? true
        : settings.touchControls === 'off'
          ? false
          : vp.isTouch || vp.width < 768 || vp.isShortLandscape;

    const isCompactHud = settings.hudDensity === 'compact' || vp.isShortLandscape;
    const joystickDiameter = getJoystickBaseDiameter(
      settings.joystickSize,
      vp.isShortLandscape,
      vp.isNarrowPortrait,
    );

    const minimapClass = vp.isNarrowPortrait
      ? 'w-[50px] h-[66px] block'
      : vp.isShortLandscape
        ? vp.width < 700
          ? 'w-[54px] h-[72px] block'
          : 'w-[64px] h-[84px] block'
        : isCompactHud
          ? 'w-[64px] h-[86px] block'
          : 'w-[76px] h-[102px] block';

    const isSecondFloor = telemetry.floor === 2;
    const mainFloorRooms = ROOMS.filter((r) => (r.floor ?? 1) === 1);
    const mapX = (x: number) => ((x - -17) / (17.5 - -17)) * 130 + 5;
    const mapY = (z: number) => ((z - -26.5) / (23 - -26.5)) * 180 + 5;
    const map2X = (x: number) => ((x - 27.2) / (38.0 - 27.2)) * 124 + 8;
    const map2Y = (z: number) => ((z - 2.0) / (13.2 - 2.0)) * 150 + 28;
    const px = isSecondFloor ? map2X(telemetry.x) : mapX(telemetry.x);
    const py = isSecondFloor ? map2Y(telemetry.z) : mapY(telemetry.z);
    const headingDeg = (-telemetry.yaw * 180) / Math.PI;
    const compassDir = getCompassLabel(telemetry.yaw);
    const activeLightCount = Object.values(systems.lights).filter((l) => l.on).length;

    const canPlaceCenterBannerInTopRow = vp.width >= 760;
    const promptStyle = getPromptStyle(telemetry.interactPrompt);
    const hasActivePrompt = Boolean(telemetry.interactPrompt || telemetry.holdingPropLabel);

    const renderActionIcon = () => {
      switch (promptStyle.icon) {
        case 'swords':
          return <Swords className="w-4 h-4 shrink-0" />;
        case 'rescue':
          return <HeartHandshake className="w-4 h-4 shrink-0" />;
        case 'alert':
          return <ShieldAlert className="w-4 h-4 shrink-0" />;
        case 'sparkle':
          return <Sparkles className="w-4 h-4 shrink-0" />;
        default:
          return <Hand className="w-4 h-4 shrink-0" />;
      }
    };

    // Tactile mobile game action pad (Action + Crouch + Jump)
    const actionButtons = (
      <div
        data-testid="touch-action-stack"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className="flex flex-col items-end gap-2 pointer-events-auto shrink-0"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="touch-crouch-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCrouch();
            }}
            aria-label={telemetry.crouching ? 'Stand up from crouch' : 'Crouch'}
            className={`${
              vp.isShortLandscape ? 'h-10 px-3' : 'h-11 px-3.5'
            } rounded-full border backdrop-blur-sm text-[11px] font-display font-bold tracking-wide uppercase flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer ${
              telemetry.crouching
                ? 'bg-[#facc15] border-[#fef08a] text-[#08101c]'
                : 'bg-[#090f1d]/80 border-white/20 text-[#e2e8f0]'
            }`}
          >
            {telemetry.crouching ? 'Stand' : 'Crouch'}
          </button>

          <button
            type="button"
            data-testid="touch-use-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteractClick();
            }}
            aria-label="Interact with object"
            className={`${
              vp.isShortLandscape ? 'min-w-[68px] h-11 px-3' : 'min-w-[78px] h-12 px-3.5'
            } rounded-full border backdrop-blur-sm font-display font-bold text-xs tracking-wide uppercase flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-95 cursor-pointer ${
              hasActivePrompt
                ? promptStyle.btnClass
                : 'bg-[#090f1d]/80 border-white/20 text-[#cbd5e1]'
            }`}
          >
            {renderActionIcon()}
            <span>{telemetry.holdingPropLabel ? 'Drop' : promptStyle.shortAction}</span>
          </button>
        </div>

        <button
          type="button"
          data-testid="touch-jump-btn"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onJump();
          }}
          aria-label={telemetry.posture !== 'standing' ? 'Stand up' : 'Jump'}
          className={`${
            vp.isShortLandscape ? 'w-[126px] h-11' : 'w-[144px] h-12'
          } rounded-full border backdrop-blur-sm font-display font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-95 cursor-pointer ${
            telemetry.posture !== 'standing'
              ? 'bg-gradient-to-r from-[#facc15] to-[#f59e0b] border-[#fef08a] text-[#08101c]'
              : 'bg-[#0c1629]/82 border-[#38bdf8]/55 active:bg-[#1e3a5f] text-[#f8fafc]'
          }`}
        >
          <ArrowUp className="w-4 h-4 shrink-0" />
          <span>{telemetry.posture !== 'standing' ? 'Stand Up' : 'Jump'}</span>
        </button>
      </div>
    );

    const joystickControl = (
      <div className="pointer-events-auto shrink-0">
        <VirtualJoystick diameter={joystickDiameter} onMove={onVirtualMove} />
      </div>
    );

    const leftThumbSlot = settings.leftHandedControls ? actionButtons : joystickControl;
    const rightThumbSlot = settings.leftHandedControls ? joystickControl : actionButtons;

    const hasActiveCustomPose =
      telemetry.pose !== 'none' && telemetry.pose !== 'interact';

    const poseOptions: Array<{ id: PlayerPose | 'crouch'; label: string }> = [
      { id: 'crouch', label: telemetry.crouching ? 'Uncrouch' : 'Crouch' },
      { id: 'sit_floor', label: 'Sit' },
      { id: 'lie_floor', label: 'Lie Down' },
      { id: 'wave', label: 'Wave' },
      { id: 'cheer', label: 'Cheer' },
      { id: 'pushups', label: 'Push-Ups' },
      { id: 'situps', label: 'Sit-Ups' },
    ];

    const poseTrayBar = poseTrayOpen ? (
      <div
        data-testid="hud-pose-tray"
        className="flex items-center gap-1 p-1 rounded-xl bg-[#080e1a]/88 backdrop-blur-md border border-[#facc15]/55 shadow-[0_12px_32px_rgba(0,0,0,0.5)] overflow-x-auto max-w-full pointer-events-auto"
      >
        {poseOptions.map((item) => {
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
                  ? 'bg-[#facc15] text-[#08101c] shadow-sm'
                  : 'bg-white/6 hover:bg-white/14 text-[#f1f5f9]'
              }`}
            >
              {item.label}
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
            className="px-2.5 py-1.5 rounded-lg bg-[#ef4444]/25 hover:bg-[#ef4444]/40 border border-[#ef4444]/60 text-[11px] sm:text-xs font-semibold text-[#fecaca] cursor-pointer whitespace-nowrap shrink-0"
          >
            Stand
          </button>
        )}
      </div>
    ) : null;

    const contextualCtaButtons = (
      <>
        {poseTrayBar}

        {(telemetry.posture !== 'standing' || hasActiveCustomPose) && (
          <button
            type="button"
            data-testid="hud-stand-up-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              if (telemetry.posture !== 'standing') {
                onStandUp();
              } else {
                onClearPose();
              }
            }}
            className="px-4 py-1.5 sm:py-2 rounded-lg bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] text-[#08101c] font-display font-bold text-xs sm:text-sm flex items-center gap-2 shadow-[0_8px_24px_rgba(250,204,21,0.3)] transition-transform active:scale-95 cursor-pointer whitespace-nowrap max-w-full truncate"
          >
            <span className="truncate">
              {telemetry.posture === 'lying' || telemetry.pose === 'lie_floor'
                ? 'Get Up'
                : 'Stand Up'}
              {telemetry.postureLabel && !vp.isNarrowPortrait ? ` · ${telemetry.postureLabel}` : ''}
              {vp.width >= 768 ? ' [Space]' : ''}
            </span>
          </button>
        )}

        {telemetry.inElevatorCab && !telemetry.elevatorMoving && (
          <button
            type="button"
            data-testid="hud-elevator-floor-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPanel('elevator');
            }}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#38bdf8] to-[#0ea5e9] hover:from-[#7dd3fc] hover:to-[#38bdf8] text-[#08101c] font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-[0_8px_24px_rgba(56,189,248,0.35)] transition-transform active:scale-95 cursor-pointer whitespace-nowrap max-w-full truncate"
          >
            <ArrowUpDown className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {vp.isNarrowPortrait ? 'Select Floor (1F / 2F)' : 'Select Floor · 1F Main House / 2F Control Room'}
            </span>
          </button>
        )}
      </>
    );

    const dockBtnPad = isCompactHud ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-1.5 sm:py-2';

    const bottomDock = (
      <div
        data-testid="hud-bottom-dock"
        className="flex flex-col items-center max-w-full min-w-0 pointer-events-auto"
      >
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-dock-toggle-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            setDockCollapsed((v) => !v);
          }}
          aria-label={dockCollapsed ? 'Show game menu bar' : 'Hide game menu bar'}
          className="mb-1 px-2.5 py-0.5 rounded-full bg-[#080e1a]/75 backdrop-blur-sm border border-white/12 text-[10px] font-mono-tech text-[#cbd5e1] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Menu</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#080e1a]/80 backdrop-blur-md border border-white/14 shadow-[0_12px_32px_rgba(0,0,0,0.45)] overflow-x-auto max-w-full">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-lobby-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('lobby');
              }}
              className={`${dockBtnPad} rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                lobbyCode
                  ? 'bg-[#0ea5e9]/22 border border-[#38bdf8]/75 text-[#e0f2fe]'
                  : 'bg-white/6 hover:bg-white/14 text-[#f8fafc]'
              }`}
            >
              <Gamepad2 className={`w-3.5 h-3.5 shrink-0 ${isLoggedIn ? 'text-[#4ade80]' : 'text-[#38bdf8]'}`} />
              <span>{lobbyCode ? `${lobbyCode} (${playerCount})` : 'Modes'}</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-pose-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePoseTray();
              }}
              className={`${dockBtnPad} rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                poseTrayOpen || hasActiveCustomPose || telemetry.crouching
                  ? 'bg-[#facc15]/20 border border-[#facc15]/80 text-[#fef08a]'
                  : 'bg-white/6 hover:bg-white/14 text-[#f8fafc]'
              }`}
            >
              <Smile className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
              <span>Poses</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-character-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('character');
              }}
              className={`${dockBtnPad} rounded-lg bg-white/6 hover:bg-white/14 text-[#f8fafc] text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0`}
            >
              <UserRound className="w-3.5 h-3.5 text-[#f472b6] shrink-0" />
              <span>Chibi</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-blueprint-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('blueprint');
              }}
              className={`${dockBtnPad} rounded-lg bg-white/6 hover:bg-white/14 text-[#f8fafc] text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0`}
            >
              <MapIcon className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
              <span>Map</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-handbook-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('handbook');
              }}
              className={`${dockBtnPad} rounded-lg bg-white/6 hover:bg-white/14 text-[#f8fafc] text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#fde047] shrink-0" />
              <span>Rules</span>
            </button>

            <div className="w-px h-5 bg-white/12 mx-0.5 shrink-0" aria-hidden="true" />

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-control-room-btn"
              title={
                canUseControlRoom
                  ? 'Open 2F Control Room Console [L]'
                  : '2F Control Room Only — Ride Elevator to 2F to unlock'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('control_room');
              }}
              className={`${dockBtnPad} rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                canUseControlRoom
                  ? 'bg-[#0ea5e9]/20 border border-[#38bdf8]/65 text-[#e0f2fe]'
                  : 'bg-white/4 text-[#94a3b8]'
              }`}
            >
              {canUseControlRoom ? (
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              ) : (
                <Lock className="w-3 h-3 text-[#64748b] shrink-0" />
              )}
              <span>Controls</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-cctv-btn"
              title={
                canUseControlRoom
                  ? 'Open 14-Cam Live CCTV [C]'
                  : '2F Control Room Only — Ride Elevator to 2F to unlock'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('cctv');
              }}
              className={`${dockBtnPad} rounded-lg text-xs font-display font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                canUseControlRoom
                  ? 'bg-[#22c55e]/20 border border-[#4ade80]/65 text-[#dcfce7]'
                  : 'bg-white/4 text-[#94a3b8]'
              }`}
            >
              {canUseControlRoom ? (
                <Cctv className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
              ) : (
                <Lock className="w-3 h-3 text-[#64748b] shrink-0" />
              )}
              <span>CCTV</span>
            </button>
          </div>
        )}
      </div>
    );

    const statusNotices = (
      <>
        {!isOnline && (
          <div
            role="status"
            data-testid="offline-indicator"
            className="px-3 py-1 rounded-lg bg-[#451a03]/90 backdrop-blur-sm border border-[#f59e0b]/70 text-[11px] font-medium text-[#fef3c7] flex items-center gap-1.5 shadow-lg max-w-full truncate"
          >
            <WifiOff className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
            <span className="truncate">Offline Mode · Solo modes &amp; local cache active</span>
          </div>
        )}
        {toastMessage && (
          <div
            role="status"
            data-testid="hud-toast"
            className="px-3.5 py-1.5 rounded-lg bg-[#080e1a]/88 backdrop-blur-md border border-[#38bdf8]/65 text-xs text-[#f8fafc] font-medium shadow-[0_8px_24px_rgba(0,0,0,0.45)] max-w-full truncate"
          >
            {toastMessage}
          </div>
        )}
      </>
    );

    return (
      <div
        className="fixed inset-0 z-20 pointer-events-none select-none flex flex-col justify-between"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
          paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
        }}
      >
        {/* ZONE 1: Tactical Top Bar */}
        <div className="w-full flex flex-col gap-1.5 shrink-0">
          <div className="w-full flex items-start justify-between gap-2">
            {/* Top-Left: Frosted Tactical Radar + Zone Header */}
            <div
              data-testid="hud-top-left"
              className="flex items-start gap-2 min-w-0 shrink pointer-events-auto"
            >
              {settings.showMinimap && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenPanel('blueprint');
                  }}
                  aria-label="Open interactive blueprint floor plan"
                  className="bg-[#080e1a]/82 backdrop-blur-md border border-white/15 hover:border-[#38bdf8] rounded-xl p-1 transition-colors cursor-pointer shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                >
                  <svg
                    data-testid="hud-minimap-svg"
                    viewBox="0 0 140 190"
                    className={minimapClass}
                    aria-hidden="true"
                  >
                    <rect width="140" height="190" fill="#071122" rx="6" />
                    {isSecondFloor ? (
                      <>
                        <text
                          x="70"
                          y="18"
                          textAnchor="middle"
                          fill="#38bdf8"
                          fontSize="11"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          2F CONTROL
                        </text>
                        <rect
                          x={map2X(31.2)}
                          y={map2Y(2.8)}
                          width={map2X(34.0) - map2X(31.2)}
                          height={map2Y(5.4) - map2Y(2.8)}
                          fill="#1e3a5f"
                          stroke="#facc15"
                          strokeWidth="1.2"
                        />
                        <rect
                          x={map2X(28.0)}
                          y={map2Y(5.4)}
                          width={map2X(37.2) - map2X(28.0)}
                          height={map2Y(12.4) - map2Y(5.4)}
                          fill="#38bdf8"
                          fillOpacity="0.32"
                          stroke="#38bdf8"
                          strokeWidth="1.4"
                        />
                      </>
                    ) : (
                      <>
                        {mainFloorRooms.map((r) => {
                          const x = mapX(r.bounds.minX);
                          const y = mapY(r.bounds.minZ);
                          const w = mapX(r.bounds.maxX) - x;
                          const h = mapY(r.bounds.maxZ) - y;
                          const isCurrent = r.id === telemetry.roomId;
                          const isLit = systems.masterPower && systems.lights[r.id]?.on;
                          return (
                            <rect
                              key={r.id}
                              x={x}
                              y={y}
                              width={Math.max(2, w)}
                              height={Math.max(2, h)}
                              fill={isCurrent ? '#38bdf8' : isLit ? '#193d70' : '#0d1c33'}
                              fillOpacity={isCurrent ? 0.48 : 0.72}
                              stroke={r.id === 'elevator' ? '#facc15' : '#60a5fa'}
                              strokeOpacity={isCurrent ? 0.95 : 0.35}
                              strokeWidth={isCurrent ? 1.5 : 0.75}
                            />
                          );
                        })}

                        {/* Live Objective & Teammate Radar Blips */}
                        {radarMarkers.map((m) => {
                          if (m.x > 22) return null;
                          const mx = mapX(m.x);
                          const my = mapY(m.z);
                          if (m.kind === 'medallion') {
                            return (
                              <circle
                                key={m.id}
                                cx={mx}
                                cy={my}
                                r="3.4"
                                fill="#facc15"
                                stroke="#08101c"
                                strokeWidth="1"
                              />
                            );
                          }
                          if (m.kind === 'task') {
                            return (
                              <rect
                                key={m.id}
                                x={mx - 2.4}
                                y={my - 2.4}
                                width="4.8"
                                height="4.8"
                                rx="1"
                                fill="#4ade80"
                                stroke="#08101c"
                                strokeWidth="0.9"
                              />
                            );
                          }
                          const dotColor =
                            m.kind === 'seeker'
                              ? '#ef4444'
                              : m.kind === 'frozen'
                                ? '#22d3ee'
                                : '#e2e8f0';
                          return (
                            <circle
                              key={m.id}
                              cx={mx}
                              cy={my}
                              r="2.8"
                              fill={dotColor}
                              stroke="#08101c"
                              strokeWidth="0.8"
                            />
                          );
                        })}
                      </>
                    )}
                    <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
                      <polygon
                        points="0,-6.5 4.4,4.4 0,2.2 -4.4,4.4"
                        fill="#facc15"
                        stroke="#08101c"
                        strokeWidth="1"
                      />
                    </g>
                  </svg>
                </button>
              )}

              <div
                className={`bg-[#080e1a]/78 backdrop-blur-md border border-white/14 rounded-xl min-w-0 shadow-[0_8px_24px_rgba(0,0,0,0.4)] ${
                  vp.isNarrowPortrait
                    ? 'px-2.5 py-1.5 max-w-[138px]'
                    : vp.isShortLandscape
                      ? 'px-3 py-1.5 max-w-[190px]'
                      : 'px-3.5 py-2 max-w-[235px]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tech text-[#94a3b8] truncate">
                  <span className="text-[#facc15] font-semibold">{telemetry.floor}F</span>
                  <span aria-hidden="true">·</span>
                  <span>{compassDir}</span>
                  {currentViolations > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#f87171] font-semibold">
                        {currentViolations} Strike{currentViolations === 1 ? '' : 's'}
                      </span>
                    </>
                  )}
                </div>
                <div
                  data-testid="current-room-name"
                  className="text-xs sm:text-sm font-display font-bold text-[#f8fafc] leading-tight mt-0.5 truncate"
                >
                  {telemetry.roomName}
                </div>
                {!vp.isNarrowPortrait && (
                  <div className="text-[10px] text-[#94a3b8] mt-0.5 font-mono-tech truncate">
                    Lights {activeLightCount}/{ROOMS.length} · {systems.activePreset}
                  </div>
                )}
              </div>
            </div>

            {/* Top-Center Notification Slot on Wider Viewports */}
            {canPlaceCenterBannerInTopRow && (
              <div className="flex-1 min-w-0 flex flex-col items-center gap-1 px-2 pointer-events-none">
                {statusNotices}
              </div>
            )}

            {/* Top-Right Compact Utility Controls */}
            <div
              data-testid="hud-top-right"
              className="flex items-center gap-1.5 shrink-0 pointer-events-auto"
            >
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-camera-toggle-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleCameraMode();
                }}
                aria-label={
                  telemetry.cameraMode === 'third_person'
                    ? 'Switch to POV first-person camera'
                    : 'Switch to Chase third-person camera'
                }
                title="Switch POV / Chase Cam [T]"
                className={`h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border backdrop-blur-md flex items-center justify-center gap-1.5 text-xs font-display font-semibold transition-all active:scale-95 cursor-pointer whitespace-nowrap shrink-0 shadow-lg ${
                  telemetry.cameraMode === 'third_person'
                    ? 'bg-[#0ea5e9]/22 border-[#38bdf8]/75 text-[#e0f2fe]'
                    : 'bg-[#080e1a]/80 border-white/15 text-[#f8fafc] hover:border-[#38bdf8]'
                }`}
              >
                {telemetry.cameraMode === 'third_person' ? (
                  <>
                    <Camera className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                    <span>Chase</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                    <span>POV</span>
                  </>
                )}
              </button>

              {vp.width >= 540 && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleAudio();
                  }}
                  aria-label={systems.ambientAudio ? 'Mute audio' : 'Unmute audio'}
                  title={systems.ambientAudio ? 'Mute audio' : 'Unmute audio'}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#080e1a]/80 backdrop-blur-md border border-white/15 flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-all active:scale-95 cursor-pointer shrink-0 shadow-lg"
                >
                  {systems.ambientAudio ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#f87171]" />
                  )}
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-settings-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenPanel('settings');
                }}
                aria-label="Open game settings"
                title="Settings [O]"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#080e1a]/80 backdrop-blur-md border border-white/15 flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-all active:scale-95 cursor-pointer shrink-0 shadow-lg"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-pause-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label="Pause game"
                title="Pause [P]"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#080e1a]/80 backdrop-blur-md border border-white/15 flex items-center justify-center text-[#e2e8f0] hover:border-[#facc15] hover:text-white transition-all active:scale-95 cursor-pointer shrink-0 shadow-lg"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!canPlaceCenterBannerInTopRow && (toastMessage || !isOnline) && (
            <div className="w-full flex flex-col items-center gap-1 px-2 pointer-events-none">
              {statusNotices}
            </div>
          )}
        </div>

        {/* ZONE 2: Open Center 3D Viewport with Dynamic Game Reticle & Context Prompt */}
        <div className="flex-1 min-h-0 relative pointer-events-none">
          {settings.showReticle && (
            <div
              data-testid="center-reticle"
              className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none rounded-full transition-all duration-150 ${
                telemetry.interactPrompt
                  ? 'w-3.5 h-3.5 border-2 border-[#facc15] bg-[#facc15]/25 shadow-[0_0_10px_rgba(250,204,21,0.75)]'
                  : 'w-2 h-2 bg-white/90 border border-[#08101c]/90'
              }`}
            />
          )}

          {hasActivePrompt && (
            <div className="fixed left-1/2 top-1/2 -translate-x-1/2 translate-y-6 pointer-events-none flex justify-center max-w-[90vw]">
              {telemetry.holdingPropLabel ? (
                <div className="px-3.5 py-1.5 rounded-xl bg-[#080e1a]/88 backdrop-blur-md border border-[#38bdf8]/80 text-xs text-[#f8fafc] font-medium whitespace-nowrap truncate shadow-[0_10px_28px_rgba(0,0,0,0.5)] flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-[#38bdf8] text-[#06101f] font-mono-tech text-[10px] font-bold">
                    F
                  </span>
                  <span>Throw {telemetry.holdingPropLabel}</span>
                  <span className="text-white/35">·</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/15 text-[#f8fafc] font-mono-tech text-[10px] font-bold">
                    E
                  </span>
                  <span className="text-[#cbd5e1]">Drop</span>
                </div>
              ) : telemetry.interactPrompt ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onInteractClick();
                  }}
                  className={`px-3.5 py-1.5 rounded-xl bg-[#080e1a]/88 backdrop-blur-md border ${promptStyle.accentBorder} text-xs text-[#f8fafc] font-semibold whitespace-nowrap truncate pointer-events-auto cursor-pointer shadow-[0_10px_28px_rgba(0,0,0,0.5)] flex items-center gap-2 transition-transform active:scale-95`}
                >
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono-tech text-[10px] font-bold shrink-0 ${promptStyle.keycapBg}`}
                  >
                    E
                  </span>
                  <span className="truncate">{telemetry.interactPrompt.actionHint}</span>
                  <span className="text-white/35 hidden sm:inline">·</span>
                  <span className="text-[#cbd5e1] font-normal truncate hidden sm:inline">
                    {telemetry.interactPrompt.label}
                  </span>
                </button>
              ) : null}
            </div>
          )}
        </div>

        {/* ZONE 3: Overlap-Proof Bottom Gameplay Zone */}
        {vp.useStackedBottom ? (
          <div className="w-full flex flex-col gap-2 shrink-0">
            {(poseTrayOpen ||
              telemetry.posture !== 'standing' ||
              hasActiveCustomPose ||
              (telemetry.inElevatorCab && !telemetry.elevatorMoving)) && (
              <div className="w-full flex flex-col items-center gap-1.5 pointer-events-auto px-2">
                {contextualCtaButtons}
              </div>
            )}

            {showTouchControls && (
              <div className="w-full flex items-end justify-between px-2">
                {leftThumbSlot}
                {rightThumbSlot}
              </div>
            )}

            <div className="w-full flex justify-center">{bottomDock}</div>
          </div>
        ) : (
          <div className="w-full flex items-end justify-between gap-2.5 shrink-0 px-0.5">
            {showTouchControls ? leftThumbSlot : <div className="w-0 shrink-0" />}

            <div className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1.5">
              {(poseTrayOpen ||
                telemetry.posture !== 'standing' ||
                hasActiveCustomPose ||
                (telemetry.inElevatorCab && !telemetry.elevatorMoving)) && (
                <div className="flex flex-col items-center gap-1.5 pointer-events-auto max-w-full">
                  {contextualCtaButtons}
                </div>
              )}
              {bottomDock}
            </div>

            {showTouchControls ? rightThumbSlot : <div className="w-0 shrink-0" />}
          </div>
        )}
      </div>
    );
  },
);
