import {
  deleteField,
  doc,
  getDoc,
  increment,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const APP_OWNER_EMAIL = 'darryljaycastillo06@gmail.com';

export interface CommunityStats {
  registeredCount: number;
  onlineCount: number;
  loaded: boolean;
}

export interface LiveUpdateAnnouncement {
  version: string;
  title: string;
  message: string;
  forceReload: boolean;
  publishedAtMs: number;
}

const HEARTBEAT_TTL_MS = 95_000;
const STALE_PRUNE_AFTER_MS = 180_000;

function clampStr(value: string, maxLen: number, fallback = ''): string {
  const trimmed = (value || fallback).trim();
  return trimmed.slice(0, maxLen);
}

/**
 * Checks locally (in memory only — never displayed or persisted) whether the signed-in
 * account is the app owner so they can publish live update announcements.
 */
export function isAppOwnerEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.trim().toLowerCase() === APP_OWNER_EMAIL);
}

/**
 * Ensures a verified user is counted EXACTLY ONCE in `/appMeta/communityStats.registeredCount`
 * via an atomic writeBatch with `/communityRegistry/{uid}`.
 * Safe to call on every sign-in (skips immediately if already registered).
 */
export async function ensureRegisteredCountTracked(uid: string): Promise<void> {
  if (!uid) return;
  const markerRef = doc(db, 'communityRegistry', uid);
  const statsRef = doc(db, 'appMeta', 'communityStats');
  try {
    const markerSnap = await getDoc(markerRef);
    if (markerSnap.exists()) return;

    const statsSnap = await getDoc(statsRef);
    const batch = writeBatch(db);
    batch.set(markerRef, {
      uid,
      createdAt: serverTimestamp(),
    });

    if (statsSnap.exists()) {
      batch.update(statsRef, {
        registeredCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(statsRef, {
        registeredCount: 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch {
    // Non-fatal: e.g. offline or transient network hiccup
  }
}

/**
 * Publishes a lightweight presence heartbeat into `/appMeta/livePresence` so the
 * Title Screen can display an accurate real-time count of currently online players.
 * Contains zero PII — only opaque UID keys mapped to an expiration timestamp.
 */
export async function publishGlobalOnlineHeartbeat(uid: string): Promise<void> {
  if (!uid) return;
  const presenceRef = doc(db, 'appMeta', 'livePresence');
  const nowMs = Date.now();
  const expiresAtMs = nowMs + HEARTBEAT_TTL_MS;

  try {
    const snap = await getDoc(presenceRef);
    if (!snap.exists()) {
      await setDoc(presenceRef, {
        heartbeats: { [uid]: expiresAtMs },
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const updates: Record<string, unknown> = {
      [`heartbeats.${uid}`]: expiresAtMs,
      updatedAt: serverTimestamp(),
    };

    // Opportunistically prune clearly expired entries (up to 15 per beat) to keep the doc tiny
    const existingMap = (snap.data()?.heartbeats ?? {}) as Record<string, unknown>;
    let pruned = 0;
    for (const [key, val] of Object.entries(existingMap)) {
      if (key === uid) continue;
      if (typeof val === 'number' && val < nowMs - STALE_PRUNE_AFTER_MS) {
        updates[`heartbeats.${key}`] = deleteField();
        pruned += 1;
        if (pruned >= 15) break;
      }
    }

    await updateDoc(presenceRef, updates);
  } catch {
    // Heartbeat failures are non-fatal
  }
}

/**
 * Removes the current player from `/appMeta/livePresence` on sign-out or tab close.
 */
export async function clearGlobalOnlineHeartbeat(uid: string): Promise<void> {
  if (!uid) return;
  const presenceRef = doc(db, 'appMeta', 'livePresence');
  try {
    await updateDoc(presenceRef, {
      [`heartbeats.${uid}`]: deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best-effort cleanup
  }
}

export function countActiveHeartbeats(
  heartbeats: Record<string, unknown> | undefined | null,
  nowMs = Date.now(),
): number {
  if (!heartbeats || typeof heartbeats !== 'object') return 0;
  let count = 0;
  for (const val of Object.values(heartbeats)) {
    if (typeof val === 'number' && val > nowMs) {
      count += 1;
    }
  }
  return count;
}

/**
 * Subscribes to both `/appMeta/communityStats` (registered total) and `/appMeta/livePresence`
 * (real-time online count). Works for both signed-in and signed-out visitors on the Title Screen.
 */
export function subscribeCommunityStats(
  onUpdate: (stats: CommunityStats) => void,
): Unsubscribe {
  let registeredCount = 0;
  let heartbeats: Record<string, unknown> = {};
  let statsLoaded = false;
  let presenceLoaded = false;

  const emit = () => {
    const onlineCount = countActiveHeartbeats(heartbeats, Date.now());
    onUpdate({
      registeredCount: Math.max(registeredCount, onlineCount),
      onlineCount,
      loaded: statsLoaded || presenceLoaded,
    });
  };

  const unsubStats = onSnapshot(
    doc(db, 'appMeta', 'communityStats'),
    (snap) => {
      statsLoaded = true;
      if (snap.exists()) {
        const raw = snap.data()?.registeredCount;
        registeredCount = typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
      } else {
        registeredCount = 0;
      }
      emit();
    },
    () => {
      statsLoaded = true;
      emit();
    },
  );

  const unsubPresence = onSnapshot(
    doc(db, 'appMeta', 'livePresence'),
    (snap) => {
      presenceLoaded = true;
      if (snap.exists()) {
        const raw = snap.data()?.heartbeats;
        heartbeats = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
      } else {
        heartbeats = {};
      }
      emit();
    },
    () => {
      presenceLoaded = true;
      emit();
    },
  );

  // Re-evaluate expired heartbeats locally every 10s without extra Firestore reads
  const tickId = window.setInterval(emit, 10_000);

  return () => {
    window.clearInterval(tickId);
    unsubStats();
    unsubPresence();
  };
}

/**
 * Subscribes to live developer update announcements published to `/appMeta/latestUpdate`.
 */
export function subscribeLatestUpdateAnnouncement(
  onUpdate: (announcement: LiveUpdateAnnouncement | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'appMeta', 'latestUpdate'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data();
      if (typeof data.title !== 'string' || typeof data.publishedAtMs !== 'number') {
        onUpdate(null);
        return;
      }
      onUpdate({
        version: clampStr(String(data.version || 'Update'), 24, 'Update'),
        title: clampStr(String(data.title || 'New Game Update'), 80, 'New Game Update'),
        message: clampStr(String(data.message || ''), 320, ''),
        forceReload: Boolean(data.forceReload),
        publishedAtMs: data.publishedAtMs,
      });
    },
    () => {
      // Non-fatal
    },
  );
}

/**
 * Publishes a live update broadcast to `/appMeta/latestUpdate` (Admin/Owner only).
 * Every player on the Title Screen or inside the game is notified in real time.
 */
export async function publishLiveUpdateAnnouncement(
  version: string,
  title: string,
  message: string,
  forceReload: boolean,
): Promise<LiveUpdateAnnouncement> {
  const payload: LiveUpdateAnnouncement = {
    version: clampStr(version, 24, 'v1.1'),
    title: clampStr(title, 80, 'New Game Update'),
    message: clampStr(message, 320, 'A fresh update is live! Reload to get the latest features and fixes.'),
    forceReload: Boolean(forceReload),
    publishedAtMs: Date.now(),
  };

  const path = 'appMeta/latestUpdate';
  try {
    await setDoc(doc(db, 'appMeta', 'latestUpdate'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
