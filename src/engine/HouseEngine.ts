import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HouseAudioEngine } from './audio';
import { buildHouseScene, type BuiltHouseScene } from './buildHouseScene';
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
  raycastInteractSpots,
  resolveCircleVsAabbs,
  stepPhysicsProps,
  stepPlayerPhysics,
  type PlayerBody,
} from './physics';
import {
  createProceduralTextureBank,
  paintHouseTvCanvas,
  type ProceduralTextureBank,
} from './textures';
import { ChibiCharacterRig } from './chibiCharacter';
import {
  DEFAULT_CHIBI_CONFIG,
  computeBedLyingPlacement,
  computeChaseCameraPosition,
  computeSeatPlacement,
} from './chibiConfig';
import { preloadCharacterEssentials } from './characterAssetLibrary';
import {
  canAccessControlRoomPanels,
  type GameModeId,
  type LobbyPlayerRecord,
  type LobbyStatus,
  type SabotageKind,
} from './gameModes';
import { RemotePlayersManager } from './remotePlayers';
import type { GraphicsQuality, UserSettings } from './userSettings';
import type {
  ActivePanel,
  AppViewMode,
  CameraMode,
  CctvCameraDef,
  CctvUiState,
  ChibiCharacterConfig,
  ElevatorFloor,
  HouseSystemsState,
  InteractPrompt,
  InteractSpot,
  PhysicsPropState,
  PlayerPose,
  PlayerPosture,
  PlayerTelemetry,
  RoomId,
} from './types';

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * (1 - Math.exp(-lambda * dt));
}

export type GameActionKind =
  | 'task_station'
  | 'tag_player'
  | 'rescue_player'
  | 'eliminate_player'
  | 'report_body'
  | 'meeting_bell'
  | 'sabotage_fix';

export interface EngineCallbacks {
  onTelemetry: (telemetry: PlayerTelemetry) => void;
  onToggleRoomLight: (roomId: RoomId) => void;
  onOpenPanel: (panel: ActivePanel, cctvCameraId?: string) => void;
  onSystemAction: (action: 'tv' | 'sauna' | 'treadmill' | 'faucet' | 'confession' | 'elevator') => void;
  onToast: (message: string) => void;
  onGameAction?: (kind: GameActionKind, targetId: string) => void;
}

const POOL_LIGHT_COUNT = 4;
const _scratchVec = new THREE.Vector3();
const _scratchDir = new THREE.Vector3();
const _scratchColor = new THREE.Color();
const _nightColor = new THREE.Color(0x52ff9b);
const _centerNdc = new THREE.Vector2(0, 0);
const _elevDoor1fCollider = {
  id: 'elev_door_1f',
  minX: 12.9,
  maxX: 15.1,
  minZ: 5.54,
  maxZ: 5.78,
  minY: 0,
  maxY: 2.5,
};
const _elevDoor2fCollider = {
  id: 'elev_door_2f',
  minX: 31.5,
  maxX: 33.7,
  minZ: 5.54,
  maxZ: 5.78,
  minY: 0,
  maxY: 2.5,
};

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class HouseEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private playerCamera: THREE.PerspectiveCamera;
  private cctvCameras = new Map<string, THREE.PerspectiveCamera>();
  private cctvDefs = new Map<string, CctvCameraDef>();
  private monitorTargets = new Map<string, THREE.WebGLRenderTarget>();
  private textures: ProceduralTextureBank;
  private built: BuiltHouseScene;
  private audio = new HouseAudioEngine();
  private isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private pointLightPool: THREE.PointLight[] = [];

  private player: PlayerBody;
  private chibi: ChibiCharacterRig;
  private remotePlayers = new RemotePlayersManager();
  private multiplayerMeta: {
    mode: GameModeId;
    status: LobbyStatus;
    localPlayer: LobbyPlayerRecord | null;
    sabotage: SabotageKind;
  } = {
    mode: 'free_roam',
    status: 'waiting',
    localPlayer: null,
    sabotage: 'none',
  };
  private cameraMode: CameraMode = 'third_person';
  private currentChaseDist = 2.45;
  private chibiFacingYaw = Math.PI;
  private studioOrbitYaw = 0.24;
  private yaw: number;
  private pitch = -0.04;
  private physicsProps: PhysicsPropState[];
  private heldPropId: string | null = null;
  private staticColliders = [...buildStaticWallColliders(HOUSE_WALLS), ...FURNITURE_COLLIDERS];

  private viewMode: AppViewMode = 'title';
  private activePanel: ActivePanel = 'none';
  private systems: HouseSystemsState;
  private cctvState: CctvUiState;
  private elevatorOpen = false;
  private elevatorProgress = 0;
  private elevatorRide: {
    targetFloor: ElevatorFloor;
    phase: 'closing' | 'moving' | 'opening';
    phaseStartMs: number;
    swapped: boolean;
  } | null = null;

  // Interactive posture (sit on chairs/sofas/stools/benches, lie on beds/loungers) & live appliances
  private posture: PlayerPosture = 'standing';
  private postureLabel: string | null = null;
  private activeSeatSpotId: string | null = null;
  private seatPose: {
    camX: number;
    eyeY: number;
    camZ: number;
    rigX: number;
    rigY: number;
    rigZ: number;
    pivotX: number;
    pivotY: number;
    pivotZ: number;
  } | null = null;
  private seatFacingYaw = 0;
  private savedStandPos: { x: number; z: number } | null = null;
  private washerOn = false;
  private cooktopOn = false;
  private bath1ShowerOn = false;
  private bath2ShowerOn = false;
  private bath1SinkOn = false;
  private bath2SinkOn = false;
  private dumbbellReps = 0;

  private keysHeld = new Set<string>();
  private virtualForward = 0;
  private virtualRight = 0;
  private virtualSprint = false;
  private jumpQueued = false;
  private crouchToggled = false;
  private activePose: PlayerPose = 'none';
  private poseExpiresAtMs = 0;
  private lastSprinting = false;
  private lookSensitivity = 1.0;
  private invertLookY = false;
  private baseFov = 68;
  private graphicsQuality: GraphicsQuality = 'auto';
  private pointerLocked = false;
  private dragLooking = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchLookId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;

  private raycaster = new THREE.Raycaster();
  private currentPrompt: InteractPrompt | null = null;
  private lastRaycastMs = 0;

  private lastFrameMs = performance.now();
  private elapsed = 0;
  private lastStepDistance = 0;
  private lastTelemetryTime = 0;
  private lastTelemetrySig = '';
  private lastMonitorUpdate = 0;
  private monitorCycleIdx = 0;
  private frameId = 0;
  private disposed = false;
  private resizeObserver?: ResizeObserver;

  // Performance caches: static shadow map baking, cached colliders, light assignment & adaptive DPR
  private shadowDirty = true;
  private lastShadowBakeMs = 0;
  private cachedColliderMask = -1;
  private cachedActiveColliders = [...buildStaticWallColliders(HOUSE_WALLS), ...FURNITURE_COLLIDERS];
  private doorProgressScratch: Record<string, number> = {};
  private lightCandidates: Array<{ distSq: number; pos: THREE.Vector3; color: string; power: number }> = [];
  private lastLightRefX = Number.NaN;
  private lastLightRefZ = Number.NaN;
  private lightsDirty = true;
  private maxTargetDpr = 1.5;
  private currentDpr = 1.0;
  private avgFrameMs = 16.6;
  private perfFrameCount = 0;

  constructor(
    container: HTMLElement,
    initialSystems: HouseSystemsState,
    initialCctv: CctvUiState,
    callbacks: EngineCallbacks,
    initialChibiConfig: ChibiCharacterConfig = DEFAULT_CHIBI_CONFIG,
    initialCameraMode: CameraMode = 'third_person',
  ) {
    this.container = container;
    this.systems = initialSystems;
    this.cctvState = initialCctv;
    this.callbacks = callbacks;
    this.cameraMode = initialCameraMode;
    this.currentChaseDist = initialChibiConfig.chaseDistance;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)')?.matches || navigator.maxTouchPoints > 0);
    const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.maxTargetDpr = this.isSoftwareGl
      ? 1
      : Math.min(nativeDpr, isCoarsePointer ? 1.35 : 1.5);
    this.currentDpr = this.maxTargetDpr;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = !this.isSoftwareGl;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Scene + Studio PMREM Environment Map (mandatory on every device)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x131c2b);
    this.scene.fog = new THREE.FogExp2(0x131c2b, 0.008);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Cameras (tight 65m far plane for fast frustum culling and high depth precision)
    this.playerCamera = new THREE.PerspectiveCamera(68, width / height, 0.08, 65);
    this.playerCamera.rotation.order = 'YXZ';
    this.updateCameraProjection(width, height);

    for (const def of CCTV_CAMERAS) {
      this.cctvDefs.set(def.id, def);
      const cam = new THREE.PerspectiveCamera(def.fov, width / height, 0.1, 65);
      cam.rotation.order = 'YXZ';
      cam.position.set(def.position.x, def.position.y, def.position.z);
      cam.rotation.y = def.baseYaw;
      cam.rotation.x = def.basePitch;
      this.cctvCameras.set(def.id, cam);
    }

    // Balanced Architectural Lighting Rig (1 shadow caster + Hemisphere fill + dynamic room lights)
    this.hemiLight = new THREE.HemisphereLight(0xd6e6ff, 0x483b2e, 0.46);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe4bc, 0.78);
    this.sunLight.position.set(-14, 24, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 65;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    for (let i = 0; i < POOL_LIGHT_COUNT; i++) {
      const pl = new THREE.PointLight(0xfff5e4, 0, 17, 1.5);
      pl.position.set(0, 2.8, 0);
      this.scene.add(pl);
      this.pointLightPool.push(pl);
    }

    // Build Procedural Textures & 1:1 3D House
    this.textures = createProceduralTextureBank(this.renderer);
    this.physicsProps = createInitialPhysicsProps();
    this.built = buildHouseScene(this.textures, this.physicsProps, this.isSoftwareGl);
    this.scene.add(this.built.root);

    // Create 3D Control Room live CCTV monitor RenderTargets
    const rtW = this.isSoftwareGl ? 192 : 320;
    const rtH = this.isSoftwareGl ? 108 : 180;
    for (const mon of this.built.controlMonitors) {
      const rt = new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
      mon.material.map = rt.texture;
      mon.material.needsUpdate = true;
      this.monitorTargets.set(mon.cameraId, rt);
    }

    // Spawn player in Living Area with wide unobstructed vista + customizable 3D Chibi
    void preloadCharacterEssentials();
    const spawn = ROOM_MAP.living.spawnPoint;
    this.player = createPlayerBody(spawn.x, spawn.z);
    this.yaw = spawn.yaw;
    this.chibi = new ChibiCharacterRig(initialChibiConfig, () => {
      this.shadowDirty = true;
      if (this.activePanel === 'character' && !this.disposed) {
        this.renderActiveView();
      }
    });
    this.player.eyeHeight = this.chibi.getEyeHeightMeters();
    this.chibiFacingYaw = spawn.yaw + Math.PI;
    this.chibi.root.position.set(spawn.x, 0, spawn.z);
    this.chibi.root.rotation.y = this.chibiFacingYaw;
    this.chibi.setVisible(initialCameraMode === 'third_person');
    this.scene.add(this.chibi.root);
    this.scene.add(this.remotePlayers.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.playerCamera);
    }

    this.applySystemsToScene();
    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.tick();
  }

  public syncMultiplayerState(
    players: LobbyPlayerRecord[],
    localUid: string | null,
    mode: GameModeId,
    status: LobbyStatus,
    sabotage: SabotageKind,
  ) {
    const localPlayer = localUid ? players.find((p) => p.uid === localUid) ?? null : null;
    const prevSab = this.multiplayerMeta.sabotage;
    this.multiplayerMeta = { mode, status, localPlayer, sabotage };
    this.remotePlayers.syncFromLobby(
      players,
      localUid,
      mode,
      status,
      localPlayer?.role ?? 'housemate',
    );
    this.remotePlayers.syncTaskBeacons(
      localPlayer?.assignedTaskIds ?? [],
      localPlayer?.completedTaskIds ?? [],
      mode,
      status,
    );
    if (prevSab !== sabotage) {
      this.applySystemsToScene();
    }
  }

  public setChibiConfig(config: ChibiCharacterConfig) {
    this.chibi.rebuild(config);
    if (this.posture !== 'standing' && this.activeSeatSpotId) {
      const activeSpot = this.built.interactSpots.find((s) => s.id === this.activeSeatSpotId);
      if (activeSpot?.pose) {
        if (activeSpot.kind === 'bed') {
          const bed = computeBedLyingPlacement(
            {
              id: activeSpot.id,
              minX: activeSpot.minX,
              maxX: activeSpot.maxX,
              minZ: activeSpot.minZ,
              maxZ: activeSpot.maxZ,
              pose: activeSpot.pose,
            },
            config.heightMeters,
          );
          this.seatPose = {
            camX: bed.camX,
            eyeY: bed.camEyeY,
            camZ: bed.camZ,
            rigX: bed.rigX,
            rigY: bed.rigY,
            rigZ: bed.rigZ,
            pivotX: bed.pivotX,
            pivotY: bed.pivotY,
            pivotZ: bed.pivotZ,
          };
          this.player.x = bed.rigX;
          this.player.z = bed.rigZ;
        } else {
          const seat = computeSeatPlacement(activeSpot.pose, config.heightMeters);
          this.seatPose = {
            camX: activeSpot.pose.x,
            eyeY: activeSpot.pose.eyeY,
            camZ: activeSpot.pose.z,
            rigX: seat.rigX,
            rigY: seat.rigY,
            rigZ: seat.rigZ,
            pivotX: seat.rigX,
            pivotY: activeSpot.pose.eyeY + 0.16,
            pivotZ: seat.rigZ,
          };
          this.player.x = seat.rigX;
          this.player.z = seat.rigZ;
        }
      }
    } else if (this.posture === 'standing' && !this.player.crouching) {
      this.player.eyeHeight = this.chibi.getEyeHeightMeters();
    }
    this.shadowDirty = true;
    this.syncPlayerCamera(0.016);
    if (this.activePanel === 'character') {
      this.renderActiveView();
    }
  }

  public setCameraMode(mode: CameraMode, silent = false) {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    this.currentChaseDist = this.chibi.getConfig().chaseDistance;
    if (mode === 'third_person') {
      if (this.posture !== 'standing' && this.seatPose) {
        const spot = this.activeSeatSpotId
          ? this.built.interactSpots.find((s) => s.id === this.activeSeatSpotId)
          : undefined;
        if (spot?.pose) {
          this.pickPostureChaseView(
            spot.kind === 'bed' ? 'bed' : 'seat',
            spot.pose.yaw,
            spot.pose.pitch,
          );
        }
      }
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.78, 0.58);
    } else if (this.posture !== 'standing') {
      this.yaw = this.seatFacingYaw - Math.PI;
      this.pitch = this.posture === 'lying' ? 0.14 : -0.02;
    }
    this.chibi.setVisible(mode === 'third_person');
    this.syncPlayerCamera(0.016);
    this.updateRaycastPrompt(true);
    this.emitTelemetry(true);
    if (!silent) {
      this.callbacks.onToast(
        mode === 'third_person' ? 'Camera: Chase Cam (3rd Person)' : 'Camera: POV (1st Person)',
      );
    }
  }

  public toggleCameraMode(): CameraMode {
    const next: CameraMode = this.cameraMode === 'third_person' ? 'first_person' : 'third_person';
    this.setCameraMode(next);
    return next;
  }

  public rotateStudioPreview(deltaYaw: number) {
    this.studioOrbitYaw += deltaYaw;
  }

  public resetStudioPreview() {
    this.studioOrbitYaw = 0.24;
  }

  public setViewMode(mode: AppViewMode) {
    const prev = this.viewMode;
    this.viewMode = mode;
    if (mode === 'title' && this.posture !== 'standing') {
      this.standUp(true);
    }
    if (mode !== 'playing') {
      this.keysHeld.clear();
      this.virtualForward = 0;
      this.virtualRight = 0;
      this.dragLooking = false;
      this.touchLookId = null;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else if (prev === 'title') {
      this.keysHeld.clear();
      this.virtualForward = 0;
      this.virtualRight = 0;
      this.virtualSprint = false;
      this.syncPlayerCamera();
    }
  }

  public setActivePanel(panel: ActivePanel) {
    const changed = this.activePanel !== panel;
    this.activePanel = panel;
    if (panel !== 'none') {
      this.keysHeld.clear();
      this.virtualForward = 0;
      this.virtualRight = 0;
      this.virtualSprint = false;
      this.dragLooking = false;
      this.touchLookId = null;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    if (changed && !this.disposed) {
      this.renderActiveView();
    }
  }

  public setVirtualMove(forward: number, right: number, sprinting = false) {
    this.virtualForward = THREE.MathUtils.clamp(forward, -1, 1);
    this.virtualRight = THREE.MathUtils.clamp(right, -1, 1);
    this.virtualSprint = Boolean(sprinting);
  }

  public applyUserSettings(settings: UserSettings) {
    this.lookSensitivity = THREE.MathUtils.clamp(settings.lookSensitivity, 0.4, 2.2);
    this.invertLookY = Boolean(settings.invertLookY);
    this.audio.setVolume(settings.masterVolume);

    const nextFov = THREE.MathUtils.clamp(Math.round(settings.fov), 55, 92);
    if (nextFov !== this.baseFov) {
      this.baseFov = nextFov;
      const w = Math.max(this.container.clientWidth, 1);
      const h = Math.max(this.container.clientHeight, 1);
      this.updateCameraProjection(w, h);
    }

    if (this.graphicsQuality !== settings.graphicsQuality) {
      this.graphicsQuality = settings.graphicsQuality;
      const isCoarsePointer =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)')?.matches || navigator.maxTouchPoints > 0);
      const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

      if (this.isSoftwareGl) {
        this.maxTargetDpr = 1;
        this.currentDpr = 1;
      } else if (settings.graphicsQuality === 'performance') {
        this.maxTargetDpr = Math.min(nativeDpr, 1.0);
        this.currentDpr = this.maxTargetDpr;
        this.renderer.shadowMap.enabled = false;
      } else if (settings.graphicsQuality === 'high') {
        this.maxTargetDpr = Math.min(nativeDpr, 2.0);
        this.currentDpr = this.maxTargetDpr;
        this.renderer.shadowMap.enabled = true;
        this.shadowDirty = true;
      } else {
        this.maxTargetDpr = Math.min(nativeDpr, isCoarsePointer ? 1.35 : 1.5);
        this.currentDpr = Math.min(this.currentDpr, this.maxTargetDpr);
        this.renderer.shadowMap.enabled = true;
        this.shadowDirty = true;
      }
      this.renderer.setPixelRatio(this.currentDpr);
    }

    if (!this.disposed) {
      this.renderActiveView();
    }
  }

  public triggerJump() {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') return;
    if (this.posture !== 'standing') {
      this.standUp();
      return;
    }
    if (this.activePose !== 'none') {
      this.activePose = 'none';
      this.poseExpiresAtMs = 0;
    }
    this.jumpQueued = true;
  }

  public toggleCrouch() {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') return;
    if (this.posture !== 'standing') {
      this.standUp(true);
    }
    if (this.activePose !== 'none') {
      this.activePose = 'none';
      this.poseExpiresAtMs = 0;
    }
    this.crouchToggled = !this.crouchToggled;
    this.player.crouching = this.crouchToggled;
    this.emitTelemetry(true);
  }

  public setPose(pose: PlayerPose) {
    if (this.viewMode !== 'playing') return;
    if (pose === 'none' || this.activePose === pose) {
      this.activePose = 'none';
      this.poseExpiresAtMs = 0;
      this.emitTelemetry(true);
      return;
    }
    if (this.posture !== 'standing') {
      this.standUp(true);
    }
    this.crouchToggled = false;
    this.player.crouching = false;
    this.activePose = pose;
    this.poseExpiresAtMs = pose === 'interact' ? performance.now() + 700 : 0;
    this.emitTelemetry(true);
  }

  public clearPose() {
    if (this.posture !== 'standing') {
      this.standUp(true);
    }
    this.crouchToggled = false;
    this.player.crouching = false;
    this.activePose = 'none';
    this.poseExpiresAtMs = 0;
    this.emitTelemetry(true);
  }

  public isSeatedOrLying(): boolean {
    return this.posture !== 'standing';
  }

  public standUp(silent = false) {
    if (this.posture === 'standing') return;
    const restore = this.savedStandPos;
    this.posture = 'standing';
    this.postureLabel = null;
    this.activeSeatSpotId = null;
    this.seatPose = null;
    this.savedStandPos = null;

    if (restore) {
      const resolved = resolveCircleVsAabbs(
        restore.x,
        restore.z,
        this.player.radius,
        this.getCachedActiveColliders(),
        0,
      );
      this.player.x = resolved.x;
      this.player.z = resolved.z;
    }
    this.player.y = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.grounded = true;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -0.5, 0.35);

    if (!silent) {
      this.audio.playSeatTransition(false);
    }
    this.chibi.root.position.set(this.player.x, 0, this.player.z);
    this.chibi.root.rotation.y = this.chibiFacingYaw;
    this.chibi.updateAnimation(0.05, 0, true, false, 'standing', false, this.pitch, this.elapsed);
    this.syncPlayerCamera();
    this.updateRaycastPrompt(true);
    this.emitTelemetry(true);
    if (!this.disposed) {
      this.renderActiveView();
    }
  }

  private enterPosture(spot: InteractSpot) {
    if (!spot.pose) return;
    if (this.posture === 'standing') {
      this.savedStandPos = { x: this.player.x, z: this.player.z };
    }
    this.posture = spot.kind === 'bed' ? 'lying' : 'sitting';
    this.postureLabel = spot.label;
    this.activeSeatSpotId = spot.id;
    const chH = this.chibi.getConfig().heightMeters;

    if (spot.kind === 'bed') {
      const bed = computeBedLyingPlacement(
        {
          id: spot.id,
          minX: spot.minX,
          maxX: spot.maxX,
          minZ: spot.minZ,
          maxZ: spot.maxZ,
          pose: spot.pose,
        },
        chH,
      );
      this.seatPose = {
        camX: bed.camX,
        eyeY: bed.camEyeY,
        camZ: bed.camZ,
        rigX: bed.rigX,
        rigY: bed.rigY,
        rigZ: bed.rigZ,
        pivotX: bed.pivotX,
        pivotY: bed.pivotY,
        pivotZ: bed.pivotZ,
      };
      this.player.x = bed.rigX;
      this.player.z = bed.rigZ;
      this.player.eyeHeight = bed.camEyeY;
    } else {
      const seat = computeSeatPlacement(spot.pose, chH);
      this.seatPose = {
        camX: spot.pose.x,
        eyeY: spot.pose.eyeY,
        camZ: spot.pose.z,
        rigX: seat.rigX,
        rigY: seat.rigY,
        rigZ: seat.rigZ,
        pivotX: seat.rigX,
        pivotY: spot.pose.eyeY + 0.16,
        pivotZ: seat.rigZ,
      };
      this.player.x = seat.rigX;
      this.player.z = seat.rigZ;
      this.player.eyeHeight = spot.pose.eyeY;
    }

    this.seatFacingYaw = spot.pose.yaw + Math.PI;
    this.chibiFacingYaw = this.seatFacingYaw;
    if (this.cameraMode === 'third_person') {
      this.pickPostureChaseView(
        spot.kind === 'bed' ? 'bed' : 'seat',
        spot.pose.yaw,
        spot.pose.pitch,
      );
    } else {
      this.yaw = spot.pose.yaw;
      this.pitch = spot.pose.pitch ?? -0.02;
    }
    this.crouchToggled = false;
    this.player.crouching = false;
    this.activePose = 'none';
    this.poseExpiresAtMs = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.y = 0;
    this.player.grounded = true;
    this.audio.playSeatTransition(true);
    this.callbacks.onToast(
      spot.kind === 'bed'
        ? `Lying on ${spot.label} — press Space or move to get up`
        : `Seated on ${spot.label} — press Space or move to stand up`,
    );
    this.chibi.root.position.set(this.player.x, this.seatPose.rigY, this.player.z);
    this.chibi.root.rotation.y = this.chibiFacingYaw;
    this.chibi.updateAnimation(0.05, 0, true, false, this.posture, false, this.pitch, this.elapsed, 'none');
    this.syncPlayerCamera(0.016);
    this.updateRaycastPrompt(true);
    this.emitTelemetry(true);
    if (!this.disposed) {
      this.renderActiveView();
    }
  }

  private pickPostureChaseView(kind: 'bed' | 'seat', poseYaw: number, defaultPitch = -0.02) {
    if (!this.seatPose) return;
    const colliders = this.getCachedActiveColliders();
    const room = getRoomAtPosition(this.seatPose.pivotX, this.seatPose.pivotZ);
    const ceilY = room.ceilingHeight ?? 3.4;
    const probeDist =
      kind === 'bed'
        ? Math.min(2.15, this.chibi.getConfig().chaseDistance)
        : this.chibi.getConfig().chaseDistance;

    const testView = (testYaw: number, testPitch: number): number => {
      const clampedP = THREE.MathUtils.clamp(testPitch, -0.78, 0.58);
      const cosP = Math.cos(clampedP);
      let bx = Math.sin(testYaw) * cosP;
      let by = -Math.sin(clampedP) + 0.1;
      let bz = Math.cos(testYaw) * cosP;
      const len = Math.hypot(bx, by, bz) || 1;
      bx /= len;
      by /= len;
      bz /= len;
      return computeChaseCameraPosition(
        this.seatPose!.pivotX,
        this.seatPose!.pivotY,
        this.seatPose!.pivotZ,
        bx,
        by,
        bz,
        probeDist,
        colliders,
        ceilY,
        0.24,
      ).distance;
    };

    if (kind === 'bed') {
      const bedPitch = -0.3;
      const candidates = [
        poseYaw + 2.1,
        poseYaw - 2.1,
        poseYaw + 1.55,
        poseYaw - 1.55,
        poseYaw + 2.55,
        poseYaw - 2.55,
      ];
      let bestYaw = candidates[0];
      let bestDist = -1;
      for (const cyaw of candidates) {
        const d = testView(cyaw, bedPitch);
        if (d > bestDist + 0.05) {
          bestDist = d;
          bestYaw = cyaw;
        }
      }
      this.yaw = bestYaw;
      this.pitch = bedPitch;
      this.currentChaseDist = Math.max(0.95, bestDist);
      return;
    }

    const straightDist = testView(poseYaw, defaultPitch);
    if (straightDist >= 1.35) {
      this.yaw = poseYaw;
      this.pitch = THREE.MathUtils.clamp(defaultPitch, -0.78, 0.58);
      this.currentChaseDist = straightDist;
      return;
    }

    const seatPitch = -0.14;
    let bestYaw = poseYaw + 0.9;
    let bestDist = -1;
    for (const cyaw of [poseYaw + 0.9, poseYaw - 0.9, poseYaw + 1.85, poseYaw - 1.85]) {
      const d = testView(cyaw, seatPitch);
      if (d > bestDist + 0.05) {
        bestDist = d;
        bestYaw = cyaw;
      }
    }
    this.yaw = bestYaw;
    this.pitch = seatPitch;
    this.currentChaseDist = Math.max(0.85, bestDist);
  }

  private handleApplianceAction(spot: InteractSpot) {
    const action = spot.applianceAction;
    if (!action) return;
    switch (action) {
      case 'washer':
        this.washerOn = !this.washerOn;
        this.audio.playApplianceChime(this.washerOn);
        this.callbacks.onToast(
          this.washerOn
            ? 'Washing machine spin cycle started'
            : 'Washing machine stopped',
        );
        break;
      case 'cooktop':
        this.cooktopOn = !this.cooktopOn;
        this.built.cooktopGlow.visible = this.cooktopOn;
        this.audio.playApplianceChime(this.cooktopOn);
        this.callbacks.onToast(
          this.cooktopOn
            ? 'Induction cooktop burners heated on'
            : 'Induction cooktop turned off',
        );
        break;
      case 'fridge':
        this.audio.playApplianceChime(true);
        this.callbacks.onToast('Beverage fridge chilled at 3°C — stocked with cold drinks');
        break;
      case 'pantry':
        this.audio.playSwitchClick(true);
        this.callbacks.onToast('Weekly housemates pantry & snacks fully stocked');
        break;
      case 'toilet_bath1':
        this.audio.playToiletFlush();
        this.callbacks.onToast('Bath 1 toilet flushed');
        break;
      case 'toilet_bath2':
        this.audio.playToiletFlush();
        this.callbacks.onToast('Bath 2 toilet flushed');
        break;
      case 'shower_bath1':
        this.bath1ShowerOn = !this.bath1ShowerOn;
        this.built.bath1ShowerStream.visible = this.bath1ShowerOn;
        this.audio.playWaterToggle(this.bath1ShowerOn);
        this.callbacks.onToast(
          this.bath1ShowerOn ? 'Bath 1 rain shower running' : 'Bath 1 rain shower turned off',
        );
        break;
      case 'shower_bath2':
        this.bath2ShowerOn = !this.bath2ShowerOn;
        this.built.bath2ShowerStream.visible = this.bath2ShowerOn;
        this.audio.playWaterToggle(this.bath2ShowerOn);
        this.callbacks.onToast(
          this.bath2ShowerOn ? 'Bath 2 rain shower running' : 'Bath 2 rain shower turned off',
        );
        break;
      case 'sink_bath1':
        this.bath1SinkOn = !this.bath1SinkOn;
        this.built.bath1SinkStream.visible = this.bath1SinkOn;
        this.audio.playWaterToggle(this.bath1SinkOn);
        this.callbacks.onToast(
          this.bath1SinkOn ? 'Bath 1 vanity faucet running' : 'Bath 1 vanity faucet closed',
        );
        break;
      case 'sink_bath2':
        this.bath2SinkOn = !this.bath2SinkOn;
        this.built.bath2SinkStream.visible = this.bath2SinkOn;
        this.audio.playWaterToggle(this.bath2SinkOn);
        this.callbacks.onToast(
          this.bath2SinkOn ? 'Bath 2 vanity faucet running' : 'Bath 2 vanity faucet closed',
        );
        break;
      case 'sink_corridor':
        this.audio.playWaterToggle(true);
        this.callbacks.onToast('Bath hall wash basin tap rinsed');
        break;
      case 'dumbbells':
        this.dumbbellReps += 1;
        this.audio.playImpact(3.4);
        this.callbacks.onToast(`Gym dumbbells lifted — Set #${this.dumbbellReps} complete!`);
        break;
      case 'storage_supplies':
        this.audio.playSwitchClick(true);
        this.callbacks.onToast('Storage supplies checked — weekly task crates & linens ready');
        break;
      case 'storage_shutter':
        this.audio.playDoorSound(false, true);
        this.callbacks.onToast('Delivery shutter sealed — opened by Kuya during weekly tasks');
        break;
      case 'mirror':
        this.audio.playSwitchClick(true);
        this.callbacks.onToast('One-way studio mirror — broadcast cameras positioned behind glass');
        break;
      case 'coffee_table':
        this.audio.playSwitchClick(true);
        this.callbacks.onToast('Living Area center table — housemates gathering spot');
        break;
      case 'vanity':
        this.audio.playSwitchClick(true);
        this.callbacks.onToast("Girls' Hollywood vanity bulbs glowing warm");
        break;
      case 'wardrobe':
        this.audio.playSwitchClick(true);
        this.callbacks.onToast("Boys' wardrobe & backlit green mirror checked");
        break;
      case 'pbb_stage':
        this.audio.playApplianceChime(true);
        this.callbacks.onToast('Activity Area Task Stage — ready for weekly challenge');
        break;
    }
  }

  public updateSystems(systems: HouseSystemsState) {
    const prevTv = this.systems.tvChannel;
    this.systems = systems;
    if (prevTv !== systems.tvChannel) {
      paintHouseTvCanvas(this.textures.tvCanvas, systems.tvChannel);
      this.textures.tvTexture.needsUpdate = true;
    }
    this.audio.setMuted(!systems.ambientAudio);
    this.applySystemsToScene();
  }

  public updateCctvState(cctv: CctvUiState) {
    if (cctv.activeCameraId !== this.cctvState.activeCameraId || cctv.layout !== this.cctvState.layout) {
      this.audio.playCctvSwitch();
    }
    this.cctvState = cctv;
    if (this.activePanel === 'cctv' && !this.disposed) {
      this.renderActiveView();
    }
  }

  public toggleElevator() {
    if (this.elevatorRide) return;
    if (this.systems.doorLocks.elevator) {
      this.audio.playDoorSound(false, true);
      this.callbacks.onToast('Elevator doors are locked from the Control Room.');
      return;
    }
    this.elevatorOpen = !this.elevatorOpen;
    this.audio.playElevatorChime();
    this.callbacks.onToast(
      this.elevatorOpen
        ? 'Elevator doors opening — step inside to choose 1F or 2F Control Room'
        : 'Elevator doors closing',
    );
  }

  public rideElevatorTo(targetFloor: ElevatorFloor) {
    if (this.elevatorRide) return;
    if (this.systems.doorLocks.elevator) {
      this.audio.playDoorSound(false, true);
      this.callbacks.onToast('Elevator is locked from the Control Room.');
      return;
    }
    if (targetFloor === '2F' && this.systems.doorLocks.control_room) {
      this.audio.playDoorSound(false, true);
      this.callbacks.onToast('2F Control Room access is locked.');
      return;
    }

    if (this.posture !== 'standing') {
      this.standUp(true);
    }

    const currentFloor: ElevatorFloor = this.player.x > 22 ? '2F' : '1F';
    if (currentFloor === targetFloor) {
      this.elevatorOpen = true;
      this.audio.playElevatorChime();
      this.callbacks.onToast(
        `Already on ${targetFloor === '2F' ? '2F · Control Room' : '1F · Main House'} — opening doors`,
      );
      return;
    }

    // If triggered from outside the cab, step smoothly inside the current floor's cab first
    if (!isInsideElevatorCab(this.player.x, this.player.z)) {
      this.player.x = currentFloor === '2F' ? 32.6 : 14.0;
      this.player.y = 0;
      this.player.z = 4.25;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.vz = 0;
      this.yaw = Math.PI;
      this.pitch = -0.04;
    }

    this.elevatorOpen = false;
    this.audio.playDoorSound(false, false);
    this.elevatorRide = {
      targetFloor,
      phase: this.elevatorProgress < 0.05 ? 'moving' : 'closing',
      phaseStartMs: performance.now(),
      swapped: false,
    };
    if (this.elevatorRide.phase === 'moving') {
      this.audio.playElevatorRide(1.15);
    }
    this.callbacks.onToast(
      `Elevator departing for ${targetFloor === '2F' ? '2F · Control Room' : '1F · Main House'}...`,
    );
    this.emitTelemetry(true);
  }

  public teleportToRoom(roomId: RoomId) {
    const room = ROOM_MAP[roomId];
    if (!room) return;
    if (this.posture !== 'standing') {
      this.standUp(true);
    }
    this.player.x = room.spawnPoint.x;
    this.player.y = 0;
    this.player.z = room.spawnPoint.z;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.yaw = room.spawnPoint.yaw;
    this.chibiFacingYaw = room.spawnPoint.yaw + Math.PI;
    this.pitch = -0.05;
    this.chibi.root.position.set(this.player.x, 0, this.player.z);
    this.chibi.root.rotation.y = this.chibiFacingYaw;
    this.syncPlayerCamera(0.016);
    this.lightsDirty = true;
    this.updateRaycastPrompt(true);
    this.emitTelemetry(true);
  }

  public resetPlayerPosition() {
    this.teleportToRoom('living');
  }

  public triggerKuyaStrikeFeedback(resetToLiving = true) {
    this.audio.playDoorSound(false, true);
    if (resetToLiving) {
      this.teleportToRoom('living');
    }
  }

  public playActionCue(positive = true) {
    this.audio.playApplianceChime(positive);
  }

  public setAllDoorsOpen(open: boolean) {
    this.built.doors.forEach((door) => {
      if (!open || !this.systems.doorLocks[door.def.lockGroup]) {
        door.targetOpen = open ? 1 : 0;
      }
    });
    this.audio.playDoorSound(open, false);
  }

  public triggerInteract() {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') return;

    // If holding a physics prop, pressing E drops it softly
    if (this.heldPropId) {
      this.releaseHeldProp(1.2);
      return;
    }

    const prompt = this.currentPrompt;
    if (!prompt) {
      if (this.posture !== 'standing') {
        this.standUp();
        return;
      }
      // Allow pressing E / Use anywhere inside the 1F or 2F elevator cab to open the Floor Selector
      if (isInsideElevatorCab(this.player.x, this.player.z) && !this.elevatorRide) {
        this.audio.playSwitchClick(true);
        this.callbacks.onOpenPanel('elevator');
      }
      return;
    }

    if (prompt.kind === 'seat' || prompt.kind === 'bed') {
      const spot = this.built.interactSpots.find((s) => s.id === prompt.targetId);
      if (spot) this.enterPosture(spot);
    } else if (prompt.kind === 'appliance') {
      const spot = this.built.interactSpots.find((s) => s.id === prompt.targetId);
      if (spot) this.handleApplianceAction(spot);
    } else if (prompt.kind === 'door') {
      const door = this.built.doors.get(prompt.targetId);
      if (!door) return;
      const lockedBySabotage =
        this.multiplayerMeta.sabotage === 'lockdown' &&
        door.def.lockGroup !== 'elevator' &&
        door.def.lockGroup !== 'control_room';
      const locked = this.systems.doorLocks[door.def.lockGroup] || lockedBySabotage;
      if (locked && door.targetOpen === 0) {
        this.audio.playDoorSound(false, true);
        this.callbacks.onToast(
          lockedBySabotage
            ? `${door.def.label} sealed by Sabotage Lockdown — override in 2F Control Room!`
            : `${door.def.label} is locked by Control Room.`,
        );
        return;
      }
      door.targetOpen = door.targetOpen > 0.5 ? 0 : 1;
      this.audio.playDoorSound(door.targetOpen > 0.5, false);
    } else if (prompt.kind === 'light_switch') {
      const roomId = prompt.targetId as RoomId;
      const nextOn = !this.systems.lights[roomId].on;
      this.audio.playSwitchClick(nextOn);
      this.callbacks.onToggleRoomLight(roomId);
    } else if (prompt.kind === 'control_desk') {
      const room = getRoomAtPosition(this.player.x, this.player.z);
      if (!canAccessControlRoomPanels(room.id, this.player.x, this.player.z)) {
        this.callbacks.onToast('Camera & Control access is restricted to the 2F Control Room!');
        return;
      }
      this.audio.playSwitchClick(true);
      this.callbacks.onOpenPanel('control_room');
    } else if (prompt.kind === 'cctv_desk') {
      const room = getRoomAtPosition(this.player.x, this.player.z);
      if (!canAccessControlRoomPanels(room.id, this.player.x, this.player.z)) {
        this.callbacks.onToast('CCTV Cameras can only be accessed inside the 2F Control Room!');
        return;
      }
      this.audio.playCctvSwitch();
      const camId = prompt.targetId.startsWith('cam_') ? prompt.targetId : undefined;
      this.callbacks.onOpenPanel('cctv', camId);
    } else if (
      prompt.kind === 'task_station' ||
      prompt.kind === 'tag_player' ||
      prompt.kind === 'rescue_player' ||
      prompt.kind === 'eliminate_player' ||
      prompt.kind === 'report_body' ||
      prompt.kind === 'meeting_bell' ||
      prompt.kind === 'sabotage_fix'
    ) {
      this.audio.playApplianceChime(true);
      this.callbacks.onGameAction?.(prompt.kind, prompt.targetId);
    } else if (prompt.kind === 'physics_prop') {
      const prop = this.physicsProps.find((p) => p.id === prompt.targetId);
      if (prop) {
        prop.held = true;
        prop.vx = 0;
        prop.vy = 0;
        prop.vz = 0;
        this.heldPropId = prop.id;
        this.audio.playSwitchClick(true);
      }
    } else if (prompt.kind === 'system') {
      if (prompt.targetId === 'elevator_panel') {
        this.audio.playSwitchClick(true);
        this.callbacks.onOpenPanel('elevator');
      } else if (prompt.targetId === 'elevator') {
        if (isInsideElevatorCab(this.player.x, this.player.z) || (this.elevatorOpen && this.elevatorProgress > 0.35)) {
          this.audio.playSwitchClick(true);
          this.callbacks.onOpenPanel('elevator');
        } else {
          this.toggleElevator();
        }
      } else {
        this.audio.playSwitchClick(true);
        this.callbacks.onSystemAction(
          prompt.targetId as 'tv' | 'sauna' | 'treadmill' | 'faucet' | 'confession',
        );
      }
    }
  }

  public throwHeldProp() {
    if (!this.heldPropId) return;
    this.releaseHeldProp(8.8);
  }

  private releaseHeldProp(throwSpeed: number) {
    const prop = this.physicsProps.find((p) => p.id === this.heldPropId);
    this.heldPropId = null;
    if (!prop) return;
    prop.held = false;
    this.playerCamera.getWorldDirection(_scratchDir);
    prop.vx = _scratchDir.x * throwSpeed + this.player.vx * 0.4;
    prop.vy = Math.max(1.2, _scratchDir.y * throwSpeed + 1.8);
    prop.vz = _scratchDir.z * throwSpeed + this.player.vz * 0.4;
    this.audio.playImpact(throwSpeed * 0.55);
  }

  private applySystemsToScene() {
    const sys = this.systems;
    const sabotagedLightsOut = this.multiplayerMeta.sabotage === 'lights_out';
    const dayScale = sabotagedLightsOut ? 0.06 : sys.masterPower ? sys.daylightIntensity / 100 : 0.08;

    this.sunLight.intensity = 0.12 + dayScale * 0.76;
    this.hemiLight.intensity = 0.14 + dayScale * 0.42;

    // Sky / exterior atmosphere color based on daylight level
    if (sys.alarmMode || this.multiplayerMeta.sabotage === 'lockdown') {
      this.scene.background = new THREE.Color(0x1d0b0e);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x1d0b0e);
    } else if (dayScale > 0.65) {
      this.scene.background = new THREE.Color(0x88b4dc);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x88b4dc);
    } else if (dayScale > 0.3) {
      this.scene.background = new THREE.Color(0x28354d);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x28354d);
    } else {
      this.scene.background = new THREE.Color(0x0b101a);
      (this.scene.fog as THREE.FogExp2).color.setHex(0x0b101a);
    }

    // Update every room's ceiling fixture emissives & wall switch LEDs
    for (const room of ROOMS) {
      const node = this.built.roomLights.get(room.id);
      if (!node) continue;
      const cfg = sys.lights[room.id];
      const active = !sabotagedLightsOut && sys.masterPower && cfg.on && cfg.brightness > 0;
      const power = active ? cfg.brightness / 100 : 0;

      node.fixtureMat.emissive.set(cfg.color);
      node.fixtureMat.emissiveIntensity = active ? 0.5 + power * 1.9 : 0.02;
      node.fixtureMat.color.set(active ? 0xffffff : 0x3a424d);

      if (node.switchLed) {
        const mat = node.switchLed.material as THREE.MeshStandardMaterial;
        mat.color.setHex(active ? 0x38bdf8 : 0x475569);
        mat.emissive.setHex(active ? 0x38bdf8 : 0x0f172a);
        mat.emissiveIntensity = active ? 1.4 : 0.1;
      }
    }

    // Update Door Lock LEDs & close non-elevator doors during Sabotage Lockdown
    const lockdownSabotage = this.multiplayerMeta.sabotage === 'lockdown';
    this.built.doors.forEach((door) => {
      const lockedBySab =
        lockdownSabotage &&
        door.def.lockGroup !== 'elevator' &&
        door.def.lockGroup !== 'control_room';
      if (lockedBySab) {
        door.targetOpen = 0;
      }
      const locked = sys.doorLocks[door.def.lockGroup] || lockedBySab;
      const mat = door.lockLed.material as THREE.MeshStandardMaterial;
      mat.color.setHex(locked ? 0xef4444 : 0x22c55e);
      mat.emissive.setHex(locked ? 0xef4444 : 0x22c55e);
    });

    // Update House Systems Visuals
    this.built.saunaSteamGroup.visible = sys.saunaSteam;
    this.built.saunaEmberMat.emissiveIntensity = sys.saunaSteam ? 2.1 : 0.15;
    this.built.faucetStream.visible = sys.faucetRunning;
    this.built.confessionRingMat.emissiveIntensity =
      sys.masterPower && sys.confessionSpotlight ? 2.4 : 0.12;
    this.built.tvMaterial.emissiveIntensity =
      sys.masterPower && sys.tvChannel !== 'off' ? 0.85 : 0.0;
    this.lightsDirty = true;
  }

  /**
   * Dynamically assign our 4 real-time PointLights to the 4 nearest lit rooms
   * relative to whichever camera is currently rendering, using a pre-allocated buffer
   * and movement threshold to avoid per-frame allocations and redundant sorts.
   */
  private updateDynamicRoomLights(referencePos: THREE.Vector3, force = false) {
    if (
      !force &&
      !this.lightsDirty &&
      Math.abs(referencePos.x - this.lastLightRefX) < 0.22 &&
      Math.abs(referencePos.z - this.lastLightRefZ) < 0.22
    ) {
      return;
    }
    this.lastLightRefX = referencePos.x;
    this.lastLightRefZ = referencePos.z;
    this.lightsDirty = false;

    const candidates = this.lightCandidates;
    candidates.length = 0;
    const sys = this.systems;
    const sabotagedLightsOut = this.multiplayerMeta.sabotage === 'lights_out';

    for (let i = 0; i < ROOMS.length; i++) {
      const room = ROOMS[i];
      const cfg = sys.lights[room.id];
      const node = this.built.roomLights.get(room.id);
      if (!node || sabotagedLightsOut || !sys.masterPower || !cfg.on || cfg.brightness <= 0) continue;
      const power = cfg.brightness / 100;
      const distSq = node.center.distanceToSquared(referencePos);
      candidates.push({ distSq, pos: node.center, color: cfg.color, power });
    }

    candidates.sort((a, b) => a.distSq - b.distSq);

    for (let i = 0; i < this.pointLightPool.length; i++) {
      const light = this.pointLightPool[i];
      const c = candidates[i];
      if (c) {
        light.position.copy(c.pos);
        light.color.set(c.color);
        light.intensity = 6.6 * c.power;
        light.distance = 18.0;
      } else {
        light.intensity = 0;
      }
    }
  }

  private syncPlayerCamera(dt = 0.016) {
    const speed = Math.hypot(this.player.vx, this.player.vz);
    const bobAmp =
      this.cameraMode === 'first_person' && this.player.grounded && speed > 0.4 ? 0.032 : 0;
    const bobY = Math.sin(this.player.walkDistance * 2.9) * bobAmp;
    const elevVibY =
      this.elevatorRide?.phase === 'moving'
        ? Math.sin((performance.now() - this.elevatorRide.phaseStartMs) * 0.032) * 0.008
        : 0;

    if (this.cameraMode === 'first_person') {
      const camAnchorX =
        this.posture !== 'standing' && this.seatPose ? this.seatPose.camX : this.player.x;
      const camAnchorY =
        this.posture !== 'standing' && this.seatPose
          ? this.seatPose.eyeY
          : this.player.y + this.player.eyeHeight + bobY + elevVibY;
      const camAnchorZ =
        this.posture !== 'standing' && this.seatPose ? this.seatPose.camZ : this.player.z;
      this.playerCamera.position.set(camAnchorX, camAnchorY, camAnchorZ);
      this.playerCamera.rotation.y = this.yaw;
      this.playerCamera.rotation.x = this.pitch;
      this.playerCamera.rotation.z = 0;
      return;
    }

    // Third-person Chase Cam with real wall/door/ceiling spring-arm collision
    const clampedPitch = THREE.MathUtils.clamp(this.pitch, -0.78, 0.58);
    const cosP = Math.cos(clampedPitch);
    const fwdX = -Math.sin(this.yaw) * cosP;
    const fwdY = Math.sin(clampedPitch);
    const fwdZ = -Math.cos(this.yaw) * cosP;

    // Back-and-slightly-upward spring arm direction
    let bx = -fwdX;
    let by = -fwdY + 0.1;
    let bz = -fwdZ;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen;
    by /= bLen;
    bz /= bLen;

    const chibiHeight = this.chibi.getConfig().heightMeters;
    const pivotX =
      this.posture !== 'standing' && this.seatPose ? this.seatPose.pivotX : this.player.x;
    const pivotY =
      this.posture !== 'standing' && this.seatPose
        ? this.seatPose.pivotY
        : this.player.y + (this.player.crouching ? chibiHeight * 0.64 : chibiHeight * 0.78) + 0.08;
    const pivotZ =
      this.posture !== 'standing' && this.seatPose ? this.seatPose.pivotZ : this.player.z;

    const room = getRoomAtPosition(pivotX, pivotZ);
    const ceilY = room.ceilingHeight ?? 3.4;
    const desiredDist =
      this.posture === 'lying'
        ? Math.min(2.2, this.chibi.getConfig().chaseDistance)
        : this.chibi.getConfig().chaseDistance;
    const hit = computeChaseCameraPosition(
      pivotX,
      pivotY,
      pivotZ,
      bx,
      by,
      bz,
      desiredDist,
      this.getCachedActiveColliders(),
      ceilY,
      0.24,
    );

    // Snap quickly inward when backing into a wall; ease smoothly outward when open space returns
    const dampLambda = hit.distance < this.currentChaseDist ? 28 : 9;
    this.currentChaseDist = THREE.MathUtils.damp(this.currentChaseDist, hit.distance, dampLambda, dt);

    const camX = pivotX + bx * this.currentChaseDist;
    const camY = Math.max(0.3, Math.min(ceilY - 0.18, pivotY + by * this.currentChaseDist)) + elevVibY;
    const camZ = pivotZ + bz * this.currentChaseDist;

    this.playerCamera.position.set(camX, camY, camZ);
    this.playerCamera.rotation.y = this.yaw;
    this.playerCamera.rotation.x = clampedPitch;
    this.playerCamera.rotation.z = 0;
  }

  private updateRaycastPrompt(force = false) {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') {
      this.currentPrompt = null;
      return;
    }
    const now = performance.now();
    if (!force && now - this.lastRaycastMs < 55) return;
    this.lastRaycastMs = now;

    const maxReach = this.cameraMode === 'third_person' ? 3.4 + this.currentChaseDist : 3.4;
    this.raycaster.setFromCamera(_centerNdc, this.playerCamera);
    this.raycaster.far = maxReach;
    const hits = this.raycaster.intersectObjects(this.built.interactables, false);

    let bestPrompt: InteractPrompt | null = null;
    let bestDist = maxReach;

    if (hits.length > 0) {
      const hitObj = hits[0].object;
      const prompt = hitObj.userData.interactable as InteractPrompt | undefined;
      if (prompt) {
        bestPrompt = prompt;
        bestDist = hits[0].distance;
      }
    }

    // Zero-overhead spatial raycast against all chairs, sofas, beds, stools, toilets, showers & appliances
    this.playerCamera.getWorldDirection(_scratchDir);
    const camPos = this.playerCamera.position;
    const spotHit = raycastInteractSpots(
      camPos.x,
      camPos.y,
      camPos.z,
      _scratchDir.x,
      _scratchDir.y,
      _scratchDir.z,
      this.built.interactSpots,
      bestDist,
    );
    if (spotHit && spotHit.spot.id !== this.activeSeatSpotId) {
      bestPrompt = {
        id: `spot_${spotHit.spot.id}`,
        label: spotHit.spot.label,
        actionHint: spotHit.spot.actionHint,
        kind: spotHit.spot.kind,
        targetId: spotHit.spot.id,
      };
    }

    // Multiplayer / Game Mode proximity actions (Tag, Eliminate, Report, Tasks, Meeting Bell, Sabotage Fix)
    const currentRoom = getRoomAtPosition(this.player.x, this.player.z);
    const gamePrompt = this.remotePlayers.findProximityPrompt(
      this.player.x,
      this.player.z,
      currentRoom.id,
      this.multiplayerMeta.localPlayer,
      this.multiplayerMeta.sabotage,
    );
    if (gamePrompt) {
      bestPrompt = gamePrompt;
    }

    this.currentPrompt = bestPrompt;
  }

  private emitTelemetry(force = false) {
    const now = performance.now();
    if (!force && now - this.lastTelemetryTime < 90) return;
    const room = getRoomAtPosition(this.player.x, this.player.z);
    const heldProp = this.heldPropId
      ? this.physicsProps.find((p) => p.id === this.heldPropId)?.label ?? null
      : null;
    const inCab = isInsideElevatorCab(this.player.x, this.player.z) !== null;
    const moving = this.elevatorRide !== null;
    const promptId = this.currentPrompt?.id ?? '';

    // Quantized signature includes vertical jump height, grounded, sprinting & activePose so multiplayer sees every action immediately
    const sig = `${Math.round(this.player.x * 20)}|${Math.round(this.player.y * 20)}|${Math.round(this.player.z * 20)}|${Math.round(this.yaw * 25)}|${room.id}|${inCab ? 1 : 0}|${moving ? 1 : 0}|${this.player.grounded ? 1 : 0}|${this.lastSprinting ? 1 : 0}|${this.player.crouching ? 1 : 0}|${this.posture}|${this.activePose}|${this.cameraMode}|${heldProp ?? ''}|${this.pointerLocked ? 1 : 0}|${promptId}`;
    if (!force && sig === this.lastTelemetrySig) return;
    this.lastTelemetrySig = sig;
    this.lastTelemetryTime = now;

    this.callbacks.onTelemetry({
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yaw: this.yaw,
      roomId: room.id,
      roomName: room.name,
      floor: room.floor ?? 1,
      inElevatorCab: inCab,
      elevatorMoving: moving,
      grounded: this.player.grounded,
      sprinting: this.lastSprinting,
      crouching: this.player.crouching,
      posture: this.posture,
      postureLabel: this.postureLabel,
      pose: this.activePose,
      cameraMode: this.cameraMode,
      holdingPropLabel: heldProp,
      pointerLocked: this.pointerLocked,
      interactPrompt: this.currentPrompt,
    });
  }

  private updateAnimations(dt: number, doorDt = dt) {
    // 1. Smooth Door Springs
    this.built.doors.forEach((door) => {
      door.openProgress = THREE.MathUtils.damp(door.openProgress, door.targetOpen, 7.5, doorDt);
      if (door.def.kind === 'sliding_double' && door.secondaryLeaf) {
        const halfW = door.def.width * 0.5 - 0.03;
        const slide = door.openProgress * (halfW * 0.88);
        door.pivot.position.x = halfW * 0.5 + 0.02 - slide;
        door.secondaryLeaf.position.x = door.def.width - halfW * 0.5 - 0.02 + slide;
      } else {
        const swing = (door.def.swingDir ?? 1) * Math.PI * 0.48 * door.openProgress;
        door.pivot.rotation.y = swing;
      }
    });

    // 2. Elevator Sliding Doors (1F & 2F twin assemblies) + Wall-Clock Multi-Floor Ride State Machine
    if (this.elevatorRide) {
      const nowMs = performance.now();
      const phaseSec = (nowMs - this.elevatorRide.phaseStartMs) / 1000;
      if (this.elevatorRide.phase === 'closing') {
        this.elevatorOpen = false;
        if (this.elevatorProgress < 0.05 || phaseSec >= 0.55) {
          this.elevatorProgress = 0;
          this.elevatorRide.phase = 'moving';
          this.elevatorRide.phaseStartMs = nowMs;
          this.audio.playElevatorRide(1.15);
        }
      } else if (this.elevatorRide.phase === 'moving') {
        if (!this.elevatorRide.swapped && phaseSec >= 0.52) {
          const shiftX =
            this.elevatorRide.targetFloor === '2F'
              ? ELEVATOR_FLOOR_OFFSET_X
              : -ELEVATOR_FLOOR_OFFSET_X;
          this.player.x += shiftX;
          // Face the sliding elevator doors so the destination floor reveals directly ahead
          this.yaw = Math.PI;
          this.pitch = -0.04;
          this.elevatorRide.swapped = true;
          this.syncPlayerCamera();
          this.emitTelemetry(true);
        }
        if (phaseSec >= 1.12) {
          this.elevatorRide.phase = 'opening';
          this.elevatorRide.phaseStartMs = nowMs;
          this.elevatorOpen = true;
          this.audio.playElevatorChime();
          this.callbacks.onToast(
            `Arrived at ${this.elevatorRide.targetFloor === '2F' ? '2F · Control Room' : '1F · Main House'}`,
          );
          this.emitTelemetry(true);
        }
      } else if (this.elevatorRide.phase === 'opening') {
        if (this.elevatorProgress > 0.85 || phaseSec >= 0.65) {
          this.elevatorProgress = 1;
          this.elevatorRide = null;
          this.emitTelemetry(true);
        }
      }
    }

    this.elevatorProgress = THREE.MathUtils.damp(
      this.elevatorProgress,
      this.elevatorOpen ? 1 : 0,
      8.0,
      doorDt,
    );
    this.built.elevatorLeftDoor.position.x = 13.48 - this.elevatorProgress * 0.86;
    this.built.elevatorRightDoor.position.x = 14.52 + this.elevatorProgress * 0.86;
    this.built.elevator2fLeftDoor.position.x = 32.08 - this.elevatorProgress * 0.86;
    this.built.elevator2fRightDoor.position.x = 33.12 + this.elevatorProgress * 0.86;

    // 3. Sauna Steam Rising Puffs
    if (this.systems.saunaSteam) {
      this.built.saunaSteamGroup.children.forEach((child) => {
        const phase = (child.userData.phase as number) ?? 0;
        const t = (this.elapsed * 0.55 + phase) % 1.8;
        child.position.y = t;
        const s = 0.6 + t * 0.85;
        child.scale.setScalar(s);
      });
    }

    // 4. Gym Treadmill Belt subtle motion + Laundry Washer Spin + Shower Water Shimmer
    if (this.systems.treadmillOn) {
      const pulse = 0.07 + Math.sin(this.elapsed * 18) * 0.02;
      (this.built.treadmillBelt.material as THREE.MeshStandardMaterial).color.setRGB(
        pulse,
        pulse + 0.01,
        pulse + 0.02,
      );
    }
    if (this.washerOn) {
      this.built.washerDrum.rotation.z -= dt * 7.5;
    }
    if (this.bath1ShowerOn) {
      this.built.bath1ShowerStream.rotation.y += dt * 4.5;
    }
    if (this.bath2ShowerOn) {
      this.built.bath2ShowerStream.rotation.y += dt * 4.5;
    }

    // 5. Lockdown Alarm Beacons (Control Room alarm OR Impostor Lockdown Sabotage)
    const alarmActive = this.systems.alarmMode || this.multiplayerMeta.sabotage === 'lockdown';
    const alarmFlash = alarmActive
      ? 0.4 + Math.max(0, Math.sin(this.elapsed * 7.5)) * 2.4
      : 0.06;
    for (const bm of this.built.alarmBeacons) {
      bm.emissiveIntensity = alarmFlash;
    }

    // 6. Update Articulated 3D Chibi Character Transform & Animation
    const speed = Math.hypot(this.player.vx, this.player.vz);
    if (this.activePanel === 'character') {
      // Hold calm idle facing forward in Studio mode
      this.chibi.root.position.set(this.player.x, 0, this.player.z);
      this.chibi.root.rotation.y = this.chibiFacingYaw;
      this.chibi.updateAnimation(dt, 0, true, false, 'standing', false, 0, this.elapsed);
    } else {
      let targetFacing = this.chibiFacingYaw;
      if (this.posture !== 'standing') {
        targetFacing = this.seatFacingYaw;
      } else if (this.cameraMode === 'first_person' || this.heldPropId) {
        targetFacing = this.yaw + Math.PI;
      } else if (speed > 0.25) {
        targetFacing = Math.atan2(this.player.vx, this.player.vz);
      }
      this.chibiFacingYaw = dampAngle(this.chibiFacingYaw, targetFacing, 12, dt);

      const chibiY =
        this.posture !== 'standing' && this.seatPose
          ? this.seatPose.rigY
          : this.posture === 'lying'
            ? 0.50
            : this.posture === 'sitting'
              ? 0.20
              : this.activePose === 'lie_floor'
                ? 0.04
                : this.player.y;
      this.chibi.root.position.set(this.player.x, chibiY, this.player.z);
      this.chibi.root.rotation.y = this.chibiFacingYaw;
      this.chibi.updateAnimation(
        dt,
        speed,
        this.player.grounded,
        this.player.crouching,
        this.posture,
        this.heldPropId !== null,
        this.pitch,
        this.elapsed,
        this.activePose,
      );
      if (speed > 0.1 || !this.player.grounded || this.activePose !== 'none') {
        this.shadowDirty = true;
      }
    }

    // 7. Update 3D Physics Prop Meshes
    for (const prop of this.physicsProps) {
      const mesh = this.built.physicsMeshes.get(prop.id);
      if (!mesh) continue;
      if (prop.held) {
        if (this.cameraMode === 'third_person') {
          const chH = this.chibi.getConfig().heightMeters;
          const fx = Math.sin(this.chibiFacingYaw);
          const fz = Math.cos(this.chibiFacingYaw);
          prop.x = this.player.x + fx * 0.54;
          prop.y = Math.max(prop.halfHeight + 0.05, this.player.y + chH * 0.52);
          prop.z = this.player.z + fz * 0.54;
        } else {
          this.playerCamera.getWorldDirection(_scratchDir);
          prop.x = this.playerCamera.position.x + _scratchDir.x * 1.15;
          prop.y = Math.max(prop.halfHeight + 0.05, this.playerCamera.position.y + _scratchDir.y * 1.15 - 0.12);
          prop.z = this.playerCamera.position.z + _scratchDir.z * 1.15;
        }
      }
      mesh.position.set(prop.x, prop.y, prop.z);
      if (prop.kind !== 'crate') {
        mesh.rotation.x += prop.vz * dt * 2.2;
        mesh.rotation.z -= prop.vx * dt * 2.2;
      }
    }

    // 8. Smoothly interpolate Remote Multiplayer Chibis & Task Beacons
    this.remotePlayers.updateFrame(dt, this.elapsed);
  }

  private renderControlRoomMonitors() {
    const now = performance.now();
    const interval = this.isSoftwareGl ? 850 : 220;
    if (now - this.lastMonitorUpdate < interval) return;
    this.lastMonitorUpdate = now;

    // Only update live 3D control room monitors when the player is inside the 2F Control Room suite
    const distSq = (this.player.x - 32.6) ** 2 + (this.player.z - 8.8) ** 2;
    if (distSq > 110) return;

    const mon = this.built.controlMonitors[this.monitorCycleIdx % this.built.controlMonitors.length];
    this.monitorCycleIdx++;
    const cam = this.cctvCameras.get(mon.cameraId);
    const rt = this.monitorTargets.get(mon.cameraId);
    if (!cam || !rt) return;

    // Temporarily hide monitor screen meshes during offscreen render to avoid WebGL texture feedback loops
    // and ensure the player's Chibi character is visible on all live CCTV feeds!
    const prevChibiVis = this.chibi.root.visible;
    this.chibi.setVisible(true);
    for (let i = 0; i < this.built.controlMonitors.length; i++) {
      this.built.controlMonitors[i].mesh.visible = false;
    }

    cam.aspect = 16 / 9;
    cam.updateProjectionMatrix();
    this.updateDynamicRoomLights(cam.position, true);
    this.renderer.setRenderTarget(rt);
    this.renderer.render(this.scene, cam);
    this.renderer.setRenderTarget(null);

    for (let i = 0; i < this.built.controlMonitors.length; i++) {
      this.built.controlMonitors[i].mesh.visible = true;
    }
    this.chibi.setVisible(prevChibiVis);
    this.lightsDirty = true;
  }

  private renderActiveView() {
    const w = this.renderer.domElement.clientWidth || 1;
    const h = this.renderer.domElement.clientHeight || 1;

    // 1. Live Multi-Camera CCTV Console Rendering (Chibi always visible on all 14 cameras)
    if (this.activePanel === 'cctv') {
      this.chibi.setVisible(true);
      const prevExposure = this.renderer.toneMappingExposure;
      const prevHemiColor = this.hemiLight.color.clone();
      const prevHemiInt = this.hemiLight.intensity;

      if (this.cctvState.nightVision) {
        this.renderer.toneMappingExposure = 1.55;
        this.hemiLight.color.copy(_nightColor);
        this.hemiLight.intensity = 1.35;
      }

      if (this.cctvState.layout === 'quad') {
        this.renderer.setScissorTest(true);
        const halfW = Math.floor(w / 2);
        const halfH = Math.floor(h / 2);
        const quads: Array<[number, number, number, number]> = [
          [0, halfH, halfW, h - halfH], // top-left
          [halfW, halfH, w - halfW, h - halfH], // top-right
          [0, 0, halfW, halfH], // bottom-left
          [halfW, 0, w - halfW, halfH], // bottom-right
        ];

        this.cctvState.quadCameraIds.forEach((camId, idx) => {
          const cam = this.cctvCameras.get(camId);
          const def = this.cctvDefs.get(camId);
          if (!cam || !def) return;
          const [vx, vy, vw, vh] = quads[idx];
          cam.aspect = Math.max(0.1, vw / Math.max(1, vh));
          cam.fov = def.fov;
          cam.rotation.y = def.baseYaw;
          cam.rotation.x = def.basePitch;
          cam.updateProjectionMatrix();
          this.updateDynamicRoomLights(cam.position, true);
          this.renderer.setViewport(vx, vy, vw, vh);
          this.renderer.setScissor(vx, vy, vw, vh);
          this.renderer.render(this.scene, cam);
        });

        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, w, h);
      } else {
        const cam = this.cctvCameras.get(this.cctvState.activeCameraId);
        const def = this.cctvDefs.get(this.cctvState.activeCameraId);
        if (cam && def) {
          cam.aspect = w / Math.max(1, h);
          cam.fov = def.fov / Math.max(1, this.cctvState.zoom);
          cam.rotation.y = def.baseYaw + this.cctvState.panOffset * def.panRange;
          cam.rotation.x = THREE.MathUtils.clamp(
            def.basePitch + this.cctvState.tiltOffset * def.tiltRange,
            -1.25,
            0.35,
          );
          cam.updateProjectionMatrix();
          this.updateDynamicRoomLights(cam.position, true);
          this.renderer.setViewport(0, 0, w, h);
          this.renderer.render(this.scene, cam);
        }
      }

      if (this.cctvState.nightVision) {
        this.renderer.toneMappingExposure = prevExposure;
        this.hemiLight.color.copy(prevHemiColor);
        this.hemiLight.intensity = prevHemiInt;
      }
      return;
    }

    // 2. Live 360° Interactive Chibi Character Studio Preview (inside the real 3D house)
    if (this.activePanel === 'character') {
      this.chibi.setVisible(true);
      const chH = this.chibi.getConfig().heightMeters;
      const focusY = chH * 0.56;
      const orbitAng = this.chibiFacingYaw + this.studioOrbitYaw;
      const dirX = Math.sin(orbitAng);
      const dirZ = Math.cos(orbitAng);
      const room = getRoomAtPosition(this.player.x, this.player.z);
      const ceilY = room.ceilingHeight ?? 3.4;
      const isSideBySide = w >= 768 || (w > h && w >= 560);
      const desiredDist = isSideBySide ? 2.15 : 2.95;
      const hit = computeChaseCameraPosition(
        this.player.x,
        focusY + 0.16,
        this.player.z,
        dirX,
        0.1,
        dirZ,
        desiredDist,
        this.getCachedActiveColliders(),
        ceilY,
        0.22,
      );
      this.playerCamera.position.set(hit.x, hit.y, hit.z);

      // Frame the Chibi cleanly in the open viewport area beside/above the Customizer Drawer
      const rightX = Math.cos(orbitAng);
      const rightZ = -Math.sin(orbitAng);
      if (isSideBySide) {
        // Desktop/tablet/phone landscape: drawer docks on the right, so frame Chibi cleanly in the left half
        _scratchVec.set(
          this.player.x + rightX * 0.44,
          focusY - 0.04,
          this.player.z + rightZ * 0.44,
        );
      } else {
        // Mobile portrait: drawer docks at bottom, so frame full Chibi cleanly in the upper half
        _scratchVec.set(this.player.x, focusY - 0.44, this.player.z);
      }
      this.playerCamera.lookAt(_scratchVec);
      this.updateDynamicRoomLights(this.playerCamera.position);
      this.renderer.render(this.scene, this.playerCamera);
      return;
    }

    // 3. Title Screen Cinematic Live Architectural Flyover
    if (this.viewMode === 'title') {
      this.chibi.setVisible(true);
      const t = this.elapsed * 0.16;
      const camX = 2.8 + Math.sin(t) * 4.4;
      const camZ = 15.8 + Math.cos(t * 0.7) * 2.1;
      const camY = 2.15 + Math.sin(t * 1.3) * 0.18;
      this.playerCamera.position.set(camX, camY, camZ);
      _scratchVec.set(-1.5 + Math.cos(t * 0.6) * 2.8, 1.15, 11.4);
      this.playerCamera.lookAt(_scratchVec);
      this.updateDynamicRoomLights(this.playerCamera.position);
      this.renderer.render(this.scene, this.playerCamera);
      return;
    }

    // 4. Walkthrough View (POV hides Chibi body during main render; Chase Cam renders full articulated Chibi)
    this.renderControlRoomMonitors();
    this.chibi.setVisible(this.cameraMode === 'third_person');
    this.syncPlayerCamera(0.016);
    this.updateDynamicRoomLights(this.playerCamera.position);
    this.renderer.render(this.scene, this.playerCamera);
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private getCachedActiveColliders() {
    let mask = this.elevatorProgress < 0.35 ? 1 : 0;
    let bit = 2;
    this.built.doors.forEach((d, id) => {
      this.doorProgressScratch[id] = d.openProgress;
      if (d.openProgress <= 0.58) mask |= bit;
      bit <<= 1;
    });

    if (mask !== this.cachedColliderMask) {
      this.cachedColliderMask = mask;
      const next = [
        ...this.staticColliders,
        ...buildDoorColliders(DOORS, this.doorProgressScratch),
      ];
      if (this.elevatorProgress < 0.35) {
        next.push(_elevDoor1fCollider, _elevDoor2fCollider);
      }
      this.cachedActiveColliders = next;
    }
    return this.cachedActiveColliders;
  }

  private updateAdaptiveResolution(frameMs: number) {
    if (this.isSoftwareGl || this.viewMode !== 'playing' || this.activePanel !== 'none') return;
    if (frameMs > 120) return; // Ignore tab-switch spikes
    this.avgFrameMs = this.avgFrameMs * 0.92 + frameMs * 0.08;
    this.perfFrameCount++;
    if (this.perfFrameCount < 45) return;
    this.perfFrameCount = 0;

    if (this.avgFrameMs > 23 && this.currentDpr > 0.85) {
      this.currentDpr = Math.max(0.85, Number((this.currentDpr - 0.15).toFixed(2)));
      this.renderer.setPixelRatio(this.currentDpr);
    } else if (this.avgFrameMs < 13 && this.currentDpr < this.maxTargetDpr) {
      this.currentDpr = Math.min(this.maxTargetDpr, Number((this.currentDpr + 0.1).toFixed(2)));
      this.renderer.setPixelRatio(this.currentDpr);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const nowMs = performance.now();
    const frameMs = Math.max(0, nowMs - this.lastFrameMs);
    this.lastFrameMs = nowMs;
    const rawDt = frameMs / 1000;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    this.updateAdaptiveResolution(frameMs);

    if (this.viewMode === 'playing' && this.activePanel === 'none') {
      // Keyboard look turn (ArrowLeft / ArrowRight / ArrowUp / ArrowDown) for smooth play without pointer lock
      const turnSpeed = 1.9 * this.lookSensitivity;
      const pitchDir = this.invertLookY ? -1 : 1;
      if (this.keysHeld.has('ArrowLeft')) this.yaw += turnSpeed * dt;
      if (this.keysHeld.has('ArrowRight')) this.yaw -= turnSpeed * dt;
      if (this.keysHeld.has('ArrowUp')) {
        this.pitch = THREE.MathUtils.clamp(
          this.pitch + 1.15 * this.lookSensitivity * pitchDir * dt,
          -1.25,
          1.25,
        );
      }
      if (this.keysHeld.has('ArrowDown')) {
        this.pitch = THREE.MathUtils.clamp(
          this.pitch - 1.15 * this.lookSensitivity * pitchDir * dt,
          -1.25,
          1.25,
        );
      }

      const kbForward =
        (this.keysHeld.has('KeyW') ? 1 : 0) - (this.keysHeld.has('KeyS') ? 1 : 0);
      const kbRight =
        (this.keysHeld.has('KeyD') ? 1 : 0) - (this.keysHeld.has('KeyA') ? 1 : 0);
      const seekerFrozenInCountdown =
        (this.multiplayerMeta.mode === 'hide_and_seek' ||
          this.multiplayerMeta.mode === 'freeze_tag') &&
        this.multiplayerMeta.status === 'countdown' &&
        this.multiplayerMeta.localPlayer?.role === 'seeker';
      const frozenInFreezeTag =
        this.multiplayerMeta.mode === 'freeze_tag' &&
        this.multiplayerMeta.status === 'playing' &&
        Boolean(this.multiplayerMeta.localPlayer?.caught);
      const movementLocked = seekerFrozenInCountdown || frozenInFreezeTag;
      if (movementLocked) {
        this.jumpQueued = false;
      }
      const forward = movementLocked
        ? 0
        : THREE.MathUtils.clamp(kbForward + this.virtualForward, -1, 1);
      const right = movementLocked
        ? 0
        : THREE.MathUtils.clamp(kbRight + this.virtualRight, -1, 1);
      const sprint =
        this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight') ||
        this.virtualSprint;
      const crouch = this.keysHeld.has('ControlLeft') || this.crouchToggled;
      const isMovingInput = Math.abs(forward) > 0.1 || Math.abs(right) > 0.1;
      this.lastSprinting = sprint && isMovingInput && !crouch;

      // Auto-expire timed poses (e.g. interact) or cancel floor/emote pose when moving or jumping
      let poseChangedNow = false;
      if (this.poseExpiresAtMs > 0 && nowMs >= this.poseExpiresAtMs) {
        this.activePose = 'none';
        this.poseExpiresAtMs = 0;
        poseChangedNow = true;
      }
      if (this.activePose !== 'none' && (isMovingInput || this.jumpQueued)) {
        this.activePose = 'none';
        this.poseExpiresAtMs = 0;
        poseChangedNow = true;
      }

      const activeColliders = this.getCachedActiveColliders();
      let forceTelemetryNow = poseChangedNow;

      if (this.posture !== 'standing' && this.seatPose) {
        if (isMovingInput || this.jumpQueued) {
          this.jumpQueued = false;
          this.standUp();
        } else {
          this.player.x = THREE.MathUtils.damp(this.player.x, this.seatPose.rigX, 14, dt);
          this.player.z = THREE.MathUtils.damp(this.player.z, this.seatPose.rigZ, 14, dt);
          this.player.eyeHeight = THREE.MathUtils.damp(
            this.player.eyeHeight,
            this.seatPose.eyeY,
            14,
            dt,
          );
        }
      } else {
        const wasGrounded = this.player.grounded;
        const stepRes = stepPlayerPhysics(
          this.player,
          {
            forward,
            right,
            sprint,
            crouch,
            jumpPressed: this.jumpQueued,
            yaw: this.yaw,
          },
          activeColliders,
          dt,
          this.chibi.getEyeHeightMeters(),
        );
        this.jumpQueued = false;
        if (wasGrounded !== this.player.grounded) {
          forceTelemetryNow = true;
        }

        // Material-matched footstep audio synced to actual distance walked
        const strideLength = sprint ? 1.55 : 1.95;
        if (this.player.walkDistance - this.lastStepDistance >= strideLength) {
          this.lastStepDistance = this.player.walkDistance;
          const room = getRoomAtPosition(this.player.x, this.player.z);
          this.audio.playFootstep(room.floorMaterial, sprint);
        }
        if (stepRes.landed) {
          const room = getRoomAtPosition(this.player.x, this.player.z);
          this.audio.playFootstep(room.floorMaterial, true);
          forceTelemetryNow = true;
        }
      }

      const propRes = stepPhysicsProps(this.physicsProps, this.player, activeColliders, dt);
      if (propRes.maxImpactSpeed > 1.3) {
        this.audio.playImpact(propRes.maxImpactSpeed);
      }
      if (this.heldPropId || propRes.maxImpactSpeed > 0.1) {
        this.shadowDirty = true;
      }

      this.syncPlayerCamera(dt);
      this.updateRaycastPrompt(false);
      this.emitTelemetry(forceTelemetryNow);
    }

    if (this.viewMode !== 'paused') {
      // Check if any door or elevator is actively animating to refresh baked shadows on demand
      let anyDoorAnimating = this.elevatorRide !== null;
      if (!anyDoorAnimating) {
        this.built.doors.forEach((door) => {
          if (Math.abs(door.openProgress - door.targetOpen) > 0.01) anyDoorAnimating = true;
        });
      }
      if (anyDoorAnimating) this.shadowDirty = true;
      this.updateAnimations(dt, Math.min(rawDt, 0.25));
    }

    // Re-bake directional sun shadow map ONLY when something dynamic moved (throttled to ~11Hz)
    if (!this.isSoftwareGl && this.shadowDirty && nowMs - this.lastShadowBakeMs >= 90) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
      this.lastShadowBakeMs = nowMs;
    }

    this.renderActiveView();
    this.scheduleNextFrame();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.code === 'Space' && !e.repeat) {
      if (this.posture !== 'standing') {
        this.standUp();
      } else {
        if (this.activePose !== 'none') {
          this.activePose = 'none';
          this.poseExpiresAtMs = 0;
        }
        this.jumpQueued = true;
      }
    }
    if (e.code === 'KeyV' && !e.repeat) {
      this.toggleCrouch();
    }
    if (e.code === 'KeyE' && !e.repeat) {
      this.triggerInteract();
      if (this.posture === 'standing' && this.activePanel === 'none') {
        this.activePose = 'interact';
        this.poseExpiresAtMs = performance.now() + 620;
        this.emitTelemetry(true);
      }
    }
    if (e.code === 'KeyF' && !e.repeat) {
      this.throwHeldProp();
      if (this.posture === 'standing' && this.activePanel === 'none') {
        this.activePose = 'interact';
        this.poseExpiresAtMs = performance.now() + 520;
        this.emitTelemetry(true);
      }
    }
    this.keysHeld.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private handleBlur = () => {
    this.keysHeld.clear();
    this.virtualForward = 0;
    this.virtualRight = 0;
    this.virtualSprint = false;
    this.dragLooking = false;
    this.touchLookId = null;
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') return;
    const sens = this.lookSensitivity;
    const ySign = this.invertLookY ? -1 : 1;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * 0.0022 * sens;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * 0.0022 * sens * ySign,
        -1.32,
        1.32,
      );
    } else if (this.dragLooking) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * 0.0042 * sens;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * 0.0042 * sens * ySign,
        -1.32,
        1.32,
      );
    }
  };

  private handleCanvasMouseDown = (e: MouseEvent) => {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') return;
    if (e.button === 2) {
      this.throwHeldProp();
      return;
    }
    this.dragLooking = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    // Request pointer lock on desktop click when not dragging; harmlessly falls back to drag-look if blocked
    if (!this.pointerLocked && !this.isSoftwareGl) {
      try {
        const res = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
        res?.catch?.(() => {});
      } catch {
        // Fallback drag-look remains active
      }
    }
  };

  private handleMouseUp = () => {
    this.dragLooking = false;
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitTelemetry(true);
  };

  private updateCameraProjection(w: number, h: number) {
    const aspect = Math.max(0.25, w / Math.max(1, h));
    this.playerCamera.aspect = aspect;
    // Smoothly widen vertical FOV on portrait phones/tablets so interior rooms never feel cramped
    this.playerCamera.fov =
      aspect < 1 ? Math.min(96, this.baseFov / Math.pow(aspect, 0.34)) : this.baseFov;
    this.playerCamera.updateProjectionMatrix();
  }

  private handleResize = () => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.renderer.setPixelRatio(this.currentDpr);
    this.updateCameraProjection(w, h);
    this.renderer.setSize(w, h);
    if (!this.disposed) {
      this.renderActiveView();
    }
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleTouchStart = (e: TouchEvent) => {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') return;
    if (this.touchLookId === null && e.changedTouches.length > 0) {
      const touch = e.changedTouches[0];
      this.touchLookId = touch.identifier;
      this.lastTouchX = touch.clientX;
      this.lastTouchY = touch.clientY;
    }
  };

  private handleTouchMove = (e: TouchEvent) => {
    if (this.viewMode !== 'playing' || this.activePanel !== 'none') return;
    if (this.touchLookId === null) return;
    const sens = this.lookSensitivity;
    const ySign = this.invertLookY ? -1 : 1;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === this.touchLookId) {
        e.preventDefault();
        const dx = touch.clientX - this.lastTouchX;
        const dy = touch.clientY - this.lastTouchY;
        this.lastTouchX = touch.clientX;
        this.lastTouchY = touch.clientY;
        this.yaw -= dx * 0.0052 * sens;
        this.pitch = THREE.MathUtils.clamp(
          this.pitch - dy * 0.0046 * sens * ySign,
          -1.32,
          1.32,
        );
        break;
      }
    }
  };

  private handleTouchEnd = (e: TouchEvent) => {
    if (this.touchLookId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.touchLookId) {
        this.touchLookId = null;
        break;
      }
    }
  };

  private bindEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.addEventListener('mousedown', this.handleCanvasMouseDown);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.renderer.domElement.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    this.renderer.domElement.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    this.renderer.domElement.addEventListener('touchcancel', this.handleTouchEnd, { passive: true });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.handleCanvasMouseDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('touchstart', this.handleTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.handleTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.handleTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.handleTouchEnd);

    this.monitorTargets.forEach((rt) => rt.dispose());
    this.remotePlayers.dispose();
    this.chibi.dispose();
    this.built.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    void _scratchColor;
  }
}
