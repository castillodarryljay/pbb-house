# Security Specification & Hardening Checklist

## 1. Data Invariants
- `/users/{uid}` contains PII (`email`). Only the authenticated verified owner (`request.auth.uid == uid`) may read (`get`), create, update, or delete their profile; `allow list` is denied (`false`).
- `/lobbies/{roomCode}` is keyed strictly by a 6-character uppercase alphanumeric pairing code (`^[A-Z0-9]{6}$`). `allow list` restricts queries strictly to `resource.data.hostUid == request.auth.uid`. `hostUid`, `code`, and `createdAt` are immutable after creation.
- `/lobbies/{roomCode}/players/{playerUid}` requires parent `/lobbies/{roomCode}` to exist (Master Gate). Players may only read player lists if they are the room host or a registered member of that lobby. Only the player themselves, the room host, or an active seeker/impostor performing a validated tag/elimination action in that room may mutate player state.
- `/lobbies/{roomCode}/events/{eventId}` requires parent `/lobbies/{roomCode}` to exist and membership in that lobby; `senderUid` must equal `request.auth.uid` and `createdAt == request.time`.

## 2. Adversarial Payloads Blocked by Rules
1. Unauthenticated read of `/users/{uid}` -> DENIED.
2. Authenticated non-owner `get` or `list` of `/users/{otherUid}` -> DENIED (PII isolation).
3. Unverified email account writing to `/users/{uid}` or `/lobbies/{roomCode}` -> DENIED.
4. Spoofed `uid` or `hostUid` in create payload (`uid != request.auth.uid`) -> DENIED.
5. Client-forged timestamp (`createdAt != request.time` or `updatedAt != request.time`) -> DENIED.
6. Mutating immutable `createdAt`, `hostUid`, or `code` on `/lobbies/{roomCode}` update -> DENIED.
7. Shadow/ghost field injection (e.g. `isAdmin: true`) via `keys().hasOnly(...)` & `affectedKeys().hasOnly(...)` -> DENIED.
8. Oversized string poisoning (`displayName` 2KB, `announcement` 5KB) -> DENIED via `.size()` caps.
9. Invalid document ID injection (`../evil` or 1.5KB ID) -> DENIED via `isValidId()` / `isValidRoomCode()`.
10. Unbounded array injection (`assignedTaskIds` size 500) -> DENIED via `.size() <= 12`.
11. Blanket listing of all `/lobbies` -> DENIED (`allow list` checks `resource.data.hostUid == request.auth.uid`).
12. Creating orphaned player/event under non-existent `/lobbies/{fakeCode}` -> DENIED via `exists()` Master Gate.
