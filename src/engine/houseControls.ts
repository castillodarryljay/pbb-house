import { ROOMS } from './houseLayout';
import type {
  DoorLockGroup,
  HouseSystemsState,
  LightingPresetId,
  RoomId,
  RoomLightState,
} from './types';

export function createInitialHouseSystems(): HouseSystemsState {
  const lights = {} as Record<RoomId, RoomLightState>;
  for (const room of ROOMS) {
    lights[room.id] = {
      on: true,
      brightness: Math.round(room.defaultBrightness * 100),
      color: room.defaultLightColor,
    };
  }

  return {
    masterPower: true,
    activePreset: 'daylight',
    daylightIntensity: 88,
    lights,
    doorLocks: {
      bedrooms: false,
      activity: false,
      confession: false,
      storage: false,
      control_room: false,
      elevator: false,
      exterior: false,
      bathroom: false,
    },
    saunaSteam: true,
    tvChannel: 'house_eye',
    treadmillOn: false,
    faucetRunning: false,
    confessionSpotlight: true,
    alarmMode: false,
    ambientAudio: true,
  };
}

export function applyLightingPreset(
  state: HouseSystemsState,
  preset: LightingPresetId,
): HouseSystemsState {
  const nextLights = {} as Record<RoomId, RoomLightState>;

  for (const room of ROOMS) {
    const base = state.lights[room.id];
    switch (preset) {
      case 'daylight':
        nextLights[room.id] = {
          on: true,
          brightness: Math.round(room.defaultBrightness * 100),
          color: room.defaultLightColor,
        };
        break;
      case 'evening':
        nextLights[room.id] = {
          on: true,
          brightness: room.id === 'control_room' ? 80 : 68,
          color: room.id === 'control_room' ? '#93c5fd' : '#ffcf96',
        };
        break;
      case 'night':
        nextLights[room.id] = {
          on:
            room.id === 'corridor' ||
            room.id === 'control_room' ||
            room.id === 'bathrooms' ||
            room.id === 'confession',
          brightness: room.id === 'control_room' ? 75 : 34,
          color: room.id === 'confession' ? '#ff9f6e' : '#8cb4ff',
        };
        break;
      case 'drama':
        nextLights[room.id] = {
          on: true,
          brightness: room.id === 'living' || room.id === 'confession' ? 92 : 45,
          color:
            room.id === 'living' || room.id === 'confession' || room.id === 'activity'
              ? '#ff5a3c'
              : '#60a5fa',
        };
        break;
      case 'lockdown':
        nextLights[room.id] = {
          on: true,
          brightness: room.id === 'control_room' ? 90 : 58,
          color: room.id === 'control_room' ? '#38bdf8' : '#ef4444',
        };
        break;
      case 'blackout':
        nextLights[room.id] = {
          on: room.id === 'control_room',
          brightness: room.id === 'control_room' ? 50 : 0,
          color: room.id === 'control_room' ? '#38bdf8' : base.color,
        };
        break;
    }
  }

  return {
    ...state,
    masterPower: preset !== 'blackout',
    activePreset: preset,
    daylightIntensity:
      preset === 'daylight'
        ? 88
        : preset === 'evening'
          ? 42
          : preset === 'drama'
            ? 24
            : preset === 'lockdown'
              ? 18
              : preset === 'night'
                ? 14
                : 6,
    alarmMode: preset === 'lockdown',
    confessionSpotlight: preset === 'drama' || preset === 'daylight' || preset === 'evening',
    doorLocks:
      preset === 'lockdown'
        ? {
            ...state.doorLocks,
            bedrooms: true,
            activity: true,
            storage: true,
            exterior: true,
          }
        : state.doorLocks,
    lights: nextLights,
  };
}

export function toggleRoomLight(
  state: HouseSystemsState,
  roomId: RoomId,
): HouseSystemsState {
  const prev = state.lights[roomId];
  return {
    ...state,
    masterPower: true,
    lights: {
      ...state.lights,
      [roomId]: {
        ...prev,
        on: !prev.on,
        brightness: !prev.on && prev.brightness === 0 ? 85 : prev.brightness,
      },
    },
  };
}

export function setRoomBrightness(
  state: HouseSystemsState,
  roomId: RoomId,
  brightness: number,
): HouseSystemsState {
  const clamped = Math.max(0, Math.min(100, Math.round(brightness)));
  const prev = state.lights[roomId];
  return {
    ...state,
    masterPower: clamped > 0 ? true : state.masterPower,
    lights: {
      ...state.lights,
      [roomId]: {
        ...prev,
        on: clamped > 0,
        brightness: clamped,
      },
    },
  };
}

export function toggleDoorLockGroup(
  state: HouseSystemsState,
  group: DoorLockGroup,
): HouseSystemsState {
  return {
    ...state,
    doorLocks: {
      ...state.doorLocks,
      [group]: !state.doorLocks[group],
    },
  };
}
