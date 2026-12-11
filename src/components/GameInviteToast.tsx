import React, { useEffect, useState } from 'react';
import { Gamepad2, X } from 'lucide-react';
import type { GameInviteRecord } from '../engine/friendsTypes';

interface GameInviteToastProps {
  invite: GameInviteRecord | null;
  onAccept: (invite: GameInviteRecord) => Promise<void>;
  onDecline: (inviteId: string) => Promise<void>;
}

export const GameInviteToast: React.FC<GameInviteToastProps> = ({
  invite,
  onAccept,
  onDecline,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!invite) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [invite]);

  if (!invite) return null;
  const remainMs = invite.expiresAtMs - nowMs;
  if (remainMs <= 0) return null;

  const remainSec = Math.ceil(remainMs / 1000);
  const pct = Math.max(0, Math.min(100, (remainMs / 90_000) * 100));

  return (
    <div
      data-testid="live-game-invite-toast"
      className="fixed top-14 right-3 sm:right-5 z-[60] w-[calc(100vw-1.5rem)] max-w-[340px] rounded-xl bg-[#080f1d]/95 backdrop-blur-md border border-[#facc15]/70 shadow-[0_18px_48px_rgba(0,0,0,0.65)] overflow-hidden pointer-events-auto"
    >
      {/* Live Countdown Bar */}
      <div className="h-1 w-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-[#22c55e] via-[#facc15] to-[#f97316] transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {invite.fromPhotoURL ? (
              <img
                src={invite.fromPhotoURL}
                alt={invite.fromName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border-2 border-[#facc15] shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#33270d] border-2 border-[#facc15] flex items-center justify-center font-bold text-xs text-[#facc15] shrink-0">
                {invite.fromName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-mono-tech text-[9px] uppercase tracking-[0.18em] text-[#facc15] flex items-center gap-1">
                <Gamepad2 className="w-3 h-3" />
                <span>Game Invite · {remainSec}s</span>
              </div>
              <div className="font-display font-bold text-xs sm:text-sm text-white truncate">
                {invite.fromName} invited you!
              </div>
              <div className="text-[11px] text-[#7dd3fc] font-semibold truncate">
                {invite.modeName} · Room {invite.roomCode}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onDecline(invite.id);
              } finally {
                setBusy(false);
              }
            }}
            aria-label="Decline Game Invite"
            className="w-6 h-6 rounded-md bg-white/8 hover:bg-white/15 text-[#94a3b8] hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onAccept(invite);
              } finally {
                setBusy(false);
              }
            }}
            className="flex-1 py-1.5 rounded-lg bg-gradient-to-r from-[#22c55e] to-[#16a34a] hover:from-[#4ade80] hover:to-[#22c55e] text-[#052e16] font-display font-extrabold text-xs uppercase tracking-wider cursor-pointer shadow"
          >
            {busy ? 'Joining...' : 'Accept & Join'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onDecline(invite.id);
              } finally {
                setBusy(false);
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#cbd5e1] font-display font-bold text-xs uppercase cursor-pointer"
          >
            Decline
          </button>
        </div>
      </div>
    </div>
  );
};
