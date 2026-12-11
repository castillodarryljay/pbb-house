import React from 'react';
import { ArrowUp } from 'lucide-react';
import type { PlayerTelemetry } from '../../engine/types';
import { VirtualJoystick } from '../VirtualJoystick';
import { getPromptStyle, renderPromptIcon } from './InteractPromptCard';

interface TouchControlsPadProps {
  telemetry: PlayerTelemetry;
  joystickDiameter: number;
  isShortLandscape: boolean;
  leftHanded: boolean;
  onVirtualMove: (forward: number, right: number, sprinting: boolean) => void;
  onToggleCrouch: () => void;
  onInteractClick: () => void;
  onJump: () => void;
}

export const TouchControlsPad: React.FC<TouchControlsPadProps> = ({
  telemetry,
  joystickDiameter,
  isShortLandscape,
  leftHanded,
  onVirtualMove,
  onToggleCrouch,
  onInteractClick,
  onJump,
}) => {
  const promptStyle = getPromptStyle(telemetry.interactPrompt);
  const hasActivePrompt = Boolean(telemetry.interactPrompt || telemetry.holdingPropLabel);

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
            isShortLandscape ? 'h-10 px-3' : 'h-11 px-3.5'
          } rounded-full border backdrop-blur-sm text-[11px] font-display font-bold tracking-wide uppercase flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer ${
            telemetry.crouching
              ? 'bg-[#facc15] border-[#fef08a] text-[#08101c]'
              : 'bg-[#080d18]/80 border-white/18 text-[#e2e8f0]'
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
            isShortLandscape ? 'min-w-[68px] h-11 px-3' : 'min-w-[78px] h-12 px-3.5'
          } rounded-full border backdrop-blur-sm font-display font-bold text-xs tracking-wide uppercase flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-95 cursor-pointer ${
            hasActivePrompt
              ? promptStyle.btnClass
              : 'bg-[#080d18]/80 border-white/18 text-[#cbd5e1]'
          }`}
        >
          {renderPromptIcon(promptStyle.icon)}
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
          isShortLandscape ? 'w-[126px] h-11' : 'w-[144px] h-12'
        } rounded-full border backdrop-blur-sm font-display font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-95 cursor-pointer ${
          telemetry.posture !== 'standing'
            ? 'bg-gradient-to-r from-[#facc15] to-[#f59e0b] border-[#fef08a] text-[#08101c]'
            : 'bg-[#0b1526]/82 border-[#38bdf8]/50 active:bg-[#1e3a5f] text-[#f8fafc]'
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

  return (
    <>
      {leftHanded ? actionButtons : joystickControl}
      {leftHanded ? joystickControl : actionButtons}
    </>
  );
};
