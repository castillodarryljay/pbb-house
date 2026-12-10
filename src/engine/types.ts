export type RoomId =
  | 'living'
  | 'dining'
  | 'kitchen'
  | 'gym'
  | 'elevator'
  | 'bathrooms'
  | 'laundry'
  | 'external_den'
  | 'sauna'
  | 'girls_bedroom'
  | 'boys_bedroom'
  | 'storage'
  | 'control_room'
  | 'confession'
  | 'activity'
  | 'corridor';

export type FloorMaterialType =
  | 'oak'
  | 'terrazzo'
  | 'deck'
  | 'sauna_cedar'
  | 'gym_rubber'
  | 'arena_court'
  | 'control_tile'
  | 'bath_tile';

export interface RoomDef {
  id: RoomId;
  name: string;
  shortName: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  ceilingHeight: number;
  floorMaterial: FloorMaterialType;
  wallColor: number;
  accentColor: number;
  defaultLightColor: string;
  defaultBrightness: number; // 0..1
  spawnPoint: { x: number; z: number; yaw: number };
  /** Normalized position [0..1] on the attached blueprint JPEG for live overlay pins */
  blueprintPin: { u: number; v: number };
  outdoor?: boolean;
  /** Floor level (1 = 1F Main House, 2 = 2F Control Room accessed via Elevator) */
  floor?: 1 | 2;
}

export type ElevatorFloor = '1F' | '2F';

export interface WallSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  height: number;
  thickness?: number;
  color?: number;
  glass?: boolean;
  isExterior?: boolean;
  /** Optional window/header bottom elevation (e.g. door lintel or glass transom) */
  yBottom?: number;
}

export type DoorLockGroup =
  | 'bedrooms'
  | 'activity'
  | 'confession'
  | 'storage'
  | 'control_room'
  | 'elevator'
  | 'exterior'
  | 'bathroom';

export interface DoorDef {
  id: string;
  label: string;
  /** Hinge position or center for sliding doors */
  x: number;
  z: number;
  width: number;
  height: number;
  /** Orientation angle in radians: 0 means door lies along +X, Math.PI/2 along +Z */
  angle: number;
  kind: 'hinged' | 'sliding_double' | 'glass_hinged';
  swingDir?: 1 | -1;
  lockGroup: DoorLockGroup;
  color: number;
}

export interface CctvCameraDef {
  id: string;
  code: string;
  name: string;
  roomId: RoomId;
  position: { x: number; y: number; z: number };
  /** Exact 3D point inside the room the camera focuses on */
  lookTarget: { x: number; y: number; z: number };
  /** Derived base yaw (radians) & pitch (radians) */
  baseYaw: number;
  basePitch: number;
  fov: number;
  panRange: number; // radians +/-
  tiltRange: number; // radians +/-
}

export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  doorId?: string;
}

export interface RoomLightState {
  on: boolean;
  brightness: number; // 0..100
  color: string; // hex string e.g. '#fff6e8'
}

export type LightingPresetId =
  | 'daylight'
  | 'evening'
  | 'night'
  | 'drama'
  | 'lockdown'
  | 'blackout';

export interface HouseSystemsState {
  masterPower: boolean;
  activePreset: LightingPresetId;
  daylightIntensity: number; // 0..100
  lights: Record<RoomId, RoomLightState>;
  doorLocks: Record<DoorLockGroup, boolean>;
  saunaSteam: boolean;
  tvChannel: 'house_eye' | 'blueprint' | 'schedule' | 'off';
  treadmillOn: boolean;
  faucetRunning: boolean;
  confessionSpotlight: boolean;
  alarmMode: boolean;
  ambientAudio: boolean;
}

export type AppViewMode = 'title' | 'playing' | 'paused';
export type ActivePanel = 'none' | 'control_room' | 'cctv' | 'blueprint' | 'elevator';

export interface CctvUiState {
  activeCameraId: string;
  layout: 'single' | 'quad';
  quadCameraIds: [string, string, string, string];
  nightVision: boolean;
  scanlines: boolean;
  panOffset: number; // -1..1 normalized
  tiltOffset: number; // -1..1 normalized
  zoom: number; // 1.0..2.8
}

export type PlayerPosture = 'standing' | 'sitting' | 'lying';

export type ApplianceAction =
  | 'washer'
  | 'cooktop'
  | 'fridge'
  | 'pantry'
  | 'toilet_bath1'
  | 'toilet_bath2'
  | 'shower_bath1'
  | 'shower_bath2'
  | 'sink_bath1'
  | 'sink_bath2'
  | 'sink_corridor'
  | 'dumbbells'
  | 'storage_supplies'
  | 'storage_shutter'
  | 'mirror'
  | 'coffee_table'
  | 'vanity'
  | 'wardrobe'
  | 'pbb_stage';

export interface InteractSpot {
  id: string;
  label: string;
  actionHint: string;
  kind: 'seat' | 'bed' | 'appliance';
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Seated or lying camera pose when kind is 'seat' or 'bed' */
  pose?: {
    x: number;
    eyeY: number;
    z: number;
    yaw: number;
    pitch?: number;
  };
  /** Action identifier when kind is 'appliance' */
  applianceAction?: ApplianceAction;
}

export interface InteractPrompt {
  id: string;
  label: string;
  actionHint: string;
  kind:
    | 'door'
    | 'light_switch'
    | 'control_desk'
    | 'cctv_desk'
    | 'physics_prop'
    | 'system'
    | 'seat'
    | 'bed'
    | 'appliance';
  targetId: string;
}

export interface PlayerTelemetry {
  x: number;
  y: number;
  z: number;
  yaw: number;
  roomId: RoomId;
  roomName: string;
  floor: 1 | 2;
  inElevatorCab: boolean;
  elevatorMoving: boolean;
  crouching: boolean;
  posture: PlayerPosture;
  postureLabel: string | null;
  holdingPropLabel: string | null;
  pointerLocked: boolean;
  interactPrompt: InteractPrompt | null;
}

export interface PhysicsPropState {
  id: string;
  label: string;
  kind: 'ball' | 'crate' | 'medicine_ball';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  halfHeight: number;
  restitution: number;
  friction: number;
  color: number;
  held: boolean;
}
