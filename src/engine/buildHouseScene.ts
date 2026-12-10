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
 * Build a composite 6-part modern bed (headboard, frame, mattress, folded duvet, 2 pillows, nightstand + lamp).
 */
function createDetailedBed(
  woodMat: THREE.Material,
  mattressMat: THREE.Material,
  duvetMat: THREE.Material,
  pillowMat: THREE.Material,
  lampGlowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  // Frame base (1.1m wide x 2.05m long)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.26, 2.06), woodMat);
  frame.position.y = 0.18;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  // Corner legs
  for (const lx of [-0.5, 0.5]) {
    for (const lz of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.12, 8), woodMat);
      leg.position.set(lx, 0.06, lz);
      g.add(leg);
    }
  }

  // Headboard at -Z end
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.96, 0.09), woodMat);
  headboard.position.set(0, 0.52, -1.01);
  headboard.castShadow = true;
  g.add(headboard);

  // Mattress
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.22, 1.96), mattressMat);
  mattress.position.set(0, 0.41, 0.01);
  mattress.receiveShadow = true;
  g.add(mattress);

  // Folded colored duvet
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.07, 0.12, 1.38), duvetMat);
  duvet.position.set(0, 0.49, 0.28);
  duvet.castShadow = true;
  g.add(duvet);

  // Pillow
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.38), pillowMat);
  pillow.position.set(0, 0.56, -0.7);
  pillow.rotation.x = 0.12;
  g.add(pillow);

  // Compact side reading lamp mounted on headboard
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.14, 10), lampGlowMat);
  lampShade.position.set(0.42, 0.88, -0.92);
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
      color: 0xd98c97,
      map: textures.fabricColor,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  const slateFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x456789,
      map: textures.fabricColor,
      roughness: 0.84,
      metalness: 0.02,
    }),
  );
  const terracottaFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc86342,
      map: textures.fabricColor,
      roughness: 0.82,
      metalness: 0.0,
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

    // Floor slab (slightly offset sauna floor by +0.02 to avoid Z-fighting with External Den deck)
    const floorY = room.id === 'sauna' ? 0.025 : 0;
    const floorGeo = trackGeo(new THREE.PlaneGeometry(w, d));
    const floorMesh = new THREE.Mesh(floorGeo, floorMaterials[room.floorMaterial]);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(cx, floorY, cz);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);

    // Ceiling (External Den has architectural open slatted pergola + skylight instead of solid roof)
    if (room.outdoor) {
      const beamCount = 12;
      const beamGeo = trackGeo(new THREE.BoxGeometry(w, 0.14, 0.12));
      for (let i = 0; i < beamCount; i++) {
        const bz = room.bounds.minZ + 0.8 + (i / (beamCount - 1)) * (d - 1.6);
        const beam = new THREE.Mesh(beamGeo, walnutMat);
        beam.position.set(cx, room.ceilingHeight - 0.05, bz);
        root.add(beam);
      }
    } else {
      const ceilGeo = trackGeo(new THREE.PlaneGeometry(w, d));
      const ceilMesh = new THREE.Mesh(
        ceilGeo,
        room.id === 'control_room' || room.id === 'confession' ? darkCeilingMat : ceilingMat,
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

    const motif = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 24)),
      trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 })),
    );
    motif.rotation.x = Math.PI / 2;
    motif.position.set(ax, 1.95, 9.855);
    root.add(motif);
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
  // 11. EXTERNAL DEN & CEDAR SAUNA WITH LIVE STEAM PARTICLES
  // =========================================================================
  // Sauna benches (2-tier L-bench) + Hot Stone Heater Stove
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

  // External Den L-Sofa next to Sauna
  const denSofaA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.42, 0.88)), creamFabricMat);
  denSofaA.position.set(-11.1, 0.24, 4.9);
  denSofaA.castShadow = true;
  const denSofaB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.42, 2.2)), creamFabricMat);
  denSofaB.position.set(-10.1, 0.24, 6.2);
  denSofaB.castShadow = true;
  root.add(denSofaA, denSofaB);

  // 3 Stacked Outdoor Sun Lounger Daybeds (exact match to 3 rectangles in blueprint!)
  for (let i = 0; i < 3; i++) {
    const lz = 9.8 + i * 1.45;
    const lounger = new THREE.Group();
    lounger.position.set(-11.2, 0, lz);
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.22, 0.88)), walnutMat);
    frame.position.y = 0.18;
    frame.castShadow = true;
    lounger.add(frame);
    const pad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 0.12, 0.82)), creamFabricMat);
    pad.position.y = 0.34;
    lounger.add(pad);
    const headrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.14, 0.78)), terracottaFabricMat);
    headrest.position.set(-0.75, 0.46, 0);
    headrest.rotation.z = -0.32;
    lounger.add(headrest);
    root.add(lounger);
  }

  // Outdoor Sofa against East wall + 2 Curved Lounge Chairs in SW Corner (exact blueprint match!)
  const denEastSofa = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.48, 2.55)), creamFabricMat);
  denEastSofa.position.set(-10.0, 0.26, 17.8);
  denEastSofa.castShadow = true;
  root.add(denEastSofa);

  const denChair1 = createArmchair(terracottaFabricMat, walnutMat);
  denChair1.position.set(-14.6, 0, 20.3);
  denChair1.rotation.y = 0.65;
  const denChair2 = createArmchair(terracottaFabricMat, walnutMat);
  denChair2.position.set(-13.1, 0, 20.5);
  denChair2.rotation.y = -0.45;
  root.add(denChair1, denChair2);

  // =========================================================================
  // 12. GIRLS' BEDROOM (8 Beds + 2 Lounge Chairs + North Wardrobe Wall)
  // =========================================================================
  const whiteSheetMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8f6f2, roughness: 0.86 }));
  // 4 beds along East wall & 4 beds along West wall (exact blueprint match!)
  const girlsBedZs = [3.6, 5.2, 6.8, 8.4];
  for (const bz of girlsBedZs) {
    const eastBed = createDetailedBed(oakWoodMat, whiteSheetMat, blushFabricMat, creamFabricMat, bedLampMat);
    eastBed.position.set(-3.05, 0, bz);
    eastBed.rotation.y = -Math.PI / 2;
    root.add(eastBed);
  }
  const girlsWestBedZs = [5.4, 6.9, 8.4];
  for (const bz of girlsWestBedZs) {
    const westBed = createDetailedBed(oakWoodMat, whiteSheetMat, blushFabricMat, creamFabricMat, bedLampMat);
    westBed.position.set(-7.95, 0, bz);
    westBed.rotation.y = Math.PI / 2;
    root.add(westBed);
  }
  // 2 Girls' lounge chairs in NW nook
  for (const cz of [2.5, 3.65]) {
    const ch = createArmchair(blushFabricMat, oakWoodMat);
    ch.position.set(-8.2, 0, cz);
    ch.rotation.y = Math.PI / 2 + 0.15;
    root.add(ch);
  }
  // Built-in Wardrobe Lockers along North Partition Wall (z = 1.45)
  const girlsWardrobe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 2.25, 0.58)), whiteCabinetMat);
  girlsWardrobe.position.set(-5.6, 1.125, 1.42);
  girlsWardrobe.castShadow = true;
  root.add(girlsWardrobe);

  // =========================================================================
  // 13. BOYS' BEDROOM (5 East Beds + 3 West Beds + 2 Chairs + South Wardrobes)
  // =========================================================================
  const boysEastZs = [-7.8, -6.3, -4.8, -3.3, -1.8];
  for (const bz of boysEastZs) {
    const b = createDetailedBed(walnutMat, whiteSheetMat, slateFabricMat, creamFabricMat, bedLampMat);
    b.position.set(-3.05, 0, bz);
    b.rotation.y = -Math.PI / 2;
    root.add(b);
  }
  const boysWestZs = [-7.8, -6.3, -4.8];
  for (const bz of boysWestZs) {
    const b = createDetailedBed(walnutMat, whiteSheetMat, slateFabricMat, creamFabricMat, bedLampMat);
    b.position.set(-7.95, 0, bz);
    b.rotation.y = Math.PI / 2;
    root.add(b);
  }
  // 2 Boys' lounge chairs in SW nook
  for (const cz of [-2.4, -1.15]) {
    const ch = createArmchair(slateFabricMat, walnutMat);
    ch.position.set(-8.2, 0, cz);
    ch.rotation.y = Math.PI / 2 - 0.12;
    root.add(ch);
  }
  // Built-in Wardrobes along South Partition Wall (z = 0.58)
  const boysWardrobe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 2.25, 0.58)), walnutMat);
  boysWardrobe.position.set(-5.6, 1.125, 0.58);
  boysWardrobe.castShadow = true;
  root.add(boysWardrobe);

  // =========================================================================
  // 14. STORAGE ROOM (Industrial Supply Racks & Labeled Trunks)
  // =========================================================================
  for (const rx of [-7.4, -5.6, -3.8]) {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(rx, 0, -11.55);
    for (const px of [-0.62, 0.62]) {
      for (const pz of [-0.28, 0.28]) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 2.1, 0.05)), darkMetalMat);
        post.position.set(px, 1.05, pz);
        rackGroup.add(post);
      }
    }
    for (const sy of [0.3, 0.95, 1.6]) {
      const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.3, 0.04, 0.6)), brushedSteelMat);
      shelf.position.y = sy;
      rackGroup.add(shelf);
      const box = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.45, 0.34, 0.42)),
        sy === 0.95 ? cyanCabinetMat : oakWoodMat,
      );
      box.position.set(sy === 0.3 ? -0.26 : 0.22, sy + 0.19, 0);
      rackGroup.add(box);
    }
    root.add(rackGroup);
  }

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
  // 16. CONFESSION ROOM (Dramatic Curved Sofa, Glowing Eye Ring, Slat Walls)
  // =========================================================================
  const confSlatBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 3.2, 4.3)), slatWoodMat);
  confSlatBack.position.set(11.2, 1.6, -13.7);
  root.add(confSlatBack);

  // Iconic Illuminated Circular Ring behind/above Confession Chair
  const confessionRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd7b0,
      emissive: 0xff6b35,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
  );
  const eyeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.95, 0.06, 12, 36)), confessionRingMat);
  eyeRing.position.set(11.08, 1.75, -13.7);
  eyeRing.rotation.y = Math.PI / 2;
  root.add(eyeRing);

  // Iconic Plush Confession Room Curved Sofa (facing East toward the glowing eye & oval rug)
  const confSofa = new THREE.Group();
  confSofa.position.set(6.3, 0, -13.7);
  const cSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.05, 0.36, 2.35)), terracottaFabricMat);
  cSeat.position.y = 0.28;
  cSeat.castShadow = true;
  confSofa.add(cSeat);
  const cBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.78, 2.45)), terracottaFabricMat);
  cBack.position.set(-0.46, 0.68, 0);
  cBack.castShadow = true;
  confSofa.add(cBack);
  for (const az of [-1.18, 1.18]) {
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.54, 0.24)), terracottaFabricMat);
    arm.position.set(0, 0.45, az);
    confSofa.add(arm);
  }
  root.add(confSofa);

  // Oval Accent Rug / Pedestal in front of Confession Sofa (exact blueprint oval!)
  const confOval = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.03, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3d39, roughness: 0.9 })),
  );
  confOval.scale.set(0.75, 1, 1.18);
  confOval.position.set(8.5, 0.025, -13.7);
  root.add(confOval);

  // Interactive Big Brother Confession Speaker Pedestal
  const intercomPed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.08, 12)), darkMetalMat);
  intercomPed.position.set(9.8, 0.54, -13.7);
  registerInteractable(intercomPed, {
    id: 'sys_confession',
    label: 'Confession Room Intercom',
    actionHint: 'Toggle Spotlight Mode',
    kind: 'system',
    targetId: 'confession',
  });
  root.add(intercomPed);

  // =========================================================================
  // 17. ACTIVITY AREA (Double-Height Steel Trusses + Weekly Task Podium)
  // =========================================================================
  // Overhead industrial steel ceiling trusses spanning the 17.8m wide arena
  for (let tz = -24.2; tz <= -17.6; tz += 2.2) {
    const truss = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.4, 0.24, 0.18)), darkMetalMat);
    truss.position.set(4.7, ACTIVITY_HEIGHT - 0.35, tz);
    root.add(truss);
  }
  // Task Stage Podium on North Wall
  const stage = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.38, 2.2)), darkMetalMat);
  stage.position.set(4.7, 0.19, -24.5);
  stage.receiveShadow = true;
  root.add(stage);

  const arenaSignTex = makeSignTexture('ACTIVITY AREA — WEEKLY TASK ARENA', '#1e3a8a', '#facc15');
  disposables.push(arenaSignTex);
  const arenaSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(5.6, 1.2)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: arenaSignTex,
        emissive: 0xffffff,
        emissiveMap: arenaSignTex,
        emissiveIntensity: 0.72,
      }),
    ),
  );
  arenaSign.position.set(4.7, 3.2, -25.64);
  root.add(arenaSign);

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
