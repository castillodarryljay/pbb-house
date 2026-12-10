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
import { buildHouseInteractSpots } from './houseInteractSpots';
import { optimizeStaticSceneMeshes } from './sceneOptimizer';
import type { ProceduralTextureBank } from './textures';
import type {
  DoorDef,
  FloorMaterialType,
  InteractPrompt,
  InteractSpot,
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
  interactSpots: InteractSpot[];
  physicsMeshes: Map<string, THREE.Object3D>;
  controlMonitors: ControlMonitorMesh[];
  tvMaterial: THREE.MeshStandardMaterial;
  elevatorLeftDoor: THREE.Mesh;
  elevatorRightDoor: THREE.Mesh;
  elevator2fLeftDoor: THREE.Mesh;
  elevator2fRightDoor: THREE.Mesh;
  saunaEmberMat: THREE.MeshStandardMaterial;
  saunaSteamGroup: THREE.Group;
  treadmillBelt: THREE.Mesh;
  faucetStream: THREE.Mesh;
  cooktopGlow: THREE.Group;
  washerDrum: THREE.Group;
  bath1ShowerStream: THREE.Mesh;
  bath2ShowerStream: THREE.Mesh;
  bath1SinkStream: THREE.Mesh;
  bath2SinkStream: THREE.Mesh;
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
  const fontSize = title.length > 18 ? 32 : title.length > 14 ? 36 : 42;
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66, 464);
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
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.23, 0.54, 14), potMat);
  pot.position.y = 0.27;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 16), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.53;
  g.add(rim);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 12), soilMat);
  soil.position.y = 0.51;
  g.add(soil);

  // Twin slender bamboo-like palm trunks
  for (const [sx, sz, h] of [
    [-0.04, 0, 0.88],
    [0.05, 0.03, 0.72],
  ]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.052, h, 8), soilMat);
    stem.position.set(sx, 0.5 + h * 0.5, sz);
    g.add(stem);
  }

  // Two lush tiers of arched tropical fronds (11 total)
  const tiers: Array<{ y: number; count: number; len: number; pitch: number; offset: number }> = [
    { y: 1.08, count: 6, len: 0.72, pitch: -0.26, offset: 0 },
    { y: 1.32, count: 5, len: 0.56, pitch: -0.52, offset: 0.45 },
  ];
  for (const tier of tiers) {
    for (let i = 0; i < tier.count; i++) {
      const angle = (i / tier.count) * Math.PI * 2 + tier.offset;
      const frond = new THREE.Group();
      frond.position.y = tier.y;
      frond.rotation.y = angle;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, tier.len), leafMat);
      blade.position.set(0, 0.14, tier.len * 0.5);
      blade.rotation.x = tier.pitch;
      frond.add(blade);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.015, tier.len * 0.62), leafMat);
      tip.position.set(0, 0.15, tier.len * 1.12);
      tip.rotation.x = 0.34;
      frond.add(tip);
      g.add(frond);
    }
  }
  return g;
}

/**
 * Build a composite modern bed with upholstered platform base, trim headboard,
 * plush rounded duvet, draped foot runner, contrast pillows, and reading lamp.
 */
function createDetailedBed(
  woodMat: THREE.Material,
  duvetMat: THREE.Material,
  runnerMat: THREE.Material,
  pillowMat: THREE.Material,
  lampGlowMat: THREE.Material,
  accentPillowMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  // Solid upholstered/wooden platform box base (1.12m wide x 2.04m long)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 2.04), woodMat);
  frame.position.y = 0.16;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  // Recessed dark shadow plinth underneath base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 1.94), pillowMat);
  plinth.position.y = 0.03;
  g.add(plinth);

  // Headboard at -Z end with subtle horizontal bolster pad
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.94, 0.09), woodMat);
  headboard.position.set(0, 0.5, -1.0);
  headboard.castShadow = true;
  g.add(headboard);

  // Plush mattress & comforter body + rounded front bolster fold
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 1.94), duvetMat);
  mattress.position.set(0, 0.42, 0.01);
  mattress.receiveShadow = true;
  g.add(mattress);

  const duvetFold = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 1.06, 10), duvetMat);
  duvetFold.rotation.z = Math.PI / 2;
  duvetFold.position.set(0, 0.43, 0.96);
  g.add(duvetFold);

  // Signature horizontal colored bed runner draped across the lower half
  const runnerTop = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.052, 0.74), runnerMat);
  runnerTop.position.set(0, 0.548, 0.34);
  runnerTop.castShadow = true;
  g.add(runnerTop);
  for (const sx of [-0.545, 0.545]) {
    const drape = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.74), runnerMat);
    drape.position.set(sx, 0.43, 0.34);
    g.add(drape);
  }

  // Softly angled main pillows (twin side-by-side pillows)
  for (const px of [-0.24, 0.24]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.36), pillowMat);
    pillow.position.set(px, 0.59, -0.68);
    pillow.rotation.x = 0.16;
    g.add(pillow);
  }

  // Accent front throw pillow
  const accentPillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.14, 0.22),
    accentPillowMat ?? duvetMat,
  );
  accentPillow.position.set(0, 0.58, -0.44);
  accentPillow.rotation.x = 0.22;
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
 * Build an outdoor white wire-frame metal lounge chair with tufted cushions
 * (matching External Den reference frames 13 & 14!).
 */
function createWireLoungeChair(
  frameMat: THREE.Material,
  cushionMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  // Tubular metal sled runners & vertical posts
  for (const sx of [-0.36, 0.36]) {
    const runner = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.76, 8), frameMat);
    runner.rotation.x = Math.PI / 2;
    runner.position.set(sx, 0.03, 0);
    g.add(runner);
    const frontLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 8), frameMat);
    frontLeg.position.set(sx, 0.28, 0.34);
    g.add(frontLeg);
    const backLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 8), frameMat);
    backLeg.position.set(sx, 0.38, -0.34);
    g.add(backLeg);
    const armRail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8), frameMat);
    armRail.rotation.x = Math.PI / 2;
    armRail.position.set(sx, 0.54, 0);
    g.add(armRail);
  }
  // Open wire backrest bars
  for (let i = 0; i < 4; i++) {
    const bx = -0.24 + i * 0.16;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.56, 6), frameMat);
    bar.position.set(bx, 0.54, -0.34);
    bar.rotation.x = -0.14;
    g.add(bar);
  }
  // Plush outdoor seat & back cushions
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.66), cushionMat);
  seat.position.set(0, 0.34, 0.02);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.13), cushionMat);
  back.position.set(0, 0.58, -0.24);
  back.rotation.x = -0.16;
  back.castShadow = true;
  g.add(back);
  return g;
}

/**
 * Build an authentic 5-spindle emerald wooden dining chair with arched top rail
 * (matching reference frame 04_kitchen_counter_dining_view1.jpg!).
 */
function createDiningChair(
  woodMat: THREE.Material,
  cushionMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (const lx of [-0.19, 0.19]) {
    for (const lz of [-0.19, 0.19]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.014, 0.45, 8), woodMat);
      leg.position.set(lx, 0.225, lz);
      g.add(leg);
    }
  }
  // Cross stretchers between legs for sturdy realism
  const stretchL = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.38, 6), woodMat);
  stretchL.rotation.x = Math.PI / 2;
  stretchL.position.set(-0.19, 0.16, 0);
  const stretchR = stretchL.clone();
  stretchR.position.x = 0.19;
  g.add(stretchL, stretchR);

  // Contoured wooden seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.055, 0.44), cushionMat);
  seat.position.y = 0.46;
  seat.castShadow = true;
  g.add(seat);

  // Outer curved stiles + 5 turned vertical spindles + arched top crest rail
  for (const sx of [-0.205, 0.205]) {
    const stile = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.44, 8), woodMat);
    stile.position.set(sx, 0.68, -0.2);
    stile.rotation.x = -0.08;
    g.add(stile);
  }
  for (let i = 0; i < 5; i++) {
    const px = -0.14 + i * 0.07;
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.38, 6), woodMat);
    spindle.position.set(px, 0.67, -0.21);
    spindle.rotation.x = -0.08;
    g.add(spindle);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.045), woodMat);
  topRail.position.set(0, 0.89, -0.22);
  g.add(topRail);
  return g;
}

/**
 * Build a sculptural 5-petal plush flower cushion (Confession Room signature prop!).
 */
function createFlowerCushion(
  petalMat: THREE.Material,
  centerMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), petalMat);
    petal.scale.set(1.05, 1.05, 0.52);
    petal.position.set(Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0);
    g.add(petal);
  }
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), centerMat);
  center.scale.set(1, 1, 0.62);
  center.position.z = 0.025;
  g.add(center);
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
        bumpScale: 0.015,
        roughnessMap: textures.oakRoughness,
        roughness: 0.42,
        metalness: 0.06,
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
        bumpScale: 0.022,
        roughness: 0.82,
        metalness: 0.02,
      }),
    ),
    sauna_cedar: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.saunaColor,
        roughness: 0.68,
        metalness: 0.03,
      }),
    ),
    gym_rubber: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.gymColor,
        roughness: 0.84,
        metalness: 0.04,
      }),
    ),
    arena_court: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.arenaColor,
        roughness: 0.38,
        metalness: 0.06,
      }),
    ),
    control_tile: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.controlTileColor,
        roughness: 0.36,
        metalness: 0.26,
      }),
    ),
    bath_tile: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.bathTileColor,
        roughness: 0.26,
        metalness: 0.09,
      }),
    ),
  };

  const oakWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc59256,
      bumpMap: textures.oakBump,
      bumpScale: 0.012,
      roughness: 0.44,
      metalness: 0.05,
    }),
  );
  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b3120,
      bumpMap: textures.oakBump,
      bumpScale: 0.01,
      roughness: 0.44,
      metalness: 0.06,
    }),
  );
  const creamFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3dacb,
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const blushFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc40e6a, // Girls' Bedroom signature magenta/fuchsia bed runners
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      roughness: 0.8,
      metalness: 0.0,
    }),
  );
  const slateFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b6c7a, // Boys' Bedroom signature deep teal comforters (18_boys_bedroom_view1.jpg)
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      roughness: 0.8,
      metalness: 0.02,
    }),
  );
  const terracottaFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe45c1c, // Vibrant orange/tangerine lounge chairs
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      roughness: 0.8,
      metalness: 0.0,
    }),
  );
  const crimsonChairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9361e, // Boys' Bedroom bright red-orange lounge chairs
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );
  const blackPillowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e26,
      bumpMap: textures.fabricBump,
      bumpScale: 0.012,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const bedroomFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.bedroomFloorColor,
      bumpMap: textures.bedroomFloorBump,
      bumpScale: 0.014,
      roughness: 0.44,
      metalness: 0.05,
    }),
  );
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowTex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  const contactShadowGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  const addContactShadow = (x: number, z: number, w: number, d: number, rotY = 0) => {
    const m = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -rotY;
    m.scale.set(w, d, 1);
    m.position.set(x, 0.008, z);
    root.add(m);
  };
  const pbbEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pbbEyeTexture,
      emissive: 0xffffff,
      emissiveMap: textures.pbbEyeTexture,
      emissiveIntensity: 0.62,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.22,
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
      // Video 00:04–00:56: Exposed matte black studio ceilings across ALL open main rooms, laundry, corridor, storage, activity & confession!
      const useDarkCeiling =
        room.id !== 'girls_bedroom' &&
        room.id !== 'boys_bedroom' &&
        room.id !== 'elevator' &&
        room.id !== 'sauna';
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
        emissiveIntensity: 1.65,
        roughness: 0.22,
      }),
    );
    const fixtureMeshes: THREE.Mesh[] = [];
    const cols = w > 7 ? 2 : 1;
    const rows = d > 8 ? 3 : d > 5 ? 2 : 1;
    const isMainStudioGrid =
      room.id === 'living' ||
      room.id === 'dining' ||
      room.id === 'kitchen' ||
      room.id === 'gym' ||
      room.id === 'laundry';
    const panelW = room.id === 'corridor' ? 0.52 : Math.min(1.85, w * 0.26);
    const panelD = room.id === 'corridor' ? 2.2 : Math.min(1.65, d * 0.24);
    const fixGeo = trackGeo(new THREE.BoxGeometry(panelW, 0.05, panelD));

    for (let ix = 0; ix < cols; ix++) {
      for (let iz = 0; iz < rows; iz++) {
        const fx = room.bounds.minX + ((ix + 0.5) / cols) * w;
        const fz = room.bounds.minZ + ((iz + 0.5) / rows) * d;
        const housing = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(panelW + 0.14, 0.08, panelD + 0.14)),
          darkMetalMat,
        );
        housing.position.set(fx, room.ceilingHeight - 0.04, fz);
        root.add(housing);

        const panel = new THREE.Mesh(fixGeo, fixtureMat);
        panel.position.set(fx, room.ceilingHeight - 0.085, fz);
        root.add(panel);
        fixtureMeshes.push(panel);

        // Signature PBB 3.0 hollow white glowing rectangular LED ceiling light tubes around panels!
        if (isMainStudioGrid) {
          const fw = Math.min(w / cols - 0.55, 3.6);
          const fd = Math.min(d / rows - 0.55, 2.7);
          const tubeY = room.ceilingHeight - 0.12;
          const barN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(fw, 0.045, 0.055)), fixtureMat);
          barN.position.set(fx, tubeY, fz - fd * 0.5);
          const barS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(fw, 0.045, 0.055)), fixtureMat);
          barS.position.set(fx, tubeY, fz + fd * 0.5);
          const barW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.045, fd)), fixtureMat);
          barW.position.set(fx - fw * 0.5, tubeY, fz);
          const barE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.045, fd)), fixtureMat);
          barE.position.set(fx + fw * 0.5, tubeY, fz);
          root.add(barN, barS, barW, barE);
        }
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

    // Solid door frame jambs (crisp white trim for Bath 1 & Bath 2 alcove doors matching real PBB photo)
    const isBathDoor = d.id === 'door_bath1' || d.id === 'door_bath2';
    const frameMat = isBathDoor ? whiteCabinetMat : darkMetalMat;
    const jambGeo = trackGeo(new THREE.BoxGeometry(0.08, d.height + 0.06, 0.28));
    const leftJamb = new THREE.Mesh(jambGeo, frameMat);
    leftJamb.position.set(0.02, (d.height + 0.06) * 0.5, 0);
    doorGroup.add(leftJamb);
    const rightJamb = new THREE.Mesh(jambGeo, frameMat);
    rightJamb.position.set(d.width - 0.02, (d.height + 0.06) * 0.5, 0);
    doorGroup.add(rightJamb);
    if (isBathDoor) {
      const topTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(d.width + 0.08, 0.09, 0.28)), whiteCabinetMat);
      topTrim.position.set(d.width * 0.5, d.height + 0.04, 0);
      doorGroup.add(topTrim);
    }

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
        : d.id === 'door_activity'
          ? oakWoodMat // Warm natural wood double doors matching activity_area__wooden_door.jpg!
          : trackMat(
              new THREE.MeshStandardMaterial({
                color: d.color,
                roughness: 0.42,
                metalness: 0.14,
              }),
            );

    if (d.kind === 'sliding_double') {
      const halfW = d.width * 0.5 - 0.03;
      const leafGeo = trackGeo(new THREE.BoxGeometry(halfW, d.height - 0.04, 0.06));
      // Video 00:10 & 00:28: External Den double doors are pastel mint/aqua with tall vertical chrome handles!
      const leftLeaf = new THREE.Mesh(leafGeo, leafMat);
      leftLeaf.position.set(halfW * 0.5 + 0.02, d.height * 0.5, 0);
      leftLeaf.castShadow = true;

      const rightLeaf = new THREE.Mesh(leafGeo, leafMat);
      rightLeaf.position.set(d.width - halfW * 0.5 - 0.02, d.height * 0.5, 0);
      rightLeaf.castShadow = true;

      // Vertical chrome pull bars on both sides of sliding double doors
      const handleLen = d.id === 'door_external_den' ? 1.05 : 0.48;
      for (const leaf of [leftLeaf, rightLeaf]) {
        for (const side of [-1, 1]) {
          const handle = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.016, 0.016, handleLen, 8)),
            brushedSteelMat,
          );
          handle.position.set(leaf === leftLeaf ? halfW * 0.42 : -halfW * 0.42, 0.02, side * 0.055);
          leaf.add(handle);
        }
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
    { roomId: 'living', x: 1.55, z: 9.78, rotY: 0 },
    { roomId: 'kitchen', x: -2.0, z: 9.72, rotY: 0 },
    { roomId: 'girls_bedroom', x: -1.92, z: 3.35, rotY: -Math.PI / 2 },
    { roomId: 'boys_bedroom', x: -1.92, z: -1.75, rotY: -Math.PI / 2 },
    { roomId: 'storage', x: -1.92, z: -9.25, rotY: -Math.PI / 2 },
    { roomId: 'control_room', x: 30.85, z: 5.52, rotY: 0 },
    { roomId: 'confession', x: 0.72, z: -13.6, rotY: Math.PI / 2 },
    { roomId: 'activity', x: 0.55, z: -16.12, rotY: Math.PI },
    { roomId: 'bathrooms', x: 1.55, z: 6.08, rotY: Math.PI },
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
  // East Corridor mural strip (continuous from Confession Door to Bath Hall z=4.0 — encircled wall & 1F Control Room removed!)
  const eastCorStrips: Array<[number, number]> = [[-13.8, 3.85]];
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

  // White/Cream Upper Hallway Beam with Left Curved Haunch — right post removed and upper beam extended cleanly to connect into Bath 1 West wall (x = 1.4)!
  const corArchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f4f6, roughness: 0.55 }));
  const beamSpanW = 3.22; // From corridor West wall (x = -1.80) across walkway to Bath West side wall (x = +1.42)
  const archH = 1.05; // Top flush with ceiling (2.35 + 1.05 = 3.40)
  const beamDropY = 0.68; // Underside of extended horizontal upper beam (y = 3.03)
  const archShape = new THREE.Shape();
  archShape.moveTo(0, 0);
  archShape.lineTo(0, archH);
  archShape.lineTo(beamSpanW, archH);
  archShape.lineTo(beamSpanW, beamDropY);
  archShape.lineTo(1.2, beamDropY);
  archShape.absellipse(1.2, 0, 1.06, beamDropY, Math.PI * 0.5, Math.PI, false, 0);
  archShape.lineTo(0, 0);
  const corArchGeo = trackGeo(
    new THREE.ExtrudeGeometry(archShape, { depth: 0.24, bevelEnabled: false, curveSegments: 24 }),
  );
  const corArchMesh = new THREE.Mesh(corArchGeo, corArchMat);
  corArchMesh.position.set(-1.8, 2.35, 9.4);
  root.add(corArchMesh);
  // Left jamb ONLY (flush against corridor West wall x = -1.73; right vertical post removed for an open hallway!)
  const corLeftJamb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.35, 0.24)), corArchMat);
  corLeftJamb.position.set(-1.73, 1.175, 9.52);
  root.add(corLeftJamb);

  // Warm Architectural Wall Sconces flush-mounted onto solid Corridor Mural walls (never in open doorways!)
  const warmSconceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff4d6,
      emissive: 0xffcf7a,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    }),
  );
  const addWallSconce = (
    x: number,
    y: number,
    z: number,
    wallAxis: 'x' | 'z',
    inwardSign: 1 | -1,
    glowMat: THREE.Material,
  ) => {
    // Wall-mounted backplate sits flush on the wall face; fixture body projects strictly inward into the room
    const depth = 0.08;
    const width = 0.1;
    const bx = wallAxis === 'x' ? x + inwardSign * (depth * 0.5 - 0.01) : x;
    const bz = wallAxis === 'z' ? z + inwardSign * (depth * 0.5 - 0.01) : z;
    const housingGeo =
      wallAxis === 'x'
        ? trackGeo(new THREE.BoxGeometry(depth, 0.28, width))
        : trackGeo(new THREE.BoxGeometry(width, 0.28, depth));
    const glowGeo =
      wallAxis === 'x'
        ? trackGeo(new THREE.BoxGeometry(depth - 0.02, 0.036, width - 0.02))
        : trackGeo(new THREE.BoxGeometry(width - 0.02, 0.036, depth - 0.02));
    const backplateGeo =
      wallAxis === 'x'
        ? trackGeo(new THREE.BoxGeometry(0.02, 0.32, width + 0.04))
        : trackGeo(new THREE.BoxGeometry(width + 0.04, 0.32, 0.02));
    const backplate = new THREE.Mesh(backplateGeo, darkMetalMat);
    backplate.position.set(x, y, z);
    const housing = new THREE.Mesh(housingGeo, darkMetalMat);
    housing.position.set(bx, y, bz);
    const glowTop = new THREE.Mesh(glowGeo, glowMat);
    glowTop.position.set(bx, y + 0.155, bz);
    const glowBot = new THREE.Mesh(glowGeo, glowMat);
    glowBot.position.set(bx, y - 0.155, bz);
    root.add(backplate, housing, glowTop, glowBot);
  };

  // East Corridor solid mural wall (x = 0.47, runs z ∈ [-13.8, 3.85] — strictly stops before Bath/Laundry opening at z=4.0!)
  for (const sz of [-12.4, -7.2, -3.2, 1.2]) {
    addWallSconce(0.47, 2.15, sz, 'x', -1, warmSconceMat);
  }
  // West Corridor solid mural wall (x = -1.67, solid stretches [-15.8..-11.0], [-9.4..-1.6], [3.2..9.4])
  for (const sz of [-13.0, -5.5, 6.2]) {
    addWallSconce(-1.67, 2.15, sz, 'x', 1, warmSconceMat);
  }

  // Exposed Matte-Black Studio HVAC Ceiling Ducts mounted flush against the 3.4m open dark ceilings
  const hvacDuctMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22.0, 0.24, 0.42)), darkMetalMat);
  hvacDuctMain.position.set(3.2, 3.28, 13.4);
  const hvacDuctCorridor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.22, 23.0)), darkMetalMat);
  hvacDuctCorridor.position.set(-0.6, 3.29, -4.0);
  root.add(hvacDuctMain, hvacDuctCorridor);

  // =========================================================================
  // 5. LIVING AREA (Exact PBB 3.0 Redesign: Lemon-Yellow L-Sofa, Lime Ottomans, Pegboard Giant PBB Eye Wall, Cobalt Grid & Hex Mirror!)
  // =========================================================================
  const pegboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pegboardColor,
      bumpMap: textures.pegboardBump,
      bumpScale: 0.025,
      roughness: 0.68,
      metalness: 0.02,
    }),
  );
  const blueGridMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.blueGridWallColor,
      roughness: 0.52,
      metalness: 0.06,
    }),
  );
  const yellowSofaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf2dd29, // Iconic vibrant lemon-yellow modular sofa (video 00:08–00:26!)
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.015,
      roughness: 0.8,
      metalness: 0.0,
    }),
  );
  const limeOttomanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7ec824, // Bright lime-green tufted ottomans (video 00:08, 00:13!)
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );
  const turquoisePillowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16a39a, map: textures.fabricColor, bumpMap: textures.fabricBump, bumpScale: 0.012, roughness: 0.82 }),
  );
  const emeraldPillowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f7a4b, map: textures.fabricColor, bumpMap: textures.fabricBump, bumpScale: 0.012, roughness: 0.8 }),
  );
  const brightWhitePillowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf7f7f5, map: textures.fabricColor, bumpMap: textures.fabricBump, bumpScale: 0.012, roughness: 0.84 }),
  );
  const orangeThrowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf05a1f, map: textures.fabricColor, bumpMap: textures.fabricBump, bumpScale: 0.014, roughness: 0.86 }),
  );
  const royalBlueSofaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1745a8, // Deep royal-blue velvet lounge sofa (02_living_area_blue_sofa_corner_view1.jpg!)
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.015,
      roughness: 0.74,
      metalness: 0.04,
    }),
  );
  const hexMirrorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4e2ee, roughness: 0.04, metalness: 0.96 }),
  );

  // A. North Feature Wall behind Yellow Sofa: Warm Birch Pegboard + Recessed Cove Downlight Soffit + GIANT Glowing 2025 PBB Eye! (06_living_area_yellow_sofa_pegboard_wall_view1.jpg)
  const livingPegboardWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.2, 3.3, 0.08)),
    pegboardMat,
  );
  livingPegboardWall.position.set(4.8, 1.65, 9.74);
  root.add(livingPegboardWall);

  // Warm birch recessed soffit beam with 4 glowing circular downlights washing the pegboard & PBB Eye!
  const pegSoffit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.24, 0.16, 0.56)), oakWoodMat);
  pegSoffit.position.set(4.8, 3.26, 9.98);
  root.add(pegSoffit);
  for (const dx of [2.4, 4.0, 5.6, 7.2]) {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12)), warmSconceMat);
    pot.position.set(dx, 3.17, 10.02);
    root.add(pot);
  }

  // Giant glowing 2025 PBB Eye centerpiece mounted directly on the Pegboard Wall!
  const livingEyeHalo = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(1.18, 32)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff8dc,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.3,
      }),
    ),
  );
  livingEyeHalo.position.set(4.9, 1.85, 9.79);
  const livingGiantEye = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.15, 2.02)), pbbEyeMat);
  livingGiantEye.position.set(4.9, 1.85, 9.82);
  root.add(livingEyeHalo, livingGiantEye);

  // Soft AO floor contact shadows grounding the Yellow L-Sofa, Coffee Table, and Ottomans
  addContactShadow(5.25, 12.0, 8.2, 1.55);
  addContactShadow(1.9, 14.0, 1.55, 3.5);
  addContactShadow(5.6, 14.35, 2.75, 1.65);
  addContactShadow(4.85, 16.95, 1.48, 1.12);
  addContactShadow(6.25, 16.95, 1.48, 1.12);

  // Colorful Multi-Stripe Woven Area Rug under Yellow Sofa & Coffee Table (video 00:18, 00:25)
  const stripedRugMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.stripedRugColor,
      roughness: 0.92,
    }),
  );
  const livingRug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 0.022, 5.2)), stripedRugMat);
  livingRug.position.set(5.4, 0.022, 14.35);
  livingRug.receiveShadow = true;
  root.add(livingRug);

  // B. Iconic Bright LEMON-YELLOW Curved L-Shaped Modular Sectional Sofa! (video 00:08–00:27)
  const sofaGroup = new THREE.Group();
  const sofaBaseH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.14, 1.06)), darkMetalMat);
  sofaBaseH.position.set(5.25, 0.09, 12.0);
  sofaGroup.add(sofaBaseH);

  const pillowMats = [emeraldPillowMat, turquoisePillowMat, brightWhitePillowMat, orangeThrowMat];
  for (let i = 0; i < 7; i++) {
    const cx = 2.0 + i * 1.07;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.04, 0.28, 1.0)), yellowSofaMat);
    seat.position.set(cx, 0.31, 12.04);
    seat.castShadow = true;
    seat.receiveShadow = true;
    sofaGroup.add(seat);

    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.04, 0.54, 0.24)), yellowSofaMat);
    back.position.set(cx, 0.64, 11.62);
    back.castShadow = true;
    sofaGroup.add(back);

    // Colorful emerald, turquoise, white round & orange pillows matching video 00:18 & 00:26!
    const pMat = pillowMats[i % pillowMats.length];
    if (i % 3 === 2) {
      const roundPillow = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.13, 14)), pMat);
      roundPillow.rotation.x = Math.PI / 2 - 0.2;
      roundPillow.position.set(cx + 0.12, 0.6, 11.84);
      sofaGroup.add(roundPillow);
    } else {
      const sqPillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.4, 0.15)), pMat);
      sqPillow.position.set(cx + (i % 2 === 0 ? -0.14 : 0.16), 0.62, 11.83);
      sqPillow.rotation.z = i % 2 === 0 ? 0.1 : -0.12;
      sqPillow.rotation.x = -0.18;
      sofaGroup.add(sqPillow);
    }
  }
  // Vertical left wing of Yellow L-Sofa + draped orange throw blanket on rounded corner!
  const sofaBaseV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.14, 3.0)), darkMetalMat);
  sofaBaseV.position.set(1.9, 0.09, 14.0);
  sofaGroup.add(sofaBaseV);
  for (let i = 0; i < 3; i++) {
    const cz = 13.05 + i * 0.98;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.28, 0.96)), yellowSofaMat);
    seat.position.set(1.94, 0.31, cz);
    seat.castShadow = true;
    sofaGroup.add(seat);
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.54, 0.96)), yellowSofaMat);
    back.position.set(1.52, 0.64, cz);
    sofaGroup.add(back);
    const wingPillow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.15, 0.38, 0.42)),
      i === 1 ? turquoisePillowMat : brightWhitePillowMat,
    );
    wingPillow.position.set(1.74, 0.62, cz);
    wingPillow.rotation.z = 0.18;
    sofaGroup.add(wingPillow);
  }
  // Draped vibrant coral-orange throw blanket over the rounded sofa corner (video 00:25!)
  const sofaThrow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.62, 0.44)), orangeThrowMat);
  sofaThrow.position.set(1.72, 0.52, 15.32);
  sofaThrow.rotation.y = 0.25;
  sofaGroup.add(sofaThrow);
  root.add(sofaGroup);

  // Sleek Blond-Wood Modern Oval Coffee Table (center of Living Area, video 00:26)
  const coffeeTbl = new THREE.Group();
  coffeeTbl.position.set(5.6, 0, 14.35);
  const tblTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 0.055, 24)), oakWoodMat);
  tblTop.scale.set(1.15, 1, 0.6);
  tblTop.position.y = 0.41;
  tblTop.castShadow = true;
  tblTop.receiveShadow = true;
  coffeeTbl.add(tblTop);
  for (const [lx, lz] of [
    [-0.65, -0.28],
    [0.65, -0.28],
    [-0.65, 0.28],
    [0.65, 0.28],
  ]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.025, 0.39, 8)), oakWoodMat);
    leg.position.set(lx, 0.195, lz);
    coffeeTbl.add(leg);
  }
  const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.14, 0.11, 14)), orangeThrowMat);
  bowl.position.set(-0.2, 0.49, 0.05);
  coffeeTbl.add(bowl);
  root.add(coffeeTbl);

  // C. Two Iconic Bright LIME-GREEN Tufted Ottomans (video 00:08 & 00:13!)
  for (const ox of [4.85, 6.25]) {
    const ottoGroup = new THREE.Group();
    ottoGroup.position.set(ox, 0, 16.95);
    const ottoBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.42, 0.82)), limeOttomanMat);
    ottoBody.position.y = 0.22;
    ottoBody.castShadow = true;
    ottoBody.receiveShadow = true;
    ottoGroup.add(ottoBody);
    // Subtle tufted cushion seam bands
    for (const sx of [-0.32, 0.32]) {
      const seam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.02, 0.82)), darkMetalMat);
      seam.position.set(sx, 0.435, 0);
      ottoGroup.add(seam);
    }
    root.add(ottoGroup);
  }

  // D. South Living Wall: 85" Flatscreen TV, Cobalt-Blue Slatted/Grid Recessed Panel, Mint-Cream Striped Wall & Hexagonal Mirror (video 00:08–00:10!)
  const tvBezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.85, 1.65, 0.09)), darkMetalMat);
  tvBezel.position.set(6.2, 1.78, 19.01);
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
  tvScreen.position.set(6.2, 1.78, 18.955);
  tvScreen.rotation.y = Math.PI;
  registerInteractable(tvScreen, {
    id: 'sys_tv',
    label: '85" House Broadcast Display',
    actionHint: 'Switch Channel',
    kind: 'system',
    targetId: 'tv',
  });
  root.add(tvScreen);

  // Cobalt-blue recessed grid accent wall section next to TV (video 00:08–00:09!)
  const southBlueGrid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 3.28, 0.08)), blueGridMat);
  southBlueGrid.position.set(2.4, 1.64, 19.04);
  root.add(southBlueGrid);
  const southMirrorInset = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.92, 0.06)), hexMirrorGlassMat);
  southMirrorInset.position.set(2.4, 1.92, 18.98);
  root.add(southMirrorInset);

  // Mint-green & warm cream vertical striped wall transitioning into Dining (video 00:08–00:10!)
  const mintStripeMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.mintStripeWallColor, roughness: 0.78 }),
  );
  const southMintWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.8, 3.3)), mintStripeMat);
  southMintWall.position.set(-4.2, 1.65, 19.07);
  southMintWall.rotation.y = Math.PI;
  root.add(southMintWall);

  // Signature Black-Framed Beveled Hexagonal Mirror on the Mint Striped Wall (video 00:09–00:10!)
  const hexFrameS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.75, 1.48, 0.07)), darkMetalMat);
  hexFrameS.position.set(-1.3, 1.82, 19.03);
  const hexGlassS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.58, 1.32, 0.08)), hexMirrorGlassMat);
  hexGlassS.position.set(-1.3, 1.82, 19.02);
  root.add(hexFrameS, hexGlassS);

  // =========================================================================
  // 6. DINING AREA (Emerald-Green Spindle Chairs, Scalloped Fiesta Wall, Glowing Drink Fridge & Mint External Den Doors! Video 00:09–00:13, 00:26–00:28)
  // =========================================================================
  const emeraldChairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x117a52, roughness: 0.44, metalness: 0.06 }),
  );
  const diningGroup = new THREE.Group();
  diningGroup.position.set(-5.1, 0, 16.2);
  diningGroup.rotation.y = 0.56;
  root.add(diningGroup);

  const diningTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.1, 0.085, 1.2)), oakWoodMat);
  diningTop.position.y = 0.78;
  diningTop.castShadow = true;
  diningTop.receiveShadow = true;
  diningGroup.add(diningTop);

  for (const lx of [-1.4, 1.4]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.74, 0.86)), emeraldChairMat);
    leg.position.set(lx, 0.37, 0);
    diningGroup.add(leg);
  }
  // 12 Iconic Emerald-Green Wooden Spindle-Back Dining Chairs (video 00:09–00:12!)
  for (let i = 0; i < 5; i++) {
    const cx = -1.55 + i * 0.77;
    const chairN = createDiningChair(emeraldChairMat, emeraldChairMat);
    chairN.position.set(cx, 0, -0.82);
    diningGroup.add(chairN);

    const chairS = createDiningChair(emeraldChairMat, emeraldChairMat);
    chairS.position.set(cx, 0, 0.82);
    chairS.rotation.y = Math.PI;
    diningGroup.add(chairS);
  }
  for (const endX of [-2.35, 2.35]) {
    const headChair = createDiningChair(emeraldChairMat, emeraldChairMat);
    headChair.position.set(endX, 0, 0);
    headChair.rotation.y = endX < 0 ? Math.PI / 2 : -Math.PI / 2;
    diningGroup.add(headChair);
  }
  // Yellow serving tray + white lidded dish dome + colorful place settings on dining table (04_kitchen_counter_dining_view1.jpg!)
  const tableTray = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.035, 0.42)), yellowSofaMat);
  tableTray.position.set(0.32, 0.84, 0);
  diningGroup.add(tableTray);
  const dishDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    marbleMat,
  );
  dishDome.position.set(0.32, 0.86, 0);
  diningGroup.add(dishDome);
  for (const px of [-1.25, -0.5, 1.15]) {
    const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.11, 0.02, 14)), marbleMat);
    plate.position.set(px, 0.835, -0.28);
    const plateS = plate.clone();
    plateS.position.z = 0.28;
    diningGroup.add(plate, plateS);
  }
  addContactShadow(-5.1, 16.2, 4.9, 2.4, 0.56);

  // Dining West Wall: Playful Scalloped Yellow & Sky-Blue Fiesta Valance Wall (video 00:09–00:10, 00:27!)
  const fiestaMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.fiestaValanceColor, roughness: 0.78 }),
  );
  const diningFiestaS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 3.28)), fiestaMat);
  diningFiestaS.position.set(-9.07, 1.64, 17.5);
  diningFiestaS.rotation.y = Math.PI / 2;
  root.add(diningFiestaS);
  const diningFiestaHeader = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.1, 0.92)), fiestaMat);
  diningFiestaHeader.position.set(-9.07, 2.9, 14.9);
  diningFiestaHeader.rotation.y = Math.PI / 2;
  root.add(diningFiestaHeader);

  // Glowing Pink & Lime-Green Glass-Front Beverage Display Fridge + Stocked Colorful Pantry Shelf (video 00:09–00:10, 00:27!)
  const drinkFridgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.drinkFridgeColor,
      emissive: 0xffffff,
      emissiveMap: textures.drinkFridgeColor,
      emissiveIntensity: 0.42,
      roughness: 0.22,
    }),
  );
  const bevFridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 2.28, 1.38)), drinkFridgeMat);
  bevFridge.position.set(-8.66, 1.14, 16.8);
  bevFridge.castShadow = true;
  root.add(bevFridge);

  // Colorful stocked display rack in SW corner (video 00:10)
  const snackShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 1.92, 1.25)), whiteCabinetMat);
  snackShelf.position.set(-8.74, 0.96, 18.25);
  root.add(snackShelf);
  for (let r = 0; r < 4; r++) {
    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.22, 1.05)),
      r % 2 === 0 ? orangeThrowMat : cyanCabinetMat,
    );
    strip.position.set(-8.42, 0.42 + r * 0.4, 18.25);
    root.add(strip);
  }

  // =========================================================================
  // 7. KITCHEN (Slatted Wood + Glowing Arched Yellow/Orange Niches, Concrete & Orange Island + 4 Emerald Stools! Video 00:10–00:12, 00:27, 00:36)
  // =========================================================================
  const amberArchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6a821,
      emissive: 0xffb732,
      emissiveIntensity: 0.55,
      roughness: 0.38,
    }),
  );
  const kitchenOrangeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe66524, roughness: 0.45, metalness: 0.05 }),
  );
  const kitchenConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.42, metalness: 0.06 }),
  );

  // North main kitchen wall: Warm slatted wood backdrop + 2 Glowing Arched Yellow/Orange Pantry Niches! (video 00:11, 00:36)
  const kWallSlats = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 3.3, 0.08)), slatWoodMat);
  kWallSlats.position.set(-5.3, 1.65, 9.74);
  root.add(kWallSlats);

  const makeArchExtrude = (radius: number, depth: number) => {
    const s = new THREE.Shape();
    s.moveTo(-radius, 0);
    s.absarc(0, 0, radius, Math.PI, 0, true);
    s.lineTo(-radius, 0);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: false,
      curveSegments: 20,
    });
    geo.translate(0, 0, -depth * 0.5);
    return trackGeo(geo);
  };
  const kitchenArchGeo = makeArchExtrude(0.875, 0.14);

  for (const ax of [-6.35, -3.95]) {
    const archPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 1.35, 0.14)), amberArchMat);
    archPanel.position.set(ax, 1.78, 9.82);
    const archTop = new THREE.Mesh(kitchenArchGeo, amberArchMat);
    archTop.position.set(ax, 2.455, 9.82);
    const archShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.06, 0.22)), whiteCabinetMat);
    archShelf.position.set(ax, 1.55, 9.9);
    const archShelf2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.05, 0.2)), whiteCabinetMat);
    archShelf2.position.set(ax, 2.02, 9.9);
    root.add(archPanel, archTop, archShelf, archShelf2);
    // Stocked ceramic bowls, canisters & pantry jars inside the illuminated niches
    for (const [jx, jy, h, r, m] of [
      [ax - 0.42, 1.69, 0.22, 0.08, marbleMat],
      [ax - 0.1, 1.66, 0.16, 0.09, emeraldChairMat],
      [ax + 0.32, 1.71, 0.26, 0.075, cyanCabinetMat],
      [ax - 0.28, 2.15, 0.2, 0.07, orangeThrowMat],
      [ax + 0.22, 2.14, 0.18, 0.08, marbleMat],
    ] as Array<[number, number, number, number, THREE.Material]>) {
      const jar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(r, r, h, 10)), m);
      jar.position.set(jx, jy, 9.93);
      root.add(jar);
    }
  }
  addContactShadow(-4.45, 11.65, 4.75, 1.55);

  // Cobalt-Blue West Kitchen Accent Column with Circular PBB House Emblem (video 00:10 & 00:27!)
  const kBlueCol = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 3.25, 2.8)), blueGridMat);
  kBlueCol.position.set(-9.02, 1.65, 11.4);
  root.add(kBlueCol);
  const kEmblemDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.58, 24)), brightWhitePillowMat);
  kEmblemDisc.position.set(-8.93, 1.85, 11.4);
  kEmblemDisc.rotation.y = Math.PI / 2;
  const kEmblemEye = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 0.62)), pbbEyeMat);
  kEmblemEye.position.set(-8.91, 1.85, 11.4);
  kEmblemEye.rotation.y = Math.PI / 2;
  root.add(kEmblemDisc, kEmblemEye);

  // North kitchen base cabinets + countertop + induction cooktop
  const kBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 0.88, 0.7)), whiteCabinetMat);
  kBase.position.set(-5.6, 0.44, 10.05);
  kBase.castShadow = true;
  root.add(kBase);
  const kTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.46, 0.06, 0.74)), marbleMat);
  kTop.position.set(-5.6, 0.91, 10.05);
  root.add(kTop);
  const cooktop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.03, 0.54)), darkMetalMat);
  cooktop.position.set(-6.8, 0.955, 10.05);
  root.add(cooktop);

  const cooktopGlow = new THREE.Group();
  const burnerGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff3b10,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );
  for (const bx of [-7.04, -6.56]) {
    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.08, 0.14, 20)), burnerGlowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(bx, 0.974, 10.05);
    cooktopGlow.add(ring);
  }
  cooktopGlow.visible = false;
  root.add(cooktopGlow);

  // Sleek Light-Grey Concrete Kitchen Island with Vibrant Orange Curved East Accent + Black Overhead Hood! (video 00:11 & 00:27!)
  const islandBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.5, 0.88, 0.96)), kitchenConcreteMat);
  islandBase.position.set(-4.7, 0.44, 11.65);
  islandBase.castShadow = true;
  root.add(islandBase);
  const islandOrangeEnd = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.88, 18)),
    kitchenOrangeMat,
  );
  islandOrangeEnd.position.set(-2.95, 0.44, 11.65);
  root.add(islandOrangeEnd);
  const islandTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.24, 0.07, 1.12)), marbleMat);
  islandTop.position.set(-4.45, 0.915, 11.65);
  root.add(islandTop);
  // Black suspended canopy hood above kitchen island (video 00:27)
  const islandHood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.78)), darkMetalMat);
  islandHood.position.set(-4.5, 2.68, 11.65);
  root.add(islandHood);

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

  // 4 Emerald-Green Bar Stools lined up on South side of Kitchen Island (video 00:11 & 00:27!)
  for (let i = 0; i < 4; i++) {
    const sx = -5.85 + i * 0.92;
    const stool = new THREE.Group();
    stool.position.set(sx, 0, 12.48);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.66, 10)), darkMetalMat);
    stem.position.y = 0.33;
    stool.add(stem);
    const baseDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 14)), darkMetalMat);
    baseDisc.position.y = 0.02;
    stool.add(baseDisc);
    const seat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.08, 16)), emeraldChairMat);
    seat.position.y = 0.68;
    seat.castShadow = true;
    stool.add(seat);
    const lowBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.05)), emeraldChairMat);
    lowBack.position.set(0, 0.8, 0.18);
    stool.add(lowBack);
    // Chrome circular footrest ring on kitchen island stools (04_kitchen_counter_dining_view1.jpg)
    const footRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.012, 8, 18)), brushedSteelMat);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.y = 0.26;
    stool.add(footRing);
    root.add(stool);
  }

  // =========================================================================
  // 8. ELEVATOR ENTRANCE (Brushed Steel Doors w/ Split Silver PBB Eye, Bold Golden-Yellow Curved Arch, Capiz Lattice Screens & Herringbone Rug! Video 00:00–00:04, 00:15–00:16)
  // =========================================================================
  const elevGoldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6a818, roughness: 0.46, metalness: 0.08 }),
  );
  const capizMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.capizScreenColor,
      emissive: 0xfff5db,
      emissiveMap: textures.capizScreenColor,
      emissiveIntensity: 0.18,
      roughness: 0.42,
    }),
  );

  // Reusable Walk-In Elevator Assembly (identical twin cabins on 1F Main House & 2F Control Room!)
  const elevLeafGeo = trackGeo(new THREE.BoxGeometry(1.05, 2.42, 0.08));
  const leftEyeGeo = trackGeo(new THREE.PlaneGeometry(0.84, 1.08));
  const leftUv = leftEyeGeo.attributes.uv;
  for (let i = 0; i < leftUv.count; i++) {
    leftUv.setX(i, leftUv.getX(i) * 0.5);
  }
  leftUv.needsUpdate = true;

  const rightEyeGeo = trackGeo(new THREE.PlaneGeometry(0.84, 1.08));
  const rightUv = rightEyeGeo.attributes.uv;
  for (let i = 0; i < rightUv.count; i++) {
    rightUv.setX(i, 0.5 + rightUv.getX(i) * 0.5);
  }
  rightUv.needsUpdate = true;

  const elevEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe4ef,
      map: textures.pbbEyeTexture,
      transparent: true,
      alphaTest: 0.1,
      roughness: 0.22,
      metalness: 0.62,
    }),
  );

  const cabMirrorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe8f5,
      roughness: 0.06,
      metalness: 0.94,
    }),
  );
  const cabFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x202733,
      roughness: 0.32,
      metalness: 0.25,
    }),
  );
  const cabWallPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8b95a5,
      roughness: 0.34,
      metalness: 0.72,
    }),
  );
  const cabLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffe4a8,
      emissiveIntensity: 2.0,
    }),
  );
  const cabPanelBtn1Mat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 1.4,
    }),
  );
  const cabPanelBtn2Mat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.6,
    }),
  );

  const buildElevatorAssembly = (centerX: number, floorBadgeText: string, floorId: '1F' | '2F') => {
    // Open hollow brushed-steel door portal frame (so player walks cleanly inside when doors open!)
    const jambL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.52, 0.26)), brushedSteelMat);
    jambL.position.set(centerX - 1.12, 1.26, 5.56);
    const jambR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.52, 0.26)), brushedSteelMat);
    jambR.position.set(centerX + 1.12, 1.26, 5.56);
    const header = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.16, 0.26)), brushedSteelMat);
    header.position.set(centerX, 2.52, 5.56);
    root.add(jambL, jambR, header);

    // Digital LED Floor Sign above exterior elevator doors
    const signTex = makeSignTexture(floorBadgeText, '#0b1220', floorId === '2F' ? '#38bdf8' : '#facc15');
    disposables.push(signTex);
    const outerSign = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.18, 0.26)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissive: 0xffffff,
          emissiveMap: signTex,
          emissiveIntensity: 0.75,
        }),
      ),
    );
    outerSign.position.set(centerX, 2.74, 5.66);
    root.add(outerSign);

    // Sliding brushed-steel doors with split silver 2025 PBB Eye
    const leftDoor = new THREE.Mesh(elevLeafGeo, brushedSteelMat);
    leftDoor.position.set(centerX - 0.52, 1.21, 5.66);
    const rightDoor = new THREE.Mesh(elevLeafGeo, brushedSteelMat);
    rightDoor.position.set(centerX + 0.52, 1.21, 5.66);
    root.add(leftDoor, rightDoor);

    const eyeL = new THREE.Mesh(leftEyeGeo, elevEyeMat);
    eyeL.position.set(0.09, 0.12, 0.048);
    leftDoor.add(eyeL);
    const eyeR = new THREE.Mesh(rightEyeGeo, elevEyeMat);
    eyeR.position.set(-0.09, 0.12, 0.048);
    rightDoor.add(eyeR);

    // Walk-In Cabin Floor, Stainless Interior Panels, Mirror, Chrome Handrails & Recessed LED Ceiling
    const cabFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.68, 0.04, 2.66)), cabFloorMat);
    cabFloor.position.set(centerX, 0.02, 4.14);
    cabFloor.receiveShadow = true;
    root.add(cabFloor);

    const cabBackPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.58, 2.95, 0.06)), cabWallPanelMat);
    cabBackPanel.position.set(centerX, 1.5, 2.95);
    const cabMirror = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.92, 1.35)), cabMirrorMat);
    cabMirror.position.set(centerX, 1.72, 2.99);
    const cabLeftPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 2.95, 2.45)), cabWallPanelMat);
    cabLeftPanel.position.set(centerX - 1.27, 1.5, 4.18);
    const cabRightPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 2.95, 2.45)), cabWallPanelMat);
    cabRightPanel.position.set(centerX + 1.27, 1.5, 4.18);
    root.add(cabBackPanel, cabMirror, cabLeftPanel, cabRightPanel);

    // Chrome Handrails inside Elevator Cabin
    const railBack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 10)), brushedSteelMat);
    railBack.rotation.z = Math.PI / 2;
    railBack.position.set(centerX, 0.94, 3.08);
    const railL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 10)), brushedSteelMat);
    railL.rotation.x = Math.PI / 2;
    railL.position.set(centerX - 1.15, 0.94, 4.12);
    const railR = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 10)), brushedSteelMat);
    railR.rotation.x = Math.PI / 2;
    railR.position.set(centerX + 1.15, 0.94, 4.12);
    root.add(railBack, railL, railR);

    // Recessed Cabin Ceiling Light Panel
    const cabCeiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.62, 0.08, 2.55)), darkMetalMat);
    cabCeiling.position.set(centerX, 2.96, 4.14);
    const cabLightBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.04, 1.65)), cabLedMat);
    cabLightBox.position.set(centerX, 2.91, 4.14);
    root.add(cabCeiling, cabLightBox);

    // Inside-Cab Digital Floor Display above the interior doors
    const innerSignTex = makeSignTexture('1F HOUSE  |  2F CONTROL', '#0b1220', '#38bdf8');
    disposables.push(innerSignTex);
    const innerSign = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.22, 0.24)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: innerSignTex,
          emissive: 0xffffff,
          emissiveMap: innerSignTex,
          emissiveIntensity: 0.85,
        }),
      ),
    );
    innerSign.position.set(centerX, 2.68, 5.42);
    innerSign.rotation.y = Math.PI;
    root.add(innerSign);

    // Inside-Cab Tactile Floor Control Panel (Right wall of cab — press [E] to pick 1F or 2F!)
    const cabBtnPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.62, 0.34)), darkMetalMat);
    cabBtnPlate.position.set(centerX + 1.22, 1.32, 4.78);
    const cabBtn2F = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 14)), cabPanelBtn2Mat);
    cabBtn2F.rotation.z = Math.PI / 2;
    cabBtn2F.position.set(centerX + 1.18, 1.44, 4.78);
    const cabBtn1F = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 14)), cabPanelBtn1Mat);
    cabBtn1F.rotation.z = Math.PI / 2;
    cabBtn1F.position.set(centerX + 1.18, 1.24, 4.78);
    root.add(cabBtnPlate, cabBtn2F, cabBtn1F);

    const floorPrompt = {
      id: `sys_elevator_panel_${floorId}`,
      label: 'Elevator Floor Panel (1F / 2F)',
      actionHint: 'Select Floor',
      kind: 'system' as const,
      targetId: 'elevator_panel',
    };
    registerInteractable(cabBtnPlate, floorPrompt);
    registerInteractable(cabBtn2F, floorPrompt);
    registerInteractable(cabBtn1F, floorPrompt);

    // Outside Call Button Panel next to Elevator Doors
    const callPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.36, 0.05)), brushedSteelMat);
    callPanel.position.set(centerX + 1.36, 1.25, 5.62);
    const callLed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 12)), cabPanelBtn2Mat);
    callLed.rotation.x = Math.PI / 2;
    callLed.position.set(centerX + 1.36, 1.25, 5.65);
    root.add(callPanel, callLed);

    const doorPrompt = {
      id: `sys_elevator_${floorId}`,
      label: `Elevator (${floorId})`,
      actionHint: 'Open Doors / Select Floor',
      kind: 'system' as const,
      targetId: 'elevator',
    };
    registerInteractable(callPanel, doorPrompt);
    registerInteractable(leftDoor, doorPrompt);
    registerInteractable(rightDoor, doorPrompt);

    return { leftDoor, rightDoor };
  };

  // Build 1F Main House Walk-In Elevator
  const elev1F = buildElevatorAssembly(14.0, '1F · MAIN HOUSE', '1F');
  const elevatorLeftDoor = elev1F.leftDoor;
  const elevatorRightDoor = elev1F.rightDoor;

  // Bold Curved Golden-Yellow Archway & Ceiling Soffit Canopy over the 1F Elevator Vestibule! (video 00:15–00:16!)
  const elevCanopy = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.25, 2.25, 0.52, 24, 1, false, -Math.PI / 2, Math.PI)),
    elevGoldMat,
  );
  elevCanopy.position.set(14.0, 3.12, 8.95);
  elevCanopy.rotation.y = Math.PI;
  root.add(elevCanopy);

  // Warm glowing recessed ceiling downlights embedded strictly inside the underside of the Golden-Yellow Elevator Canopy (y = 2.86, z ∈ [6.70, 8.95])
  const elevPotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffd680,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );
  for (const [px, pz] of [
    [12.75, 8.45],
    [13.55, 8.1],
    [14.45, 8.1],
    [15.25, 8.45],
  ]) {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12)), elevPotMat);
    pot.position.set(px, 2.85, pz);
    root.add(pot);
  }

  // Twin Traditional Filipino Dark-Espresso Capiz-Shell Lattice Screens flanking the Golden-Yellow Elevator Portal!
  for (const sx of [12.1, 15.9]) {
    const capizPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 2.7, 0.09)), capizMat);
    capizPanel.position.set(sx, 1.38, 9.74);
    root.add(capizPanel);
  }

  // Warm Up/Down Architectural Wall Sconces flush-mounted on solid Elevator Vestibule walls (North flanking elevator doors, East wall x=16.29, solid West stub x=11.71!)
  addWallSconce(12.32, 1.88, 5.51, 'z', 1, elevPotMat);
  addWallSconce(15.68, 1.88, 5.51, 'z', 1, elevPotMat);
  addWallSconce(16.29, 1.88, 6.9, 'x', -1, elevPotMat);
  addWallSconce(16.29, 1.88, 8.3, 'x', -1, elevPotMat);
  addWallSconce(11.71, 1.88, 5.92, 'x', 1, elevPotMat);

  // Crisp White & Slate Concentric Diamond Welcome Rug in front of Elevator Doors (02_living_area_blue_sofa_corner_view1.jpg!)
  const elevRug = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.75, 0.02, 2.15)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.herringboneRugColor, roughness: 0.92 })),
  );
  elevRug.position.set(14.0, 0.018, 7.6);
  elevRug.receiveShadow = true;
  root.add(elevRug);

  // Tall Lush Indoor Palms tucked beside the Elevator Vestibule
  const palmLeft = createPottedPalm(plantPotMat, soilMat, leafMat);
  palmLeft.scale.set(1.08, 1.18, 1.08);
  palmLeft.position.set(12.35, 0, 6.45);
  const palmRight = createPottedPalm(plantPotMat, soilMat, leafMat);
  palmRight.scale.set(1.08, 1.18, 1.08);
  palmRight.position.set(15.55, 0, 6.45);
  root.add(palmLeft, palmRight);

  // =========================================================================
  // 9. GYM & ROYAL-BLUE LOUNGE AREA (Cobalt-Blue Grid Wall, Hexagonal Studio Mirror, Royal-Blue Velvet Sofa w/ Yellow/Teal Pillows & Striped Rug, Treadmill! Video 00:04–00:07, 00:23–00:25)
  // =========================================================================
  // Cobalt-Blue Perforated Square-Grid Wall cladding along East & South Gym/Lounge Walls!
  const gymBlueEast = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.4, 3.32)), blueGridMat);
  gymBlueEast.position.set(16.26, 1.66, 14.4);
  gymBlueEast.rotation.y = -Math.PI / 2;
  const gymBlueSouth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.0, 3.32)), blueGridMat);
  gymBlueSouth.position.set(13.3, 1.66, 19.06);
  gymBlueSouth.rotation.y = Math.PI;
  root.add(gymBlueEast, gymBlueSouth);

  // Bold Black-Framed Angled Hexagonal One-Way Studio Mirror on East Cobalt-Blue Wall (video 00:04–00:06!)
  const gymHexFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.5, 3.85)), darkMetalMat);
  gymHexFrame.position.set(16.2, 1.85, 13.8);
  const gymMirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 1.34, 3.68)), hexMirrorGlassMat);
  gymMirror.position.set(16.19, 1.85, 13.8);
  root.add(gymHexFrame, gymMirror);

  // Colorful Multi-Stripe Woven Rug + Royal-Blue Velvet 3-Seater Sofa with Yellow/Turquoise/White Pillows & Orange Throw! (video 00:04–00:06!)
  const blueLoungeRug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.02, 4.1)), stripedRugMat);
  blueLoungeRug.position.set(13.8, 0.018, 13.6);
  blueLoungeRug.receiveShadow = true;
  root.add(blueLoungeRug);

  const blueSofa = new THREE.Group();
  blueSofa.position.set(14.55, 0, 14.3);
  blueSofa.rotation.y = -Math.PI / 2;
  const bsBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 0.34, 0.92)), royalBlueSofaMat);
  bsBase.position.y = 0.22;
  bsBase.castShadow = true;
  blueSofa.add(bsBase);
  const bsBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 0.52, 0.24)), royalBlueSofaMat);
  bsBack.position.set(0, 0.56, -0.36);
  blueSofa.add(bsBack);
  for (const ax of [-1.08, 1.08]) {
    const bsArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.46, 0.92)), royalBlueSofaMat);
    bsArm.position.set(ax, 0.44, 0);
    blueSofa.add(bsArm);
  }
  // Yellow, turquoise, white pillows & draped orange throw blanket on Royal-Blue Sofa (video 00:05–00:06!)
  const bsPillows: Array<[number, THREE.Material]> = [
    [-0.68, yellowSofaMat],
    [-0.22, turquoisePillowMat],
    [0.24, brightWhitePillowMat],
    [0.68, yellowSofaMat],
  ];
  for (const [px, pMat] of bsPillows) {
    const pil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.34, 0.14)), pMat);
    pil.position.set(px, 0.54, -0.15);
    pil.rotation.x = -0.16;
    blueSofa.add(pil);
  }
  const bsThrow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.42, 0.42)), orangeThrowMat);
  bsThrow.position.set(-0.85, 0.42, 0.22);
  blueSofa.add(bsThrow);
  root.add(blueSofa);

  // Two Sculpted Mid-Century Blond-Wood Side Tables in front of Royal-Blue Sofa (02_living_area_blue_sofa_corner_view1.jpg)
  const gymTable = new THREE.Group();
  gymTable.position.set(13.45, 0, 12.15);
  const gtTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.05, 18)), oakWoodMat);
  gtTop.position.y = 0.42;
  gtTop.castShadow = true;
  const gtStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 0.39, 14)), oakWoodMat);
  gtStem.position.y = 0.2;
  gymTable.add(gtTop, gtStem);
  const gymTable2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.34, 0.26, 0.36, 16)), oakWoodMat);
  gymTable2.position.set(14.2, 0.18, 12.35);
  addContactShadow(14.55, 14.3, 1.35, 2.75);
  root.add(gymTable, gymTable2);

  // Interactive Treadmill along South Wall (video 00:13!)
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

  // Multi-Tier Dumbbell Rack on East Wall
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

  // =========================================================================
  // 10. BATH ROOMS (BATH 1 & BATH 2) + LAUNDRY (Sage-Grey Venetian Concrete Plaster, Seamless Vanity Counter, Washer, Purple-Lit Open Console Shelf! Video 00:20–00:23)
  // =========================================================================
  const venetianMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.venetianGreyColor,
      bumpMap: textures.venetianBump,
      bumpScale: 0.018,
      roughness: 0.36, // Satin Venetian concrete sheen matching 08_laundry_view1.jpg!
      metalness: 0.08,
    }),
  );
  // Sage-grey Venetian plaster wall lining along North Laundry/Bath corridor
  const laundryNorthVenetian = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.8, 3.3)), venetianMat);
  laundryNorthVenetian.position.set(6.1, 1.65, 4.13);
  root.add(laundryNorthVenetian);

  // Curved Sage-Grey Arched Portal opening from Laundry corridor into Living/Gym (video 00:22–00:23!)
  const laundryArchHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.75, 0.56, 0.24)), venetianMat);
  laundryArchHeader.position.set(10.2, 3.12, 9.52);
  root.add(laundryArchHeader);

  // Long Seamless Sage-Grey Concrete Vanity Counter along North Laundry/Bath Corridor + Wall Mirror + Linear LED (matches reflection in real PBB bathroom photo!)
  const corridorVanity = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.86, 0.58)), venetianMat);
  corridorVanity.position.set(4.8, 0.43, 4.44);
  corridorVanity.castShadow = true;
  const corridorVanityTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.86, 0.05, 0.62)), kitchenConcreteMat);
  corridorVanityTop.position.set(4.8, 0.88, 4.44);
  // Subtle vertical cabinet door seams along North prep counter
  for (let cx = 2.0; cx <= 7.6; cx += 0.7) {
    const seam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.015, 0.76, 0.02)), darkMetalMat);
    seam.position.set(cx, 0.43, 4.74);
    root.add(seam);
  }
  const corridorVanityMirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.5, 1.38, 0.03)), hexMirrorGlassMat);
  corridorVanityMirror.position.set(4.8, 1.66, 4.15);
  const corridorVanityLed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.4, 0.04, 0.06)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xe8f4ff,
        emissiveIntensity: 1.8,
      }),
    ),
  );
  corridorVanityLed.position.set(4.8, 2.42, 4.34);
  root.add(corridorVanity, corridorVanityTop, corridorVanityMirror, corridorVanityLed);
  for (const fx of [2.6, 4.8, 7.0]) {
    const tap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.02, 0.26, 8)), brushedSteelMat);
    tap.position.set(fx, 1.03, 4.3);
    root.add(tap);
  }

  // --- CENTRAL BATH ROOMS VESTIBULE ALCOVE (x: [3.75, 6.45], z: [6.2, 7.65]) — 1:1 Match to Real PBB House Photo & Blueprint! ---
  const bathAlcoveVenetian = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.62, 3.3)), venetianMat);
  bathAlcoveVenetian.position.set(5.1, 1.65, 7.55);
  bathAlcoveVenetian.rotation.y = Math.PI;
  root.add(bathAlcoveVenetian);

  // Large Wide Recessed Wall Mirror centered on Alcove South wall (x=5.1, z=7.53) framed with crisp white trim
  const alcoveMirrorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.16, 1.24, 0.05)), whiteCabinetMat);
  alcoveMirrorFrame.position.set(5.1, 1.82, 7.54);
  const alcoveMirrorGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 1.16, 0.04)), hexMirrorGlassMat);
  alcoveMirrorGlass.position.set(5.1, 1.82, 7.51);
  root.add(alcoveMirrorFrame, alcoveMirrorGlass);

  // Two Plush Charcoal Bath Mats in front of Bath 1 (left) & Bath 2 (right) doors + center mat
  const bathMatFabric = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c636a, roughness: 0.96 }));
  const leftBathMat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.02, 0.84)), bathMatFabric);
  leftBathMat.position.set(4.24, 0.01, 6.72);
  const rightBathMat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.02, 0.84)), bathMatFabric);
  rightBathMat.position.set(5.96, 0.01, 6.72);
  root.add(leftBathMat, rightBathMat);

  // Alcove Floor Accessories from Real PBB Photo: tall white mop bin (left), brushed-steel pedal trash bin (center), white bucket + tabo + yellow cloth (right)
  const whiteMopBin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.44, 14)), whiteCabinetMat);
  whiteMopBin.position.set(4.42, 0.22, 7.26);
  const mopHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 1.28, 8)), brushedSteelMat);
  mopHandle.position.set(4.36, 0.68, 7.28);
  const steelTrashBin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.48, 0.24)), brushedSteelMat);
  steelTrashBin.position.set(5.1, 0.24, 7.28);
  const trashLid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.29, 0.035, 0.25)), darkMetalMat);
  trashLid.position.set(5.1, 0.49, 7.28);
  const whiteBucket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.13, 0.34, 14)), marbleMat);
  whiteBucket.position.set(5.82, 0.17, 7.24);
  const taboCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.07, 0.13, 12)), marbleMat);
  taboCup.position.set(5.46, 0.065, 7.18);
  const yellowCloth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.02, 0.14)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.92 })),
  );
  yellowCloth.position.set(5.38, 0.012, 7.0);
  yellowCloth.rotation.y = 0.28;
  root.add(whiteMopBin, mopHandle, steelTrashBin, trashLid, whiteBucket, taboCup, yellowCloth);

  // Neat housemate slippers along alcove floor
  const slipperDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.82 }));
  const slipperYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xebd93d, roughness: 0.82 }));
  const slipperPairs: Array<{ x: number; z: number; rot: number; mat: THREE.Material }> = [
    { x: 4.56, z: 6.74, rot: 0.35, mat: slipperDarkMat },
    { x: 5.18, z: 6.66, rot: -0.25, mat: slipperDarkMat },
    { x: 5.92, z: 6.46, rot: 0.55, mat: slipperYellowMat },
  ];
  for (const sp of slipperPairs) {
    for (const dx of [-0.07, 0.07]) {
      const slide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.035, 0.22)), sp.mat);
      slide.position.set(sp.x + dx, 0.025, sp.z);
      slide.rotation.y = sp.rot;
      root.add(slide);
    }
  }

  // Light Ceramic Tile Interior Floors inside Bath 1 & Bath 2 (leaving Central Alcove warm oak wood!)
  const bathTileFloorMat = floorMaterials.bath_tile;
  const bath1NorthTile = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.26, 1.44)), bathTileFloorMat);
  bath1NorthTile.rotation.x = -Math.PI / 2;
  bath1NorthTile.position.set(2.58, 0.012, 6.92);
  const bath1SouthTile = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.62, 1.92)), bathTileFloorMat);
  bath1SouthTile.rotation.x = -Math.PI / 2;
  bath1SouthTile.position.set(3.26, 0.012, 8.6);
  const bath2NorthTile = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.26, 1.44)), bathTileFloorMat);
  bath2NorthTile.rotation.x = -Math.PI / 2;
  bath2NorthTile.position.set(7.62, 0.012, 6.92);
  const bath2SouthTile = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.62, 1.92)), bathTileFloorMat);
  bath2SouthTile.rotation.x = -Math.PI / 2;
  bath2SouthTile.position.set(6.94, 0.012, 8.6);
  root.add(bath1NorthTile, bath1SouthTile, bath2NorthTile, bath2SouthTile);

  // --- BATH 1 (West: x 1.4..5.1) & BATH 2 (East: x 5.1..8.8) — 1:1 EXACT BLUEPRINT FIXTURES! ---
  // 1) Neo-Angle (45° Chamfered Pentagonal) Corner Showers in SW corner (Bath 1) & SE corner (Bath 2)
  // 2) South-Wall Vanity Sinks & Backlit Mirrors facing North
  // 3) Back-to-Back Toilets mounted on Center Divider Wall (bath_center_div at x=5.1)
  for (const side of [-1, 1]) {
    const isLeft = side === -1;

    // A. Neo-Angle 45° Corner Shower Enclosure (SW corner for Bath 1, SE corner for Bath 2)
    const showerCornerX = isLeft ? 1.5 : 8.7;
    const showerCornerZ = 9.5;
    const dirX = isLeft ? 1 : -1; // Inward toward room center along X
    const traySize = 1.24;
    const chamferOffset = 0.62;

    // Pentagonal neo-angle shower base tray
    const trayShape = new THREE.Shape();
    trayShape.moveTo(0, 0);
    trayShape.lineTo(dirX * traySize, 0);
    trayShape.lineTo(dirX * traySize, -chamferOffset);
    trayShape.lineTo(dirX * chamferOffset, -traySize);
    trayShape.lineTo(0, -traySize);
    trayShape.closePath();
    const trayGeo = trackGeo(new THREE.ExtrudeGeometry(trayShape, { depth: 0.09, bevelEnabled: false }));
    trayGeo.rotateX(Math.PI / 2);
    const showerTray = new THREE.Mesh(trayGeo, marbleMat);
    showerTray.position.set(showerCornerX, 0.1, showerCornerZ);
    root.add(showerTray);

    // Chrome shower floor drain
    const drain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 12)), brushedSteelMat);
    drain.position.set(showerCornerX + dirX * 0.42, 0.106, showerCornerZ - 0.42);
    root.add(drain);

    // Two short glass return panels + 45° diagonal neo-angle glass shower door with chrome handle
    const glassH = 2.12;
    const glassY = 0.1 + glassH * 0.5;
    // North return glass (parallel to X, length = chamferOffset)
    const northReturn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(chamferOffset, glassH, 0.04)), glassMat);
    northReturn.position.set(showerCornerX + dirX * (chamferOffset * 0.5), glassY, showerCornerZ - traySize);
    // Inner side return glass (parallel to Z, length = chamferOffset)
    const sideReturn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, glassH, chamferOffset)), glassMat);
    sideReturn.position.set(showerCornerX + dirX * traySize, glassY, showerCornerZ - chamferOffset * 0.5);
    // 45° Diagonal Glass Shower Door connecting (chamferOffset, -traySize) to (traySize, -chamferOffset)
    const diagLen = Math.hypot(traySize - chamferOffset, traySize - chamferOffset);
    const diagDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(diagLen, glassH, 0.04)), glassMat);
    diagDoor.position.set(
      showerCornerX + dirX * ((traySize + chamferOffset) * 0.5),
      glassY,
      showerCornerZ - (traySize + chamferOffset) * 0.5,
    );
    diagDoor.rotation.y = isLeft ? -Math.PI / 4 : Math.PI / 4;
    for (const hz of [-0.055, 0.055]) {
      const showerHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8)), brushedSteelMat);
      showerHandle.position.set(0, -0.05, hz);
      diagDoor.add(showerHandle);
    }
    root.add(northReturn, sideReturn, diagDoor);

    // Chrome corner rain showerhead + riser pipe + mixer dial
    const riserX = showerCornerX + dirX * 0.12;
    const riserZ = showerCornerZ - 0.12;
    const riserPipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.35, 8)), brushedSteelMat);
    riserPipe.position.set(riserX, 1.68, riserZ);
    const showerHead = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 14)), brushedSteelMat);
    showerHead.position.set(showerCornerX + dirX * 0.34, 2.32, showerCornerZ - 0.34);
    const mixerDial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12)), brushedSteelMat);
    mixerDial.rotation.x = Math.PI / 2;
    mixerDial.position.set(showerCornerX + dirX * 0.25, 1.08, showerCornerZ - 0.05);
    root.add(riserPipe, showerHead, mixerDial);

    // B. South-Wall Vanity Sink & Backlit Mirror (facing North into the bathroom)
    const vanityX = isLeft ? 3.68 : 6.52;
    const vanityCab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.68, 0.52)), venetianMat);
    vanityCab.position.set(vanityX, 0.48, 9.24);
    const vanityTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.05, 0.56)), marbleMat);
    vanityTop.position.set(vanityX, 0.84, 9.24);
    const sinkBasin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.11, 0.38)), whiteCabinetMat);
    sinkBasin.position.set(vanityX, 0.91, 9.2);
    const sinkTap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 0.22, 8)), brushedSteelMat);
    sinkTap.position.set(vanityX, 1.0, 9.38);
    const bathMirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.98, 0.04)), hexMirrorGlassMat);
    bathMirror.position.set(vanityX, 1.72, 9.48);
    root.add(vanityCab, vanityTop, sinkBasin, sinkTap, bathMirror);

    // C. Back-to-Back Toilets mounted directly against Center Divider Wall (bath_center_div at x=5.1, z=8.38)
    const tankX = isLeft ? 4.88 : 5.32;
    const bowlX = isLeft ? 4.54 : 5.66;
    const toiletZ = 8.38;
    const tank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.74, 0.42)), marbleMat);
    tank.position.set(tankX, 0.45, toiletZ);
    const flushBtn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 10)), brushedSteelMat);
    flushBtn.position.set(tankX, 0.83, toiletZ);
    const bowlBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.15, 0.4, 14)), marbleMat);
    bowlBase.position.set(bowlX, 0.2, toiletZ);
    const bowlRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.07, 16)), whiteCabinetMat);
    bowlRim.scale.set(1.25, 1, 0.92);
    bowlRim.position.set(bowlX, 0.42, toiletZ);
    root.add(tank, flushBtn, bowlBase, bowlRim);
  }

  const waterSprayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  const bath1ShowerStream = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.24, 2.15, 12, 1, true)),
    waterSprayMat,
  );
  bath1ShowerStream.position.set(1.84, 1.22, 9.16);
  bath1ShowerStream.visible = false;
  const bath2ShowerStream = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.24, 2.15, 12, 1, true)),
    waterSprayMat,
  );
  bath2ShowerStream.position.set(8.36, 1.22, 9.16);
  bath2ShowerStream.visible = false;
  const bath1SinkStream = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.011, 0.015, 0.24, 8)),
    waterSprayMat,
  );
  bath1SinkStream.position.set(3.68, 0.98, 9.26);
  bath1SinkStream.visible = false;
  const bath2SinkStream = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.011, 0.015, 0.24, 8)),
    waterSprayMat,
  );
  bath2SinkStream.position.set(6.52, 0.98, 9.26);
  bath2SinkStream.visible = false;
  root.add(bath1ShowerStream, bath2ShowerStream, bath1SinkStream, bath2SinkStream);

  // Laundry Front-Load White Washing Machine + Matte Black Upright Cabinet + Open Purple-LED Console Shelf! (video 00:21–00:23!)
  const washer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.92, 0.72)), whiteCabinetMat);
  washer.position.set(10.85, 0.46, 4.55);
  washer.castShadow = true;
  const washerDrum = new THREE.Group();
  washerDrum.position.set(10.85, 0.48, 4.92);
  const washerDoorRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16)), darkMetalMat);
  washerDoorRing.rotation.x = Math.PI / 2;
  const washerPaddle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.05, 0.07)), cyanCabinetMat);
  washerPaddle.position.z = 0.012;
  washerDrum.add(washerDoorRing, washerPaddle);
  const blackCabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 1.85, 0.7)), darkMetalMat);
  blackCabinet.position.set(9.75, 0.925, 4.55);
  blackCabinet.castShadow = true;
  root.add(washer, washerDrum, blackCabinet);

  // Iconic Open Chrome/Glass Console Shelf with Glowing Purple/Blue Under-Shelf LED Accent Strips (video 00:22–00:23!)
  const purpleLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x7c3aed,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    }),
  );
  const laundryConsole = new THREE.Group();
  laundryConsole.position.set(9.18, 0, 7.65);
  // 4 brushed-steel vertical corner posts grounding the 3 console shelves firmly to the floor!
  for (const lx of [-0.24, 0.24]) {
    for (const lz of [-0.85, 0.85]) {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.94, 0.032)), brushedSteelMat);
      post.position.set(lx, 0.47, lz);
      laundryConsole.add(post);
    }
  }
  for (const sy of [0.22, 0.56, 0.92]) {
    const sh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.04, 1.75)), darkMetalMat);
    sh.position.y = sy;
    laundryConsole.add(sh);
    const led = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.025, 1.7)), purpleLedMat);
    led.position.set(0.24, sy - 0.02, 0);
    laundryConsole.add(led);
  }
  root.add(laundryConsole);
  const laundryPlant = createPottedPalm(plantPotMat, soilMat, leafMat);
  laundryPlant.scale.setScalar(0.55);
  laundryPlant.position.set(9.18, 0.94, 7.65);
  // Framed Tropical Palm Botanical Print flush-mounted onto solid Laundry East Wall (x = 11.49, z ∈ [4.0, 6.4]!)
  const laundryArtFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 1.14, 0.8)), darkMetalMat);
  laundryArtFrame.position.set(11.47, 1.82, 5.35);
  const laundryArt = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.74, 1.08)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.laundryArtColor, roughness: 0.42 })),
  );
  laundryArt.position.set(11.45, 1.82, 5.35);
  laundryArt.rotation.y = -Math.PI / 2;
  root.add(laundryPlant, laundryArtFrame, laundryArt);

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

  // 2 White Wire-Frame Metal Outdoor Lounge Chairs + Low Metal/Glass Table + Glowing White Orb Lamp + Corner Tropical Plant (13 & 14 External Den reference frames!)
  const whiteFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.55 }));
  const denChair1 = createWireLoungeChair(whiteFrameMat, crispWhitePadMat);
  denChair1.position.set(-14.2, 0, 20.5);
  denChair1.rotation.y = Math.PI - 0.35;
  const denChair2 = createWireLoungeChair(whiteFrameMat, crispWhitePadMat);
  denChair2.position.set(-11.4, 0, 20.5);
  denChair2.rotation.y = Math.PI + 0.35;
  const denGlassTbl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.36, 0.52)), darkMetalMat);
  denGlassTbl.position.set(-12.8, 0.2, 20.4);
  const denOrbLamp = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.15, 14, 12)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff6dc,
        emissiveIntensity: 1.85,
        roughness: 0.18,
      }),
    ),
  );
  denOrbLamp.position.set(-12.8, 0.52, 20.4);
  const denCornerPlant = createPottedPalm(plantPotMat, soilMat, leafMat);
  denCornerPlant.position.set(-15.35, 0, 20.95);
  const denEastPlant = createPottedPalm(plantPotMat, soilMat, leafMat);
  denEastPlant.position.set(-10.05, 0, 15.65);
  // Cool emerald-teal studio accent floodlight fixtures mounted along External Den canopy cables (13_external_den_grass_mural_view1.jpg)
  const denSpotGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x99f6e4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    }),
  );
  for (const sz of [9.6, 14.2, 18.8]) {
    const can = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 10)), darkMetalMat);
    can.position.set(-12.8, 3.24, sz);
    const lens = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 10)), denSpotGlowMat);
    lens.position.set(-12.8, 3.15, sz);
    root.add(can, lens);
  }
  root.add(denChair1, denChair2, denGlassTbl, denOrbLamp, denCornerPlant, denEastPlant);

  // =========================================================================
  // 12. GIRLS' BEDROOM (Magenta Runners, Royal-Purple Accent Walls, Pink-Taupe Beds, Pleated Sheer Curtains, Orange Chairs, Hollywood Vanity! 16_girls_bedroom_view1.jpg)
  // =========================================================================
  const whiteSheetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf9f8f5,
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.012,
      roughness: 0.82,
    }),
  );
  const pinkTaupeBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc29fa3, // Soft pink-taupe upholstered bed frames (16_girls_bedroom_view1.jpg)
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.012,
      roughness: 0.78,
    }),
  );
  const mirrorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6eff8, roughness: 0.05, metalness: 0.95 }));
  const curtainMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeceae3, bumpMap: textures.fabricBump, bumpScale: 0.01, roughness: 0.92, metalness: 0.0 }),
  );
  const lilacDrapeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9b87d4, bumpMap: textures.fabricBump, bumpScale: 0.01, roughness: 0.88 }),
  );
  const girlsPurpleWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4c3399, roughness: 0.68, metalness: 0.04 }),
  );
  const emeraldVanityMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x166435, roughness: 0.4, metalness: 0.08 }),
  );

  // Signature Royal-Purple Accent Wall & Column framing the Girls' Bedroom entrance (16_girls_bedroom_view1.jpg)
  const girlsPurpleAccent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 3.25, 2.65)), girlsPurpleWallMat);
  girlsPurpleAccent.position.set(-1.95, 1.65, 4.4);
  root.add(girlsPurpleAccent);

  // Warm Golden-Cream Side Wall Panels & Long Horizontal Backlit Mirrors above Beds!
  const warmAmberWallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8a852, roughness: 0.74 }));
  const girlsWestBackdrop = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.2, 3.25)), warmAmberWallMat);
  girlsWestBackdrop.position.set(-9.06, 1.65, 5.3);
  girlsWestBackdrop.rotation.y = Math.PI / 2;
  root.add(girlsWestBackdrop);

  // Recessed warm circular ceiling downlights across Girls' Bedroom ceiling
  for (const gx of [-7.4, -5.5, -3.6]) {
    for (const gz of [2.6, 5.4, 8.2]) {
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 10)), warmSconceMat);
      pot.position.set(gx, 3.38, gz);
      root.add(pot);
    }
  }

  // Long Recessed Horizontal Wall Mirrors along East & West Bed Walls (video 00:03–00:04)
  const girlsMirrorE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 1.05, 5.8)), mirrorMat);
  girlsMirrorE.position.set(-1.94, 1.85, 6.2);
  const girlsMirrorW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 1.05, 4.8)), mirrorMat);
  girlsMirrorW.position.set(-9.02, 1.85, 6.9);
  root.add(girlsMirrorE, girlsMirrorW);

  // 4 East Beds & 3 West Beds with Pink-Taupe Upholstered Bases, White Duvets, Black Pillows & Vibrant Magenta Runners!
  const girlsBedZs = [3.6, 5.2, 6.8, 8.4];
  for (const bz of girlsBedZs) {
    const eastBed = createDetailedBed(pinkTaupeBaseMat, whiteSheetMat, blushFabricMat, blackPillowMat, bedLampMat, whiteSheetMat);
    eastBed.position.set(-3.05, 0, bz);
    eastBed.rotation.y = -Math.PI / 2;
    root.add(eastBed);
    addContactShadow(-3.05, bz, 2.25, 1.35);
  }
  const girlsWestBedZs = [5.4, 6.9, 8.4];
  for (const bz of girlsWestBedZs) {
    const westBed = createDetailedBed(pinkTaupeBaseMat, whiteSheetMat, blushFabricMat, blackPillowMat, bedLampMat, whiteSheetMat);
    westBed.position.set(-7.95, 0, bz);
    westBed.rotation.y = Math.PI / 2;
    root.add(westBed);
    addContactShadow(-7.95, bz, 2.25, 1.35);
  }

  // 2 Vibrant Orange/Tangerine Lounge Chairs in NW Nook backed by Pleated Lilac, Sheer White & Mustard Curtains + Coral Runner Rug!
  const girlsCurtain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.1, 2.45)), curtainMat);
  girlsCurtain.position.set(-8.98, 1.6, 3.05);
  const girlsLilacDrape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 3.1, 0.42)), lilacDrapeMat);
  girlsLilacDrape.position.set(-8.96, 1.6, 1.85);
  const girlsMustardDrape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 3.1, 0.45)), elevGoldMat);
  girlsMustardDrape.position.set(-8.96, 1.6, 4.35);
  const girlsChairRug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.016, 2.4)), orangeThrowMat);
  girlsChairRug.position.set(-7.8, 0.014, 3.05);
  root.add(girlsCurtain, girlsLilacDrape, girlsMustardDrape, girlsChairRug);
  for (const cz of [2.5, 3.65]) {
    const ch = createArmchair(terracottaFabricMat, oakWoodMat);
    ch.position.set(-8.2, 0, cz);
    ch.rotation.y = Math.PI / 2 + 0.15;
    root.add(ch);
  }

  // Full-Height Framed Grid Mirror Wall on Girls' Bedroom South Wall
  const girlsSouthMirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 2.8, 0.05)), mirrorMat);
  girlsSouthMirror.position.set(-5.5, 1.48, 9.44);
  root.add(girlsSouthMirror);

  // Deep Emerald-Green Vanity Counter + Glowing Hollywood Mirror Bulbs + Trailing Green Ivy along North Wall (16_girls_bedroom_view1.jpg!)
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
  for (let i = 0; i < 14; i++) {
    const bx = -8.3 + i * 0.43;
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 8)), fairyBulbMat);
    bulb.position.set(bx, 2.26, 1.22);
    root.add(bulb);
  }

  // =========================================================================
  // 13. BOYS' BEDROOM (Deep Navy Walls, Deep Teal Duvets w/ White Runners, Neon-Green Arched Mirror Booth w/ 4 Lit Cubby Shelves! 18_boys_bedroom_view1.jpg)
  // =========================================================================
  const boysBlueWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f3a64, roughness: 0.7, metalness: 0.06 }),
  );
  const boysCurtainValanceMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0d2b4e, roughness: 0.75 }),
  );
  // Deep Navy Interior Cladding along West, North & East Boys' walls (sealed flush to 3.4m ceiling!)
  const boysWestClad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, 3.44)), boysBlueWallMat);
  boysWestClad.position.set(-9.07, 1.71, -3.9);
  boysWestClad.rotation.y = Math.PI / 2;
  const boysNorthClad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.36, 3.44)), boysBlueWallMat);
  boysNorthClad.position.set(-5.5, 1.71, -8.67);
  const boysMirrorEFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 1.03, 7.28)), darkMetalMat);
  boysMirrorEFrame.position.set(-1.94, 1.82, -5.0);
  const boysMirrorE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.95, 7.18)), mirrorMat);
  boysMirrorE.position.set(-1.97, 1.82, -5.0);
  const boysMirrorWFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 1.03, 4.88)), darkMetalMat);
  boysMirrorWFrame.position.set(-9.04, 1.82, -6.2);
  const boysMirrorW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.95, 4.78)), mirrorMat);
  boysMirrorW.position.set(-9.01, 1.82, -6.2);
  root.add(boysWestClad, boysNorthClad, boysMirrorEFrame, boysMirrorE, boysMirrorWFrame, boysMirrorW);

  // Recessed ceiling downlights in Boys' Bedroom
  for (const gx of [-7.4, -5.5, -3.6]) {
    for (const gz of [-7.6, -4.6, -1.6]) {
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 10)), warmSconceMat);
      pot.position.set(gx, 3.38, gz);
      root.add(pot);
    }
  }

  // 5 East Beds & 3 West Beds with Dark Frames, Deep TEAL Duvets & Crisp WHITE Foot Runners! (18_boys_bedroom_view1.jpg exact match!)
  const boysEastZs = [-7.8, -6.3, -4.8, -3.3, -1.8];
  for (const bz of boysEastZs) {
    const b = createDetailedBed(walnutMat, slateFabricMat, whiteSheetMat, blackPillowMat, bedLampMat, slateFabricMat);
    b.position.set(-3.05, 0, bz);
    b.rotation.y = -Math.PI / 2;
    root.add(b);
    addContactShadow(-3.05, bz, 2.25, 1.35);
  }
  const boysWestZs = [-7.8, -6.3, -4.8];
  for (const bz of boysWestZs) {
    const b = createDetailedBed(walnutMat, slateFabricMat, whiteSheetMat, blackPillowMat, bedLampMat, slateFabricMat);
    b.position.set(-7.95, 0, bz);
    b.rotation.y = Math.PI / 2;
    root.add(b);
    addContactShadow(-7.95, bz, 2.25, 1.35);
  }

  // 2 Vibrant Red-Orange Lounge Chairs in SW Nook backed by Dark Scalloped Valance + Icy-Blue & Mustard Curtains + Striped Rug!
  const boysCurtain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.1, 3.0)), curtainMat);
  boysCurtain.position.set(-8.98, 1.6, -1.8);
  const boysMustardDrape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 3.1, 0.45)), elevGoldMat);
  boysMustardDrape.position.set(-8.96, 1.6, -0.45);
  const boysValance = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.34, 3.3)), boysCurtainValanceMat);
  boysValance.position.set(-8.92, 3.12, -1.8);
  const boysChairRug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.016, 2.5)), stripedRugMat);
  boysChairRug.position.set(-7.8, 0.014, -1.8);
  root.add(boysCurtain, boysMustardDrape, boysValance, boysChairRug);
  for (const cz of [-2.4, -1.15]) {
    const ch = createArmchair(crimsonChairMat, darkMetalMat);
    ch.position.set(-8.2, 0, cz);
    ch.rotation.y = Math.PI / 2 - 0.12;
    root.add(ch);
  }

  // Iconic Boys' Bedroom Neon-Green Arched Full-Length Mirror Booth with 4 Glowing Cubby Shelves + Wardrobe along South Wall (18_boys_bedroom_view1.jpg!)
  const boysWardrobe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 2.38, 0.58)), whiteCabinetMat);
  boysWardrobe.position.set(-5.6, 1.19, 0.58);
  boysWardrobe.castShadow = true;
  root.add(boysWardrobe);

  const neonGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x34ff78,
      emissive: 0x10f566,
      emissiveIntensity: 2.1,
      roughness: 0.18,
    }),
  );
  // White architectural kiosk surround projecting cleanly in front of wardrobe (front face at z = 0.20)
  const mirrorKiosk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 2.38, 0.18)), whiteCabinetMat);
  mirrorKiosk.position.set(-3.35, 1.19, 0.29);
  // Tall neon-green arched mirror halo (true vertical arch ExtrudeGeometry, zero Z-fighting!)
  const neonArchGeo = makeArchExtrude(0.57, 0.04);
  const mirrorGlassArchGeo = makeArchExtrude(0.5, 0.035);
  const neonMirrorRect = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.14, 1.48, 0.04)), neonGreenMat);
  neonMirrorRect.position.set(-3.62, 0.92, 0.18);
  const neonMirrorArch = new THREE.Mesh(neonArchGeo, neonGreenMat);
  neonMirrorArch.position.set(-3.62, 1.66, 0.18);
  // Reflective full-length arched mirror glass cleanly layered in front of neon green halo
  const boysMirrorRect = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 1.42, 0.035)), mirrorMat);
  boysMirrorRect.position.set(-3.62, 0.92, 0.155);
  const boysMirrorArch = new THREE.Mesh(mirrorGlassArchGeo, mirrorMat);
  boysMirrorArch.position.set(-3.62, 1.63, 0.155);
  // 4 stacked glowing neon-green-lit display cubby shelves cleanly in front of kiosk face (z = 0.185..0.11)!
  for (let i = 0; i < 4; i++) {
    const cy = 0.44 + i * 0.46;
    const cubbyFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.38, 0.04)), darkMetalMat);
    cubbyFrame.position.set(-2.72, cy, 0.19);
    const cubbyBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.32, 0.03)), neonGreenMat);
    cubbyBack.position.set(-2.72, cy, 0.17);
    const cubbyShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.035, 0.14)), whiteCabinetMat);
    cubbyShelf.position.set(-2.72, cy - 0.18, 0.13);
    const cubbyBottle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.13, 8)),
      i % 2 === 0 ? cyanCabinetMat : marbleMat,
    );
    cubbyBottle.position.set(-2.72 + (i % 2 === 0 ? -0.06 : 0.06), cy - 0.1, 0.12);
    root.add(cubbyFrame, cubbyBack, cubbyShelf, cubbyBottle);
  }
  // Neon-green floor toe-kick underglow bar cleanly proud of kiosk base
  const neonKick = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.05, 0.06)), neonGreenMat);
  neonKick.position.set(-3.35, 0.04, 0.17);
  root.add(mirrorKiosk, neonMirrorRect, neonMirrorArch, boysMirrorRect, boysMirrorArch, neonKick);

  // =========================================================================
  // 14. STORAGE ROOM (Pastel Peach Walls, Black Ceiling, Green/White Striped Rug, Grey Roll-Up Shutter! Video 00:48–00:51)
  // =========================================================================
  // Grey Corrugated Metal Roll-Up Shutter Door on West Wall (video 00:50!)
  const storageShutter = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.95, 2.55)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.rollUpShutterColor, roughness: 0.48, metalness: 0.42 })),
  );
  storageShutter.position.set(-8.06, 1.28, -10.5);
  storageShutter.rotation.y = Math.PI / 2;
  root.add(storageShutter);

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
  // 15. 2F CONTROL ROOM SUITE (Dedicated Elevator Floor — Master Operations & Live 4-Screen CCTV Wall!)
  // =========================================================================
  // Matching 2F Walk-In Elevator Assembly directly connected to the North wall of the 2F Control Room!
  const elev2F = buildElevatorAssembly(32.6, '2F · CONTROL ROOM', '2F');
  const elevator2fLeftDoor = elev2F.leftDoor;
  const elevator2fRightDoor = elev2F.rightDoor;

  // Broadcast Studio Header Sign & Glowing PBB Eye Logo above the South Video Wall
  const ctlSignTex = makeSignTexture('PBB CONTROL ROOM · 2F', '#0b1220', '#38bdf8');
  disposables.push(ctlSignTex);
  const ctlSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.4, 0.38)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: ctlSignTex,
        emissive: 0xffffff,
        emissiveMap: ctlSignTex,
        emissiveIntensity: 0.9,
      }),
    ),
  );
  ctlSign.position.set(32.6, 2.98, 12.18);
  ctlSign.rotation.y = Math.PI;
  root.add(ctlSign);

  const ctl2fEye = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.15, 0.74)), pbbEyeMat);
  ctl2fEye.position.set(28.18, 2.1, 8.9);
  ctl2fEye.rotation.y = Math.PI / 2;
  root.add(ctl2fEye);

  // Subtle cyan LED perimeter cove strips along the 2F Control Room ceiling edges
  const ctlAccentStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
    }),
  );
  for (const lx of [28.25, 36.95]) {
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.05, 6.4)), ctlAccentStripMat);
    strip.position.set(lx, 3.28, 8.9);
    root.add(strip);
  }

  // Broadcast Operations Console Desk centered in 2F Control Room facing South Video Wall!
  const deskGroup = new THREE.Group();
  deskGroup.position.set(32.6, 0, 9.4);
  root.add(deskGroup);

  const deskMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.75, 0.84, 1.38)), darkMetalMat);
  deskMain.position.y = 0.42;
  deskMain.castShadow = true;
  deskMain.receiveShadow = true;
  deskGroup.add(deskMain);

  const deskTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.92, 0.06, 1.54)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.26, metalness: 0.55 })),
  );
  deskTop.position.y = 0.86;
  deskGroup.add(deskTop);

  // Illuminated Lighting & Systems Control Panel (Left Wing of Desk when facing South)
  const lightDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.38, 0.12, 0.62)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: 0x0284c7,
        emissiveIntensity: 0.6,
        roughness: 0.3,
      }),
    ),
  );
  lightDeck.position.set(0.9, 0.94, -0.2);
  lightDeck.rotation.x = -0.24;
  deskGroup.add(lightDeck);

  // Physical glowing indicator buttons on the Control Room Lighting Deck
  const btnColors = [0x38bdf8, 0x22c55e, 0xfacc15, 0xf97316, 0xef4444];
  for (let i = 0; i < 10; i++) {
    const row = i % 2;
    const col = Math.floor(i / 2);
    const btn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.04, 0.08)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: btnColors[col],
          emissive: btnColors[col],
          emissiveIntensity: 1.4,
        }),
      ),
    );
    btn.position.set(0.42 + col * 0.24, 1.0 + row * 0.04, -0.32 + row * 0.2);
    deskGroup.add(btn);
  }
  registerInteractable(lightDeck, {
    id: 'desk_control_room',
    label: 'Master House Control Console',
    actionHint: 'Open Lights & Systems',
    kind: 'control_desk',
    targetId: 'control_room',
  });

  // Illuminated CCTV Switching Console (Right Wing of Desk when facing South)
  const cctvDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.38, 0.12, 0.62)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        emissive: 0x10b981,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
    ),
  );
  cctvDeck.position.set(-0.9, 0.94, -0.2);
  cctvDeck.rotation.x = -0.24;
  deskGroup.add(cctvDeck);
  registerInteractable(cctvDeck, {
    id: 'desk_cctv',
    label: 'CCTV Surveillance Deck (14 Cams)',
    actionHint: 'Open Live Cameras',
    kind: 'cctv_desk',
    targetId: 'cctv',
  });

  // 4 Live 3D Wall-Mounted CCTV Monitors on South Wall (z = 12.16) facing North toward the operator & elevator!
  const controlMonitors: ControlMonitorMesh[] = [];
  const monitorCamIds = ['cam_living', 'cam_confession', 'cam_activity_north', 'cam_corridor'];
  const monitorPositions = [
    { x: -1.18, y: 2.18 },
    { x: 1.18, y: 2.18 },
    { x: -1.18, y: 1.28 },
    { x: 1.18, y: 1.28 },
  ];

  const videoWallBacking = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.0, 2.15, 0.14)),
    darkMetalMat,
  );
  videoWallBacking.position.set(32.6, 1.74, 12.22);
  root.add(videoWallBacking);

  monitorCamIds.forEach((camId, idx) => {
    const mp = monitorPositions[idx];
    const bezel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.44, 0.8, 0.08)), darkMetalMat);
    bezel.position.set(32.6 + mp.x, mp.y, 12.13);
    root.add(bezel);

    const screenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.36, 0.74)), screenMat);
    screen.position.set(32.6 + mp.x, mp.y, 12.08);
    screen.rotation.y = Math.PI;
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

  // Server Racks flanking West & East walls of 2F Control Room
  for (const sx of [28.75, 36.45]) {
    for (const sz of [7.6, 10.6]) {
      const rackCabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 2.38, 0.95)), darkMetalMat);
      rackCabinet.position.set(sx, 1.19, sz);
      root.add(rackCabinet);
      const ledStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, 1.82, 0.08)),
        ctlAccentStripMat,
      );
      ledStrip.position.set(sx + (sx < 32 ? 0.39 : -0.39), 1.2, sz);
      root.add(ledStrip);
    }
  }

  // Operator Ergonomic Swivel Chair facing South Desk & Video Wall
  const opChair = createArmchair(charcoalFabricMat, darkMetalMat);
  opChair.position.set(32.6, 0, 8.15);
  opChair.rotation.y = Math.PI;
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
  const confBlueNorth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.16, 3.46)), confBlueWallMat);
  confBlueNorth.position.set(4.72, 1.72, -15.86);
  const confBlueNorthEast = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.36, 3.46)), confBlueWallMat);
  confBlueNorthEast.position.set(10.68, 1.72, -15.86);
  const confBlueNorthLintel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.36, 1.12)), confBlueWallMat);
  confBlueNorthLintel.position.set(9.4, 2.9, -15.86);
  root.add(confBlueNorth, confBlueNorthEast, confBlueNorthLintel);

  // Crimson Red South Wall Glow Liner (right side when facing East, sealed flush to ceiling!)
  const confRedGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x99141c,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.22,
      roughness: 0.68,
    }),
  );
  const confRedSouth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.6, 3.46)), confRedGlowMat);
  confRedSouth.position.set(5.95, 1.72, -11.55);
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

  // Iconic 3D Backlit Woven Rattan/Bamboo Lattice Backdrop Wall (East Wall, blended with confession_room__wall_woven_rattan_panels.jpg — 21 & 22 reference frames!)
  const wovenWoodLight = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf2d9ab,
      map: textures.rattanWeaveColor,
      bumpMap: textures.rattanWeaveBump,
      bumpScale: 0.032,
      roughness: 0.54,
    }),
  );
  const wovenWoodBlueTint = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2daf8,
      map: textures.rattanWeaveColor,
      bumpMap: textures.rattanWeaveBump,
      bumpScale: 0.032,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.34,
      roughness: 0.52,
    }),
  );
  const wovenWoodPurpleTint = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6c8f5,
      map: textures.rattanWeaveColor,
      bumpMap: textures.rattanWeaveBump,
      bumpScale: 0.032,
      emissive: 0x9333ea,
      emissiveIntensity: 0.28,
      roughness: 0.52,
    }),
  );
  const wovenWoodRedTint = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf6c2be,
      map: textures.rattanWeaveColor,
      bumpMap: textures.rattanWeaveBump,
      bumpScale: 0.032,
      emissive: 0xdc2626,
      emissiveIntensity: 0.34,
      roughness: 0.52,
    }),
  );
  const latticeBacking = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.16, 4.0)), darkMetalMat);
  latticeBacking.position.set(11.18, 1.6, -13.7);
  root.add(latticeBacking);

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      const bz = -15.35 + col * 0.55;
      const by = 0.42 + row * 0.46;
      const protrude = (row + col) % 2 === 0 ? 0.19 : 0.095;
      const blockMat =
        col <= 1
          ? wovenWoodBlueTint
          : col === 2
            ? wovenWoodPurpleTint
            : col >= 5
              ? wovenWoodRedTint
              : wovenWoodLight;
      const block = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(protrude, 0.37, 0.47)),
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

  // Authentic Attached 2025 Pinoy Big Brother Eye Logo PNG mounted prominently on the woven rattan centerpiece!
  const confEyeLogo = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.15, 1.44)), pbbEyeMat);
  confEyeLogo.position.set(10.84, 1.88, -13.7);
  confEyeLogo.rotation.y = -Math.PI / 2;
  root.add(confEyeLogo);

  // Iconic Curved Yellow-Gold & Powder-Blue Confession Crescent Sofa + Sculptural 5-Petal Pink Flower Cushions & Satin Pillows (21_confession_room_view1.jpg!)
  const mustardSofaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6ad1e,
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      roughness: 0.76,
    }),
  );
  const tealSofaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16809e,
      map: textures.fabricColor,
      bumpMap: textures.fabricBump,
      bumpScale: 0.014,
      roughness: 0.76,
    }),
  );
  const purpleSatinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      bumpMap: textures.fabricBump,
      bumpScale: 0.01,
      roughness: 0.42,
      metalness: 0.08,
    }),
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
  // Sculptural 5-Petal Pink Flower Cushions + Round Velvet Teal & Purple Satin Pillows!
  for (const [fz, fRot] of [
    [-0.95, 0.28],
    [0.95, -0.28],
  ]) {
    const flower = createFlowerCushion(pinkPillowMat, mustardSofaMat);
    flower.position.set(-0.08, 0.62, fz);
    flower.rotation.y = -Math.PI / 2 + fRot;
    confSofa.add(flower);
  }
  const roundVelvetL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.11, 16)), tealSofaMat);
  roundVelvetL.rotation.z = Math.PI / 2 - 0.18;
  roundVelvetL.position.set(0.08, 0.6, -0.42);
  const roundVelvetR = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.11, 16)), purpleSatinMat);
  roundVelvetR.rotation.z = Math.PI / 2 - 0.18;
  roundVelvetR.position.set(0.08, 0.6, 0.42);
  const centerFlower = createFlowerCushion(pinkPillowMat, brightWhitePillowMat);
  centerFlower.scale.setScalar(0.86);
  centerFlower.position.set(0.1, 0.62, 0);
  centerFlower.rotation.y = -Math.PI / 2;
  confSofa.add(roundVelvetL, roundVelvetR, centerFlower);
  root.add(confSofa);
  addContactShadow(9.05, -13.7, 1.55, 3.2);

  // Soft Tan Organic Oval Rug + Curved Boom Microphone + Woven Rattan Pouf & Mottled Mint Ceramic Vase (21_confession_room_view1.jpg!)
  const confOval = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.55, 1.55, 0.025, 28)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xbba484, roughness: 0.92 })),
  );
  confOval.scale.set(1.15, 1, 1.15);
  confOval.position.set(7.45, 0.02, -13.7);
  root.add(confOval);

  // Sleek Studio Boom Microphone Stand in front of Sofa (Interactive Confession Spotlight Switch!)
  const intercomBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 0.04, 14)), darkMetalMat);
  intercomBase.position.set(7.75, 0.02, -12.65);
  const intercomPed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.036, 0.92, 10)), darkMetalMat);
  intercomPed.position.set(7.75, 0.46, -12.65);
  const boomArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.026, 1.25)), darkMetalMat);
  boomArm.position.set(7.92, 0.92, -13.15);
  boomArm.rotation.x = -0.18;
  const micHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.058, 10, 10)), charcoalFabricMat);
  micHead.position.set(7.92, 1.03, -13.72);
  registerInteractable(intercomPed, {
    id: 'sys_confession',
    label: 'Confession Room Microphone',
    actionHint: 'Toggle Spotlight Mode',
    kind: 'system',
    targetId: 'confession',
  });
  root.add(intercomBase, intercomPed, boomArm, micHead);

  // Foreground Woven Rattan Round Pouf + Mint-Green Sculptural Ceramic Vase (21_confession_room_view1.jpg!)
  const confStool = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.38, 0.46, 16)), wovenWoodLight);
  confStool.position.set(6.75, 0.23, -13.65);
  const mintVaseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7bcbb4, roughness: 0.24, metalness: 0.1 }));
  const confVase = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 16, 14)), mintVaseMat);
  confVase.scale.set(1, 1.18, 1);
  confVase.position.set(6.85, 0.34, -12.92);
  root.add(confStool, confVase);

  // =========================================================================
  // 17. ACTIVITY AREA (Iconic Diagonal Lime-Green over Burnt-Orange Walls, Glowing "PILIPINAS" Sign, Matte Black Truss Ceiling! 20_activity_area_view2.jpg)
  // =========================================================================
  const activityWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.activityWallColor,
      bumpMap: textures.plasterBump,
      bumpScale: 0.008,
      roughness: 0.74,
      metalness: 0.02,
    }),
  );
  // Full-height two-tone diagonal lime-green over burnt-orange walls around all 4 sides of Activity Arena!
  const actWallN = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(17.6, ACTIVITY_HEIGHT)), activityWallMat);
  actWallN.position.set(4.7, ACTIVITY_HEIGHT * 0.5, -25.67);
  const actWallW = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, ACTIVITY_HEIGHT)), activityWallMat);
  actWallW.position.set(-4.07, ACTIVITY_HEIGHT * 0.5, -20.9);
  actWallW.rotation.y = Math.PI / 2;
  const actWallE = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, ACTIVITY_HEIGHT)), activityWallMat);
  actWallE.position.set(13.47, ACTIVITY_HEIGHT * 0.5, -20.9);
  actWallE.rotation.y = -Math.PI / 2;
  root.add(actWallN, actWallW, actWallE);
  // South Activity wall two-tone segments cleanly skipping the two doorways ([-1.4..0.2] and [8.8..10.0])
  for (const [xA, xB] of [
    [-4.1, -1.42],
    [0.22, 8.78],
    [10.02, 13.5],
  ]) {
    const seg = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(xB - xA, ACTIVITY_HEIGHT)), activityWallMat);
    seg.position.set((xA + xB) * 0.5, ACTIVITY_HEIGHT * 0.5, -16.13);
    seg.rotation.y = Math.PI;
    root.add(seg);
  }

  // Iconic Bold Red-on-Lime "PILIPINAS" Wall Sign (mounted prominently on North & West Arena Walls — 20_activity_area_view2.jpg!)
  const pilipinasMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pilipinasSignColor,
      emissive: 0xffffff,
      emissiveMap: textures.pilipinasSignColor,
      emissiveIntensity: 0.1,
      transparent: true,
      alphaTest: 0.1,
      roughness: 0.44,
    }),
  );
  const pilipinasSignW = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 0.95)), pilipinasMat);
  pilipinasSignW.position.set(-4.02, 3.05, -20.9);
  pilipinasSignW.rotation.y = Math.PI / 2;
  const pilipinasSignN = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 0.95)), pilipinasMat);
  pilipinasSignN.position.set(10.1, 3.05, -25.63);
  root.add(pilipinasSignW, pilipinasSignN);

  // Overhead matte black industrial steel ceiling trusses + HVAC ducts spanning the 17.8m wide arena
  for (let tz = -24.2; tz <= -17.6; tz += 2.2) {
    const truss = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.4, 0.24, 0.18)), darkMetalMat);
    truss.position.set(4.7, ACTIVITY_HEIGHT - 0.35, tz);
    root.add(truss);
  }
  const arenaDuct = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.8, 0.32, 0.54)), darkMetalMat);
  arenaDuct.position.set(4.7, ACTIVITY_HEIGHT - 0.65, -20.9);
  root.add(arenaDuct);
  // Task Stage Podium on North Wall + PBB Eye Broadcast Emblem
  const stage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.38, 2.2)), darkMetalMat);
  stage.position.set(4.7, 0.19, -24.5);
  stage.receiveShadow = true;
  root.add(stage);

  const arenaEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pbbEyeTexture,
      emissive: 0xffffff,
      emissiveMap: textures.pbbEyeTexture,
      emissiveIntensity: 0.14,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.35,
    }),
  );
  const arenaEye = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 2.28)), arenaEyeMat);
  arenaEye.position.set(4.7, 3.25, -25.62);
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

  // Batch all static opaque meshes by shared material into single GPU draw calls (10x+ draw call reduction!)
  const dynamicRoots: THREE.Object3D[] = [
    ...interactables,
    elevatorLeftDoor,
    elevatorRightDoor,
    elevator2fLeftDoor,
    elevator2fRightDoor,
    saunaSteamGroup,
    treadmillBelt,
    faucetStream,
    cooktopGlow,
    washerDrum,
    bath1ShowerStream,
    bath2ShowerStream,
    bath1SinkStream,
    bath2SinkStream,
    ...physicsMeshes.values(),
  ];
  const dynamicMaterials = new Set<THREE.Material>([
    tvMaterial,
    saunaEmberMat,
    confessionRingMat,
    ...alarmBeacons,
  ]);
  doors.forEach((d) => {
    if (d.pivot.parent) dynamicRoots.push(d.pivot.parent);
    dynamicRoots.push(d.pivot, d.lockLed);
    if (d.secondaryLeaf) dynamicRoots.push(d.secondaryLeaf);
    if (!Array.isArray(d.lockLed.material)) dynamicMaterials.add(d.lockLed.material);
  });
  roomLights.forEach((rl) => {
    dynamicRoots.push(...rl.fixtureMeshes);
    if (rl.switchLed) {
      dynamicRoots.push(rl.switchLed);
      if (!Array.isArray(rl.switchLed.material)) dynamicMaterials.add(rl.switchLed.material);
    }
    dynamicMaterials.add(rl.fixtureMat);
  });
  controlMonitors.forEach((mon) => {
    dynamicRoots.push(mon.mesh);
    dynamicMaterials.add(mon.material);
  });

  optimizeStaticSceneMeshes(root, dynamicRoots, dynamicMaterials, trackGeo);

  const interactSpots = buildHouseInteractSpots();

  return {
    root,
    doors,
    roomLights,
    interactables,
    interactSpots,
    physicsMeshes,
    controlMonitors,
    tvMaterial,
    elevatorLeftDoor,
    elevatorRightDoor,
    elevator2fLeftDoor,
    elevator2fRightDoor,
    saunaEmberMat,
    saunaSteamGroup,
    treadmillBelt,
    faucetStream,
    cooktopGlow,
    washerDrum,
    bath1ShowerStream,
    bath2ShowerStream,
    bath1SinkStream,
    bath2SinkStream,
    confessionRingMat,
    alarmBeacons,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
