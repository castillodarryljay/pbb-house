import * as THREE from 'three';
import {
  ACTIVITY_HEIGHT,
  CCTV_CAMERAS,
  DOORS,
  HOUSE_WALLS,
  ROOMS,
  ROOM_MAP,
  WALL_HEIGHT,
  WALL_THICKNESS,
} from './houseLayout';
import type { ProceduralTextureBank } from './textures';
import type {
  DoorDef,
  FloorMaterialType,
  InteractPrompt,
  PhysicsPropState,
  RoomId,
} from './types';

export interface DoorRuntime {
  def: DoorDef;
  pivot: THREE.Object3D;
  secondaryLeaf?: THREE.Object3D;
  openProgress: number; // 0..1
  targetOpen: number; // 0 | 1
  lockLed: THREE.Mesh;
}

export interface RoomLightingNodes {
  roomId: RoomId;
  center: THREE.Vector3;
  fixtureMeshes: THREE.Mesh[];
  fixtureMat: THREE.MeshStandardMaterial;
  switchLed: THREE.Mesh | null;
}

export interface ControlMonitorMesh {
  cameraId: string;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

export interface BuiltHouseScene {
  root: THREE.Group;
  doors: Map<string, DoorRuntime>;
  roomLights: Map<RoomId, RoomLightingNodes>;
  interactables: THREE.Object3D[];
  physicsMeshes: Map<string, THREE.Object3D>;
  controlMonitors: ControlMonitorMesh[];
  tvMaterial: THREE.MeshStandardMaterial;
  elevatorLeftDoor: THREE.Mesh;
  elevatorRightDoor: THREE.Mesh;
  saunaEmberMat: THREE.MeshStandardMaterial;
  saunaSteamGroup: THREE.Group;
  treadmillBelt: THREE.Mesh;
  faucetStream: THREE.Mesh;
  confessionRingMat: THREE.MeshStandardMaterial;
  alarmBeacons: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

/**
 * Helper to create a clean door plaque / room sign CanvasTexture.
 */
function makeSignTexture(title: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 108);
  ctx.globalAlpha = 1;
  ctx.fillStyle = fg;
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build a composite 3D potted palm / indoor plant (base pot + soil + trunk + 7 arched fronds).
 */
function createPottedPalm(
  potMat: THREE.Material,
  soilMat: THREE.Material,
  leafMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.52, 14), potMat);
  pot.position.y = 0.26;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 16), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.51;
  g.add(rim);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 12), soilMat);
  soil.position.y = 0.49;
  g.add(soil);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.72, 8), soilMat);
  stem.position.y = 0.82;
  g.add(stem);

  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const frond = new THREE.Group();
    frond.position.y = 1.1;
    frond.rotation.y = angle;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.68), leafMat);
    blade.position.set(0, 0.14, 0.34);
    blade.rotation.x = -0.35;
    frond.add(blade);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.42), leafMat);
    tip.position.set(0, 0.16, 0.78);
    tip.rotation.x = 0.28;
    frond.add(tip);
    g.add(frond);
  }
  return g;
}

/**
 * Build a composite 6-part modern bed (box base, headboard, crisp white mattress,
 * horizontal colored bed runner across foot, black/accent pillows, reading lamp).
 */
function createDetailedBed(
  woodMat: THREE.Material,
  mattressMat: THREE.Material,
  runnerMat: THREE.Material,
  pillowMat: THREE.Material,
  lampGlowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  // Solid platform box base (1.12m wide x 2.04m long)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 2.04), woodMat);
  frame.position.y = 0.16;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  // Headboard at -Z end
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.94, 0.09), woodMat);
  headboard.position.set(0, 0.5, -1.0);
  headboard.castShadow = true;
  g.add(headboard);

  // Crisp white mattress & fitted comforter
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 1.94), mattressMat);
  mattress.position.set(0, 0.42, 0.01);
  mattress.receiveShadow = true;
  g.add(mattress);

  // Signature horizontal colored bed runner draped across the lower half (magenta / teal)
  const runnerTop = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.05, 0.72), runnerMat);
  runnerTop.position.set(0, 0.545, 0.34);
  runnerTop.castShadow = true;
  g.add(runnerTop);
  for (const sx of [-0.545, 0.545]) {
    const drape = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.72), runnerMat);
    drape.position.set(sx, 0.43, 0.34);
    g.add(drape);
  }

  // Dark contrast pillow (matching black pillows in Girls' & Boys' rooms!)
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.38), pillowMat);
  pillow.position.set(0, 0.59, -0.68);
  pillow.rotation.x = 0.14;
  g.add(pillow);

  // Accent front pillow
  const accentPillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), mattressMat);
  accentPillow.position.set(0, 0.58, -0.45);
  accentPillow.rotation.x = 0.2;
  g.add(accentPillow);

  // Compact side reading lamp mounted on headboard
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.13, 10), lampGlowMat);
  lampShade.position.set(0.42, 0.86, -0.92);
  g.add(lampShade);

  return g;
}

/**
 * Build a composite lounge armchair (plinth, seat cushion, angled backrest, two armrests).
 */
function createArmchair(
  fabricMat: THREE.Material,
  woodMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.76), woodMat);
  base.position.y = 0.12;
  g.add(base);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.68), fabricMat);
  seat.position.set(0, 0.28, 0.03);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.16), fabricMat);
  back.position.set(0, 0.56, -0.26);
  back.rotation.x = -0.14;
  back.castShadow = true;
  g.add(back);

  for (const ax of [-0.36, 0.36]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.72), fabricMat);
    arm.position.set(ax, 0.38, 0);
    g.add(arm);
  }
  return g;
}

/**
 * Build a composite dining chair.
 */
function createDiningChair(
  woodMat: THREE.Material,
  cushionMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (const lx of [-0.19, 0.19]) {
    for (const lz of [-0.19, 0.19]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.45, 8), woodMat);
      leg.position.set(lx, 0.225, lz);
      g.add(leg);
    }
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), cushionMat);
  seat.position.y = 0.46;
  seat.castShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.05), woodMat);
  back.position.set(0, 0.68, -0.2);
  g.add(back);
  return g;
}

/**
 * Build a realistic ceiling-mounted PTZ CCTV Dome Camera housing.
 */
function createCctvCameraProp(
  housingMat: THREE.Material,
  lensMat: THREE.Material,
  ledMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 14), housingMat);
  mount.position.y = -0.035;
  g.add(mount);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    lensMat,
  );
  dome.position.y = -0.06;
  g.add(dome);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), ledMat);
  led.position.set(0.085, -0.055, 0.04);
  g.add(led);
  return g;
}

export function buildHouseScene(
  textures: ProceduralTextureBank,
  initialProps: PhysicsPropState[],
  isSoftwareGl: boolean,
): BuiltHouseScene {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Shared PBR material palette
  const floorMaterials: Record<FloorMaterialType, THREE.MeshStandardMaterial> = {
    oak: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.oakColor,
        bumpMap: textures.oakBump,
        bumpScale: 0.012,
        roughness: 0.52,
        metalness: 0.04,
      }),
    ),
    terrazzo: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.terrazzoColor,
        bumpMap: textures.terrazzoBump,
        bumpScale: 0.008,
        roughness: 0.34,
        metalness: 0.08,
      }),
    ),
    deck: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.deckColor,
        bumpMap: textures.deckBump,
        bumpScale: 0.02,
        roughness: 0.78,
        metalness: 0.02,
      }),
    ),
    sauna_cedar: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.saunaColor,
        roughness: 0.72,
        metalness: 0.02,
      }),
    ),
    gym_rubber: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.gymColor,
        roughness: 0.85,
        metalness: 0.04,
      }),
    ),
    arena_court: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.arenaColor,
        roughness: 0.42,
        metalness: 0.05,
      }),
    ),
    control_tile: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.controlTileColor,
        roughness: 0.38,
        metalness: 0.24,
      }),
    ),
    bath_tile: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.bathTileColor,
        roughness: 0.28,
        metalness: 0.08,
      }),
    ),
  };

  const oakWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2986b,
      bumpMap: textures.oakBump,
      bumpScale: 0.01,
      roughness: 0.55,
      metalness: 0.04,
    }),
  );
  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c3e29,
      roughness: 0.48,
      metalness: 0.06,
    }),
  );
  const creamFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3dacb,
      map: textures.fabricColor,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const blushFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb80d62, // Girls' Bedroom signature magenta/fuchsia bed runners
      map: textures.fabricColor,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );
  const slateFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d6f7a, // Boys' Bedroom signature deep teal bed runners
      map: textures.fabricColor,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const terracottaFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe05a1e, // Vibrant orange/tangerine lounge chairs
      map: textures.fabricColor,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );
  const crimsonChairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9361e, // Boys' Bedroom bright red-orange lounge chairs
      map: textures.fabricColor,
      roughness: 0.8,
      metalness: 0.0,
    }),
  );
  const blackPillowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e26,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const bedroomFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bedroomFloorColor,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const pbbEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pbbEyeTexture,
      emissive: 0xffffff,
      emissiveMap: textures.pbbEyeTexture,
      emissiveIntensity: 0.55,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.25,
      metalness: 0.1,
    }),
  );
  const charcoalFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f3642,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const marbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f5f7,
      roughness: 0.16,
      metalness: 0.06,
    }),
  );
  const brushedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8d0d8,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f252f,
      roughness: 0.34,
      metalness: 0.78,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a44a,
      roughness: 0.26,
      metalness: 0.86,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 0.92,
      depthWrite: false,
    }),
  );
  const darkGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d3557,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  const cyanCabinetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a7ea8,
      roughness: 0.38,
      metalness: 0.12,
    }),
  );
  const whiteCabinetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf2f4f7,
      roughness: 0.34,
      metalness: 0.06,
    }),
  );
  const slatWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.slatWoodColor,
      bumpMap: textures.slatWoodBump,
      bumpScale: 0.04,
      roughness: 0.62,
      metalness: 0.04,
    }),
  );
  const plantPotMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6e0d6, roughness: 0.65, metalness: 0.04 }),
  );
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.92 }),
  );
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b7a48, roughness: 0.62 }),
  );
  const bedLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: 0xffd296,
      emissiveIntensity: 0.7,
      roughness: 0.4,
    }),
  );
  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe4e6ea,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const darkCeilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b212c,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );
  const baseboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8d3c9,
      roughness: 0.55,
      metalness: 0.05,
    }),
  );

  const interactables: THREE.Object3D[] = [];
  const registerInteractable = (obj: THREE.Object3D, prompt: InteractPrompt) => {
    obj.userData.interactable = prompt;
    interactables.push(obj);
  };

  // =========================================================================
  // 1. FLOORS, CEILINGS, RECESSED LIGHT FIXTURES & ROOM WALL SWITCHES
  // =========================================================================
  // Continuous foundation sub-slab below y=0 so zero sky ever bleeds through floor seams
  const foundationSlab = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(42, 56)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.92 })),
  );
  foundationSlab.rotation.x = -Math.PI / 2;
  foundationSlab.position.set(0, -0.04, -2);
  root.add(foundationSlab);

  const roomLights = new Map<RoomId, RoomLightingNodes>();
  const alarmBeacons: THREE.MeshStandardMaterial[] = [];

  for (const room of ROOMS) {
    const w = room.bounds.maxX - room.bounds.minX;
    const d = room.bounds.maxZ - room.bounds.minZ;
    const cx = (room.bounds.minX + room.bounds.maxX) * 0.5;
    const cz = (room.bounds.minZ + room.bounds.maxZ) * 0.5;

    // Floor slab (slightly offset sauna floor by +0.025 to avoid Z-fighting with External Den turf)
    const floorY = room.id === 'sauna' ? 0.025 : 0;
    const floorGeo = trackGeo(new THREE.PlaneGeometry(w, d));
    const activeFloorMat =
      room.id === 'girls_bedroom' || room.id === 'boys_bedroom'
        ? bedroomFloorMat
        : floorMaterials[room.floorMaterial];
    const floorMesh = new THREE.Mesh(floorGeo, activeFloorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(cx, floorY, cz);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);

    // Ceiling (External Den uses translucent white tensioned shade sail canopy on cables matching attached photo!)
    if (room.outdoor) {
      const sailMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf4f7fb,
          map: textures.shadeSailColor,
          transparent: true,
          opacity: 0.84,
          roughness: 0.9,
          side: THREE.DoubleSide,
        }),
      );
      const sail = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w - 0.1, d - 0.1)), sailMat);
      sail.rotation.x = Math.PI / 2;
      sail.position.set(cx, room.ceilingHeight - 0.04, cz);
      root.add(sail);

      // Tension support cables & overhead boom mics along the shade canopy
      const cableGeo = trackGeo(new THREE.BoxGeometry(w, 0.035, 0.035));
      for (let i = 0; i < 6; i++) {
        const bz = room.bounds.minZ + 1.4 + (i / 5) * (d - 2.8);
        const cable = new THREE.Mesh(cableGeo, darkMetalMat);
        cable.position.set(cx, room.ceilingHeight - 0.08, bz);
        root.add(cable);
      }
    } else {
      const ceilGeo = trackGeo(new THREE.PlaneGeometry(w, d));
      const useDarkCeiling =
        room.id === 'control_room' ||
        room.id === 'confession' ||
        room.id === 'storage' ||
        room.id === 'activity';
      const ceilMesh = new THREE.Mesh(
        ceilGeo,
        useDarkCeiling ? darkCeilingMat : ceilingMat,
      );
      ceilMesh.rotation.x = Math.PI / 2;
      ceilMesh.position.set(cx, room.ceilingHeight, cz);
      root.add(ceilMesh);
    }

    // Room Ceiling Light Fixtures (glow reflects exact Control Room power/brightness/color!)
    const fixtureMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(room.defaultLightColor),
        emissiveIntensity: 1.6,
        roughness: 0.25,
      }),
    );
    const fixtureMeshes: THREE.Mesh[] = [];
    const cols = w > 7 ? 2 : 1;
    const rows = d > 8 ? 3 : d > 5 ? 2 : 1;
    const fixGeo = trackGeo(
      new THREE.BoxGeometry(
        room.id === 'corridor' ? 0.45 : Math.min(1.6, w * 0.24),
        0.05,
        room.id === 'corridor' ? 2.4 : Math.min(1.6, d * 0.22),
      ),
    );
    for (let ix = 0; ix < cols; ix++) {
      for (let iz = 0; iz < rows; iz++) {
        const fx = room.bounds.minX + ((ix + 0.5) / cols) * w;
        const fz = room.bounds.minZ + ((iz + 0.5) / rows) * d;
        const housing = new THREE.Mesh(
          trackGeo(
            new THREE.BoxGeometry(
              (room.id === 'corridor' ? 0.55 : Math.min(1.75, w * 0.26)),
              0.08,
              (room.id === 'corridor' ? 2.5 : Math.min(1.75, d * 0.24)),
            ),
          ),
          darkMetalMat,
        );
        housing.position.set(fx, room.ceilingHeight - 0.04, fz);
        root.add(housing);

        const panel = new THREE.Mesh(fixGeo, fixtureMat);
        panel.position.set(fx, room.ceilingHeight - 0.085, fz);
        root.add(panel);
        fixtureMeshes.push(panel);
      }
    }

    roomLights.set(room.id, {
      roomId: room.id,
      center: new THREE.Vector3(cx, room.ceilingHeight - 0.65, cz),
      fixtureMeshes,
      fixtureMat,
      switchLed: null,
    });
  }

  // =========================================================================
  // 2. ARCHITECTURAL WALLS WITH BASEBOARDS & GLASS TRANSOMS
  // =========================================================================
  const wallMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getWallMat = (hex: number) => {
    let m = wallMatCache.get(hex);
    if (!m) {
      // Gently warm-tone very bright whites so lighting contrast reads rich and editorial
      const c = new THREE.Color(hex);
      const hsl = { h: 0, s: 0, l: 0 };
      c.getHSL(hsl);
      if (hsl.l > 0.86) {
        c.setHSL(hsl.h, Math.min(0.14, hsl.s + 0.04), 0.84);
      }
      m = trackMat(
        new THREE.MeshStandardMaterial({
          color: c,
          bumpMap: textures.plasterBump,
          bumpScale: 0.006,
          roughness: 0.86,
          metalness: 0.02,
        }),
      );
      wallMatCache.set(hex, m);
    }
    return m;
  };

  for (const w of HOUSE_WALLS) {
    const dx = w.x2 - w.x1;
    const dz = w.z2 - w.z1;
    const length = Math.hypot(dx, dz);
    if (length < 0.02) continue;
    const thickness = w.thickness ?? WALL_THICKNESS;
    const yBottom = w.yBottom ?? 0;

    const geo = trackGeo(new THREE.BoxGeometry(length, w.height, thickness));
    const mat = w.glass ? darkGlassMat : getWallMat(w.color ?? 0xf2efe9);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      (w.x1 + w.x2) * 0.5,
      yBottom + w.height * 0.5,
      (w.z1 + w.z2) * 0.5,
    );
    mesh.rotation.y = -Math.atan2(dz, dx);
    if (!w.glass) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    root.add(mesh);

    // Subtle architectural baseboard trim on floor-level solid walls
    if (!w.glass && yBottom === 0 && length > 0.4) {
      const trimGeo = trackGeo(new THREE.BoxGeometry(length + 0.02, 0.11, thickness + 0.03));
      const trim = new THREE.Mesh(trimGeo, baseboardMat);
      trim.position.set((w.x1 + w.x2) * 0.5, 0.055, (w.z1 + w.z2) * 0.5);
      trim.rotation.y = mesh.rotation.y;
      root.add(trim);
    }
  }

  // =========================================================================
  // 3. INTERACTIVE HINGED & SLIDING DOORS WITH LOCK LEDS
  // =========================================================================
  const doors = new Map<string, DoorRuntime>();
  for (const d of DOORS) {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(d.x, 0, d.z);
    doorGroup.rotation.y = -d.angle;
    root.add(doorGroup);

    // Solid door frame jambs
    const jambGeo = trackGeo(new THREE.BoxGeometry(0.08, d.height + 0.06, 0.28));
    const leftJamb = new THREE.Mesh(jambGeo, darkMetalMat);
    leftJamb.position.set(0.02, (d.height + 0.06) * 0.5, 0);
    doorGroup.add(leftJamb);
    const rightJamb = new THREE.Mesh(jambGeo, darkMetalMat);
    rightJamb.position.set(d.width - 0.02, (d.height + 0.06) * 0.5, 0);
    doorGroup.add(rightJamb);

    // Lock status LED above door frame
    const ledMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 1.5,
      }),
    );
    const lockLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.3)), ledMat);
    lockLed.position.set(d.width * 0.5, d.height + 0.07, 0);
    doorGroup.add(lockLed);

    const leafMat =
      d.kind === 'glass_hinged'
        ? glassMat
        : trackMat(
            new THREE.MeshStandardMaterial({
              color: d.color,
              roughness: 0.44,
              metalness: 0.14,
            }),
          );

    if (d.kind === 'sliding_double') {
      const halfW = d.width * 0.5 - 0.03;
      const leafGeo = trackGeo(new THREE.BoxGeometry(halfW, d.height - 0.04, 0.06));
      const leftLeaf = new THREE.Mesh(leafGeo, d.id === 'door_external_den' ? glassMat : leafMat);
      leftLeaf.position.set(halfW * 0.5 + 0.02, d.height * 0.5, 0);
      leftLeaf.castShadow = true;

      const rightLeaf = new THREE.Mesh(leafGeo, d.id === 'door_external_den' ? glassMat : leafMat);
      rightLeaf.position.set(d.width - halfW * 0.5 - 0.02, d.height * 0.5, 0);
      rightLeaf.castShadow = true;

      // Vertical frame trim on glass sliding doors
      for (const leaf of [leftLeaf, rightLeaf]) {
        const handle = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 8)),
          brushedSteelMat,
        );
        handle.position.set(leaf === leftLeaf ? halfW * 0.42 : -halfW * 0.42, 0, 0.05);
        leaf.add(handle);
        registerInteractable(leaf, {
          id: `interact_${d.id}`,
          label: d.label,
          actionHint: 'Open / Close',
          kind: 'door',
          targetId: d.id,
        });
      }

      doorGroup.add(leftLeaf, rightLeaf);
      doors.set(d.id, {
        def: d,
        pivot: leftLeaf,
        secondaryLeaf: rightLeaf,
        openProgress: 0,
        targetOpen: 0,
        lockLed,
      });
    } else {
      const pivot = new THREE.Group();
      pivot.position.set(0.04, 0, 0);
      doorGroup.add(pivot);

      const leafW = d.width - 0.08;
      const leaf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(leafW, d.height - 0.04, 0.06)),
        leafMat,
      );
      leaf.position.set(leafW * 0.5, d.height * 0.5, 0);
      leaf.castShadow = d.kind !== 'glass_hinged';
      pivot.add(leaf);

      // Door lever handles on both sides
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.14, 0.025, 0.05)),
          brushedSteelMat,
        );
        handle.position.set(leafW - 0.14, 1.02, side * 0.055);
        pivot.add(handle);
      }

      registerInteractable(leaf, {
        id: `interact_${d.id}`,
        label: d.label,
        actionHint: 'Open / Close',
        kind: 'door',
        targetId: d.id,
      });

      doors.set(d.id, {
        def: d,
        pivot,
        openProgress: 0,
        targetOpen: 0,
        lockLed,
      });
    }
  }

  // =========================================================================
  // 4. INTERACTIVE WALL LIGHT SWITCHES IN KEY ROOMS
  // =========================================================================
  const switchPlacements: Array<{ roomId: RoomId; x: number; z: number; rotY: number }> = [
    { roomId: 'living', x: 1.55, z: 9.74, rotY: 0 },
    { roomId: 'kitchen', x: -2.0, z: 9.74, rotY: 0 },
    { roomId: 'girls_bedroom', x: -1.94, z: 3.35, rotY: -Math.PI / 2 },
    { roomId: 'boys_bedroom', x: -1.94, z: -1.75, rotY: -Math.PI / 2 },
    { roomId: 'storage', x: -1.94, z: -9.25, rotY: -Math.PI / 2 },
    { roomId: 'control_room', x: 0.74, z: -7.75, rotY: Math.PI / 2 },
    { roomId: 'confession', x: 0.74, z: -13.6, rotY: Math.PI / 2 },
    { roomId: 'activity', x: 0.55, z: -16.14, rotY: Math.PI },
    { roomId: 'bathrooms', x: 1.55, z: 6.06, rotY: Math.PI },
  ];

  for (const sp of switchPlacements) {
    const swGroup = new THREE.Group();
    swGroup.position.set(sp.x, 1.28, sp.z);
    swGroup.rotation.y = sp.rotY;

    const plate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.2, 0.025)),
      brushedSteelMat,
    );
    swGroup.add(plate);

    const rocker = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.09, 0.035)),
      whiteCabinetMat,
    );
    rocker.position.set(0, -0.01, 0.015);
    swGroup.add(rocker);

    const led = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 0.015, 0.035)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.4,
        }),
      ),
    );
    led.position.set(0, 0.06, 0.015);
    swGroup.add(led);

    const roomInfo = ROOM_MAP[sp.roomId];
    registerInteractable(plate, {
      id: `switch_${sp.roomId}`,
      label: `${roomInfo.name} Light Switch`,
      actionHint: 'Toggle Light',
      kind: 'light_switch',
      targetId: sp.roomId,
    });
    registerInteractable(rocker, {
      id: `switch_${sp.roomId}`,
      label: `${roomInfo.name} Light Switch`,
      actionHint: 'Toggle Light',
      kind: 'light_switch',
      targetId: sp.roomId,
    });

    const rl = roomLights.get(sp.roomId);
    if (rl) rl.switchLed = led;
    root.add(swGroup);
  }

  // =========================================================================
  // 4B. MAIN CORRIDOR TROPICAL PHILIPPINE MURALS & COLORFUL ROOM DOOR PLAQUES
  // =========================================================================
  const corMuralMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.corridorMuralColor,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  // West Corridor mural strips (cleanly positioned between door openings!)
  const westCorStrips: Array<[number, number]> = [
    [-15.8, -11.0],
    [-9.4, -1.6],
    [3.2, 9.4],
  ];
  for (const [zA, zB] of westCorStrips) {
    const len = zB - zA;
    const panel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(len, 3.1)), corMuralMat);
    panel.position.set(-1.67, 1.62, (zA + zB) * 0.5);
    panel.rotation.y = Math.PI / 2;
    root.add(panel);
  }
  // East Corridor mural strips (cleanly positioned between door openings!)
  const eastCorStrips: Array<[number, number]> = [
    [-13.8, -7.6],
    [-3.8, 4.1],
    [6.1, 9.4],
  ];
  for (const [zA, zB] of eastCorStrips) {
    const len = zB - zA;
    const panel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(len, 3.1)), corMuralMat);
    panel.position.set(0.47, 1.62, (zA + zB) * 0.5);
    panel.rotation.y = -Math.PI / 2;
    root.add(panel);
  }

  // Colorful Room Plaques above Corridor Doors (exact match to video 00:01, 00:06, 00:11)
  const doorPlaques: Array<{ label: string; bg: string; fg: string; x: number; z: number; rotY: number }> = [
    { label: "GIRLS' BEDROOM", bg: '#b80d62', fg: '#ffffff', x: -1.66, z: 2.4, rotY: Math.PI / 2 },
    { label: "BOYS' BEDROOM", bg: '#0d6f7a', fg: '#ffffff', x: -1.66, z: -0.8, rotY: Math.PI / 2 },
    { label: 'STORAGE ROOM', bg: '#ea580c', fg: '#ffffff', x: -1.66, z: -10.2, rotY: Math.PI / 2 },
    { label: 'CONFESSION ROOM', bg: '#eab308', fg: '#111827', x: 0.46, z: -14.6, rotY: -Math.PI / 2 },
  ];
  for (const dp of doorPlaques) {
    const tex = makeSignTexture(dp.label, dp.bg, dp.fg);
    disposables.push(tex);
    const sign = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.95, 0.24)),
      trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })),
    );
    sign.position.set(dp.x, 2.58, dp.z);
    sign.rotation.y = dp.rotY;
    root.add(sign);
  }

  // =========================================================================
  // 5. LIVING AREA (Hero Spawn Vista — Iconic Modern L-Sofa, Rug, 85" TV)
  // =========================================================================
  // Architectural Feature Fluted Wood & Iconic Geometric House Mural on North Living Wall (behind L-Sofa)
  const livingFeatureBacking = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 2.9, 0.07)),
    slatWoodMat,
  );
  livingFeatureBacking.position.set(5.1, 1.65, 9.75);
  root.add(livingFeatureBacking);

  // Framed Vibrant Geometric Architectural Triptych (Yellow / Blue / Red house heritage palette)
  const artPalette = [0xfacc15, 0x2563eb, 0xdc2626];
  artPalette.forEach((col, i) => {
    const ax = 3.15 + i * 1.95;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 1.15, 0.06)), darkMetalMat);
    frame.position.set(ax, 1.95, 9.81);
    root.add(frame);

    const canvasMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4f0e8,
        roughness: 0.78,
      }),
    );
    const canvas = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.28, 1.02, 0.07)), canvasMat);
    canvas.position.set(ax, 1.95, 9.82);
    root.add(canvas);

    if (i === 1) {
      // Center frame displays the authentic 2025 PBB Eye PNG!
      const eyeEmblem = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.06, 0.72)), pbbEyeMat);
      eyeEmblem.position.set(ax, 1.95, 9.865);
      root.add(eyeEmblem);
    } else {
      const motif = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 24)),
        trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 })),
      );
      motif.rotation.x = Math.PI / 2;
      motif.position.set(ax, 1.95, 9.855);
      root.add(motif);
    }
  });

  // Textured Woven Area Rug (offset +0.022m above floor so zero Z-fighting)
  const livingRug = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.2, 0.022, 5.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xc2b7a6, roughness: 0.94 })),
  );
  livingRug.position.set(5.4, 0.022, 14.5);
  livingRug.receiveShadow = true;
  root.add(livingRug);

  // Iconic Huge L-Shaped Sectional Sofa (matching exact inverted-L blueprint silhouette!)
  const sofaGroup = new THREE.Group();
  // Horizontal segment (x: 1.4 to 9.1, z: 12.0)
  const sofaBaseH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.7, 0.16, 1.06)), walnutMat);
  sofaBaseH.position.set(5.25, 0.12, 12.0);
  sofaGroup.add(sofaBaseH);
  for (let i = 0; i < 7; i++) {
    const cx = 2.0 + i * 1.07;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 0.22, 0.98)), creamFabricMat);
    seat.position.set(cx, 0.31, 12.04);
    seat.castShadow = true;
    seat.receiveShadow = true;
    sofaGroup.add(seat);

    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 0.48, 0.22)), creamFabricMat);
    back.position.set(cx, 0.62, 11.62);
    back.castShadow = true;
    sofaGroup.add(back);

    if (i % 2 === 0) {
      const cushion = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.14)),
        i % 4 === 0 ? terracottaFabricMat : slateFabricMat,
      );
      cushion.position.set(cx + 0.15, 0.56, 11.82);
      cushion.rotation.z = 0.12;
      cushion.rotation.x = -0.18;
      sofaGroup.add(cushion);
    }
  }
  // Vertical left wing of L-sofa (x: 1.9, z: 12.6 to 15.5)
  const sofaBaseV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.16, 3.0)), walnutMat);
  sofaBaseV.position.set(1.9, 0.12, 14.0);
  sofaGroup.add(sofaBaseV);
  for (let i = 0; i < 3; i++) {
    const cz = 13.05 + i * 0.98;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.22, 0.94)), creamFabricMat);
    seat.position.set(1.94, 0.31, cz);
    seat.castShadow = true;
    sofaGroup.add(seat);
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.48, 0.94)), creamFabricMat);
    back.position.set(1.52, 0.62, cz);
    sofaGroup.add(back);
  }
  root.add(sofaGroup);

  // Oval Modern Coffee Table (center of Living Area)
  const coffeeTbl = new THREE.Group();
  coffeeTbl.position.set(5.6, 0, 14.35);
  const tblTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.05, 1.05, 0.06, 24)), marbleMat);
  tblTop.scale.set(1.05, 1, 0.64);
  tblTop.position.y = 0.42;
  tblTop.castShadow = true;
  tblTop.receiveShadow = true;
  coffeeTbl.add(tblTop);
  const tblPedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 0.39, 16)), walnutMat);
  tblPedestal.position.y = 0.195;
  coffeeTbl.add(tblPedestal);
  // Ceramic bowl centerpiece
  const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.14, 0.11, 14)), terracottaFabricMat);
  bowl.position.set(-0.2, 0.5, 0.05);
  coffeeTbl.add(bowl);
  root.add(coffeeTbl);

  // Two Plush Living Area Ottomans (matching the two bottom squares on the blueprint)
  for (const ox of [4.85, 6.25]) {
    const otto = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.38, 0.72)), terracottaFabricMat);
    otto.position.set(ox, 0.21, 16.95);
    otto.castShadow = true;
    otto.receiveShadow = true;
    root.add(otto);
  }

  // Feature Fluted Wood TV Wall + Interactive 85" Big Brother Broadcast Screen on South Wall
  const tvWallPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 3.0, 0.08)), slatWoodMat);
  tvWallPanel.position.set(5.5, 1.6, 19.04);
  root.add(tvWallPanel);

  const tvBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.85, 1.65, 0.09)), darkMetalMat);
  tvBezel.position.set(5.5, 1.72, 18.96);
  root.add(tvBezel);

  const tvMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tvTexture,
      emissive: 0xffffff,
      emissiveMap: textures.tvTexture,
      emissiveIntensity: 0.78,
      roughness: 0.2,
    }),
  );
  const tvScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.7, 1.52)), tvMaterial);
  tvScreen.position.set(5.5, 1.72, 18.905);
  tvScreen.rotation.y = Math.PI;
  registerInteractable(tvScreen, {
    id: 'sys_tv',
    label: '85" House Broadcast Display',
    actionHint: 'Switch Channel',
    kind: 'system',
    targetId: 'tv',
  });
  root.add(tvScreen);

  // Low floating media console beneath TV
  const mediaConsole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 0.38, 0.48)), walnutMat);
  mediaConsole.position.set(5.5, 0.45, 18.78);
  mediaConsole.castShadow = true;
  root.add(mediaConsole);

  // =========================================================================
  // 6. DINING AREA (Exact Angled 12-Seat Dining Table + Linear Pendant!)
  // =========================================================================
  const diningGroup = new THREE.Group();
  diningGroup.position.set(-5.1, 0, 16.2);
  diningGroup.rotation.y = 0.56; // Diagonal orientation matching blueprint!
  root.add(diningGroup);

  const diningTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.09, 1.18)), oakWoodMat);
  diningTop.position.y = 0.78;
  diningTop.castShadow = true;
  diningTop.receiveShadow = true;
  diningGroup.add(diningTop);

  for (const lx of [-1.25, 1.25]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.74, 0.85)), darkMetalMat);
    leg.position.set(lx, 0.37, 0);
    diningGroup.add(leg);
  }
  // 10 Side chairs + 2 head chairs = 12 chairs matching blueprint
  for (let i = 0; i < 5; i++) {
    const cx = -1.45 + i * 0.72;
    const chairN = createDiningChair(oakWoodMat, creamFabricMat);
    chairN.position.set(cx, 0, -0.82);
    diningGroup.add(chairN);

    const chairS = createDiningChair(oakWoodMat, creamFabricMat);
    chairS.position.set(cx, 0, 0.82);
    chairS.rotation.y = Math.PI;
    diningGroup.add(chairS);
  }
  for (const endX of [-2.22, 2.22]) {
    const headChair = createDiningChair(oakWoodMat, terracottaFabricMat);
    headChair.position.set(endX, 0, 0);
    headChair.rotation.y = endX < 0 ? Math.PI / 2 : -Math.PI / 2;
    diningGroup.add(headChair);
  }
  // Suspended architectural brass linear chandelier over the angled table
  const chandelierBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 0.06, 0.08)), brassMat);
  chandelierBar.position.y = 2.38;
  diningGroup.add(chandelierBar);
  for (const rx of [-1.1, 1.1]) {
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6)), brassMat);
    rod.position.set(rx, 2.88, 0);
    diningGroup.add(rod);
  }

  // =========================================================================
  // 7. KITCHEN (North Cabinets, Cyan Pantry/Fridge Wall, Island + 4 Stools)
  // =========================================================================
  // North main kitchen cabinetry + marble countertop
  const kBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 0.88, 0.7)), whiteCabinetMat);
  kBase.position.set(-5.6, 0.44, 10.05);
  kBase.castShadow = true;
  root.add(kBase);
  const kTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.46, 0.06, 0.74)), marbleMat);
  kTop.position.set(-5.6, 0.91, 10.05);
  root.add(kTop);
  // Induction cooktop + overhead stainless range hood
  const cooktop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.03, 0.54)), darkMetalMat);
  cooktop.position.set(-6.8, 0.955, 10.05);
  root.add(cooktop);
  const rangeHood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.55, 0.56)), brushedSteelMat);
  rangeHood.position.set(-6.8, 2.38, 10.05);
  root.add(rangeHood);
  // Upper cabinets
  const kUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.4, 0.78, 0.4)), oakWoodMat);
  kUpper.position.set(-4.3, 2.35, 9.9);
  root.add(kUpper);

  // West Kitchen Pantry & Double-Door Refrigerator (Cyan accented as shaded on blueprint!)
  const fridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 2.15, 1.15)), brushedSteelMat);
  fridge.position.set(-8.62, 1.075, 11.45);
  fridge.castShadow = true;
  root.add(fridge);
  const pantry = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 2.35, 1.35)), cyanCabinetMat);
  pantry.position.set(-8.62, 1.175, 12.82);
  pantry.castShadow = true;
  root.add(pantry);

  // Kitchen Island with Integrated Sink, Interactive Faucet & 4 Round Bar Stools
  const islandBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.0, 0.88, 0.96)), cyanCabinetMat);
  islandBase.position.set(-4.45, 0.44, 11.65);
  islandBase.castShadow = true;
  root.add(islandBase);
  const islandTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.12, 0.07, 1.12)), marbleMat);
  islandTop.position.set(-4.45, 0.915, 11.65);
  root.add(islandTop);

  // Sink basin + gooseneck faucet (interactive running water!)
  const sinkBasin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.04, 0.5)), darkMetalMat);
  sinkBasin.position.set(-5.6, 0.955, 11.62);
  root.add(sinkBasin);
  const faucetNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.36, 10)), brushedSteelMat);
  faucetNeck.position.set(-5.6, 1.12, 11.34);
  root.add(faucetNeck);
  const faucetSpout = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.03, 0.24)), brushedSteelMat);
  faucetSpout.position.set(-5.6, 1.28, 11.45);
  root.add(faucetSpout);
  registerInteractable(faucetNeck, {
    id: 'sys_faucet',
    label: 'Kitchen Island Faucet',
    actionHint: 'Toggle Water',
    kind: 'system',
    targetId: 'faucet',
  });

  const faucetStream = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.012, 0.018, 0.32, 8)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.78,
      }),
    ),
  );
  faucetStream.position.set(-5.6, 1.12, 11.54);
  faucetStream.visible = false;
  root.add(faucetStream);

  // 4 Exact Bar Stools lined up on South side of Kitchen Island
  for (let i = 0; i < 4; i++) {
    const sx = -5.85 + i * 0.92;
    const stool = new THREE.Group();
    stool.position.set(sx, 0, 12.48);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 0.66, 10)), darkMetalMat);
    stem.position.y = 0.33;
    stool.add(stem);
    const baseDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 14)), brushedSteelMat);
    baseDisc.position.y = 0.02;
    stool.add(baseDisc);
    const seat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.08, 16)), oakWoodMat);
    seat.position.y = 0.68;
    seat.castShadow = true;
    stool.add(seat);
    root.add(stool);
  }

  // =========================================================================
  // 8. ELEVATOR ENTRANCE (Metallic Double Sliding Doors + Twin Potted Palms!)
  // =========================================================================
  const elevFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 2.55, 0.22)), brassMat);
  elevFrame.position.set(14.0, 1.275, 5.56);
  root.add(elevFrame);

  const elevLeafGeo = trackGeo(new THREE.BoxGeometry(1.02, 2.42, 0.08));
  const elevatorLeftDoor = new THREE.Mesh(elevLeafGeo, brushedSteelMat);
  elevatorLeftDoor.position.set(13.48, 1.21, 5.66);
  const elevatorRightDoor = new THREE.Mesh(elevLeafGeo, brushedSteelMat);
  elevatorRightDoor.position.set(14.52, 1.21, 5.66);
  root.add(elevatorLeftDoor, elevatorRightDoor);

  // Dark interior cab backdrop behind elevator doors
  const elevCabBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 2.45, 0.12)), darkMetalMat);
  elevCabBack.position.set(14.0, 1.225, 5.48);
  root.add(elevCabBack);

  // Illuminated floor display above elevator doors
  const elevSignTex = makeSignTexture('FLOOR 01 — HOUSE ENTRANCE', '#111827', '#facc15');
  disposables.push(elevSignTex);
  const elevSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.6, 0.36)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: elevSignTex,
        emissive: 0xffffff,
        emissiveMap: elevSignTex,
        emissiveIntensity: 0.65,
      }),
    ),
  );
  elevSign.position.set(14.0, 2.78, 5.68);
  root.add(elevSign);

  // Call Button Panel next to Elevator
  const callPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.36, 0.05)), brushedSteelMat);
  callPanel.position.set(15.32, 1.25, 5.62);
  registerInteractable(callPanel, {
    id: 'sys_elevator',
    label: 'Elevator Entrance Doors',
    actionHint: 'Call / Toggle Doors',
    kind: 'system',
    targetId: 'elevator',
  });
  registerInteractable(elevatorLeftDoor, {
    id: 'sys_elevator',
    label: 'Elevator Entrance Doors',
    actionHint: 'Open / Close Elevator',
    kind: 'system',
    targetId: 'elevator',
  });
  root.add(callPanel);

  // Twin Potted Indoor Palms flanking the Elevator Entrance portal (exact match to blueprint!)
  const palmLeft = createPottedPalm(plantPotMat, soilMat, leafMat);
  palmLeft.position.set(12.15, 0, 10.15);
  const palmRight = createPottedPalm(plantPotMat, soilMat, leafMat);
  palmRight.position.set(15.85, 0, 10.15);
  root.add(palmLeft, palmRight);

  // =========================================================================
  // 9. GYM AREA (Bench, Table, Interactive Treadmill, Dumbbell Rack, Mirror)
  // =========================================================================
  // Lounge table & workout bench matching the blueprint rectangles
  const gymTable = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.42, 0.85)), walnutMat);
  gymTable.position.set(13.8, 0.21, 12.15);
  gymTable.castShadow = true;
  root.add(gymTable);

  const gymBench = new THREE.Group();
  gymBench.position.set(13.8, 0, 14.3);
  const benchPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.14, 0.65)), charcoalFabricMat);
  benchPad.position.y = 0.45;
  benchPad.castShadow = true;
  gymBench.add(benchPad);
  for (const bx of [-0.68, 0.68]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.55)), darkMetalMat);
    leg.position.set(bx, 0.21, 0);
    gymBench.add(leg);
  }
  root.add(gymBench);

  // Interactive Treadmill along South Wall
  const treadmill = new THREE.Group();
  treadmill.position.set(13.8, 0, 18.05);
  const tmDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 0.18, 0.88)), darkMetalMat);
  tmDeck.position.y = 0.12;
  tmDeck.castShadow = true;
  treadmill.add(tmDeck);

  const treadmillBelt = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.68, 0.03, 0.68)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x111419, roughness: 0.72 })),
  );
  treadmillBelt.position.set(-0.1, 0.22, 0);
  treadmill.add(treadmillBelt);

  const tmConsole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 1.18, 0.76)), darkMetalMat);
  tmConsole.position.set(0.84, 0.65, 0);
  treadmill.add(tmConsole);

  const tmDisplay = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 0.28, 0.52)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.9,
      }),
    ),
  );
  tmDisplay.position.set(0.67, 1.18, 0);
  tmDisplay.rotation.z = 0.35;
  treadmill.add(tmDisplay);
  registerInteractable(tmConsole, {
    id: 'sys_treadmill',
    label: 'Gym Treadmill',
    actionHint: 'Start / Stop Belt',
    kind: 'system',
    targetId: 'treadmill',
  });
  root.add(treadmill);

  // Multi-Tier Dumbbell Rack on East Wall + Wall Mirror
  const rack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.86, 1.55)), darkMetalMat);
  rack.position.set(16.0, 0.43, 16.5);
  root.add(rack);
  for (let i = 0; i < 5; i++) {
    const dz = 15.9 + i * 0.3;
    const db = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 8)), brushedSteelMat);
    db.rotation.z = Math.PI / 2;
    db.position.set(15.95, 0.92, dz);
    root.add(db);
  }
  const gymMirror = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 2.2, 4.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xe6eff8, roughness: 0.05, metalness: 0.96 })),
  );
  gymMirror.position.set(16.24, 1.35, 13.8);
  root.add(gymMirror);

  // =========================================================================
  // 10. BATH ROOMS (BATH 1 & BATH 2) + LAUNDRY
  // =========================================================================
  for (const side of [-1, 1]) {
    // Bath 1 (center x=3.25) & Bath 2 (center x=6.95)
    const isLeft = side === -1;
    const showerX = isLeft ? 2.15 : 8.05;
    const vanityX = isLeft ? 3.55 : 6.65;
    const toiletX = isLeft ? 4.6 : 5.6;

    // Corner glass shower enclosure + rain shower column
    const showerPan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 0.08, 1.25)), marbleMat);
    showerPan.position.set(showerX, 0.04, 8.85);
    root.add(showerPan);
    const showerGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 2.15, 0.04)), glassMat);
    showerGlass.position.set(showerX, 1.12, 8.22);
    root.add(showerGlass);
    const showerHead = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12)), brushedSteelMat);
    showerHead.position.set(showerX, 2.28, 9.05);
    root.add(showerHead);

    // Floating vanity + basin + backlit mirror
    const vanity = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.65, 0.56)), oakWoodMat);
    vanity.position.set(vanityX, 0.52, 9.2);
    root.add(vanity);
    const sink = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.12, 14)), marbleMat);
    sink.position.set(vanityX, 0.9, 9.18);
    root.add(sink);
    const mirror = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.05, 0.95, 0.04)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xe8f1f8, roughness: 0.05, metalness: 0.95 })),
    );
    mirror.position.set(vanityX, 1.68, 9.45);
    root.add(mirror);

    // Toilet
    const tank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.72, 0.22)), marbleMat);
    tank.position.set(toiletX, 0.44, 9.35);
    root.add(tank);
    const bowlMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.17, 0.42, 12)), marbleMat);
    bowlMesh.position.set(toiletX, 0.21, 9.02);
    root.add(bowlMesh);
  }

  // Laundry utility sink & 2 front-load washer/dryer units
  const laundrySink = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.88, 0.62)), whiteCabinetMat);
  laundrySink.position.set(8.8, 0.44, 4.42);
  root.add(laundrySink);
  for (const wz of [4.65, 5.55]) {
    const machine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.92, 0.72)), whiteCabinetMat);
    machine.position.set(11.12, 0.46, wz);
    machine.castShadow = true;
    root.add(machine);
    const drum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.06, 16)), darkMetalMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(10.76, 0.48, wz);
    root.add(drum);
  }

  // =========================================================================
  // 11. EXTERNAL DEN & INFRARED SAUNA (Exact Match to Attached Den Photos!)
  // =========================================================================
  // A. Full-Length Bahay Kubo & Bohol Chocolate Hills Painted Mural on West Wall (HViQxC0b0AA8XKw_b636882e.webp)
  const denMuralMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.denMuralColor,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );
  const denWestMural = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14.6, 3.25)), denMuralMat);
  denWestMural.position.set(-16.06, 1.65, 14.5);
  denWestMural.rotation.y = Math.PI / 2;
  root.add(denWestMural);

  // Overhead studio boom microphones & spotlights mounted along top of External Den West wall!
  const micFuzzyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.96 }));
  for (const mz of [8.6, 12.4, 16.0]) {
    const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 8)), darkMetalMat);
    arm.rotation.z = -1.1;
    arm.position.set(-15.78, 3.22, mz);
    root.add(arm);
    const fuzzyMic = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.24, 6, 10)), micFuzzyMat);
    fuzzyMic.rotation.z = -1.1;
    fuzzyMic.position.set(-15.42, 3.12, mz);
    root.add(fuzzyMic);
  }

  // B. Modern Dark-Framed Glass-Front Infrared Sauna Cabin (NW Corner — exact match to HViQxC0b0AA8XKw_b636882e.webp!)
  // Warm glowing cedar interior cladding inside Sauna
  const saunaInteriorBack = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.0, 2.65)),
    floorMaterials.sauna_cedar,
  );
  saunaInteriorBack.position.set(-14.4, 1.35, 4.35);
  root.add(saunaInteriorBack);
  // Glass front sidelight next to Sauna door
  const saunaFrontGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 2.2, 0.05)), glassMat);
  saunaFrontGlass.position.set(-15.4, 1.15, 7.0);
  root.add(saunaFrontGlass);
  // 2-Tier Warm Cedar Sauna Benches + Hot Stone Heater Stove
  const saunaBench1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.12, 0.62)), floorMaterials.sauna_cedar);
  saunaBench1.position.set(-14.4, 0.56, 4.68);
  const saunaBench2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.12, 0.52)), floorMaterials.sauna_cedar);
  saunaBench2.position.set(-14.4, 0.98, 4.52);
  root.add(saunaBench1, saunaBench2);

  const stoveBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.3, 0.76, 12)), darkMetalMat);
  stoveBody.position.set(-13.35, 0.4, 6.25);
  root.add(stoveBody);

  const saunaEmberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b231b,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.8,
      roughness: 0.8,
    }),
  );
  const stoveRocks = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.24, 1)), saunaEmberMat);
  stoveRocks.scale.set(1, 0.55, 1);
  stoveRocks.position.set(-13.35, 0.82, 6.25);
  registerInteractable(stoveBody, {
    id: 'sys_sauna',
    label: 'Sauna Stone Heater',
    actionHint: 'Toggle Steam',
    kind: 'system',
    targetId: 'sauna',
  });
  root.add(stoveRocks);

  // Pooled Steam Puffs rising gently above Sauna Heater
  const saunaSteamGroup = new THREE.Group();
  saunaSteamGroup.position.set(-13.35, 0.95, 6.25);
  const steamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  const steamGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 8));
  for (let i = 0; i < 8; i++) {
    const puff = new THREE.Mesh(steamGeo, steamMat);
    puff.position.set((Math.random() - 0.5) * 0.35, i * 0.22, (Math.random() - 0.5) * 0.35);
    puff.userData.phase = i * 0.78;
    saunaSteamGroup.add(puff);
  }
  root.add(saunaSteamGroup);

  // C. North Patio Nook next to Sauna: Vertical Brown Slatted Wood Wall, Cozy Mint-Cushion Patio Sofa, String Lights & Tropical Plants
  const denNorthSlat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 3.2, 0.08)), slatWoodMat);
  denNorthSlat.position.set(-11.0, 1.65, 4.16);
  root.add(denNorthSlat);

  // Warm glowing patio string fairy lights draped across North patio nook
  const fairyBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffd68a,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
  );
  for (let i = 0; i < 7; i++) {
    const fx = -12.4 + i * 0.46;
    const sag = Math.sin((i / 6) * Math.PI) * 0.22;
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 8)), fairyBulbMat);
    bulb.position.set(fx, 2.75 - sag, 4.35);
    root.add(bulb);
  }

  // Cozy Wooden Patio Sofa with Sage/Mint Cushions & Pink Throw Pillows (exact match to HViQxC0b0AA8XKw_b636882e.webp!)
  const sageCushionMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6ba87c, map: textures.fabricColor, roughness: 0.85 }),
  );
  const pinkPillowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xee85a8, map: textures.fabricColor, roughness: 0.84 }),
  );
  const patioSofaBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.22, 0.84)), oakWoodMat);
  patioSofaBase.position.set(-11.0, 0.22, 4.82);
  const patioSofaSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.42, 0.16, 0.78)), sageCushionMat);
  patioSofaSeat.position.set(-11.0, 0.4, 4.84);
  const patioSofaBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.42, 0.46, 0.18)), sageCushionMat);
  patioSofaBack.position.set(-11.0, 0.68, 4.5);
  const patioPillowL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.34, 0.14)), pinkPillowMat);
  patioPillowL.position.set(-11.85, 0.64, 4.72);
  patioPillowL.rotation.z = 0.16;
  const patioPillowR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.34, 0.14)), pinkPillowMat);
  patioPillowR.position.set(-10.15, 0.64, 4.72);
  patioPillowR.rotation.z = -0.16;
  const patioTable = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.36, 0.56)), whiteCabinetMat);
  patioTable.position.set(-11.0, 0.2, 5.75);
  root.add(patioSofaBase, patioSofaSeat, patioSofaBack, patioPillowL, patioPillowR, patioTable);

  const denNorthPalm = createPottedPalm(plantPotMat, soilMat, leafMat);
  denNorthPalm.position.set(-12.35, 0, 5.35);
  root.add(denNorthPalm);

  // D. 2 Sleek Dark-Charcoal Woven Rattan Sun Lounger Daybeds with Crisp White Pads (HViQxC0b0AA8XKw_b636882e.webp!)
  const rattanDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.74, metalness: 0.08 }),
  );
  const crispWhitePadMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4f5f6, map: textures.fabricColor, roughness: 0.84 }),
  );
  for (let i = 0; i < 2; i++) {
    const lz = 9.95 + i * 1.48;
    const lounger = new THREE.Group();
    lounger.position.set(-11.2, 0, lz);
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.18, 0.32, 0.88)), rattanDarkMat);
    frame.position.y = 0.18;
    frame.castShadow = true;
    lounger.add(frame);
    const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.09, 0.82)), crispWhitePadMat);
    pad.position.set(-0.28, 0.38, 0);
    lounger.add(pad);
    const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.09, 0.82)), crispWhitePadMat);
    backrest.position.set(0.68, 0.56, 0);
    backrest.rotation.z = 0.44;
    lounger.add(backrest);
    root.add(lounger);
  }

  // E. Bright Red Round Pedestal Side Tables with Crisp White Tops (seen in BOTH External Den photos!)
  const brightRedTableMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.34, metalness: 0.22 }),
  );
  for (const [rx, rz] of [
    [-10.45, 13.05],
    [-14.1, 18.8],
  ]) {
    const sideTbl = new THREE.Group();
    sideTbl.position.set(rx, 0, rz);
    const top = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.035, 18)), crispWhitePadMat);
    top.position.y = 0.54;
    sideTbl.add(top);
    const rim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.33, 0.33, 0.025, 18)), brightRedTableMat);
    rim.position.y = 0.52;
    sideTbl.add(rim);
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.5, 10)), brightRedTableMat);
    post.position.y = 0.26;
    sideTbl.add(post);
    const foot1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.04, 0.05)), brightRedTableMat);
    foot1.position.y = 0.02;
    const foot2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.04, 0.46)), brightRedTableMat);
    foot2.position.y = 0.02;
    sideTbl.add(foot1, foot2);
    root.add(sideTbl);
  }

  // F. Lush Vertical Green Ivy Foliage Wall Panels + Dark Slatted Wood Backdrop on South & SE External Den Walls (images__14__8f0a0a89.jpeg!)
  const ivyWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.ivyWallColor,
      bumpMap: textures.ivyWallBump,
      bumpScale: 0.08,
      roughness: 0.82,
    }),
  );
  // Alternating vertical ivy panels & fluted dark wood along South wall (z = 21.84)
  for (const ix of [-15.1, -12.6, -10.1]) {
    const ivy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 3.15, 0.14)), ivyWallMat);
    ivy.position.set(ix, 1.6, 21.82);
    root.add(ivy);
  }
  const denSouthSlats = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 3.15, 0.06)), slatWoodMat);
  denSouthSlats.position.set(-12.7, 1.6, 21.88);
  root.add(denSouthSlats);

  // Slatted Natural Wooden Garden Bench against SW corner + Large Potted Plant (images__14__8f0a0a89.jpeg!)
  const woodBench = new THREE.Group();
  woodBench.position.set(-15.2, 0, 18.6);
  woodBench.rotation.y = Math.PI / 2;
  const benchSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.08, 0.62)), oakWoodMat);
  benchSeat.position.y = 0.42;
  benchSeat.castShadow = true;
  woodBench.add(benchSeat);
  const benchBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.56, 0.08)), oakWoodMat);
  benchBack.position.set(0, 0.72, -0.28);
  benchBack.rotation.x = -0.15;
  woodBench.add(benchBack);
  for (const bx of [-1.1, 0, 1.1]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.58)), oakWoodMat);
    leg.position.set(bx, 0.21, 0);
    woodBench.add(leg);
  }
  root.add(woodBench);

  // White Cushioned Outdoor Sofa with Coral Pillow against East wall (HViQxC0b0AA8XKw_b636882e.webp!)
  const denEastSofa = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.46, 2.55)), crispWhitePadMat);
  denEastSofa.position.set(-9.95, 0.25, 17.6);
  denEastSofa.castShadow = true;
  const denEastPillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.36, 0.42)), terracottaFabricMat);
  denEastPillow.position.set(-9.72, 0.56, 17.0);
  denEastPillow.rotation.z = 0.2;
  root.add(denEastSofa, denEastPillow);

  // 2 White Metal-Framed Outdoor Lounge Chairs + Low Metal/Glass Coffee Table + Corner Tropical Plant (images__14__8f0a0a89.jpeg!)
  const whiteFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.45 }));
  const denChair1 = createArmchair(crispWhitePadMat, whiteFrameMat);
  denChair1.position.set(-14.2, 0, 20.5);
  denChair1.rotation.y = Math.PI - 0.35;
  const denChair2 = createArmchair(crispWhitePadMat, whiteFrameMat);
  denChair2.position.set(-11.4, 0, 20.5);
  denChair2.rotation.y = Math.PI + 0.35;
  const denGlassTbl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.36, 0.52)), darkMetalMat);
  denGlassTbl.position.set(-12.8, 0.2, 20.4);
  const denCornerPlant = createPottedPalm(plantPotMat, soilMat, leafMat);
  denCornerPlant.position.set(-15.35, 0, 20.95);
  const denEastPlant = createPottedPalm(plantPotMat, soilMat, leafMat);
  denEastPlant.position.set(-10.05, 0, 15.65);
  root.add(denChair1, denChair2, denGlassTbl, denCornerPlant, denEastPlant);

  // =========================================================================
  // 12. GIRLS' BEDROOM (Magenta Runners, Purple Accent Wall, Orange Chairs, Emerald Vanity!)
  // =========================================================================
  const whiteSheetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf9f8f5, roughness: 0.84 }));
  const mirrorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6eff8, roughness: 0.06, metalness: 0.94 }));
  const curtainMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeceae3, roughness: 0.92, metalness: 0.0 }),
  );
  const girlsPurpleWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5d46b8, roughness: 0.72, metalness: 0.04 }),
  );
  const emeraldVanityMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d6a3a, roughness: 0.42, metalness: 0.08 }),
  );

  // Signature Violet/Purple Accent Wall & Column framing the Girls' Bedroom entrance (video 00:02–00:03)
  const girlsPurpleAccent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 3.25, 2.5)), girlsPurpleWallMat);
  girlsPurpleAccent.position.set(-1.95, 1.65, 4.4);
  root.add(girlsPurpleAccent);

  // Warm Golden-Cream Side Wall Panels & Long Horizontal Backlit Mirrors above Beds!
  const warmAmberWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.75 }));
  const girlsWestBackdrop = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.2, 3.25)), warmAmberWallMat);
  girlsWestBackdrop.position.set(-9.06, 1.65, 5.3);
  girlsWestBackdrop.rotation.y = Math.PI / 2;
  root.add(girlsWestBackdrop);

  // Long Recessed Horizontal Wall Mirrors along East & West Bed Walls (video 00:03–00:04)
  const girlsMirrorE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 1.05, 5.8)), mirrorMat);
  girlsMirrorE.position.set(-1.94, 1.85, 6.2);
  const girlsMirrorW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 1.05, 4.8)), mirrorMat);
  girlsMirrorW.position.set(-9.02, 1.85, 6.9);
  root.add(girlsMirrorE, girlsMirrorW);

  // 4 East Beds & 3 West Beds with Crisp White Sheets, Black Pillows & Vibrant Magenta Runners!
  const girlsBedZs = [3.6, 5.2, 6.8, 8.4];
  for (const bz of girlsBedZs) {
    const eastBed = createDetailedBed(oakWoodMat, whiteSheetMat, blushFabricMat, blackPillowMat, bedLampMat);
    eastBed.position.set(-3.05, 0, bz);
    eastBed.rotation.y = -Math.PI / 2;
    root.add(eastBed);
  }
  const girlsWestBedZs = [5.4, 6.9, 8.4];
  for (const bz of girlsWestBedZs) {
    const westBed = createDetailedBed(oakWoodMat, whiteSheetMat, blushFabricMat, blackPillowMat, bedLampMat);
    westBed.position.set(-7.95, 0, bz);
    westBed.rotation.y = Math.PI / 2;
    root.add(westBed);
  }

  // 2 Vibrant Orange/Tangerine Lounge Chairs in NW Nook backed by Crisp White Sheer Curtains (video 00:02!)
  const girlsCurtain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.1, 2.85)), curtainMat);
  girlsCurtain.position.set(-8.98, 1.6, 3.05);
  root.add(girlsCurtain);
  for (const cz of [2.5, 3.65]) {
    const ch = createArmchair(terracottaFabricMat, oakWoodMat);
    ch.position.set(-8.2, 0, cz);
    ch.rotation.y = Math.PI / 2 + 0.15;
    root.add(ch);
  }

  // Deep Emerald-Green Vanity Counter + Glowing Hollywood Mirror Bulbs + Trailing Green Ivy along North Wall (video 00:02 & 00:05!)
  const girlsVanityBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 0.86, 0.62)), emeraldVanityMat);
  girlsVanityBase.position.set(-5.5, 0.43, 1.44);
  girlsVanityBase.castShadow = true;
  const girlsVanityTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.48, 0.05, 0.68)), marbleMat);
  girlsVanityTop.position.set(-5.5, 0.88, 1.44);
  const girlsVanityMirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.1, 1.35, 0.05)), mirrorMat);
  girlsVanityMirror.position.set(-5.5, 1.65, 1.15);
  const girlsIvyGarland = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 0.34, 0.18)), ivyWallMat);
  girlsIvyGarland.position.set(-5.5, 2.48, 1.2);
  root.add(girlsVanityBase, girlsVanityTop, girlsVanityMirror, girlsIvyGarland);
  for (let i = 0; i < 12; i++) {
    const bx = -8.25 + i * 0.5;
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.04, 8, 8)), fairyBulbMat);
    bulb.position.set(bx, 2.26, 1.22);
    root.add(bulb);
  }

  // =========================================================================
  // 13. BOYS' BEDROOM (Deep Ocean-Blue Walls, Teal Bed Runners, Red-Orange Chairs!)
  // =========================================================================
  const boysBlueWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x12426e, roughness: 0.72, metalness: 0.06 }),
  );
  // Deep Blue Interior Cladding along West, North & East Boys' walls (video 00:07–00:10)
  const boysWestClad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.5, 3.3)), boysBlueWallMat);
  boysWestClad.position.set(-9.07, 1.65, -3.9);
  boysWestClad.rotation.y = Math.PI / 2;
  const boysNorthClad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.2, 3.3)), boysBlueWallMat);
  boysNorthClad.position.set(-5.5, 1.65, -8.67);
  const boysMirrorE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.95, 7.2)), mirrorMat);
  boysMirrorE.position.set(-1.94, 1.82, -5.0);
  const boysMirrorW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.95, 4.8)), mirrorMat);
  boysMirrorW.position.set(-9.02, 1.82, -6.2);
  root.add(boysWestClad, boysNorthClad, boysMirrorE, boysMirrorW);

  // 5 East Beds & 3 West Beds with Dark Frames, White Sheets, Black Pillows & Deep Teal Bed Runners!
  const boysEastZs = [-7.8, -6.3, -4.8, -3.3, -1.8];
  for (const bz of boysEastZs) {
    const b = createDetailedBed(walnutMat, whiteSheetMat, slateFabricMat, blackPillowMat, bedLampMat);
    b.position.set(-3.05, 0, bz);
    b.rotation.y = -Math.PI / 2;
    root.add(b);
  }
  const boysWestZs = [-7.8, -6.3, -4.8];
  for (const bz of boysWestZs) {
    const b = createDetailedBed(walnutMat, whiteSheetMat, slateFabricMat, blackPillowMat, bedLampMat);
    b.position.set(-7.95, 0, bz);
    b.rotation.y = Math.PI / 2;
    root.add(b);
  }

  // 2 Vibrant Red-Orange Lounge Chairs in SW Nook backed by Crisp White Curtains (video 00:08!)
  const boysCurtain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.1, 3.0)), curtainMat);
  boysCurtain.position.set(-8.98, 1.6, -1.8);
  root.add(boysCurtain);
  for (const cz of [-2.4, -1.15]) {
    const ch = createArmchair(crimsonChairMat, darkMetalMat);
    ch.position.set(-8.2, 0, cz);
    ch.rotation.y = Math.PI / 2 - 0.12;
    root.add(ch);
  }

  // Glowing White-Trimmed Wardrobe Cabinet along South Partition Wall (z = 0.58)
  const boysWardrobe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 2.28, 0.58)), whiteCabinetMat);
  boysWardrobe.position.set(-5.6, 1.14, 0.58);
  boysWardrobe.castShadow = true;
  const boysWardrobeTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.4, 2.25, 0.08)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdff2e8,
        emissive: 0x86efac,
        emissiveIntensity: 0.45,
      }),
    ),
  );
  boysWardrobeTrim.position.set(-3.2, 1.15, 0.27);
  root.add(boysWardrobe, boysWardrobeTrim);

  // =========================================================================
  // 14. STORAGE ROOM (Pastel Peach Walls, Black Ceiling, Green/White Striped Rug, White Cubbies!)
  // =========================================================================
  // Iconic Green & White Striped Woven Runner Rug down the center (video 00:12–00:14!)
  const storageRug = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 0.02, 1.35)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.storageRugColor, roughness: 0.92 })),
  );
  storageRug.position.set(-5.0, 0.015, -10.5);
  storageRug.receiveShadow = true;
  root.add(storageRug);

  // South Wall: Low White Cubby Storage Cabinets with Woven Tan Baskets + Blue Hampers!
  const basketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb99668, roughness: 0.88 }));
  const blueCrateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1557a8, roughness: 0.42 }));
  const lowCabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.78, 0.52)), whiteCabinetMat);
  lowCabinet.position.set(-5.2, 0.39, -9.12);
  lowCabinet.castShadow = true;
  root.add(lowCabinet);
  for (let i = 0; i < 4; i++) {
    const bx = -6.8 + i * 1.06;
    const basket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.32, 0.46)), basketMat);
    basket.position.set(bx, 0.36, -9.16);
    root.add(basket);
  }
  const hamper1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.48, 0.42)), blueCrateMat);
  hamper1.position.set(-3.25, 1.02, -9.12);
  root.add(hamper1);

  // North Wall: Chrome Wire Shelving Unit + Woven Baskets + Blue Utility Cart + Tall Dark Locker/Fridge!
  const wireRack = new THREE.Group();
  wireRack.position.set(-5.9, 0, -11.75);
  for (const px of [-0.72, 0.72]) {
    for (const pz of [-0.26, 0.26]) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 1.95, 8)), brushedSteelMat);
      post.position.set(px, 0.975, pz);
      wireRack.add(post);
    }
  }
  for (const sy of [0.35, 0.95, 1.55]) {
    const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.48, 0.03, 0.56)), brushedSteelMat);
    shelf.position.y = sy;
    wireRack.add(shelf);
    const bsk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.3, 0.42)), basketMat);
    bsk.position.set(sy === 0.95 ? 0.28 : -0.26, sy + 0.17, 0);
    wireRack.add(bsk);
  }
  root.add(wireRack);

  // Blue Rolling Utility Cart & Tall Dark Grey Utility Cabinet
  const blueCart = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.62, 0.58)), blueCrateMat);
  blueCart.position.set(-4.35, 0.38, -11.72);
  blueCart.castShadow = true;
  const darkLocker = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 1.92, 0.68)), charcoalFabricMat);
  darkLocker.position.set(-2.95, 0.96, -11.68);
  darkLocker.castShadow = true;
  root.add(blueCart, darkLocker);

  // =========================================================================
  // 15. CONTROL ROOM (User-Requested Master Operations & Live CCTV Wall!)
  // =========================================================================
  // Sign outside Control Room in Main Corridor
  const ctlSignTex = makeSignTexture('CONTROL ROOM', '#0f172a', '#38bdf8');
  disposables.push(ctlSignTex);
  const ctlSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.15, 0.28)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: ctlSignTex,
        emissive: 0xffffff,
        emissiveMap: ctlSignTex,
        emissiveIntensity: 0.85,
      }),
    ),
  );
  ctlSign.position.set(0.47, 2.58, -6.8);
  ctlSign.rotation.y = -Math.PI / 2;
  root.add(ctlSign);

  // Curved / Angled Broadcast Operations Console Desk
  const deskGroup = new THREE.Group();
  deskGroup.position.set(4.85, 0, -6.8);
  root.add(deskGroup);

  const deskMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.84, 3.6)), darkMetalMat);
  deskMain.position.y = 0.42;
  deskMain.castShadow = true;
  deskMain.receiveShadow = true;
  deskGroup.add(deskMain);

  const deskTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.56, 0.06, 3.74)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.26, metalness: 0.55 })),
  );
  deskTop.position.y = 0.86;
  deskGroup.add(deskTop);

  // Illuminated Lighting & Systems Control Panel (Left Wing of Desk)
  const lightDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.62, 0.12, 1.35)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    ),
  );
  lightDeck.position.set(-0.22, 0.94, 0.85);
  lightDeck.rotation.z = 0.24;
  deskGroup.add(lightDeck);

  // Physical glowing indicator buttons on the Control Room Lighting Deck
  const btnColors = [0x38bdf8, 0x22c55e, 0xfacc15, 0xf97316, 0xef4444];
  for (let i = 0; i < 10; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const btn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.04, 0.14)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: btnColors[row],
          emissive: btnColors[row],
          emissiveIntensity: 1.4,
        }),
      ),
    );
    btn.position.set(-0.34 + col * 0.2, 1.0 + col * 0.04, 0.36 + row * 0.24);
    deskGroup.add(btn);
  }
  registerInteractable(lightDeck, {
    id: 'desk_control_room',
    label: 'Master House Control Console',
    actionHint: 'Open Lights & Systems',
    kind: 'control_desk',
    targetId: 'control_room',
  });

  // Illuminated CCTV Switching Console (Right Wing of Desk)
  const cctvDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.62, 0.12, 1.35)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: 0x10b981,
        emissiveIntensity: 0.5,
        roughness: 0.3,
      }),
    ),
  );
  cctvDeck.position.set(-0.22, 0.94, -0.85);
  cctvDeck.rotation.z = 0.24;
  deskGroup.add(cctvDeck);
  registerInteractable(cctvDeck, {
    id: 'desk_cctv',
    label: 'CCTV Surveillance Deck (14 Cams)',
    actionHint: 'Open Live Cameras',
    kind: 'cctv_desk',
    targetId: 'cctv',
  });

  // 4 Live 3D Wall-Mounted CCTV Monitors facing West toward the operator!
  const controlMonitors: ControlMonitorMesh[] = [];
  const monitorCamIds = ['cam_living', 'cam_confession', 'cam_activity_north', 'cam_corridor'];
  const monitorPositions = [
    { z: -1.15, y: 2.15 },
    { z: 1.15, y: 2.15 },
    { z: -1.15, y: 1.32 },
    { z: 1.15, y: 1.32 },
  ];

  // Video wall mounting frame on East Wall of Control Room (x = 7.15)
  const videoWallBacking = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.14, 2.1, 4.7)),
    darkMetalMat,
  );
  videoWallBacking.position.set(7.16, 1.75, -6.8);
  root.add(videoWallBacking);

  monitorCamIds.forEach((camId, idx) => {
    const mp = monitorPositions[idx];
    const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.78, 1.38)), darkMetalMat);
    bezel.position.set(7.08, mp.y, -6.8 + mp.z);
    root.add(bezel);

    const screenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.3, 0.72)), screenMat);
    screen.position.set(7.03, mp.y, -6.8 + mp.z);
    screen.rotation.y = -Math.PI / 2;
    registerInteractable(screen, {
      id: `monitor_${camId}`,
      label: `Live Monitor (${camId.replace('cam_', '').toUpperCase()})`,
      actionHint: 'Inspect CCTV Feed',
      kind: 'cctv_desk',
      targetId: camId,
    });
    root.add(screen);
    controlMonitors.push({ cameraId: camId, mesh: screen, material: screenMat });
  });

  // Server Racks flanking North & South sides of Control Room
  for (const sz of [-9.45, -4.15]) {
    const rackCabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 2.35, 0.75)), darkMetalMat);
    rackCabinet.position.set(6.4, 1.175, sz);
    root.add(rackCabinet);
    const ledStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.05, 1.8, 0.08)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.5,
        }),
      ),
    );
    ledStrip.position.set(5.9, 1.2, sz);
    root.add(ledStrip);
  }

  // Operator Ergonomic Swivel Chair
  const opChair = createArmchair(charcoalFabricMat, darkMetalMat);
  opChair.position.set(3.45, 0, -6.8);
  opChair.rotation.y = Math.PI / 2;
  root.add(opChair);

  // =========================================================================
  // 16. CONFESSION ROOM (Royal Blue vs. Crimson Red Walls, 3D Woven Wood Lattice + 2025 PBB Eye PNG, Curved Yellow & Teal Sofa!)
  // =========================================================================
  // Royal Blue North Wall Cladding (left side when facing East, matching video 00:20–00:25!)
  const confBlueWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0a3b7a,
      emissive: 0x0b4ea8,
      emissiveIntensity: 0.22,
      roughness: 0.68,
    }),
  );
  const confBlueNorth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.12, 3.32)), confBlueWallMat);
  confBlueNorth.position.set(4.72, 1.66, -15.86);
  const confBlueNorthEast = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.32, 3.32)), confBlueWallMat);
  confBlueNorthEast.position.set(10.68, 1.66, -15.86);
  const confBlueNorthLintel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.3, 0.98)), confBlueWallMat);
  confBlueNorthLintel.position.set(9.4, 2.84, -15.86);
  root.add(confBlueNorth, confBlueNorthEast, confBlueNorthLintel);

  // Crimson Red South Wall Glow Liner (right side when facing East!)
  const confRedGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x99141c,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.22,
      roughness: 0.68,
    }),
  );
  const confRedSouth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.5, 3.32)), confRedGlowMat);
  confRedSouth.position.set(5.95, 1.66, -11.55);
  confRedSouth.rotation.y = Math.PI;
  root.add(confRedSouth);

  // Floor-Mounted Studio Uplight Cans along Blue (North) and Red (South) walls
  const blueLampMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x2563eb, emissiveIntensity: 2.2 }),
  );
  const redLampMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xdc2626, emissiveIntensity: 2.2 }),
  );
  for (const lx of [3.8, 6.8, 9.6]) {
    const canN = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 10)), darkMetalMat);
    canN.position.set(lx, 0.11, -15.62);
    const lensN = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10)), blueLampMat);
    lensN.position.set(lx, 0.23, -15.62);
    root.add(canN, lensN);

    const canS = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 10)), darkMetalMat);
    canS.position.set(lx, 0.11, -11.78);
    const lensS = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10)), redLampMat);
    lensS.position.set(lx, 0.23, -11.78);
    root.add(canS, lensS);
  }

  // Iconic 3D Woven/Staggered Warm Pale-Wood Architectural Lattice Backdrop Wall (East Wall, video 00:22–00:25!)
  const wovenWoodLight = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6cb9e, roughness: 0.56 }));
  const wovenWoodBlueTint = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xbdd4f2, emissive: 0x1d4ed8, emissiveIntensity: 0.25, roughness: 0.55 }),
  );
  const wovenWoodRedTint = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf2c2be, emissive: 0xdc2626, emissiveIntensity: 0.25, roughness: 0.55 }),
  );
  const latticeBacking = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.1, 3.8)), darkMetalMat);
  latticeBacking.position.set(11.18, 1.6, -13.7);
  root.add(latticeBacking);

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      const bz = -15.35 + col * 0.55;
      const by = 0.42 + row * 0.46;
      const protrude = (row + col) % 2 === 0 ? 0.18 : 0.09;
      const blockMat =
        col <= 1 ? wovenWoodBlueTint : col >= 5 ? wovenWoodRedTint : wovenWoodLight;
      const block = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(protrude, 0.36, 0.46)),
        blockMat,
      );
      block.position.set(11.12 - protrude * 0.5, by, bz);
      root.add(block);
    }
  }

  // Glowing Halo Backlight behind the 2025 PBB Eye Logo (controlled by Confession Room Spotlight toggle!)
  const confessionRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xfacc15,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    }),
  );
  const eyeHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.72, 0.045, 10, 32)), confessionRingMat);
  eyeHalo.position.set(10.89, 1.88, -13.7);
  eyeHalo.rotation.y = Math.PI / 2;
  root.add(eyeHalo);

  // Authentic Attached 2025 Pinoy Big Brother Eye Logo PNG mounted prominently on the woven wood centerpiece!
  const confEyeLogo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.15, 1.44)), pbbEyeMat);
  confEyeLogo.position.set(10.84, 1.88, -13.7);
  confEyeLogo.rotation.y = -Math.PI / 2;
  root.add(confEyeLogo);

  // Iconic Curved Yellow-Gold & Teal-Blue Confession Crescent Sofa + Colorful Throw Pillows (video 00:20–00:22!)
  const mustardSofaMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6ad1e, map: textures.fabricColor, roughness: 0.78 }),
  );
  const tealSofaMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0d7a96, map: textures.fabricColor, roughness: 0.78 }),
  );
  const confSofa = new THREE.Group();
  confSofa.position.set(9.05, 0, -13.7);
  // Build 5 gently curved crescent sofa modules facing West (-X)
  for (let i = -2; i <= 2; i++) {
    const seg = new THREE.Group();
    const ang = i * 0.22;
    seg.position.set(-Math.abs(i) * 0.14, 0, i * 0.56);
    seg.rotation.y = -ang;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.42, 0.58)), mustardSofaMat);
    seat.position.y = 0.24;
    seat.castShadow = true;
    seg.add(seat);
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.62, 0.58)), tealSofaMat);
    back.position.set(0.36, 0.62, 0);
    back.castShadow = true;
    seg.add(back);
    confSofa.add(seg);
  }
  // Vibrant Multi-Color Accent Pillows piled along the Confession Sofa (pink, yellow, coral, teal)
  const pillowPalette = [pinkPillowMat, mustardSofaMat, terracottaFabricMat, tealSofaMat, pinkPillowMat];
  pillowPalette.forEach((pMat, idx) => {
    const p = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.34, 0.36)), pMat);
    p.position.set(0.1 - Math.abs(idx - 2) * 0.11, 0.62, -1.0 + idx * 0.5);
    p.rotation.z = -0.22;
    p.rotation.y = (idx - 2) * 0.15;
    confSofa.add(p);
  });
  root.add(confSofa);

  // Soft Tan Organic Oval Rug + Curved Boom Microphone + Beige Vanity Seat & Mint Ceramic Vase (video 00:21!)
  const confOval = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.55, 1.55, 0.025, 28)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xbba484, roughness: 0.92 })),
  );
  confOval.scale.set(1.15, 1, 1.15);
  confOval.position.set(7.45, 0.02, -13.7);
  root.add(confOval);

  // Curved Wood-Finish Boom Microphone Stand in front of Sofa (Interactive Confession Spotlight Switch!)
  const intercomPed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.18, 0.92, 12)), darkMetalMat);
  intercomPed.position.set(7.75, 0.46, -12.65);
  const boomArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.05, 1.25)), darkMetalMat);
  boomArm.position.set(7.95, 0.92, -13.15);
  boomArm.rotation.x = -0.18;
  const micHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 10, 10)), charcoalFabricMat);
  micHead.position.set(7.95, 1.03, -13.72);
  registerInteractable(intercomPed, {
    id: 'sys_confession',
    label: 'Confession Room Microphone',
    actionHint: 'Toggle Spotlight Mode',
    kind: 'system',
    targetId: 'confession',
  });
  root.add(intercomPed, boomArm, micHead);

  // Foreground Beige Curved Stool + Mint-Green Sculptural Ceramic Vase (video 00:21!)
  const confStool = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.38, 0.46, 16)), creamFabricMat);
  confStool.position.set(6.75, 0.23, -13.65);
  const mintVaseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7bcbb4, roughness: 0.26, metalness: 0.08 }));
  const confVase = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 16, 14)), mintVaseMat);
  confVase.scale.set(1, 1.18, 1);
  confVase.position.set(6.85, 0.34, -12.92);
  root.add(confStool, confVase);

  // =========================================================================
  // 17. ACTIVITY AREA (Two-Tone Orange Lower / Lime-Green Upper Walls, Matte Black Truss Ceiling!)
  // =========================================================================
  const activityOrangeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdf5a18, roughness: 0.78, metalness: 0.02 }),
  );
  // Crisp bright orange lower wall band (y = 0..1.72) around all 4 interior walls (matching video 00:16–00:19!)
  const actOrangeN = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(17.6, 1.72)), activityOrangeMat);
  actOrangeN.position.set(4.7, 0.86, -25.67);
  const actOrangeW = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, 1.72)), activityOrangeMat);
  actOrangeW.position.set(-4.07, 0.86, -20.9);
  actOrangeW.rotation.y = Math.PI / 2;
  const actOrangeE = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, 1.72)), activityOrangeMat);
  actOrangeE.position.set(13.47, 0.86, -20.9);
  actOrangeE.rotation.y = -Math.PI / 2;
  root.add(actOrangeN, actOrangeW, actOrangeE);
  // South Activity wall orange band segments cleanly skipping the two doorways ([-1.4..0.2] and [8.8..10.0])
  for (const [xA, xB] of [
    [-4.1, -1.42],
    [0.22, 8.78],
    [10.02, 13.5],
  ]) {
    const seg = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(xB - xA, 1.72)), activityOrangeMat);
    seg.position.set((xA + xB) * 0.5, 0.86, -16.13);
    seg.rotation.y = Math.PI;
    root.add(seg);
  }

  // Overhead matte black industrial steel ceiling trusses spanning the 17.8m wide arena
  for (let tz = -24.2; tz <= -17.6; tz += 2.2) {
    const truss = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.4, 0.24, 0.18)), darkMetalMat);
    truss.position.set(4.7, ACTIVITY_HEIGHT - 0.35, tz);
    root.add(truss);
  }
  // Task Stage Podium on North Wall + PBB Eye Broadcast Emblem
  const stage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.38, 2.2)), darkMetalMat);
  stage.position.set(4.7, 0.19, -24.5);
  stage.receiveShadow = true;
  root.add(stage);

  const arenaEye = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 2.28)), pbbEyeMat);
  arenaEye.position.set(4.7, 3.25, -25.64);
  root.add(arenaEye);

  // =========================================================================
  // 18. ALARM BEACONS (Corridor + Living + Activity for Lockdown Mode)
  // =========================================================================
  const beaconCoords = [
    { x: -0.6, y: 3.18, z: -4.0 },
    { x: 5.5, y: 3.18, z: 9.8 },
    { x: 4.7, y: 5.05, z: -20.5 },
  ];
  for (const bc of beaconCoords) {
    const bMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7f1d1d,
        emissive: 0xef4444,
        emissiveIntensity: 0.08,
        roughness: 0.25,
      }),
    );
    alarmBeacons.push(bMat);
    const dome = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12)), bMat);
    dome.position.set(bc.x, bc.y, bc.z);
    root.add(dome);
  }

  // =========================================================================
  // 19. PHYSICAL 3D CCTV DOME CAMERAS IN ALL 14 ROOMS
  // =========================================================================
  const cctvHousingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.3 }));
  const cctvLensMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.08, metalness: 0.9 }));
  const cctvLedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 }),
  );
  for (const cam of CCTV_CAMERAS) {
    const prop = createCctvCameraProp(cctvHousingMat, cctvLensMat, cctvLedMat);
    prop.position.set(cam.position.x, cam.position.y + 0.18, cam.position.z);
    root.add(prop);
  }

  // =========================================================================
  // 20. INTERACTIVE REAL-TIME PHYSICS PROPS (Balls & Crates)
  // =========================================================================
  const physicsMeshes = new Map<string, THREE.Object3D>();
  for (const prop of initialProps) {
    let mesh: THREE.Mesh;
    if (prop.kind === 'crate') {
      mesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(prop.radius * 1.9, prop.halfHeight * 2, prop.radius * 1.9)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: prop.color,
            bumpMap: textures.oakBump,
            bumpScale: 0.02,
            roughness: 0.68,
            metalness: 0.05,
          }),
        ),
      );
    } else {
      mesh = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(prop.radius, 20, 16)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: prop.color,
            roughness: 0.32,
            metalness: 0.12,
          }),
        ),
      );
    }
    mesh.position.set(prop.x, prop.y, prop.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    registerInteractable(mesh, {
      id: `prop_${prop.id}`,
      label: prop.label,
      actionHint: 'Pick Up / Throw [F]',
      kind: 'physics_prop',
      targetId: prop.id,
    });
    root.add(mesh);
    physicsMeshes.set(prop.id, mesh);
  }

  return {
    root,
    doors,
    roomLights,
    interactables,
    physicsMeshes,
    controlMonitors,
    tvMaterial,
    elevatorLeftDoor,
    elevatorRightDoor,
    saunaEmberMat,
    saunaSteamGroup,
    treadmillBelt,
    faucetStream,
    confessionRingMat,
    alarmBeacons,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
