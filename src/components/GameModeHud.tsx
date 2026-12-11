import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Heart,
  Lock,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Swords,
  XCircle,
} from 'lucide-react';
import {
  GAME_MODES,
  HOUSE_TASKS,
  getKuyaLightState,
  type GameModeId,
  type KuyaLightPhase,
  type LobbyEventRecord,
  type LobbyPlayerRecord,
  type LobbyRecord,
  type SabotageKind,
} from '../engine/gameModes';

export interface SoloChallengeState {
  mode: GameModeId;
  status: 'playing' | 'ended';
  assignedTaskIds: string[];
  completedTaskIds: string[];
  startedAtMs: number;
  endsAtMs: number;
  strikes: number;
  outcomeText: string;
}

interface GameModeHudProps {
  lobby: LobbyRecord | null;
  players?: LobbyPlayerRecord[];
  events?: LobbyEventRecord[];
  localPlayer: LobbyPlayerRecord | null;
  soloChallenge: SoloChallengeState | null;
  onTriggerSabotage: (kind: SabotageKind) => void;
  onStopSoloChallenge: () => void;
  onRestartSoloChallenge: () => void;
  onOpenModesMenu: () => void;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const GameModeHud: React.FC<GameModeHudProps> = ({
  lobby,
  players = [],
  events = [],
  localPlayer,
  soloChallenge,
  onTriggerSabotage,
  onStopSoloChallenge,
  onRestartSoloChallenge,
  onOpenModesMenu,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isCompactScreen, setIsCompactScreen] = useState(
    () => window.innerWidth < 860 || window.innerHeight < 520,
  );
  const [tasksOpen, setTasksOpen] = useState(
    () => window.innerWidth >= 860 && window.innerHeight >= 520,
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onResize = () => {
      setIsCompactScreen(window.innerWidth < 860 || window.innerHeight < 520);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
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

  const isIndividualRace = activeMode === 'golden_medallion' || activeMode === 'kuya_says';
  const totalGoal = isMultiActive
    ? isIndividualRace
      ? assignedIds.length || lobby!.totalTasksGoal
      : lobby!.totalTasksGoal
    : assignedIds.length;
  const totalDone = isMultiActive
    ? isIndividualRace
      ? completedIds.length
      : lobby!.tasksCompletedCount
    : completedIds.length;
  const progressPct = totalGoal > 0 ? Math.min(100, Math.round((totalDone / totalGoal) * 100)) : 0;

  const isCountdown = isMultiActive && lobby!.status === 'countdown';
  const isPlaying = isMultiActive ? lobby!.status === 'playing' : soloChallenge?.status === 'playing';
  const sabotageActive =
    isMultiActive && lobby!.sabotage !== 'none' && lobby!.sabotageEndsAtMs > nowMs;
  const isImpostor = Boolean(isMultiActive && localPlayer?.role === 'impostor' && localPlayer.alive);
  const impostorCooldownSec = isImpostor
    ? Math.max(0, Math.ceil((18000 - (nowMs - (localPlayer?.lastKillAtMs || 0))) / 1000))
    : 0;

  const isSeekerVeiled =
    isCountdown &&
    (activeMode === 'hide_and_seek' || activeMode === 'freeze_tag') &&
    localPlayer?.role === 'seeker';
  const isFrozenRunner =
    isMultiActive &&
    isPlaying &&
    activeMode === 'freeze_tag' &&
    Boolean(localPlayer?.caught) &&
    Boolean(localPlayer?.alive);

  // Kuya Says live traffic-light state
  let kuyaLightPhase: KuyaLightPhase | null = null;
  let kuyaLightRemSec = 0;
  if (activeMode === 'kuya_says' && isPlaying) {
    const seedMs = isMultiActive
      ? Math.max(0, lobby!.phaseEndsAtMs - meta.durationSeconds * 1000)
      : soloChallenge!.startedAtMs;
    const state = getKuyaLightState(nowMs, seedMs);
    kuyaLightPhase = state.phase;
    kuyaLightRemSec = Math.max(0.1, state.phaseRemainingMs / 1000);
  }
  const kuyaStrikes = isMultiActive
    ? localPlayer?.violations ?? 0
    : soloChallenge?.strikes ?? 0;

  // Hide & Seek / Freeze Tag live survivor count
  const runners = players.filter((p) => p.role === 'hider');
  const activeRunners = runners.filter((p) => p.alive && !p.caught).length;

  const roleLabel = isMultiActive
    ? localPlayer?.role === 'impostor'
      ? 'IMPOSTOR'
      : localPlayer?.role === 'seeker'
        ? activeMode === 'freeze_tag'
          ? 'IT · SEEKER'
          : 'SEEKER'
        : localPlayer?.role === 'hider'
          ? activeMode === 'freeze_tag'
            ? localPlayer.caught
              ? 'FROZEN'
              : 'RUNNER'
            : 'HIDER'
          : 'HOUSEMATE'
    : activeMode === 'golden_medallion'
      ? 'SOLO HUNT'
      : activeMode === 'kuya_says'
        ? 'SOLO KUYA SAYS'
        : 'SOLO RUSH';

  const roleTextColor =
    roleLabel === 'IMPOSTOR'
      ? 'text-[#f87171]'
      : roleLabel.includes('SEEKER')
        ? 'text-[#facc15]'
        : roleLabel === 'FROZEN'
          ? 'text-[#22d3ee]'
          : 'text-[#38bdf8]';

  const assignedTasks = HOUSE_TASKS.filter((t) => assignedIds.includes(t.id));
  const recentFeed = isMultiActive ? events.slice(-3) : [];

  const matchTopOffset =
    window.innerWidth < 760
      ? 'max(5.15rem, calc(env(safe-area-inset-top) + 4.7rem))'
      : 'max(0.5rem, env(safe-area-inset-top))';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Subtle Full-Screen Feedback Vignettes (Red Light / Frozen / Sabotage) */}
      {kuyaLightPhase === 'red' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            boxShadow: 'inset 0 0 85px rgba(239, 68, 68, 0.55)',
            border: '3px solid rgba(239, 68, 68, 0.72)',
          }}
        />
      )}
      {isFrozenRunner && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(34, 211, 238, 0.48)',
            border: '3px solid rgba(34, 211, 238, 0.65)',
          }}
        />
      )}

      {/* Seeker Fair Countdown Blindfold Veil (Hide & Seek / Freeze Tag) */}
      {isSeekerVeiled && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-6 bg-[#050a14]/92 backdrop-blur-md pointer-events-none">
          <div className="max-w-md text-center space-y-3">
            <div className="text-xs font-mono-tech uppercase tracking-[0.26em] text-[#facc15]">
              {activeMode === 'freeze_tag' ? 'PBB Freeze Tag · Countdown' : 'PBB Hide & Seek · Countdown'}
            </div>
            <div className="font-display font-extrabold text-6xl sm:text-7xl tabular-nums text-white drop-shadow-[0_0_24px_rgba(250,204,21,0.45)]">
              {Math.max(1, Math.ceil(remainingMs / 1000))}
            </div>
            <div className="font-display font-bold text-lg sm:text-xl text-[#fde047]">
              You Are the Seeker
            </div>
            <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
              {activeMode === 'freeze_tag'
                ? 'Runners are scattering across Bahay ni Kuya. Freeze every Runner simultaneously to win!'
                : 'Hiders are choosing their hiding spots across Bahay ni Kuya. Hunt them down when the timer hits zero!'}
            </p>
          </div>
        </div>
      )}

      {/* Top-Center Broadcast Scoreboard */}
      <div
        className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-auto max-w-[min(94vw,460px)]"
        style={{ top: matchTopOffset }}
      >
        <div
          className="px-3.5 py-1.5 rounded-xl bg-[#080e1a]/82 backdrop-blur-md border border-white/15 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
          style={{ borderTop: `2px solid ${meta.accentHex}` }}
        >
          <span className="text-xs font-display font-bold text-[#f8fafc] whitespace-nowrap">
            {meta.shortName}
          </span>

          <span className="text-white/25" aria-hidden="true">
            ·
          </span>

          <span className={`text-[11px] font-mono-tech font-bold tracking-wider whitespace-nowrap ${roleTextColor}`}>
            {roleLabel}
          </span>

          {targetEndsAt > 0 && (
            <>
              <span className="text-white/25" aria-hidden="true">
                ·
              </span>
              <span
                className={`font-mono-tech tabular-nums text-xs sm:text-sm font-bold flex items-center gap-1 whitespace-nowrap ${
                  isCountdown || remainingMs < 15000 ? 'text-[#facc15]' : 'text-[#f8fafc]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-[#38bdf8]" />
                {isCountdown ? `GO IN ${Math.ceil(remainingMs / 1000)}s` : formatClock(remainingMs)}
              </span>
            </>
          )}

          {(activeMode === 'hide_and_seek' || activeMode === 'freeze_tag') &&
            isMultiActive &&
            runners.length > 0 && (
              <>
                <span className="text-white/25" aria-hidden="true">
                  ·
                </span>
                <span className="text-[11px] font-mono-tech tabular-nums text-[#4ade80] whitespace-nowrap">
                  {activeRunners}/{runners.length}{' '}
                  {activeMode === 'freeze_tag' ? 'Free' : 'Hidden'}
                </span>
              </>
            )}

          {totalGoal > 0 && (
            <div className="flex items-center gap-1.5">
              <div className="w-16 sm:w-20 h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-300 rounded-full"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: activeMode === 'golden_medallion' ? '#facc15' : '#22c55e',
                  }}
                />
              </div>
              <span className="text-[11px] font-mono-tech tabular-nums text-[#f8fafc]">
                {totalDone}/{totalGoal}
              </span>
            </div>
          )}

          {activeMode === 'kuya_says' && (
            <div className="flex items-center gap-0.5" title="Remaining Lives (3 strikes = Out)">
              {[0, 1, 2].map((idx) => (
                <Heart
                  key={idx}
                  className={`w-3.5 h-3.5 ${
                    idx < Math.max(0, 3 - kuyaStrikes)
                      ? 'text-[#ef4444] fill-[#ef4444]'
                      : 'text-white/20'
                  }`}
                />
              ))}
            </div>
          )}

          {isMultiActive && localPlayer && !localPlayer.alive && (
            <span className="text-[10px] font-mono-tech font-bold text-[#f87171] uppercase">
              {localPlayer.caught ? 'TAGGED · SPECTATING' : 'OUT · SPECTATING'}
            </span>
          )}

          {soloChallenge && (
            <button
              type="button"
              onClick={onStopSoloChallenge}
              aria-label="Quit Solo Challenge"
              className="text-[11px] font-display font-semibold text-[#fca5a5] hover:text-white flex items-center gap-1 cursor-pointer ml-1"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Quit</span>
            </button>
          )}
        </div>

        {/* Kuya Says Traffic-Light Signal Banner */}
        {kuyaLightPhase && (
          <div
            data-testid="kuya-says-signal"
            className={`px-4 py-1.5 rounded-xl border backdrop-blur-md font-display font-extrabold text-xs sm:text-sm tracking-wider uppercase flex items-center gap-2.5 shadow-xl ${
              kuyaLightPhase === 'green'
                ? 'bg-[#052e16]/90 border-[#22c55e] text-[#86efac]'
                : kuyaLightPhase === 'yellow'
                  ? 'bg-[#451a03]/92 border-[#facc15] text-[#fef08a]'
                  : 'bg-[#450a0a]/94 border-[#ef4444] text-[#fecaca]'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                kuyaLightPhase === 'green'
                  ? 'bg-[#22c55e] shadow-[0_0_10px_#22c55e]'
                  : kuyaLightPhase === 'yellow'
                    ? 'bg-[#facc15] shadow-[0_0_10px_#facc15]'
                    : 'bg-[#ef4444] shadow-[0_0_12px_#ef4444]'
              }`}
            />
            <span>
              {kuyaLightPhase === 'green'
                ? 'GALAW! RUN TO CHECKPOINTS'
                : kuyaLightPhase === 'yellow'
                  ? 'HANDA... STOP MOVING!'
                  : 'HINTO! DO NOT MOVE!'}
            </span>
            <span className="font-mono-tech tabular-nums text-[11px] opacity-80">
              {kuyaLightRemSec.toFixed(1)}s
            </span>
          </div>
        )}

        {/* Frozen Runner Banner */}
        {isFrozenRunner && (
          <div className="px-4 py-1.5 rounded-xl bg-[#083344]/92 backdrop-blur-md border border-[#22d3ee] text-xs font-display font-bold text-[#cffafe] flex items-center gap-2 shadow-xl">
            <Snowflake className="w-4 h-4 text-[#22d3ee] shrink-0" />
            <span>YOU ARE FROZEN — Wait for a free Runner to rescue you!</span>
          </div>
        )}

        {/* Sabotage Alert Banner */}
        {sabotageActive && (
          <div className="px-3.5 py-1.5 rounded-xl bg-[#7f1d1d]/92 backdrop-blur-md border border-[#ef4444] text-[11px] font-semibold text-[#fee2e2] flex items-center gap-1.5 shadow-xl">
            <AlertTriangle className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
            <span className="truncate">
              {lobby!.sabotage === 'lights_out'
                ? 'LIGHTS OUT — Restore Power in 2F Control Room'
                : 'LOCKDOWN ACTIVE — Doors Sealed! Override in 2F Control Room'}
            </span>
          </div>
        )}

        {/* Solo Outcome Card */}
        {soloChallenge?.status === 'ended' && (
          <div className="w-full max-w-sm p-4 rounded-xl bg-[#090f1d]/95 backdrop-blur-md border border-[#facc15]/80 text-center space-y-3 shadow-2xl">
            <div className="w-10 h-10 mx-auto rounded-full bg-[#facc15]/15 border border-[#facc15]/60 flex items-center justify-center">
              <Award className="w-5 h-5 text-[#facc15]" />
            </div>
            <div className="text-sm font-display font-bold text-[#f8fafc]">
              {soloChallenge.outcomeText}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onRestartSoloChallenge}
                className="px-3.5 py-2 rounded-lg bg-[#facc15] hover:bg-[#fde047] text-[#08101c] text-xs font-display font-bold cursor-pointer"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onOpenModesMenu}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/16 text-[#f8fafc] text-xs font-display font-semibold cursor-pointer"
              >
                Other Modes
              </button>
              <button
                type="button"
                onClick={onStopSoloChallenge}
                className="px-3 py-2 rounded-lg bg-white/6 hover:bg-white/12 text-[#cbd5e1] text-xs font-medium cursor-pointer"
              >
                Free Roam
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right-Side Collapsible Objectives Tracker + Impostor Controls */}
      {(assignedTasks.length > 0 || isImpostor) && (
        <div
          className="absolute flex flex-col items-end gap-2 pointer-events-auto max-w-[218px]"
          style={{
            top: isCompactScreen
              ? 'max(3.6rem, calc(env(safe-area-inset-top) + 3.1rem))'
              : 'max(4.1rem, calc(env(safe-area-inset-top) + 3.4rem))',
            right: 'max(0.5rem, env(safe-area-inset-right))',
          }}
        >
          {assignedTasks.length > 0 && (
            <div className="w-full rounded-xl bg-[#080e1a]/80 backdrop-blur-md border border-white/14 overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.42)]">
              <button
                type="button"
                onClick={() => setTasksOpen((v) => !v)}
                className="w-full px-3 py-2 bg-white/5 border-b border-white/10 flex items-center justify-between gap-2 text-[11px] font-display font-bold text-[#facc15] cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {activeMode === 'golden_medallion'
                    ? 'Medallions'
                    : activeMode === 'kuya_says'
                      ? 'Checkpoints'
                      : isImpostor
                        ? 'Cover Tasks'
                        : 'Objectives'}
                </span>
                <span className="font-mono-tech tabular-nums text-[#e2e8f0]">
                  {completedIds.length}/{assignedTasks.length}
                </span>
              </button>
              {tasksOpen && (
                <div className="p-2.5 space-y-2 max-h-40 overflow-y-auto house-scroll">
                  {assignedTasks.map((t) => {
                    const done = completedIds.includes(t.id);
                    return (
                      <div
                        key={t.id}
                        className={`text-[11px] leading-tight flex items-start gap-2 ${
                          done ? 'text-[#64748b] line-through' : 'text-[#f1f5f9]'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#22c55e] shrink-0 mt-0.5" />
                        ) : (
                          <Circle
                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                              activeMode === 'golden_medallion'
                                ? 'text-[#facc15]'
                                : activeMode === 'kuya_says'
                                  ? 'text-[#c084fc]'
                                  : 'text-[#38bdf8]'
                            }`}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{t.title}</div>
                          <div className="text-[10px] text-[#94a3b8] font-mono-tech truncate">
                            {t.roomName}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {isImpostor && lobby?.status === 'playing' && (
            <div className="w-full rounded-xl bg-[#200b10]/88 backdrop-blur-md border border-[#ef4444]/75 p-2.5 space-y-2 shadow-[0_10px_28px_rgba(0,0,0,0.5)]">
              <div className="flex items-center justify-between text-[10px] font-mono-tech uppercase text-[#fca5a5]">
                <span className="flex items-center gap-1">
                  <Swords className="w-3 h-3 text-[#ef4444]" /> Impostor
                </span>
                <span className={impostorCooldownSec === 0 ? 'text-[#4ade80] font-bold' : 'text-[#facc15]'}>
                  {impostorCooldownSec === 0 ? 'READY' : `CD ${impostorCooldownSec}s`}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={sabotageActive}
                  onClick={() => onTriggerSabotage('lights_out')}
                  className="px-2 py-1.5 rounded-lg bg-[#ef4444]/25 hover:bg-[#ef4444]/40 disabled:opacity-40 border border-[#ef4444]/70 text-[11px] font-display font-semibold text-[#fee2e2] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Flame className="w-3 h-3 text-[#facc15]" />
                  <span>Lights</span>
                </button>
                <button
                  type="button"
                  disabled={sabotageActive}
                  onClick={() => onTriggerSabotage('lockdown')}
                  className="px-2 py-1.5 rounded-lg bg-[#ef4444]/25 hover:bg-[#ef4444]/40 disabled:opacity-40 border border-[#ef4444]/70 text-[11px] font-display font-semibold text-[#fee2e2] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Lock className="w-3 h-3 text-[#fca5a5]" />
                  <span>Lockdown</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Subtle Live Broadcast Event Ticker (Desktop/Tablet Left Rail below Radar) */}
      {!isCompactScreen && recentFeed.length > 0 && (
        <div
          className="absolute left-3 max-w-[260px] flex flex-col gap-1 pointer-events-none"
          style={{ top: 'max(8.2rem, calc(env(safe-area-inset-top) + 7.6rem))' }}
        >
          {recentFeed.map((ev) => (
            <div
              key={ev.id}
              className="px-2.5 py-1 rounded-lg bg-[#080e1a]/72 backdrop-blur-sm border border-white/10 text-[11px] text-[#e2e8f0] leading-snug truncate shadow"
            >
              <span className="font-mono-tech text-[9px] text-[#facc15] mr-1.5 uppercase">
                {ev.type}
              </span>
              <span>{ev.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
