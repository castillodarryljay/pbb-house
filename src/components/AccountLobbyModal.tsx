import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  Copy,
  Crown,
  LogIn,
  LogOut,
  Pencil,
  Play,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  GAME_MODES,
  canHostStartMatch,
  normalizePairingCode,
  type GameModeId,
  type LobbyEventRecord,
  type LobbyPlayerRecord,
  type LobbyRecord,
  type UserProfileRecord,
} from '../engine/gameModes';
import { formatFriendCode } from '../engine/friendsTypes';
import { GamePanelShell } from './ui/GamePanelShell';
import { PlayerAvatar } from './ui/PlayerAvatar';

interface AccountLobbyModalProps {
  authReady: boolean;
  isOnline: boolean;
  profile: UserProfileRecord | null;
  authBusy: boolean;
  authError: string | null;
  lobby: LobbyRecord | null;
  players: LobbyPlayerRecord[];
  events: LobbyEventRecord[];
  initialJoinCode: string | null;
  soloModeActive: GameModeId | null;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSyncProfileChibi: () => void;
  onCreateLobby: (mode: GameModeId) => Promise<void>;
  onJoinLobby: (code: string) => Promise<void>;
  onLeaveLobby: () => Promise<void>;
  onToggleReady: () => Promise<void>;
  onChangeMode: (mode: GameModeId) => Promise<void>;
  onStartMatch: () => Promise<void>;
  onSendChat: (text: string) => Promise<void>;
  onStartSoloChallenge: (mode: GameModeId) => void;
  friendUids?: string[];
  friendCode?: string | null;
  onEditProfile?: () => void;
  onOpenFriends?: () => void;
  onAddFriendByUid?: (uid: string) => Promise<void>;
  onClose: () => void;
}

export const AccountLobbyModal: React.FC<AccountLobbyModalProps> = ({
  authReady,
  isOnline,
  profile,
  authBusy,
  authError,
  lobby,
  players,
  events,
  initialJoinCode,
  soloModeActive,
  onSignInGoogle,
  onSignOut,
  onSyncProfileChibi,
  onCreateLobby,
  onJoinLobby,
  onLeaveLobby,
  onToggleReady,
  onChangeMode,
  onStartMatch,
  onSendChat,
  onStartSoloChallenge,
  friendUids = [],
  friendCode = null,
  onEditProfile,
  onOpenFriends,
  onAddFriendByUid,
  onClose,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameModeId>('hide_and_seek');
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialJoinCode ?? '');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [scanningQr, setScanningQr] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (initialJoinCode && !joinCodeInput) {
      setJoinCodeInput(initialJoinCode);
    }
  }, [initialJoinCode, joinCodeInput]);

  useEffect(() => {
    if (!lobby?.code) {
      setQrDataUrl('');
      return;
    }
    const url = `${window.location.origin}/?join=${lobby.code}`;
    QRCode.toDataURL(url, {
      width: 240,
      margin: 2,
      color: { dark: '#08101c', light: '#f8fafc' },
    })
      .then((data) => setQrDataUrl(data))
      .catch(() => setQrDataUrl(''));
  }, [lobby?.code]);

  const stopCameraScan = () => {
    setScanningQr(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleStartQrScan = async () => {
    setLocalError(null);
    const DetectorCtor = (window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => {
        detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
      };
    }).BarcodeDetector;
    if (!DetectorCtor || !navigator.mediaDevices?.getUserMedia) {
      setLocalError(
        'In-browser QR camera scanning is unavailable here — point your phone camera at the host QR or type the 6-character Pairing Code.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScanningQr(true);
      const detector = new DetectorCtor({ formats: ['qr_code'] });

      window.setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        const scanTick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const found = await detector.detect(videoRef.current);
            if (found.length > 0 && found[0].rawValue) {
              const raw = found[0].rawValue;
              const match = raw.match(/[?&](?:join|code)=([A-Z0-9]{6})/i) ?? raw.match(/([A-Z0-9]{6})/i);
              if (match) {
                const parsed = normalizePairingCode(match[1]);
                setJoinCodeInput(parsed);
                stopCameraScan();
                return;
              }
            }
          } catch {
            // Keep scanning
          }
          if (streamRef.current) {
            window.setTimeout(scanTick, 350);
          }
        };
        void scanTick();
      }, 120);
    } catch {
      setLocalError('Camera permission denied. Enter the 6-character Pairing Code manually.');
      stopCameraScan();
    }
  };

  const copyText = (text: string, which: 'code' | 'link') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(which);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const isHost = Boolean(lobby && profile && lobby.hostUid === profile.uid);
  const myLobbyPlayer = profile ? players.find((p) => p.uid === profile.uid) ?? null : null;
  const startReadiness = lobby ? canHostStartMatch(lobby.mode, players) : null;
  const matchInProgress = Boolean(
    lobby && (lobby.status === 'countdown' || lobby.status === 'playing' || lobby.status === 'meeting'),
  );

  const handleCreate = async () => {
    setLocalError(null);
    setBusyAction('create');
    try {
      await onCreateLobby(selectedMode);
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Unable to create room.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoin = async () => {
    setLocalError(null);
    setBusyAction('join');
    try {
      await onJoinLobby(joinCodeInput);
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Unable to join room.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <GamePanelShell
      title="Play & Multiplayer Hub"
      subtitle="7 Game Modes · 6-Char Room Code & QR Invite · Cloud Profile"
      icon={
        <img
          src="/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png"
          alt="PBB Logo"
          className="w-6 h-5 object-contain"
        />
      }
      accent="gold"
      maxWidthClass="max-w-5xl"
      ariaLabel="PBB House Account & Multiplayer Lobby"
      onClose={onClose}
    >
      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Google Profile & Solo Practice */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-4 rounded-lg bg-[#111a2b] border border-[#243247] space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono-tech uppercase tracking-wider text-[#38bdf8]">
                  Housemate Profile
                </span>
                <span className="text-[11px] font-mono-tech text-[#94a3b8]">
                  {isOnline ? 'Online' : 'Offline Mode'}
                </span>
              </div>

              {!authReady ? (
                <div className="text-xs text-[#94a3b8] py-3">Checking Google session...</div>
              ) : profile ? (
                <>
                  <div className="flex items-center gap-3">
                    <PlayerAvatar
                      avatar={profile.photoURL}
                      name={profile.displayName}
                      uid={profile.uid}
                      size="lg"
                      statusDotClass={isOnline ? 'bg-[#22c55e]' : 'bg-[#64748b]'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-semibold text-base text-[#f8fafc] truncate">
                        {profile.displayName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="font-mono-tech text-[11px] font-bold tracking-[0.12em] text-[#facc15]">
                          ID: {friendCode ? formatFriendCode(friendCode) : '--------'}
                        </span>
                        <span className="text-[10px] text-[#4ade80] font-mono-tech">
                          · Gmail Private
                        </span>
                      </div>
                    </div>
                    {onEditProfile && (
                      <button
                        type="button"
                        data-testid="lobby-edit-profile-btn"
                        onClick={onEditProfile}
                        title="Customize Username & Profile Picture"
                        className="px-2.5 py-1.5 rounded-lg bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border border-[#38bdf8]/50 text-[#7dd3fc] hover:text-white text-xs font-display font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                    )}
                  </div>

                  {/* Career Stats */}
                  <div className="grid grid-cols-4 gap-2 pt-1 text-center">
                    <div className="p-2 rounded bg-[#0b121e] border border-[#1f2b3d]">
                      <div className="font-mono-tech tabular-nums text-sm font-semibold text-[#f8fafc]">
                        {profile.stats.gamesPlayed}
                      </div>
                      <div className="text-[10px] text-[#94a3b8]">Matches</div>
                    </div>
                    <div className="p-2 rounded bg-[#0b121e] border border-[#1f2b3d]">
                      <div className="font-mono-tech tabular-nums text-sm font-semibold text-[#facc15]">
                        {profile.stats.wins}
                      </div>
                      <div className="text-[10px] text-[#94a3b8]">Wins</div>
                    </div>
                    <div className="p-2 rounded bg-[#0b121e] border border-[#1f2b3d]">
                      <div className="font-mono-tech tabular-nums text-sm font-semibold text-[#22c55e]">
                        {profile.stats.tasksCompleted}
                      </div>
                      <div className="text-[10px] text-[#94a3b8]">Tasks</div>
                    </div>
                    <div className="p-2 rounded bg-[#0b121e] border border-[#1f2b3d]">
                      <div className="font-mono-tech tabular-nums text-sm font-semibold text-[#f87171]">
                        {profile.stats.violations}
                      </div>
                      <div className="text-[10px] text-[#94a3b8]">Strikes</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onSyncProfileChibi}
                      className="flex-1 px-3 py-2 rounded bg-[#16273d] hover:bg-[#1f3654] border border-[#2d4868] text-xs font-medium text-[#e2e8f0] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#22c55e]" />
                      <span>Save Chibi to Cloud</span>
                    </button>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="px-3 py-2 rounded bg-[#1a1621] hover:bg-[#2a1f2d] border border-[#472c3a] text-xs font-medium text-[#fca5a5] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#cbd5e1] leading-relaxed">
                    Sign in with Google to save your customized Chibi avatar across devices, record Housemate career wins, and join live multiplayer rooms.
                  </p>
                  <button
                    type="button"
                    data-testid="google-signin-btn"
                    disabled={authBusy || !isOnline}
                    onClick={onSignInGoogle}
                    className="w-full px-4 py-2.5 rounded-md bg-[#f8fafc] hover:bg-[#38bdf8] disabled:opacity-50 text-[#08101c] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{authBusy ? 'Connecting Google...' : 'Sign in with Google'}</span>
                  </button>
                  {!isOnline && (
                    <p className="text-[11px] text-[#facc15]">
                      Currently offline — solo House Tour and Ligtask Rush work offline anytime.
                    </p>
                  )}
                </div>
              )}

              {(authError || localError) && (
                <div className="p-2.5 rounded bg-[#45141b] border border-[#ef4444]/60 text-xs text-[#fecaca]">
                  {localError || authError}
                </div>
              )}
            </div>

            {/* Solo / Offline Mini-Game Launcher (4 Playable Solo Modes) */}
            <div className="p-4 rounded-xl bg-[#0e1728] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono-tech uppercase tracking-wider text-[#facc15]">
                  Solo &amp; Offline Games
                </span>
                <Sparkles className="w-3.5 h-3.5 text-[#facc15]" />
              </div>
              <p className="text-xs text-[#94a3b8]">
                Play anytime on your own — works 100% offline when installed as an app.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'task_rush' as GameModeId,
                      title: 'Ligtask Budget Rush',
                      sub: '5 weekly tasks · 150s',
                      accent: '#22c55e',
                    },
                    {
                      id: 'golden_medallion' as GameModeId,
                      title: 'Golden Medallion Hunt',
                      sub: '8 hidden medallions · 150s',
                      accent: '#f59e0b',
                    },
                    {
                      id: 'kuya_says' as GameModeId,
                      title: 'Kuya Says: Freeze!',
                      sub: 'Red/Green light · 3 lives',
                      accent: '#a855f7',
                    },
                    {
                      id: 'free_roam' as GameModeId,
                      title: 'Free House Tour',
                      sub: 'All 16 rooms & 2F CCTV',
                      accent: '#38bdf8',
                    },
                  ] as const
                ).map((item) => {
                  const isActive =
                    item.id === 'free_roam'
                      ? !soloModeActive || soloModeActive === 'free_roam'
                      : soloModeActive === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onStartSoloChallenge(item.id);
                        onClose();
                      }}
                      className={`px-3 py-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white/10 text-white'
                          : 'bg-[#09101d] hover:bg-white/8 border-white/10 text-[#f1f5f9]'
                      }`}
                      style={isActive ? { borderColor: item.accent } : undefined}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: item.accent }}
                        />
                        <span className="text-xs font-display font-bold truncate">{item.title}</span>
                      </div>
                      <div className="text-[11px] text-[#94a3b8] mt-0.5 truncate">{item.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Live Multiplayer Room (Pairing Code + QR + Mode Picker) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {!lobby ? (
              <div className="p-4 sm:p-5 rounded-lg bg-[#111a2b] border border-[#243247] space-y-5">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#f8fafc]">
                    Host or Join a Multiplayer House
                  </h3>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    Create a room to generate a 6-character Pairing Code &amp; scannable QR Code, or join a friend’s house.
                  </p>
                </div>

                {/* Game Mode Selector for Host (All 7 Modes) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono-tech uppercase tracking-wider text-[#94a3b8]">
                    <span>Select Multiplayer Mode (7 Games)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(Object.values(GAME_MODES) as Array<(typeof GAME_MODES)[GameModeId]>).map(
                      (m) => {
                        const active = selectedMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setSelectedMode(m.id)}
                            className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-[#14253e] text-white shadow-md'
                                : 'bg-[#09101d] border-white/10 text-[#cbd5e1] hover:border-white/25'
                            }`}
                            style={
                              active
                                ? { borderColor: m.accentHex }
                                : { borderTop: `2px solid ${m.accentHex}` }
                            }
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-display font-bold truncate">
                                {m.name}
                              </span>
                              <span className="text-[10px] font-mono-tech text-[#94a3b8] shrink-0">
                                {m.minPlayers}+ P
                              </span>
                            </div>
                            <p className="text-[11px] text-[#94a3b8] mt-1 leading-snug line-clamp-2">
                              {m.summary}
                            </p>
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch gap-3 pt-1">
                  {/* Create Room */}
                  <button
                    type="button"
                    data-testid="create-lobby-btn"
                    disabled={!profile || !isOnline || busyAction !== null}
                    onClick={handleCreate}
                    className="sm:w-auto px-4 py-3 rounded-md bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:opacity-45 text-[#08101c] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Users className="w-4 h-4" />
                    <span>
                      {busyAction === 'create' ? 'Creating Room...' : 'Create Room & Get QR'}
                    </span>
                  </button>

                  {/* Join by Pairing Code */}
                  <div className="flex-1 flex items-center gap-1.5 min-w-0">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(normalizePairingCode(e.target.value))}
                      placeholder="CODE (6)"
                      aria-label="6-character pairing code"
                      maxLength={6}
                      className="flex-1 min-w-[96px] px-3 py-2.5 rounded-md bg-[#090e18] border border-[#334155] text-sm font-mono-tech uppercase tracking-[0.14em] text-[#f8fafc] placeholder:text-[#64748b] focus:outline-none focus:border-[#38bdf8]"
                    />
                    <button
                      type="button"
                      data-testid="join-lobby-btn"
                      disabled={
                        !profile || !isOnline || joinCodeInput.length !== 6 || busyAction !== null
                      }
                      onClick={handleJoin}
                      className="px-3.5 py-2.5 rounded-md bg-[#22c55e] hover:bg-[#4ade80] disabled:opacity-45 text-[#06130b] font-semibold text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Join</span>
                    </button>
                    <button
                      type="button"
                      onClick={scanningQr ? stopCameraScan : handleStartQrScan}
                      aria-label="Scan QR Code"
                      title="Scan Host QR Code"
                      className="px-3 py-2.5 rounded-md bg-[#16273d] hover:bg-[#1e3756] border border-[#2d4868] text-[#e2e8f0] cursor-pointer shrink-0"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {!profile && (
                  <p className="text-[11px] text-[#94a3b8]">
                    Sign in with Google on the left to host or join live Firebase multiplayer lobbies.
                  </p>
                )}

                {scanningQr && (
                  <div className="p-3 rounded-md bg-[#090e18] border border-[#38bdf8]/70 space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#bae6fd]">
                      <span className="flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5" /> Point camera at Host QR Code
                      </span>
                      <button
                        type="button"
                        onClick={stopCameraScan}
                        className="text-[#fca5a5] underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full max-h-44 rounded object-cover bg-black"
                    />
                  </div>
                )}
              </div>
            ) : (
              /* Active Lobby View with Pairing Code, QR Code, Player List & Chat */
              <div className="p-4 sm:p-5 rounded-lg bg-[#111a2b] border border-[#2b4263] space-y-4">
                {/* Pairing Code + QR Invite Banner */}
                <div className="flex flex-col sm:flex-row items-center gap-4 pb-4 border-b border-[#1f2b3d]">
                  {qrDataUrl && (
                    <div className="p-1.5 rounded-md bg-[#f8fafc] shrink-0">
                      <img
                        src={qrDataUrl}
                        alt={`QR Invite for Room ${lobby.code}`}
                        className="w-28 h-28 block"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                    <div className="text-[11px] font-mono-tech uppercase tracking-wider text-[#38bdf8]">
                      Active Pairing Code · Scan QR or Share Code
                    </div>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <span
                        data-testid="active-pairing-code"
                        className="font-mono-tech text-2xl sm:text-3xl font-bold tracking-[0.26em] text-[#facc15]"
                      >
                        {lobby.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(lobby.code, 'code')}
                        className="px-2.5 py-1.5 rounded bg-[#16273d] hover:bg-[#1e3756] border border-[#2d4868] text-xs text-[#e2e8f0] flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'code' ? (
                          <Check className="w-3.5 h-3.5 text-[#22c55e]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'code' ? 'Copied' : 'Code'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(`${window.location.origin}/?join=${lobby.code}`, 'link')
                        }
                        className="px-2.5 py-1.5 rounded bg-[#16273d] hover:bg-[#1e3756] border border-[#2d4868] text-xs text-[#e2e8f0] flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'link' ? (
                          <Check className="w-3.5 h-3.5 text-[#22c55e]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'link' ? 'Link Copied' : 'Invite Link'}</span>
                      </button>
                      {onOpenFriends && (
                        <button
                          type="button"
                          onClick={onOpenFriends}
                          className="px-2.5 py-1.5 rounded bg-[#22c55e]/20 hover:bg-[#22c55e]/30 border border-[#22c55e]/60 text-xs font-semibold text-[#86efac] flex items-center gap-1 cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Invite Friends</span>
                        </button>
                      )}
                    </div>
                    <div className="text-xs text-[#94a3b8]">
                      Mode: <strong className="text-[#f8fafc]">{GAME_MODES[lobby.mode].name}</strong> · Round {lobby.round} · {players.length}/12 Housemates
                    </div>
                  </div>
                </div>

                {/* Host Mode Selector when Waiting */}
                {isHost && lobby.status === 'waiting' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.values(GAME_MODES) as Array<(typeof GAME_MODES)[GameModeId]>).map(
                      (m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onChangeMode(m.id)}
                          className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer whitespace-nowrap ${
                            lobby.mode === m.id
                              ? 'bg-[#38bdf8] text-[#08101c] font-semibold'
                              : 'bg-[#0d1420] text-[#cbd5e1] border border-[#243247] hover:border-[#475569]'
                          }`}
                        >
                          {m.name}
                        </button>
                      ),
                    )}
                  </div>
                )}

                {/* Connected Housemates Roster */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-tech">
                    <span className="uppercase tracking-wider text-[#94a3b8]">
                      Housemates ({players.length}/12)
                    </span>
                    {startReadiness && lobby.status === 'waiting' && (
                      <span
                        className={
                          startReadiness.notReadyNames.length === 0
                            ? 'text-[#4ade80]'
                            : 'text-[#facc15]'
                        }
                      >
                        Ready {startReadiness.readyCount}/{startReadiness.totalCount}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {players.map((p) => {
                      const pIsHost = p.uid === lobby.hostUid;
                      return (
                        <div
                          key={p.uid}
                          className={`px-3 py-2 rounded bg-[#0d1420] border flex items-center justify-between gap-2 ${
                            p.ready ? 'border-[#22c55e]/55' : 'border-[#f59e0b]/45'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <PlayerAvatar
                              avatar={p.photoURL}
                              name={p.displayName}
                              uid={p.uid}
                              size="sm"
                            />
                            <span className="text-xs font-medium text-[#f8fafc] truncate">
                              {p.displayName}
                            </span>
                            {pIsHost && <Crown className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onAddFriendByUid &&
                              profile &&
                              p.uid !== profile.uid &&
                              !friendUids.includes(p.uid) && (
                                <button
                                  type="button"
                                  disabled={busyAction === `add_${p.uid}`}
                                  onClick={async () => {
                                    setBusyAction(`add_${p.uid}`);
                                    setLocalError(null);
                                    try {
                                      await onAddFriendByUid(p.uid);
                                    } catch (err) {
                                      setLocalError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Could not send friend request.',
                                      );
                                    } finally {
                                      setBusyAction(null);
                                    }
                                  }}
                                  title={`Add ${p.displayName} as Friend`}
                                  className="px-1.5 py-0.5 rounded bg-[#0ea5e9]/20 hover:bg-[#0ea5e9]/35 border border-[#38bdf8]/50 text-[#7dd3fc] text-[10px] font-semibold flex items-center gap-0.5 cursor-pointer"
                                >
                                  <UserPlus className="w-3 h-3" />
                                  <span>Add</span>
                                </button>
                              )}
                            <span
                              className={`text-[10px] font-mono-tech uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                p.ready
                                  ? 'bg-[#14532d]/80 text-[#86efac]'
                                  : 'bg-[#451a03]/80 text-[#fde047]'
                              }`}
                            >
                              {p.ready ? 'Ready' : 'Not Ready'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {lobby.status === 'waiting' && startReadiness && startReadiness.notReadyNames.length > 0 && (
                    <div className="px-3 py-2 rounded bg-[#2a1f0b] border border-[#f59e0b]/50 text-[11px] text-[#fde68a]">
                      Waiting for <strong className="text-white">{startReadiness.notReadyNames.join(', ')}</strong> to tap{' '}
                      <strong className="text-white">Mark Ready</strong> before the match can start.
                    </div>
                  )}
                </div>

                {/* Live Lobby Feed + Quick Chat */}
                <div className="rounded bg-[#090e18] border border-[#1f2b3d] p-2.5 space-y-2">
                  <div className="max-h-28 overflow-y-auto house-scroll space-y-1 text-xs">
                    {events.length === 0 ? (
                      <div className="text-[#64748b]">No Kuya announcements yet.</div>
                    ) : (
                      events.map((ev) => (
                        <div key={ev.id} className="text-[#cbd5e1] leading-snug">
                          <span className="font-mono-tech text-[10px] text-[#38bdf8] mr-1.5">
                            [{ev.type.toUpperCase()}]
                          </span>
                          {ev.text}
                        </div>
                      ))
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!chatInput.trim()) return;
                      void onSendChat(chatInput.trim());
                      setChatInput('');
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Send message to Housemates..."
                      maxLength={140}
                      className="flex-1 px-2.5 py-1.5 rounded bg-[#111927] border border-[#2b3b52] text-xs text-[#f8fafc] placeholder:text-[#64748b] focus:outline-none focus:border-[#38bdf8]"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      className="px-2.5 py-1.5 rounded bg-[#16273d] hover:bg-[#1e3756] text-[#38bdf8] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>

                {/* Lobby Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void onLeaveLobby()}
                    className="px-3.5 py-2 rounded bg-[#2b141a] hover:bg-[#421d26] border border-[#7f1d1d] text-xs font-medium text-[#fecaca] cursor-pointer"
                  >
                    Leave Room
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {matchInProgress ? (
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-5 py-2 rounded bg-[#22c55e] hover:bg-[#4ade80] text-[#06130b] font-display font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-4 h-4" />
                        <span>Enter Live Match</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          data-testid="lobby-ready-btn"
                          onClick={() => void onToggleReady()}
                          className={`px-4 py-2 rounded text-xs font-semibold cursor-pointer ${
                            myLobbyPlayer?.ready
                              ? 'bg-[#14532d] text-[#dcfce7] border border-[#22c55e]'
                              : 'bg-[#1d4ed8] hover:bg-[#2563eb] text-white border border-[#60a5fa]'
                          }`}
                        >
                          {myLobbyPlayer?.ready ? '✓ Ready!' : 'Mark Ready'}
                        </button>

                        {isHost && startReadiness && (
                          <button
                            type="button"
                            data-testid="start-multiplayer-match-btn"
                            disabled={!startReadiness.canStart || busyAction === 'start'}
                            onClick={async () => {
                              setLocalError(null);
                              setBusyAction('start');
                              try {
                                await onStartMatch();
                                onClose();
                              } catch (err) {
                                setLocalError(
                                  err instanceof Error ? err.message : 'Unable to start match.',
                                );
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="px-5 py-2 rounded bg-[#facc15] hover:bg-[#fde047] disabled:opacity-45 disabled:cursor-not-allowed text-[#08101c] font-display font-semibold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-4 h-4" />
                            <span>
                              {busyAction === 'start'
                                ? 'Starting...'
                                : startReadiness.canStart
                                  ? 'Start Match'
                                  : startReadiness.reason}
                            </span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </GamePanelShell>
  );
};
