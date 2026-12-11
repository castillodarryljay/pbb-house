import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Gavel, SkipForward, Trophy, Vote } from 'lucide-react';
import type { LobbyPlayerRecord, LobbyRecord } from '../engine/gameModes';

interface VotingMeetingModalProps {
  lobby: LobbyRecord;
  players: LobbyPlayerRecord[];
  localUid: string;
  onCastVote: (targetUid: string) => Promise<void>;
  onResolveMeeting: () => Promise<void>;
}

export const VotingMeetingModal: React.FC<VotingMeetingModalProps> = ({
  lobby,
  players,
  localUid,
  onCastVote,
  onResolveMeeting,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(45);

  useEffect(() => {
    const tick = () => {
      const rem = Math.max(0, Math.ceil((lobby.phaseEndsAtMs - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [lobby.phaseEndsAtMs]);

  const localPlayer = players.find((p) => p.uid === localUid) ?? null;
  const isHost = lobby.hostUid === localUid;
  const alivePlayers = players.filter((p) => p.alive);
  const votedCount = alivePlayers.filter((p) => Boolean(p.voteTargetUid)).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confession Room Eviction Vote"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#060910]/90"
    >
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-lg bg-[#0f1623] border border-[#ef4444]/60 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#251f2d] bg-[#1b1118] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AlertTriangle className="w-5 h-5 text-[#ef4444] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-bold text-[#f8fafc] truncate">
                PBB Eviction Nomination Meeting
              </h2>
              <p className="text-xs text-[#fca5a5] truncate">
                Called by {lobby.meetingCallerName || 'Housemate'} · {lobby.meetingReason}
              </p>
            </div>
          </div>
          <div className="font-mono-tech tabular-nums text-lg font-bold text-[#facc15] shrink-0">
            {secondsLeft}s
          </div>
        </div>

        <div className="flex-1 overflow-y-auto house-scroll p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#94a3b8]">
            <span>
              {localPlayer?.alive
                ? 'Cast your eviction vote inside Bahay ni Kuya:'
                : 'You were evicted — spectating live Confession tally:'}
            </span>
            <span className="font-mono-tech tabular-nums text-[#38bdf8]">
              Votes cast: {votedCount}/{alivePlayers.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {players.map((p) => {
              const selected = localPlayer?.voteTargetUid === p.uid;
              const disabled = !localPlayer?.alive || !p.alive;
              return (
                <button
                  key={p.uid}
                  type="button"
                  disabled={disabled}
                  onClick={() => void onCastVote(p.uid)}
                  className={`p-3 rounded-md border flex items-center justify-between gap-2 text-left transition-colors ${
                    !p.alive
                      ? 'bg-[#090d14] border-[#1f2937] opacity-50 cursor-not-allowed'
                      : selected
                        ? 'bg-[#3b151c] border-[#ef4444] text-white cursor-pointer'
                        : 'bg-[#131d2f] border-[#26354d] hover:border-[#38bdf8] text-[#f8fafc] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {p.photoURL ? (
                      <img
                        src={p.photoURL}
                        alt={p.displayName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#1e3a5f] flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {p.displayName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{p.displayName}</div>
                      <div className="text-[11px] font-mono-tech text-[#94a3b8]">
                        {!p.alive ? 'Evicted' : p.voteTargetUid ? 'Voted' : 'Thinking...'}
                      </div>
                    </div>
                  </div>
                  {selected ? (
                    <CheckCircle2 className="w-4 h-4 text-[#ef4444] shrink-0" />
                  ) : p.alive ? (
                    <Vote className="w-4 h-4 text-[#64748b] shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#1f2b3d] bg-[#0b101b] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={!localPlayer?.alive}
            onClick={() => void onCastVote('SKIP')}
            className={`px-4 py-2 rounded-md border text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${
              localPlayer?.voteTargetUid === 'SKIP'
                ? 'bg-[#17304d] border-[#38bdf8] text-white'
                : 'bg-[#131c2b] border-[#2d3b52] text-[#cbd5e1] hover:text-white'
            }`}
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Skip Eviction Vote</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => void onResolveMeeting()}
              className="px-4 py-2 rounded-md bg-[#facc15] hover:bg-[#fde047] text-[#08101c] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>Finalize Eviction Tally</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface MatchOutcomeModalProps {
  lobby: LobbyRecord;
  isHost: boolean;
  onPlayAgain: () => void;
  onOpenLobby: () => void;
}

export const MatchOutcomeModal: React.FC<MatchOutcomeModalProps> = ({
  lobby,
  isHost,
  onPlayAgain,
  onOpenLobby,
}) => {
  const wLower = lobby.winner.toLowerCase();
  const isPluralFaction = wLower === 'hiders' || wLower === 'housemates';
  const headline = lobby.winner
    ? `${lobby.winner} ${isPluralFaction ? 'Win!' : 'Wins!'}`
    : 'Round Complete';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Match Outcome"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#050912]/86 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-xl bg-[#090f1d]/96 border border-[#facc15]/65 p-6 text-center space-y-4 shadow-2xl">
        <div className="w-14 h-14 mx-auto rounded-full bg-[#facc15]/15 border border-[#facc15]/80 flex items-center justify-center shadow-[0_0_24px_rgba(250,204,21,0.28)]">
          <Trophy className="w-7 h-7 text-[#facc15]" />
        </div>
        <div className="space-y-1.5">
          <div className="text-[11px] font-mono-tech uppercase tracking-[0.22em] text-[#38bdf8]">
            Kuya&apos;s Official Verdict
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#f8fafc] uppercase">
            {headline}
          </h2>
          <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
            {lobby.winnerReason}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onOpenLobby}
            className="px-4 py-2.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-display font-semibold text-[#f8fafc] cursor-pointer"
          >
            Back to Lobby
          </button>
          {isHost && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] text-[#08101c] text-xs font-display font-extrabold uppercase tracking-wide cursor-pointer"
            >
              Next Round
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
