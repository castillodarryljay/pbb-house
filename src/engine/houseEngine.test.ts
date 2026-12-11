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
import { buildHouseInteractSpots } from './houseInteractSpots';
import {
  createInitialPhysicsProps,
  createPlayerBody,
  raycastInteractSpots,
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
import {
  CHIBI_PRESETS,
  DEFAULT_CHIBI_CONFIG,
  computeBedLyingPlacement,
  computeChaseCameraPosition,
  randomizeChibiConfig,
  sanitizeChibiConfig,
} from './chibiConfig';
import {
  HOUSE_TASKS,
  assignMatchRolesAndTasks,
  canAccessControlRoomPanels,
  evaluateMatchOutcome,
  generatePairingCode,
  isValidPairingCode,
  normalizePairingCode,
  parseJoinCodeFromUrl,
  tallyEvictionVotes,
} from './gameModes';
import { PBB_HANDBOOK_SECTIONS } from './pbbHandbook';
import {
  DEFAULT_USER_SETTINGS,
  computeJoystickVector,
  getJoystickBaseDiameter,
  sanitizeUserSettings,
} from './userSettings';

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

test('all chairs, sofas, beds, stools, toilets, showers, and appliances register valid InteractSpots and raycast accurately', () => {
  const spots = buildHouseInteractSpots();
  assert.ok(spots.length >= 65, `Expected 65+ interactable house spots, got ${spots.length}`);

  const beds = spots.filter((s) => s.kind === 'bed');
  const seats = spots.filter((s) => s.kind === 'seat');
  const appliances = spots.filter((s) => s.kind === 'appliance');

  // 7 Girls beds + 8 Boys beds + 2 External Den sun loungers = 17 lie-down beds
  assert.equal(beds.length, 17);
  assert.ok(seats.length >= 35, `Expected 35+ chairs/sofas/stools/benches, got ${seats.length}`);
  assert.ok(appliances.length >= 15, `Expected 15+ interactive appliances/fixtures, got ${appliances.length}`);

  // Every seat & bed must have a valid finite pose inside the house
  for (const s of [...beds, ...seats]) {
    assert.ok(s.pose, `${s.id} must define a camera pose`);
    assert.ok(Number.isFinite(s.pose.x) && Number.isFinite(s.pose.eyeY) && Number.isFinite(s.pose.z));
    assert.ok(s.pose.eyeY >= 0.7 && s.pose.eyeY <= 1.45, `${s.id} eyeY out of natural range`);
  }

  // Raycast directly at Living Area Yellow Sofa from Living Area standing position
  const sofaHit = raycastInteractSpots(5.2, 1.5, 14.0, 0, -0.42, -0.907, spots, 3.4);
  assert.ok(sofaHit, 'Ray aimed at Living Area sofa should hit a sofa seat spot');
  assert.equal(sofaHit.spot.kind, 'seat');
  assert.match(sofaHit.spot.label, /Yellow Sofa/);

  // Raycast aimed away from furniture (straight up at ceiling) should miss
  const ceilingMiss = raycastInteractSpots(5.2, 1.66, 14.0, 0, 1, 0, spots, 3.4);
  assert.equal(ceilingMiss, null);

  // Raycast at Girls' Bed E1 from inside Girls' Bedroom aisle
  const bedHit = raycastInteractSpots(-5.1, 1.4, 3.6, 0.92, -0.39, 0, spots, 3.4);
  assert.ok(bedHit, "Ray aimed at Girls' Bed should hit bed spot");
  assert.equal(bedHit.spot.kind, 'bed');

  // Raycast at Laundry Front-Load Washing Machine
  const washerHit = raycastInteractSpots(10.85, 1.3, 6.2, 0, -0.45, -0.893, spots, 3.4);
  assert.ok(washerHit && washerHit.spot.applianceAction === 'washer', 'Ray aimed at Washer should hit washer');
});

test('Chibi character config sanitizes bounds, validates presets, and randomizes safely', () => {
  const sanitized = sanitizeChibiConfig({
    name: '  Kuya Star  ',
    hairStyle: 'invalid_style' as never,
    skinColor: 'not-a-hex',
    heightMeters: 9.9,
    headScale: 0.2,
    chaseDistance: 12.0,
    blushIntensity: -5,
  });

  assert.equal(sanitized.name, 'Kuya Star');
  assert.equal(sanitized.hairStyle, DEFAULT_CHIBI_CONFIG.hairStyle);
  assert.equal(sanitized.skinColor, DEFAULT_CHIBI_CONFIG.skinColor);
  assert.equal(sanitized.heightMeters, 1.75);
  assert.equal(sanitized.headScale, 0.85);
  assert.equal(sanitized.chaseDistance, 3.4);
  assert.equal(sanitized.blushIntensity, 0);

  assert.equal(CHIBI_PRESETS.length, 5);
  for (const preset of CHIBI_PRESETS) {
    const clean = sanitizeChibiConfig(preset.config);
    assert.deepEqual(clean, preset.config, `Preset ${preset.id} must be valid and canonical`);
    assert.ok(clean.heightMeters >= 1.35 && clean.heightMeters <= 1.75);
  }

  const rand = randomizeChibiConfig('Mika');
  assert.equal(rand.name, 'Mika');
  assert.deepEqual(sanitizeChibiConfig(rand), rand);
});

test('Chase Cam spring-arm solver blocks wall/ceiling clipping while passing cleanly over low furniture', () => {
  const wallAndSofa = [
    // Solid north wall at z = 0 (tall)
    { id: 'wall_n', minX: -5, maxX: 5, minZ: -0.2, maxZ: 0.0, minY: 0, maxY: 3.4 },
    // Low sofa at z = 1.2 (maxY = 0.85 < 1.35 should NOT block chase cam)
    { id: 'low_sofa', minX: -2, maxX: 2, minZ: 1.0, maxZ: 1.6, minY: 0, maxY: 0.85 },
  ];

  // Player at z = 1.8 looking south (+Z), so chase cam extends backward toward north wall (-Z)
  const hitWall = computeChaseCameraPosition(0, 1.5, 1.8, 0, 0, -1, 3.0, wallAndSofa, 3.4, 0.24);
  assert.ok(hitWall.z >= 0.23, `Chase cam must stay inside north wall (z=${hitWall.z.toFixed(3)})`);
  assert.ok(hitWall.distance < 1.7, 'Chase cam pulled inward smoothly before hitting wall');

  // Open direction (+Z) with only low furniture should keep full desired chase distance
  const openCam = computeChaseCameraPosition(0, 1.5, 1.8, 0, 0, 1, 2.5, wallAndSofa, 3.4, 0.24);
  assert.ok(Math.abs(openCam.distance - 2.5) < 1e-4, 'Open chase cam keeps full follow distance');

  // Aiming steeply upward must clamp safely beneath room ceiling
  const ceilCam = computeChaseCameraPosition(0, 2.0, 1.8, 0, 0.9, 0.435, 3.0, [], 3.2, 0.24);
  assert.ok(ceilCam.y <= 3.05, `Chase cam must stay beneath ceiling (y=${ceilCam.y.toFixed(3)})`);
});

test('2F Control Room restriction strictly blocks 1F rooms & elevator cabs and unlocks only inside 2F Control Room', () => {
  assert.equal(canAccessControlRoomPanels('living', 5.0, 14.0), false);
  assert.equal(canAccessControlRoomPanels('confession', 7.4, -13.7), false);
  assert.equal(canAccessControlRoomPanels('elevator', 14.0, 4.2), false);
  // Standing inside 2F elevator cab (z=4.2) before stepping into Control Room suite (z>=5.2) is still blocked
  assert.equal(canAccessControlRoomPanels('control_room', 32.6, 4.2), false);
  // Stepping inside 2F Control Room suite (e.g. control desk area at x=32.6, z=8.8) unlocks access
  const crSpawn = ROOM_MAP.control_room.spawnPoint;
  assert.equal(canAccessControlRoomPanels('control_room', crSpawn.x, crSpawn.z), true);
  assert.equal(canAccessControlRoomPanels('control_room', 31.0, 9.5), true);
});

test('Pairing codes and QR deep-link URLs generate, normalize, and parse safely', () => {
  const code = generatePairingCode();
  assert.equal(code.length, 6);
  assert.equal(isValidPairingCode(code), true);
  assert.equal(normalizePairingCode(' ab-9x 2z! '), 'AB9X2Z');
  assert.equal(isValidPairingCode('SHORT'), false);

  assert.equal(parseJoinCodeFromUrl('?join=kuy48b'), 'KUY48B');
  assert.equal(parseJoinCodeFromUrl('?code=pbb205'), 'PBB205');
  assert.equal(parseJoinCodeFromUrl('?join=bad'), null);
});

test('Game mode role assignment, outcomes, eviction voting tally, and PBB handbook rules work accurately', () => {
  // PBB Handbook chapters & Weekly Task stations
  assert.equal(PBB_HANDBOOK_SECTIONS.length, 6);
  assert.equal(HOUSE_TASKS.length, 12);

  // Hide & Seek role assignment & win conditions
  const hs = assignMatchRolesAndTasks(['u1', 'u2', 'u3'], 'hide_and_seek', () => 0.25);
  assert.ok(hs.seekerUid);
  const hsPlayers = ['u1', 'u2', 'u3'].map((uid) => ({
    uid,
    displayName: uid,
    role: hs.rolesByUid[uid],
    alive: true,
    caught: false,
  }));
  assert.equal(hsPlayers.filter((p) => p.role === 'seeker').length, 1);
  assert.equal(hsPlayers.filter((p) => p.role === 'hider').length, 2);

  assert.equal(evaluateMatchOutcome('hide_and_seek', hsPlayers, 0, 0, 5000).ended, false);
  assert.equal(evaluateMatchOutcome('hide_and_seek', hsPlayers, 0, 0, 0).winner, 'hiders');
  const allTagged = hsPlayers.map((p) =>
    p.role === 'hider' ? { ...p, alive: false, caught: true } : p,
  );
  assert.equal(evaluateMatchOutcome('hide_and_seek', allTagged, 0, 0, 5000).winner, 'seeker');

  // Impostor mode (6 players -> 2 impostors, 4 housemates)
  const imp = assignMatchRolesAndTasks(['a', 'b', 'c', 'd', 'e', 'f'], 'impostor', () => 0.1);
  assert.equal(imp.impostorUids.length, 2);
  assert.equal(imp.totalTasksGoal, 16); // 4 crew * 4 tasks
  const impPlayers = ['a', 'b', 'c', 'd', 'e', 'f'].map((uid) => ({
    uid,
    displayName: uid,
    role: imp.rolesByUid[uid],
    alive: true,
    caught: false,
  }));
  assert.equal(evaluateMatchOutcome('impostor', impPlayers, 16, 16, 120000).winner, 'housemates');
  const impEvictedAll = impPlayers.map((p) =>
    p.role === 'impostor' ? { ...p, alive: false } : p,
  );
  assert.equal(evaluateMatchOutcome('impostor', impEvictedAll, 16, 2, 120000).winner, 'housemates');
  const crewReduced = impPlayers.map((p, idx) =>
    p.role === 'housemate' && idx >= 2 ? { ...p, alive: false } : p,
  );
  assert.equal(evaluateMatchOutcome('impostor', crewReduced, 16, 2, 120000).winner, 'impostor');

  // Eviction voting tally
  const clearEvict = tallyEvictionVotes([
    { uid: 'p1', alive: true, voteTargetUid: 'p3' },
    { uid: 'p2', alive: true, voteTargetUid: 'p3' },
    { uid: 'p3', alive: true, voteTargetUid: 'SKIP' },
  ]);
  assert.equal(clearEvict.evictedUid, 'p3');
  assert.equal(clearEvict.tie, false);

  const tiedEvict = tallyEvictionVotes([
    { uid: 'p1', alive: true, voteTargetUid: 'p2' },
    { uid: 'p2', alive: true, voteTargetUid: 'p1' },
  ]);
  assert.equal(tiedEvict.evictedUid, null);
  assert.equal(tiedEvict.tie, true);

  const skipMajority = tallyEvictionVotes([
    { uid: 'p1', alive: true, voteTargetUid: 'SKIP' },
    { uid: 'p2', alive: true, voteTargetUid: 'SKIP' },
    { uid: 'p3', alive: true, voteTargetUid: 'p1' },
  ]);
  assert.equal(skipMajority.evictedUid, null);
});

test('all 17 beds place the rigged Chibi flat on top of the mattress with head clear of headboard and feet inside bounds', () => {
  const spots = buildHouseInteractSpots();
  const beds = spots.filter((s) => s.kind === 'bed');
  assert.equal(beds.length, 17);

  for (const height of [1.35, 1.56, 1.75]) {
    for (const bed of beds) {
      assert.ok(bed.pose, `${bed.id} must define pose`);
      const p = computeBedLyingPlacement(
        {
          id: bed.id,
          minX: bed.minX,
          maxX: bed.maxX,
          minZ: bed.minZ,
          maxZ: bed.maxZ,
          pose: bed.pose,
        },
        height,
      );

      // Rig, head, and feet must all remain strictly inside the bed's horizontal mattress footprint
      assert.ok(
        p.rigX >= bed.minX && p.rigX <= bed.maxX && p.rigZ >= bed.minZ && p.rigZ <= bed.maxZ,
        `${bed.id} rig (${p.rigX.toFixed(2)}, ${p.rigZ.toFixed(2)}) outside bed bounds at h=${height}`,
      );
      assert.ok(
        p.headX >= bed.minX + 0.14 &&
          p.headX <= bed.maxX - 0.14 &&
          p.headZ >= bed.minZ + 0.14 &&
          p.headZ <= bed.maxZ - 0.14,
        `${bed.id} head (${p.headX.toFixed(2)}, ${p.headZ.toFixed(2)}) too close to headboard/wall at h=${height}`,
      );
      assert.ok(
        p.feetX >= bed.minX + 0.04 &&
          p.feetX <= bed.maxX - 0.04 &&
          p.feetZ >= bed.minZ + 0.04 &&
          p.feetZ <= bed.maxZ - 0.04,
        `${bed.id} feet (${p.feetX.toFixed(2)}, ${p.feetZ.toFixed(2)}) overhang bed foot at h=${height}`,
      );
      assert.ok(p.rigY >= 0.28 && p.rigY <= 0.68, `${bed.id} rigY=${p.rigY} out of mattress range`);
      assert.ok(p.camEyeY >= 0.72 && p.camEyeY <= 0.96, `${bed.id} camEyeY=${p.camEyeY} out of pillow POV range`);
    }
  }
});

test('UserSettings sanitize bounds and 360-degree analog joystick math handles deadzone, circular clamp, diagonals, and sprint', () => {
  const sanitized = sanitizeUserSettings({
    touchControls: 'invalid' as never,
    joystickSize: 'giant' as never,
    leftHandedControls: true,
    lookSensitivity: 9.5,
    invertLookY: true,
    fov: 150,
    masterVolume: -25,
    showMinimap: false,
    showReticle: false,
    graphicsQuality: 'ultra' as never,
    hudDensity: 'compact',
  });

  assert.equal(sanitized.touchControls, DEFAULT_USER_SETTINGS.touchControls);
  assert.equal(sanitized.joystickSize, DEFAULT_USER_SETTINGS.joystickSize);
  assert.equal(sanitized.leftHandedControls, true);
  assert.equal(sanitized.lookSensitivity, 2.2);
  assert.equal(sanitized.invertLookY, true);
  assert.equal(sanitized.fov, 86);
  assert.equal(sanitized.masterVolume, 0);
  assert.equal(sanitized.showMinimap, false);
  assert.equal(sanitized.showReticle, false);
  assert.equal(sanitized.graphicsQuality, DEFAULT_USER_SETTINGS.graphicsQuality);
  assert.equal(sanitized.hudDensity, 'compact');

  // Inside deadzone produces zero movement
  const dz = computeJoystickVector(3, -2, 48, 0.14);
  assert.equal(dz.forward, 0);
  assert.equal(dz.right, 0);
  assert.equal(dz.sprinting, false);
  assert.equal(dz.magnitude, 0);

  // Pushing straight up beyond maxRadius clamps to maxRadius and engages outer-rim sprint
  const upSprint = computeJoystickVector(0, -90, 48, 0.14);
  assert.ok(upSprint.forward > 0.99);
  assert.equal(Math.abs(upSprint.right) < 1e-6, true);
  assert.equal(upSprint.knobY, -48);
  assert.equal(upSprint.sprinting, true);

  // Gentle diagonal walk stays inside sprint threshold and keeps circular magnitude <= 1
  const diagWalk = computeJoystickVector(22, -22, 48, 0.14);
  assert.ok(diagWalk.forward > 0.3 && diagWalk.right > 0.3);
  assert.ok(Math.hypot(diagWalk.forward, diagWalk.right) <= 1.0);
  assert.equal(diagWalk.sprinting, false);

  // Responsive joystick diameters shrink cleanly on short landscape phones
  const desktopMed = getJoystickBaseDiameter('medium', false, false);
  const shortLandscapeMed = getJoystickBaseDiameter('medium', true, false);
  assert.ok(shortLandscapeMed < desktopMed, 'Short landscape joystick should scale smaller');
  assert.ok(getJoystickBaseDiameter('compact', true, false) >= 84);
});
