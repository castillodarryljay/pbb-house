import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eye,
  Grid2x2,
  Lightbulb,
  Maximize2,
  Navigation,
  RotateCcw,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CCTV_CAMERAS } from '../engine/houseLayout';
import type { CctvUiState, HouseSystemsState, RoomId } from '../engine/types';

interface CctvConsoleOverlayProps {
  cctv: CctvUiState;
  systems: HouseSystemsState;
  onUpdateCctv: (updater: (prev: CctvUiState) => CctvUiState) => void;
  onToggleRoomLight: (roomId: RoomId) => void;
  onTeleportToRoom: (roomId: RoomId) => void;
  onOpenControlRoom: () => void;
  onClose: () => void;
}

export const CctvConsoleOverlay: React.FC<CctvConsoleOverlayProps> = ({
  cctv,
  systems,
  onUpdateCctv,
  onToggleRoomLight,
  onTeleportToRoom,
  onOpenControlRoom,
  onClose,
}) => {
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('en-GB', { hour12: false }),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString('en-GB', { hour12: false }));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeCam =
    CCTV_CAMERAS.find((c) => c.id === cctv.activeCameraId) ?? CCTV_CAMERAS[0];
  const activeRoomLit = systems.masterPower && systems.lights[activeCam.roomId]?.on;

  const pan = (delta: number) =>
    onUpdateCctv((prev) => ({
      ...prev,
      panOffset: Math.max(-1, Math.min(1, Number((prev.panOffset + delta).toFixed(2)))),
    }));

  const tilt = (delta: number) =>
    onUpdateCctv((prev) => ({
      ...prev,
      tiltOffset: Math.max(-1, Math.min(1, Number((prev.tiltOffset + delta).toFixed(2)))),
    }));

  const adjustZoom = (delta: number) =>
    onUpdateCctv((prev) => ({
      ...prev,
      zoom: Math.max(1.0, Math.min(2.6, Number((prev.zoom + delta).toFixed(1)))),
    }));

  const selectCamera = (camId: string) => {
    onUpdateCctv((prev) => ({
      ...prev,
      activeCameraId: camId,
      layout: 'single',
      panOffset: 0,
      tiltOffset: 0,
      zoom: 1.0,
    }));
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Live CCTV Surveillance Console"
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between"
    >
      {/* Subtle CCTV optical scanlines & IR green tint when Night Vision is ON */}
      {cctv.scanlines && (
        <div className="fixed inset-0 cctv-scanlines pointer-events-none opacity-22" />
      )}
      {cctv.nightVision && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{ backgroundColor: 'rgba(16, 185, 129, 0.14)' }}
        />
      )}

      {/* Quad 2x2 Divider Grid & Clickable Labels */}
      {cctv.layout === 'quad' && (
        <div className="fixed inset-0 pointer-events-none grid grid-cols-2 grid-rows-2">
          {cctv.quadCameraIds.map((qid) => {
            const cam = CCTV_CAMERAS.find((c) => c.id === qid) ?? CCTV_CAMERAS[0];
            return (
              <div
                key={qid}
                className="relative border border-[#38bdf8]/40 pointer-events-auto cursor-pointer group"
                onClick={() => selectCamera(cam.id)}
              >
                <div className="absolute top-16 left-3 px-2.5 py-1 rounded bg-[#090f18]/88 border border-[#334155] text-[11px] font-mono-tech text-[#f8fafc] group-hover:border-[#38bdf8]">
                  {cam.code} · {cam.name}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Top Broadcast Monitor Bar */}
      <div
        className="relative z-10 flex items-center justify-between gap-2.5 py-2 sm:py-3 bg-[#0a0f18]/92 border-b border-[#253247] pointer-events-auto overflow-x-auto house-scroll"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.875rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.875rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
          <img
            src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
            alt="PBB House"
            className="w-6 h-5 object-contain shrink-0"
          />
          <div className="font-mono-tech text-xs font-semibold text-[#ef4444]">REC</div>
          <div className="h-4 w-px bg-[#334155]" />
          <div
            data-testid="cctv-active-label"
            className="text-xs sm:text-sm font-display font-semibold text-[#f8fafc] whitespace-nowrap"
          >
            {cctv.layout === 'quad'
              ? 'PBB QUAD MATRIX — 4 LIVE FEEDS'
              : `${activeCam.code} · ${activeCam.name}`}
          </div>
          <div className="hidden lg:block text-xs font-mono-tech text-[#94a3b8] whitespace-nowrap">
            {clockText} · {cctv.nightVision ? 'IR NIGHT' : 'COLOR HD'} ·{' '}
            {cctv.zoom.toFixed(1)}x
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onUpdateCctv((prev) => ({
                ...prev,
                layout: prev.layout === 'single' ? 'quad' : 'single',
              }))
            }
            className={`px-2.5 sm:px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              cctv.layout === 'quad'
                ? 'bg-[#38bdf8] text-[#08101c]'
                : 'bg-[#162235] text-[#e2e8f0] border border-[#334155] hover:border-[#38bdf8]'
            }`}
          >
            {cctv.layout === 'quad' ? (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Single</span>
              </>
            ) : (
              <>
                <Grid2x2 className="w-3.5 h-3.5" />
                <span>Quad 2×2</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateCctv((prev) => ({ ...prev, nightVision: !prev.nightVision }))
            }
            className={`px-2.5 sm:px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              cctv.nightVision
                ? 'bg-[#10b981] text-[#051a12]'
                : 'bg-[#162235] text-[#e2e8f0] border border-[#334155] hover:border-[#10b981]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>IR</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleRoomLight(activeCam.roomId)}
            className={`px-2.5 sm:px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeRoomLit
                ? 'bg-[#facc15] text-[#0b0e13]'
                : 'bg-[#162235] text-[#e2e8f0] border border-[#334155]'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Light {activeRoomLit ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenControlRoom}
            className="px-2.5 sm:px-3 py-1.5 rounded bg-[#162235] border border-[#334155] hover:border-[#38bdf8] text-xs font-medium text-[#e2e8f0] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span className="hidden sm:inline">Control Room</span>
            <span className="sm:hidden">Controls</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onTeleportToRoom(activeCam.roomId);
              onClose();
            }}
            className="hidden md:flex px-3 py-1.5 rounded bg-[#162235] border border-[#334155] hover:border-[#38bdf8] text-xs font-medium text-[#e2e8f0] items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>Go to Room</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit CCTV View"
            className="px-2.5 sm:px-3 py-1.5 rounded bg-[#7f1d1d] hover:bg-[#991b1b] text-xs font-semibold text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Bottom Camera Switcher Rail + PTZ Controls */}
      <div
        className="relative z-10 bg-[#0a0f18]/94 border-t border-[#253247] py-2 sm:py-3 pointer-events-auto"
        style={{
          paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-3">
          {/* All 14 Cameras Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto house-scroll pb-1 lg:pb-0">
            {CCTV_CAMERAS.map((cam) => {
              const isSelected = cctv.layout === 'single' && cctv.activeCameraId === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => selectCamera(cam.id)}
                  className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded border text-left transition-colors cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[#173252] border-[#38bdf8] text-white'
                      : 'bg-[#111927] border-[#243247] text-[#cbd5e1] hover:border-[#475569] hover:text-white'
                  }`}
                >
                  <div className="text-[10px] font-mono-tech text-[#38bdf8] leading-none">
                    {cam.code}
                  </div>
                  <div className="text-[11px] sm:text-xs font-medium whitespace-nowrap mt-0.5">
                    {cam.name}
                  </div>
                </button>
              );
            })}
          </div>

          {/* PTZ Pan/Tilt/Zoom Controls */}
          {cctv.layout === 'single' && (
            <div className="flex items-center gap-1.5 shrink-0 border-t lg:border-t-0 lg:border-l border-[#243247] pt-1.5 lg:pt-0 lg:pl-3 overflow-x-auto">
              <span className="text-[11px] font-mono-tech text-[#94a3b8] mr-1">PTZ</span>
              <button
                type="button"
                aria-label="Pan camera left"
                onClick={() => pan(0.25)}
                className="w-8 h-8 rounded bg-[#142033] hover:bg-[#1e3250] border border-[#2d405e] flex items-center justify-center text-[#e2e8f0] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Tilt camera up"
                onClick={() => tilt(0.25)}
                className="w-8 h-8 rounded bg-[#142033] hover:bg-[#1e3250] border border-[#2d405e] flex items-center justify-center text-[#e2e8f0] cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Tilt camera down"
                onClick={() => tilt(-0.25)}
                className="w-8 h-8 rounded bg-[#142033] hover:bg-[#1e3250] border border-[#2d405e] flex items-center justify-center text-[#e2e8f0] cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Pan camera right"
                onClick={() => pan(-0.25)}
                className="w-8 h-8 rounded bg-[#142033] hover:bg-[#1e3250] border border-[#2d405e] flex items-center justify-center text-[#e2e8f0] cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom camera in"
                onClick={() => adjustZoom(0.3)}
                className="w-8 h-8 rounded bg-[#142033] hover:bg-[#1e3250] border border-[#2d405e] flex items-center justify-center text-[#e2e8f0] cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom camera out"
                onClick={() => adjustZoom(-0.3)}
                className="w-8 h-8 rounded bg-[#142033] hover:bg-[#1e3250] border border-[#2d405e] flex items-center justify-center text-[#e2e8f0] cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Reset camera PTZ"
                onClick={() =>
                  onUpdateCctv((prev) => ({
                    ...prev,
                    panOffset: 0,
                    tiltOffset: 0,
                    zoom: 1.0,
                  }))
                }
                className="w-8 h-8 rounded bg-[#142033] hover:bg-[#1e3250] border border-[#2d405e] flex items-center justify-center text-[#94a3b8] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
