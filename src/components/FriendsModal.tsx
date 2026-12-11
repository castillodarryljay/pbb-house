import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Link2,
  LogIn,
  Mail,
  Play,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  GAME_MODES,
  type GameModeId,
  type LobbyRecord,
  type UserProfileRecord,
} from '../engine/gameModes';
import {
  formatFriendCode,
  formatLastSeen,
  getEffectivePresenceStatus,
  normalizeFriendCode,
  type FriendEdgeRecord,
  type FriendRequestRecord,
  type GameInviteRecord,
  type PresenceStatus,
  type PublicPlayerProfile,
} from '../engine/friendsTypes';
import { GamePanelShell, GameSegmentedTabs } from './ui/GamePanelShell';

interface FriendsModalProps {
  isOnline: boolean;
  profile: UserProfileRecord | null;
  publicProfile: PublicPlayerProfile | null;
  authBusy: boolean;
  lobby: LobbyRecord | null;
  friends: FriendEdgeRecord[];
  friendPresences: Record<string, PublicPlayerProfile>;
  incomingRequests: FriendRequestRecord[];
  outgoingRequests: FriendRequestRecord[];
  incomingInvites: GameInviteRecord[];
  initialAddCode?: string | null;
  onSignInGoogle: () => void;
  onSendFriendRequestByCode: (code: string) => Promise<void>;
  onAcceptFriendRequest: (req: FriendRequestRecord) => Promise<void>;
  onDeclineFriendRequest: (requestId: string) => Promise<void>;
  onCancelFriendRequest: (requestId: string) => Promise<void>;
  onRemoveFriend: (friendUid: string, friendName: string) => Promise<void>;
  onInviteFriendToGame: (friend: FriendEdgeRecord, modeIfCreating: GameModeId) => Promise<void>;
  onJoinFriendRoom: (roomCode: string) => Promise<void>;
  onAcceptGameInvite: (invite: GameInviteRecord) => Promise<void>;
  onDeclineGameInvite: (inviteId: string) => Promise<void>;
  onClose: () => void;
}

type FriendsTab = 'friends' | 'requests' | 'invites';

const STATUS_META: Record<
  PresenceStatus,
  { label: string; dot: string; text: string; rank: number }
> = {
  in_lobby: {
    label: 'In Lobby',
    dot: 'bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]',
    text: 'text-[#7dd3fc]',
    rank: 0,
  },
  in_game: {
    label: 'In Match',
    dot: 'bg-[#facc15] shadow-[0_0_8px_#facc15]',
    text: 'text-[#fde047]',
    rank: 1,
  },
  online: {
    label: 'Online',
    dot: 'bg-[#22c55e] shadow-[0_0_8px_#22c55e]',
    text: 'text-[#4ade80]',
    rank: 2,
  },
  offline: {
    label: 'Offline',
    dot: 'bg-[#64748b]',
    text: 'text-[#94a3b8]',
    rank: 3,
  },
};

export const FriendsModal: React.FC<FriendsModalProps> = ({
  isOnline,
  profile,
  publicProfile,
  authBusy,
  lobby,
  friends,
  friendPresences,
  incomingRequests,
  outgoingRequests,
  incomingInvites,
  initialAddCode,
  onSignInGoogle,
  onSendFriendRequestByCode,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onCancelFriendRequest,
  onRemoveFriend,
  onInviteFriendToGame,
  onJoinFriendRoom,
  onAcceptGameInvite,
  onDeclineGameInvite,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<FriendsTab>(() =>
    incomingInvites.length > 0 ? 'invites' : incomingRequests.length > 0 ? 'requests' : 'friends',
  );
  const [codeInput, setCodeInput] = useState<string>(initialAddCode ?? '');
  const [quickInviteMode, setQuickInviteMode] = useState<GameModeId>('hide_and_seek');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [invitedCooldown, setInvitedCooldown] = useState<Record<string, number>>({});
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (initialAddCode && !codeInput) {
      setCodeInput(formatFriendCode(initialAddCode));
    }
  }, [initialAddCode, codeInput]);

  const sortedFriends = useMemo(() => {
    return [...friends]
      .map((f) => {
        const presence = friendPresences[f.friendUid];
        const status = getEffectivePresenceStatus(presence, nowMs);
        return { friend: f, presence, status };
      })
      .sort((a, b) => {
        const diff = STATUS_META[a.status].rank - STATUS_META[b.status].rank;
        if (diff !== 0) return diff;
        return a.friend.displayName.localeCompare(b.friend.displayName);
      });
  }, [friends, friendPresences, nowMs]);

  const onlineCount = sortedFriends.filter((item) => item.status !== 'offline').length;
  const activeInvites = incomingInvites.filter((inv) => inv.expiresAtMs > nowMs);

  const copyValue = (val: string, key: 'code' | 'link') => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleAddByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeFriendCode(codeInput);
    if (clean.length !== 8) {
      setFeedback({ kind: 'err', text: 'Enter a valid 8-character Friend Code (e.g. ABCD-1234).' });
      return;
    }
    setBusyId('add_code');
    setFeedback(null);
    try {
      await onSendFriendRequestByCode(clean);
      setCodeInput('');
      setFeedback({ kind: 'ok', text: 'Friend request sent!' });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to send friend request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleInvite = async (friend: FriendEdgeRecord) => {
    setBusyId(`inv_${friend.friendUid}`);
    setFeedback(null);
    try {
      await onInviteFriendToGame(friend, quickInviteMode);
      setInvitedCooldown((prev) => ({ ...prev, [friend.friendUid]: Date.now() + 10_000 }));
      setFeedback({ kind: 'ok', text: `Game invite sent to ${friend.displayName}!` });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not send game invite.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const myCodeFormatted = publicProfile ? formatFriendCode(publicProfile.friendCode) : '--------';

  return (
    <GamePanelShell
      title="Housemate Friends & Invites"
      subtitle={
        profile
          ? `${onlineCount} online · ${friends.length} friends · Live Presence & Direct Invites`
          : 'Sign in with Google to add friends & send live game invites'
      }
      icon={<Users className="w-4 h-4" />}
      accent="emerald"
      maxWidthClass="max-w-2xl"
      zIndexClass="z-50"
      testId="friends-modal"
      onClose={onClose}
    >
      <div className="p-3.5 sm:p-5 space-y-4">
          {!isOnline && (
            <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#f59e0b]/15 border border-[#f59e0b]/50 text-[#fde68a] text-xs">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>You are offline. Reconnect to see live friend status and send game invites.</span>
            </div>
          )}

          {!profile ? (
            <div className="rounded-2xl bg-[#0d192e]/90 border border-white/12 p-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#38bdf8]/15 border border-[#38bdf8]/40 flex items-center justify-center text-[#38bdf8]">
                <UserPlus className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display font-bold text-base text-white">
                  Sign In to Unlock Friends &amp; Squad Invites
                </h3>
                <p className="text-xs text-[#94a3b8] max-w-md mx-auto">
                  Get your unique Housemate Friend Code, see which friends are Online or in a PBB
                  match in real time, and invite them straight into your room.
                </p>
              </div>
              <button
                type="button"
                disabled={authBusy || !isOnline}
                onClick={onSignInGoogle}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] disabled:opacity-50 text-[#08101c] font-display font-extrabold text-xs uppercase tracking-wider cursor-pointer shadow-lg"
              >
                <LogIn className="w-4 h-4" />
                <span>{authBusy ? 'Signing In...' : 'Sign In with Google'}</span>
              </button>
            </div>
          ) : (
            <>
              {/* My Friend Code Card + Add Friend Form */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* My Code */}
                <div className="rounded-xl bg-[#0d1a30]/90 border border-[#22c55e]/30 p-3 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {profile.photoURL ? (
                        <img
                          src={profile.photoURL}
                          alt={profile.displayName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-[#22c55e]"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#17304d] border border-[#22c55e] flex items-center justify-center text-xs font-bold text-[#4ade80]">
                          {profile.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {profile.displayName}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-[#4ade80]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
                          <span>{lobby ? `In Room ${lobby.code}` : 'Online in House'}</span>
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tech text-[9px] uppercase tracking-widest text-[#94a3b8]">
                      My Code
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#060c18] border border-white/10">
                    <span
                      data-testid="my-friend-code"
                      className="font-mono-tech font-bold text-sm tracking-[0.16em] text-[#facc15]"
                    >
                      {myCodeFormatted}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          copyValue(publicProfile?.friendCode ?? '', 'code')
                        }
                        className="px-2 py-1 rounded bg-white/8 hover:bg-white/15 text-[10px] font-semibold text-[#e2e8f0] flex items-center gap-1 cursor-pointer"
                        title="Copy Friend Code"
                      >
                        {copiedKey === 'code' ? (
                          <Check className="w-3 h-3 text-[#4ade80]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedKey === 'code' ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyValue(
                            `${window.location.origin}/?addfriend=${publicProfile?.friendCode ?? ''}`,
                            'link',
                          )
                        }
                        className="px-2 py-1 rounded bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 text-[10px] font-semibold text-[#7dd3fc] flex items-center gap-1 cursor-pointer"
                        title="Copy Direct Add-Friend Link"
                      >
                        {copiedKey === 'link' ? (
                          <Check className="w-3 h-3 text-[#4ade80]" />
                        ) : (
                          <Link2 className="w-3 h-3" />
                        )}
                        <span>{copiedKey === 'link' ? 'Copied' : 'Link'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Add Friend by Code */}
                <form
                  onSubmit={handleAddByCode}
                  className="rounded-xl bg-[#0d1a30]/90 border border-[#38bdf8]/30 p-3 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-xs uppercase tracking-wider text-[#e0f2fe] flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-[#38bdf8]" />
                      Add Friend by Code
                    </span>
                    <span className="text-[10px] text-[#94a3b8]">8 chars</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase().slice(0, 9))}
                      placeholder="ABCD-1234"
                      aria-label="Enter Friend Code"
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#060c18] border border-white/15 focus:border-[#38bdf8] outline-none font-mono-tech text-xs tracking-widest text-white placeholder:text-[#475569]"
                    />
                    <button
                      type="submit"
                      disabled={busyId === 'add_code' || !isOnline}
                      className="px-3 py-2 rounded-lg bg-[#0ea5e9] hover:bg-[#38bdf8] disabled:opacity-50 text-[#06101f] font-display font-extrabold text-xs uppercase tracking-wide cursor-pointer shrink-0"
                    >
                      {busyId === 'add_code' ? '...' : 'Add'}
                    </button>
                  </div>
                  <p className="text-[10px] text-[#94a3b8]">
                    You can also add players directly inside any Multiplayer Lobby.
                  </p>
                </form>
              </div>

              {feedback && (
                <div
                  className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-2 border ${
                    feedback.kind === 'ok'
                      ? 'bg-[#22c55e]/15 border-[#22c55e]/50 text-[#bbf7d0]'
                      : 'bg-[#ef4444]/15 border-[#ef4444]/50 text-[#fecaca]'
                  }`}
                >
                  <span>{feedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Tabs */}
              <GameSegmentedTabs<FriendsTab>
                activeId={activeTab}
                onChange={setActiveTab}
                testIdPrefix="friends-tab"
                tabs={[
                  {
                    id: 'friends',
                    label: 'Friends',
                    icon: <Users className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />,
                    badge: `${onlineCount}/${friends.length}`,
                    badgeTone: 'neutral',
                  },
                  {
                    id: 'requests',
                    label: 'Requests',
                    icon: <UserCheck className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />,
                    badge: incomingRequests.length,
                    badgeTone: 'danger',
                  },
                  {
                    id: 'invites',
                    label: 'Invites',
                    icon: <Mail className="w-3.5 h-3.5 text-[#facc15] shrink-0" />,
                    badge: activeInvites.length,
                    badgeTone: 'gold',
                  },
                ]}
              />

              {/* TAB 1: FRIENDS LIST */}
              {activeTab === 'friends' && (
                <div className="space-y-2.5">
                  {/* Quick mode selector if inviting from outside a lobby */}
                  {!lobby ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0d192e]/80 border border-white/10">
                      <span className="text-[11px] text-[#cbd5e1] flex items-center gap-1.5">
                        <Gamepad2 className="w-3.5 h-3.5 text-[#facc15]" />
                        Quick-Invite Mode (auto-creates a room):
                      </span>
                      <select
                        value={quickInviteMode}
                        onChange={(e) => setQuickInviteMode(e.target.value as GameModeId)}
                        className="px-2.5 py-1 rounded-lg bg-[#060c18] border border-white/15 text-xs font-semibold text-[#f8fafc] outline-none cursor-pointer"
                      >
                        {(Object.keys(GAME_MODES) as GameModeId[]).map((m) => (
                          <option key={m} value={m}>
                            {GAME_MODES[m].name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0ea5e9]/15 border border-[#38bdf8]/40 text-xs text-[#e0f2fe]">
                      <span className="truncate">
                        Inviting to Room <strong className="font-mono-tech">{lobby.code}</strong> ·{' '}
                        {GAME_MODES[lobby.mode].name}
                      </span>
                      <span className="font-mono-tech text-[10px] text-[#7dd3fc] shrink-0">
                        LIVE ROOM
                      </span>
                    </div>
                  )}

                  {sortedFriends.length === 0 ? (
                    <div className="rounded-xl bg-[#0b1528]/75 border border-dashed border-white/15 p-6 text-center space-y-1.5">
                      <p className="text-sm font-semibold text-[#e2e8f0]">No friends added yet</p>
                      <p className="text-xs text-[#94a3b8]">
                        Share your Friend Code <strong className="text-[#facc15] font-mono-tech">{myCodeFormatted}</strong> or enter a friend&apos;s code above to team up!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {sortedFriends.map(({ friend, presence, status }) => {
                        const meta = STATUS_META[status];
                        const isCooldown = (invitedCooldown[friend.friendUid] ?? 0) > nowMs;
                        const canJoinTheirLobby =
                          status === 'in_lobby' &&
                          Boolean(presence?.roomCode) &&
                          presence?.roomCode !== lobby?.code;
                        const modeLabel =
                          presence?.roomMode && GAME_MODES[presence.roomMode]
                            ? GAME_MODES[presence.roomMode].shortName
                            : '';

                        const subtitle =
                          status === 'in_lobby'
                            ? `In Lobby · ${modeLabel || 'Multiplayer'} · ${presence?.roomCode}`
                            : status === 'in_game'
                              ? `In Match · ${modeLabel || 'PBB Game'}`
                              : status === 'online'
                                ? `Online · ${presence?.roomName || 'Bahay ni Kuya'}`
                                : `Offline · ${formatLastSeen(presence?.lastSeenMs ?? 0, nowMs)}`;

                        return (
                          <div
                            key={friend.friendUid}
                            className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#0c172b]/90 border border-white/10 hover:border-white/20 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative shrink-0">
                                {friend.photoURL ? (
                                  <img
                                    src={friend.photoURL}
                                    alt={friend.displayName}
                                    referrerPolicy="no-referrer"
                                    className="w-10 h-10 rounded-full object-cover border border-white/20"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-[#17304d] border border-white/20 flex items-center justify-center font-bold text-sm text-[#7dd3fc]">
                                    {friend.displayName.slice(0, 1).toUpperCase()}
                                  </div>
                                )}
                                <span
                                  className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#0c172b] ${meta.dot}`}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-display font-bold text-sm text-white truncate">
                                    {presence?.displayName || friend.displayName}
                                  </span>
                                  <span className={`font-mono-tech text-[10px] font-semibold ${meta.text}`}>
                                    {meta.label}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#94a3b8] truncate">
                                  {subtitle}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 ml-auto shrink-0">
                              {canJoinTheirLobby && presence?.roomCode && (
                                <button
                                  type="button"
                                  disabled={busyId === `join_${friend.friendUid}` || !isOnline}
                                  onClick={async () => {
                                    setBusyId(`join_${friend.friendUid}`);
                                    try {
                                      await onJoinFriendRoom(presence.roomCode);
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#22c55e]/20 hover:bg-[#22c55e]/30 border border-[#22c55e]/60 text-[#86efac] font-display font-bold text-[11px] uppercase tracking-wide flex items-center gap-1 cursor-pointer"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>Join</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={
                                  busyId === `inv_${friend.friendUid}` || isCooldown || !isOnline
                                }
                                onClick={() => handleInvite(friend)}
                                className={`px-2.5 py-1.5 rounded-lg font-display font-bold text-[11px] uppercase tracking-wide flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60 ${
                                  isCooldown
                                    ? 'bg-[#22c55e]/20 border border-[#22c55e]/50 text-[#86efac]'
                                    : status !== 'offline'
                                      ? 'bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] text-[#08101c]'
                                      : 'bg-white/8 hover:bg-white/15 border border-white/12 text-[#cbd5e1]'
                                }`}
                                title={
                                  lobby
                                    ? `Invite ${friend.displayName} to Room ${lobby.code}`
                                    : `Create a ${GAME_MODES[quickInviteMode].shortName} room and invite ${friend.displayName}`
                                }
                              >
                                {isCooldown ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Sent</span>
                                  </>
                                ) : (
                                  <>
                                    <Send className="w-3 h-3" />
                                    <span>Invite</span>
                                  </>
                                )}
                              </button>

                              {confirmRemoveUid === friend.friendUid ? (
                                <button
                                  type="button"
                                  disabled={busyId === `rm_${friend.friendUid}`}
                                  onClick={async () => {
                                    setBusyId(`rm_${friend.friendUid}`);
                                    try {
                                      await onRemoveFriend(friend.friendUid, friend.displayName);
                                      setConfirmRemoveUid(null);
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="px-2 py-1.5 rounded-lg bg-[#ef4444] text-white text-[10px] font-bold uppercase cursor-pointer"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveUid(friend.friendUid)}
                                  title="Remove Friend"
                                  aria-label={`Remove ${friend.displayName}`}
                                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-[#ef4444]/20 border border-white/10 hover:border-[#ef4444]/50 text-[#94a3b8] hover:text-[#fca5a5] flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: FRIEND REQUESTS */}
              {activeTab === 'requests' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h3 className="font-mono-tech text-[10px] uppercase tracking-widest text-[#7dd3fc]">
                      Incoming Requests ({incomingRequests.length})
                    </h3>
                    {incomingRequests.length === 0 ? (
                      <div className="rounded-xl bg-[#0b1528]/70 border border-white/10 p-4 text-center text-xs text-[#94a3b8]">
                        No pending incoming friend requests.
                      </div>
                    ) : (
                      incomingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#0c172b]/95 border border-[#38bdf8]/35"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {req.fromPhotoURL ? (
                              <img
                                src={req.fromPhotoURL}
                                alt={req.fromName}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-full object-cover border border-[#38bdf8]/60"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-[#17304d] flex items-center justify-center font-bold text-xs text-[#7dd3fc]">
                                {req.fromName.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-display font-bold text-sm text-white truncate">
                                {req.fromName}
                              </div>
                              <div className="font-mono-tech text-[10px] text-[#94a3b8]">
                                Code: {formatFriendCode(req.fromFriendCode)}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={async () => {
                                setBusyId(req.id);
                                try {
                                  await onAcceptFriendRequest(req);
                                  setFeedback({
                                    kind: 'ok',
                                    text: `You and ${req.fromName} are now Housemate Friends!`,
                                  });
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] font-display font-extrabold text-[11px] uppercase cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={async () => {
                                setBusyId(req.id);
                                try {
                                  await onDeclineFriendRequest(req.id);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#cbd5e1] font-display font-bold text-[11px] uppercase cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-mono-tech text-[10px] uppercase tracking-widest text-[#94a3b8]">
                      Sent Requests ({outgoingRequests.length})
                    </h3>
                    {outgoingRequests.length === 0 ? (
                      <div className="rounded-xl bg-[#0b1528]/50 border border-white/8 p-3 text-center text-xs text-[#64748b]">
                        No outgoing pending requests.
                      </div>
                    ) : (
                      outgoingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#0b1528]/80 border border-white/10"
                        >
                          <div className="min-w-0">
                            <div className="font-display font-bold text-xs text-[#e2e8f0] truncate">
                              {req.toName}
                            </div>
                            <div className="text-[10px] text-[#94a3b8]">Waiting for response...</div>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={async () => {
                              setBusyId(req.id);
                              try {
                                await onCancelFriendRequest(req.id);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-[#ef4444]/20 text-[#cbd5e1] hover:text-[#fca5a5] text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: GAME INVITES */}
              {activeTab === 'invites' && (
                <div className="space-y-2.5">
                  {activeInvites.length === 0 ? (
                    <div className="rounded-xl bg-[#0b1528]/70 border border-white/10 p-6 text-center space-y-1">
                      <p className="text-sm font-semibold text-[#e2e8f0]">No active game invites</p>
                      <p className="text-xs text-[#94a3b8]">
                        When a friend invites you to a PBB House match, it pops up live here and
                        on-screen!
                      </p>
                    </div>
                  ) : (
                    activeInvites.map((inv) => {
                      const remainSec = Math.max(0, Math.ceil((inv.expiresAtMs - nowMs) / 1000));
                      return (
                        <div
                          key={inv.id}
                          className="p-3 rounded-xl bg-gradient-to-r from-[#13223b] to-[#0c172b] border border-[#facc15]/45 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {inv.fromPhotoURL ? (
                                <img
                                  src={inv.fromPhotoURL}
                                  alt={inv.fromName}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-full object-cover border border-[#facc15]"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-full bg-[#33270d] border border-[#facc15] flex items-center justify-center font-bold text-xs text-[#facc15]">
                                  {inv.fromName.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {inv.fromName}{' '}
                                  <span className="font-normal text-[#cbd5e1]">
                                    invited you to play!
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-[#fde047] font-semibold">
                                  <span>{inv.modeName}</span>
                                  <span className="text-white/30">·</span>
                                  <span className="font-mono-tech text-[#7dd3fc]">
                                    Room {inv.roomCode}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <span className="font-mono-tech text-[11px] text-[#facc15] px-2 py-0.5 rounded bg-[#facc15]/15 shrink-0">
                              {remainSec}s
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={async () => {
                                setBusyId(inv.id);
                                try {
                                  await onAcceptGameInvite(inv);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="flex-1 py-2 rounded-lg bg-gradient-to-r from-[#22c55e] to-[#16a34a] hover:from-[#4ade80] hover:to-[#22c55e] text-[#052e16] font-display font-extrabold text-xs uppercase tracking-wider cursor-pointer"
                            >
                              {busyId === inv.id ? 'Joining...' : 'Accept & Join Room'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === inv.id}
                              onClick={async () => {
                                setBusyId(inv.id);
                                try {
                                  await onDeclineGameInvite(inv.id);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-[#cbd5e1] font-display font-bold text-xs uppercase cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}
      </div>
    </GamePanelShell>
  );
};
