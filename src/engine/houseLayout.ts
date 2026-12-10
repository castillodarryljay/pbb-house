import type {
  AabbCollider,
  CctvCameraDef,
  DoorDef,
  RoomDef,
  RoomId,
  WallSegment,
} from './types';

export const WALL_HEIGHT = 3.4;
export const ACTIVITY_HEIGHT = 5.4;
export const WALL_THICKNESS = 0.22;
export const DOOR_HEIGHT = 2.35;

/**
 * Exact 1:1 spatial layout matching the attached house blueprint
 * Coordinate system: X = West(-)->East(+), Z = North(-)->South(+), 1 unit = 1 meter.
 */
export const ROOMS: RoomDef[] = [
  {
    id: 'living',
    name: 'Living Area',
    shortName: 'Living',
    bounds: { minX: -1.0, maxX: 10.2, minZ: 9.6, maxZ: 19.2 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0xf4f1ea,
    accentColor: 0x265b8a,
    defaultLightColor: '#fff5e4',
    defaultBrightness: 0.95,
    // Clear open walkway between sofa & dining/corridor vista (never facing a wall)
    spawnPoint: { x: 0.2, z: 16.4, yaw: -0.38 },
    blueprintPin: { u: 0.62, v: 0.85 },
  },
  {
    id: 'dining',
    name: 'Dining Area',
    shortName: 'Dining',
    bounds: { minX: -9.2, maxX: -1.0, minZ: 13.6, maxZ: 19.2 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0xf3efe6,
    accentColor: 0xd98a4a,
    defaultLightColor: '#ffefd6',
    defaultBrightness: 0.92,
    spawnPoint: { x: -2.2, z: 16.8, yaw: 1.1 },
    blueprintPin: { u: 0.42, v: 0.89 },
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    shortName: 'Kitchen',
    bounds: { minX: -9.2, maxX: -1.0, minZ: 9.6, maxZ: 13.6 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0xf1ece0,
    accentColor: 0xf59e0b,
    defaultLightColor: '#fff7e8',
    defaultBrightness: 0.94,
    spawnPoint: { x: -3.2, z: 13.0, yaw: 0.6 },
    blueprintPin: { u: 0.38, v: 0.77 },
  },
  {
    id: 'gym',
    name: 'Gym Area',
    shortName: 'Gym',
    bounds: { minX: 10.2, maxX: 16.4, minZ: 9.6, maxZ: 19.2 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0x2250bf,
    accentColor: 0xfacc15,
    defaultLightColor: '#f7faff',
    defaultBrightness: 0.94,
    spawnPoint: { x: 11.4, z: 15.8, yaw: -0.9 },
    blueprintPin: { u: 0.86, v: 0.87 },
  },
  {
    id: 'elevator',
    name: 'Elevator Entrance',
    shortName: 'Elevator',
    bounds: { minX: 11.6, maxX: 16.4, minZ: 2.8, maxZ: 9.6 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0xe6a818,
    accentColor: 0xf5b81d,
    defaultLightColor: '#fff5d6',
    defaultBrightness: 0.95,
    spawnPoint: { x: 13.9, z: 8.4, yaw: 0.0 },
    blueprintPin: { u: 0.86, v: 0.71 },
    floor: 1,
  },
  {
    id: 'bathrooms',
    name: 'Bath Rooms',
    shortName: 'Baths',
    bounds: { minX: 0.6, maxX: 8.8, minZ: 4.0, maxZ: 9.6 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0x6f8280,
    accentColor: 0x7c9391,
    defaultLightColor: '#f4faff',
    defaultBrightness: 0.92,
    spawnPoint: { x: 5.1, z: 5.25, yaw: Math.PI },
    blueprintPin: { u: 0.62, v: 0.71 },
  },
  {
    id: 'laundry',
    name: 'Laundry',
    shortName: 'Laundry',
    bounds: { minX: 8.8, maxX: 11.6, minZ: 4.0, maxZ: 9.6 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0x6f8280,
    accentColor: 0x7c9391,
    defaultLightColor: '#f7faff',
    defaultBrightness: 0.92,
    spawnPoint: { x: 9.8, z: 7.4, yaw: 0.0 },
    blueprintPin: { u: 0.72, v: 0.68 },
  },
  {
    id: 'external_den',
    name: 'External Den',
    shortName: 'Ext. Den',
    bounds: { minX: -16.2, maxX: -9.2, minZ: 4.0, maxZ: 22.0 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'deck',
    wallColor: 0xebe3a6,
    accentColor: 0x3b8c34,
    defaultLightColor: '#fff4da',
    defaultBrightness: 0.94,
    spawnPoint: { x: -12.6, z: 15.2, yaw: 0.1 },
    blueprintPin: { u: 0.14, v: 0.84 },
    outdoor: true,
  },
  {
    id: 'sauna',
    name: 'Sauna',
    shortName: 'Sauna',
    bounds: { minX: -16.0, maxX: -12.8, minZ: 4.2, maxZ: 7.0 },
    ceilingHeight: 2.75,
    floorMaterial: 'sauna_cedar',
    wallColor: 0x20252d,
    accentColor: 0xe66e2c,
    defaultLightColor: '#ffc88a',
    defaultBrightness: 0.82,
    spawnPoint: { x: -14.2, z: 5.8, yaw: 0.2 },
    blueprintPin: { u: 0.1, v: 0.68 },
  },
  {
    id: 'girls_bedroom',
    name: "Girls' Bedroom",
    shortName: "Girls' Rm",
    bounds: { minX: -9.2, maxX: -1.8, minZ: 1.0, maxZ: 9.6 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0xede0c2,
    accentColor: 0xb80d62,
    defaultLightColor: '#fff1d9',
    defaultBrightness: 0.92,
    spawnPoint: { x: -5.5, z: 4.8, yaw: Math.PI },
    blueprintPin: { u: 0.33, v: 0.65 },
  },
  {
    id: 'boys_bedroom',
    name: "Boys' Bedroom",
    shortName: "Boys' Rm",
    bounds: { minX: -9.2, maxX: -1.8, minZ: -8.8, maxZ: 1.0 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0x13426e,
    accentColor: 0x0d6f7a,
    defaultLightColor: '#dff2ff',
    defaultBrightness: 0.88,
    spawnPoint: { x: -5.5, z: -3.2, yaw: 0.0 },
    blueprintPin: { u: 0.33, v: 0.5 },
  },
  {
    id: 'storage',
    name: 'Storage Room',
    shortName: 'Storage',
    bounds: { minX: -8.2, maxX: -1.8, minZ: -12.2, maxZ: -8.8 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'terrazzo',
    wallColor: 0xf0bbb3,
    accentColor: 0x2c7a3f,
    defaultLightColor: '#fffaf2',
    defaultBrightness: 0.92,
    spawnPoint: { x: -4.2, z: -10.5, yaw: 1.3 },
    blueprintPin: { u: 0.36, v: 0.37 },
  },
  {
    id: 'control_room',
    name: 'Control Room (2F)',
    shortName: 'Control 2F',
    bounds: { minX: 28.0, maxX: 37.2, minZ: 2.8, maxZ: 12.4 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'control_tile',
    wallColor: 0x1b2332,
    accentColor: 0x38bdf8,
    defaultLightColor: '#d9eeff',
    defaultBrightness: 0.9,
    spawnPoint: { x: 32.6, z: 7.2, yaw: Math.PI },
    blueprintPin: { u: 0.86, v: 0.71 },
    floor: 2,
  },
  {
    id: 'confession',
    name: 'Confession Room',
    shortName: 'Confession',
    bounds: { minX: 0.6, maxX: 11.4, minZ: -16.0, maxZ: -11.4 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0x111722,
    accentColor: 0xeab308,
    defaultLightColor: '#ffe7c4',
    defaultBrightness: 0.88,
    spawnPoint: { x: 2.6, z: -13.7, yaw: -Math.PI / 2 },
    blueprintPin: { u: 0.66, v: 0.25 },
  },
  {
    id: 'activity',
    name: 'Activity Area',
    shortName: 'Activity',
    bounds: { minX: -4.2, maxX: 13.6, minZ: -25.8, maxZ: -16.0 },
    ceilingHeight: ACTIVITY_HEIGHT,
    floorMaterial: 'arena_court',
    wallColor: 0xa3cc24,
    accentColor: 0xdf5a18,
    defaultLightColor: '#f7fbff',
    defaultBrightness: 0.96,
    spawnPoint: { x: 4.5, z: -18.2, yaw: 0.0 },
    blueprintPin: { u: 0.63, v: 0.13 },
  },
  {
    id: 'corridor',
    name: 'Main Corridor',
    shortName: 'Corridor',
    bounds: { minX: -1.8, maxX: 0.6, minZ: -16.0, maxZ: 9.6 },
    ceilingHeight: WALL_HEIGHT,
    floorMaterial: 'oak',
    wallColor: 0x1359a6,
    accentColor: 0x97ca24,
    defaultLightColor: '#f7fbff',
    defaultBrightness: 0.92,
    spawnPoint: { x: -0.6, z: 6.8, yaw: 0.0 },
    blueprintPin: { u: 0.48, v: 0.56 },
  },
];

export const ROOM_MAP: Record<RoomId, RoomDef> = Object.fromEntries(
  ROOMS.map((r) => [r.id, r]),
) as Record<RoomId, RoomDef>;

/**
 * Helper to create a wall with one or more clean doorway openings,
 * automatically adding lintel headers above every doorway so doors sit in solid jambs.
 */
function wallWithOpenings(
  idPrefix: string,
  axis: 'x' | 'z',
  fixedCoord: number,
  start: number,
  end: number,
  openings: Array<{ from: number; to: number; headerHeight?: number }>,
  height = WALL_HEIGHT,
  color = 0xf2efe9,
  isExterior = false,
): WallSegment[] {
  const sorted = [...openings].sort((a, b) => a.from - b.from);
  const segments: WallSegment[] = [];
  let cursor = start;
  let idx = 0;

  const makeSeg = (
    a: number,
    b: number,
    h: number,
    yBottom = 0,
    suffix = '',
  ): WallSegment =>
    axis === 'x'
      ? {
          id: `${idPrefix}_${idx++}${suffix}`,
          x1: a,
          z1: fixedCoord,
          x2: b,
          z2: fixedCoord,
          height: h,
          yBottom,
          color,
          isExterior,
        }
      : {
          id: `${idPrefix}_${idx++}${suffix}`,
          x1: fixedCoord,
          z1: a,
          x2: fixedCoord,
          z2: b,
          height: h,
          yBottom,
          color,
          isExterior,
        };

  for (const op of sorted) {
    if (op.from > cursor + 0.02) {
      segments.push(makeSeg(cursor, op.from, height, 0));
    }
    const doorTop = op.headerHeight ?? DOOR_HEIGHT;
    if (height - doorTop > 0.1) {
      segments.push(makeSeg(op.from, op.to, height - doorTop, doorTop, '_lintel'));
    }
    cursor = op.to;
  }
  if (end > cursor + 0.02) {
    segments.push(makeSeg(cursor, end, height, 0));
  }
  return segments;
}

/**
 * Full architectural wall graph derived 1:1 from the blueprint.
 */
export function createHouseWalls(): WallSegment[] {
  const walls: WallSegment[] = [];
  const push = (segs: WallSegment[]) => walls.push(...segs);

  // 1. SOUTH EXTERIOR WALLS (Main Living/Dining/Gym + External Den)
  push(wallWithOpenings('ext_south_main', 'x', 19.2, -9.2, 16.4, [], WALL_HEIGHT, 0xf2efe9, true));
  push(wallWithOpenings('ext_south_den', 'x', 22.0, -16.2, -9.2, [], WALL_HEIGHT, 0x4b3b30, true));
  push(wallWithOpenings('ext_den_east_lower', 'z', -9.2, 19.2, 22.0, [], WALL_HEIGHT, 0x3c342e, true));
  push(wallWithOpenings('ext_den_west', 'z', -16.2, 4.0, 22.0, [], WALL_HEIGHT, 0xebe3a5, true));
  push(wallWithOpenings('ext_den_north', 'x', 4.0, -16.2, -9.2, [], WALL_HEIGHT, 0x6b4c35, true));

  // 2. SAUNA CABIN WALLS (Modern black-framed Infrared Sauna in External Den NW corner!)
  push(
    wallWithOpenings(
      'sauna_south',
      'x',
      7.0,
      -16.0,
      -12.8,
      [{ from: -14.8, to: -13.6, headerHeight: 2.2 }],
      2.75,
      0x20252d,
    ),
  );
  push(wallWithOpenings('sauna_east', 'z', -12.8, 4.2, 7.0, [], 2.75, 0x20252d));

  // 3. WEST WALL separating External Den from Dining, Kitchen, Girls' & Boys' Bedrooms
  push(
    wallWithOpenings(
      'west_house_wall',
      'z',
      -9.2,
      -8.8,
      19.2,
      [
        // Double glass doorway from Dining to External Den
        { from: 13.9, to: 15.9, headerHeight: 2.45 },
      ],
      WALL_HEIGHT,
      0xebe5d5,
      false,
    ),
  );

  // 4. STORAGE ROOM PERIMETER (Pastel peach/pink walls matching video 00:12–00:14!)
  push(wallWithOpenings('storage_west', 'z', -8.2, -12.2, -8.8, [], WALL_HEIGHT, 0xf0bbb3, true));
  push(wallWithOpenings('storage_north', 'x', -12.2, -8.2, -1.8, [], WALL_HEIGHT, 0xf0bbb3, true));
  push(wallWithOpenings('boys_north_cap', 'x', -8.8, -9.2, -8.2, [], WALL_HEIGHT, 0x13426e, true));
  // Wall between Storage Room and Boys' Bedroom
  push(wallWithOpenings('storage_boys_div', 'x', -8.8, -8.2, -1.8, [], WALL_HEIGHT, 0xf0bbb3));

  // 5. WALL BETWEEN BOYS' BEDROOM AND GIRLS' BEDROOM
  push(wallWithOpenings('boys_girls_div', 'x', 1.0, -9.2, -1.8, [], WALL_HEIGHT, 0xede0c2));

  // 6. WALL BETWEEN GIRLS' BEDROOM AND KITCHEN
  push(wallWithOpenings('girls_kitchen_div', 'x', 9.6, -9.2, -1.8, [], WALL_HEIGHT, 0xede0c2));

  // 7. MAIN CORRIDOR WEST WALL (Cobalt Blue corridor scheme!)
  push(
    wallWithOpenings(
      'corridor_west',
      'z',
      -1.8,
      -16.0,
      9.6,
      [
        { from: -10.8, to: -9.6 }, // Storage door
        { from: -1.4, to: -0.2 }, // Boys' Bedroom door
        { from: 1.8, to: 3.0 }, // Girls' Bedroom door
      ],
      WALL_HEIGHT,
      0x1359a6,
    ),
  );

  // 8. MAIN CORRIDOR EAST WALL (Terminates cleanly at Bath/Laundry North wall z=4.0 — encircled wall removed & Control Room moved to 2F!)
  push(
    wallWithOpenings(
      'corridor_east',
      'z',
      0.6,
      -16.0,
      4.0,
      [
        { from: -15.2, to: -14.0 }, // Confession Room door
      ],
      WALL_HEIGHT,
      0x1359a6,
    ),
  );

  // 9. 2F CONTROL ROOM SUITE & 2F WALK-IN ELEVATOR CAB (x: [28.0, 37.2], z: [5.4, 12.4], cab at x: [31.2, 34.0], z: [2.8, 5.4])
  push(
    wallWithOpenings(
      'control2f_north',
      'x',
      5.4,
      28.0,
      37.2,
      [{ from: 31.55, to: 33.65, headerHeight: 2.45 }], // 2F Elevator Doors opening directly into Control Room
      WALL_HEIGHT,
      0x1b2332,
      true,
    ),
  );
  push(wallWithOpenings('control2f_south', 'x', 12.4, 28.0, 37.2, [], WALL_HEIGHT, 0x1b2332, true));
  push(wallWithOpenings('control2f_west', 'z', 28.0, 5.4, 12.4, [], WALL_HEIGHT, 0x1b2332, true));
  push(wallWithOpenings('control2f_east', 'z', 37.2, 5.4, 12.4, [], WALL_HEIGHT, 0x1b2332, true));
  // 2F Walk-In Elevator Cabin interior walls (exact +18.6 X-offset twin of 1F Elevator Cab!)
  push(wallWithOpenings('elev2f_cab_north', 'x', 2.8, 31.2, 34.0, [], WALL_HEIGHT, 0x3b4454, true));
  push(wallWithOpenings('elev2f_cab_west', 'z', 31.2, 2.8, 5.4, [], WALL_HEIGHT, 0x3b4454, true));
  push(wallWithOpenings('elev2f_cab_east', 'z', 34.0, 2.8, 5.4, [], WALL_HEIGHT, 0x3b4454, true));

  // 10. BATH ROOMS & LAUNDRY BLOCK (Moody Sage-Grey Venetian Plaster matching video 00:20–00:23!)
  push(wallWithOpenings('bath_laundry_north', 'x', 4.0, 0.6, 11.6, [], WALL_HEIGHT, 0x6f8280, true));
  // East wall of Laundry down to Elevator Entrance
  push(wallWithOpenings('laundry_east', 'z', 11.6, 4.0, 9.6, [{ from: 6.4, to: 9.6, headerHeight: 2.8 }], WALL_HEIGHT, 0x6f8280));
  // Bath 1 & Bath 2 exact blueprint enclosure (x: [1.4, 8.8], z: [6.2, 9.6]) with recessed North-Center Alcove (x: [3.75, 6.45], z: [6.2, 7.65])
  push(wallWithOpenings('bath_north_west', 'x', 6.2, 1.4, 3.75, [], WALL_HEIGHT, 0x7b867e));
  push(wallWithOpenings('bath_north_east', 'x', 6.2, 6.45, 8.8, [], WALL_HEIGHT, 0x7b867e));
  // Recessed central vestibule alcove back wall & left/right Bath 1 / Bath 2 door walls
  push(wallWithOpenings('bath_alcove_south', 'x', 7.65, 3.75, 6.45, [], WALL_HEIGHT, 0x8d958c));
  push(
    wallWithOpenings(
      'bath1_alcove_door_wall',
      'z',
      3.75,
      6.2,
      7.65,
      [{ from: 6.32, to: 7.42 }], // Bath 1 doorway off left side of alcove
      WALL_HEIGHT,
      0x8d958c,
    ),
  );
  push(
    wallWithOpenings(
      'bath2_alcove_door_wall',
      'z',
      6.45,
      6.2,
      7.65,
      [{ from: 6.32, to: 7.42 }], // Bath 2 doorway off right side of alcove
      WALL_HEIGHT,
      0x8d958c,
    ),
  );
  push(wallWithOpenings('bath_south', 'x', 9.6, 1.4, 8.8, [], WALL_HEIGHT, 0xe7cfa0));
  push(wallWithOpenings('bath_west', 'z', 1.4, 6.2, 9.6, [], WALL_HEIGHT, 0x7b867e));
  push(wallWithOpenings('bath_east', 'z', 8.8, 6.2, 9.6, [], WALL_HEIGHT, 0x7b867e));
  // Central divider wall between Bath 1 & Bath 2 behind alcove back wall (back-to-back toilets mount here!)
  push(wallWithOpenings('bath_center_div', 'z', 5.1, 7.65, 9.6, [], WALL_HEIGHT, 0x76827a));

  // 11. ELEVATOR ENTRANCE (Walk-in Elevator Cab behind brushed-steel doors!) & GYM EAST WALL
  push(
    wallWithOpenings(
      'elev_north',
      'x',
      5.4,
      11.6,
      16.4,
      [{ from: 12.95, to: 15.05, headerHeight: 2.45 }], // Walk-in opening into 1F Elevator Cab!
      WALL_HEIGHT,
      0x9c6e3b,
      true,
    ),
  );
  // 1F Walk-In Elevator Cabin enclosure walls (x: [12.6, 15.4], z: [2.8, 5.4])
  push(wallWithOpenings('elev1f_cab_north', 'x', 2.8, 12.6, 15.4, [], WALL_HEIGHT, 0x3b4454, true));
  push(wallWithOpenings('elev1f_cab_west', 'z', 12.6, 2.8, 5.4, [], WALL_HEIGHT, 0x3b4454, true));
  push(wallWithOpenings('elev1f_cab_east', 'z', 15.4, 2.8, 5.4, [], WALL_HEIGHT, 0x3b4454, true));
  push(wallWithOpenings('elev_east', 'z', 16.4, 5.4, 19.2, [], WALL_HEIGHT, 0x2250bf, true));
  // Two flanking golden-yellow portal wing-walls framing the Elevator Entrance vestibule
  push(wallWithOpenings('elev_portal_left', 'x', 9.6, 11.6, 12.6, [], WALL_HEIGHT, 0xe6a818));
  push(wallWithOpenings('elev_portal_right', 'x', 9.6, 15.4, 16.4, [], WALL_HEIGHT, 0xe6a818));

  // 12. CONFESSION ROOM (Dramatic Crimson Red South Wall & Dark Studio Backdrop!)
  push(wallWithOpenings('confession_south', 'x', -11.4, 0.6, 11.4, [], WALL_HEIGHT, 0x8e1219, true));
  push(wallWithOpenings('confession_east', 'z', 11.4, -16.0, -11.4, [], WALL_HEIGHT, 0x181414, true));

  // 13. ACTIVITY AREA (Two-tone Orange lower & Lime-Green upper wall matching video 00:16–00:19!)
  push(
    wallWithOpenings(
      'activity_south',
      'x',
      -16.0,
      -4.2,
      13.6,
      [
        { from: -1.4, to: 0.2, headerHeight: 2.5 }, // Main Corridor -> Activity Area entrance
        { from: 8.8, to: 10.0, headerHeight: 2.35 }, // Confession Room -> Activity Area door
      ],
      ACTIVITY_HEIGHT,
      0xa3cc24,
      true,
    ),
  );
  push(wallWithOpenings('activity_north', 'x', -25.8, -4.2, 13.6, [], ACTIVITY_HEIGHT, 0xa3cc24, true));
  push(wallWithOpenings('activity_west', 'z', -4.2, -25.8, -16.0, [], ACTIVITY_HEIGHT, 0xa3cc24, true));
  push(wallWithOpenings('activity_east', 'z', 13.6, -25.8, -16.0, [], ACTIVITY_HEIGHT, 0xa3cc24, true));

  return walls;
}

export const DOORS: DoorDef[] = [
  {
    id: 'door_girls',
    label: "Girls' Bedroom Door",
    x: -1.8,
    z: 1.8,
    width: 1.2,
    height: DOOR_HEIGHT,
    angle: Math.PI / 2,
    kind: 'hinged',
    swingDir: 1,
    lockGroup: 'bedrooms',
    color: 0x1359a6,
  },
  {
    id: 'door_boys',
    label: "Boys' Bedroom Door",
    x: -1.8,
    z: -1.4,
    width: 1.2,
    height: DOOR_HEIGHT,
    angle: Math.PI / 2,
    kind: 'hinged',
    swingDir: 1,
    lockGroup: 'bedrooms',
    color: 0x1359a6,
  },
  {
    id: 'door_storage',
    label: 'Storage Room Door',
    x: -1.8,
    z: -10.8,
    width: 1.2,
    height: DOOR_HEIGHT,
    angle: Math.PI / 2,
    kind: 'hinged',
    swingDir: 1,
    lockGroup: 'storage',
    color: 0x1557a8,
  },
  {
    id: 'door_confession',
    label: 'Confession Room Door',
    x: 0.6,
    z: -15.2,
    width: 1.2,
    height: DOOR_HEIGHT,
    angle: Math.PI / 2,
    kind: 'hinged',
    swingDir: -1,
    lockGroup: 'confession',
    color: 0x1359a6,
  },
  {
    id: 'door_confession_activity',
    label: 'Confession Backstage Door',
    x: 8.8,
    z: -16.0,
    width: 1.2,
    height: DOOR_HEIGHT,
    angle: 0,
    kind: 'hinged',
    swingDir: -1,
    lockGroup: 'activity',
    color: 0x9c6638,
  },
  {
    id: 'door_activity',
    label: 'Activity Area Main Door',
    x: -1.4,
    z: -16.0,
    width: 1.6,
    height: 2.5,
    angle: 0,
    kind: 'sliding_double',
    lockGroup: 'activity',
    color: 0x1459a8,
  },
  {
    id: 'door_external_den',
    label: 'External Den Patio Doors',
    x: -9.2,
    z: 13.9,
    width: 2.0,
    height: 2.45,
    angle: Math.PI / 2,
    kind: 'sliding_double',
    lockGroup: 'exterior',
    color: 0x9cd8d8, // Pastel mint/aqua double doors matching video 00:10 & 00:28!
  },
  {
    id: 'door_sauna',
    label: 'Sauna Glass Door',
    x: -14.8,
    z: 7.0,
    width: 1.2,
    height: 2.2,
    angle: 0,
    kind: 'glass_hinged',
    swingDir: 1,
    lockGroup: 'exterior',
    color: 0x9c6233,
  },
  {
    id: 'door_bath1',
    label: 'Bath 1 Door',
    x: 3.75,
    z: 6.32,
    width: 1.1,
    height: DOOR_HEIGHT,
    angle: Math.PI / 2,
    kind: 'hinged',
    swingDir: -1, // Swings West inward into Bath 1 against North-West wall
    lockGroup: 'bathroom',
    color: 0xf1f4f6,
  },
  {
    id: 'door_bath2',
    label: 'Bath 2 Door',
    x: 6.45,
    z: 6.32,
    width: 1.1,
    height: DOOR_HEIGHT,
    angle: Math.PI / 2,
    kind: 'hinged',
    swingDir: 1, // Swings East inward into Bath 2 against North-East wall
    lockGroup: 'bathroom',
    color: 0xf1f4f6,
  },
];

/**
 * Compute exact YXZ Euler (yaw, pitch) for a Three.js PerspectiveCamera (which looks down -Z)
 * positioned at `pos` aiming directly at `target`.
 */
export function computeLookAngles(
  pos: { x: number; y: number; z: number },
  target: { x: number; y: number; z: number },
): { baseYaw: number; basePitch: number } {
  const dx = target.x - pos.x;
  const dy = target.y - pos.y;
  const dz = target.z - pos.z;
  const horiz = Math.hypot(dx, dz) || 1e-6;
  const baseYaw = Math.atan2(-dx, -dz);
  const basePitch = Math.atan2(dy, horiz);
  return { baseYaw, basePitch };
}

function makeCctv(
  id: string,
  code: string,
  name: string,
  roomId: RoomId,
  position: { x: number; y: number; z: number },
  lookTarget: { x: number; y: number; z: number },
  fov = 66,
): CctvCameraDef {
  const { baseYaw, basePitch } = computeLookAngles(position, lookTarget);
  return {
    id,
    code,
    name,
    roomId,
    position,
    lookTarget,
    baseYaw,
    basePitch,
    fov,
    panRange: 0.72,
    tiltRange: 0.34,
  };
}

/**
 * 14 CCTV surveillance cameras covering every room and hall in the blueprint,
 * each mathematically aimed at its room's architectural centerpiece.
 */
export const CCTV_CAMERAS: CctvCameraDef[] = [
  makeCctv(
    'cam_living',
    'CAM-01',
    'Living Area',
    'living',
    { x: 9.4, y: 3.05, z: 10.4 },
    { x: 4.4, y: 0.95, z: 15.6 },
    66,
  ),
  makeCctv(
    'cam_dining_kitchen',
    'CAM-02',
    'Dining & Kitchen',
    'dining',
    { x: -1.4, y: 3.05, z: 18.4 },
    { x: -5.4, y: 0.9, z: 13.6 },
    68,
  ),
  makeCctv(
    'cam_gym_elevator',
    'CAM-03',
    'Gym & Elevator',
    'gym',
    { x: 15.6, y: 3.05, z: 18.4 },
    { x: 13.4, y: 1.0, z: 10.6 },
    66,
  ),
  makeCctv(
    'cam_bath_laundry',
    'CAM-04',
    'Bath Hall & Laundry',
    'laundry',
    { x: 10.9, y: 3.02, z: 4.5 },
    { x: 4.2, y: 1.1, z: 5.5 },
    66,
  ),
  makeCctv(
    'cam_external_den',
    'CAM-05',
    'External Den',
    'external_den',
    { x: -15.4, y: 3.05, z: 20.8 },
    { x: -11.4, y: 0.85, z: 11.4 },
    66,
  ),
  makeCctv(
    'cam_sauna',
    'CAM-06',
    'Sauna & Patio Lounge',
    'sauna',
    { x: -9.8, y: 3.05, z: 8.6 },
    { x: -13.6, y: 0.9, z: 5.5 },
    64,
  ),
  makeCctv(
    'cam_girls_bedroom',
    'CAM-07',
    "Girls' Bedroom",
    'girls_bedroom',
    { x: -2.4, y: 3.05, z: 9.0 },
    { x: -6.2, y: 0.85, z: 4.4 },
    68,
  ),
  makeCctv(
    'cam_boys_bedroom',
    'CAM-08',
    "Boys' Bedroom",
    'boys_bedroom',
    { x: -2.4, y: 3.05, z: 0.3 },
    { x: -6.2, y: 0.85, z: -5.4 },
    68,
  ),
  makeCctv(
    'cam_corridor',
    'CAM-09',
    'Main Corridor',
    'corridor',
    { x: -0.6, y: 3.05, z: 8.8 },
    { x: -0.6, y: 1.35, z: -8.0 },
    60,
  ),
  makeCctv(
    'cam_storage',
    'CAM-10',
    'Storage Room',
    'storage',
    { x: -2.4, y: 3.02, z: -9.3 },
    { x: -6.2, y: 1.0, z: -11.2 },
    66,
  ),
  makeCctv(
    'cam_confession',
    'CAM-11',
    'Confession Room',
    'confession',
    { x: 1.4, y: 3.0, z: -12.0 },
    { x: 8.2, y: 1.05, z: -13.7 },
    62,
  ),
  makeCctv(
    'cam_activity_north',
    'CAM-12',
    'Activity Area North',
    'activity',
    { x: -3.4, y: 4.75, z: -24.8 },
    { x: 5.5, y: 0.8, z: -19.8 },
    68,
  ),
  makeCctv(
    'cam_activity_south',
    'CAM-13',
    'Activity Area South',
    'activity',
    { x: 12.8, y: 4.75, z: -16.8 },
    { x: 3.6, y: 0.9, z: -22.5 },
    68,
  ),
  makeCctv(
    'cam_control_room',
    'CAM-14',
    'Control Room (2F)',
    'control_room',
    { x: 28.8, y: 3.05, z: 6.2 },
    { x: 32.8, y: 1.25, z: 10.6 },
    66,
  ),
];

export const HOUSE_WALLS = createHouseWalls();

/**
 * Resolve which room contains a given (x, z) point.
 * Sauna is checked before External Den because it nests inside External Den's NW corner.
 */
export function getRoomAtPosition(x: number, z: number): RoomDef {
  const sauna = ROOM_MAP.sauna;
  if (
    x >= sauna.bounds.minX &&
    x <= sauna.bounds.maxX &&
    z >= sauna.bounds.minZ &&
    z <= sauna.bounds.maxZ
  ) {
    return sauna;
  }
  for (const room of ROOMS) {
    if (room.id === 'sauna') continue;
    const b = room.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return room;
    }
  }
  return ROOM_MAP.living;
}

/**
 * Convert static wall segments + closed doors into 2D AABB colliders.
 * Lintel walls above 2.05m are skipped so the player can walk cleanly beneath doorways.
 */
export function buildStaticWallColliders(walls: WallSegment[]): AabbCollider[] {
  const colliders: AabbCollider[] = [];
  for (const w of walls) {
    if ((w.yBottom ?? 0) >= 2.05) continue;
    const halfT = (w.thickness ?? WALL_THICKNESS) * 0.5;
    const minX = Math.min(w.x1, w.x2) - halfT;
    const maxX = Math.max(w.x1, w.x2) + halfT;
    const minZ = Math.min(w.z1, w.z2) - halfT;
    const maxZ = Math.max(w.z1, w.z2) + halfT;
    colliders.push({
      id: w.id,
      minX,
      maxX,
      minZ,
      maxZ,
      minY: w.yBottom ?? 0,
      maxY: (w.yBottom ?? 0) + w.height,
    });
  }
  return colliders;
}

/**
 * Generate door colliders for doors that are currently closed (openProgress < 0.6).
 */
export function buildDoorColliders(
  doors: DoorDef[],
  doorOpenProgress: Record<string, number>,
): AabbCollider[] {
  const colliders: AabbCollider[] = [];
  for (const d of doors) {
    const progress = doorOpenProgress[d.id] ?? 0;
    if (progress > 0.58) continue;
    const cos = Math.cos(d.angle);
    const sin = Math.sin(d.angle);
    const x2 = d.x + cos * d.width;
    const z2 = d.z + sin * d.width;
    const pad = 0.08;
    colliders.push({
      id: `collider_${d.id}`,
      doorId: d.id,
      minX: Math.min(d.x, x2) - pad,
      maxX: Math.max(d.x, x2) + pad,
      minZ: Math.min(d.z, z2) - pad,
      maxZ: Math.max(d.z, z2) + pad,
      minY: 0,
      maxY: d.height,
    });
  }
  return colliders;
}

/**
 * Furniture colliders that match solid large props so the player collides naturally
 * with the sofa, dining table, kitchen island, beds, and control desk.
 */
export const FURNITURE_COLLIDERS: AabbCollider[] = [
  // Living Area L-Sofa (horizontal section + left arm)
  { id: 'furn_sofa_h', minX: 1.3, maxX: 9.2, minZ: 11.4, maxZ: 12.6, minY: 0, maxY: 0.9 },
  { id: 'furn_sofa_v', minX: 1.3, maxX: 2.5, minZ: 11.4, maxZ: 15.6, minY: 0, maxY: 0.9 },
  { id: 'furn_coffee_tbl', minX: 4.5, maxX: 6.7, minZ: 13.7, maxZ: 15.0, minY: 0, maxY: 0.48 },
  // Kitchen Island
  { id: 'furn_kitchen_island', minX: -6.5, maxX: -2.4, minZ: 11.1, maxZ: 12.2, minY: 0, maxY: 0.95 },
  { id: 'furn_kitchen_counter', minX: -9.0, maxX: -2.1, minZ: 9.7, maxZ: 10.45, minY: 0, maxY: 0.95 },
  // Angled Dining Table (conservative center block so player can walk around smoothly)
  { id: 'furn_dining_tbl', minX: -6.8, maxX: -3.4, minZ: 15.2, maxZ: 17.2, minY: 0, maxY: 0.85 },
  // 2F Control Room Curved Console Desk (facing South CCTV video wall at z = 12.1)
  { id: 'furn_control_desk', minX: 30.6, maxX: 34.6, minZ: 8.6, maxZ: 10.2, minY: 0, maxY: 0.9 },
  // Confession Room Sofa (in front of East woven wood & PBB Eye backdrop)
  { id: 'furn_confession_sofa', minX: 8.15, maxX: 9.75, minZ: -15.0, maxZ: -12.4, minY: 0, maxY: 1.0 },
  // Gym Treadmill
  { id: 'furn_treadmill', minX: 12.6, maxX: 15.0, minZ: 17.5, maxZ: 18.7, minY: 0, maxY: 1.3 },
];

/** Exact X-offset between the identical 1F Elevator Cab (center x=14.0) and 2F Elevator Cab (center x=32.6). */
export const ELEVATOR_FLOOR_OFFSET_X = 18.6;

/** Check whether a world (x, z) coordinate is inside either the 1F or 2F walk-in elevator cab. */
export function isInsideElevatorCab(x: number, z: number): '1F' | '2F' | null {
  if (z >= 2.8 && z <= 5.55) {
    if (x >= 12.6 && x <= 15.4) return '1F';
    if (x >= 31.2 && x <= 34.0) return '2F';
  }
  return null;
}

/**
 * Map world (x, z) to normalized [0..1] (u, v) coordinates on the blueprint map.
 */
export function worldToBlueprintUv(x: number, z: number): { u: number; v: number } {
  const u = (x - -17.5) / (18.0 - -17.5);
  const v = (z - -27.2) / (23.8 - -27.2);
  return {
    u: Math.max(0.02, Math.min(0.98, u)),
    v: Math.max(0.02, Math.min(0.98, v)),
  };
}
