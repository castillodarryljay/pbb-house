import * as THREE from 'three';
import { ChibiCharacterRig } from './chibiCharacter';
import {
  CONFESSION_SUMMON_POS,
  EMERGENCY_BUTTON_POS,
  HOUSE_TASKS,
  type GameModeId,
  type LobbyPlayerRecord,
  type LobbyStatus,
  type PlayerRole,
  type SabotageKind,
} from './gameModes';
import type { ChibiCharacterConfig, InteractPrompt, PlayerPose, RoomId } from './types';

interface RemoteActorEntry {
  uid: string;
  rig: ChibiCharacterRig;
  nameSprite: THREE.Sprite;
  nameTex: THREE.CanvasTexture;
  nameMat: THREE.SpriteMaterial;
  downMarker: THREE.Mesh;
  freezeRing: THREE.Mesh;
  labelSig: string;
  chibiSig: string;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  currentX: number;
  currentY: number;
  currentZ: number;
  currentYaw: number;
  jumpArcTimer: number;
  wasJumping: boolean;
  data: LobbyPlayerRecord;
}

interface TaskBeaconEntry {
  taskId: string;
  kind: 'task' | 'medallion' | 'checkpoint';
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  x: number;
  y: number;
  z: number;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function paintNameplateTexture(
  canvas: HTMLCanvasElement,
  name: string,
  badge: string,
  badgeColor: string,
) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(8, 13, 24, 0.88)';
  ctx.beginPath();
  ctx.roundRect(12, 10, canvas.width - 24, canvas.height - 20, 14);
  ctx.fill();

  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (badge) {
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillStyle = badgeColor;
    ctx.fillText(badge, canvas.width / 2, 30);

    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(name.slice(0, 18), canvas.width / 2, 62);
  } else {
    ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(name.slice(0, 18), canvas.width / 2, 48);
  }
}

export class RemotePlayersManager {
  public readonly root = new THREE.Group();
  private actors = new Map<string, RemoteActorEntry>();
  private taskBeacons = new Map<string, TaskBeaconEntry>();
  private meetingBellMesh: THREE.Mesh;
  private beaconGeo: THREE.OctahedronGeometry;
  private medallionGeo: THREE.CylinderGeometry;
  private beaconRingGeo: THREE.TorusGeometry;
  private downMarkerGeo: THREE.CylinderGeometry;
  private freezeRingGeo: THREE.TorusGeometry;

  private activeMode: GameModeId = 'free_roam';
  private activeStatus: LobbyStatus = 'waiting';
  private localRole: PlayerRole = 'housemate';

  constructor() {
    this.root.name = 'multiplayer_actors_and_beacons';
    this.beaconGeo = new THREE.OctahedronGeometry(0.18, 0);
    this.medallionGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 20);
    this.medallionGeo.rotateX(Math.PI / 2);
    this.beaconRingGeo = new THREE.TorusGeometry(0.34, 0.028, 8, 24);
    this.downMarkerGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 18);
    this.freezeRingGeo = new THREE.TorusGeometry(0.56, 0.055, 10, 28);

    const bellMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.4,
    });
    this.meetingBellMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.14, 14), bellMat);
    this.meetingBellMesh.position.set(
      EMERGENCY_BUTTON_POS.x,
      EMERGENCY_BUTTON_POS.y,
      EMERGENCY_BUTTON_POS.z,
    );
    this.meetingBellMesh.visible = false;
    this.root.add(this.meetingBellMesh);
  }

  private getBadgeForActor(
    actor: LobbyPlayerRecord,
    mode: GameModeId,
    status: LobbyStatus,
    localRole: PlayerRole,
  ): { badge: string; color: string } {
    if (mode === 'freeze_tag' && status !== 'waiting') {
      if (actor.role === 'seeker') return { badge: 'IT · SEEKER', color: '#ef4444' };
      if (actor.caught) return { badge: 'FROZEN · RESCUE!', color: '#22d3ee' };
      return { badge: 'RUNNER', color: '#4ade80' };
    }
    if (!actor.alive) {
      return actor.caught
        ? { badge: mode === 'hide_and_seek' ? 'TAGGED' : 'GHOST', color: '#facc15' }
        : { badge: 'ELIMINATED', color: '#ef4444' };
    }
    if (mode === 'hide_and_seek' && status !== 'waiting') {
      if (actor.role === 'seeker') return { badge: 'SEEKER', color: '#ef4444' };
      return { badge: 'HIDER', color: '#38bdf8' };
    }
    if (mode === 'impostor' && status !== 'waiting') {
      if (localRole === 'impostor' && actor.role === 'impostor') {
        return { badge: 'IMPOSTOR', color: '#ef4444' };
      }
      return { badge: 'HOUSEMATE', color: '#38bdf8' };
    }
    if (mode === 'golden_medallion' && status === 'playing') {
      const count = actor.completedTaskIds?.length ?? 0;
      return { badge: `★ ${count} MEDAL${count === 1 ? '' : 'S'}`, color: '#facc15' };
    }
    if (mode === 'kuya_says' && status === 'playing') {
      return {
        badge: actor.violations > 0 ? `STRIKES ${actor.violations}/3` : 'RUNNER',
        color: actor.violations >= 2 ? '#f87171' : '#c084fc',
      };
    }
    if (actor.ready && status === 'waiting') {
      return { badge: 'READY', color: '#22c55e' };
    }
    if (actor.pose && actor.pose !== 'none' && actor.pose !== 'interact') {
      const poseLabels: Record<string, string> = {
        wave: 'WAVING',
        cheer: 'CHEERING',
        sit_floor: 'SITTING',
        lie_floor: 'CHILLING',
        pushups: 'PUSH-UPS',
        situps: 'SIT-UPS',
      };
      if (poseLabels[actor.pose]) {
        return { badge: poseLabels[actor.pose], color: '#facc15' };
      }
    }
    return { badge: '', color: '#38bdf8' };
  }

  public syncFromLobby(
    players: LobbyPlayerRecord[],
    localUid: string | null,
    mode: GameModeId,
    status: LobbyStatus,
    localRole: PlayerRole,
  ) {
    this.activeMode = mode;
    this.activeStatus = status;
    this.localRole = localRole;

    const seen = new Set<string>();
    for (const p of players) {
      if (p.uid === localUid) continue;
      seen.add(p.uid);

      let entry = this.actors.get(p.uid);
      const chibiSig = JSON.stringify(p.chibiConfig);
      const { badge, color } = this.getBadgeForActor(p, mode, status, localRole);
      const labelSig = `${p.displayName}|${badge}|${color}`;

      if (!entry) {
        const rig = new ChibiCharacterRig(p.chibiConfig as ChibiCharacterConfig);
        rig.root.position.set(p.x, p.y, p.z);

        const canvas = document.createElement('canvas');
        canvas.width = 360;
        canvas.height = 96;
        paintNameplateTexture(canvas, p.displayName, badge, color);
        const nameTex = new THREE.CanvasTexture(canvas);
        nameTex.colorSpace = THREE.SRGBColorSpace;
        const nameMat = new THREE.SpriteMaterial({
          map: nameTex,
          transparent: true,
          depthTest: true,
          depthWrite: false,
        });
        const nameSprite = new THREE.Sprite(nameMat);
        nameSprite.scale.set(1.18, 0.32, 1);
        nameSprite.position.set(0, (p.chibiConfig?.heightMeters ?? 1.56) + 0.34, 0);
        rig.root.add(nameSprite);

        const downMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 1.35,
          roughness: 0.35,
        });
        const downMarker = new THREE.Mesh(this.downMarkerGeo, downMat);
        downMarker.position.set(p.x, 0.05, p.z);
        downMarker.visible = false;

        const freezeMat = new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.7,
          roughness: 0.2,
          metalness: 0.3,
        });
        const freezeRing = new THREE.Mesh(this.freezeRingGeo, freezeMat);
        freezeRing.rotation.x = Math.PI / 2;
        freezeRing.position.set(p.x, 0.14, p.z);
        freezeRing.visible = false;

        this.root.add(rig.root, downMarker, freezeRing);

        entry = {
          uid: p.uid,
          rig,
          nameSprite,
          nameTex,
          nameMat,
          downMarker,
          freezeRing,
          labelSig,
          chibiSig,
          targetX: p.x,
          targetY: p.y,
          targetZ: p.z,
          targetYaw: p.yaw,
          currentX: p.x,
          currentY: p.y,
          currentZ: p.z,
          currentYaw: p.yaw,
          jumpArcTimer: 0,
          wasJumping: Boolean(p.jumping || p.y > 0.1),
          data: p,
        };
        this.actors.set(p.uid, entry);
      } else {
        if (entry.chibiSig !== chibiSig) {
          entry.chibiSig = chibiSig;
          entry.rig.rebuild(p.chibiConfig as ChibiCharacterConfig);
          entry.nameSprite.position.set(0, (p.chibiConfig?.heightMeters ?? 1.56) + 0.34, 0);
        }
        if (entry.labelSig !== labelSig) {
          entry.labelSig = labelSig;
          paintNameplateTexture(
            entry.nameTex.image as HTMLCanvasElement,
            p.displayName,
            badge,
            color,
          );
          entry.nameTex.needsUpdate = true;
        }
        const nowJumping = Boolean(p.jumping || p.y > 0.1);
        if (nowJumping && !entry.wasJumping) {
          entry.jumpArcTimer = 0.44;
        }
        entry.wasJumping = nowJumping;
        entry.targetX = p.x;
        entry.targetY = p.y;
        entry.targetZ = p.z;
        entry.targetYaw = p.yaw;
        entry.data = p;
      }

      // Only show reportable body marker when freshly eliminated (not yet cleared by a meeting)
      const isReportableBody =
        mode === 'impostor' && status === 'playing' && !p.alive && !p.caught;
      entry.downMarker.visible = isReportableBody;
      if (isReportableBody) {
        entry.downMarker.position.set(p.x, 0.05, p.z);
      }

      // Freeze Tag glowing cyan ice ring around frozen runners
      const isFrozenRunner =
        mode === 'freeze_tag' && status === 'playing' && p.alive && p.caught;
      entry.freezeRing.visible = isFrozenRunner;
      if (isFrozenRunner) {
        entry.freezeRing.position.set(p.x, 0.14, p.z);
      }

      // Hide Hider nameplates from Seeker during Hide & Seek
      if (
        mode === 'hide_and_seek' &&
        status === 'playing' &&
        localRole === 'seeker' &&
        p.role === 'hider'
      ) {
        entry.nameSprite.visible = false;
      } else {
        entry.nameSprite.visible = p.alive || isReportableBody;
      }

      entry.rig.setVisible(p.alive);
    }

    // Remove departed players
    for (const [uid, entry] of this.actors.entries()) {
      if (!seen.has(uid)) {
        this.root.remove(entry.rig.root, entry.downMarker, entry.freezeRing);
        entry.rig.dispose();
        entry.nameTex.dispose();
        entry.nameMat.dispose();
        (entry.downMarker.material as THREE.Material).dispose();
        (entry.freezeRing.material as THREE.Material).dispose();
        this.actors.delete(uid);
      }
    }
  }

  public syncTaskBeacons(
    assignedTaskIds: string[],
    completedTaskIds: string[],
    mode: GameModeId,
    status: LobbyStatus,
  ) {
    const activeIds = new Set(
      status === 'playing' || mode === 'free_roam'
        ? assignedTaskIds.filter((id) => !completedTaskIds.includes(id))
        : [],
    );

    for (const [id, entry] of this.taskBeacons.entries()) {
      if (!activeIds.has(id)) {
        this.root.remove(entry.mesh, entry.ring);
        (entry.mesh.material as THREE.Material).dispose();
        (entry.ring.material as THREE.Material).dispose();
        this.taskBeacons.delete(id);
      }
    }

    for (const id of activeIds) {
      if (this.taskBeacons.has(id)) continue;
      const task = HOUSE_TASKS.find((t) => t.id === id);
      if (!task) continue;

      const kind: TaskBeaconEntry['kind'] =
        task.kind === 'medallion' || mode === 'golden_medallion'
          ? 'medallion'
          : mode === 'kuya_says'
            ? 'checkpoint'
            : 'task';

      const mainHex =
        kind === 'medallion' ? 0xfacc15 : kind === 'checkpoint' ? 0xa855f7 : 0x38bdf8;
      const ringHex =
        kind === 'medallion' ? 0xf59e0b : kind === 'checkpoint' ? 0x22c55e : 0xfacc15;

      const mat = new THREE.MeshStandardMaterial({
        color: mainHex,
        emissive: mainHex,
        emissiveIntensity: kind === 'medallion' ? 1.85 : 1.5,
        roughness: kind === 'medallion' ? 0.18 : 0.25,
        metalness: kind === 'medallion' ? 0.72 : 0.15,
      });
      const ringMat = new THREE.MeshStandardMaterial({
        color: ringHex,
        emissive: ringHex,
        emissiveIntensity: 1.2,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(
        kind === 'medallion' ? this.medallionGeo : this.beaconGeo,
        mat,
      );
      mesh.position.set(task.x, task.y + 0.55, task.z);
      const ring = new THREE.Mesh(this.beaconRingGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(task.x, 0.04, task.z);
      this.root.add(mesh, ring);
      this.taskBeacons.set(id, { taskId: id, kind, mesh, ring, x: task.x, y: task.y, z: task.z });
    }

    this.meetingBellMesh.visible = mode === 'impostor' && status === 'playing';
  }

  public updateFrame(dt: number, elapsed: number) {
    this.actors.forEach((entry) => {
      const prevX = entry.currentX;
      const prevZ = entry.currentZ;
      entry.currentX = THREE.MathUtils.damp(entry.currentX, entry.targetX, 14, dt);
      entry.currentY = THREE.MathUtils.damp(entry.currentY, entry.targetY, 20, dt);
      entry.currentZ = THREE.MathUtils.damp(entry.currentZ, entry.targetZ, 14, dt);
      entry.currentYaw = dampAngle(entry.currentYaw, entry.targetYaw + Math.PI, 14, dt);

      if (entry.jumpArcTimer > 0) {
        entry.jumpArcTimer = Math.max(0, entry.jumpArcTimer - dt);
      }
      const arcProgress = 1 - entry.jumpArcTimer / 0.44;
      const syntheticJumpY =
        entry.jumpArcTimer > 0 ? Math.sin(arcProgress * Math.PI) * 0.72 : 0;
      const visualAirY = Math.max(entry.currentY, syntheticJumpY);

      const moveDist = Math.hypot(entry.currentX - prevX, entry.currentZ - prevZ);
      let speed = dt > 0.001 ? moveDist / dt : 0;
      if (entry.data.sprinting && speed > 0.6) {
        speed = Math.max(speed, 4.8);
      }

      const isLounger =
        entry.currentX < -9.5 && entry.currentZ > 8.5 && entry.currentZ < 13.0;
      const pose: PlayerPose = entry.data.pose ?? 'none';
      const postureY =
        entry.data.posture === 'lying'
          ? isLounger
            ? 0.425
            : 0.54
          : entry.data.posture === 'sitting'
            ? 0.22
            : pose === 'lie_floor'
              ? 0.04
              : visualAirY;

      const isGrounded =
        entry.data.posture !== 'standing' ||
        (!entry.data.jumping && visualAirY < 0.07);

      entry.rig.root.position.set(entry.currentX, postureY, entry.currentZ);
      entry.rig.root.rotation.y = entry.currentYaw;
      entry.rig.updateAnimation(
        dt,
        speed,
        isGrounded,
        Boolean(entry.data.crouching),
        entry.data.posture,
        false,
        0,
        elapsed,
        pose,
      );

      if (entry.freezeRing.visible) {
        entry.freezeRing.position.set(entry.currentX, 0.16 + Math.sin(elapsed * 4.5) * 0.06, entry.currentZ);
        entry.freezeRing.rotation.z = elapsed * 1.4;
      }
    });

    this.taskBeacons.forEach((b) => {
      b.mesh.rotation.y += dt * (b.kind === 'medallion' ? 2.8 : 2.1);
      b.mesh.position.y = b.y + 0.55 + Math.sin(elapsed * 3.2) * 0.11;
      const pulse = 0.92 + Math.sin(elapsed * 4.2) * 0.14;
      b.ring.scale.setScalar(pulse);
    });

    if (this.meetingBellMesh.visible) {
      const mat = this.meetingBellMesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.0 + Math.sin(elapsed * 5.0) * 0.65;
    }
  }

  public findProximityPrompt(
    px: number,
    pz: number,
    roomId: RoomId,
    localPlayer: LobbyPlayerRecord | null,
    sabotage: SabotageKind,
  ): InteractPrompt | null {
    if (!localPlayer) return null;

    // 1. Inside 2F Control Room: fix active sabotage
    if (sabotage !== 'none' && roomId === 'control_room' && localPlayer.alive) {
      const distSq = (px - 32.6) ** 2 + (pz - 9.4) ** 2;
      if (distSq <= 9.0) {
        return {
          id: 'sabotage_fix_2f',
          label: sabotage === 'lights_out' ? 'Restore House Power' : 'Lift Emergency Lockdown',
          actionHint: 'Fix Sabotage',
          kind: 'sabotage_fix',
          targetId: sabotage,
        };
      }
    }

    if (this.activeStatus !== 'playing' && this.activeMode !== 'free_roam') {
      return null;
    }

    // 2. Impostor mode: Report freshly eliminated player body within 2.55m
    if (this.activeMode === 'impostor' && localPlayer.alive && this.activeStatus === 'playing') {
      for (const entry of this.actors.values()) {
        if (!entry.data.alive && !entry.data.caught) {
          const dist = Math.hypot(entry.data.x - px, entry.data.z - pz);
          if (dist <= 2.55) {
            return {
              id: `report_${entry.uid}`,
              label: `${entry.data.displayName} (Down)`,
              actionHint: 'Report Body',
              kind: 'report_body',
              targetId: entry.uid,
            };
          }
        }
      }
    }

    // 3. Seeker tagging Hider / Runner in Hide & Seek or Freeze Tag
    if (
      (this.activeMode === 'hide_and_seek' || this.activeMode === 'freeze_tag') &&
      this.activeStatus === 'playing' &&
      this.localRole === 'seeker' &&
      localPlayer.alive
    ) {
      for (const entry of this.actors.values()) {
        if (entry.data.alive && !entry.data.caught && entry.data.role === 'hider') {
          const dist = Math.hypot(entry.data.x - px, entry.data.z - pz);
          if (dist <= 2.15) {
            return {
              id: `tag_${entry.uid}`,
              label: entry.data.displayName,
              actionHint: this.activeMode === 'freeze_tag' ? 'Freeze Runner' : 'Tag Hider',
              kind: 'tag_player',
              targetId: entry.uid,
            };
          }
        }
      }
    }

    // 4. Freeze Tag: Free Runner rescuing a Frozen teammate within 2.25m
    if (
      this.activeMode === 'freeze_tag' &&
      this.activeStatus === 'playing' &&
      this.localRole === 'hider' &&
      localPlayer.alive &&
      !localPlayer.caught
    ) {
      for (const entry of this.actors.values()) {
        if (entry.data.alive && entry.data.caught && entry.data.role === 'hider') {
          const dist = Math.hypot(entry.data.x - px, entry.data.z - pz);
          if (dist <= 2.25) {
            return {
              id: `rescue_${entry.uid}`,
              label: `${entry.data.displayName} (Frozen)`,
              actionHint: 'Unfreeze Teammate',
              kind: 'rescue_player',
              targetId: entry.uid,
            };
          }
        }
      }
    }

    // 5. Impostor eliminating Crew (18s cooldown)
    if (
      this.activeMode === 'impostor' &&
      this.activeStatus === 'playing' &&
      this.localRole === 'impostor' &&
      localPlayer.alive
    ) {
      const cdMs = Math.max(0, 18000 - (Date.now() - (localPlayer.lastKillAtMs || 0)));
      if (cdMs <= 0) {
        for (const entry of this.actors.values()) {
          if (entry.data.alive && entry.data.role !== 'impostor') {
            const dist = Math.hypot(entry.data.x - px, entry.data.z - pz);
            if (dist <= 2.15) {
              return {
                id: `elim_${entry.uid}`,
                label: entry.data.displayName,
                actionHint: 'Eliminate Housemate',
                kind: 'eliminate_player',
                targetId: entry.uid,
              };
            }
          }
        }
      }
    }

    // 6. Complete assigned Weekly Task / Medallion / Checkpoint station
    if (localPlayer.alive && !localPlayer.caught) {
      for (const b of this.taskBeacons.values()) {
        const dist = Math.hypot(b.x - px, b.z - pz);
        if (dist <= 2.2) {
          const task = HOUSE_TASKS.find((t) => t.id === b.taskId);
          if (task) {
            return {
              id: `task_${task.id}`,
              label: task.title,
              actionHint:
                b.kind === 'medallion'
                  ? 'Collect Medallion'
                  : b.kind === 'checkpoint'
                    ? 'Clear Checkpoint'
                    : 'Complete Task',
              kind: 'task_station',
              targetId: task.id,
            };
          }
        }
      }
    }

    // 7. Emergency Meeting Bell (Living Coffee Table or Confession Desk) in Impostor mode
    if (this.activeMode === 'impostor' && this.activeStatus === 'playing' && localPlayer.alive) {
      const dLiving = Math.hypot(EMERGENCY_BUTTON_POS.x - px, EMERGENCY_BUTTON_POS.z - pz);
      const dConfession = Math.hypot(CONFESSION_SUMMON_POS.x - px, CONFESSION_SUMMON_POS.z - pz);
      if (dLiving <= 2.15 || dConfession <= 2.15) {
        return {
          id: 'meeting_bell',
          label: dConfession <= 2.15 ? CONFESSION_SUMMON_POS.label : EMERGENCY_BUTTON_POS.label,
          actionHint: 'Call Eviction Meeting',
          kind: 'meeting_bell',
          targetId: 'emergency_meeting',
        };
      }
    }

    return null;
  }

  public dispose() {
    this.actors.forEach((entry) => {
      entry.rig.dispose();
      entry.nameTex.dispose();
      entry.nameMat.dispose();
      (entry.downMarker.material as THREE.Material).dispose();
      (entry.freezeRing.material as THREE.Material).dispose();
    });
    this.actors.clear();
    this.taskBeacons.forEach((b) => {
      (b.mesh.material as THREE.Material).dispose();
      (b.ring.material as THREE.Material).dispose();
    });
    this.taskBeacons.clear();
    this.beaconGeo.dispose();
    this.medallionGeo.dispose();
    this.beaconRingGeo.dispose();
    this.downMarkerGeo.dispose();
    this.freezeRingGeo.dispose();
    this.meetingBellMesh.geometry.dispose();
    (this.meetingBellMesh.material as THREE.Material).dispose();
  }
}
