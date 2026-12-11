import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { sanitizeChibiConfig } from '../engine/chibiConfig';
import {
  generateSafeHousemateUsername,
  isExternalHttpUrl,
  sanitizePublicPhotoURL,
  sanitizeUsernameInput,
} from '../engine/avatarConfig';
import {
  GAME_MODES,
  assignMatchRolesAndTasks,
  canHostStartMatch,
  createDefaultStats,
  evaluateMatchOutcome,
  generatePairingCode,
  normalizePairingCode,
  tallyEvictionVotes,
  type GameModeId,
  type LobbyEventRecord,
  type LobbyPlayerRecord,
  type LobbyRecord,
  type PlayerStats,
  type SabotageKind,
  type UserProfileRecord,
} from '../engine/gameModes';
import type { ChibiCharacterConfig, PlayerTelemetry } from '../engine/types';

function clampStr(value: string, maxLen: number, fallback = ''): string {
  const trimmed = (value || fallback).trim();
  return trimmed.slice(0, maxLen);
}

function sanitizeStats(raw: unknown): PlayerStats {
  const def = createDefaultStats();
  if (!raw || typeof raw !== 'object') return def;
  const s = raw as Partial<PlayerStats>;
  const safeNum = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(999999, Math.round(v)) : 0;
  return {
    gamesPlayed: safeNum(s.gamesPlayed),
    wins: safeNum(s.wins),
    tasksCompleted: safeNum(s.tasksCompleted),
    violations: safeNum(s.violations),
    seekerWins: safeNum(s.seekerWins),
    impostorWins: safeNum(s.impostorWins),
  };
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(auth);
}

export interface PlayerIdentity {
  uid: string;
  displayName: string;
  photoURL: string;
}

export async function loadOrCreateUserProfile(
  user: User,
  localChibi: ChibiCharacterConfig,
): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfileRecord>;
      const rawName = (data.displayName || '').trim();
      const rawEmail = (data.email || '').trim();
      const rawPhoto = (data.photoURL || '').trim();

      const hasLegacyGooglePhoto = isExternalHttpUrl(rawPhoto);
      const hasLegacyEmail = rawEmail.length > 0;
      const nameLooksLikeGooglePii =
        !rawName ||
        rawName.includes('@') ||
        (Boolean(user.email) && rawName.toLowerCase() === (user.email || '').toLowerCase()) ||
        ((hasLegacyGooglePhoto || hasLegacyEmail) &&
          Boolean(user.displayName) &&
          rawName === (user.displayName || '').trim());

      const safeDisplayName = nameLooksLikeGooglePii
        ? generateSafeHousemateUsername(user.uid, data.chibiConfig?.name)
        : clampStr(sanitizeUsernameInput(rawName, generateSafeHousemateUsername(user.uid)), 50, 'Housemate');
      const safePhotoURL = sanitizePublicPhotoURL(rawPhoto, user.uid);
      const safeChibi = sanitizeChibiConfig(data.chibiConfig ?? localChibi);
      const safeStats = sanitizeStats(data.stats);

      const profile: UserProfileRecord = {
        uid: user.uid,
        displayName: safeDisplayName,
        email: '',
        photoURL: safePhotoURL,
        chibiConfig: safeChibi,
        stats: safeStats,
      };

      // Automatically scrub any legacy Gmail email, Google real name, or Google photo URL in Firestore
      if (hasLegacyEmail || hasLegacyGooglePhoto || nameLooksLikeGooglePii || rawPhoto !== safePhotoURL) {
        await updateDoc(ref, {
          displayName: safeDisplayName,
          email: '',
          photoURL: safePhotoURL,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      return profile;
    }

    const safeUsername = generateSafeHousemateUsername(user.uid, localChibi.name);
    const safeAvatar = sanitizePublicPhotoURL('', user.uid);
    const profile: UserProfileRecord = {
      uid: user.uid,
      displayName: safeUsername,
      email: '',
      photoURL: safeAvatar,
      chibiConfig: sanitizeChibiConfig({
        ...localChibi,
        name: clampStr(safeUsername, 18, 'Housemate'),
      }),
      stats: createDefaultStats(),
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfileChibi(
  uid: string,
  displayName: string,
  _email: string,
  photoURL: string,
  chibiConfig: ChibiCharacterConfig,
  stats: PlayerStats,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampStr(sanitizeUsernameInput(displayName, 'Housemate'), 50, 'Housemate'),
      email: '',
      photoURL: sanitizePublicPhotoURL(photoURL, uid),
      chibiConfig: sanitizeChibiConfig(chibiConfig),
      stats: sanitizeStats(stats),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Updates the player's custom in-game username and custom profile picture across
 * their private profile, public presence card, and active multiplayer lobby (if any).
 * Never stores or exposes Gmail info.
 */
export async function updateUserIdentity(
  uid: string,
  displayName: string,
  photoURL: string,
  activeLobbyCode?: string | null,
): Promise<{ displayName: string; photoURL: string }> {
  const safeName = clampStr(sanitizeUsernameInput(displayName, 'Housemate'), 50, 'Housemate');
  const safeAvatar = sanitizePublicPhotoURL(photoURL, uid);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: safeName,
      email: '',
      photoURL: safeAvatar,
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'publicProfiles', uid), {
      displayName: safeName,
      photoURL: safeAvatar,
      updatedAt: serverTimestamp(),
    }).catch(() => {});

    if (activeLobbyCode) {
      const code = normalizePairingCode(activeLobbyCode);
      if (code.length === 6) {
        await updateDoc(doc(db, 'lobbies', code, 'players', uid), {
          displayName: safeName,
          photoURL: safeAvatar,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }

    return { displayName: safeName, photoURL: safeAvatar };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function buildInitialPlayerDoc(
  identity: PlayerIdentity,
  chibiConfig: ChibiCharacterConfig,
  telemetry: PlayerTelemetry,
): LobbyPlayerRecord {
  const name = clampStr(
    sanitizeUsernameInput(identity.displayName || chibiConfig.name, 'Housemate'),
    50,
    'Housemate',
  );
  return {
    uid: identity.uid,
    displayName: name,
    photoURL: sanitizePublicPhotoURL(identity.photoURL, identity.uid),
    chibiConfig: sanitizeChibiConfig(chibiConfig),
    role: 'housemate',
    alive: true,
    caught: false,
    ready: false,
    x: Number(telemetry.x.toFixed(2)),
    y: Number(telemetry.y.toFixed(2)),
    z: Number(telemetry.z.toFixed(2)),
    yaw: Number(telemetry.yaw.toFixed(3)),
    crouching: telemetry.crouching,
    posture: telemetry.posture,
    pose: telemetry.pose ?? 'none',
    jumping: !telemetry.grounded || telemetry.y > 0.08,
    sprinting: Boolean(telemetry.sprinting),
    roomId: telemetry.roomId,
    violations: 0,
    assignedTaskIds: [],
    completedTaskIds: [],
    voteTargetUid: '',
    lastKillAtMs: 0,
  };
}

export async function createMultiplayerLobby(
  identity: PlayerIdentity,
  chibiConfig: ChibiCharacterConfig,
  telemetry: PlayerTelemetry,
  mode: GameModeId,
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generatePairingCode();
    const lobbyRef = doc(db, 'lobbies', code);
    try {
      const existingSnap = await getDoc(lobbyRef);
      if (existingSnap.exists()) continue;

      const hostName = clampStr(
        sanitizeUsernameInput(identity.displayName || chibiConfig.name, 'Housemate'),
        50,
        'Housemate',
      );
      const lobbyPayload: LobbyRecord = {
        code,
        hostUid: identity.uid,
        hostName,
        mode,
        status: 'waiting',
        round: 1,
        maxPlayers: 12,
        phaseEndsAtMs: 0,
        countdownEndsAtMs: 0,
        winner: '',
        winnerReason: '',
        sabotage: 'none',
        sabotageEndsAtMs: 0,
        meetingCallerUid: '',
        meetingCallerName: '',
        meetingReason: '',
        totalTasksGoal: 0,
        tasksCompletedCount: 0,
        announcement: `Welcome to Bahay ni Kuya! Room ${code} is open.`,
      };

      await setDoc(lobbyRef, {
        ...lobbyPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const playerDoc = buildInitialPlayerDoc(identity, chibiConfig, telemetry);
      playerDoc.ready = true;
      await setDoc(doc(db, 'lobbies', code, 'players', identity.uid), {
        ...playerDoc,
        updatedAt: serverTimestamp(),
      });

      const eventId = `evt_${Date.now()}`;
      await setDoc(doc(db, 'lobbies', code, 'events', eventId), {
        id: eventId,
        senderUid: identity.uid,
        senderName: hostName,
        type: 'kuya',
        text: `Kuya opened Room ${code} (${GAME_MODES[mode].name}). Share the Pairing Code or QR!`,
        createdAt: serverTimestamp(),
      });

      return code;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `lobbies/${code}`);
    }
  }
  throw new Error('Could not allocate a unique pairing code. Please try again.');
}

export async function joinMultiplayerLobby(
  rawCode: string,
  identity: PlayerIdentity,
  chibiConfig: ChibiCharacterConfig,
  telemetry: PlayerTelemetry,
): Promise<string> {
  const code = normalizePairingCode(rawCode);
  if (code.length !== 6) {
    throw new Error('Enter a valid 6-character Pairing Code.');
  }
  const lobbyRef = doc(db, 'lobbies', code);
  try {
    const snap = await getDoc(lobbyRef);
    if (!snap.exists()) {
      throw new Error(`No active PBB House room found for code "${code}".`);
    }
    const playerDoc = buildInitialPlayerDoc(identity, chibiConfig, telemetry);
    await setDoc(doc(db, 'lobbies', code, 'players', identity.uid), {
      ...playerDoc,
      updatedAt: serverTimestamp(),
    });

    const eventId = `evt_${Date.now()}_${identity.uid.slice(0, 6)}`;
    await setDoc(doc(db, 'lobbies', code, 'events', eventId), {
      id: eventId,
      senderUid: identity.uid,
      senderName: playerDoc.displayName,
      type: 'kuya',
      text: `${playerDoc.displayName} entered Bahay ni Kuya!`,
      createdAt: serverTimestamp(),
    });

    return code;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('No active PBB House room')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `lobbies/${code}/players/${identity.uid}`);
  }
}

export async function leaveMultiplayerLobby(code: string, uid: string): Promise<void> {
  const cleanCode = normalizePairingCode(code);
  try {
    await deleteDoc(doc(db, 'lobbies', cleanCode, 'players', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `lobbies/${cleanCode}/players/${uid}`);
  }
}

export function subscribeLobbySession(
  rawCode: string,
  onLobby: (lobby: LobbyRecord | null) => void,
  onPlayers: (players: LobbyPlayerRecord[]) => void,
  onEvents: (events: LobbyEventRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const code = normalizePairingCode(rawCode);
  const unsubLobby = onSnapshot(
    doc(db, 'lobbies', code),
    (snap) => {
      onLobby(snap.exists() ? (snap.data() as LobbyRecord) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `lobbies/${code}`);
      } catch (e) {
        onError(e as Error);
      }
    },
  );

  const playersQuery = query(collection(db, 'lobbies', code, 'players'), limit(12));
  const unsubPlayers = onSnapshot(
    playersQuery,
    (snap) => {
      const list: LobbyPlayerRecord[] = [];
      snap.forEach((d) => list.push(d.data() as LobbyPlayerRecord));
      onPlayers(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `lobbies/${code}/players`);
      } catch (e) {
        onError(e as Error);
      }
    },
  );

  const eventsQuery = query(
    collection(db, 'lobbies', code, 'events'),
    orderBy('createdAt', 'desc'),
    limit(20),
  );
  const unsubEvents = onSnapshot(
    eventsQuery,
    (snap) => {
      const list: LobbyEventRecord[] = [];
      snap.forEach((d) => list.push(d.data() as LobbyEventRecord));
      onEvents(list.reverse());
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `lobbies/${code}/events`);
      } catch (e) {
        onError(e as Error);
      }
    },
  );

  return () => {
    unsubLobby();
    unsubPlayers();
    unsubEvents();
  };
}

export async function publishPlayerTransform(
  code: string,
  uid: string,
  telemetry: PlayerTelemetry,
  chibiConfig?: ChibiCharacterConfig,
): Promise<void> {
  const path = `lobbies/${code}/players/${uid}`;
  const payload: Record<string, unknown> = {
    x: Number(Math.max(-39, Math.min(59, telemetry.x)).toFixed(2)),
    y: Number(Math.max(-4, Math.min(19, telemetry.y)).toFixed(2)),
    z: Number(Math.max(-39, Math.min(39, telemetry.z)).toFixed(2)),
    yaw: Number(telemetry.yaw.toFixed(3)),
    crouching: telemetry.crouching,
    posture: telemetry.posture,
    pose: telemetry.pose ?? 'none',
    jumping: !telemetry.grounded || telemetry.y > 0.08,
    sprinting: Boolean(telemetry.sprinting),
    roomId: clampStr(telemetry.roomId, 32, 'living'),
    updatedAt: serverTimestamp(),
  };
  if (chibiConfig) {
    payload.chibiConfig = sanitizeChibiConfig(chibiConfig);
  }
  try {
    await updateDoc(doc(db, 'lobbies', code, 'players', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setPlayerReady(code: string, uid: string, ready: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbies', code, 'players', uid), {
      ready,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}/players/${uid}`);
  }
}

export async function changeLobbyMode(code: string, mode: GameModeId): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbies', code), {
      mode,
      announcement: `Host selected ${GAME_MODES[mode].name}.`,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}`);
  }
}

export async function sendLobbyEvent(
  code: string,
  senderUid: string,
  senderName: string,
  type: LobbyEventRecord['type'],
  text: string,
): Promise<void> {
  const id = `evt_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const path = `lobbies/${code}/events/${id}`;
  try {
    await setDoc(doc(db, 'lobbies', code, 'events', id), {
      id,
      senderUid,
      senderName: clampStr(senderName, 50, 'Housemate'),
      type,
      text: clampStr(text, 220, '...'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function startMultiplayerMatch(
  code: string,
  mode: GameModeId,
  players: LobbyPlayerRecord[],
  currentRound: number,
  hostUid: string,
  hostName: string,
): Promise<void> {
  const readiness = canHostStartMatch(mode, players);
  if (!readiness.canStart) {
    throw new Error(
      readiness.notReadyNames.length > 0
        ? `Cannot start yet — waiting for ${readiness.notReadyNames.join(', ')} to mark Ready.`
        : readiness.reason,
    );
  }

  const meta = GAME_MODES[mode];
  const uids = players.map((p) => p.uid);
  const assignment = assignMatchRolesAndTasks(uids, mode);
  const nowMs = Date.now();
  const countdownEndsAtMs = nowMs + meta.countdownSeconds * 1000;
  const phaseEndsAtMs =
    meta.durationSeconds > 0 ? countdownEndsAtMs + meta.durationSeconds * 1000 : 0;

  try {
    const batch = writeBatch(db);
    for (const p of players) {
      batch.update(doc(db, 'lobbies', code, 'players', p.uid), {
        role: assignment.rolesByUid[p.uid] ?? 'housemate',
        alive: true,
        caught: false,
        pose: 'none',
        violations: 0,
        assignedTaskIds: assignment.tasksByUid[p.uid] ?? [],
        completedTaskIds: [],
        voteTargetUid: '',
        lastKillAtMs: 0,
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'lobbies', code), {
      mode,
      status: mode === 'free_roam' ? 'playing' : 'countdown',
      round: currentRound,
      countdownEndsAtMs,
      phaseEndsAtMs,
      winner: '',
      winnerReason: '',
      sabotage: 'none',
      sabotageEndsAtMs: 0,
      meetingCallerUid: '',
      meetingCallerName: '',
      meetingReason: '',
      totalTasksGoal: assignment.totalTasksGoal,
      tasksCompletedCount: 0,
      announcement:
        mode === 'hide_and_seek'
          ? `Hide & Seek begins! Hiders have ${meta.countdownSeconds}s to hide across Bahay ni Kuya!`
          : mode === 'freeze_tag'
            ? `Freeze Tag begins! Runners have ${meta.countdownSeconds}s head start before IT is released!`
            : mode === 'impostor'
              ? 'Secret Housemate round starting! Complete Weekly Tasks and watch for suspicious moves.'
              : mode === 'task_rush'
                ? 'Ligtask Rush starting! Finish all Weekly Tasks before time expires!'
                : mode === 'golden_medallion'
                  ? 'Golden Medallion Hunt! Find hidden gold medallions around Bahay ni Kuya!'
                  : mode === 'kuya_says'
                    ? 'Kuya Says: Move on GALAW (Green), freeze dead on HINTO (Red)!'
                    : 'Free Roam Tour live inside Bahay ni Kuya!',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await sendLobbyEvent(
      code,
      hostUid,
      hostName,
      'kuya',
      `Kuya started Round ${currentRound}: ${meta.name}!`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lobbies/${code}`);
  }
}

export async function transitionCountdownToPlaying(code: string, mode: GameModeId): Promise<void> {
  const meta = GAME_MODES[mode];
  const nowMs = Date.now();
  try {
    await updateDoc(doc(db, 'lobbies', code), {
      status: 'playing',
      phaseEndsAtMs: meta.durationSeconds > 0 ? nowMs + meta.durationSeconds * 1000 : 0,
      announcement:
        mode === 'hide_and_seek'
          ? 'Countdown over — Seeker is released! Stay hidden!'
          : mode === 'freeze_tag'
            ? 'IT is loose! Dodge tags and rescue frozen teammates!'
            : mode === 'golden_medallion'
              ? 'Medallions are live across Bahay ni Kuya — hunt them down!'
              : mode === 'kuya_says'
                ? 'Kuya Says is LIVE! Watch the signal — freeze on RED!'
                : `${meta.name} is now LIVE!`,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}`);
  }
}

export async function completeLobbyTask(
  code: string,
  player: LobbyPlayerRecord,
  taskId: string,
  taskTitle: string,
  lobby: LobbyRecord,
  allPlayers: LobbyPlayerRecord[],
): Promise<void> {
  if (player.completedTaskIds.includes(taskId)) return;
  const nextCompleted = [...player.completedTaskIds, taskId].slice(0, 12);
  try {
    await updateDoc(doc(db, 'lobbies', code, 'players', player.uid), {
      completedTaskIds: nextCompleted,
      updatedAt: serverTimestamp(),
    });

    // Impostor fake tasks stay private for cover and do not advance crew task progress
    if (player.role === 'impostor') {
      return;
    }

    const updatedPlayers = allPlayers.map((p) =>
      p.uid === player.uid ? { ...p, completedTaskIds: nextCompleted } : p,
    );

    const isIndividualRace =
      lobby.mode === 'golden_medallion' || lobby.mode === 'kuya_says';
    const nextTotal = isIndividualRace
      ? Math.max(0, ...updatedPlayers.map((p) => p.completedTaskIds.length))
      : updatedPlayers
          .filter((p) => p.role !== 'impostor')
          .reduce((acc, p) => acc + p.completedTaskIds.length, 0);

    const remainingMs = lobby.phaseEndsAtMs > 0 ? lobby.phaseEndsAtMs - Date.now() : 999999;
    const outcome = evaluateMatchOutcome(
      lobby.mode,
      updatedPlayers,
      lobby.totalTasksGoal,
      nextTotal,
      remainingMs,
    );

    const actionNoun =
      lobby.mode === 'golden_medallion'
        ? `claimed ${taskTitle} (${nextCompleted.length}/${player.assignedTaskIds.length || lobby.totalTasksGoal})`
        : lobby.mode === 'kuya_says'
          ? `cleared checkpoint "${taskTitle}" (${nextCompleted.length}/${player.assignedTaskIds.length || lobby.totalTasksGoal})`
          : `finished "${taskTitle}"`;

    await updateDoc(doc(db, 'lobbies', code), {
      tasksCompletedCount: Math.min(200, nextTotal),
      ...(outcome.ended
        ? { status: 'ended', winner: outcome.winner, winnerReason: outcome.winnerReason }
        : {}),
      announcement: outcome.ended ? outcome.winnerReason : `${player.displayName} ${actionNoun}!`,
      updatedAt: serverTimestamp(),
    });

    await sendLobbyEvent(
      code,
      player.uid,
      player.displayName,
      'task',
      `${player.displayName} ${actionNoun}!`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}`);
  }
}

export async function performTagOrEliminate(
  code: string,
  actor: LobbyPlayerRecord,
  target: LobbyPlayerRecord,
  lobby: LobbyRecord,
  allPlayers: LobbyPlayerRecord[],
): Promise<void> {
  const isHideSeek = lobby.mode === 'hide_and_seek';
  const isFreezeTag = lobby.mode === 'freeze_tag';
  const nextAlive = isFreezeTag ? true : false;
  const nextCaught = isHideSeek || isFreezeTag ? true : false;

  try {
    await updateDoc(doc(db, 'lobbies', code, 'players', target.uid), {
      alive: nextAlive,
      caught: nextCaught,
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'lobbies', code, 'players', actor.uid), {
      lastKillAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });

    const updatedPlayers = allPlayers.map((p) =>
      p.uid === target.uid ? { ...p, alive: nextAlive, caught: nextCaught } : p,
    );
    const remainingMs = lobby.phaseEndsAtMs > 0 ? lobby.phaseEndsAtMs - Date.now() : 999999;
    const outcome = evaluateMatchOutcome(
      lobby.mode,
      updatedPlayers,
      lobby.totalTasksGoal,
      lobby.tasksCompletedCount,
      remainingMs,
    );

    if (outcome.ended) {
      await updateDoc(doc(db, 'lobbies', code), {
        status: 'ended',
        winner: outcome.winner,
        winnerReason: outcome.winnerReason,
        announcement: outcome.winnerReason,
        updatedAt: serverTimestamp(),
      });
    }

    await sendLobbyEvent(
      code,
      actor.uid,
      actor.displayName,
      isHideSeek || isFreezeTag ? 'tag' : 'eliminate',
      isFreezeTag
        ? `${actor.displayName} froze ${target.displayName}! Teammates can unfreeze them!`
        : isHideSeek
          ? `${actor.displayName} tagged ${target.displayName}!`
          : `${target.displayName} was eliminated inside Bahay ni Kuya!`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}/players/${target.uid}`);
  }
}

export async function performRescuePlayer(
  code: string,
  rescuer: LobbyPlayerRecord,
  target: LobbyPlayerRecord,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbies', code, 'players', target.uid), {
      caught: false,
      updatedAt: serverTimestamp(),
    });
    await sendLobbyEvent(
      code,
      rescuer.uid,
      rescuer.displayName,
      'tag',
      `${rescuer.displayName} rescued and unfroze ${target.displayName}!`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}/players/${target.uid}`);
  }
}

export async function triggerLobbySabotage(
  code: string,
  actorName: string,
  kind: SabotageKind,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbies', code), {
      sabotage: kind,
      sabotageEndsAtMs: kind === 'none' ? 0 : Date.now() + 22000,
      announcement:
        kind === 'lights_out'
          ? 'SABOTAGE: House power cut! Fix at 2F Control Room or wait for backup power!'
          : kind === 'lockdown'
            ? 'SABOTAGE: Emergency Lockdown triggered! Doors sealed for 22s!'
            : `${actorName} restored house systems from the 2F Control Room!`,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}`);
  }
}

export async function callLobbyEmergencyMeeting(
  code: string,
  caller: LobbyPlayerRecord,
  reason: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbies', code), {
      status: 'meeting',
      phaseEndsAtMs: Date.now() + 45000,
      meetingCallerUid: caller.uid,
      meetingCallerName: clampStr(caller.displayName, 50, 'Housemate'),
      meetingReason: clampStr(reason, 160, 'Emergency House Meeting'),
      announcement: `${caller.displayName} called a House Eviction Meeting!`,
      updatedAt: serverTimestamp(),
    });
    await sendLobbyEvent(
      code,
      caller.uid,
      caller.displayName,
      'meeting',
      `${caller.displayName} called a Confession Eviction Vote: ${reason}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}`);
  }
}

export async function submitEvictionVote(
  code: string,
  voterUid: string,
  targetUid: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbies', code, 'players', voterUid), {
      voteTargetUid: clampStr(targetUid, 128, 'SKIP'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}/players/${voterUid}`);
  }
}

export async function resolveEvictionMeeting(
  code: string,
  lobby: LobbyRecord,
  players: LobbyPlayerRecord[],
): Promise<void> {
  const tally = tallyEvictionVotes(players);
  const evictedPlayer = tally.evictedUid
    ? players.find((p) => p.uid === tally.evictedUid) ?? null
    : null;

  try {
    const batch = writeBatch(db);
    for (const p of players) {
      const isNowDead = !p.alive || (evictedPlayer && p.uid === evictedPlayer.uid);
      batch.update(doc(db, 'lobbies', code, 'players', p.uid), {
        voteTargetUid: '',
        ...(evictedPlayer && p.uid === evictedPlayer.uid ? { alive: false } : {}),
        ...(isNowDead ? { caught: true } : {}),
        updatedAt: serverTimestamp(),
      });
    }

    const updatedPlayers = players.map((p) =>
      evictedPlayer && p.uid === evictedPlayer.uid ? { ...p, alive: false } : p,
    );
    const outcome = evaluateMatchOutcome(
      lobby.mode,
      updatedPlayers,
      lobby.totalTasksGoal,
      lobby.tasksCompletedCount,
      180000,
    );

    const summary = evictedPlayer
      ? `${evictedPlayer.displayName} was EVICTED from Bahay ni Kuya! (${
          evictedPlayer.role === 'impostor' ? 'Was an Impostor!' : 'Was an innocent Housemate.'
        })`
      : 'No Housemate was evicted (Tie or Skipped).';

    batch.update(doc(db, 'lobbies', code), {
      status: outcome.ended ? 'ended' : 'playing',
      phaseEndsAtMs: outcome.ended ? 0 : Date.now() + 180000,
      winner: outcome.ended ? outcome.winner : '',
      winnerReason: outcome.ended ? outcome.winnerReason : '',
      meetingCallerUid: '',
      meetingCallerName: '',
      meetingReason: '',
      announcement: outcome.ended ? outcome.winnerReason : summary,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await sendLobbyEvent(code, lobby.hostUid, 'Kuya', 'kuya', summary);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lobbies/${code}`);
  }
}

export async function resetLobbyToWaiting(
  code: string,
  nextRound: number,
  players: LobbyPlayerRecord[] = [],
  hostUid = '',
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const p of players) {
      batch.update(doc(db, 'lobbies', code, 'players', p.uid), {
        ready: hostUid ? p.uid === hostUid : p.ready,
        alive: true,
        caught: false,
        pose: 'none',
        voteTargetUid: '',
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'lobbies', code), {
      status: 'waiting',
      round: nextRound,
      winner: '',
      winnerReason: '',
      sabotage: 'none',
      sabotageEndsAtMs: 0,
      phaseEndsAtMs: 0,
      countdownEndsAtMs: 0,
      announcement: `Ready for Round ${nextRound}! Everyone mark Ready before Host starts.`,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}`);
  }
}

export async function concludeLobbyMatch(
  code: string,
  hostUid: string,
  winner: string,
  winnerReason: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'lobbies', code), {
      status: 'ended',
      winner: clampStr(winner, 50, 'housemates'),
      winnerReason: clampStr(winnerReason, 220, 'Round Complete'),
      announcement: clampStr(winnerReason, 240, 'Round Complete'),
      updatedAt: serverTimestamp(),
    });
    await sendLobbyEvent(code, hostUid, 'Kuya', 'kuya', winnerReason);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}`);
  }
}

export async function recordViolationInLobby(
  code: string,
  player: LobbyPlayerRecord,
  reason: string,
  lobby?: LobbyRecord,
  allPlayers?: LobbyPlayerRecord[],
): Promise<void> {
  const nextViolations = Math.min(99, player.violations + 1);
  const eliminatedByKuya = lobby?.mode === 'kuya_says' && nextViolations >= 3;
  try {
    await updateDoc(doc(db, 'lobbies', code, 'players', player.uid), {
      violations: nextViolations,
      ...(eliminatedByKuya ? { alive: false } : {}),
      updatedAt: serverTimestamp(),
    });

    if (eliminatedByKuya && lobby && allPlayers) {
      const updatedPlayers = allPlayers.map((p) =>
        p.uid === player.uid ? { ...p, violations: nextViolations, alive: false } : p,
      );
      const remainingMs = lobby.phaseEndsAtMs > 0 ? lobby.phaseEndsAtMs - Date.now() : 999999;
      const outcome = evaluateMatchOutcome(
        lobby.mode,
        updatedPlayers,
        lobby.totalTasksGoal,
        lobby.tasksCompletedCount,
        remainingMs,
      );
      if (outcome.ended) {
        await updateDoc(doc(db, 'lobbies', code), {
          status: 'ended',
          winner: outcome.winner,
          winnerReason: outcome.winnerReason,
          announcement: outcome.winnerReason,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await sendLobbyEvent(
      code,
      player.uid,
      player.displayName,
      'violation',
      eliminatedByKuya
        ? `Kuya Says: ${player.displayName} hit 3/3 Red-Light strikes and was EVICTED!`
        : `Book of Infractions: ${player.displayName} logged a violation (${reason}) — Total: ${nextViolations}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lobbies/${code}/players/${player.uid}`);
  }
}
