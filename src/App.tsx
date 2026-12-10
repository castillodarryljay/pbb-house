import { useCallback, useEffect, useRef, useState } from 'react';
import { BlueprintOverlay } from './components/BlueprintOverlay';
import { CctvConsoleOverlay } from './components/CctvConsoleOverlay';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { ControlRoomModal } from './components/ControlRoomModal';
import { ElevatorPanelModal } from './components/ElevatorPanelModal';
import { HudOverlay } from './components/HudOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import { HouseEngine } from './engine/HouseEngine';
import { loadSavedChibiConfig, saveChibiConfig } from './engine/chibiConfig';
import {
  applyLightingPreset,
  createInitialHouseSystems,
  setRoomBrightness,
  toggleDoorLockGroup,
  toggleRoomLight,
} from './engine/houseControls';
import { CCTV_CAMERAS, ROOMS, ROOM_MAP } from './engine/houseLayout';
import type {
  ActivePanel,
  AppViewMode,
  CameraMode,
  CctvUiState,
  ChibiCharacterConfig,
  DoorLockGroup,
  HouseSystemsState,
  LightingPresetId,
  PlayerTelemetry,
  RoomId,
} from './engine/types';

const INITIAL_CCTV: CctvUiState = {
  activeCameraId: CCTV_CAMERAS[0].id,
  layout: 'single',
  quadCameraIds: ['cam_living', 'cam_confession', 'cam_activity_north', 'cam_control_room'],
  nightVision: false,
  scanlines: true,
  panOffset: 0,
  tiltOffset: 0,
  zoom: 1.0,
};

const TV_CHANNELS: Array<HouseSystemsState['tvChannel']> = [
  'house_eye',
  'blueprint',
  'schedule',
  'off',
];

const STORAGE_KEY_SYSTEMS = 'pbb_house_systems_v1';

function loadSavedHouseSystems(): HouseSystemsState {
  const defaults = createInitialHouseSystems();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SYSTEMS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<HouseSystemsState>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    const mergedLights = { ...defaults.lights };
    if (parsed.lights && typeof parsed.lights === 'object') {
      for (const room of ROOMS) {
        const savedRoom = parsed.lights[room.id];
        if (
          savedRoom &&
          typeof savedRoom.on === 'boolean' &&
          typeof savedRoom.brightness === 'number' &&
          typeof savedRoom.color === 'string'
        ) {
          mergedLights[room.id] = {
            on: savedRoom.on,
            brightness: Math.max(0, Math.min(100, savedRoom.brightness)),
            color: savedRoom.color,
          };
        }
      }
    }
    return {
      ...defaults,
      masterPower: typeof parsed.masterPower === 'boolean' ? parsed.masterPower : defaults.masterPower,
      activePreset: parsed.activePreset ?? defaults.activePreset,
      daylightIntensity:
        typeof parsed.daylightIntensity === 'number'
          ? Math.max(0, Math.min(100, parsed.daylightIntensity))
          : defaults.daylightIntensity,
      lights: mergedLights,
      doorLocks:
        parsed.doorLocks && typeof parsed.doorLocks === 'object'
          ? { ...defaults.doorLocks, ...parsed.doorLocks }
          : defaults.doorLocks,
      saunaSteam: typeof parsed.saunaSteam === 'boolean' ? parsed.saunaSteam : defaults.saunaSteam,
      tvChannel:
        parsed.tvChannel && TV_CHANNELS.includes(parsed.tvChannel)
          ? parsed.tvChannel
          : defaults.tvChannel,
      treadmillOn: typeof parsed.treadmillOn === 'boolean' ? parsed.treadmillOn : defaults.treadmillOn,
      faucetRunning:
        typeof parsed.faucetRunning === 'boolean' ? parsed.faucetRunning : defaults.faucetRunning,
      confessionSpotlight:
        typeof parsed.confessionSpotlight === 'boolean'
          ? parsed.confessionSpotlight
          : defaults.confessionSpotlight,
      alarmMode: typeof parsed.alarmMode === 'boolean' ? parsed.alarmMode : defaults.alarmMode,
      ambientAudio:
        typeof parsed.ambientAudio === 'boolean' ? parsed.ambientAudio : defaults.ambientAudio,
    };
  } catch {
    return defaults;
  }
}

const STORAGE_KEY_CAMERA = 'pbb_house_camera_mode_v1';

function loadSavedCameraMode(): CameraMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CAMERA);
    if (raw === 'first_person' || raw === 'third_person') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'third_person';
}

const INITIAL_TELEMETRY: PlayerTelemetry = {
  x: ROOM_MAP.living.spawnPoint.x,
  y: 0,
  z: ROOM_MAP.living.spawnPoint.z,
  yaw: ROOM_MAP.living.spawnPoint.yaw,
  roomId: 'living',
  roomName: 'Living Area',
  floor: 1,
  inElevatorCab: false,
  elevatorMoving: false,
  crouching: false,
  posture: 'standing',
  postureLabel: null,
  cameraMode: 'third_person',
  holdingPropLabel: null,
  pointerLocked: false,
  interactPrompt: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HouseEngine | null>(null);

  const [viewMode, setViewMode] = useState<AppViewMode>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'title';
  });
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [systems, setSystems] = useState<HouseSystemsState>(loadSavedHouseSystems);
  const [chibiConfig, setChibiConfig] = useState<ChibiCharacterConfig>(loadSavedChibiConfig);
  const [cameraMode, setCameraMode] = useState<CameraMode>(loadSavedCameraMode);
  const [cctv, setCctv] = useState<CctvUiState>(INITIAL_CCTV);
  const [telemetry, setTelemetry] = useState<PlayerTelemetry>(() => ({
    ...INITIAL_TELEMETRY,
    cameraMode: loadSavedCameraMode(),
  }));
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
  }, []);

  const handleToggleRoomLight = useCallback((roomId: RoomId) => {
    setSystems((prev) => toggleRoomLight(prev, roomId));
  }, []);

  const handleSystemAction = useCallback(
    (action: 'tv' | 'sauna' | 'treadmill' | 'faucet' | 'confession' | 'elevator') => {
      if (action === 'elevator') {
        engineRef.current?.toggleElevator();
        return;
      }
      setSystems((prev) => {
        if (action === 'tv') {
          const nextIdx = (TV_CHANNELS.indexOf(prev.tvChannel) + 1) % TV_CHANNELS.length;
          const nextCh = TV_CHANNELS[nextIdx];
          showToast(`House TV switched to ${nextCh.replace('_', ' ').toUpperCase()}`);
          return { ...prev, tvChannel: nextCh };
        }
        if (action === 'sauna') {
          showToast(!prev.saunaSteam ? 'Sauna steam heater activated' : 'Sauna steam heater off');
          return { ...prev, saunaSteam: !prev.saunaSteam };
        }
        if (action === 'treadmill') {
          showToast(!prev.treadmillOn ? 'Gym treadmill started' : 'Gym treadmill stopped');
          return { ...prev, treadmillOn: !prev.treadmillOn };
        }
        if (action === 'faucet') {
          showToast(!prev.faucetRunning ? 'Kitchen faucet running' : 'Kitchen faucet closed');
          return { ...prev, faucetRunning: !prev.faucetRunning };
        }
        if (action === 'confession') {
          showToast(
            !prev.confessionSpotlight
              ? 'Confession Room spotlight engaged'
              : 'Confession Room spotlight dimmed',
          );
          return { ...prev, confessionSpotlight: !prev.confessionSpotlight };
        }
        return prev;
      });
    },
    [showToast],
  );

  const handleOpenPanel = useCallback((panel: ActivePanel, cctvCameraId?: string) => {
    if (panel === 'cctv' && cctvCameraId) {
      setCctv((prev) => ({
        ...prev,
        activeCameraId: cctvCameraId,
        layout: 'single',
        panOffset: 0,
        tiltOffset: 0,
        zoom: 1.0,
      }));
    }
    setActivePanel(panel);
  }, []);

  // Stable refs for callbacks passed once to HouseEngine
  const callbacksRef = useRef({
    onTelemetry: setTelemetry,
    onToggleRoomLight: handleToggleRoomLight,
    onOpenPanel: handleOpenPanel,
    onSystemAction: handleSystemAction,
    onToast: showToast,
  });
  callbacksRef.current = {
    onTelemetry: setTelemetry,
    onToggleRoomLight: handleToggleRoomLight,
    onOpenPanel: handleOpenPanel,
    onSystemAction: handleSystemAction,
    onToast: showToast,
  };

  // Mount Three.js engine once in isolated sibling container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new HouseEngine(
      el,
      loadSavedHouseSystems(),
      INITIAL_CCTV,
      {
        onTelemetry: (t) => callbacksRef.current.onTelemetry(t),
        onToggleRoomLight: (id) => callbacksRef.current.onToggleRoomLight(id),
        onOpenPanel: (panel, camId) => callbacksRef.current.onOpenPanel(panel, camId),
        onSystemAction: (act) => callbacksRef.current.onSystemAction(act),
        onToast: (msg) => callbacksRef.current.onToast(msg),
      },
      loadSavedChibiConfig(),
      loadSavedCameraMode(),
    );
    engineRef.current = engine;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.setViewMode('playing');
    }

    const onOfflineReady = () => {
      callbacksRef.current.onToast('PBB House cached — ready to play offline anytime');
    };
    window.addEventListener('pbb-offline-ready', onOfflineReady);

    return () => {
      window.removeEventListener('pbb-offline-ready', onOfflineReady);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Mirror state to Three.js engine and document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = viewMode;
    engineRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  useEffect(() => {
    engineRef.current?.setActivePanel(activePanel);
  }, [activePanel]);

  useEffect(() => {
    engineRef.current?.updateSystems(systems);
    try {
      window.localStorage.setItem(STORAGE_KEY_SYSTEMS, JSON.stringify(systems));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [systems]);

  useEffect(() => {
    engineRef.current?.updateCctvState(cctv);
  }, [cctv]);

  useEffect(() => {
    engineRef.current?.setChibiConfig(chibiConfig);
    saveChibiConfig(chibiConfig);
  }, [chibiConfig]);

  const handleChangeCameraMode = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setCameraMode(mode);
    try {
      window.localStorage.setItem(STORAGE_KEY_CAMERA, mode);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next: CameraMode = prev === 'third_person' ? 'first_person' : 'third_person';
      engineRef.current?.setCameraMode(next);
      try {
        window.localStorage.setItem(STORAGE_KEY_CAMERA, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  // Global keyboard shortcuts (Title start, L Control Room, C CCTV, M Blueprint, Esc/P Pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (viewMode === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          document.body.dataset.state = 'playing';
          setViewMode('playing');
        }
        return;
      }

      if (e.code === 'Escape') {
        if (activePanel !== 'none') {
          setActivePanel('none');
        } else if (viewMode === 'playing' && engineRef.current?.isSeatedOrLying()) {
          engineRef.current.standUp();
        } else if (viewMode === 'playing') {
          setViewMode('paused');
        } else if (viewMode === 'paused') {
          setViewMode('playing');
        }
        return;
      }

      if (viewMode === 'playing') {
        if (e.code === 'KeyP') {
          setActivePanel('none');
          setViewMode('paused');
        } else if (e.code === 'KeyT' && !e.repeat) {
          handleToggleCameraMode();
        } else if (e.code === 'KeyU' && !e.repeat) {
          setActivePanel((p) => (p === 'character' ? 'none' : 'character'));
        } else if (e.code === 'KeyL') {
          setActivePanel((p) => (p === 'control_room' ? 'none' : 'control_room'));
        } else if (e.code === 'KeyC') {
          setActivePanel((p) => (p === 'cctv' ? 'none' : 'cctv'));
        } else if (e.code === 'KeyM') {
          setActivePanel((p) => (p === 'blueprint' ? 'none' : 'blueprint'));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, activePanel, handleToggleCameraMode]);

  const startInLiving = () => {
    document.body.dataset.state = 'playing';
    setViewMode('playing');
    setActivePanel('none');
  };

  const handleVirtualMove = useCallback((forward: number, right: number) => {
    engineRef.current?.setVirtualMove(forward, right);
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const startInControlRoom = () => {
    document.body.dataset.state = 'playing';
    setViewMode('playing');
    setActivePanel('none');
    engineRef.current?.teleportToRoom('control_room');
    showToast('2F Control Room — use the Elevator behind you to go down to 1F Main House');
  };

  const litCount = ROOMS.filter((r) => systems.masterPower && systems.lights[r.id]?.on).length;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0b0e13]">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        data-testid="house-3d-canvas"
        className="fixed inset-0 w-full h-full"
      />

      <OfflineIndicator />

      {viewMode === 'title' && (
        <TitleOverlay
          onStart={startInLiving}
          onStartControlRoom={startInControlRoom}
          onCustomizeChibi={() => {
            document.body.dataset.state = 'playing';
            setViewMode('playing');
            setActivePanel('character');
          }}
        />
      )}

      {viewMode === 'playing' && activePanel === 'none' && (
        <HudOverlay
          telemetry={telemetry}
          systems={systems}
          toastMessage={toastMessage}
          onOpenPanel={(panel) => setActivePanel(panel)}
          onToggleCameraMode={handleToggleCameraMode}
          onToggleAudio={() =>
            setSystems((prev) => ({ ...prev, ambientAudio: !prev.ambientAudio }))
          }
          onPause={() => setViewMode('paused')}
          onInteractClick={() => engineRef.current?.triggerInteract()}
          onStandUp={() => engineRef.current?.standUp()}
          onVirtualMove={handleVirtualMove}
          onJump={handleJump}
        />
      )}

      {viewMode === 'playing' && activePanel === 'character' && (
        <CharacterStudioModal
          config={chibiConfig}
          cameraMode={cameraMode}
          onChange={setChibiConfig}
          onChangeCameraMode={handleChangeCameraMode}
          onRotatePreview={(dy) => engineRef.current?.rotateStudioPreview(dy)}
          onResetPreviewAngle={() => engineRef.current?.resetStudioPreview()}
          onClose={() => setActivePanel('none')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'control_room' && (
        <ControlRoomModal
          systems={systems}
          currentRoomId={telemetry.roomId}
          onClose={() => setActivePanel('none')}
          onApplyPreset={(preset: LightingPresetId) => {
            setSystems((prev) => applyLightingPreset(prev, preset));
            showToast(`Lighting preset: ${preset}`);
          }}
          onToggleMasterPower={() =>
            setSystems((prev) => ({ ...prev, masterPower: !prev.masterPower }))
          }
          onSetDaylight={(val) =>
            setSystems((prev) => ({ ...prev, daylightIntensity: val }))
          }
          onToggleRoomLight={handleToggleRoomLight}
          onSetRoomBrightness={(roomId, brightness) =>
            setSystems((prev) => setRoomBrightness(prev, roomId, brightness))
          }
          onSetRoomColor={(roomId, color) =>
            setSystems((prev) => ({
              ...prev,
              lights: {
                ...prev.lights,
                [roomId]: { ...prev.lights[roomId], color, on: true },
              },
            }))
          }
          onToggleDoorLock={(group: DoorLockGroup) =>
            setSystems((prev) => toggleDoorLockGroup(prev, group))
          }
          onOpenAllDoors={(open) => {
            engineRef.current?.setAllDoorsOpen(open);
            showToast(open ? 'Opened all unlocked doors' : 'Closed all doors');
          }}
          onSystemAction={handleSystemAction}
          onTeleportToRoom={(roomId) => engineRef.current?.teleportToRoom(roomId)}
          onOpenCctv={() => setActivePanel('cctv')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'cctv' && (
        <CctvConsoleOverlay
          cctv={cctv}
          systems={systems}
          onUpdateCctv={setCctv}
          onToggleRoomLight={handleToggleRoomLight}
          onTeleportToRoom={(roomId) => engineRef.current?.teleportToRoom(roomId)}
          onOpenControlRoom={() => setActivePanel('control_room')}
          onClose={() => setActivePanel('none')}
        />
      )}

      {viewMode === 'playing' && activePanel === 'blueprint' && (
        <BlueprintOverlay
          telemetry={telemetry}
          systems={systems}
          onClose={() => setActivePanel('none')}
          onTeleportToRoom={(roomId) => engineRef.current?.teleportToRoom(roomId)}
          onRideToControlRoom={() => {
            setActivePanel('none');
            engineRef.current?.rideElevatorTo('2F');
          }}
          onOpenCctvCamera={(camId) => handleOpenPanel('cctv', camId)}
          onToggleRoomLight={handleToggleRoomLight}
        />
      )}

      {viewMode === 'playing' && activePanel === 'elevator' && (
        <ElevatorPanelModal
          currentFloor={telemetry.floor === 2 ? '2F' : '1F'}
          elevatorLocked={systems.doorLocks.elevator}
          controlRoomLocked={systems.doorLocks.control_room}
          onSelectFloor={(floor) => {
            setActivePanel('none');
            engineRef.current?.rideElevatorTo(floor);
          }}
          onToggleDoors={() => engineRef.current?.toggleElevator()}
          onClose={() => setActivePanel('none')}
        />
      )}

      {viewMode === 'paused' && (
        <PauseModal
          telemetry={telemetry}
          litCount={litCount}
          totalRooms={ROOMS.length}
          onResume={() => setViewMode('playing')}
          onResetPosition={() => {
            engineRef.current?.resetPlayerPosition();
            setViewMode('playing');
          }}
          onReturnTitle={() => {
            setActivePanel('none');
            setViewMode('title');
          }}
        />
      )}
    </div>
  );
}
