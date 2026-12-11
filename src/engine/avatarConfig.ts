export const AVATAR_MAX_LENGTH = 8192;

export type AvatarIconId =
  | 'kuya_eye'
  | 'crown'
  | 'flame'
  | 'star'
  | 'cat'
  | 'ghost'
  | 'sparkles'
  | 'gamepad'
  | 'glasses'
  | 'shield'
  | 'heart'
  | 'music'
  | 'bot'
  | 'zap'
  | 'smile'
  | 'trophy';

export interface AvatarBgPreset {
  id: string;
  label: string;
  from: string;
  to: string;
}

export interface AvatarFramePreset {
  id: string;
  label: string;
  color: string;
}

export const AVATAR_ICONS: ReadonlyArray<{ id: AvatarIconId; label: string }> = [
  { id: 'kuya_eye', label: 'House Eye' },
  { id: 'crown', label: 'Big Winner' },
  { id: 'star', label: 'Star' },
  { id: 'flame', label: 'Fire' },
  { id: 'cat', label: 'Cat' },
  { id: 'ghost', label: 'Ghost' },
  { id: 'sparkles', label: 'Sparkle' },
  { id: 'gamepad', label: 'Gamer' },
  { id: 'glasses', label: 'Cool' },
  { id: 'shield', label: 'Guardian' },
  { id: 'heart', label: 'Heart' },
  { id: 'music', label: 'Music' },
  { id: 'bot', label: 'Mecha' },
  { id: 'zap', label: 'Bolt' },
  { id: 'smile', label: 'Chibi' },
  { id: 'trophy', label: 'Champ' },
];

export const AVATAR_BACKGROUNDS: ReadonlyArray<AvatarBgPreset> = [
  { id: 'sky', label: 'Sky Blue', from: '#0284c7', to: '#1e3a8a' },
  { id: 'gold', label: 'Big Winner Gold', from: '#f59e0b', to: '#92400e' },
  { id: 'rose', label: 'Neon Rose', from: '#ec4899', to: '#881337' },
  { id: 'emerald', label: 'Emerald', from: '#10b981', to: '#065f46' },
  { id: 'violet', label: 'Cosmic Violet', from: '#8b5cf6', to: '#3b0764' },
  { id: 'sunset', label: 'Sunset', from: '#f97316', to: '#991b1b' },
  { id: 'ocean', label: 'Deep Teal', from: '#06b6d4', to: '#0f172a' },
  { id: 'midnight', label: 'Midnight', from: '#334155', to: '#090d16' },
  { id: 'mint', label: 'Cyber Mint', from: '#2dd4bf', to: '#115e59' },
  { id: 'crimson', label: 'Confession Red', from: '#ef4444', to: '#450a0a' },
];

export const AVATAR_FRAMES: ReadonlyArray<AvatarFramePreset> = [
  { id: 'sky', label: 'Sky', color: '#38bdf8' },
  { id: 'gold', label: 'Gold', color: '#facc15' },
  { id: 'emerald', label: 'Mint', color: '#4ade80' },
  { id: 'rose', label: 'Rose', color: '#f472b6' },
  { id: 'violet', label: 'Violet', color: '#a78bfa' },
  { id: 'amber', label: 'Amber', color: '#fb923c' },
  { id: 'cyan', label: 'Cyan', color: '#22d3ee' },
  { id: 'white', label: 'Silver', color: '#e2e8f0' },
];

export interface ParsedAvatarToken {
  icon: AvatarIconId;
  bg: string;
  frame: string;
}

const VALID_ICON_IDS = new Set<string>(AVATAR_ICONS.map((i) => i.id));
const VALID_BG_IDS = new Set<string>(AVATAR_BACKGROUNDS.map((b) => b.id));
const VALID_FRAME_IDS = new Set<string>(AVATAR_FRAMES.map((f) => f.id));

const AVATAR_TOKEN_REGEX = /^avatar:v1:([a-z0-9_]+):([a-z0-9_]+):([a-z0-9_]+)$/;
const DATA_IMAGE_REGEX = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;

export function buildAvatarToken(
  icon: AvatarIconId,
  bg: string,
  frame: string,
): string {
  const safeIcon: AvatarIconId = VALID_ICON_IDS.has(icon) ? icon : 'kuya_eye';
  const safeBg = VALID_BG_IDS.has(bg) ? bg : 'sky';
  const safeFrame = VALID_FRAME_IDS.has(frame) ? frame : 'gold';
  return `avatar:v1:${safeIcon}:${safeBg}:${safeFrame}`;
}

export function parseAvatarToken(raw: string | null | undefined): ParsedAvatarToken | null {
  if (!raw) return null;
  const match = raw.trim().match(AVATAR_TOKEN_REGEX);
  if (!match) return null;
  const [, iconRaw, bgRaw, frameRaw] = match;
  if (!VALID_ICON_IDS.has(iconRaw)) return null;
  return {
    icon: iconRaw as AvatarIconId,
    bg: VALID_BG_IDS.has(bgRaw) ? bgRaw : 'sky',
    frame: VALID_FRAME_IDS.has(frameRaw) ? frameRaw : 'gold',
  };
}

export function isCustomDataPhoto(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return trimmed.length <= AVATAR_MAX_LENGTH && DATA_IMAGE_REGEX.test(trimmed);
}

/**
 * Returns true if the string is an external URL (e.g. Google/Gmail account photo).
 * External URLs are NEVER displayed or stored in public profiles to prevent Gmail PII leaks.
 */
export function isExternalHttpUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const lower = raw.trim().toLowerCase();
  return lower.startsWith('http://') || lower.startsWith('https://');
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDefaultAvatarForUid(seed: string): string {
  const h = hashSeed(seed || 'housemate');
  const icon = AVATAR_ICONS[h % AVATAR_ICONS.length].id;
  const bg = AVATAR_BACKGROUNDS[(h >>> 4) % AVATAR_BACKGROUNDS.length].id;
  const frame = AVATAR_FRAMES[(h >>> 8) % AVATAR_FRAMES.length].id;
  return buildAvatarToken(icon, bg, frame);
}

export function randomizeAvatarToken(): string {
  const icon = AVATAR_ICONS[Math.floor(Math.random() * AVATAR_ICONS.length)].id;
  const bg = AVATAR_BACKGROUNDS[Math.floor(Math.random() * AVATAR_BACKGROUNDS.length)].id;
  const frame = AVATAR_FRAMES[Math.floor(Math.random() * AVATAR_FRAMES.length)].id;
  return buildAvatarToken(icon, bg, frame);
}

/**
 * Ensures any avatar string saved to Firestore or rendered in UI is strictly either:
 * - A custom procedural `avatar:v1:...` token, OR
 * - A compact user-uploaded `data:image/(jpeg|webp|png);base64,...` photo (<= 8192 chars).
 * Any Google/Gmail URL (`googleusercontent.com`, `https://...`) is stripped and replaced.
 */
export function sanitizePublicPhotoURL(
  raw: string | null | undefined,
  fallbackSeed = 'housemate',
): string {
  if (raw) {
    const trimmed = raw.trim();
    if (parseAvatarToken(trimmed)) return trimmed;
    if (isCustomDataPhoto(trimmed)) return trimmed;
  }
  return getDefaultAvatarForUid(fallbackSeed);
}

/**
 * Generates a privacy-safe default in-game username that NEVER exposes the player's
 * Gmail address or Google real name.
 */
export function generateSafeHousemateUsername(uid: string, preferredChibiName?: string): string {
  const cleanPreferred = (preferredChibiName || '').trim();
  if (
    cleanPreferred.length >= 2 &&
    cleanPreferred.length <= 24 &&
    !cleanPreferred.includes('@') &&
    cleanPreferred.toLowerCase() !== 'housemate'
  ) {
    return cleanPreferred;
  }
  const num = (hashSeed(uid || 'pbb') % 9000) + 1000;
  return `Housemate_${num}`;
}

export function sanitizeUsernameInput(raw: string, fallback = 'Housemate'): string {
  const cleaned = raw
    .replace(/@.*/g, '')
    .replace(/[^a-zA-Z0-9 _.-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  return cleaned.length >= 2 ? cleaned : fallback;
}

const FUN_NAME_PREFIXES = [
  'Kuya',
  'Star',
  'Lucky',
  'Chibi',
  'Neon',
  'Golden',
  'Cosmic',
  'Hyper',
  'Swift',
  'Sunny',
];

const FUN_NAME_NOUNS = [
  'Housemate',
  'Seeker',
  'Runner',
  'Watcher',
  'Champ',
  'Dreamer',
  'Spark',
  'Scout',
  'Ace',
  'Buddy',
];

export function generateRandomUsername(): string {
  const pre = FUN_NAME_PREFIXES[Math.floor(Math.random() * FUN_NAME_PREFIXES.length)];
  const noun = FUN_NAME_NOUNS[Math.floor(Math.random() * FUN_NAME_NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${pre}${noun}${num}`;
}

/**
 * Center-crops an uploaded image file to a compact square JPEG/WebP data URL
 * guaranteed to fit inside Firestore's strict 8192-char avatar budget.
 */
export async function compressImageFileToAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, or WebP).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image is too large (max 12 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image.'));
      el.src = objectUrl;
    });

    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.floor(((img.naturalWidth || img.width) - side) / 2);
    const sy = Math.floor(((img.naturalHeight || img.height) - side) / 2);

    const attempts: Array<{ size: number; quality: number }> = [
      { size: 80, quality: 0.72 },
      { size: 72, quality: 0.62 },
      { size: 64, quality: 0.54 },
      { size: 56, quality: 0.45 },
      { size: 48, quality: 0.38 },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported on this browser.');
    }

    for (const attempt of attempts) {
      canvas.width = attempt.size;
      canvas.height = attempt.size;
      ctx.clearRect(0, 0, attempt.size, attempt.size);
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(0, 0, attempt.size, attempt.size);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, attempt.size, attempt.size);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= 7900 && isCustomDataPhoto(dataUrl)) {
        return dataUrl;
      }
    }

    throw new Error('Could not compress that photo small enough. Try a simpler image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
