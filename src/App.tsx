import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from './firebase';
import { AccountLobbyModal } from './components/AccountLobbyModal';
import { BlueprintOverlay } from './components/BlueprintOverlay';
import { CctvConsoleOverlay } from './components/CctvConsoleOverlay';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { ControlRoomModal } from './components/ControlRoomModal';
import { ElevatorPanelModal } from './components/ElevatorPanelModal';
import { FriendsModal } from './components/FriendsModal';
import { GameInviteToast } from './components/GameInviteToast';
import { GameModeHud, type SoloChallengeState } from './components/GameModeHud';
import { HandbookModal } from './components/HandbookModal';
import { HudOverlay, type RadarMarker } from './components/HudOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PauseModal } from './components/PauseModal';
import { ProfileCustomizerModal } from './components/ProfileCustomizerModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleOverlay } from './components/TitleOverlay';
import { UpdateBroadcastModal } from './components/UpdateBroadcastModal';
import { UpdateNotificationBanner } from './components/UpdateNotificationBanner';
import { MatchOutcomeModal, VotingMeetingModal } from './components/VotingMeetingModal';
import { HouseEngine, type GameActionKind } from './engine/HouseEngine';
import { loadSavedChibiConfig, saveChibiConfig } from './engine/chibiConfig';
import {
  loadSavedUserSettings,
  saveUserSettings,
  type UserSettings,
} from './engine/userSettings';
import {
  GAME_MODES,
  HOUSE_TASKS,
  assignMatchRolesAndTasks,
  canAccessControlRoomPanels,
  evaluateMatchOutcome,
  getKuyaLightState,
  parseJoinCodeFromUrl,
  type GameModeId,
  type LobbyEventRecord,
  type LobbyPlayerRecord,
  type LobbyRecord,
  type SabotageKind,
  type UserProfileRecord,
} from './engine/gameModes';
import {
  applyLightingPreset,
  createInitialHouseSystems,
  setRoomBrightness,
  toggleDoorLockGroup,
  toggleRoomLight,
} from './engine/houseControls';
import { CCTV_CAMERAS, ROOMS, ROOM_MAP } from './engine/houseLayout';
import type {
  ActivePanel,
  AppViewMode,
  CameraMode,
  CctvUiState,
  ChibiCharacterConfig,
  DoorLockGroup,
  HouseSystemsState,
  LightingPresetId,
  PlayerTelemetry,
  RoomId,
} from './engine/types';
import {
  callLobbyEmergencyMeeting,
  changeLobbyMode,
  completeLobbyTask,
  concludeLobbyMatch,
  createMultiplayerLobby,
  joinMultiplayerLobby,
  leaveMultiplayerLobby,
  loadOrCreateUserProfile,
  performRescuePlayer,
  performTagOrEliminate,
  publishPlayerTransform,
  recordViolationInLobby,
  resetLobbyToWaiting,
  resolveEvictionMeeting,
  saveUserProfileChibi,
  sendLobbyEvent,
  setPlayerReady,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  startMultiplayerMatch,
  submitEvictionVote,
  subscribeLobbySession,
  transitionCountdownToPlaying,
  triggerLobbySabotage,
  updateUserIdentity,
} from './services/firebaseService';
import {
  getEffectivePresenceStatus,
  normalizeFriendCode,
  type FriendEdgeRecord,
  type FriendRequestRecord,
  type GameInviteRecord,
  type PresenceStatus,
  type PublicPlayerProfile,
} from './engine/friendsTypes';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  declineFriendRequest,
  ensurePublicProfileAndFriendCode,
  publishPresenceHeartbeat,
  removeFriend,
  respondToGameInvite,
  sendFriendRequestByCode,
  sendFriendRequestByUid,
  sendGameInvite,
  setPresenceOffline,
  subscribeFriendPresences,
  subscribeFriendRequests,
  subscribeFriendsList,
  subscribeIncomingGameInvites,
} from './services/friendsService';
import {
  clearGlobalOnlineHeartbeat,
  ensureRegisteredCountTracked,
  isAppOwnerEmail,
  publishGlobalOnlineHeartbeat,
  publishLiveUpdateAnnouncement,
  subscribeCommunityStats,
  subscribeLatestUpdateAnnouncement,
  type CommunityStats,
  type LiveUpdateAnnouncement,
} from './services/appMetaService';
import {
  applyUpdateAndReload,
  checkForNewDeployedBuild,
  getDismissedAnnouncementTs,
  getDismissedBuildId,
  setDismissedAnnouncementTs,
  setDismissedBuildId,
} from './engine/appUpdate';

const INITIAL_CCTV: CctvUiState = {
  activeCameraId: CCTV_CAMERAS[0].id,
  layout: 'single',
  quadCameraIds: ['cam_living', 'cam_confession', 'cam_activity_north', 'cam_control_room'],
  nightVision: false,
  scanlines: true,
  panOffset: 0,
  tiltOffset: 0,
  zoom: 1.0,
};

const TV_CHANNELS: Array<HouseSystemsState['tvChannel']> = [
  'house_eye',
  'blueprint',
  'schedule',
  'off',
];

const STORAGE_KEY_SYSTEMS = 'pbb_house_systems_v1';

function loadSavedHouseSystems(): HouseSystemsState {
  const defaults = createInitialHouseSystems();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SYSTEMS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<HouseSystemsState>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    const mergedLights = { ...defaults.lights };
    if (parsed.lights && typeof parsed.lights === 'object') {
      for (const room of ROOMS) {
        const savedRoom = parsed.lights[room.id];
        if (
          savedRoom &&
          typeof savedRoom.on === 'boolean' &&
          typeof savedRoom.brightness === 'number' &&
          typeof savedRoom.color === 'string'
        ) {
          mergedLights[room.id] = {
            on: savedRoom.on,
            brightness: Math.max(0, Math.min(100, savedRoom.brightness)),
            color: savedRoom.color,
          };
        }
      }
    }
    return {
      ...defaults,
      masterPower: typeof parsed.masterPower === 'boolean' ? parsed.masterPower : defaults.masterPower,
      activePreset: parsed.activePreset ?? defaults.activePreset,
      daylightIntensity:
        typeof parsed.daylightIntensity === 'number'
          ? Math.max(0, Math.min(100, parsed.daylightIntensity))
          : defaults.daylightIntensity,
      lights: mergedLights,
      doorLocks:
        parsed.doorLocks && typeof parsed.doorLocks === 'object'
          ? { ...defaults.doorLocks, ...parsed.doorLocks }
          : defaults.doorLocks,
      saunaSteam: typeof parsed.saunaSteam === 'boolean' ? parsed.saunaSteam : defaults.saunaSteam,
      tvChannel:
        parsed.tvChannel && TV_CHANNELS.includes(parsed.tvChannel)
          ? parsed.tvChannel
          : defaults.tvChannel,
      treadmillOn: typeof parsed.treadmillOn === 'boolean' ? parsed.treadmillOn : defaults.treadmillOn,
      faucetRunning:
        typeof parsed.faucetRunning === 'boolean' ? parsed.faucetRunning : defaults.faucetRunning,
      confessionSpotlight:
        typeof parsed.confessionSpotlight === 'boolean'
          ? parsed.confessionSpotlight
          : defaults.confessionSpotlight,
      alarmMode: typeof parsed.alarmMode === 'boolean' ? parsed.alarmMode : defaults.alarmMode,
      ambientAudio:
        typeof parsed.ambientAudio === 'boolean' ? parsed.ambientAudio : defaults.ambientAudio,
    };
  } catch {
    return defaults;
  }
}

const STORAGE_KEY_CAMERA = 'pbb_house_camera_mode_v1';

function loadSavedCameraMode(): CameraMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CAMERA);
    if (raw === 'first_person' || raw === 'third_person') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'third_person';
}

const INITIAL_TELEMETRY: PlayerTelemetry = {
  x: ROOM_MAP.living.spawnPoint.x,
  y: 0,
  z: ROOM_MAP.living.spawnPoint.z,
  yaw: ROOM_MAP.living.spawnPoint.yaw,
  roomId: 'living',
  roomName: 'Living Area',
  floor: 1,
  inElevatorCab: false,
  elevatorMoving: false,
  grounded: true,
  sprinting: false,
  crouching: false,
  posture: 'standing',
  postureLabel: null,
  pose: 'none',
  cameraMode: 'third_person',
  holdingPropLabel: null,
  pointerLocked: false,
  interactPrompt: null,
};

function buildSoloChallenge(mode: GameModeId): SoloChallengeState | null {
  if (mode !== 'task_rush' && mode !== 'golden_medallion' && mode !== 'kuya_says') {
    return null;
  }
  const assign = assignMatchRolesAndTasks(['solo_local'], mode);
  const assignedTaskIds = assign.tasksByUid['solo_local'] ?? [];
  const now = Date.now();
  return {
    mode,
    status: 'playing',
    assignedTaskIds,
    completedTaskIds: [],
    startedAtMs: now,
    endsAtMs: now + GAME_MODES[mode].durationSeconds * 1000,
    strikes: 0,
    outcomeText: '',
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HouseEngine | null>(null);

  const [initialJoinCode] = useState<string | null>(() =>
    parseJoinCodeFromUrl(window.location.search),
  );
  const [initialAddFriendCode] = useState<string | null>(() => {
    const raw = new URLSearchParams(window.location.search).get('addfriend');
    const clean = raw ? normalizeFriendCode(raw) : '';
    return clean.length === 8 ? clean : null;
  });
  const [viewMode, setViewMode] = useState<AppViewMode>(() => {
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('autostart') === '1' ||
      parseJoinCodeFromUrl(window.location.search) ||
      params.get('addfriend')
    ) {
      return 'playing';
    }
    return 'title';
  });
  const [activePanel, setActivePanel] = useState<ActivePanel>(() => {
    if (parseJoinCodeFromUrl(window.location.search)) return 'lobby';
    if (new URLSearchParams(window.location.search).get('addfriend')) return 'friends';
    return 'none';
  });
  const [systems, setSystems] = useState<HouseSystemsState>(loadSavedHouseSystems);
  const [userSettings, setUserSettings] = useState<UserSettings>(loadSavedUserSettings);
  const [chibiConfig, setChibiConfig] = useState<ChibiCharacterConfig>(loadSavedChibiConfig);
  const [cameraMode, setCameraMode] = useState<CameraMode>(loadSavedCameraMode);
  const [cctv, setCctv] = useState<CctvUiState>(INITIAL_CCTV);
  const [telemetry, setTelemetry] = useState<PlayerTelemetry>(() => ({
    ...INITIAL_TELEMETRY,
    cameraMode: loadSavedCameraMode(),
  }));
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Firebase Auth, User Profile & Live Multiplayer State
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicPlayerProfile | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Live Friends, Online Presence, Friend Requests & Game Invites State
  const [friends, setFriends] = useState<FriendEdgeRecord[]>([]);
  const [friendPresences, setFriendPresences] = useState<Record<string, PublicPlayerProfile>>({});
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [outgoingFriendRequests, setOutgoingFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [incomingGameInvites, setIncomingGameInvites] = useState<GameInviteRecord[]>([]);
  const [presenceTickMs, setPresenceTickMs] = useState(() => Date.now());

  const [activeLobbyCode, setActiveLobbyCode] = useState<string | null>(null);
  const [lobby, setLobby] = useState<LobbyRecord | null>(null);
  const [lobbyPlayers, setLobbyPlayers] = useState<LobbyPlayerRecord[]>([]);
  const [lobbyEvents, setLobbyEvents] = useState<LobbyEventRecord[]>([]);

  // Solo / Offline Challenge State, Pose Tray, Profile Customizer & Live Updates
  const [soloChallenge, setSoloChallenge] = useState<SoloChallengeState | null>(null);
  const [poseTrayOpen, setPoseTrayOpen] = useState(false);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [communityStats, setCommunityStats] = useState<CommunityStats>({
    registeredCount: 0,
    onlineCount: 0,
    loaded: false,
  });
  const [latestUpdate, setLatestUpdate] = useState<LiveUpdateAnnouncement | null>(null);
  const [dismissedUpdateTs, setDismissedUpdateTs] = useState<number>(() =>
    getDismissedAnnouncementTs(),
  );
  const [newBuildAvailable, setNewBuildAvailable] = useState<{
    buildId: string;
    version: string;
  } | null>(null);
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);
  const [updatePublisherOpen, setUpdatePublisherOpen] = useState(false);

  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;
  const chibiConfigRef = useRef(chibiConfig);
  chibiConfigRef.current = chibiConfig;
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;
  const lobbyRef = useRef(lobby);
  lobbyRef.current = lobby;
  const lobbyPlayersRef = useRef(lobbyPlayers);
  lobbyPlayersRef.current = lobbyPlayers;
  const soloChallengeRef = useRef(soloChallenge);
  soloChallengeRef.current = soloChallenge;

  const canUseControlRoom = canAccessControlRoomPanels(
    telemetry.roomId,
    telemetry.x,
    telemetry.z,
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2800);
  }, []);

  // Online / Offline status tracking
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setPublicProfile(null);
        setFriends([]);
        setFriendPresences({});
        setIncomingFriendRequests([]);
        setOutgoingFriendRequests([]);
        setIncomingGameInvites([]);
        setActiveLobbyCode(null);
        setLobby(null);
        setLobbyPlayers([]);
        setLobbyEvents([]);
        setAuthReady(true);
        return;
      }
      if (!navigator.onLine) {
        setAuthReady(true);
        return;
      }
      try {
        const profile = await loadOrCreateUserProfile(user, chibiConfigRef.current);
        setUserProfile(profile);
        setChibiConfig(profile.chibiConfig);
        const pub = await ensurePublicProfileAndFriendCode(
          user.uid,
          profile.displayName,
          profile.photoURL,
        );
        setPublicProfile(pub);
        void ensureRegisteredCountTracked(user.uid);
        setAuthError(null);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to load profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Live Title Screen Community Stats (Registered + Online) & Live Update Broadcast subscription
  useEffect(() => {
    if (!isOnline) return;
    const unsubStats = subscribeCommunityStats(setCommunityStats);
    const unsubUpdate = subscribeLatestUpdateAnnouncement(setLatestUpdate);
    return () => {
      unsubStats();
      unsubUpdate();
    };
  }, [isOnline]);

  // Global Online Player Heartbeat for Title Screen Online Counter
  useEffect(() => {
    if (!firebaseUser || !isOnline) return;
    const uid = firebaseUser.uid;
    const beat = () => {
      void publishGlobalOnlineHeartbeat(uid);
    };
    beat();
    const id = window.setInterval(beat, 35_000);
    const onUnload = () => {
      void clearGlobalOnlineHeartbeat(uid);
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [firebaseUser, isOnline]);

  // Automatic Deployed Build Update Detection (Service Worker + /version.json check)
  useEffect(() => {
    const onSwUpdate = () => setSwUpdateAvailable(true);
    window.addEventListener('pbb-sw-update-available', onSwUpdate);

    const checkBuild = async () => {
      const remote = await checkForNewDeployedBuild();
      if (remote && remote.buildId !== getDismissedBuildId()) {
        setNewBuildAvailable({ buildId: remote.buildId, version: remote.version });
      }
    };

    const initialTimer = window.setTimeout(() => {
      void checkBuild();
    }, 6000);
    const intervalId = window.setInterval(() => {
      void checkBuild();
    }, 60_000);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkBuild();
      }
    };
    document.addEventListener('visibilitychange', onFocus);

    return () => {
      window.removeEventListener('pbb-sw-update-available', onSwUpdate);
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, []);

  // Periodic tick to recalculate stale online friend statuses & invite expirations
  useEffect(() => {
    const id = window.setInterval(() => setPresenceTickMs(Date.now()), 8000);
    return () => window.clearInterval(id);
  }, []);

  // Live Friends, Requests & Incoming Game Invites subscriptions
  const seenInviteIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!firebaseUser || !isOnline) return;
    const uid = firebaseUser.uid;
    const unsubFriends = subscribeFriendsList(uid, setFriends, () => {});
    const unsubReqs = subscribeFriendRequests(
      uid,
      setIncomingFriendRequests,
      setOutgoingFriendRequests,
      () => {},
    );
    const unsubInvites = subscribeIncomingGameInvites(
      uid,
      (invites) => {
        for (const inv of invites) {
          if (!seenInviteIdsRef.current.has(inv.id)) {
            seenInviteIdsRef.current.add(inv.id);
            engineRef.current?.playActionCue(true);
          }
        }
        setIncomingGameInvites(invites);
      },
      () => {},
    );
    return () => {
      unsubFriends();
      unsubReqs();
      unsubInvites();
    };
  }, [firebaseUser, isOnline]);

  // Live per-friend Online Presence listeners
  const friendUidsKey = useMemo(
    () =>
      friends
        .map((f) => f.friendUid)
        .sort()
        .join(','),
    [friends],
  );
  useEffect(() => {
    if (!firebaseUser || !isOnline || !friendUidsKey) {
      setFriendPresences({});
      return;
    }
    const uids = friendUidsKey.split(',').filter(Boolean);
    return subscribeFriendPresences(uids, setFriendPresences);
  }, [firebaseUser, isOnline, friendUidsKey]);

  // Publish live Online / In-Lobby / In-Game presence heartbeat every 25s + on status change
  useEffect(() => {
    if (!firebaseUser || !userProfile || !publicProfile || !isOnline) return;
    const computePresence = (): {
      status: PresenceStatus;
      roomCode: string;
      roomMode: GameModeId | '';
      roomName: string;
    } => {
      const curLobby = lobbyRef.current;
      if (curLobby) {
        const inMatch =
          curLobby.status === 'playing' ||
          curLobby.status === 'countdown' ||
          curLobby.status === 'meeting';
        return {
          status: inMatch ? 'in_game' : 'in_lobby',
          roomCode: curLobby.code,
          roomMode: curLobby.mode,
          roomName: telemetryRef.current.roomName,
        };
      }
      return {
        status: 'online',
        roomCode: '',
        roomMode: '',
        roomName: telemetryRef.current.roomName,
      };
    };

    const beat = () => {
      const p = computePresence();
      void publishPresenceHeartbeat(
        firebaseUser.uid,
        userProfile.displayName,
        userProfile.photoURL,
        p.status,
        p.roomCode,
        p.roomMode,
        p.roomName,
      );
    };

    beat();
    const id = window.setInterval(beat, 25_000);
    const onBeforeUnload = () => {
      void setPresenceOffline(firebaseUser.uid);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [firebaseUser, userProfile, publicProfile, isOnline, lobby?.code, lobby?.status, lobby?.mode]);

  // Live Firestore Lobby subscription
  useEffect(() => {
    if (!activeLobbyCode || !isOnline) {
      return;
    }
    const unsub = subscribeLobbySession(
      activeLobbyCode,
      (nextLobby) => setLobby(nextLobby),
      (nextPlayers) => setLobbyPlayers(nextPlayers),
      (nextEvents) => setLobbyEvents(nextEvents),
      (err) => {
        showToast(err.message);
      },
    );
    return () => unsub();
  }, [activeLobbyCode, isOnline, showToast]);

  // Sync remote players & task beacons to HouseEngine (either active lobby OR solo challenge)
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    if (lobby && userProfile) {
      engine.syncMultiplayerState(
        lobbyPlayers,
        userProfile.uid,
        lobby.mode,
        lobby.status,
        lobby.sabotage,
      );
      return;
    }

    if (soloChallenge) {
      const soloPlayer: LobbyPlayerRecord = {
        uid: 'solo_local',
        displayName: chibiConfigRef.current.name,
        photoURL: '',
        chibiConfig: chibiConfigRef.current,
        role: 'housemate',
        alive: true,
        caught: false,
        ready: true,
        x: telemetryRef.current.x,
        y: telemetryRef.current.y,
        z: telemetryRef.current.z,
        yaw: telemetryRef.current.yaw,
        crouching: telemetryRef.current.crouching,
        posture: telemetryRef.current.posture,
        roomId: telemetryRef.current.roomId,
        violations: 0,
        assignedTaskIds: soloChallenge.assignedTaskIds,
        completedTaskIds: soloChallenge.completedTaskIds,
        voteTargetUid: '',
        lastKillAtMs: 0,
      };
      engine.syncMultiplayerState(
        [soloPlayer],
        'solo_local',
        soloChallenge.mode,
        soloChallenge.status,
        'none',
      );
      return;
    }

    engine.syncMultiplayerState([], null, 'free_roam', 'waiting', 'none');
  }, [lobby, lobbyPlayers, userProfile, soloChallenge]);

  // Auto-direct ALL players (host + joined guests) straight into gameplay as soon as a match starts
  const prevLobbyStatusForNavRef = useRef<string | null>(null);
  useEffect(() => {
    const status = lobby?.status ?? null;
    const prev = prevLobbyStatusForNavRef.current;
    prevLobbyStatusForNavRef.current = status;
    if (!lobby) return;

    const enteredActiveMatch =
      (status === 'countdown' || status === 'playing') &&
      prev !== 'countdown' &&
      prev !== 'playing';
    if (enteredActiveMatch) {
      document.body.dataset.state = 'playing';
      setViewMode('playing');
      setActivePanel('none');
      setPoseTrayOpen(false);
      engineRef.current?.clearPose();
      showToast(
        status === 'countdown'
          ? `${GAME_MODES[lobby.mode].name} starting — entering Bahay ni Kuya!`
          : `${GAME_MODES[lobby.mode].name} is LIVE!`,
      );
    }
  }, [lobby, showToast]);

  // Live position/yaw/y/jump/crouch/pose transform publishing while in a multiplayer lobby
  const lastPublishedRef = useRef<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    grounded: boolean;
    sprinting: boolean;
    posture: string;
    pose: string;
    roomId: string;
    crouching: boolean;
    atMs: number;
  } | null>(null);

  const publishLiveTransformNow = useCallback(
    (includeChibi = false) => {
      if (!activeLobbyCode || !firebaseUser || !isOnline || viewMode !== 'playing') return;
      const uid = firebaseUser.uid;
      if (!lobbyPlayersRef.current.some((p) => p.uid === uid)) return;
      const t = telemetryRef.current;
      const now = Date.now();
      lastPublishedRef.current = {
        x: t.x,
        y: t.y,
        z: t.z,
        yaw: t.yaw,
        grounded: t.grounded,
        sprinting: t.sprinting,
        posture: t.posture,
        pose: t.pose,
        roomId: t.roomId,
        crouching: t.crouching,
        atMs: now,
      };
      void publishPlayerTransform(
        activeLobbyCode,
        uid,
        t,
        includeChibi ? chibiConfigRef.current : undefined,
      ).catch(() => {});
    },
    [activeLobbyCode, firebaseUser, isOnline, viewMode],
  );

  // Instant push whenever jump, crouch, sit/lie, pose/emote, sprint, or room changes
  useEffect(() => {
    publishLiveTransformNow(false);
  }, [
    publishLiveTransformNow,
    telemetry.grounded,
    telemetry.crouching,
    telemetry.posture,
    telemetry.pose,
    telemetry.sprinting,
    telemetry.roomId,
  ]);

  // Sync updated Chibi appearance to active lobby (debounced) so friends see outfit edits live
  useEffect(() => {
    if (!activeLobbyCode || !firebaseUser || !isOnline) return;
    const timer = window.setTimeout(() => {
      publishLiveTransformNow(true);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [chibiConfig, activeLobbyCode, firebaseUser, isOnline, publishLiveTransformNow]);

  // Smooth periodic movement & vertical jump arc sync while walking/jumping
  useEffect(() => {
    if (!activeLobbyCode || !firebaseUser || !isOnline || viewMode !== 'playing') return;
    const id = window.setInterval(() => {
      const uid = firebaseUser.uid;
      if (!lobbyPlayersRef.current.some((p) => p.uid === uid)) return;
      const t = telemetryRef.current;
      const prev = lastPublishedRef.current;
      const now = Date.now();
      if (prev) {
        const dist = Math.hypot(t.x - prev.x, t.z - prev.z);
        const yDiff = Math.abs(t.y - prev.y);
        const yawDiff = Math.abs(Math.atan2(Math.sin(t.yaw - prev.yaw), Math.cos(t.yaw - prev.yaw)));
        const stateChanged =
          t.posture !== prev.posture ||
          t.pose !== prev.pose ||
          t.grounded !== prev.grounded ||
          t.sprinting !== prev.sprinting ||
          t.roomId !== prev.roomId ||
          t.crouching !== prev.crouching;
        if (!stateChanged && dist < 0.1 && yDiff < 0.06 && yawDiff < 0.12 && now - prev.atMs < 2400) {
          return;
        }
      }
      publishLiveTransformNow(false);
    }, 150);
    return () => window.clearInterval(id);
  }, [activeLobbyCode, firebaseUser, isOnline, viewMode, publishLiveTransformNow]);

  // Host match lifecycle scheduler (countdown, sabotage auto-expiry, phase timeout, meeting tally)
  const hostBusyRef = useRef(false);
  useEffect(() => {
    if (!lobby || !firebaseUser || lobby.hostUid !== firebaseUser.uid || !isOnline) return;
    if (lobby.status === 'waiting' || lobby.status === 'ended') return;

    const id = window.setInterval(() => {
      if (hostBusyRef.current) return;
      const curLobby = lobbyRef.current;
      const curPlayers = lobbyPlayersRef.current;
      if (!curLobby || curLobby.hostUid !== firebaseUser.uid) return;
      const now = Date.now();

      if (curLobby.status === 'countdown' && curLobby.countdownEndsAtMs > 0 && now >= curLobby.countdownEndsAtMs) {
        hostBusyRef.current = true;
        void transitionCountdownToPlaying(curLobby.code, curLobby.mode).finally(() => {
          hostBusyRef.current = false;
        });
        return;
      }

      if (curLobby.status === 'playing') {
        if (curLobby.sabotage !== 'none' && curLobby.sabotageEndsAtMs > 0 && now >= curLobby.sabotageEndsAtMs) {
          hostBusyRef.current = true;
          void triggerLobbySabotage(curLobby.code, 'Backup Power', 'none').finally(() => {
            hostBusyRef.current = false;
          });
          return;
        }
        if (curLobby.phaseEndsAtMs > 0 && now >= curLobby.phaseEndsAtMs) {
          const outcome = evaluateMatchOutcome(
            curLobby.mode,
            curPlayers,
            curLobby.totalTasksGoal,
            curLobby.tasksCompletedCount,
            0,
          );
          if (outcome.ended) {
            hostBusyRef.current = true;
            void concludeLobbyMatch(
              curLobby.code,
              curLobby.hostUid,
              outcome.winner,
              outcome.winnerReason,
            ).finally(() => {
              hostBusyRef.current = false;
            });
          }
          return;
        }
      }

      if (curLobby.status === 'meeting') {
        const alivePlayers = curPlayers.filter((p) => p.alive);
        const allVoted = alivePlayers.length > 0 && alivePlayers.every((p) => Boolean(p.voteTargetUid));
        if (allVoted || (curLobby.phaseEndsAtMs > 0 && now >= curLobby.phaseEndsAtMs)) {
          hostBusyRef.current = true;
          void resolveEvictionMeeting(curLobby.code, curLobby, curPlayers).finally(() => {
            hostBusyRef.current = false;
          });
        }
      }
    }, 450);

    return () => window.clearInterval(id);
  }, [lobby, firebaseUser, isOnline]);

  // Career stats update when a multiplayer match concludes
  const prevMatchStatusRef = useRef<string | null>(null);
  useEffect(() => {
    const status = lobby?.status ?? null;
    const prev = prevMatchStatusRef.current;
    prevMatchStatusRef.current = status;

    if (prev !== 'ended' && status === 'ended' && lobby && userProfile) {
      const localP = lobbyPlayers.find((p) => p.uid === userProfile.uid);
      if (!localP) return;
      const w = lobby.winner.toLowerCase();
      const won =
        (w === 'seeker' && localP.role === 'seeker') ||
        (w === 'hiders' && localP.role === 'hider') ||
        (w === 'impostor' && localP.role === 'impostor') ||
        (w === 'housemates' && localP.role !== 'impostor') ||
        w === localP.displayName.toLowerCase();

      const nextStats = {
        ...userProfile.stats,
        gamesPlayed: userProfile.stats.gamesPlayed + 1,
        wins: userProfile.stats.wins + (won ? 1 : 0),
        tasksCompleted: userProfile.stats.tasksCompleted + localP.completedTaskIds.length,
        violations: userProfile.stats.violations + localP.violations,
        seekerWins: userProfile.stats.seekerWins + (won && localP.role === 'seeker' ? 1 : 0),
        impostorWins: userProfile.stats.impostorWins + (won && localP.role === 'impostor' ? 1 : 0),
      };
      const updatedProfile = { ...userProfile, stats: nextStats };
      setUserProfile(updatedProfile);
      void saveUserProfileChibi(
        updatedProfile.uid,
        updatedProfile.displayName,
        updatedProfile.email,
        updatedProfile.photoURL,
        chibiConfigRef.current,
        nextStats,
      ).catch(() => {});
    }
  }, [lobby, lobbyPlayers, userProfile]);

  // Solo Challenge expiration watcher (Task Rush, Golden Medallion, Kuya Says)
  useEffect(() => {
    if (!soloChallenge || soloChallenge.status !== 'playing') return;
    const id = window.setInterval(() => {
      setSoloChallenge((prev) => {
        if (!prev || prev.status !== 'playing') return prev;
        if (Date.now() >= prev.endsAtMs) {
          const itemLabel =
            prev.mode === 'golden_medallion'
              ? 'Golden Medallions'
              : prev.mode === 'kuya_says'
                ? 'Kuya Checkpoints'
                : 'Weekly Tasks';
          showToast(
            `Time expired! Finished ${prev.completedTaskIds.length}/${prev.assignedTaskIds.length} ${itemLabel}.`,
          );
          return {
            ...prev,
            status: 'ended',
            outcomeText: `Time's up! Completed ${prev.completedTaskIds.length}/${prev.assignedTaskIds.length} ${itemLabel}.`,
          };
        }
        return prev;
      });
    }, 350);
    return () => window.clearInterval(id);
  }, [soloChallenge, showToast]);

  // Kuya Says: Red Light / Green Light movement detector (Solo + Multiplayer)
  const kuyaLastPosRef = useRef<{ x: number; z: number } | null>(null);
  const kuyaRedEnteredMsRef = useRef<number | null>(null);
  const kuyaLastStrikeMsRef = useRef<number>(0);

  useEffect(() => {
    const isMultiKuya =
      Boolean(
        lobby &&
          lobby.mode === 'kuya_says' &&
          lobby.status === 'playing' &&
          userProfile &&
          lobbyPlayers.some((p) => p.uid === userProfile.uid && p.alive),
      );
    const isSoloKuya =
      !isMultiKuya &&
      Boolean(soloChallenge && soloChallenge.mode === 'kuya_says' && soloChallenge.status === 'playing');

    if (viewMode !== 'playing' || activePanel !== 'none' || (!isMultiKuya && !isSoloKuya)) {
      kuyaLastPosRef.current = null;
      kuyaRedEnteredMsRef.current = null;
      return;
    }

    const id = window.setInterval(() => {
      const now = Date.now();
      const curLobby = lobbyRef.current;
      const curSolo = soloChallengeRef.current;
      const seedMs = isMultiKuya && curLobby
        ? Math.max(0, curLobby.phaseEndsAtMs - GAME_MODES.kuya_says.durationSeconds * 1000)
        : curSolo
          ? curSolo.startedAtMs
          : now;
      const light = getKuyaLightState(now, seedMs);
      const t = telemetryRef.current;

      if (light.phase !== 'red') {
        kuyaRedEnteredMsRef.current = null;
        kuyaLastPosRef.current = { x: t.x, z: t.z };
        return;
      }

      if (kuyaRedEnteredMsRef.current === null) {
        kuyaRedEnteredMsRef.current = now;
        kuyaLastPosRef.current = { x: t.x, z: t.z };
        return;
      }

      // 420ms reaction grace after HINTO begins, 2.4s grace after a strike respawn
      if (now - kuyaRedEnteredMsRef.current < 420 || now - kuyaLastStrikeMsRef.current < 2400) {
        kuyaLastPosRef.current = { x: t.x, z: t.z };
        return;
      }

      const prev = kuyaLastPosRef.current ?? { x: t.x, z: t.z };
      const movedDist = Math.hypot(t.x - prev.x, t.z - prev.z);
      if (movedDist > 0.22 || !t.grounded) {
        kuyaLastStrikeMsRef.current = now;
        kuyaLastPosRef.current = {
          x: ROOM_MAP.living.spawnPoint.x,
          z: ROOM_MAP.living.spawnPoint.z,
        };
        engineRef.current?.triggerKuyaStrikeFeedback(true);

        if (isSoloKuya) {
          setSoloChallenge((s) => {
            if (!s || s.status !== 'playing' || s.mode !== 'kuya_says') return s;
            const nextStrikes = s.strikes + 1;
            if (nextStrikes >= 3) {
              showToast('Evicted by Kuya! 3 strikes during HINTO (Red Light)!');
              return {
                ...s,
                strikes: nextStrikes,
                status: 'ended',
                outcomeText: 'Evicted by Kuya! You moved 3 times during HINTO (Red Light)!',
              };
            }
            showToast(`Kuya Strike ${nextStrikes}/3! Moved on RED — respawned in Living Area!`);
            return { ...s, strikes: nextStrikes };
          });
        } else if (curLobby && userProfileRef.current) {
          const curPlayers = lobbyPlayersRef.current;
          const localP = curPlayers.find((p) => p.uid === userProfileRef.current?.uid);
          if (localP && localP.alive) {
            const nextStrikes = localP.violations + 1;
            showToast(
              nextStrikes >= 3
                ? 'Strike 3/3! Kuya evicted you from the round!'
                : `Kuya Strike ${nextStrikes}/3! Moved on RED — respawned in Living Area!`,
            );
            void recordViolationInLobby(
              curLobby.code,
              localP,
              'Moved during Kuya Says Red Light',
              curLobby,
              curPlayers,
            );
          }
        }
      }
    }, 140);

    return () => window.clearInterval(id);
  }, [lobby, lobbyPlayers, userProfile, soloChallenge, viewMode, activePanel, showToast]);

  // Enforce 2F Control Room restriction even if player steps out while console is open
  useEffect(() => {
    if ((activePanel === 'control_room' || activePanel === 'cctv') && !canUseControlRoom) {
      setActivePanel('none');
      showToast('Cameras & Controls locked — return to the 2F Control Room to access.');
    }
  }, [activePanel, canUseControlRoom, showToast]);

  const handleToggleRoomLight = useCallback((roomId: RoomId) => {
    setSystems((prev) => toggleRoomLight(prev, roomId));
  }, []);

  const handleSystemAction = useCallback(
    (action: 'tv' | 'sauna' | 'treadmill' | 'faucet' | 'confession' | 'elevator') => {
      if (action === 'elevator') {
        engineRef.current?.toggleElevator();
        return;
      }
      setSystems((prev) => {
        if (action === 'tv') {
          const nextIdx = (TV_CHANNELS.indexOf(prev.tvChannel) + 1) % TV_CHANNELS.length;
          const nextCh = TV_CHANNELS[nextIdx];
          showToast(`House TV switched to ${nextCh.replace('_', ' ').toUpperCase()}`);
          return { ...prev, tvChannel: nextCh };
        }
        if (action === 'sauna') {
          showToast(!prev.saunaSteam ? 'Sauna steam heater activated' : 'Sauna steam heater off');
          return { ...prev, saunaSteam: !prev.saunaSteam };
        }
        if (action === 'treadmill') {
          showToast(!prev.treadmillOn ? 'Gym treadmill started' : 'Gym treadmill stopped');
          return { ...prev, treadmillOn: !prev.treadmillOn };
        }
        if (action === 'faucet') {
          showToast(!prev.faucetRunning ? 'Kitchen faucet running' : 'Kitchen faucet closed');
          return { ...prev, faucetRunning: !prev.faucetRunning };
        }
        if (action === 'confession') {
          showToast(
            !prev.confessionSpotlight
              ? 'Confession Room spotlight engaged'
              : 'Confession Room spotlight dimmed',
          );
          return { ...prev, confessionSpotlight: !prev.confessionSpotlight };
        }
        return prev;
      });
    },
    [showToast],
  );

  // Strict 2F Control Room Gate for opening 'control_room' or 'cctv'
  const handleOpenPanel = useCallback(
    (panel: ActivePanel, cctvCameraId?: string) => {
      if (panel === 'control_room' || panel === 'cctv') {
        const t = telemetryRef.current;
        if (!canAccessControlRoomPanels(t.roomId, t.x, t.z)) {
          showToast(
            '2F Control Room Only — ride the Elevator up to 2F to access Cameras & Controls!',
          );
          return;
        }
      }
      if (panel === 'cctv' && cctvCameraId) {
        setCctv((prev) => ({
          ...prev,
          activeCameraId: cctvCameraId,
          layout: 'single',
          panOffset: 0,
          tiltOffset: 0,
          zoom: 1.0,
        }));
      }
      setActivePanel(panel);
    },
    [showToast],
  );

  const handleGameAction = useCallback(
    (kind: GameActionKind, targetId: string) => {
      const curSolo = soloChallengeRef.current;
      if (kind === 'task_station' && curSolo && curSolo.status === 'playing') {
        const taskDef = HOUSE_TASKS.find((t) => t.id === targetId);
        if (!taskDef || curSolo.completedTaskIds.includes(targetId)) return;
        const nextCompleted = [...curSolo.completedTaskIds, targetId];
        const allDone = nextCompleted.length >= curSolo.assignedTaskIds.length;
        engineRef.current?.playActionCue(true);

        const winTitle =
          curSolo.mode === 'golden_medallion'
            ? `All ${curSolo.assignedTaskIds.length} Golden Medallions Found! Big Winner!`
            : curSolo.mode === 'kuya_says'
              ? `Kuya Says Mastered! Cleared all ${curSolo.assignedTaskIds.length} checkpoints!`
              : `Ligtask Secured! Finished all ${curSolo.assignedTaskIds.length} Weekly Tasks!`;
        const stepPrefix =
          curSolo.mode === 'golden_medallion'
            ? 'Medallion Claimed'
            : curSolo.mode === 'kuya_says'
              ? 'Checkpoint Cleared'
              : 'Task Done';

        setSoloChallenge({
          ...curSolo,
          completedTaskIds: nextCompleted,
          status: allDone ? 'ended' : 'playing',
          outcomeText: allDone ? winTitle : '',
        });
        showToast(
          allDone
            ? winTitle
            : `${stepPrefix}: ${taskDef.title} (${nextCompleted.length}/${curSolo.assignedTaskIds.length})`,
        );
        return;
      }

      const curLobby = lobbyRef.current;
      const curPlayers = lobbyPlayersRef.current;
      const curProfile = userProfileRef.current;
      if (!curLobby || !curProfile) return;
      const localP = curPlayers.find((p) => p.uid === curProfile.uid);
      if (!localP) return;

      if (kind === 'task_station') {
        const taskDef = HOUSE_TASKS.find((t) => t.id === targetId);
        if (!taskDef) return;
        engineRef.current?.playActionCue(true);
        const toastLabel =
          curLobby.mode === 'golden_medallion'
            ? `Claimed Golden Medallion: ${taskDef.title}!`
            : curLobby.mode === 'kuya_says'
              ? `Checkpoint Cleared: ${taskDef.title}`
              : localP.role === 'impostor'
                ? `Fake Task Complete: ${taskDef.title}`
                : `Completed Weekly Task: ${taskDef.title}`;
        showToast(toastLabel);
        void completeLobbyTask(
          curLobby.code,
          localP,
          targetId,
          taskDef.title,
          curLobby,
          curPlayers,
        );
        return;
      }

      if (kind === 'tag_player' || kind === 'eliminate_player') {
        const targetP = curPlayers.find((p) => p.uid === targetId);
        if (!targetP) return;
        engineRef.current?.playActionCue(true);
        showToast(
          curLobby.mode === 'freeze_tag'
            ? `Froze ${targetP.displayName}!`
            : kind === 'tag_player'
              ? `Tagged ${targetP.displayName}!`
              : `Eliminated ${targetP.displayName}!`,
        );
        void performTagOrEliminate(curLobby.code, localP, targetP, curLobby, curPlayers);
        return;
      }

      if (kind === 'rescue_player') {
        const targetP = curPlayers.find((p) => p.uid === targetId);
        if (!targetP) return;
        engineRef.current?.playActionCue(true);
        showToast(`Rescued and unfroze ${targetP.displayName}!`);
        void performRescuePlayer(curLobby.code, localP, targetP);
        return;
      }

      if (kind === 'report_body') {
        const deadP = curPlayers.find((p) => p.uid === targetId);
        const reason = deadP
          ? `Reported eliminated Housemate ${deadP.displayName}`
          : 'Reported eliminated Housemate';
        void callLobbyEmergencyMeeting(curLobby.code, localP, reason);
        return;
      }

      if (kind === 'meeting_bell') {
        void callLobbyEmergencyMeeting(
          curLobby.code,
          localP,
          'Called House Meeting from Living Area Table',
        );
        return;
      }

      if (kind === 'sabotage_fix') {
        const t = telemetryRef.current;
        if (!canAccessControlRoomPanels(t.roomId, t.x, t.z)) {
          showToast('Must be inside 2F Control Room to restore house systems!');
          return;
        }
        engineRef.current?.playActionCue(true);
        showToast('Restored all House systems from 2F Control Room!');
        void triggerLobbySabotage(curLobby.code, localP.displayName, 'none');
      }
    },
    [showToast],
  );

  // Stable refs for callbacks passed once to HouseEngine
  const callbacksRef = useRef({
    onTelemetry: setTelemetry,
    onToggleRoomLight: handleToggleRoomLight,
    onOpenPanel: handleOpenPanel,
    onSystemAction: handleSystemAction,
    onToast: showToast,
    onGameAction: handleGameAction,
  });
  callbacksRef.current = {
    onTelemetry: setTelemetry,
    onToggleRoomLight: handleToggleRoomLight,
    onOpenPanel: handleOpenPanel,
    onSystemAction: handleSystemAction,
    onToast: showToast,
    onGameAction: handleGameAction,
  };

  // Mount Three.js engine once in isolated sibling container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new HouseEngine(
      el,
      loadSavedHouseSystems(),
      INITIAL_CCTV,
      {
        onTelemetry: (t) => callbacksRef.current.onTelemetry(t),
        onToggleRoomLight: (id) => callbacksRef.current.onToggleRoomLight(id),
        onOpenPanel: (panel, camId) => callbacksRef.current.onOpenPanel(panel, camId),
        onSystemAction: (act) => callbacksRef.current.onSystemAction(act),
        onToast: (msg) => callbacksRef.current.onToast(msg),
        onGameAction: (kind, targetId) => callbacksRef.current.onGameAction(kind, targetId),
      },
      loadSavedChibiConfig(),
      loadSavedCameraMode(),
    );
    engineRef.current = engine;
    engine.applyUserSettings(loadSavedUserSettings());
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' || parseJoinCodeFromUrl(window.location.search)) {
      engine.setViewMode('playing');
    }

    const onOfflineReady = () => {
      callbacksRef.current.onToast('PBB House cached — ready to play offline anytime');
    };
    window.addEventListener('pbb-offline-ready', onOfflineReady);

    return () => {
      window.removeEventListener('pbb-offline-ready', onOfflineReady);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Mirror state to Three.js engine and document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = viewMode;
    engineRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  useEffect(() => {
    engineRef.current?.setActivePanel(activePanel);
  }, [activePanel]);

  useEffect(() => {
    engineRef.current?.updateSystems(systems);
    try {
      window.localStorage.setItem(STORAGE_KEY_SYSTEMS, JSON.stringify(systems));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [systems]);

  useEffect(() => {
    engineRef.current?.updateCctvState(cctv);
  }, [cctv]);

  useEffect(() => {
    engineRef.current?.setChibiConfig(chibiConfig);
    saveChibiConfig(chibiConfig);
  }, [chibiConfig]);

  useEffect(() => {
    engineRef.current?.applyUserSettings(userSettings);
    saveUserSettings(userSettings);
  }, [userSettings]);

  const handleChangeCameraMode = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setCameraMode(mode);
    try {
      window.localStorage.setItem(STORAGE_KEY_CAMERA, mode);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next: CameraMode = prev === 'third_person' ? 'first_person' : 'third_person';
      engineRef.current?.setCameraMode(next);
      try {
        window.localStorage.setItem(STORAGE_KEY_CAMERA, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (viewMode === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          document.body.dataset.state = 'playing';
          setViewMode('playing');
        }
        return;
      }

      if (e.code === 'Escape') {
        if (activePanel !== 'none') {
          setActivePanel('none');
        } else if (viewMode === 'playing' && engineRef.current?.isSeatedOrLying()) {
          engineRef.current.standUp();
        } else if (viewMode === 'playing') {
          setViewMode('paused');
        } else if (viewMode === 'paused') {
          setViewMode('playing');
        }
        return;
      }

      if (viewMode === 'playing') {
        if (e.code === 'KeyP') {
          setActivePanel('none');
          setViewMode('paused');
        } else if (e.code === 'KeyT' && !e.repeat) {
          handleToggleCameraMode();
        } else if (e.code === 'KeyG' && !e.repeat) {
          setActivePanel((p) => (p === 'lobby' ? 'none' : 'lobby'));
        } else if (e.code === 'KeyF' && !e.repeat) {
          setActivePanel((p) => (p === 'friends' ? 'none' : 'friends'));
        } else if (e.code === 'KeyH' && !e.repeat) {
          setActivePanel((p) => (p === 'handbook' ? 'none' : 'handbook'));
        } else if (e.code === 'KeyU' && !e.repeat) {
          setActivePanel((p) => (p === 'character' ? 'none' : 'character'));
        } else if (e.code === 'KeyL' && !e.repeat) {
          if (activePanel === 'control_room') {
            setActivePanel('none');
          } else {
            handleOpenPanel('control_room');
          }
        } else if (e.code === 'KeyC' && !e.repeat) {
          if (activePanel === 'cctv') {
            setActivePanel('none');
          } else {
            handleOpenPanel('cctv');
          }
        } else if (e.code === 'KeyM' && !e.repeat) {
          setActivePanel((p) => (p === 'blueprint' ? 'none' : 'blueprint'));
        } else if (e.code === 'KeyO' && !e.repeat) {
          setActivePanel((p) => (p === 'settings' ? 'none' : 'settings'));
        } else if (e.code === 'KeyB' && !e.repeat) {
          setPoseTrayOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, activePanel, handleToggleCameraMode, handleOpenPanel]);

  const startInLiving = () => {
    document.body.dataset.state = 'playing';
    setViewMode('playing');
    setActivePanel('none');
  };

  const handleVirtualMove = useCallback(
    (forward: number, right: number, sprinting = false) => {
      engineRef.current?.setVirtualMove(forward, right, sprinting);
    },
    [],
  );

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  // Auth & Lobby action handlers
  const handleSignInGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogleAccount();
      showToast('Signed in with Google — Housemate profile synced!');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    if (firebaseUser) {
      await setPresenceOffline(firebaseUser.uid).catch(() => {});
      await clearGlobalOnlineHeartbeat(firebaseUser.uid).catch(() => {});
    }
    if (activeLobbyCode && firebaseUser) {
      await leaveMultiplayerLobby(activeLobbyCode, firebaseUser.uid).catch(() => {});
    }
    await signOutGoogleAccount();
    setActiveLobbyCode(null);
    setLobby(null);
    setLobbyPlayers([]);
    setLobbyEvents([]);
    setPublicProfile(null);
    setFriends([]);
    setFriendPresences({});
    setIncomingFriendRequests([]);
    setOutgoingFriendRequests([]);
    setIncomingGameInvites([]);
    showToast('Signed out');
  }, [activeLobbyCode, firebaseUser, showToast]);

  const handleSyncProfileChibi = useCallback(async () => {
    if (!userProfile) return;
    await saveUserProfileChibi(
      userProfile.uid,
      userProfile.displayName,
      '',
      userProfile.photoURL,
      chibiConfigRef.current,
      userProfile.stats,
    );
    showToast('Customized Chibi saved to your cloud profile!');
  }, [userProfile, showToast]);

  const handleSaveIdentity = useCallback(
    async (nextUsername: string, nextAvatar: string) => {
      if (!userProfile) throw new Error('Sign in first to customize your profile.');
      const saved = await updateUserIdentity(
        userProfile.uid,
        nextUsername,
        nextAvatar,
        lobbyRef.current?.code ?? null,
      );
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: saved.displayName,
              email: '',
              photoURL: saved.photoURL,
            }
          : prev,
      );
      setPublicProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: saved.displayName,
              photoURL: saved.photoURL,
            }
          : prev,
      );
      setChibiConfig((prev) => ({ ...prev, name: saved.displayName.slice(0, 18) }));
      showToast('Profile username & avatar updated!');
    },
    [userProfile, showToast],
  );

  const handleCreateLobby = useCallback(
    async (mode: GameModeId) => {
      if (!userProfile) throw new Error('Sign in with Google first.');
      setSoloChallenge(null);
      const code = await createMultiplayerLobby(
        {
          uid: userProfile.uid,
          displayName: userProfile.displayName,
          photoURL: userProfile.photoURL,
        },
        chibiConfigRef.current,
        telemetryRef.current,
        mode,
      );
      setActiveLobbyCode(code);
      showToast(`Created PBB House Room ${code}!`);
    },
    [userProfile, showToast],
  );

  const handleJoinLobby = useCallback(
    async (rawCode: string) => {
      if (!userProfile) throw new Error('Sign in with Google first.');
      setSoloChallenge(null);
      const code = await joinMultiplayerLobby(
        rawCode,
        {
          uid: userProfile.uid,
          displayName: userProfile.displayName,
          photoURL: userProfile.photoURL,
        },
        chibiConfigRef.current,
        telemetryRef.current,
      );
      setActiveLobbyCode(code);
      showToast(`Joined Room ${code}!`);
    },
    [userProfile, showToast],
  );

  const handleLeaveLobby = useCallback(async () => {
    if (activeLobbyCode && firebaseUser) {
      await leaveMultiplayerLobby(activeLobbyCode, firebaseUser.uid).catch(() => {});
    }
    setActiveLobbyCode(null);
    setLobby(null);
    setLobbyPlayers([]);
    setLobbyEvents([]);
    showToast('Left multiplayer room');
  }, [activeLobbyCode, firebaseUser, showToast]);

  // Friends & Game Invites Handlers
  const handleSendFriendRequestByCode = useCallback(
    async (rawCode: string) => {
      if (!publicProfile) throw new Error('Sign in with Google first.');
      const res = await sendFriendRequestByCode(publicProfile, rawCode);
      showToast(
        res.status === 'auto_accepted'
          ? `You and ${res.targetName} are now Housemate Friends!`
          : `Friend request sent to ${res.targetName}!`,
      );
    },
    [publicProfile, showToast],
  );

  const handleSendFriendRequestByUid = useCallback(
    async (targetUid: string) => {
      if (!publicProfile) throw new Error('Sign in with Google first.');
      const res = await sendFriendRequestByUid(publicProfile, targetUid);
      showToast(
        res.status === 'auto_accepted'
          ? `You and ${res.targetName} are now Housemate Friends!`
          : `Friend request sent to ${res.targetName}!`,
      );
    },
    [publicProfile, showToast],
  );

  const handleAcceptFriendRequest = useCallback(
    async (req: FriendRequestRecord) => {
      if (!publicProfile) return;
      await acceptFriendRequest(req, publicProfile);
      showToast(`Added ${req.fromName} to your Friends list!`);
    },
    [publicProfile, showToast],
  );

  const handleDeclineFriendRequest = useCallback(
    async (requestId: string) => {
      await declineFriendRequest(requestId);
      showToast('Friend request declined');
    },
    [showToast],
  );

  const handleCancelFriendRequest = useCallback(
    async (requestId: string) => {
      await cancelFriendRequest(requestId);
      showToast('Friend request canceled');
    },
    [showToast],
  );

  const handleRemoveFriend = useCallback(
    async (friendUid: string, friendName: string) => {
      if (!firebaseUser) return;
      await removeFriend(firebaseUser.uid, friendUid);
      showToast(`Removed ${friendName} from Friends`);
    },
    [firebaseUser, showToast],
  );

  const handleInviteFriendToGame = useCallback(
    async (friend: FriendEdgeRecord, modeIfCreating: GameModeId) => {
      if (!userProfile || !publicProfile) throw new Error('Sign in with Google first.');
      let roomCode = lobbyRef.current?.code ?? '';
      let mode: GameModeId = lobbyRef.current?.mode ?? modeIfCreating;
      if (!roomCode) {
        setSoloChallenge(null);
        roomCode = await createMultiplayerLobby(
          {
            uid: userProfile.uid,
            displayName: userProfile.displayName,
            photoURL: userProfile.photoURL,
          },
          chibiConfigRef.current,
          telemetryRef.current,
          modeIfCreating,
        );
        setActiveLobbyCode(roomCode);
        mode = modeIfCreating;
      }
      await sendGameInvite(
        publicProfile,
        friend.friendUid,
        roomCode,
        mode,
        `Join my ${GAME_MODES[mode].shortName} match in Bahay ni Kuya!`,
      );
      showToast(`Sent ${GAME_MODES[mode].shortName} invite to ${friend.displayName}!`);
    },
    [userProfile, publicProfile, showToast],
  );

  const handleJoinFriendRoom = useCallback(
    async (roomCode: string) => {
      if (!userProfile) throw new Error('Sign in with Google first.');
      if (activeLobbyCode && activeLobbyCode !== roomCode) {
        await leaveMultiplayerLobby(activeLobbyCode, userProfile.uid).catch(() => {});
      }
      setSoloChallenge(null);
      const joinedCode = await joinMultiplayerLobby(
        roomCode,
        {
          uid: userProfile.uid,
          displayName: userProfile.displayName,
          photoURL: userProfile.photoURL,
        },
        chibiConfigRef.current,
        telemetryRef.current,
      );
      setActiveLobbyCode(joinedCode);
      document.body.dataset.state = 'playing';
      setViewMode('playing');
      setActivePanel('lobby');
      showToast(`Joined friend's Room ${joinedCode}!`);
    },
    [userProfile, activeLobbyCode, showToast],
  );

  const handleAcceptGameInvite = useCallback(
    async (invite: GameInviteRecord) => {
      await respondToGameInvite(invite.id, 'accepted');
      try {
        await handleJoinFriendRoom(invite.roomCode);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Room is no longer active.');
      }
    },
    [handleJoinFriendRoom, showToast],
  );

  const handleDeclineGameInvite = useCallback(
    async (inviteId: string) => {
      await respondToGameInvite(inviteId, 'declined');
    },
    [],
  );

  const friendUids = useMemo(() => friends.map((f) => f.friendUid), [friends]);
  const onlineFriendsCount = useMemo(
    () =>
      friends.filter(
        (f) => getEffectivePresenceStatus(friendPresences[f.friendUid], presenceTickMs) !== 'offline',
      ).length,
    [friends, friendPresences, presenceTickMs],
  );
  const activeIncomingInvites = useMemo(
    () => incomingGameInvites.filter((inv) => inv.expiresAtMs > presenceTickMs),
    [incomingGameInvites, presenceTickMs],
  );
  const pendingSocialCount = incomingFriendRequests.length + activeIncomingInvites.length;
  const topLiveInvite = activePanel !== 'friends' ? activeIncomingInvites[0] ?? null : null;

  const localLobbyPlayer = userProfile
    ? lobbyPlayers.find((p) => p.uid === userProfile.uid) ?? null
    : null;
  const currentViolations = localLobbyPlayer?.violations ?? userProfile?.stats.violations ?? 0;
  const litCount = ROOMS.filter((r) => systems.masterPower && systems.lights[r.id]?.on).length;

  const radarMarkers = useMemo<RadarMarker[]>(() => {
    const markers: RadarMarker[] = [];

    // Objective markers (tasks, golden medallions, checkpoints)
    const activeAssigned =
      lobby && lobby.status === 'playing' && localLobbyPlayer
        ? localLobbyPlayer.assignedTaskIds.filter(
            (id) => !localLobbyPlayer.completedTaskIds.includes(id),
          )
        : soloChallenge && soloChallenge.status === 'playing'
          ? soloChallenge.assignedTaskIds.filter(
              (id) => !soloChallenge.completedTaskIds.includes(id),
            )
          : [];

    for (const id of activeAssigned) {
      const task = HOUSE_TASKS.find((t) => t.id === id);
      if (!task) continue;
      markers.push({
        id: `obj_${task.id}`,
        x: task.x,
        z: task.z,
        kind: task.kind === 'medallion' ? 'medallion' : 'task',
      });
    }

    // Remote players on radar (fair visibility per game mode)
    if (lobby && userProfile) {
      const localIsSeeker = localLobbyPlayer?.role === 'seeker';
      const activeStealthMode =
        (lobby.mode === 'hide_and_seek' || lobby.mode === 'freeze_tag') &&
        (lobby.status === 'playing' || lobby.status === 'countdown');

      for (const p of lobbyPlayers) {
        if (p.uid === userProfile.uid) continue;
        if (!p.alive) continue;

        if (activeStealthMode) {
          if (localIsSeeker) {
            // Never give away uncaught hiders on the Seeker's radar!
            if (p.role === 'hider' && !p.caught) continue;
          }
          if (lobby.mode === 'freeze_tag' && p.caught) {
            markers.push({ id: p.uid, x: p.x, z: p.z, kind: 'frozen' });
            continue;
          }
          if (p.role === 'seeker') {
            markers.push({ id: p.uid, x: p.x, z: p.z, kind: 'seeker' });
            continue;
          }
        }

        markers.push({ id: p.uid, x: p.x, z: p.z, kind: 'teammate' });
      }
    }

    return markers;
  }, [lobby, lobbyPlayers, localLobbyPlayer, soloChallenge, userProfile]);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0b0e13]">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        data-testid="house-3d-canvas"
        className="fixed inset-0 w-full h-full"
      />

      {(viewMode !== 'playing' || activePanel !== 'none') && <OfflineIndicator />}

      {viewMode === 'title' && (
        <TitleOverlay
          onStart={startInLiving}
          onOpenMultiplayer={() => {
            document.body.dataset.state = 'playing';
            setViewMode('playing');
            setActivePanel('lobby');
          }}
          onOpenFriends={() => {
            document.body.dataset.state = 'playing';
            setViewMode('playing');
            setActivePanel('friends');
          }}
          onOpenHandbook={() => {
            document.body.dataset.state = 'playing';
            setViewMode('playing');
            setActivePanel('handbook');
          }}
          onCustomizeChibi={() => {
            document.body.dataset.state = 'playing';
            setViewMode('playing');
            setActivePanel('character');
          }}
          onOpenSettings={() => {
            document.body.dataset.state = 'playing';
            setViewMode('playing');
            setActivePanel('settings');
          }}
          onOpenUpdatePublisher={() => setUpdatePublisherOpen(true)}
          onShowLatestUpdate={() => setDismissedUpdateTs(0)}
          isOwner={isAppOwnerEmail(firebaseUser?.email)}
          communityStats={communityStats}
          latestUpdate={latestUpdate}
          activeLobbyCode={activeLobbyCode}
          userUid={userProfile?.uid ?? null}
          userDisplayName={userProfile?.displayName ?? null}
          userPhotoURL={userProfile?.photoURL ?? null}
          onlineFriendsCount={onlineFriendsCount}
          pendingSocialCount={pendingSocialCount}
        />
      )}

      {/* Global Live Update Notification Banner (New Build or Developer Broadcast) */}
      <UpdateNotificationBanner
        hasNewBuild={swUpdateAvailable || Boolean(newBuildAvailable)}
        newBuildVersion={newBuildAvailable?.version ?? null}
        announcement={
          latestUpdate && latestUpdate.publishedAtMs > dismissedUpdateTs ? latestUpdate : null
        }
        onReloadNow={async () => {
          if (latestUpdate) setDismissedAnnouncementTs(latestUpdate.publishedAtMs);
          if (newBuildAvailable) setDismissedBuildId(newBuildAvailable.buildId);
          await applyUpdateAndReload();
        }}
        onDismiss={() => {
          if (latestUpdate) {
            setDismissedAnnouncementTs(latestUpdate.publishedAtMs);
            setDismissedUpdateTs(latestUpdate.publishedAtMs);
          }
          if (newBuildAvailable) {
            setDismissedBuildId(newBuildAvailable.buildId);
            setNewBuildAvailable(null);
          }
          setSwUpdateAvailable(false);
        }}
      />

      {updatePublisherOpen && isAppOwnerEmail(firebaseUser?.email) && (
        <UpdateBroadcastModal
          currentAnnouncement={latestUpdate}
          onPublish={async (version, title, message, forceReload) => {
            await publishLiveUpdateAnnouncement(version, title, message, forceReload);
            showToast(`Update notice (${version}) sent to all players!`);
          }}
          onClose={() => setUpdatePublisherOpen(false)}
        />
      )}

      {viewMode === 'playing' && activePanel === 'none' && (
        <>
          <HudOverlay
            telemetry={telemetry}
            systems={systems}
            settings={userSettings}
            isOnline={isOnline}
            toastMessage={toastMessage}
            canUseControlRoom={canUseControlRoom}
            isLoggedIn={Boolean(userProfile)}
            lobbyCode={activeLobbyCode}
            playerCount={lobbyPlayers.length}
            onlineFriendsCount={onlineFriendsCount}
            pendingSocialCount={pendingSocialCount}
            currentViolations={currentViolations}
            radarMarkers={radarMarkers}
            poseTrayOpen={poseTrayOpen}
            onTogglePoseTray={() => setPoseTrayOpen((v) => !v)}
            onToggleCrouch={() => engineRef.current?.toggleCrouch()}
            onSelectPose={(pose) => engineRef.current?.setPose(pose)}
            onClearPose={() => engineRef.current?.clearPose()}
            onOpenPanel={(panel) => handleOpenPanel(panel)}
            onToggleCameraMode={handleToggleCameraMode}
            onToggleAudio={() =>
              setSystems((prev) => ({ ...prev, ambientAudio: !prev.ambientAudio }))
            }
            onPause={() => setViewMode('paused')}
            onInteractClick={() => engineRef.current?.triggerInteract()}
            onStandUp={() => engineRef.current?.standUp()}
            onVirtualMove={handleVirtualMove}
            onJump={handleJump}
          />

          <GameModeHud
            lobby={lobby}
            players={lobbyPlayers}
            events={lobbyEvents}
            localPlayer={localLobbyPlayer}
            soloChallenge={soloChallenge}
            onTriggerSabotage={(kind: SabotageKind) => {
              if (!lobby || !localLobbyPlayer) return;
              void triggerLobbySabotage(lobby.code, localLobbyPlayer.displayName, kind);
            }}
            onStopSoloChallenge={() => setSoloChallenge(null)}
            onRestartSoloChallenge={() =>
              setSoloChallenge(buildSoloChallenge(soloChallenge?.mode ?? 'task_rush'))
            }
            onOpenModesMenu={() => setActivePanel('lobby')}
          />
        </>
      )}

      {viewMode === 'playing' && activePanel === 'lobby' && (
        <AccountLobbyModal
          authReady={authReady}
          isOnline={isOnline}
          profile={userProfile}
          authBusy={authBusy}
          authError={authError}
          lobby={lobby}
          players={lobbyPlayers}
          events={lobbyEvents}
          initialJoinCode={initialJoinCode}
          soloModeActive={soloChallenge?.mode ?? null}
          onSignInGoogle={handleSignInGoogle}
          onSignOut={handleSignOut}
          onSyncProfileChibi={handleSyncProfileChibi}
          onCreateLobby={handleCreateLobby}
          onJoinLobby={handleJoinLobby}
          onLeaveLobby={handleLeaveLobby}
          onToggleReady={async () => {
            if (!lobby || !localLobbyPlayer) return;
            await setPlayerReady(lobby.code, localLobbyPlayer.uid, !localLobbyPlayer.ready);
          }}
          onChangeMode={async (mode) => {
            if (!lobby) return;
            await changeLobbyMode(lobby.code, mode);
          }}
          onStartMatch={async () => {
            if (!lobby || !userProfile) return;
            await startMultiplayerMatch(
              lobby.code,
              lobby.mode,
              lobbyPlayers,
              lobby.round,
              userProfile.uid,
              userProfile.displayName,
            );
          }}
          onSendChat={async (text) => {
            if (!lobby || !userProfile) return;
            await sendLobbyEvent(
              lobby.code,
              userProfile.uid,
              userProfile.displayName,
              'chat',
              `${userProfile.displayName}: ${text}`,
            );
          }}
          onStartSoloChallenge={(mode) => {
            if (mode === 'task_rush' || mode === 'golden_medallion' || mode === 'kuya_says') {
              setSoloChallenge(buildSoloChallenge(mode));
              const msg =
                mode === 'golden_medallion'
                  ? 'Golden Medallion Hunt started — follow the gold radar & coin beacons!'
                  : mode === 'kuya_says'
                    ? 'Kuya Says: Red Light, Green Light — FREEZE on HINTO!'
                    : 'Ligtask Budget Rush started — follow the green task beacons!';
              showToast(msg);
            } else {
              setSoloChallenge(null);
              showToast('Free House Tour active');
            }
          }}
          friendUids={friendUids}
          friendCode={publicProfile?.friendCode ?? null}
          onEditProfile={() => setProfileEditorOpen(true)}
          onOpenFriends={() => setActivePanel('friends')}
          onAddFriendByUid={handleSendFriendRequestByUid}
          onClose={() => setActivePanel('none')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'friends' && (
        <FriendsModal
          isOnline={isOnline}
          profile={userProfile}
          publicProfile={publicProfile}
          authBusy={authBusy}
          lobby={lobby}
          friends={friends}
          friendPresences={friendPresences}
          incomingRequests={incomingFriendRequests}
          outgoingRequests={outgoingFriendRequests}
          incomingInvites={activeIncomingInvites}
          initialAddCode={initialAddFriendCode}
          onSignInGoogle={handleSignInGoogle}
          onSendFriendRequestByCode={handleSendFriendRequestByCode}
          onAcceptFriendRequest={handleAcceptFriendRequest}
          onDeclineFriendRequest={handleDeclineFriendRequest}
          onCancelFriendRequest={handleCancelFriendRequest}
          onRemoveFriend={handleRemoveFriend}
          onInviteFriendToGame={handleInviteFriendToGame}
          onJoinFriendRoom={handleJoinFriendRoom}
          onAcceptGameInvite={handleAcceptGameInvite}
          onDeclineGameInvite={handleDeclineGameInvite}
          onEditProfile={() => setProfileEditorOpen(true)}
          onClose={() => setActivePanel('none')}
        />
      )}

      {profileEditorOpen && userProfile && (
        <ProfileCustomizerModal
          uid={userProfile.uid}
          currentUsername={userProfile.displayName}
          currentAvatar={userProfile.photoURL}
          friendCode={publicProfile?.friendCode ?? null}
          onSave={handleSaveIdentity}
          onClose={() => setProfileEditorOpen(false)}
        />
      )}

      {/* Floating Real-Time Incoming Game Invite Banner */}
      <GameInviteToast
        invite={topLiveInvite}
        onAccept={handleAcceptGameInvite}
        onDecline={handleDeclineGameInvite}
      />

      {viewMode === 'playing' && activePanel === 'handbook' && (
        <HandbookModal
          currentViolations={currentViolations}
          onClose={() => setActivePanel('none')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'character' && (
        <CharacterStudioModal
          config={chibiConfig}
          cameraMode={cameraMode}
          onChange={setChibiConfig}
          onChangeCameraMode={handleChangeCameraMode}
          onRotatePreview={(dy) => engineRef.current?.rotateStudioPreview(dy)}
          onResetPreviewAngle={() => engineRef.current?.resetStudioPreview()}
          onClose={() => setActivePanel('none')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'control_room' && (
        <ControlRoomModal
          systems={systems}
          currentRoomId={telemetry.roomId}
          activeSabotage={lobby?.sabotage ?? 'none'}
          onFixSabotage={() => {
            if (!lobby || !localLobbyPlayer) return;
            void triggerLobbySabotage(lobby.code, localLobbyPlayer.displayName, 'none');
            showToast('House systems restored from 2F Control Room!');
          }}
          onClose={() => setActivePanel('none')}
          onApplyPreset={(preset: LightingPresetId) => {
            setSystems((prev) => applyLightingPreset(prev, preset));
            showToast(`Lighting preset: ${preset}`);
          }}
          onToggleMasterPower={() =>
            setSystems((prev) => ({ ...prev, masterPower: !prev.masterPower }))
          }
          onSetDaylight={(val) =>
            setSystems((prev) => ({ ...prev, daylightIntensity: val }))
          }
          onToggleRoomLight={handleToggleRoomLight}
          onSetRoomBrightness={(roomId, brightness) =>
            setSystems((prev) => setRoomBrightness(prev, roomId, brightness))
          }
          onSetRoomColor={(roomId, color) =>
            setSystems((prev) => ({
              ...prev,
              lights: {
                ...prev.lights,
                [roomId]: { ...prev.lights[roomId], color, on: true },
              },
            }))
          }
          onToggleDoorLock={(group: DoorLockGroup) =>
            setSystems((prev) => toggleDoorLockGroup(prev, group))
          }
          onOpenAllDoors={(open) => {
            engineRef.current?.setAllDoorsOpen(open);
            showToast(open ? 'Opened all unlocked doors' : 'Closed all doors');
          }}
          onSystemAction={handleSystemAction}
          onTeleportToRoom={(roomId) => {
            if (roomId !== 'control_room') setActivePanel('none');
            engineRef.current?.teleportToRoom(roomId);
          }}
          onOpenCctv={() => handleOpenPanel('cctv')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'cctv' && (
        <CctvConsoleOverlay
          cctv={cctv}
          systems={systems}
          onUpdateCctv={setCctv}
          onToggleRoomLight={handleToggleRoomLight}
          onTeleportToRoom={(roomId) => {
            if (roomId !== 'control_room') setActivePanel('none');
            engineRef.current?.teleportToRoom(roomId);
          }}
          onOpenControlRoom={() => handleOpenPanel('control_room')}
          onClose={() => setActivePanel('none')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'blueprint' && (
        <BlueprintOverlay
          telemetry={telemetry}
          systems={systems}
          canUseControlRoom={canUseControlRoom}
          onClose={() => setActivePanel('none')}
          onTeleportToRoom={(roomId) => engineRef.current?.teleportToRoom(roomId)}
          onRideToControlRoom={() => {
            setActivePanel('none');
            engineRef.current?.rideElevatorTo('2F');
          }}
          onOpenCctvCamera={(camId) => handleOpenPanel('cctv', camId)}
          onToggleRoomLight={handleToggleRoomLight}
        />
      )}

      {viewMode === 'playing' && activePanel === 'elevator' && (
        <ElevatorPanelModal
          currentFloor={telemetry.floor === 2 ? '2F' : '1F'}
          elevatorLocked={systems.doorLocks.elevator}
          controlRoomLocked={systems.doorLocks.control_room}
          onSelectFloor={(floor) => {
            setActivePanel('none');
            engineRef.current?.rideElevatorTo(floor);
          }}
          onToggleDoors={() => engineRef.current?.toggleElevator()}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Active Multiplayer Confession Eviction Meeting Modal */}
      {viewMode === 'playing' && lobby?.status === 'meeting' && userProfile && (
        <VotingMeetingModal
          lobby={lobby}
          players={lobbyPlayers}
          localUid={userProfile.uid}
          onCastVote={async (targetUid) => {
            await submitEvictionVote(lobby.code, userProfile.uid, targetUid);
          }}
          onResolveMeeting={async () => {
            await resolveEvictionMeeting(lobby.code, lobby, lobbyPlayers);
          }}
        />
      )}

      {/* Match Outcome Modal */}
      {viewMode === 'playing' && lobby?.status === 'ended' && activePanel === 'none' && (
        <MatchOutcomeModal
          lobby={lobby}
          isHost={Boolean(userProfile && lobby.hostUid === userProfile.uid)}
          onPlayAgain={() => {
            void resetLobbyToWaiting(lobby.code, lobby.round + 1, lobbyPlayers, lobby.hostUid);
            setActivePanel('lobby');
          }}
          onOpenLobby={() => setActivePanel('lobby')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'settings' && (
        <SettingsModal
          settings={userSettings}
          cameraMode={cameraMode}
          audioEnabled={systems.ambientAudio}
          onChangeSettings={setUserSettings}
          onChangeCameraMode={handleChangeCameraMode}
          onToggleAudio={(enabled) =>
            setSystems((prev) => ({ ...prev, ambientAudio: enabled }))
          }
          onClose={() => setActivePanel('none')}
        />
      )}

      {viewMode === 'paused' && (
        <PauseModal
          telemetry={telemetry}
          litCount={litCount}
          totalRooms={ROOMS.length}
          onResume={() => setViewMode('playing')}
          onOpenPanel={(panel) => {
            setViewMode('playing');
            setActivePanel(panel);
          }}
          onResetPosition={() => {
            engineRef.current?.resetPlayerPosition();
            setViewMode('playing');
          }}
          onReturnTitle={() => {
            setActivePanel('none');
            setViewMode('title');
          }}
        />
      )}
    </div>
  );
}
