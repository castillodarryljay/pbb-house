import React, { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  Eye,
  Pause,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import type { ActivePanel, HouseSystemsState, PlayerPose, PlayerTelemetry } from '../engine/types';
import { getJoystickBaseDiameter, type UserSettings } from '../engine/userSettings';
import { HudQuickMenu } from './hud/HudQuickMenu';
import { InteractPromptCard } from './hud/InteractPromptCard';
import { TacticalMinimap, type RadarMarker } from './hud/TacticalMinimap';
import { TouchControlsPad } from './hud/TouchControlsPad';

export type { RadarMarker };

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
  onlineFriendsCount?: number;
  pendingSocialCount?: number;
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
    onlineFriendsCount = 0,
    pendingSocialCount = 0,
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

    const hasActiveCustomPose =
      telemetry.pose !== 'none' && telemetry.pose !== 'interact';
    const hasActivePrompt = Boolean(telemetry.interactPrompt || telemetry.holdingPropLabel);

    const contextualCtas = (
      <>
        {(telemetry.posture !== 'standing' || hasActiveCustomPose) && (
          <button
            type="button"
            data-testid="hud-stand-up-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              if (telemetry.posture !== 'standing') onStandUp();
              else onClearPose();
            }}
            className="pointer-events-auto px-4 py-1.5 sm:py-2 rounded-lg bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] text-[#08101c] font-display font-bold text-xs sm:text-sm shadow-[0_8px_24px_rgba(250,204,21,0.3)] transition-transform active:scale-95 cursor-pointer whitespace-nowrap max-w-full truncate"
          >
            {telemetry.posture === 'lying' || telemetry.pose === 'lie_floor'
              ? 'Get Up'
              : 'Stand Up'}
            {telemetry.postureLabel && !vp.isNarrowPortrait ? ` · ${telemetry.postureLabel}` : ''}
            {vp.width >= 768 ? ' [Space]' : ''}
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
            className="pointer-events-auto px-4 py-2 rounded-lg bg-gradient-to-r from-[#38bdf8] to-[#0ea5e9] hover:from-[#7dd3fc] hover:to-[#38bdf8] text-[#08101c] font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-[0_8px_24px_rgba(56,189,248,0.35)] transition-transform active:scale-95 cursor-pointer whitespace-nowrap max-w-full truncate"
          >
            <ArrowUpDown className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {vp.isNarrowPortrait ? 'Select Floor (1F / 2F)' : 'Select Floor · 1F / 2F'}
            </span>
          </button>
        )}
      </>
    );

    const quickMenu = (
      <HudQuickMenu
        telemetry={telemetry}
        canUseControlRoom={canUseControlRoom}
        isLoggedIn={isLoggedIn}
        lobbyCode={lobbyCode}
        playerCount={playerCount}
        onlineFriendsCount={onlineFriendsCount}
        pendingSocialCount={pendingSocialCount}
        poseTrayOpen={poseTrayOpen}
        isCompactHud={isCompactHud}
        onTogglePoseTray={onTogglePoseTray}
        onToggleCrouch={onToggleCrouch}
        onSelectPose={onSelectPose}
        onClearPose={onClearPose}
        onOpenPanel={onOpenPanel}
      />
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
        {/* ZONE 1: Clean Corner Header (Minimap Left, Minimal 3-Button Cluster Right) */}
        <div className="w-full flex items-start justify-between gap-2 shrink-0">
          <TacticalMinimap
            telemetry={telemetry}
            systems={systems}
            showMinimap={settings.showMinimap}
            radarMarkers={radarMarkers}
            currentViolations={currentViolations}
            isNarrowPortrait={vp.isNarrowPortrait}
            isShortLandscape={vp.isShortLandscape}
            isCompactHud={isCompactHud}
            viewportWidth={vp.width}
            onOpenMap={() => onOpenPanel('blueprint')}
          />

          {/* Top-Right Compact 3-Control Cluster (Camera · Audio · Pause) */}
          <div
            data-testid="hud-top-right"
            className="flex items-center gap-1 p-1 rounded-xl bg-[#070c16]/78 backdrop-blur-md border border-white/12 shadow-[0_8px_24px_rgba(0,0,0,0.4)] shrink-0 pointer-events-auto"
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
              className={`h-8 sm:h-9 px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-display font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                telemetry.cameraMode === 'third_person'
                  ? 'bg-[#0ea5e9]/22 text-[#e0f2fe]'
                  : 'bg-[#facc15]/20 text-[#fef08a]'
              }`}
            >
              {telemetry.cameraMode === 'third_person' ? (
                <Camera className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
              )}
              {!vp.isNarrowPortrait && (
                <span>{telemetry.cameraMode === 'third_person' ? 'Chase' : 'POV'}</span>
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAudio();
              }}
              aria-label={systems.ambientAudio ? 'Mute audio' : 'Unmute audio'}
              title={systems.ambientAudio ? 'Mute audio' : 'Unmute audio'}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg hover:bg-white/10 text-[#cbd5e1] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {systems.ambientAudio ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#f87171]" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause Game"
              title="Pause Menu [Esc]"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg hover:bg-white/10 text-[#f8fafc] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CENTER RETICLE (Exact Center of 3D Viewport) */}
        {settings.showReticle && (
          <div
            data-testid="hud-center-reticle"
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          >
            <div
              className={`rounded-full transition-all duration-150 ${
                hasActivePrompt
                  ? 'w-2.5 h-2.5 bg-[#facc15] ring-2 ring-[#facc15]/45 shadow-[0_0_10px_#facc15]'
                  : 'w-1.5 h-1.5 bg-white/80 ring-1 ring-black/50'
              }`}
            />
          </div>
        )}

        {/* ZONE 2: Bottom HUD (Clean Toasts, Context Prompts, 4-Button Dock, Touch Controls) */}
        <div className="w-full flex flex-col items-center gap-2 shrink-0">
          {/* Non-overlapping Bottom-Center Status & Toast Strip */}
          {(!isOnline || toastMessage) && (
            <div className="flex flex-col items-center gap-1 max-w-[92vw]">
              {!isOnline && (
                <div
                  role="status"
                  data-testid="offline-indicator"
                  className="px-3 py-1 rounded-lg bg-[#451a03]/88 backdrop-blur-sm border border-[#f59e0b]/60 text-[11px] font-medium text-[#fef3c7] flex items-center gap-1.5 shadow-lg max-w-full truncate"
                >
                  <WifiOff className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
                  <span className="truncate">Offline · Solo modes &amp; local cache active</span>
                </div>
              )}
              {toastMessage && (
                <div
                  role="status"
                  data-testid="hud-toast"
                  className="game-panel-enter px-3.5 py-1.5 rounded-lg bg-[#070c16]/88 backdrop-blur-md border border-[#38bdf8]/50 text-xs text-[#f8fafc] font-medium shadow-lg max-w-full truncate"
                >
                  {toastMessage}
                </div>
              )}
            </div>
          )}

          {/* Centered Interaction Prompt + Stand Up / Elevator CTAs */}
          <div className="flex flex-col items-center gap-1.5 max-w-full">
            <InteractPromptCard
              telemetry={telemetry}
              showTouchControls={showTouchControls}
              onInteractClick={onInteractClick}
            />
            {contextualCtas}
          </div>

          {/* Bottom Control Row */}
          {showTouchControls ? (
            vp.useStackedBottom ? (
              <div className="w-full flex flex-col gap-2">
                <div className="w-full flex items-end justify-between px-1">
                  <TouchControlsPad
                    telemetry={telemetry}
                    joystickDiameter={joystickDiameter}
                    isShortLandscape={vp.isShortLandscape}
                    leftHanded={settings.leftHandedControls}
                    onVirtualMove={onVirtualMove}
                    onToggleCrouch={onToggleCrouch}
                    onInteractClick={onInteractClick}
                    onJump={onJump}
                  />
                </div>
                <div className="w-full flex justify-center">{quickMenu}</div>
              </div>
            ) : (
              <div className="w-full flex items-end justify-between gap-2 px-1">
                <TouchControlsPad
                  telemetry={telemetry}
                  joystickDiameter={joystickDiameter}
                  isShortLandscape={vp.isShortLandscape}
                  leftHanded={settings.leftHandedControls}
                  onVirtualMove={onVirtualMove}
                  onToggleCrouch={onToggleCrouch}
                  onInteractClick={onInteractClick}
                  onJump={onJump}
                />
                {/* Center dock rendered cleanly via fixed-bottom alignment in landscape */}
                <div className="fixed left-1/2 -translate-x-1/2 bottom-2 z-20 max-w-[48vw]">
                  {quickMenu}
                </div>
              </div>
            )
          ) : (
            <div className="w-full flex justify-center pb-0.5">{quickMenu}</div>
          )}
        </div>
      </div>
    );
  },
);
