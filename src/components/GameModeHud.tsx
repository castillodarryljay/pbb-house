import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Lock,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  GAME_MODES,
  HOUSE_TASKS,
  type GameModeId,
  type LobbyPlayerRecord,
  type LobbyRecord,
  type SabotageKind,
} from '../engine/gameModes';

export interface SoloChallengeState {
  mode: GameModeId;
  status: 'playing' | 'ended';
  assignedTaskIds: string[];
  completedTaskIds: string[];
  endsAtMs: number;
  outcomeText: string;
}

interface GameModeHudProps {
  lobby: LobbyRecord | null;
  localPlayer: LobbyPlayerRecord | null;
  soloChallenge: SoloChallengeState | null;
  onTriggerSabotage: (kind: SabotageKind) => void;
  onStopSoloChallenge: () => void;
  onRestartSoloChallenge: () => void;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const GameModeHud: React.FC<GameModeHudProps> = ({
  lobby,
  localPlayer,
  soloChallenge,
  onTriggerSabotage,
  onStopSoloChallenge,
  onRestartSoloChallenge,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tasksOpen, setTasksOpen] = useState(true);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const isMultiActive =
    Boolean(lobby && lobby.status !== 'waiting' && localPlayer) &&
    (lobby!.mode !== 'free_roam' || lobby!.status === 'playing');

  if (!isMultiActive && !soloChallenge) {
    return null;
  }

  const activeMode: GameModeId = isMultiActive ? lobby!.mode : soloChallenge!.mode;
  const meta = GAME_MODES[activeMode];
  const assignedIds = isMultiActive
    ? localPlayer?.assignedTaskIds ?? []
    : soloChallenge!.assignedTaskIds;
  const completedIds = isMultiActive
    ? localPlayer?.completedTaskIds ?? []
    : soloChallenge!.completedTaskIds;

  const targetEndsAt = isMultiActive
    ? lobby!.status === 'countdown'
      ? lobby!.countdownEndsAtMs
      : lobby!.phaseEndsAtMs
    : soloChallenge!.endsAtMs;
  const remainingMs = targetEndsAt > 0 ? Math.max(0, targetEndsAt - nowMs) : 0;

  const totalGoal = isMultiActive ? lobby!.totalTasksGoal : assignedIds.length;
  const totalDone = isMultiActive ? lobby!.tasksCompletedCount : completedIds.length;
  const progressPct = totalGoal > 0 ? Math.min(100, Math.round((totalDone / totalGoal) * 100)) : 0;

  const isCountdown = isMultiActive && lobby!.status === 'countdown';
  const sabotageActive = isMultiActive && lobby!.sabotage !== 'none' && lobby!.sabotageEndsAtMs > nowMs;
  const isImpostor = Boolean(isMultiActive && localPlayer?.role === 'impostor' && localPlayer.alive);
  const roleLabel = isMultiActive
    ? localPlayer?.role === 'impostor'
      ? 'SECRET IMPOSTOR'
      : localPlayer?.role === 'seeker'
        ? 'SEEKER'
        : localPlayer?.role === 'hider'
          ? 'HIDER'
          : 'HOUSEMATE'
    : 'CHALLENGER';

  const roleColor =
    roleLabel === 'SECRET IMPOSTOR'
      ? 'bg-[#45141b] text-[#fca5a5] border-[#ef4444]'
      : roleLabel === 'SEEKER'
        ? 'bg-[#422006] text-[#fde047] border-[#facc15]'
        : 'bg-[#0f2947] text-[#bae6fd] border-[#38bdf8]';

  const assignedTasks = HOUSE_TASKS.filter((t) => assignedIds.includes(t.id));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top-Center Match Status Strip */}
      <div
        className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-auto max-w-[92vw]"
        style={{
          top: 'max(0.625rem, env(safe-area-inset-top))',
        }}
      >
        <div className="px-3 py-1.5 rounded-md bg-[#0c121d]/92 border border-[#334155]/90 flex flex-wrap items-center justify-center gap-2 sm:gap-3 shadow-lg">
          <span className="text-[11px] font-display font-semibold text-[#f8fafc] whitespace-nowrap">
            {meta.name}
          </span>

          <span className={`px-2 py-0.5 rounded border text-[10px] font-mono-tech font-bold ${roleColor}`}>
            {roleLabel}
          </span>

          {targetEndsAt > 0 && (
            <span
              className={`font-mono-tech tabular-nums text-xs font-bold flex items-center gap-1 ${
                isCountdown || remainingMs < 20000 ? 'text-[#facc15]' : 'text-[#38bdf8]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {isCountdown ? `Start in ${Math.ceil(remainingMs / 1000)}s` : formatClock(remainingMs)}
            </span>
          )}

          {totalGoal > 0 && (
            <div className="flex items-center gap-1.5">
              <div className="w-20 sm:w-24 h-2 rounded-full bg-[#1e293b] overflow-hidden border border-[#334155]">
                <div
                  className="h-full bg-[#22c55e] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono-tech tabular-nums text-[#4ade80]">
                {totalDone}/{totalGoal}
              </span>
            </div>
          )}

          {isMultiActive && localPlayer && (!localPlayer.alive || localPlayer.caught) && (
            <span className="px-2 py-0.5 rounded bg-[#45141b] border border-[#ef4444] text-[10px] font-mono-tech text-[#fecaca]">
              {localPlayer.caught ? 'TAGGED' : 'ELIMINATED'}
            </span>
          )}

          {soloChallenge && (
            <button
              type="button"
              onClick={onStopSoloChallenge}
              aria-label="Quit Solo Challenge"
              className="text-[10px] font-mono-tech text-[#fca5a5] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
          )}
        </div>

        {/* Sabotage Warning Pill */}
        {sabotageActive && (
          <div className="px-3 py-1 rounded bg-[#7f1d1d]/95 border border-[#ef4444] text-[11px] font-semibold text-[#fee2e2] flex items-center gap-1.5 animate-pulse">
            <AlertTriangle className="w-3.5 h-3.5 text-[#facc15]" />
            <span>
              {lobby!.sabotage === 'lights_out'
                ? 'LIGHTS OUT SABOTAGE — Take Elevator to 2F Control Room to restore!'
                : 'HOUSE LOCKDOWN — All doors sealed! Override in 2F Control Room!'}
            </span>
          </div>
        )}

        {/* Solo Challenge Completion Banner */}
        {soloChallenge?.status === 'ended' && (
          <div className="p-3 rounded-md bg-[#0f172a]/96 border border-[#facc15] text-center space-y-2 shadow-xl">
            <div className="text-xs font-semibold text-[#f8fafc]">{soloChallenge.outcomeText}</div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onRestartSoloChallenge}
                className="px-3 py-1 rounded bg-[#22c55e] text-[#05140b] text-xs font-semibold cursor-pointer"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onStopSoloChallenge}
                className="px-3 py-1 rounded bg-[#1e293b] text-[#e2e8f0] text-xs font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Kuya Announcement Line */}
        {isMultiActive && lobby?.announcement && !sabotageActive && (
          <div className="hidden sm:block px-3 py-1 rounded bg-[#0c121d]/85 border border-[#1e293b] text-[11px] text-[#cbd5e1] max-w-md truncate">
            <span className="text-[#facc15] font-mono-tech mr-1.5">KUYA:</span>
            {lobby.announcement}
          </div>
        )}
      </div>

      {/* Right-Side Compact Task List + Impostor Controls */}
      {(assignedTasks.length > 0 || isImpostor) && (
        <div
          className="absolute flex flex-col items-end gap-2 pointer-events-auto max-w-[230px]"
          style={{
            top: 'max(4.25rem, calc(env(safe-area-inset-top) + 3.4rem))',
            right: 'max(0.625rem, env(safe-area-inset-right))',
          }}
        >
          {assignedTasks.length > 0 && (
            <div className="w-full rounded-md bg-[#0c121d]/90 border border-[#334155]/90 overflow-hidden shadow-lg">
              <button
                type="button"
                onClick={() => setTasksOpen((v) => !v)}
                className="w-full px-3 py-1.5 bg-[#111a2b] border-b border-[#1f2b3d] flex items-center justify-between text-[11px] font-mono-tech text-[#facc15] cursor-pointer"
              >
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Weekly Tasks
                </span>
                <span>
                  {completedIds.length}/{assignedTasks.length}
                </span>
              </button>
              {tasksOpen && (
                <div className="p-2 space-y-1.5 max-h-44 overflow-y-auto house-scroll">
                  {assignedTasks.map((t) => {
                    const done = completedIds.includes(t.id);
                    return (
                      <div
                        key={t.id}
                        className={`text-[11px] leading-tight flex items-start gap-1.5 ${
                          done ? 'text-[#64748b] line-through' : 'text-[#e2e8f0]'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#22c55e] shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-[#38bdf8] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-medium">{t.title}</div>
                          <div className="text-[10px] text-[#94a3b8] font-mono-tech">{t.roomName}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {isImpostor && lobby?.status === 'playing' && (
            <div className="w-full rounded-md bg-[#1f0e13]/94 border border-[#ef4444]/70 p-2 space-y-1.5 shadow-lg">
              <div className="text-[10px] font-mono-tech uppercase text-[#fca5a5] flex items-center gap-1">
                <ShieldAlert className="w-3 h-3" /> Impostor Sabotage
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={sabotageActive}
                  onClick={() => onTriggerSabotage('lights_out')}
                  className="px-2 py-1.5 rounded bg-[#45141b] hover:bg-[#691c27] disabled:opacity-45 border border-[#ef4444]/60 text-[11px] font-semibold text-[#fee2e2] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Flame className="w-3 h-3 text-[#facc15]" />
                  <span>Lights</span>
                </button>
                <button
                  type="button"
                  disabled={sabotageActive}
                  onClick={() => onTriggerSabotage('lockdown')}
                  className="px-2 py-1.5 rounded bg-[#45141b] hover:bg-[#691c27] disabled:opacity-45 border border-[#ef4444]/60 text-[11px] font-semibold text-[#fee2e2] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Lock className="w-3 h-3 text-[#fca5a5]" />
                  <span>Lockdown</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
