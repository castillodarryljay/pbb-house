import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { optimizeStaticSceneMeshes } from './sceneOptimizer';
import {
  CCTV_CAMERAS,
  DOORS,
  ELEVATOR_FLOOR_OFFSET_X,
  FURNITURE_COLLIDERS,
  HOUSE_WALLS,
  ROOMS,
  ROOM_MAP,
  buildDoorColliders,
  buildStaticWallColliders,
  getRoomAtPosition,
  isInsideElevatorCab,
} from './houseLayout';
import {
  createInitialPhysicsProps,
  createPlayerBody,
  resolveCircleVsAabbs,
  stepPhysicsProps,
  stepPlayerPhysics,
} from './physics';
import {
  applyLightingPreset,
  createInitialHouseSystems,
  setRoomBrightness,
  toggleDoorLockGroup,
  toggleRoomLight,
} from './houseControls';

test('blueprint defines all 16 distinct rooms including Control Room and 14 CCTV cameras', () => {
  assert.equal(ROOMS.length, 16);
  assert.ok(ROOM_MAP.control_room, 'Control Room exists');
  assert.ok(ROOM_MAP.confession, 'Confession Room exists');
  assert.ok(ROOM_MAP.activity, 'Activity Area exists');
  assert.ok(ROOM_MAP.external_den, 'External Den exists');
  assert.ok(ROOM_MAP.sauna, 'Sauna exists');
  assert.ok(ROOM_MAP.elevator, 'Elevator Entrance exists');
  assert.equal(CCTV_CAMERAS.length, 14);
});

test('every room spawn point sits inside its bounds and free of wall/furniture collisions', () => {
  const staticCols = [...buildStaticWallColliders(HOUSE_WALLS), ...FURNITURE_COLLIDERS];
  for (const room of ROOMS) {
    const sp = room.spawnPoint;
    const detected = getRoomAtPosition(sp.x, sp.z);
    assert.equal(
      detected.id,
      room.id,
      `Spawn for ${room.id} resolved to ${detected.id}`,
    );
    const res = resolveCircleVsAabbs(sp.x, sp.z, 0.34, staticCols, 0);
    const drift = Math.hypot(res.x - sp.x, res.z - sp.z);
    assert.ok(
      drift < 0.08,
      `Spawn for ${room.id} should not collide with static geometry (drift=${drift.toFixed(3)})`,
    );
  }
});

test('first-person player moves forward, jumps with gravity, and slides against closed walls', () => {
  const staticCols = [...buildStaticWallColliders(HOUSE_WALLS), ...FURNITURE_COLLIDERS];
  const spawn = ROOM_MAP.living.spawnPoint;
  const player = createPlayerBody(spawn.x, spawn.z);

  // Move forward for 0.5s
  for (let i = 0; i < 25; i++) {
    stepPlayerPhysics(
      player,
      { forward: 1, right: 0, sprint: false, crouch: false, jumpPressed: false, yaw: 0 },
      staticCols,
      0.02,
    );
  }
  assert.ok(player.z < spawn.z - 0.8, 'Player walked forward into open space');

  // Trigger jump
  const jumpRes = stepPlayerPhysics(
    player,
    { forward: 0, right: 0, sprint: false, crouch: false, jumpPressed: true, yaw: 0 },
    staticCols,
    0.02,
  );
  assert.equal(jumpRes.jumped, true);
  assert.ok(player.y > 0, 'Player left the floor on jump');

  // Let gravity land the player back on the ground
  let landed = false;
  for (let i = 0; i < 60; i++) {
    const r = stepPlayerPhysics(
      player,
      { forward: 0, right: 0, sprint: false, crouch: false, jumpPressed: false, yaw: 0 },
      staticCols,
      0.02,
    );
    if (r.landed) landed = true;
  }
  assert.equal(landed, true);
  assert.equal(player.y, 0);

  // Verify closed doors create colliders and open doors remove them
  const closedColliders = buildDoorColliders(DOORS, {});
  assert.equal(closedColliders.length, DOORS.length);
  const allOpenProgress = Object.fromEntries(DOORS.map((d) => [d.id, 1]));
  const openColliders = buildDoorColliders(DOORS, allOpenProgress);
  assert.equal(openColliders.length, 0);
});

test('rigid-body physics props fall with gravity and bounce off the floor', () => {
  const staticCols = buildStaticWallColliders(HOUSE_WALLS);
  const props = createInitialPhysicsProps();
  const ball = props[0];
  const player = createPlayerBody(0, 16);
  ball.y = 2.0;
  ball.vy = 0;

  let maxImpact = 0;
  for (let i = 0; i < 60; i++) {
    const { maxImpactSpeed } = stepPhysicsProps(props, player, staticCols, 0.02);
    maxImpact = Math.max(maxImpact, maxImpactSpeed);
  }
  assert.ok(maxImpact > 2.5, 'Dropped ball generated real floor impact bounce');
  assert.ok(ball.y >= ball.halfHeight - 1e-4, 'Ball never tunnels beneath floor');
});

test('control room presets, individual room light toggles, and door locks update cleanly', () => {
  let sys = createInitialHouseSystems();
  assert.equal(sys.lights.living.on, true);

  sys = toggleRoomLight(sys, 'living');
  assert.equal(sys.lights.living.on, false);

  sys = setRoomBrightness(sys, 'confession', 45);
  assert.equal(sys.lights.confession.on, true);
  assert.equal(sys.lights.confession.brightness, 45);

  sys = applyLightingPreset(sys, 'lockdown');
  assert.equal(sys.activePreset, 'lockdown');
  assert.equal(sys.alarmMode, true);
  assert.equal(sys.doorLocks.bedrooms, true);

  sys = toggleDoorLockGroup(sys, 'bedrooms');
  assert.equal(sys.doorLocks.bedrooms, false);
});

test('all 14 CCTV cameras mathematically aim toward their room lookTarget (never backward into a wall)', () => {
  for (const cam of CCTV_CAMERAS) {
    // Three.js camera forward vector for YXZ Euler (baseYaw, basePitch)
    const cosP = Math.cos(cam.basePitch);
    const fwdX = -Math.sin(cam.baseYaw) * cosP;
    const fwdY = Math.sin(cam.basePitch);
    const fwdZ = -Math.cos(cam.baseYaw) * cosP;

    const dx = cam.lookTarget.x - cam.position.x;
    const dy = cam.lookTarget.y - cam.position.y;
    const dz = cam.lookTarget.z - cam.position.z;
    const len = Math.hypot(dx, dy, dz);
    const dot = (fwdX * dx + fwdY * dy + fwdZ * dz) / len;
    assert.ok(
      dot > 0.999,
      `${cam.code} (${cam.name}) forward vector must align with lookTarget (dot=${dot.toFixed(4)})`,
    );
  }
});

test('Control Room lives on 2F Elevator Floor, main map has 15 rooms, and 1F/2F elevator cabs are walk-in and collision-free', () => {
  const mainFloorRooms = ROOMS.filter((r) => (r.floor ?? 1) === 1);
  assert.equal(mainFloorRooms.length, 15);
  assert.equal(mainFloorRooms.some((r) => r.id === 'control_room'), false);
  assert.equal(ROOM_MAP.control_room.floor, 2);

  // Verify 1F & 2F walk-in elevator cabs are aligned by exact ELEVATOR_FLOOR_OFFSET_X and collision-free
  assert.equal(isInsideElevatorCab(14.0, 4.2), '1F');
  assert.equal(isInsideElevatorCab(14.0 + ELEVATOR_FLOOR_OFFSET_X, 4.2), '2F');

  const staticCols = [...buildStaticWallColliders(HOUSE_WALLS), ...FURNITURE_COLLIDERS];
  for (const [cx, cz] of [
    [14.0, 4.2],
    [14.0 + ELEVATOR_FLOOR_OFFSET_X, 4.2],
    [0.6, 7.5], // Encircled corridor_east wall segment (z=4.0..9.6) must be open!
  ]) {
    const res = resolveCircleVsAabbs(cx, cz, 0.34, staticCols, 0);
    const drift = Math.hypot(res.x - cx, res.z - cz);
    assert.ok(drift < 0.05, `Expected (${cx}, ${cz}) to be open and collision-free (drift=${drift.toFixed(3)})`);
  }
});

test('Bath Rooms follow exact blueprint: central open alcove with inward-swinging Bath 1 & Bath 2 side doors', () => {
  const staticCols = [...buildStaticWallColliders(HOUSE_WALLS), ...FURNITURE_COLLIDERS];
  // Open central alcove vestibule, Bath 1 interior, Bath 2 interior, and open Bath 1/2 doorways must be collision-free
  for (const [cx, cz] of [
    [5.1, 6.2], // Open North alcove entrance
    [5.1, 6.85], // Inside central alcove
    [3.75, 6.87], // Bath 1 side doorway
    [6.45, 6.87], // Bath 2 side doorway
    [2.8, 7.2], // Bath 1 interior foyer
    [7.4, 7.2], // Bath 2 interior foyer
  ]) {
    const res = resolveCircleVsAabbs(cx, cz, 0.32, staticCols, 0);
    const drift = Math.hypot(res.x - cx, res.z - cz);
    assert.ok(drift < 0.05, `Expected bathroom point (${cx}, ${cz}) to be walkable (drift=${drift.toFixed(3)})`);
  }

  const bath1Door = DOORS.find((d) => d.id === 'door_bath1');
  const bath2Door = DOORS.find((d) => d.id === 'door_bath2');
  assert.ok(bath1Door && bath2Door);
  assert.equal(bath1Door.swingDir, -1);
  assert.equal(bath2Door.swingDir, 1);
  assert.ok(Math.abs(bath1Door.angle - Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(bath2Door.angle - Math.PI / 2) < 1e-6);
});

test('optimizeStaticSceneMeshes collapses repeated static meshes into single material batches while preserving dynamic objects', () => {
  const root = new THREE.Group();
  const sharedMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const dynamicMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });

  for (let i = 0; i < 20; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sharedMat);
    m.position.set(i * 2, 0.5, 0);
    root.add(m);
  }

  const interactiveDoor = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.1), sharedMat);
  interactiveDoor.position.set(0, 1, 5);
  root.add(interactiveDoor);

  const glowingFixture = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), dynamicMat);
  root.add(glowingFixture);

  const tracked: THREE.BufferGeometry[] = [];
  const stats = optimizeStaticSceneMeshes(
    root,
    [interactiveDoor],
    new Set([dynamicMat]),
    (g) => {
      tracked.push(g);
      return g;
    },
  );

  assert.equal(stats.mergedSourceMeshes, 20);
  assert.equal(stats.createdBatches, 1);
  assert.equal(stats.drawCallsSaved, 19);
  assert.equal(root.children.includes(interactiveDoor), true);
  assert.equal(root.children.includes(glowingFixture), true);
  assert.equal(root.children.length, 3); // 1 merged static batch + 1 interactive door + 1 dynamic-material fixture
  tracked.forEach((g) => g.dispose());
  sharedMat.dispose();
  dynamicMat.dispose();
});


