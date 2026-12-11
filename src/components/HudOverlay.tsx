import React, { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  Camera,
  Cctv,
  ChevronDown,
  ChevronUp,
  Eye,
  Hand,
  Lock,
  Map as MapIcon,
  Pause,
  Settings,
  SlidersHorizontal,
  Smile,
  UserRound,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { ROOMS } from '../engine/houseLayout';
import type { ActivePanel, HouseSystemsState, PlayerPose, PlayerTelemetry } from '../engine/types';
import { getJoystickBaseDiameter, type UserSettings } from '../engine/userSettings';
import { VirtualJoystick } from './VirtualJoystick';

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
    // On portrait phones / narrow screens (< 720px), stack thumb controls cleanly ABOVE the dock
    // so the joystick and dock can never collide horizontally.
    useStackedBottom: w < 720 && !isShortLandscape,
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

    // Minimap dimensions tailored to each viewport so top-left and top-right never collide
    const minimapClass = vp.isNarrowPortrait
      ? 'w-[48px] h-[64px] block'
      : vp.isShortLandscape
        ? vp.width < 700
          ? 'w-[54px] h-[72px] block'
          : 'w-[66px] h-[88px] block'
        : isCompactHud
          ? 'w-[66px] h-[90px] block'
          : 'w-[78px] h-[106px] block';

    // Convert world (x,z) to minimap SVG viewBox [0..140, 0..190]
    const isSecondFloor = telemetry.floor === 2;
    const mainFloorRooms = ROOMS.filter((r) => (r.floor ?? 1) === 1);
    const mapX = (x: number) => ((x - -17) / (17.5 - -17)) * 130 + 5;
    const mapY = (z: number) => ((z - -26.5) / (23 - -26.5)) * 180 + 5;
    const map2X = (x: number) => ((x - 27.2) / (38.0 - 27.2)) * 124 + 8;
    const map2Y = (z: number) => ((z - 2.0) / (13.2 - 2.0)) * 150 + 28;
    const px = isSecondFloor ? map2X(telemetry.x) : mapX(telemetry.x);
    const py = isSecondFloor ? map2Y(telemetry.z) : mapY(telemetry.z);
    const headingDeg = (-telemetry.yaw * 180) / Math.PI;
    const activeLightCount = Object.values(systems.lights).filter((l) => l.on).length;

    const canPlaceCenterBannerInTopRow = vp.width >= 760;

    const actionButtons = (
      <div
        data-testid="touch-action-stack"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        className="flex flex-col gap-1.5 pointer-events-auto shrink-0"
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="touch-crouch-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCrouch();
            }}
            aria-label={telemetry.crouching ? 'Stand up from crouch' : 'Crouch'}
            className={`${
              vp.isShortLandscape ? 'h-10 px-2.5' : 'h-11 px-3'
            } rounded-xl border text-[11px] font-semibold flex items-center justify-center shadow-lg transition-colors cursor-pointer ${
              telemetry.crouching
                ? 'bg-[#facc15] border-[#fde047] text-[#08101c]'
                : 'bg-[#0c121d] border-[#334155] text-[#cbd5e1]'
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
              vp.isShortLandscape ? 'min-w-[60px] h-10 px-2.5' : 'min-w-[68px] h-11 px-3'
            } rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 shadow-lg transition-colors cursor-pointer ${
              telemetry.interactPrompt || telemetry.holdingPropLabel
                ? 'bg-[#0ea5e9] border-[#7dd3fc] text-[#08101c]'
                : 'bg-[#0c121d] border-[#334155] text-[#cbd5e1]'
            }`}
          >
            <Hand className="w-3.5 h-3.5 shrink-0" />
            <span>Use</span>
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
          className={`w-full ${
            vp.isShortLandscape ? 'h-10 px-3' : 'h-11 px-3.5'
          } rounded-xl border text-xs font-semibold flex items-center justify-center shadow-lg transition-colors cursor-pointer ${
            telemetry.posture !== 'standing'
              ? 'bg-[#facc15] border-[#fde047] text-[#08101c]'
              : 'bg-[#0c121d] border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] text-[#f8fafc]'
          }`}
        >
          {telemetry.posture !== 'standing' ? 'Stand Up' : 'Jump'}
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
        className="flex items-center gap-1 p-1 rounded-lg bg-[#0c121d] border border-[#38bdf8]/70 shadow-xl overflow-x-auto max-w-full pointer-events-auto"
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
              className={`px-2.5 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#facc15] text-[#08101c]'
                  : 'bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc]'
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
            className="px-2.5 py-1.5 rounded-md bg-[#3b151e] hover:bg-[#521d2a] border border-[#ef4444]/50 text-[11px] sm:text-xs font-semibold text-[#fecaca] cursor-pointer whitespace-nowrap shrink-0"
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
            className="px-3.5 py-1.5 sm:py-2 rounded-md bg-[#facc15] hover:bg-[#fde047] text-[#08101c] font-display font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer whitespace-nowrap max-w-full truncate"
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
            className="px-3.5 py-2 rounded-md bg-[#0ea5e9] hover:bg-[#38bdf8] text-[#08101c] font-display font-semibold text-xs sm:text-sm flex items-center gap-1.5 shadow-lg cursor-pointer whitespace-nowrap max-w-full truncate"
          >
            <ArrowUpDown className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {vp.isNarrowPortrait ? 'Select Floor (1F / 2F)' : 'Select Floor (1F Main House / 2F Control Room)'}
            </span>
          </button>
        )}
      </>
    );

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
          aria-label={dockCollapsed ? 'Show controls dock' : 'Hide controls dock'}
          className="mb-1 px-2.5 py-0.5 rounded-t bg-[#0c121d] border border-[#334155] text-[10px] sm:text-[11px] font-mono-tech text-[#cbd5e1] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="flex items-center gap-1 sm:gap-1.5 p-1 rounded-lg bg-[#0c121d] border border-[#334155] shadow-lg overflow-x-auto max-w-full">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-lobby-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('lobby');
              }}
              className={`${
                isCompactHud ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-1.5 sm:py-2'
              } rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                lobbyCode
                  ? 'bg-[#17304d] hover:bg-[#1e3e63] border border-[#38bdf8] text-[#e0f2fe]'
                  : 'bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc]'
              }`}
            >
              <Users className={`w-3.5 h-3.5 shrink-0 ${isLoggedIn ? 'text-[#22c55e]' : 'text-[#38bdf8]'}`} />
              <span>{lobbyCode ? `${lobbyCode} (${playerCount})` : 'Play / QR'}</span>
              {vp.width >= 1024 && <span className="font-mono-tech text-[10px] text-[#94a3b8]">[G]</span>}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-handbook-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('handbook');
              }}
              className={`${
                isCompactHud ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-1.5 sm:py-2'
              } rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
              <span>{vp.isNarrowPortrait ? 'Rules' : 'Handbook'}</span>
              {vp.width >= 1024 && <span className="font-mono-tech text-[10px] text-[#94a3b8]">[H]</span>}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-character-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('character');
              }}
              className={`${
                isCompactHud ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-1.5 sm:py-2'
              } rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0`}
            >
              <UserRound className="w-3.5 h-3.5 text-[#f472b6] shrink-0" />
              <span>Chibi</span>
              {vp.width >= 1024 && <span className="font-mono-tech text-[10px] text-[#94a3b8]">[U]</span>}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-pose-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePoseTray();
              }}
              className={`${
                isCompactHud ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-1.5 sm:py-2'
              } rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                poseTrayOpen || hasActiveCustomPose || telemetry.crouching
                  ? 'bg-[#17304d] border border-[#facc15] text-[#fef08a]'
                  : 'bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc]'
              }`}
            >
              <Smile className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
              <span>Poses</span>
              {vp.width >= 1024 && <span className="font-mono-tech text-[10px] text-[#94a3b8]">[B]</span>}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-control-room-btn"
              title={
                canUseControlRoom
                  ? 'Open 2F Control Room Console [L]'
                  : '2F Control Room Only — Take Elevator to 2F to unlock [L]'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('control_room');
              }}
              className={`${
                isCompactHud ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-1.5 sm:py-2'
              } rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                canUseControlRoom
                  ? 'bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc]'
                  : 'bg-[#111927] text-[#94a3b8] border border-[#1e293b]'
              }`}
            >
              {canUseControlRoom ? (
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
              )}
              <span>{vp.width >= 900 ? 'Control Room' : 'Controls'}</span>
              {vp.width >= 1024 && (
                <span className="font-mono-tech text-[10px] text-[#94a3b8]">
                  {canUseControlRoom ? '[L]' : '2F'}
                </span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-cctv-btn"
              title={
                canUseControlRoom
                  ? 'Open 14-Cam Live CCTV [C]'
                  : '2F Control Room Only — Take Elevator to 2F to unlock [C]'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('cctv');
              }}
              className={`${
                isCompactHud ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-1.5 sm:py-2'
              } rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                canUseControlRoom
                  ? 'bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc]'
                  : 'bg-[#111927] text-[#94a3b8] border border-[#1e293b]'
              }`}
            >
              {canUseControlRoom ? (
                <Cctv className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
              )}
              <span>{vp.width >= 900 ? 'CCTV (14)' : 'CCTV'}</span>
              {vp.width >= 1024 && (
                <span className="font-mono-tech text-[10px] text-[#94a3b8]">
                  {canUseControlRoom ? '[C]' : '2F'}
                </span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-blueprint-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('blueprint');
              }}
              className={`${
                isCompactHud ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-1.5 sm:py-2'
              } rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0`}
            >
              <MapIcon className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
              <span>{vp.width >= 900 ? 'Blueprint Map' : 'Map'}</span>
              {vp.width >= 1024 && <span className="font-mono-tech text-[10px] text-[#94a3b8]">[M]</span>}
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
            className="px-3 py-1 rounded-md bg-[#78350f] border border-[#f59e0b] text-[11px] font-medium text-[#fef3c7] flex items-center gap-1.5 shadow max-w-full truncate"
          >
            <WifiOff className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
            <span className="truncate">Offline Mode — Local PWA cache</span>
          </div>
        )}
        {toastMessage && (
          <div
            role="status"
            data-testid="hud-toast"
            className="px-3.5 py-1.5 rounded-md bg-[#0f172a] border border-[#38bdf8] text-xs text-[#f1f5f9] font-medium shadow max-w-full truncate"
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
        {/* ZONE 1: Non-Overlapping Top Bar + Inline Notifications */}
        <div className="w-full flex flex-col gap-1.5 shrink-0">
          <div className="w-full flex items-start justify-between gap-2">
            {/* Top-Left Cluster: Minimap + Room Card */}
            <div
              data-testid="hud-top-left"
              className="flex items-start gap-1.5 sm:gap-2.5 min-w-0 shrink pointer-events-auto"
            >
              {settings.showMinimap && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenPanel('blueprint');
                  }}
                  aria-label="Open interactive blueprint floor plan"
                  className="bg-[#0c121d] border border-[#334155] rounded-md p-1 hover:border-[#38bdf8] transition-colors cursor-pointer shrink-0 shadow"
                >
                  <svg
                    data-testid="hud-minimap-svg"
                    viewBox="0 0 140 190"
                    className={minimapClass}
                    aria-hidden="true"
                  >
                    <rect width="140" height="190" fill="#0b1830" rx="2" />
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
                          fillOpacity="0.35"
                          stroke="#38bdf8"
                          strokeWidth="1.4"
                        />
                      </>
                    ) : (
                      mainFloorRooms.map((r) => {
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
                            fill={isCurrent ? '#38bdf8' : isLit ? '#1b4a8a' : '#0f213d'}
                            fillOpacity={isCurrent ? 0.52 : 0.72}
                            stroke={r.id === 'elevator' ? '#facc15' : '#7cb7ff'}
                            strokeOpacity={isCurrent ? 1 : 0.48}
                            strokeWidth={isCurrent ? 1.4 : 0.8}
                          />
                        );
                      })
                    )}
                    <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
                      <polygon points="0,-6 4,4 0,2 -4,4" fill="#facc15" stroke="#0b0e13" strokeWidth="0.9" />
                    </g>
                  </svg>
                </button>
              )}

              <div
                className={`bg-[#0c121d] border border-[#334155] rounded-md min-w-0 shadow ${
                  vp.isNarrowPortrait
                    ? 'px-2 py-1.5 max-w-[132px]'
                    : vp.isShortLandscape
                      ? 'px-2.5 py-1.5 max-w-[185px]'
                      : 'px-3 py-2 max-w-[230px]'
                }`}
              >
                <div className="text-[10px] font-mono-tech uppercase tracking-wider text-[#94a3b8] truncate">
                  PBB House · {telemetry.floor}F
                </div>
                <div
                  data-testid="current-room-name"
                  className="text-xs sm:text-sm font-display font-semibold text-[#f8fafc] leading-tight mt-0.5 truncate"
                >
                  {telemetry.roomName}
                </div>
                {!vp.isNarrowPortrait && (
                  <div className="text-[10px] sm:text-[11px] text-[#94a3b8] mt-0.5 font-mono-tech truncate">
                    Lights {activeLightCount}/{ROOMS.length} · {systems.activePreset}
                    {currentViolations > 0 ? ` · ${currentViolations} Strike` : ''}
                  </div>
                )}
              </div>
            </div>

            {/* Top-Center Slot on Landscape / Tablet / Desktop */}
            {canPlaceCenterBannerInTopRow && (
              <div className="flex-1 min-w-0 flex flex-col items-center gap-1 px-2 pointer-events-none">
                {statusNotices}
              </div>
            )}

            {/* Top-Right Compact Utility Cluster (Zero Overlap on 360px+ widths) */}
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
                className={`h-9 sm:h-10 px-2 sm:px-3 rounded-md border flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  telemetry.cameraMode === 'third_person'
                    ? 'bg-[#17304d] border-[#38bdf8] text-[#e0f2fe]'
                    : 'bg-[#0c121d] border-[#334155] text-[#f8fafc] hover:border-[#38bdf8]'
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
                {vp.width >= 900 && (
                  <span className="font-mono-tech text-[10px] text-[#94a3b8]">[T]</span>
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
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-md bg-[#0c121d] border border-[#334155] flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer shrink-0"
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
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-md bg-[#0c121d] border border-[#334155] flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer shrink-0"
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
                aria-label="Pause walkthrough"
                title="Pause [P]"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-md bg-[#0c121d] border border-[#334155] flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Below-Top-Bar Notification Row on Narrow/Portrait Screens */}
          {!canPlaceCenterBannerInTopRow && (toastMessage || !isOnline) && (
            <div className="w-full flex flex-col items-center gap-1 px-2 pointer-events-none">
              {statusNotices}
            </div>
          )}
        </div>

        {/* ZONE 2: Open Center 3D Viewport */}
        <div className="flex-1 min-h-0 relative pointer-events-none">
          {settings.showReticle && (
            <div
              data-testid="center-reticle"
              className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none w-2 h-2 rounded-full border transition-transform duration-150 ${
                telemetry.interactPrompt
                  ? 'bg-[#38bdf8] border-white scale-125'
                  : 'bg-white/85 border-[#0b0e13]'
              }`}
            />
          )}

          {(telemetry.holdingPropLabel || telemetry.interactPrompt) && (
            <div className="fixed left-1/2 top-1/2 -translate-x-1/2 translate-y-6 pointer-events-none flex justify-center max-w-[90vw]">
              {telemetry.holdingPropLabel ? (
                <div className="px-3 py-1.5 rounded bg-[#0c121d] border border-[#38bdf8] text-xs text-[#f8fafc] font-medium whitespace-nowrap truncate shadow-lg">
                  Holding {telemetry.holdingPropLabel} · [F] Throw · [E] Drop
                </div>
              ) : telemetry.interactPrompt ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onInteractClick();
                  }}
                  className="px-3 py-1.5 rounded bg-[#0c121d] border border-[#38bdf8] text-xs text-[#f8fafc] font-medium whitespace-nowrap truncate pointer-events-auto cursor-pointer shadow-lg"
                >
                  <span className="font-mono-tech text-[#38bdf8] mr-1.5">[E]</span>
                  {telemetry.interactPrompt.label} · {telemetry.interactPrompt.actionHint}
                </button>
              ) : null}
            </div>
          )}
        </div>

        {/* ZONE 3: Overlap-Proof Bottom Gameplay Zone */}
        {vp.useStackedBottom ? (
          /* Portrait Phone Layout: Contextual CTA / Pose Tray -> Joystick/Actions Row -> Bottom Dock Row */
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
          /* Landscape Phone, Tablet & Desktop Layout: Left Thumb | Center Dock | Right Thumb */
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
