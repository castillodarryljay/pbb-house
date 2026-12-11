import React from 'react';
import { ROOMS } from '../../engine/houseLayout';
import type { HouseSystemsState, PlayerTelemetry } from '../../engine/types';

export interface RadarMarker {
  id: string;
  x: number;
  z: number;
  kind: 'task' | 'medallion' | 'teammate' | 'frozen' | 'seeker';
}

interface TacticalMinimapProps {
  telemetry: PlayerTelemetry;
  systems: HouseSystemsState;
  showMinimap: boolean;
  radarMarkers: RadarMarker[];
  currentViolations: number;
  isNarrowPortrait: boolean;
  isShortLandscape: boolean;
  isCompactHud: boolean;
  viewportWidth: number;
  onOpenMap: () => void;
}

function getCompassLabel(yaw: number): string {
  const deg = (((-yaw * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export const TacticalMinimap: React.FC<TacticalMinimapProps> = ({
  telemetry,
  systems,
  showMinimap,
  radarMarkers,
  currentViolations,
  isNarrowPortrait,
  isShortLandscape,
  isCompactHud,
  viewportWidth,
  onOpenMap,
}) => {
  const minimapClass = isNarrowPortrait
    ? 'w-[48px] h-[64px] block'
    : isShortLandscape
      ? viewportWidth < 700
        ? 'w-[52px] h-[68px] block'
        : 'w-[60px] h-[80px] block'
      : isCompactHud
        ? 'w-[62px] h-[82px] block'
        : 'w-[72px] h-[96px] block';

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

  return (
    <div
      data-testid="hud-top-left"
      className="flex items-start gap-2 min-w-0 shrink pointer-events-auto"
    >
      {showMinimap && (
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenMap();
          }}
          aria-label="Open interactive blueprint floor plan"
          title="House Blueprint Map [M]"
          className="bg-[#070c16]/80 backdrop-blur-md border border-white/12 hover:border-[#38bdf8]/70 rounded-xl p-1 transition-colors cursor-pointer shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          <svg
            data-testid="hud-minimap-svg"
            viewBox="0 0 140 190"
            className={minimapClass}
            aria-hidden="true"
          >
            <rect width="140" height="190" fill="#060d1b" rx="6" />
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
                      fill={isCurrent ? '#38bdf8' : isLit ? '#163561' : '#0b172a'}
                      fillOpacity={isCurrent ? 0.5 : 0.72}
                      stroke={r.id === 'elevator' ? '#facc15' : '#60a5fa'}
                      strokeOpacity={isCurrent ? 0.95 : 0.3}
                      strokeWidth={isCurrent ? 1.5 : 0.7}
                    />
                  );
                })}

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

      {/* Clean, Minimal 2-Line Zone Header */}
      <div
        className={`bg-[#070c16]/76 backdrop-blur-md border border-white/12 rounded-xl min-w-0 shadow-[0_8px_24px_rgba(0,0,0,0.4)] ${
          isNarrowPortrait
            ? 'px-2.5 py-1.5 max-w-[132px]'
            : isShortLandscape
              ? 'px-3 py-1.5 max-w-[175px]'
              : 'px-3.5 py-2 max-w-[215px]'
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
      </div>
    </div>
  );
};
