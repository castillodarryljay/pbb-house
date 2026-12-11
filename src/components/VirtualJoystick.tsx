import React, { useCallback, useEffect, useRef, useState } from 'react';
import { computeJoystickVector } from '../engine/userSettings';

interface VirtualJoystickProps {
  /** Diameter of the joystick base in CSS pixels */
  diameter: number;
  onMove: (forward: number, right: number, sprinting: boolean) => void;
}

/**
 * Tactile 360° analog thumb joystick styled for real 3D mobile/tablet play:
 * pointer capture, smooth nonlinear curve, subtle directional ticks, and outer-rim sprint boost.
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ diameter, onMove }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean; sprinting: boolean }>({
    x: 0,
    y: 0,
    active: false,
    sprinting: false,
  });

  const maxRadius = Math.max(24, diameter * 0.36);
  const knobDiameter = Math.round(diameter * 0.42);

  const releaseStick = useCallback(() => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false, sprinting: false });
    onMove(0, 0, false);
  }, [onMove]);

  useEffect(() => {
    window.addEventListener('blur', releaseStick);
    return () => {
      window.removeEventListener('blur', releaseStick);
      onMove(0, 0, false);
    };
  }, [releaseStick, onMove]);

  const updateFromPoint = useCallback(
    (clientX: number, clientY: number) => {
      const dx = clientX - centerRef.current.x;
      const dy = clientY - centerRef.current.y;
      const vec = computeJoystickVector(dx, dy, maxRadius);
      setKnob({
        x: vec.knobX,
        y: vec.knobY,
        active: true,
        sprinting: vec.sprinting,
      });
      onMove(vec.forward, vec.right, vec.sprinting);
    },
    [maxRadius, onMove],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerIdRef.current = e.pointerId;
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer
    }
    updateFromPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateFromPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was already released
    }
    releaseStick();
  };

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label="Movement joystick"
      aria-valuetext={knob.active ? (knob.sprinting ? 'Sprinting' : 'Moving') : 'Centered'}
      data-testid="virtual-joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      className="relative rounded-full touch-none select-none flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing"
      style={{
        width: `${diameter}px`,
        height: `${diameter}px`,
        WebkitBackdropFilter: 'blur(12px)',
        backdropFilter: 'blur(12px)',
        background: knob.sprinting
          ? 'radial-gradient(circle, rgba(250,204,21,0.22) 0%, rgba(8,14,26,0.82) 72%)'
          : 'radial-gradient(circle, rgba(56,189,248,0.16) 0%, rgba(8,14,26,0.78) 72%)',
        border: knob.sprinting
          ? '2px solid rgba(250, 204, 21, 0.9)'
          : knob.active
            ? '2px solid rgba(56, 189, 248, 0.88)'
            : '1.5px solid rgba(255, 255, 255, 0.22)',
        boxShadow: knob.sprinting
          ? '0 0 22px rgba(250, 204, 21, 0.28), inset 0 0 14px rgba(0, 0, 0, 0.45)'
          : '0 8px 24px rgba(0, 0, 0, 0.42), inset 0 0 14px rgba(0, 0, 0, 0.45)',
      }}
    >
      {/* Inner sprint threshold ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none rounded-full border border-dashed border-white/15"
        style={{
          width: `${Math.round(diameter * 0.62)}px`,
          height: `${Math.round(diameter * 0.62)}px`,
        }}
      />

      {/* Crisp directional ticks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-2 h-0.5 rounded-full bg-[#38bdf8]/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-2 h-0.5 rounded-full bg-white/30"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-0.5 h-2 rounded-full bg-white/30"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-0.5 h-2 rounded-full bg-white/30"
      />

      {/* Movable Tactile Thumbstick Cap */}
      <div
        data-testid="virtual-joystick-knob"
        aria-hidden="true"
        className="pointer-events-none absolute rounded-full flex items-center justify-center transition-colors duration-100"
        style={{
          width: `${knobDiameter}px`,
          height: `${knobDiameter}px`,
          transform: `translate3d(${knob.x.toFixed(1)}px, ${knob.y.toFixed(1)}px, 0)`,
          background: knob.sprinting
            ? 'linear-gradient(145deg, #fde047 0%, #eab308 100%)'
            : knob.active
              ? 'linear-gradient(145deg, #38bdf8 0%, #0284c7 100%)'
              : 'linear-gradient(145deg, rgba(51,65,85,0.94) 0%, rgba(15,23,42,0.96) 100%)',
          border: knob.active ? '2px solid #ffffff' : '1.5px solid rgba(226, 232, 240, 0.55)',
          boxShadow: knob.sprinting
            ? '0 4px 16px rgba(250, 204, 21, 0.5)'
            : knob.active
              ? '0 4px 14px rgba(56, 189, 248, 0.45)'
              : '0 4px 12px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div
          className="rounded-full"
          style={{
            width: `${Math.round(knobDiameter * 0.34)}px`,
            height: `${Math.round(knobDiameter * 0.34)}px`,
            backgroundColor: knob.active ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.2)',
          }}
        />
      </div>
    </div>
  );
};
