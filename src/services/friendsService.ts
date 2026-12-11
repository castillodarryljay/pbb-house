import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  GAME_MODES,
  normalizePairingCode,
  type GameModeId,
} from '../engine/gameModes';
import {
  generateFriendCode,
  normalizeFriendCode,
  type FriendEdgeRecord,
  type FriendRequestRecord,
  type GameInviteRecord,
  type PresenceStatus,
  type PublicPlayerProfile,
} from '../engine/friendsTypes';

import {
  sanitizePublicPhotoURL,
  sanitizeUsernameInput,
} from '../engine/avatarConfig';

function clampStr(value: string, maxLen: number, fallback = ''): string {
  const trimmed = (value || fallback).trim();
  return trimmed.slice(0, maxLen);
}

/**
 * Ensures the signed-in player has a PII-free public presence card (/publicProfiles/{uid})
 * and a unique 8-character Friend Code lookup document (/friendCodes/{code}).
 */
export async function ensurePublicProfileAndFriendCode(
  uid: string,
  displayName: string,
  photoURL: string,
): Promise<PublicPlayerProfile> {
  const pubRef = doc(db, 'publicProfiles', uid);
  const safeName = clampStr(sanitizeUsernameInput(displayName, 'Housemate'), 50, 'Housemate');
  const safePhoto = sanitizePublicPhotoURL(photoURL, uid);

  try {
    const existingSnap = await getDoc(pubRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data() as Partial<PublicPlayerProfile>;
      const friendCode = normalizeFriendCode(data.friendCode || '') || generateFriendCode(uid);
      const nowMs = Date.now();
      await updateDoc(pubRef, {
        displayName: safeName,
        photoURL: safePhoto,
        status: 'online',
        roomCode: '',
        roomMode: '',
        roomName: 'Living Area',
        lastSeenMs: nowMs,
        updatedAt: serverTimestamp(),
      });
      return {
        uid,
        friendCode,
        displayName: safeName,
        photoURL: safePhoto,
        status: 'online',
        roomCode: '',
        roomMode: '',
        roomName: 'Living Area',
        lastSeenMs: nowMs,
      };
    }

    // Allocate an unclaimed 8-char friend code
    let chosenCode = generateFriendCode(uid);
    for (let attempt = 0; attempt < 6; attempt++) {
      const codeRef = doc(db, 'friendCodes', chosenCode);
      const codeSnap = await getDoc(codeRef);
      if (!codeSnap.exists() || codeSnap.data()?.uid === uid) {
        if (!codeSnap.exists()) {
          await setDoc(codeRef, {
            code: chosenCode,
            uid,
            createdAt: serverTimestamp(),
          });
        }
        break;
      }
      chosenCode = generateFriendCode();
    }

    const nowMs = Date.now();
    const profile: PublicPlayerProfile = {
      uid,
      friendCode: chosenCode,
      displayName: safeName,
      photoURL: safePhoto,
      status: 'online',
      roomCode: '',
      roomMode: '',
      roomName: 'Living Area',
      lastSeenMs: nowMs,
    };

    await setDoc(pubRef, {
      ...profile,
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${uid}`);
  }
}

export async function publishPresenceHeartbeat(
  uid: string,
  displayName: string,
  photoURL: string,
  status: PresenceStatus,
  roomCode: string,
  roomMode: GameModeId | '',
  roomName: string,
): Promise<void> {
  const pubRef = doc(db, 'publicProfiles', uid);
  try {
    await updateDoc(pubRef, {
      displayName: clampStr(sanitizeUsernameInput(displayName, 'Housemate'), 50, 'Housemate'),
      photoURL: sanitizePublicPhotoURL(photoURL, uid),
      status,
      roomCode: roomCode ? normalizePairingCode(roomCode) : '',
      roomMode: roomMode || '',
      roomName: clampStr(roomName, 40, ''),
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Heartbeat failures are non-fatal (e.g. transient network drop)
  }
}

export async function setPresenceOffline(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      status: 'offline',
      roomCode: '',
      roomMode: '',
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best-effort offline update
  }
}

export function subscribeFriendsList(
  uid: string,
  onFriends: (friends: FriendEdgeRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'friends'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendEdgeRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Partial<FriendEdgeRecord>;
        if (data.friendUid) {
          list.push({
            friendUid: data.friendUid,
            displayName: sanitizeUsernameInput(data.displayName || 'Housemate', 'Housemate'),
            photoURL: sanitizePublicPhotoURL(data.photoURL, data.friendUid),
            friendCode: data.friendCode || '',
          });
        }
      });
      onFriends(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/friends`);
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

/**
 * Subscribes to individual /publicProfiles/{friendUid} docs (no list query!)
 * to get real-time Online / In Lobby / In Game / Offline status for each friend.
 */
export function subscribeFriendPresences(
  friendUids: string[],
  onChange: (presences: Record<string, PublicPlayerProfile>) => void,
): Unsubscribe {
  const uniqueUids = Array.from(new Set(friendUids)).slice(0, 50);
  if (uniqueUids.length === 0) {
    onChange({});
    return () => {};
  }

  const map: Record<string, PublicPlayerProfile> = {};
  const unsubs: Unsubscribe[] = [];

  for (const fUid of uniqueUids) {
    const unsub = onSnapshot(
      doc(db, 'publicProfiles', fUid),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data() as PublicPlayerProfile;
          map[fUid] = {
            ...raw,
            displayName: sanitizeUsernameInput(raw.displayName || 'Housemate', 'Housemate'),
            photoURL: sanitizePublicPhotoURL(raw.photoURL, fUid),
          };
        } else {
          delete map[fUid];
        }
        onChange({ ...map });
      },
      () => {
        // Ignore single-doc transient read issues
      },
    );
    unsubs.push(unsub);
  }

  return () => {
    for (const u of unsubs) u();
  };
}

export function subscribeFriendRequests(
  uid: string,
  onIncoming: (reqs: FriendRequestRecord[]) => void,
  onOutgoing: (reqs: FriendRequestRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const incomingQ = query(
    collection(db, 'friendRequests'),
    where('toUid', '==', uid),
    limit(30),
  );
  const outgoingQ = query(
    collection(db, 'friendRequests'),
    where('fromUid', '==', uid),
    limit(30),
  );

  const unsubIn = onSnapshot(
    incomingQ,
    (snap) => {
      const list: FriendRequestRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as FriendRequestRecord;
        if (data.status === 'pending') list.push(data);
      });
      onIncoming(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'friendRequests(incoming)');
      } catch (e) {
        onError(e as Error);
      }
    },
  );

  const unsubOut = onSnapshot(
    outgoingQ,
    (snap) => {
      const list: FriendRequestRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as FriendRequestRecord;
        if (data.status === 'pending') list.push(data);
      });
      onOutgoing(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'friendRequests(outgoing)');
      } catch (e) {
        onError(e as Error);
      }
    },
  );

  return () => {
    unsubIn();
    unsubOut();
  };
}

export function subscribeIncomingGameInvites(
  uid: string,
  onInvites: (invites: GameInviteRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, 'gameInvites'), where('toUid', '==', uid), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const list: GameInviteRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as GameInviteRecord;
        if (data.status === 'pending' && data.expiresAtMs > now) {
          list.push(data);
        }
      });
      list.sort((a, b) => b.expiresAtMs - a.expiresAtMs);
      onInvites(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'gameInvites(incoming)');
      } catch (e) {
        onError(e as Error);
      }
    },
  );
}

export async function sendFriendRequestByCode(
  myProfile: PublicPlayerProfile,
  rawCode: string,
): Promise<{ status: 'sent' | 'auto_accepted'; targetName: string }> {
  const cleanCode = normalizeFriendCode(rawCode);
  if (cleanCode.length !== 8) {
    throw new Error('Enter a valid 8-character Friend Code (e.g. ABCD-1234).');
  }
  if (cleanCode === myProfile.friendCode) {
    throw new Error("That's your own Friend Code! Share it with a friend so they can add you.");
  }

  const codeSnap = await getDoc(doc(db, 'friendCodes', cleanCode));
  if (!codeSnap.exists()) {
    throw new Error(`No Housemate found for Friend Code "${cleanCode}".`);
  }
  const targetUid = String(codeSnap.data()?.uid || '');
  if (!targetUid) {
    throw new Error('Friend Code record is incomplete.');
  }

  return sendFriendRequestByUid(myProfile, targetUid);
}

export async function sendFriendRequestByUid(
  myProfile: PublicPlayerProfile,
  targetUid: string,
): Promise<{ status: 'sent' | 'auto_accepted'; targetName: string }> {
  if (targetUid === myProfile.uid) {
    throw new Error("You can't send a friend request to yourself.");
  }

  // Check if already friends
  const existingFriend = await getDoc(doc(db, 'users', myProfile.uid, 'friends', targetUid));
  if (existingFriend.exists()) {
    throw new Error('You are already friends with this Housemate!');
  }

  const targetPubSnap = await getDoc(doc(db, 'publicProfiles', targetUid));
  if (!targetPubSnap.exists()) {
    throw new Error('That Housemate has not activated their online profile yet.');
  }
  const targetPub = targetPubSnap.data() as PublicPlayerProfile;

  // If the other player already sent US a pending request, accept it automatically!
  const reverseReqId = `${targetUid}__${myProfile.uid}`;
  const reverseReqRef = doc(db, 'friendRequests', reverseReqId);
  const reverseSnap = await getDoc(reverseReqRef);
  if (reverseSnap.exists() && reverseSnap.data()?.status === 'pending') {
    await acceptFriendRequest(reverseSnap.data() as FriendRequestRecord, myProfile);
    return { status: 'auto_accepted', targetName: targetPub.displayName };
  }

  // Check if we already sent a request
  const reqId = `${myProfile.uid}__${targetUid}`;
  const reqRef = doc(db, 'friendRequests', reqId);
  const existingReq = await getDoc(reqRef);
  if (existingReq.exists()) {
    if (existingReq.data()?.status === 'pending') {
      throw new Error(`Friend request already sent to ${targetPub.displayName}!`);
    }
    // Clear old declined/accepted doc before creating fresh request
    await deleteDoc(reqRef);
  }

  try {
    await setDoc(reqRef, {
      id: reqId,
      fromUid: myProfile.uid,
      fromName: clampStr(sanitizeUsernameInput(myProfile.displayName, 'Housemate'), 50, 'Housemate'),
      fromPhotoURL: sanitizePublicPhotoURL(myProfile.photoURL, myProfile.uid),
      fromFriendCode: myProfile.friendCode,
      toUid: targetPub.uid,
      toName: clampStr(sanitizeUsernameInput(targetPub.displayName, 'Housemate'), 50, 'Housemate'),
      toPhotoURL: sanitizePublicPhotoURL(targetPub.photoURL, targetPub.uid),
      toFriendCode: targetPub.friendCode,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { status: 'sent', targetName: targetPub.displayName };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `friendRequests/${reqId}`);
  }
}

export async function acceptFriendRequest(
  req: FriendRequestRecord,
  myProfile: PublicPlayerProfile,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'friendRequests', req.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', myProfile.uid, 'friends', req.fromUid), {
      friendUid: req.fromUid,
      displayName: clampStr(sanitizeUsernameInput(req.fromName, 'Housemate'), 50, 'Housemate'),
      photoURL: sanitizePublicPhotoURL(req.fromPhotoURL, req.fromUid),
      friendCode: normalizeFriendCode(req.fromFriendCode) || '00000000',
      addedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', req.fromUid, 'friends', myProfile.uid), {
      friendUid: myProfile.uid,
      displayName: clampStr(sanitizeUsernameInput(myProfile.displayName, 'Housemate'), 50, 'Housemate'),
      photoURL: sanitizePublicPhotoURL(myProfile.photoURL, myProfile.uid),
      friendCode: myProfile.friendCode,
      addedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `friendRequests/${req.id}`);
  }
}

export async function declineFriendRequest(requestId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'friendRequests', requestId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friendRequests/${requestId}`);
  }
}

export async function cancelFriendRequest(requestId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'friendRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `friendRequests/${requestId}`);
  }
}

export async function removeFriend(myUid: string, friendUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', myUid, 'friends', friendUid));
    batch.delete(doc(db, 'users', friendUid, 'friends', myUid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${myUid}/friends/${friendUid}`);
  }
}

export async function sendGameInvite(
  myProfile: PublicPlayerProfile,
  friendUid: string,
  roomCode: string,
  mode: GameModeId,
  note = '',
): Promise<void> {
  const cleanCode = normalizePairingCode(roomCode);
  const inviteId = `inv_${Date.now()}_${myProfile.uid.slice(0, 8)}`;
  const modeMeta = GAME_MODES[mode];
  try {
    await setDoc(doc(db, 'gameInvites', inviteId), {
      id: inviteId,
      fromUid: myProfile.uid,
      fromName: clampStr(sanitizeUsernameInput(myProfile.displayName, 'Housemate'), 50, 'Housemate'),
      fromPhotoURL: sanitizePublicPhotoURL(myProfile.photoURL, myProfile.uid),
      toUid: friendUid,
      roomCode: cleanCode,
      mode,
      modeName: clampStr(modeMeta.name, 50, 'PBB Match'),
      note: clampStr(note, 120, ''),
      status: 'pending',
      expiresAtMs: Date.now() + 90_000,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `gameInvites/${inviteId}`);
  }
}

export async function respondToGameInvite(
  inviteId: string,
  decision: 'accepted' | 'declined',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'gameInvites', inviteId), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameInvites/${inviteId}`);
  }
}
