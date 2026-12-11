import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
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
  Lock,
  Map as MapIcon,
  Pause,
  SlidersHorizontal,
  UserRound,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ROOMS } from '../engine/houseLayout';
import type { ActivePanel, HouseSystemsState, PlayerTelemetry } from '../engine/types';

interface HudOverlayProps {
  telemetry: PlayerTelemetry;
  systems: HouseSystemsState;
  toastMessage: string | null;
  canUseControlRoom: boolean;
  isLoggedIn: boolean;
  lobbyCode: string | null;
  playerCount: number;
  currentViolations: number;
  onOpenPanel: (panel: ActivePanel) => void;
  onToggleCameraMode: () => void;
  onToggleAudio: () => void;
  onPause: () => void;
  onInteractClick: () => void;
  onStandUp: () => void;
  onVirtualMove: (forward: number, right: number) => void;
  onJump: () => void;
}

interface ViewportProfile {
  isTouch: boolean;
  isCompactWidth: boolean;
  isShortLandscape: boolean;
}

function readViewportProfile(): ViewportProfile {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isTouch =
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0;
  return {
    isTouch,
    isCompactWidth: w < 768,
    isShortLandscape: h < 500 && w > h,
  };
}

export const HudOverlay: React.FC<HudOverlayProps> = React.memo(({
  telemetry,
  systems,
  toastMessage,
  canUseControlRoom,
  isLoggedIn,
  lobbyCode,
  playerCount,
  currentViolations,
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
  const [touchPadOverride, setTouchPadOverride] = useState<boolean | null>(null);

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

  // Ensure virtual movement resets if HUD unmounts while a touch button is held
  useEffect(() => {
    return () => {
      onVirtualMove(0, 0);
    };
  }, [onVirtualMove]);

  const stopMove = () => onVirtualMove(0, 0);

  // Show touch controls automatically on touch devices, portrait phones, and short landscape phones
  const showTouchControls =
    touchPadOverride !== null
      ? touchPadOverride
      : vp.isTouch || vp.isCompactWidth || vp.isShortLandscape;

  // Convert world (x,z) to minimap SVG viewBox [0..140, 0..190]
  const isSecondFloor = telemetry.floor === 2;
  const mainFloorRooms = ROOMS.filter((r) => (r.floor ?? 1) === 1);
  const mapX = (x: number) => ((x - -17) / (17.5 - -17)) * 130 + 5;
  const mapY = (z: number) => ((z - -26.5) / (23 - -26.5)) * 180 + 5;
  // 2F Control Room minimap projection (bounds x: 27.2..38.0, z: 2.0..13.2)
  const map2X = (x: number) => ((x - 27.2) / (38.0 - 27.2)) * 124 + 8;
  const map2Y = (z: number) => ((z - 2.0) / (13.2 - 2.0)) * 150 + 28;
  const px = isSecondFloor ? map2X(telemetry.x) : mapX(telemetry.x);
  const py = isSecondFloor ? map2Y(telemetry.z) : mapY(telemetry.z);
  const headingDeg = (-telemetry.yaw * 180) / Math.PI;

  const activeLightCount = Object.values(systems.lights).filter((l) => l.on).length;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top-Left Perimeter Cluster: Current Room + Architectural Minimap */}
      <div
        className="absolute flex items-start gap-2 sm:gap-3 pointer-events-auto"
        style={{
          top: 'max(0.625rem, env(safe-area-inset-top))',
          left: 'max(0.625rem, env(safe-area-inset-left))',
        }}
      >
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
            className={
              vp.isShortLandscape
                ? 'w-[44px] h-[60px] block'
                : 'w-[58px] h-[78px] sm:w-[82px] sm:h-[112px] block'
            }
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
                {/* 2F Elevator Cab */}
                <rect
                  x={map2X(31.2)}
                  y={map2Y(2.8)}
                  width={map2X(34.0) - map2X(31.2)}
                  height={map2Y(5.4) - map2Y(2.8)}
                  fill="#1e3a5f"
                  stroke="#facc15"
                  strokeWidth="1.2"
                />
                {/* 2F Control Room Suite */}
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
            {/* Live Player Position & Look Heading Arrow */}
            <g transform={`translate(${px}, ${py}) rotate(${headingDeg})`}>
              <polygon points="0,-6 4,4 0,2 -4,4" fill="#facc15" stroke="#0b0e13" strokeWidth="0.9" />
            </g>
          </svg>
        </button>

        <div
          className={`bg-[#0c121d]/90 border border-[#334155]/85 rounded-md ${
            vp.isShortLandscape
              ? 'px-2.5 py-1.5 min-w-[140px] max-w-[220px]'
              : 'px-2.5 py-2 sm:px-3.5 sm:py-2.5 min-w-[128px] sm:min-w-[172px] max-w-[178px] sm:max-w-none'
          }`}
        >
          <div className="text-[10px] sm:text-[11px] font-mono-tech uppercase tracking-wider text-[#94a3b8]">
            PBB House · {telemetry.floor}F
          </div>
          <div
            data-testid="current-room-name"
            className="text-sm sm:text-base font-display font-semibold text-[#f8fafc] leading-tight mt-0.5 truncate"
          >
            {telemetry.roomName}
          </div>
          <div className="text-[10px] sm:text-xs text-[#94a3b8] mt-0.5 sm:mt-1 font-mono-tech truncate">
            Lights {activeLightCount}/{ROOMS.length} · {systems.activePreset}
            {currentViolations > 0 ? ` · ${currentViolations} Strike` : ''}
          </div>
        </div>
      </div>

      {/* Top-Right Compact Utility Icons */}
      <div
        className="absolute flex items-center gap-1.5 sm:gap-2 pointer-events-auto"
        style={{
          top: 'max(0.625rem, env(safe-area-inset-top))',
          right: 'max(0.625rem, env(safe-area-inset-right))',
        }}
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
          className={`h-9 sm:h-10 px-2.5 sm:px-3 rounded-md border flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            telemetry.cameraMode === 'third_person'
              ? 'bg-[#17304d]/95 border-[#38bdf8] text-[#e0f2fe]'
              : 'bg-[#0c121d]/90 border-[#334155]/90 text-[#f8fafc] hover:border-[#38bdf8]'
          }`}
        >
          {telemetry.cameraMode === 'third_person' ? (
            <>
              <Camera className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>Chase</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-[#facc15]" />
              <span>POV</span>
            </>
          )}
          {!vp.isShortLandscape && (
            <span className="hidden md:inline font-mono-tech text-[10px] text-[#94a3b8]">[T]</span>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setTouchPadOverride(!showTouchControls);
          }}
          aria-label={showTouchControls ? 'Hide on-screen touch pad' : 'Show on-screen touch pad'}
          title={showTouchControls ? 'Hide touch controls' : 'Show touch controls'}
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
            showTouchControls
              ? 'bg-[#17304d]/95 border-[#38bdf8] text-[#38bdf8]'
              : 'bg-[#0c121d]/90 border-[#334155]/90 text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white'
          }`}
        >
          <Gamepad2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleAudio();
          }}
          aria-label={systems.ambientAudio ? 'Mute audio' : 'Unmute audio'}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-md bg-[#0c121d]/90 border border-[#334155]/90 flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer"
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
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-md bg-[#0c121d]/90 border border-[#334155]/90 flex items-center justify-center text-[#e2e8f0] hover:border-[#38bdf8] hover:text-white transition-colors cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Center Reticle — strictly locked to exact viewport center (50%, 50%) */}
      <div
        data-testid="center-reticle"
        className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none w-2 h-2 rounded-full border transition-transform duration-150 ${
          telemetry.interactPrompt
            ? 'bg-[#38bdf8] border-white scale-125'
            : 'bg-white/80 border-[#0b0e13]'
        }`}
      />

      {/* Contextual Interact / Holding Prompt — anchored cleanly below center without shifting the dot */}
      {(telemetry.holdingPropLabel || telemetry.interactPrompt) && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 translate-y-5 pointer-events-none flex justify-center">
          {telemetry.holdingPropLabel ? (
            <div className="px-3 py-1.5 rounded bg-[#0c121d]/92 border border-[#38bdf8]/70 text-xs text-[#f8fafc] font-medium whitespace-nowrap">
              Holding {telemetry.holdingPropLabel} · [F] Throw · [E] Drop
            </div>
          ) : telemetry.interactPrompt ? (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onInteractClick();
              }}
              className="px-3 py-1.5 rounded bg-[#0c121d]/94 border border-[#38bdf8] text-xs text-[#f8fafc] font-medium whitespace-nowrap pointer-events-auto cursor-pointer"
            >
              <span className="font-mono-tech text-[#38bdf8] mr-1.5">[E]</span>
              {telemetry.interactPrompt.label} · {telemetry.interactPrompt.actionHint}
            </button>
          ) : null}
        </div>
      )}

      {/* Subtle Transient Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          className="absolute left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-md bg-[#0f172a]/95 border border-[#38bdf8]/60 text-xs text-[#f1f5f9] font-medium max-w-[90vw] truncate"
          style={{
            top: vp.isShortLandscape
              ? 'max(0.75rem, env(safe-area-inset-top))'
              : 'max(4.75rem, calc(env(safe-area-inset-top) + 4rem))',
          }}
        >
          {toastMessage}
        </div>
      )}

      {/* Adaptive Touch Movement Pad & Action Controls (Portrait, Short Landscape, Tablet & Toggleable Desktop) */}
      {showTouchControls && (
        <>
          <div
            className="absolute pointer-events-auto"
            style={{
              left: 'max(0.75rem, env(safe-area-inset-left))',
              bottom: vp.isShortLandscape
                ? 'max(0.75rem, env(safe-area-inset-bottom))'
                : 'calc(max(0.75rem, env(safe-area-inset-bottom)) + 5.25rem)',
            }}
          >
            <div
              aria-label="Touch movement pad"
              data-testid="touch-dpad"
              className={`grid grid-cols-3 gap-1.5 touch-none ${
                vp.isShortLandscape ? 'w-[114px]' : 'w-[136px]'
              }`}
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
                className={`${
                  vp.isShortLandscape ? 'h-9' : 'h-11'
                } rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] flex items-center justify-center text-[#f8fafc]`}
              >
                <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5" />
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
                className={`${
                  vp.isShortLandscape ? 'h-9' : 'h-11'
                } rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] flex items-center justify-center text-[#f8fafc]`}
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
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
                className={`${
                  vp.isShortLandscape ? 'h-9' : 'h-11'
                } rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] flex items-center justify-center text-[#f8fafc]`}
              >
                <ArrowDown className="w-4 h-4 sm:w-5 sm:h-5" />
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
                className={`${
                  vp.isShortLandscape ? 'h-9' : 'h-11'
                } rounded-md bg-[#0c121d]/88 border border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] flex items-center justify-center text-[#f8fafc]`}
              >
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          <div
            className="absolute flex flex-col gap-1.5 sm:gap-2 pointer-events-auto"
            style={{
              right: 'max(0.75rem, env(safe-area-inset-right))',
              bottom: vp.isShortLandscape
                ? 'max(0.75rem, env(safe-area-inset-bottom))'
                : 'calc(max(0.75rem, env(safe-area-inset-bottom)) + 5.25rem)',
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onInteractClick();
              }}
              aria-label="Interact with object"
              className={`${
                vp.isShortLandscape ? 'px-3 h-9' : 'px-3.5 h-11'
              } rounded-md border text-xs font-semibold flex items-center justify-center gap-1.5 ${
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
              aria-label={telemetry.posture !== 'standing' ? 'Stand up' : 'Jump'}
              className={`${
                vp.isShortLandscape ? 'px-3 h-9' : 'px-3.5 h-11'
              } rounded-md border text-xs font-semibold ${
                telemetry.posture !== 'standing'
                  ? 'bg-[#facc15] border-[#fde047] text-[#08101c]'
                  : 'bg-[#0c121d]/88 border-[#334155] active:bg-[#1e3a5f] active:border-[#38bdf8] text-[#f8fafc]'
              }`}
            >
              {telemetry.posture !== 'standing' ? 'Stand' : 'Jump'}
            </button>
          </div>
        </>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className="absolute left-1/2 -translate-x-1/2 max-w-[calc(100vw-16px)] flex flex-col items-center pointer-events-auto"
        style={{
          bottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        }}
      >
        {telemetry.posture !== 'standing' && (
          <button
            type="button"
            data-testid="hud-stand-up-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onStandUp();
            }}
            className="mb-2 px-4 py-2 rounded-md bg-[#facc15] hover:bg-[#fde047] text-[#08101c] font-display font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer whitespace-nowrap"
          >
            <span>
              {telemetry.posture === 'lying' ? 'Get Up from Bed' : 'Stand Up'}
              {telemetry.postureLabel ? ` · ${telemetry.postureLabel}` : ''} [Space]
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
            className="mb-2 px-4 py-2 rounded-md bg-[#0ea5e9] hover:bg-[#38bdf8] text-[#08101c] font-display font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer whitespace-nowrap"
          >
            <ArrowUpDown className="w-4 h-4" />
            <span>Select Floor (1F Main House / 2F Control Room)</span>
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setDockCollapsed((v) => !v);
          }}
          aria-label={dockCollapsed ? 'Show controls dock' : 'Hide controls dock'}
          className="mb-1 px-2.5 py-0.5 sm:py-1 rounded-t bg-[#0c121d]/90 border border-[#334155]/90 text-[10px] sm:text-[11px] font-mono-tech text-[#cbd5e1] hover:text-white flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="flex items-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-lg bg-[#0c121d]/94 border border-[#334155]/95 shadow-lg overflow-x-auto max-w-full">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-lobby-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('lobby');
              }}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                lobbyCode
                  ? 'bg-[#17304d] hover:bg-[#1e3e63] border border-[#38bdf8]/70 text-[#e0f2fe]'
                  : 'bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc]'
              }`}
            >
              <Users className={`w-3.5 h-3.5 ${isLoggedIn ? 'text-[#22c55e]' : 'text-[#38bdf8]'}`} />
              <span>{lobbyCode ? `${lobbyCode} (${playerCount})` : 'Play / QR'}</span>
              {!vp.isShortLandscape && (
                <span className="hidden md:inline font-mono-tech text-[10px] text-[#94a3b8]">[G]</span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-handbook-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('handbook');
              }}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#facc15]" />
              <span className={vp.isShortLandscape ? 'inline' : 'hidden sm:inline'}>Handbook</span>
              {!vp.isShortLandscape && <span className="sm:hidden">Rules</span>}
              {!vp.isShortLandscape && (
                <span className="hidden md:inline font-mono-tech text-[10px] text-[#94a3b8]">[H]</span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-character-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('character');
              }}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserRound className="w-3.5 h-3.5 text-[#f472b6]" />
              <span>Chibi</span>
              {!vp.isShortLandscape && (
                <span className="hidden md:inline font-mono-tech text-[10px] text-[#94a3b8]">[U]</span>
              )}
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
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                canUseControlRoom
                  ? 'bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc]'
                  : 'bg-[#111927]/85 text-[#94a3b8] border border-[#1e293b]'
              }`}
            >
              {canUseControlRoom ? (
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[#64748b]" />
              )}
              <span className={vp.isShortLandscape ? 'inline' : 'hidden sm:inline'}>
                {vp.isShortLandscape ? 'Controls' : 'Control Room'}
              </span>
              {!vp.isShortLandscape && <span className="sm:hidden">Controls</span>}
              {!vp.isShortLandscape && (
                <span className="hidden md:inline font-mono-tech text-[10px] text-[#94a3b8]">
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
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                canUseControlRoom
                  ? 'bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc]'
                  : 'bg-[#111927]/85 text-[#94a3b8] border border-[#1e293b]'
              }`}
            >
              {canUseControlRoom ? (
                <Cctv className="w-3.5 h-3.5 text-[#22c55e]" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[#64748b]" />
              )}
              <span className={vp.isShortLandscape ? 'inline' : 'hidden sm:inline'}>
                {vp.isShortLandscape ? 'CCTV (14)' : 'CCTV Cameras (14)'}
              </span>
              {!vp.isShortLandscape && <span className="sm:hidden">CCTV</span>}
              {!vp.isShortLandscape && (
                <span className="hidden md:inline font-mono-tech text-[10px] text-[#94a3b8]">
                  {canUseControlRoom ? '[C]' : '2F'}
                </span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPanel('blueprint');
              }}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-md bg-[#162236] hover:bg-[#1e3250] text-[#f8fafc] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MapIcon className="w-3.5 h-3.5 text-[#facc15]" />
              <span className={vp.isShortLandscape ? 'inline' : 'hidden sm:inline'}>
                {vp.isShortLandscape ? 'Map' : 'Blueprint Map'}
              </span>
              {!vp.isShortLandscape && <span className="sm:hidden">Map</span>}
              {!vp.isShortLandscape && (
                <span className="hidden md:inline font-mono-tech text-[10px] text-[#94a3b8]">[M]</span>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

