import React from 'react';
import {
  Bot,
  Cat,
  Crown,
  Flame,
  Gamepad2,
  Ghost,
  Glasses,
  Heart,
  Music,
  Shield,
  Smile,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  AVATAR_BACKGROUNDS,
  AVATAR_FRAMES,
  getDefaultAvatarForUid,
  isCustomDataPhoto,
  parseAvatarToken,
  type AvatarIconId,
} from '../../engine/avatarConfig';

export type PlayerAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface PlayerAvatarProps {
  avatar?: string | null;
  name: string;
  uid?: string;
  size?: PlayerAvatarSize;
  statusDotClass?: string;
  className?: string;
}

const SIZE_CLASSES: Record<
  PlayerAvatarSize,
  { box: string; icon: string; dot: string; border: string }
> = {
  xs: { box: 'w-5 h-5', icon: 'w-3 h-3', dot: 'w-2 h-2', border: '1.5px' },
  sm: { box: 'w-7 h-7', icon: 'w-3.5 h-3.5', dot: 'w-2.5 h-2.5', border: '2px' },
  md: { box: 'w-9 h-9', icon: 'w-4 h-4', dot: 'w-2.5 h-2.5', border: '2px' },
  lg: { box: 'w-12 h-12', icon: 'w-6 h-6', dot: 'w-3 h-3', border: '2px' },
  xl: { box: 'w-20 h-20', icon: 'w-10 h-10', dot: 'w-4 h-4', border: '3px' },
};

const BG_MAP = new Map(AVATAR_BACKGROUNDS.map((b) => [b.id, b]));
const FRAME_MAP = new Map(AVATAR_FRAMES.map((f) => [f.id, f]));

function renderEmblem(icon: AvatarIconId, iconClass: string): React.ReactNode {
  switch (icon) {
    case 'kuya_eye':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
          aria-hidden="true"
        >
          <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
          <circle cx="12" cy="12" r="3.2" fill="currentColor" />
        </svg>
      );
    case 'crown':
      return <Crown className={iconClass} />;
    case 'flame':
      return <Flame className={iconClass} />;
    case 'star':
      return <Star className={iconClass} />;
    case 'cat':
      return <Cat className={iconClass} />;
    case 'ghost':
      return <Ghost className={iconClass} />;
    case 'sparkles':
      return <Sparkles className={iconClass} />;
    case 'gamepad':
      return <Gamepad2 className={iconClass} />;
    case 'glasses':
      return <Glasses className={iconClass} />;
    case 'shield':
      return <Shield className={iconClass} />;
    case 'heart':
      return <Heart className={iconClass} />;
    case 'music':
      return <Music className={iconClass} />;
    case 'bot':
      return <Bot className={iconClass} />;
    case 'zap':
      return <Zap className={iconClass} />;
    case 'smile':
      return <Smile className={iconClass} />;
    case 'trophy':
      return <Trophy className={iconClass} />;
    default:
      return <Sparkles className={iconClass} />;
  }
}

/**
 * Shared privacy-safe Player Avatar component.
 * Never loads external Google/Gmail photo URLs — renders only the player's
 * custom procedural emblem (`avatar:v1:...`) or compressed user-uploaded photo.
 */
export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatar,
  name,
  uid,
  size = 'md',
  statusDotClass,
  className = '',
}) => {
  const dims = SIZE_CLASSES[size];
  const isUploadedPhoto = isCustomDataPhoto(avatar);

  const parsedToken =
    !isUploadedPhoto
      ? parseAvatarToken(avatar) ?? parseAvatarToken(getDefaultAvatarForUid(uid || name))
      : null;

  const bg = BG_MAP.get(parsedToken?.bg ?? 'sky') ?? AVATAR_BACKGROUNDS[0];
  const frame = FRAME_MAP.get(parsedToken?.frame ?? 'gold') ?? AVATAR_FRAMES[0];

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {isUploadedPhoto && avatar ? (
        <img
          src={avatar}
          alt={name || 'Housemate'}
          draggable={false}
          className={`${dims.box} rounded-full object-cover bg-[#0f172a] select-none`}
          style={{
            borderWidth: dims.border,
            borderStyle: 'solid',
            borderColor: '#38bdf8',
          }}
        />
      ) : (
        <div
          aria-label={name || 'Housemate'}
          className={`${dims.box} rounded-full flex items-center justify-center text-white shadow-inner select-none`}
          style={{
            background: `linear-gradient(135deg, ${bg.from} 0%, ${bg.to} 100%)`,
            borderWidth: dims.border,
            borderStyle: 'solid',
            borderColor: frame.color,
          }}
        >
          {renderEmblem(parsedToken?.icon ?? 'kuya_eye', `${dims.icon} drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]`)}
        </div>
      )}

      {statusDotClass && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 ${dims.dot} rounded-full border-2 border-[#0a1324] ${statusDotClass}`}
        />
      )}
    </div>
  );
};
