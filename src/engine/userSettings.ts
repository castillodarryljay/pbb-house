export type TouchControlVisibility = 'auto' | 'on' | 'off';
export type JoystickSize = 'compact' | 'medium' | 'large';
export type GraphicsQuality = 'auto' | 'performance' | 'high';
export type HudDensity = 'compact' | 'standard';

export interface UserSettings {
  touchControls: TouchControlVisibility;
  joystickSize: JoystickSize;
  leftHandedControls: boolean;
  lookSensitivity: number; // 0.4 .. 2.2
  invertLookY: boolean;
  fov: number; // 58 .. 86
  masterVolume: number; // 0 .. 100
  showMinimap: boolean;
  showReticle: boolean;
  graphicsQuality: GraphicsQuality;
  hudDensity: HudDensity;
}

export const SETTINGS_STORAGE_KEY = 'pbb_house_settings_v1';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  touchControls: 'auto',
  joystickSize: 'medium',
  leftHandedControls: false,
  lookSensitivity: 1.0,
  invertLookY: false,
  fov: 68,
  masterVolume: 80,
  showMinimap: true,
  showReticle: true,
  graphicsQuality: 'auto',
  hudDensity: 'standard',
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function sanitizeUserSettings(raw: Partial<UserSettings> | null | undefined): UserSettings {
  const s = raw && typeof raw === 'object' ? raw : {};
  const touchControls: TouchControlVisibility =
    s.touchControls === 'auto' || s.touchControls === 'on' || s.touchControls === 'off'
      ? s.touchControls
      : DEFAULT_USER_SETTINGS.touchControls;
  const joystickSize: JoystickSize =
    s.joystickSize === 'compact' || s.joystickSize === 'medium' || s.joystickSize === 'large'
      ? s.joystickSize
      : DEFAULT_USER_SETTINGS.joystickSize;
  const graphicsQuality: GraphicsQuality =
    s.graphicsQuality === 'auto' || s.graphicsQuality === 'performance' || s.graphicsQuality === 'high'
      ? s.graphicsQuality
      : DEFAULT_USER_SETTINGS.graphicsQuality;
  const hudDensity: HudDensity =
    s.hudDensity === 'compact' || s.hudDensity === 'standard'
      ? s.hudDensity
      : DEFAULT_USER_SETTINGS.hudDensity;

  return {
    touchControls,
    joystickSize,
    leftHandedControls:
      typeof s.leftHandedControls === 'boolean'
        ? s.leftHandedControls
        : DEFAULT_USER_SETTINGS.leftHandedControls,
    lookSensitivity: Number(
      clampNum(s.lookSensitivity, 0.4, 2.2, DEFAULT_USER_SETTINGS.lookSensitivity).toFixed(2),
    ),
    invertLookY:
      typeof s.invertLookY === 'boolean' ? s.invertLookY : DEFAULT_USER_SETTINGS.invertLookY,
    fov: Math.round(clampNum(s.fov, 58, 86, DEFAULT_USER_SETTINGS.fov)),
    masterVolume: Math.round(
      clampNum(s.masterVolume, 0, 100, DEFAULT_USER_SETTINGS.masterVolume),
    ),
    showMinimap:
      typeof s.showMinimap === 'boolean' ? s.showMinimap : DEFAULT_USER_SETTINGS.showMinimap,
    showReticle:
      typeof s.showReticle === 'boolean' ? s.showReticle : DEFAULT_USER_SETTINGS.showReticle,
    graphicsQuality,
    hudDensity,
  };
}

export function loadSavedUserSettings(): UserSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    return sanitizeUserSettings(JSON.parse(raw) as Partial<UserSettings>);
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function saveUserSettings(settings: UserSettings): void {
  try {
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify(sanitizeUserSettings(settings)),
    );
  } catch {
    // Ignore private-mode / quota errors
  }
}

export interface JoystickVectorResult {
  /** Normalized forward/back axis in [-1, 1] (+1 = forward/up, -1 = backward/down) */
  forward: number;
  /** Normalized left/right strafe axis in [-1, 1] (+1 = right, -1 = left) */
  right: number;
  /** Clamped thumbstick knob offset X in CSS pixels */
  knobX: number;
  /** Clamped thumbstick knob offset Y in CSS pixels */
  knobY: number;
  /** Normalized radial magnitude in [0, 1] after deadzone */
  magnitude: number;
  /** True when pushed near the outer rim (triggers smooth sprint boost) */
  sprinting: boolean;
}

/**
 * Pure analog thumbstick math: applies radial deadzone, circular radius clamping,
 * smooth nonlinear response curve, and outer-rim sprint detection.
 */
export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadiusPx: number,
  deadzoneRatio = 0.14,
): JoystickVectorResult {
  const radius = Math.max(8, maxRadiusPx);
  const rawDist = Math.hypot(dx, dy);
  if (rawDist <= 0.0001) {
    return { forward: 0, right: 0, knobX: 0, knobY: 0, magnitude: 0, sprinting: false };
  }

  const clampedDist = Math.min(rawDist, radius);
  const ux = dx / rawDist;
  const uy = dy / rawDist;
  const knobX = ux * clampedDist;
  const knobY = uy * clampedDist;

  const normDist = clampedDist / radius;
  if (normDist <= deadzoneRatio) {
    return { forward: 0, right: 0, knobX, knobY, magnitude: 0, sprinting: false };
  }

  const rescaled = Math.min(1, (normDist - deadzoneRatio) / (1 - deadzoneRatio));
  const curved = Math.pow(rescaled, 1.15);
  const right = Number((ux * curved).toFixed(4));
  const forward = Number((-uy * curved).toFixed(4));

  return {
    forward,
    right,
    knobX,
    knobY,
    magnitude: Number(curved.toFixed(4)),
    sprinting: normDist >= 0.88 && forward > 0.45,
  };
}

export function getJoystickBaseDiameter(
  size: JoystickSize,
  isShortLandscape: boolean,
  isNarrowPortrait: boolean,
): number {
  const base = size === 'compact' ? 96 : size === 'large' ? 132 : 114;
  if (isShortLandscape) return Math.round(base * 0.88);
  if (isNarrowPortrait) return Math.round(base * 0.94);
  return base;
}
