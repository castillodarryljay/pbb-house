import type {
  AabbCollider,
  ChibiBackAccessory,
  ChibiCharacterConfig,
  ChibiExpression,
  ChibiGlassesStyle,
  ChibiHairStyle,
  ChibiHatStyle,
  ChibiOutfitStyle,
  ChibiShoeStyle,
} from './types';

export const CHIBI_STORAGE_KEY = 'pbb_chibi_character_v1';

export const CHIBI_SKIN_PALETTE = [
  { label: 'Porcelain', hex: '#ffe4d0' },
  { label: 'Fair Peach', hex: '#f8cfa9' },
  { label: 'Warm Cream', hex: '#f1be91' },
  { label: 'Morena', hex: '#d89b6a' },
  { label: 'Honey Tan', hex: '#be7f50' },
  { label: 'Caramel', hex: '#995e39' },
  { label: 'Rich Cocoa', hex: '#6f4027' },
  { label: 'Espresso', hex: '#4c2a1a' },
];

export const CHIBI_HAIR_PALETTE = [
  { label: 'Jet Black', hex: '#1c1d24' },
  { label: 'Espresso', hex: '#3d271d' },
  { label: 'Chestnut', hex: '#7c4728' },
  { label: 'Honey Blonde', hex: '#e8b959' },
  { label: 'Sakura Pink', hex: '#f48fb1' },
  { label: 'Lavender', hex: '#a78bfa' },
  { label: 'Sky Cyan', hex: '#38bdf8' },
  { label: 'Mint', hex: '#34d399' },
  { label: 'Crimson', hex: '#dc2626' },
  { label: 'Snow White', hex: '#f1f5f9' },
];

export const CHIBI_EYE_PALETTE = [
  { label: 'Dark Mocha', hex: '#2b1c17' },
  { label: 'Ocean Blue', hex: '#1d6ce0' },
  { label: 'Emerald', hex: '#109966' },
  { label: 'Amethyst', hex: '#7c3aed' },
  { label: 'Amber Gold', hex: '#d97706' },
  { label: 'Rose Pink', hex: '#e11d74' },
  { label: 'Ruby Red', hex: '#dc2626' },
  { label: 'Ice Cyan', hex: '#06b6d4' },
];

export const CHIBI_OUTFIT_PALETTE = [
  { label: 'PBB Royal', hex: '#1d4ed8' },
  { label: 'PBB Crimson', hex: '#dc2626' },
  { label: 'PBB Gold', hex: '#facc15' },
  { label: 'Sakura', hex: '#f472b6' },
  { label: 'Lavender', hex: '#8b5cf6' },
  { label: 'Mint Teal', hex: '#14b8a6' },
  { label: 'Emerald', hex: '#10b981' },
  { label: 'Sunset', hex: '#f97316' },
  { label: 'Cloud White', hex: '#f8fafc' },
  { label: 'Charcoal', hex: '#1e293b' },
  { label: 'Denim', hex: '#3b5998' },
  { label: 'Warm Khaki', hex: '#c8a97e' },
];

export const HAIR_STYLES: Array<{ id: ChibiHairStyle; label: string }> = [
  { id: 'short_fluffy', label: 'Short Fluffy' },
  { id: 'twin_tails', label: 'Twin Tails' },
  { id: 'long_flowing', label: 'Long Flowing' },
  { id: 'ponytail', label: 'High Ponytail' },
  { id: 'twin_buns', label: 'Twin Buns' },
  { id: 'curly_bob', label: 'Curly Bob' },
  { id: 'side_sweep', label: 'Side Sweep' },
  { id: 'spiky', label: 'Spiky Hero' },
];

export const EXPRESSIONS: Array<{ id: ChibiExpression; label: string }> = [
  { id: 'happy', label: 'Happy' },
  { id: 'wink', label: 'Wink' },
  { id: 'starry', label: 'Starry' },
  { id: 'cool', label: 'Cool' },
  { id: 'shy', label: 'Shy' },
  { id: 'sleepy', label: 'Sleepy' },
];

export const OUTFIT_STYLES: Array<{ id: ChibiOutfitStyle; label: string }> = [
  { id: 'pbb_tee', label: 'PBB Housemate' },
  { id: 'hoodie', label: 'Cozy Hoodie' },
  { id: 'varsity', label: 'Varsity Jacket' },
  { id: 'overalls', label: 'Denim Overalls' },
  { id: 'dress', label: 'Pleated Dress' },
  { id: 'pajamas', label: 'Pajama Set' },
  { id: 'tracksuit', label: 'Tracksuit' },
];

export const HAT_STYLES: Array<{ id: ChibiHatStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'cap', label: 'Baseball Cap' },
  { id: 'cat_ears', label: 'Cat Ears' },
  { id: 'bunny_ears', label: 'Bunny Ears' },
  { id: 'beanie', label: 'Knit Beanie' },
  { id: 'crown', label: 'Mini Crown' },
  { id: 'headphones', label: 'Headphones' },
];

export const GLASSES_STYLES: Array<{ id: ChibiGlassesStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'round', label: 'Round' },
  { id: 'star_shades', label: 'Star Shades' },
  { id: 'square', label: 'Square' },
  { id: 'heart', label: 'Heart' },
];

export const BACK_ACCESSORIES: Array<{ id: ChibiBackAccessory; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'backpack', label: 'Mini Backpack' },
  { id: 'angel_wings', label: 'Angel Wings' },
  { id: 'devil_wings', label: 'Devil Wings' },
  { id: 'cat_tail', label: 'Cat Tail' },
];

export const SHOE_STYLES: Array<{ id: ChibiShoeStyle; label: string }> = [
  { id: 'sneakers', label: 'Sneakers' },
  { id: 'boots', label: 'Boots' },
  { id: 'slippers', label: 'Slippers' },
  { id: 'loafers', label: 'Loafers' },
];

export const DEFAULT_CHIBI_CONFIG: ChibiCharacterConfig = {
  name: 'Housemate',
  skinColor: '#f8cfa9',
  hairStyle: 'short_fluffy',
  hairColor: '#2a1d19',
  expression: 'happy',
  eyeColor: '#1d6ce0',
  blushIntensity: 0.65,
  outfitStyle: 'hoodie',
  topColor: '#1d4ed8',
  accentColor: '#facc15',
  bottomColor: '#1e293b',
  hatStyle: 'headphones',
  hatColor: '#facc15',
  glassesStyle: 'none',
  backAccessory: 'backpack',
  accessoryColor: '#dc2626',
  shoeStyle: 'sneakers',
  shoeColor: '#f8fafc',
  heightMeters: 1.56,
  headScale: 1.0,
  chaseDistance: 2.45,
};

export interface ChibiPreset {
  id: string;
  label: string;
  config: ChibiCharacterConfig;
}

export const CHIBI_PRESETS: ChibiPreset[] = [
  {
    id: 'pbb_star',
    label: 'PBB Housemate',
    config: { ...DEFAULT_CHIBI_CONFIG },
  },
  {
    id: 'sakura_neko',
    label: 'Sakura Neko',
    config: {
      name: 'Mika',
      skinColor: '#ffe4d0',
      hairStyle: 'twin_tails',
      hairColor: '#f48fb1',
      expression: 'starry',
      eyeColor: '#e11d74',
      blushIntensity: 0.85,
      outfitStyle: 'dress',
      topColor: '#f472b6',
      accentColor: '#f8fafc',
      bottomColor: '#f472b6',
      hatStyle: 'cat_ears',
      hatColor: '#f48fb1',
      glassesStyle: 'none',
      backAccessory: 'cat_tail',
      accessoryColor: '#f48fb1',
      shoeStyle: 'loafers',
      shoeColor: '#1e293b',
      heightMeters: 1.5,
      headScale: 1.04,
      chaseDistance: 2.4,
    },
  },
  {
    id: 'street_gamer',
    label: 'Street Gamer',
    config: {
      name: 'Kenji',
      skinColor: '#d89b6a',
      hairStyle: 'spiky',
      hairColor: '#1c1d24',
      expression: 'cool',
      eyeColor: '#06b6d4',
      blushIntensity: 0.25,
      outfitStyle: 'varsity',
      topColor: '#dc2626',
      accentColor: '#f8fafc',
      bottomColor: '#1e293b',
      hatStyle: 'cap',
      hatColor: '#1e293b',
      glassesStyle: 'star_shades',
      backAccessory: 'backpack',
      accessoryColor: '#facc15',
      shoeStyle: 'sneakers',
      shoeColor: '#dc2626',
      heightMeters: 1.66,
      headScale: 0.96,
      chaseDistance: 2.55,
    },
  },
  {
    id: 'cozy_bunny',
    label: 'Cozy Bunny',
    config: {
      name: 'Luna',
      skinColor: '#f1be91',
      hairStyle: 'twin_buns',
      hairColor: '#a78bfa',
      expression: 'shy',
      eyeColor: '#7c3aed',
      blushIntensity: 0.9,
      outfitStyle: 'overalls',
      topColor: '#f8fafc',
      accentColor: '#facc15',
      bottomColor: '#3b5998',
      hatStyle: 'bunny_ears',
      hatColor: '#f8fafc',
      glassesStyle: 'round',
      backAccessory: 'angel_wings',
      accessoryColor: '#f8fafc',
      shoeStyle: 'boots',
      shoeColor: '#7c4728',
      heightMeters: 1.48,
      headScale: 1.06,
      chaseDistance: 2.35,
    },
  },
  {
    id: 'royal_kuya',
    label: 'Big Winner',
    config: {
      name: 'Kuya Star',
      skinColor: '#be7f50',
      hairStyle: 'side_sweep',
      hairColor: '#e8b959',
      expression: 'wink',
      eyeColor: '#d97706',
      blushIntensity: 0.5,
      outfitStyle: 'tracksuit',
      topColor: '#14b8a6',
      accentColor: '#facc15',
      bottomColor: '#1e293b',
      hatStyle: 'crown',
      hatColor: '#facc15',
      glassesStyle: 'square',
      backAccessory: 'devil_wings',
      accessoryColor: '#8b5cf6',
      shoeStyle: 'sneakers',
      shoeColor: '#facc15',
      heightMeters: 1.62,
      headScale: 1.0,
      chaseDistance: 2.5,
    },
  },
];

export function sanitizeChibiConfig(raw: Partial<ChibiCharacterConfig> | null | undefined): ChibiCharacterConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CHIBI_CONFIG };
  const isHex = (v: unknown, fb: string) =>
    typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb;
  const pick = <T extends string>(val: unknown, list: Array<{ id: T }>, fb: T): T =>
    typeof val === 'string' && list.some((i) => i.id === val) ? (val as T) : fb;
  const clamp = (val: unknown, lo: number, hi: number, fb: number) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.min(hi, Math.max(lo, val)) : fb;

  return {
    name:
      typeof raw.name === 'string' && raw.name.trim().length > 0
        ? raw.name.trim().slice(0, 18)
        : DEFAULT_CHIBI_CONFIG.name,
    skinColor: isHex(raw.skinColor, DEFAULT_CHIBI_CONFIG.skinColor),
    hairStyle: pick(raw.hairStyle, HAIR_STYLES, DEFAULT_CHIBI_CONFIG.hairStyle),
    hairColor: isHex(raw.hairColor, DEFAULT_CHIBI_CONFIG.hairColor),
    expression: pick(raw.expression, EXPRESSIONS, DEFAULT_CHIBI_CONFIG.expression),
    eyeColor: isHex(raw.eyeColor, DEFAULT_CHIBI_CONFIG.eyeColor),
    blushIntensity: clamp(raw.blushIntensity, 0, 1, DEFAULT_CHIBI_CONFIG.blushIntensity),
    outfitStyle: pick(raw.outfitStyle, OUTFIT_STYLES, DEFAULT_CHIBI_CONFIG.outfitStyle),
    topColor: isHex(raw.topColor, DEFAULT_CHIBI_CONFIG.topColor),
    accentColor: isHex(raw.accentColor, DEFAULT_CHIBI_CONFIG.accentColor),
    bottomColor: isHex(raw.bottomColor, DEFAULT_CHIBI_CONFIG.bottomColor),
    hatStyle: pick(raw.hatStyle, HAT_STYLES, DEFAULT_CHIBI_CONFIG.hatStyle),
    hatColor: isHex(raw.hatColor, DEFAULT_CHIBI_CONFIG.hatColor),
    glassesStyle: pick(raw.glassesStyle, GLASSES_STYLES, DEFAULT_CHIBI_CONFIG.glassesStyle),
    backAccessory: pick(raw.backAccessory, BACK_ACCESSORIES, DEFAULT_CHIBI_CONFIG.backAccessory),
    accessoryColor: isHex(raw.accessoryColor, DEFAULT_CHIBI_CONFIG.accessoryColor),
    shoeStyle: pick(raw.shoeStyle, SHOE_STYLES, DEFAULT_CHIBI_CONFIG.shoeStyle),
    shoeColor: isHex(raw.shoeColor, DEFAULT_CHIBI_CONFIG.shoeColor),
    heightMeters: clamp(raw.heightMeters, 1.35, 1.75, DEFAULT_CHIBI_CONFIG.heightMeters),
    headScale: clamp(raw.headScale, 0.85, 1.2, DEFAULT_CHIBI_CONFIG.headScale),
    chaseDistance: clamp(raw.chaseDistance, 1.6, 3.4, DEFAULT_CHIBI_CONFIG.chaseDistance),
  };
}

export function loadSavedChibiConfig(): ChibiCharacterConfig {
  try {
    if (typeof window === 'undefined') return { ...DEFAULT_CHIBI_CONFIG };
    const raw = window.localStorage.getItem(CHIBI_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CHIBI_CONFIG };
    return sanitizeChibiConfig(JSON.parse(raw) as Partial<ChibiCharacterConfig>);
  } catch {
    return { ...DEFAULT_CHIBI_CONFIG };
  }
}

export function saveChibiConfig(config: ChibiCharacterConfig): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(CHIBI_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function randomizeChibiConfig(currentName?: string): ChibiCharacterConfig {
  const rand = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  return {
    name: currentName && currentName.trim() ? currentName : 'Housemate',
    skinColor: rand(CHIBI_SKIN_PALETTE).hex,
    hairStyle: rand(HAIR_STYLES).id,
    hairColor: rand(CHIBI_HAIR_PALETTE).hex,
    expression: rand(EXPRESSIONS).id,
    eyeColor: rand(CHIBI_EYE_PALETTE).hex,
    blushIntensity: Number((0.3 + Math.random() * 0.65).toFixed(2)),
    outfitStyle: rand(OUTFIT_STYLES).id,
    topColor: rand(CHIBI_OUTFIT_PALETTE).hex,
    accentColor: rand(CHIBI_OUTFIT_PALETTE).hex,
    bottomColor: rand(CHIBI_OUTFIT_PALETTE).hex,
    hatStyle: rand(HAT_STYLES).id,
    hatColor: rand(CHIBI_OUTFIT_PALETTE).hex,
    glassesStyle: rand(GLASSES_STYLES).id,
    backAccessory: rand(BACK_ACCESSORIES).id,
    accessoryColor: rand(CHIBI_OUTFIT_PALETTE).hex,
    shoeStyle: rand(SHOE_STYLES).id,
    shoeColor: rand(CHIBI_OUTFIT_PALETTE).hex,
    heightMeters: Number((1.44 + Math.random() * 0.24).toFixed(2)),
    headScale: Number((0.92 + Math.random() * 0.18).toFixed(2)),
    chaseDistance: 2.45,
  };
}

/**
 * Pure, zero-allocation-friendly chase-camera spring-arm collision solver.
 * Traces a ray from the character pivot (px, py, pz) backwards along the camera
 * direction (dx, dy, dz) up to desiredDistance, clamping safely inside walls,
 * closed doors, floor, and room ceiling height so Chase Cam never clips out of bounds.
 */
export function computeChaseCameraPosition(
  pivotX: number,
  pivotY: number,
  pivotZ: number,
  backDirX: number,
  backDirY: number,
  backDirZ: number,
  desiredDistance: number,
  colliders: AabbCollider[],
  ceilingY: number,
  margin = 0.24,
): { x: number; y: number; z: number; distance: number } {
  let maxDist = Math.max(0.55, desiredDistance);

  // Clamp against ceiling & floor first
  if (backDirY > 1e-4) {
    const ceilDist = (ceilingY - margin - pivotY) / backDirY;
    if (ceilDist > 0.35 && ceilDist < maxDist) maxDist = ceilDist;
  } else if (backDirY < -1e-4) {
    const floorDist = (0.32 - pivotY) / backDirY;
    if (floorDist > 0.35 && floorDist < maxDist) maxDist = floorDist;
  }

  // Exact slab intersection against every wall & tall collider (ignore low furniture <= 1.25m)
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const cMaxY = c.maxY ?? 3.4;
    const cMinY = c.minY ?? 0;
    if (cMaxY < 1.35) continue; // Allow camera to smoothly pass above tables/sofas/beds

    const minX = c.minX - margin;
    const maxX = c.maxX + margin;
    const minY = cMinY - margin * 0.5;
    const maxY = cMaxY + margin * 0.5;
    const minZ = c.minZ - margin;
    const maxZ = c.maxZ + margin;

    let tmin = 0;
    let tmax = maxDist;

    // X slab
    if (Math.abs(backDirX) < 1e-6) {
      if (pivotX < minX || pivotX > maxX) continue;
    } else {
      const inv = 1 / backDirX;
      let t1 = (minX - pivotX) * inv;
      let t2 = (maxX - pivotX) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Y slab
    if (Math.abs(backDirY) < 1e-6) {
      if (pivotY < minY || pivotY > maxY) continue;
    } else {
      const inv = 1 / backDirY;
      let t1 = (minY - pivotY) * inv;
      let t2 = (maxY - pivotY) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(backDirZ) < 1e-6) {
      if (pivotZ < minZ || pivotZ > maxZ) continue;
    } else {
      const inv = 1 / backDirZ;
      let t1 = (minZ - pivotZ) * inv;
      let t2 = (maxZ - pivotZ) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin >= 0.05 && tmin < maxDist) {
      maxDist = tmin;
    }
  }

  const finalDist = Math.max(0.45, maxDist);
  return {
    x: pivotX + backDirX * finalDist,
    y: Math.max(0.28, Math.min(ceilingY - 0.18, pivotY + backDirY * finalDist)),
    z: pivotZ + backDirZ * finalDist,
    distance: finalDist,
  };
}

/**
 * Unscaled standing height (meters) of the open-source `Body.glb` rigged Chibi.
 * Scaling by `heightMeters / CHIBI_MODEL_BASE_HEIGHT` keeps the Chibi true to
 * the user's chosen real-world stature (`1.35m..1.75m`).
 */
export const CHIBI_MODEL_BASE_HEIGHT = 2.32;

export interface BedSpotBounds {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  pose: {
    x: number;
    eyeY: number;
    z: number;
    yaw: number;
    pitch?: number;
  };
}

export interface BedLyingPlacement {
  rigX: number;
  rigY: number;
  rigZ: number;
  camX: number;
  camEyeY: number;
  camZ: number;
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  headX: number;
  headZ: number;
  feetX: number;
  feetZ: number;
}

/**
 * Pure placement solver for lying cleanly atop any PBB House bed or sun lounger.
 * Accounts for `Lie_Idle` rig orientation (head extends along local -Z, feet along +Z)
 * so the character's head rests squarely on the pillow with zero headboard/wall clipping
 * and feet stay comfortably inside the foot of the mattress.
 */
export function computeBedLyingPlacement(
  spot: BedSpotBounds,
  heightMeters: number,
): BedLyingPlacement {
  const s = heightMeters / CHIBI_MODEL_BASE_HEIGHT;
  const isLounger = spot.id.includes('lounger');

  // Camera forward unit vector along the bed (pillow -> foot direction)
  const footDirX = -Math.sin(spot.pose.yaw);
  const footDirZ = -Math.cos(spot.pose.yaw);

  const cx = (spot.minX + spot.maxX) * 0.5;
  const cz = (spot.minZ + spot.maxZ) * 0.5;
  const halfLenX = (spot.maxX - spot.minX) * 0.5;
  const halfLenZ = (spot.maxZ - spot.minZ) * 0.5;
  const bedHalfLength = Math.abs(footDirX) * halfLenX + Math.abs(footDirZ) * halfLenZ;

  // Distance from headboard outer edge to the center of the pillow
  const pillowRestOffset = isLounger ? 0.44 : 0.48;
  const headboardDistFromCenter = bedHalfLength - pillowRestOffset;

  const pillowX = cx - footDirX * headboardDistFromCenter;
  const pillowZ = cz - footDirZ * headboardDistFromCenter;

  // In Lie_Idle, head bone sits ~0.78*s along -Z from hips, feet extend ~1.10*s along +Z
  const headOffset = 0.76 * s;
  const footExtent = 1.08 * s;

  // Place hips so head rests directly on the pillow, clamped inside the mattress length
  let rigX = pillowX + footDirX * headOffset;
  let rigZ = pillowZ + footDirZ * headOffset;

  // Keep feet safely inside the foot edge (0.12m margin) while preserving head clearance
  const footMargin = 0.1;
  const maxRigAlongBed = bedHalfLength - footMargin - footExtent;
  const rigAlongBed = (rigX - cx) * footDirX + (rigZ - cz) * footDirZ;
  if (rigAlongBed > maxRigAlongBed) {
    const pull = rigAlongBed - maxRigAlongBed;
    rigX -= footDirX * pull;
    rigZ -= footDirZ * pull;
  }

  // Mattress top is 0.574m (runner) / 0.54m (duvet); lounger pad top is 0.425m.
  // In Lie_Idle, hips sit at ~0.327*s above rig origin and back skin sits at ~0.13*s above origin.
  const rigY = isLounger ? 0.30 : 0.42;

  const headX = rigX - footDirX * headOffset;
  const headZ = rigZ - footDirZ * headOffset;
  const feetX = rigX + footDirX * footExtent;
  const feetZ = rigZ + footDirZ * footExtent;

  return {
    rigX,
    rigY,
    rigZ,
    camX: headX + footDirX * 0.08,
    camEyeY: isLounger ? 0.78 : 0.86,
    camZ: headZ + footDirZ * 0.08,
    pivotX: cx + footDirX * 0.06,
    pivotY: isLounger ? 0.72 : 0.88,
    pivotZ: cz + footDirZ * 0.06,
    headX,
    headZ,
    feetX,
    feetZ,
  };
}

/**
 * Pure placement solver for sitting cleanly on any PBB House chair, sofa, stool, or bench.
 */
export function computeSeatPlacement(
  pose: { x: number; eyeY: number; z: number; yaw: number },
  heightMeters: number,
): { rigX: number; rigY: number; rigZ: number } {
  const s = heightMeters / CHIBI_MODEL_BASE_HEIGHT;
  const fwdX = -Math.sin(pose.yaw);
  const fwdZ = -Math.cos(pose.yaw);
  const forwardShift = 0.2 * s;
  return {
    rigX: pose.x + fwdX * forwardShift,
    rigY: 0.2,
    rigZ: pose.z + fwdZ * forwardShift,
  };
}

