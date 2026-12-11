import type { ChibiCharacterConfig, PlayerPose, PlayerPosture, RoomId } from './types';

export type GameModeId =
  | 'free_roam'
  | 'hide_and_seek'
  | 'freeze_tag'
  | 'impostor'
  | 'task_rush'
  | 'golden_medallion'
  | 'kuya_says';

export type LobbyStatus = 'waiting' | 'countdown' | 'playing' | 'meeting' | 'ended';
export type PlayerRole = 'housemate' | 'seeker' | 'hider' | 'impostor' | 'kuya';
export type SabotageKind = 'none' | 'lights_out' | 'lockdown';
export type KuyaLightPhase = 'green' | 'yellow' | 'red';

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
  kind?: 'task' | 'medallion';
}

export interface GameModeMeta {
  id: GameModeId;
  name: string;
  shortName: string;
  tagalogTitle: string;
  minPlayers: number;
  soloSupported: boolean;
  summary: string;
  durationSeconds: number;
  countdownSeconds: number;
  accentHex: string;
}

export const GAME_MODES: Record<GameModeId, GameModeMeta> = {
  free_roam: {
    id: 'free_roam',
    name: 'House Tour & Roleplay',
    shortName: 'Free Roam',
    tagalogTitle: 'Bahay ni Kuya Free Roam',
    minPlayers: 1,
    soloSupported: true,
    summary:
      'Explore all 16 rooms together, customize Chibi looks, pose or chill anywhere, and run the 2F Control Room.',
    durationSeconds: 0,
    countdownSeconds: 3,
    accentHex: '#38bdf8',
  },
  hide_and_seek: {
    id: 'hide_and_seek',
    name: 'PBB Hide & Seek',
    shortName: 'Hide & Seek',
    tagalogTitle: 'Taguan sa Bahay ni Kuya',
    minPlayers: 2,
    soloSupported: false,
    summary:
      'Hiders scatter during a 15s veiled countdown while the Seeker waits. Stay hidden until Kuya’s timer expires!',
    durationSeconds: 180,
    countdownSeconds: 15,
    accentHex: '#facc15',
  },
  freeze_tag: {
    id: 'freeze_tag',
    name: 'PBB Freeze Tag',
    shortName: 'Freeze Tag',
    tagalogTitle: 'Tumbang / Agawan Tag',
    minPlayers: 2,
    soloSupported: false,
    summary:
      'One Seeker freezes Runners on touch. Free teammates can rescue frozen friends — freeze everyone at once to win!',
    durationSeconds: 180,
    countdownSeconds: 10,
    accentHex: '#06b6d4',
  },
  impostor: {
    id: 'impostor',
    name: 'Secret Housemate',
    shortName: 'Impostor',
    tagalogTitle: 'Lihim na Kasabwat',
    minPlayers: 3,
    soloSupported: false,
    summary:
      'Finish Weekly Tasks while Secret Impostors eliminate housemates and sabotage lights or doors. Vote in Confession!',
    durationSeconds: 300,
    countdownSeconds: 8,
    accentHex: '#ef4444',
  },
  task_rush: {
    id: 'task_rush',
    name: 'Ligtask Budget Rush',
    shortName: 'Task Rush',
    tagalogTitle: 'Lingguhang Tungkulin',
    minPlayers: 1,
    soloSupported: true,
    summary:
      'Race across rooms to finish all assigned Weekly Tasks before Kuya’s clock expires and earn Ligtask immunity!',
    durationSeconds: 150,
    countdownSeconds: 5,
    accentHex: '#22c55e',
  },
  golden_medallion: {
    id: 'golden_medallion',
    name: 'Golden Medallion Hunt',
    shortName: 'Medallion Hunt',
    tagalogTitle: 'Hanapan ng Medalyon',
    minPlayers: 1,
    soloSupported: true,
    summary:
      'Hunt glowing Golden PBB Medallions hidden inside secret corners of Bahay ni Kuya. First to collect all wins!',
    durationSeconds: 150,
    countdownSeconds: 5,
    accentHex: '#f59e0b',
  },
  kuya_says: {
    id: 'kuya_says',
    name: 'Kuya Says: Freeze!',
    shortName: 'Kuya Says',
    tagalogTitle: 'Hinto! Galaw! ni Kuya',
    minPlayers: 1,
    soloSupported: true,
    summary:
      'Red Light, Green Light inside the house! Sprint on GALAW, stop dead on HINTO — 3 strikes and you are evicted!',
    durationSeconds: 150,
    countdownSeconds: 5,
    accentHex: '#a855f7',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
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
    kind: 'task',
  },
  // Golden Medallion Hunt locations (hidden across iconic Bahay ni Kuya rooms)
  {
    id: 'med_confession_chair',
    title: 'Confession Room Medallion',
    instruction: 'Hidden beside Kuya’s iconic Confession chair',
    roomId: 'confession',
    roomName: 'Confession Room',
    x: 7.2,
    y: 0.95,
    z: -12.6,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_sauna_bench',
    title: 'Sauna Cedar Medallion',
    instruction: 'Tucked near the glowing sauna ember rocks',
    roomId: 'sauna',
    roomName: 'Sauna',
    x: -13.4,
    y: 0.95,
    z: 4.9,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_activity_podium',
    title: 'Arena Champion Medallion',
    instruction: 'Placed at the center of the Activity Area stage',
    roomId: 'activity',
    roomName: 'Activity Area',
    x: 1.8,
    y: 0.95,
    z: -19.5,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_external_poolside',
    title: 'External Den Medallion',
    instruction: 'Glinting by the tropical loungers in External Den',
    roomId: 'external_den',
    roomName: 'External Den',
    x: -12.8,
    y: 0.95,
    z: 11.4,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_storage_vault',
    title: 'Storage Vault Medallion',
    instruction: 'Concealed among Kuya’s weekly supply crates',
    roomId: 'storage',
    roomName: 'Storage Room',
    x: -6.2,
    y: 0.95,
    z: -9.8,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_gym_weights',
    title: 'Gym Iron Medallion',
    instruction: 'Shining next to the Gym free-weight rack',
    roomId: 'gym',
    roomName: 'Gym Area',
    x: 12.6,
    y: 0.95,
    z: 14.4,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_girls_corner',
    title: "Girls' Room Medallion",
    instruction: "Tucked near the vanity mirror in Girls' Bedroom",
    roomId: 'girls_bedroom',
    roomName: "Girls' Bedroom",
    x: -7.6,
    y: 0.95,
    z: 3.1,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_boys_corner',
    title: "Boys' Room Medallion",
    instruction: "Tucked beside the green wardrobe in Boys' Bedroom",
    roomId: 'boys_bedroom',
    roomName: "Boys' Bedroom",
    x: -7.6,
    y: 0.95,
    z: -2.4,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_laundry_nook',
    title: 'Laundry Spin Medallion',
    instruction: 'Resting beside the Laundry area hampers',
    roomId: 'laundry',
    roomName: 'Laundry',
    x: 9.6,
    y: 0.95,
    z: 6.4,
    durationLabel: 'Medallion',
    kind: 'medallion',
  },
  {
    id: 'med_dining_banquet',
    title: 'Banquet Hall Medallion',
    instruction: 'Shining at the head of the Dining Area table',
    roomId: 'dining',
    roomName: 'Dining Area',
    x: -3.2,
    y: 0.95,
    z: 17.6,
    durationLabel: 'Medallion',
    kind: 'medallion',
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

/**
 * Deterministic synced Kuya Says traffic-light cycle shared by Solo & Multiplayer clients.
 * Every 8.2s cycle alternates: Green (4.1s) -> Yellow Warning (1.25s) -> Red Freeze (2.85s),
 * with subtle per-cycle jitter seeded from round + cycle index so players stay alert!
 */
export function getKuyaLightState(
  nowMs: number,
  seedMs: number,
): { phase: KuyaLightPhase; phaseRemainingMs: number; cycleIndex: number } {
  const elapsed = Math.max(0, nowMs - seedMs);
  const cycleMs = 8200;
  const cycleIndex = Math.floor(elapsed / cycleMs);
  const offset = elapsed % cycleMs;

  // Slight deterministic variance in green duration (3.4s..4.5s) based on cycle index
  const hash = Math.abs(Math.sin((cycleIndex + 1) * 12.9898 + (seedMs % 997)) * 43758.5453) % 1;
  const greenMs = 3400 + Math.round(hash * 1100);
  const yellowMs = 1250;

  if (offset < greenMs) {
    return { phase: 'green', phaseRemainingMs: greenMs - offset, cycleIndex };
  }
  if (offset < greenMs + yellowMs) {
    return { phase: 'yellow', phaseRemainingMs: greenMs + yellowMs - offset, cycleIndex };
  }
  return { phase: 'red', phaseRemainingMs: cycleMs - offset, cycleIndex };
}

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

function pickRandomFromPool(poolInput: HouseTaskDef[], count: number, rng: () => number): string[] {
  const pool = [...poolInput];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length)).map((t) => t.id);
}

const STANDARD_TASKS = HOUSE_TASKS.filter((t) => t.kind !== 'medallion');
const MEDALLION_SPOTS = HOUSE_TASKS.filter((t) => t.kind === 'medallion');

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
      tasksByUid[uid] = pickRandomFromPool(STANDARD_TASKS, 4, rng);
    }
    return { rolesByUid, tasksByUid, totalTasksGoal: 0, seekerUid, impostorUids };
  }

  if (mode === 'hide_and_seek' || mode === 'freeze_tag') {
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
      const tasks = pickRandomFromPool(STANDARD_TASKS, 5, rng);
      tasksByUid[uid] = tasks;
      totalTasksGoal += tasks.length;
    }
    return { rolesByUid, tasksByUid, totalTasksGoal, seekerUid, impostorUids };
  }

  if (mode === 'golden_medallion') {
    // Everyone races to find the same shared set of hidden golden medallions!
    const count = playerUids.length === 1 ? 8 : 6;
    const sharedMedallions = pickRandomFromPool(MEDALLION_SPOTS, count, rng);
    for (const uid of playerUids) {
      rolesByUid[uid] = 'housemate';
      tasksByUid[uid] = [...sharedMedallions];
    }
    return { rolesByUid, tasksByUid, totalTasksGoal: sharedMedallions.length, seekerUid, impostorUids };
  }

  if (mode === 'kuya_says') {
    // Race to clear 6 checkpoints while surviving Kuya's Red Light / Green Light!
    const checkpoints = pickRandomFromPool(STANDARD_TASKS, 6, rng);
    for (const uid of playerUids) {
      rolesByUid[uid] = 'housemate';
      tasksByUid[uid] = [...checkpoints];
    }
    return { rolesByUid, tasksByUid, totalTasksGoal: checkpoints.length, seekerUid, impostorUids };
  }

  // 'impostor' (Secret Housemate)
  const impostorCount = playerUids.length >= 6 ? 2 : 1;
  for (let i = 0; i < ordered.length; i++) {
    const uid = ordered[i];
    if (i < impostorCount) {
      rolesByUid[uid] = 'impostor';
      impostorUids.push(uid);
      tasksByUid[uid] = pickRandomFromPool(STANDARD_TASKS, 4, rng);
    } else {
      rolesByUid[uid] = 'housemate';
      const tasks = pickRandomFromPool(STANDARD_TASKS, 4, rng);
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
  players: Array<
    Pick<LobbyPlayerRecord, 'uid' | 'displayName' | 'role' | 'alive' | 'caught'> & {
      assignedTaskIds?: string[];
      completedTaskIds?: string[];
    }
  >,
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

  if (mode === 'freeze_tag') {
    const runners = players.filter((p) => p.role === 'hider');
    const unfrozen = runners.filter((p) => !p.caught && p.alive);
    if (runners.length > 0 && unfrozen.length === 0) {
      return {
        ended: true,
        winner: 'seeker',
        winnerReason: 'Every Runner was frozen simultaneously! The Seeker takes the round!',
      };
    }
    if (remainingMs <= 0) {
      return {
        ended: true,
        winner: 'hiders',
        winnerReason: `${unfrozen.length} Runner(s) stayed unfrozen until Kuya’s clock hit zero!`,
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

  if (mode === 'golden_medallion') {
    const finisher = players.find(
      (p) =>
        (p.assignedTaskIds?.length ?? totalTasksGoal) > 0 &&
        (p.completedTaskIds?.length ?? 0) >= (p.assignedTaskIds?.length ?? totalTasksGoal),
    );
    if (finisher) {
      return {
        ended: true,
        winner: finisher.displayName.slice(0, 30),
        winnerReason: `${finisher.displayName} collected all Golden PBB Medallions first and won Immunity!`,
      };
    }
    if (remainingMs <= 0) {
      const sorted = [...players].sort(
        (a, b) => (b.completedTaskIds?.length ?? 0) - (a.completedTaskIds?.length ?? 0),
      );
      const leader = sorted[0];
      const topScore = leader?.completedTaskIds?.length ?? 0;
      if (leader && topScore > 0) {
        return {
          ended: true,
          winner: leader.displayName.slice(0, 30),
          winnerReason: `Time’s up! ${leader.displayName} leads with ${topScore} Golden Medallion(s)!`,
        };
      }
      return {
        ended: true,
        winner: 'kuya',
        winnerReason: 'Time expired before any Golden Medallion was claimed!',
      };
    }
    return { ended: false, winner: '', winnerReason: '' };
  }

  if (mode === 'kuya_says') {
    const alivePlayers = players.filter((p) => p.alive);
    const finisher = alivePlayers.find(
      (p) =>
        (p.assignedTaskIds?.length ?? totalTasksGoal) > 0 &&
        (p.completedTaskIds?.length ?? 0) >= (p.assignedTaskIds?.length ?? totalTasksGoal),
    );
    if (finisher) {
      return {
        ended: true,
        winner: finisher.displayName.slice(0, 30),
        winnerReason: `${finisher.displayName} cleared every checkpoint and mastered Kuya Says!`,
      };
    }
    if (players.length > 0 && alivePlayers.length === 0) {
      return {
        ended: true,
        winner: 'kuya',
        winnerReason: 'All Housemates hit 3 Red-Light strikes — Kuya wins the round!',
      };
    }
    if (remainingMs <= 0) {
      const sorted = [...alivePlayers].sort(
        (a, b) => (b.completedTaskIds?.length ?? 0) - (a.completedTaskIds?.length ?? 0),
      );
      const leader = sorted[0];
      return {
        ended: true,
        winner: leader ? leader.displayName.slice(0, 30) : 'housemates',
        winnerReason: leader
          ? `Time’s up! ${leader.displayName} survived with ${leader.completedTaskIds?.length ?? 0}/${totalTasksGoal} checkpoints!`
          : 'Housemates survived Kuya Says!',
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
