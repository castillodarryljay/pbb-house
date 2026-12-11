import type { GameModeId } from './gameModes';

export type PresenceStatus = 'online' | 'in_lobby' | 'in_game' | 'offline';

export interface PublicPlayerProfile {
  uid: string;
  friendCode: string;
  displayName: string;
  photoURL: string;
  status: PresenceStatus;
  roomCode: string;
  roomMode: GameModeId | '';
  roomName: string;
  lastSeenMs: number;
}

export interface FriendEdgeRecord {
  friendUid: string;
  displayName: string;
  photoURL: string;
  friendCode: string;
}

export interface FriendRequestRecord {
  id: string;
  fromUid: string;
  fromName: string;
  fromPhotoURL: string;
  fromFriendCode: string;
  toUid: string;
  toName: string;
  toPhotoURL: string;
  toFriendCode: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface GameInviteRecord {
  id: string;
  fromUid: string;
  fromName: string;
  fromPhotoURL: string;
  toUid: string;
  roomCode: string;
  mode: GameModeId;
  modeName: string;
  note: string;
  status: 'pending' | 'accepted' | 'declined';
  expiresAtMs: number;
}

const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Deterministic-feeling friendly 8-char code derived from uid + salt fallback */
export function generateFriendCode(seed?: string): string {
  if (seed && seed.length >= 6) {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    let out = '';
    for (let i = 0; i < 8; i++) {
      hash ^= hash >>> 13;
      hash = Math.imul(hash, 1274126177);
      const idx = Math.abs(hash + i * 31) % FRIEND_CODE_ALPHABET.length;
      out += FRIEND_CODE_ALPHABET[idx];
    }
    return out;
  }
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += FRIEND_CODE_ALPHABET[Math.floor(Math.random() * FRIEND_CODE_ALPHABET.length)];
  }
  return out;
}

export function normalizeFriendCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function formatFriendCode(code: string): string {
  const clean = normalizeFriendCode(code);
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}

/** Threshold after which an inactive player is treated as offline (65 seconds) */
export const PRESENCE_OFFLINE_THRESHOLD_MS = 65_000;

export function getEffectivePresenceStatus(
  profile: PublicPlayerProfile | undefined,
  nowMs: number,
): PresenceStatus {
  if (!profile) return 'offline';
  if (profile.status === 'offline') return 'offline';
  if (!profile.lastSeenMs || nowMs - profile.lastSeenMs > PRESENCE_OFFLINE_THRESHOLD_MS) {
    return 'offline';
  }
  return profile.status;
}

export function formatLastSeen(lastSeenMs: number, nowMs: number): string {
  if (!lastSeenMs) return 'Offline';
  const diffSec = Math.max(0, Math.floor((nowMs - lastSeenMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}
