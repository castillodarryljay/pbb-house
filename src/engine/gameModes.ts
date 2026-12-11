import type { ChibiCharacterConfig, PlayerPose, PlayerPosture, RoomId } from './types';

export type GameModeId = 'free_roam' | 'hide_and_seek' | 'impostor' | 'task_rush';
export type LobbyStatus = 'waiting' | 'countdown' | 'playing' | 'meeting' | 'ended';
export type PlayerRole = 'housemate' | 'seeker' | 'hider' | 'impostor' | 'kuya';
export type SabotageKind = 'none' | 'lights_out' | 'lockdown';

export interface PlayerStats {
  gamesPlayed: number;
  wins: number;
  tasksCompleted: number;
  violations: number;
  seekerWins: number;
  impostorWins: number;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  chibiConfig: ChibiCharacterConfig;
  stats: PlayerStats;
}

export interface LobbyRecord {
  code: string;
  hostUid: string;
  hostName: string;
  mode: GameModeId;
  status: LobbyStatus;
  round: number;
  maxPlayers: number;
  phaseEndsAtMs: number;
  countdownEndsAtMs: number;
  winner: string;
  winnerReason: string;
  sabotage: SabotageKind;
  sabotageEndsAtMs: number;
  meetingCallerUid: string;
  meetingCallerName: string;
  meetingReason: string;
  totalTasksGoal: number;
  tasksCompletedCount: number;
  announcement: string;
}

export interface LobbyPlayerRecord {
  uid: string;
  displayName: string;
  photoURL: string;
  chibiConfig: ChibiCharacterConfig;
  role: PlayerRole;
  alive: boolean;
  caught: boolean;
  ready: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  crouching: boolean;
  posture: PlayerPosture;
  pose?: PlayerPose;
  jumping?: boolean;
  sprinting?: boolean;
  roomId: RoomId;
  violations: number;
  assignedTaskIds: string[];
  completedTaskIds: string[];
  voteTargetUid: string;
  lastKillAtMs: number;
}

export interface MatchStartReadiness {
  canStart: boolean;
  reason: string;
  readyCount: number;
  totalCount: number;
  notReadyNames: string[];
}

export function canHostStartMatch(
  mode: GameModeId,
  players: Array<Pick<LobbyPlayerRecord, 'uid' | 'displayName' | 'ready'>>,
): MatchStartReadiness {
  const minPlayers = GAME_MODES[mode].minPlayers;
  const totalCount = players.length;
  const readyCount = players.filter((p) => p.ready).length;
  const notReadyNames = players.filter((p) => !p.ready).map((p) => p.displayName);

  if (totalCount < minPlayers) {
    return {
      canStart: false,
      reason: `Need ${minPlayers}+ Players (${totalCount}/${minPlayers})`,
      readyCount,
      totalCount,
      notReadyNames,
    };
  }

  if (notReadyNames.length > 0) {
    return {
      canStart: false,
      reason: `Waiting for Ready (${readyCount}/${totalCount})`,
      readyCount,
      totalCount,
      notReadyNames,
    };
  }

  return {
    canStart: true,
    reason: 'All Housemates Ready',
    readyCount,
    totalCount,
    notReadyNames: [],
  };
}

export interface LobbyEventRecord {
  id: string;
  senderUid: string;
  senderName: string;
  type: 'kuya' | 'chat' | 'task' | 'eliminate' | 'tag' | 'meeting' | 'violation';
  text: string;
}

export interface HouseTaskDef {
  id: string;
  title: string;
  instruction: string;
  roomId: RoomId;
  roomName: string;
  x: number;
  y: number;
  z: number;
  durationLabel: string;
}

export interface GameModeMeta {
  id: GameModeId;
  name: string;
  tagalogTitle: string;
  minPlayers: number;
  summary: string;
  durationSeconds: number;
  countdownSeconds: number;
  accentHex: string;
}

export const GAME_MODES: Record<GameModeId, GameModeMeta> = {
  free_roam: {
    id: 'free_roam',
    name: 'House Tour & Roleplay',
    tagalogTitle: 'Bahay ni Kuya Free Roam',
    minPlayers: 1,
    summary:
      'Explore all 16 rooms together, customize Chibi looks, sit/lie anywhere, and operate the 2F Control Room.',
    durationSeconds: 0,
    countdownSeconds: 3,
    accentHex: '#38bdf8',
  },
  hide_and_seek: {
    id: 'hide_and_seek',
    name: 'PBB Hide & Seek',
    tagalogTitle: 'Taguan sa Bahay ni Kuya',
    minPlayers: 2,
    summary:
      'Hiders scatter across 1F rooms during the 15s countdown. The Seeker hunts and tags hiders before Kuya’s timer expires.',
    durationSeconds: 180,
    countdownSeconds: 15,
    accentHex: '#facc15',
  },
  impostor: {
    id: 'impostor',
    name: 'Secret Housemate (Impostor)',
    tagalogTitle: 'Lihim na Kasabwat',
    minPlayers: 3,
    summary:
      'Housemates complete Weekly Tasks while Secret Impostors eliminate players & sabotage lights. Vote in Confession Meetings!',
    durationSeconds: 300,
    countdownSeconds: 8,
    accentHex: '#ef4444',
  },
  task_rush: {
    id: 'task_rush',
    name: 'Ligtask Budget Rush',
    tagalogTitle: 'Lingguhang Tungkulin Challenge',
    minPlayers: 1,
    summary:
      'Race across rooms to finish all assigned Weekly Tasks before Kuya’s clock runs out and earn Ligtask immunity!',
    durationSeconds: 150,
    countdownSeconds: 5,
    accentHex: '#22c55e',
  },
};

export const HOUSE_TASKS: HouseTaskDef[] = [
  {
    id: 'task_kitchen_cook',
    title: 'Cook Housemates Meal',
    instruction: 'Prep ingredients at the Kitchen induction cooktop',
    roomId: 'kitchen',
    roomName: 'Kitchen',
    x: -6.8,
    y: 1.05,
    z: 10.65,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_laundry_wash',
    title: 'Run Weekly Laundry',
    instruction: 'Start a spin cycle on the Laundry washer',
    roomId: 'laundry',
    roomName: 'Laundry',
    x: 10.4,
    y: 1.0,
    z: 5.3,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_gym_cardio',
    title: 'Gym Fitness Quota',
    instruction: 'Log cardio reps beside the Gym treadmill & dumbbells',
    roomId: 'gym',
    roomName: 'Gym Area',
    x: 13.8,
    y: 1.05,
    z: 16.5,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_storage_crates',
    title: 'Sort Storage Supplies',
    instruction: 'Organize Kuya’s weekly delivery crates in Storage',
    roomId: 'storage',
    roomName: 'Storage Room',
    x: -4.9,
    y: 1.05,
    z: -10.5,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_living_tidy',
    title: 'Tidy Living Center Table',
    instruction: 'Prepare the Living Area coffee table for House Meeting',
    roomId: 'living',
    roomName: 'Living Area',
    x: 5.6,
    y: 0.72,
    z: 14.35,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_garden_plants',
    title: 'Tend External Den Plants',
    instruction: 'Water the tropical planters in External Den',
    roomId: 'external_den',
    roomName: 'External Den',
    x: -13.6,
    y: 0.95,
    z: 14.2,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_dining_set',
    title: 'Set 12-Seat Banquet Table',
    instruction: 'Arrange dinner plates on the Dining Area table',
    roomId: 'dining',
    roomName: 'Dining Area',
    x: -5.1,
    y: 0.95,
    z: 16.2,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_sauna_heat',
    title: 'Calibrate Sauna Heater',
    instruction: 'Check ember stones inside the Infrared Sauna',
    roomId: 'sauna',
    roomName: 'Sauna',
    x: -14.4,
    y: 0.95,
    z: 5.8,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_girls_vanity',
    title: "Girls' Room Mirror Check",
    instruction: "Straighten the Hollywood vanity in Girls' Bedroom",
    roomId: 'girls_bedroom',
    roomName: "Girls' Bedroom",
    x: -5.5,
    y: 1.1,
    z: 2.35,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_boys_wardrobe',
    title: "Boys' Room Linen Inspection",
    instruction: "Check wardrobe & green mirror in Boys' Bedroom",
    roomId: 'boys_bedroom',
    roomName: "Boys' Bedroom",
    x: -5.5,
    y: 1.1,
    z: -0.6,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_activity_stage',
    title: 'Prep Activity Arena Stage',
    instruction: 'Align task cones on the Activity Area podium',
    roomId: 'activity',
    roomName: 'Activity Area',
    x: 4.7,
    y: 0.95,
    z: -22.8,
    durationLabel: 'Quick Action',
  },
  {
    id: 'task_bath_sanitize',
    title: 'Sanitize Wash Basins',
    instruction: 'Wipe the triple wash basins outside Bath 1 & 2',
    roomId: 'bathrooms',
    roomName: 'Bath Rooms',
    x: 4.8,
    y: 1.05,
    z: 5.2,
    durationLabel: 'Quick Action',
  },
];

export const EMERGENCY_BUTTON_POS = {
  x: 5.6,
  y: 0.65,
  z: 14.35,
  roomId: 'living' as RoomId,
  label: 'Living Area House Meeting Bell',
};

export const CONFESSION_SUMMON_POS = {
  x: 7.4,
  y: 1.0,
  z: -13.7,
  roomId: 'confession' as RoomId,
  label: 'Confession Room Kuya Desk',
};

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generatePairingCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(rng() * PAIRING_ALPHABET.length) % PAIRING_ALPHABET.length;
    code += PAIRING_ALPHABET[idx];
  }
  return code;
}

export function normalizePairingCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidPairingCode(raw: string): boolean {
  return /^[A-Z0-9]{6}$/.test(raw);
}

export function parseJoinCodeFromUrl(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('join') ?? params.get('code');
    if (!raw) return null;
    const clean = normalizePairingCode(raw);
    return isValidPairingCode(clean) ? clean : null;
  } catch {
    return null;
  }
}

/**
 * STRICT CONTROL ROOM ACCESS GUARD:
 * Players may ONLY open the Control Room Console [L] or 14-Cam Live CCTV [C]
 * when physically inside the 2F Control Room suite (accessed via Elevator to 2F).
 */
export function canAccessControlRoomPanels(roomId: RoomId, x: number, z: number): boolean {
  if (roomId !== 'control_room') return false;
  return x >= 27.8 && x <= 37.4 && z >= 5.2 && z <= 12.6;
}

export function createDefaultStats(): PlayerStats {
  return {
    gamesPlayed: 0,
    wins: 0,
    tasksCompleted: 0,
    violations: 0,
    seekerWins: 0,
    impostorWins: 0,
  };
}

function pickRandomTasks(count: number, rng: () => number): string[] {
  const pool = [...HOUSE_TASKS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length)).map((t) => t.id);
}

export interface RoleAssignmentResult {
  rolesByUid: Record<string, PlayerRole>;
  tasksByUid: Record<string, string[]>;
  totalTasksGoal: number;
  seekerUid: string | null;
  impostorUids: string[];
}

export function assignMatchRolesAndTasks(
  playerUids: string[],
  mode: GameModeId,
  rng: () => number = Math.random,
): RoleAssignmentResult {
  const ordered = [...playerUids];
  for (let i = ordered.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  }

  const rolesByUid: Record<string, PlayerRole> = {};
  const tasksByUid: Record<string, string[]> = {};
  let totalTasksGoal = 0;
  let seekerUid: string | null = null;
  const impostorUids: string[] = [];

  if (mode === 'free_roam') {
    for (const uid of playerUids) {
      rolesByUid[uid] = 'housemate';
      tasksByUid[uid] = pickRandomTasks(4, rng);
    }
    return { rolesByUid, tasksByUid, totalTasksGoal: 0, seekerUid, impostorUids };
  }

  if (mode === 'hide_and_seek') {
    seekerUid = ordered[0] ?? null;
    for (const uid of playerUids) {
      rolesByUid[uid] = uid === seekerUid ? 'seeker' : 'hider';
      tasksByUid[uid] = [];
    }
    return { rolesByUid, tasksByUid, totalTasksGoal: 0, seekerUid, impostorUids };
  }

  if (mode === 'task_rush') {
    for (const uid of playerUids) {
      rolesByUid[uid] = 'housemate';
      const tasks = pickRandomTasks(5, rng);
      tasksByUid[uid] = tasks;
      totalTasksGoal += tasks.length;
    }
    return { rolesByUid, tasksByUid, totalTasksGoal, seekerUid, impostorUids };
  }

  // 'impostor' (Secret Housemate)
  const impostorCount = playerUids.length >= 6 ? 2 : 1;
  for (let i = 0; i < ordered.length; i++) {
    const uid = ordered[i];
    if (i < impostorCount) {
      rolesByUid[uid] = 'impostor';
      impostorUids.push(uid);
      // Impostors receive fake task list for cover, does not add to crew totalTasksGoal
      tasksByUid[uid] = pickRandomTasks(4, rng);
    } else {
      rolesByUid[uid] = 'housemate';
      const tasks = pickRandomTasks(4, rng);
      tasksByUid[uid] = tasks;
      totalTasksGoal += tasks.length;
    }
  }

  return { rolesByUid, tasksByUid, totalTasksGoal, seekerUid, impostorUids };
}

export interface MatchOutcome {
  ended: boolean;
  winner: string;
  winnerReason: string;
}

export function evaluateMatchOutcome(
  mode: GameModeId,
  players: Pick<LobbyPlayerRecord, 'uid' | 'displayName' | 'role' | 'alive' | 'caught'>[],
  totalTasksGoal: number,
  tasksCompletedCount: number,
  remainingMs: number,
): MatchOutcome {
  if (mode === 'free_roam') {
    return { ended: false, winner: '', winnerReason: '' };
  }

  if (mode === 'hide_and_seek') {
    const hiders = players.filter((p) => p.role === 'hider');
    const uncaught = hiders.filter((p) => !p.caught && p.alive);
    if (hiders.length > 0 && uncaught.length === 0) {
      return {
        ended: true,
        winner: 'seeker',
        winnerReason: 'The Seeker found and tagged every Housemate!',
      };
    }
    if (remainingMs <= 0) {
      return {
        ended: true,
        winner: 'hiders',
        winnerReason: `${uncaught.length} Housemate(s) stayed hidden until Kuya’s timer expired!`,
      };
    }
    return { ended: false, winner: '', winnerReason: '' };
  }

  if (mode === 'task_rush') {
    if (totalTasksGoal > 0 && tasksCompletedCount >= totalTasksGoal) {
      return {
        ended: true,
        winner: 'housemates',
        winnerReason: 'All Weekly Tasks completed! Full 100% house budget & Ligtask secured!',
      };
    }
    if (remainingMs <= 0) {
      return {
        ended: true,
        winner: 'kuya',
        winnerReason: `Time expired! Completed ${tasksCompletedCount}/${totalTasksGoal} Weekly Tasks.`,
      };
    }
    return { ended: false, winner: '', winnerReason: '' };
  }

  // 'impostor'
  const aliveCrew = players.filter((p) => p.role === 'housemate' && p.alive);
  const aliveImpostors = players.filter((p) => p.role === 'impostor' && p.alive);

  if (players.some((p) => p.role === 'impostor') && aliveImpostors.length === 0) {
    return {
      ended: true,
      winner: 'housemates',
      winnerReason: 'All Secret Impostors were evicted in Confession Voting!',
    };
  }
  if (totalTasksGoal > 0 && tasksCompletedCount >= totalTasksGoal) {
    return {
      ended: true,
      winner: 'housemates',
      winnerReason: 'Housemates finished all Weekly Tasks before the Impostors could stop them!',
    };
  }
  if (aliveImpostors.length > 0 && aliveImpostors.length >= aliveCrew.length) {
    return {
      ended: true,
      winner: 'impostor',
      winnerReason: 'Secret Impostors outnumber the remaining Housemates!',
    };
  }
  if (remainingMs <= 0) {
    return {
      ended: true,
      winner: 'housemates',
      winnerReason: 'Housemates survived until Eviction Night!',
    };
  }

  return { ended: false, winner: '', winnerReason: '' };
}

export interface VoteTallyResult {
  evictedUid: string | null;
  tie: boolean;
  skipVotes: number;
  counts: Record<string, number>;
}

export function tallyEvictionVotes(
  players: Pick<LobbyPlayerRecord, 'uid' | 'alive' | 'voteTargetUid'>[],
): VoteTallyResult {
  const counts: Record<string, number> = {};
  let skipVotes = 0;

  for (const p of players) {
    if (!p.alive) continue;
    const target = p.voteTargetUid;
    if (!target || target === 'SKIP') {
      skipVotes++;
    } else {
      counts[target] = (counts[target] ?? 0) + 1;
    }
  }

  let bestTarget: string | null = null;
  let bestVotes = 0;
  let tie = false;

  for (const [uid, count] of Object.entries(counts)) {
    if (count > bestVotes) {
      bestVotes = count;
      bestTarget = uid;
      tie = false;
    } else if (count === bestVotes && count > 0) {
      tie = true;
    }
  }

  if (tie || bestVotes <= skipVotes || !bestTarget) {
    return { evictedUid: null, tie: tie || bestVotes === skipVotes, skipVotes, counts };
  }

  return { evictedUid: bestTarget, tie: false, skipVotes, counts };
}
