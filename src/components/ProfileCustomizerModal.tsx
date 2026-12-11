import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Dices,
  ImagePlus,
  Palette,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCog,
} from 'lucide-react';
import {
  AVATAR_BACKGROUNDS,
  AVATAR_FRAMES,
  AVATAR_ICONS,
  buildAvatarToken,
  compressImageFileToAvatarDataUrl,
  generateRandomUsername,
  getDefaultAvatarForUid,
  isCustomDataPhoto,
  parseAvatarToken,
  randomizeAvatarToken,
  sanitizePublicPhotoURL,
  sanitizeUsernameInput,
  type AvatarIconId,
} from '../engine/avatarConfig';
import { formatFriendCode } from '../engine/friendsTypes';
import { GamePanelShell, GameSegmentedTabs } from './ui/GamePanelShell';
import { PlayerAvatar } from './ui/PlayerAvatar';

interface ProfileCustomizerModalProps {
  uid: string;
  currentUsername: string;
  currentAvatar: string;
  friendCode?: string | null;
  onSave: (nextUsername: string, nextAvatar: string) => Promise<void>;
  onClose: () => void;
}

type CustomizerTab = 'studio' | 'upload';

export const ProfileCustomizerModal: React.FC<ProfileCustomizerModalProps> = ({
  uid,
  currentUsername,
  currentAvatar,
  friendCode,
  onSave,
  onClose,
}) => {
  const initialSafeAvatar = useMemo(
    () => sanitizePublicPhotoURL(currentAvatar, uid),
    [currentAvatar, uid],
  );
  const initialToken = useMemo(
    () =>
      parseAvatarToken(initialSafeAvatar) ??
      parseAvatarToken(getDefaultAvatarForUid(uid)) ?? {
        icon: 'kuya_eye' as AvatarIconId,
        bg: 'sky',
        frame: 'gold',
      },
    [initialSafeAvatar, uid],
  );

  const [tab, setTab] = useState<CustomizerTab>(
    isCustomDataPhoto(initialSafeAvatar) ? 'upload' : 'studio',
  );
  const [username, setUsername] = useState<string>(currentUsername);
  const [iconId, setIconId] = useState<AvatarIconId>(initialToken.icon);
  const [bgId, setBgId] = useState<string>(initialToken.bg);
  const [frameId, setFrameId] = useState<string>(initialToken.frame);
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(
    isCustomDataPhoto(initialSafeAvatar) ? initialSafeAvatar : null,
  );
  const [processingUpload, setProcessingUpload] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previewAvatar =
    tab === 'upload' && uploadedPhoto
      ? uploadedPhoto
      : buildAvatarToken(iconId, bgId, frameId);

  const trimmedUsername = username.trim();
  const hasEmailSign = trimmedUsername.includes('@');
  const usernameValid = trimmedUsername.length >= 2 && trimmedUsername.length <= 24 && !hasEmailSign;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setProcessingUpload(true);
    try {
      const compactDataUrl = await compressImageFileToAvatarDataUrl(file);
      setUploadedPhoto(compactDataUrl);
      setTab('upload');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setProcessingUpload(false);
    }
  };

  const handleRandomizeAvatar = () => {
    const token = randomizeAvatarToken();
    const parsed = parseAvatarToken(token);
    if (parsed) {
      setIconId(parsed.icon);
      setBgId(parsed.bg);
      setFrameId(parsed.frame);
      setTab('studio');
    }
  };

  const handleSave = async () => {
    setErrorMsg(null);
    if (hasEmailSign) {
      setErrorMsg('For your privacy, do not put an email address in your username.');
      return;
    }
    const cleanName = sanitizeUsernameInput(username, '');
    if (cleanName.length < 2) {
      setErrorMsg('Username must be at least 2 letters or numbers.');
      return;
    }

    const finalAvatar =
      tab === 'upload' && uploadedPhoto
        ? uploadedPhoto
        : buildAvatarToken(iconId, bgId, frameId);

    setSaving(true);
    try {
      await onSave(cleanName, finalAvatar);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const formattedId = friendCode ? formatFriendCode(friendCode) : 'GENERATING...';

  return (
    <GamePanelShell
      title="Customize Profile & Avatar"
      subtitle="Only your Username, Player ID & Custom Avatar are visible to others"
      icon={<UserCog className="w-4 h-4" />}
      accent="sky"
      maxWidthClass="max-w-lg"
      zIndexClass="z-50"
      testId="profile-customizer-modal"
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-display font-semibold text-[#cbd5e1] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="save-profile-identity-btn"
            disabled={!usernameValid || saving || processingUpload}
            onClick={() => void handleSave()}
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#38bdf8] to-[#0ea5e9] hover:from-[#7dd3fc] hover:to-[#38bdf8] disabled:opacity-45 text-[#06101f] font-display font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </div>
      }
    >
      <div className="p-4 sm:p-5 space-y-4">
        {/* Live Public Card Preview */}
        <div className="rounded-xl ui-surface-card border p-4 flex items-center gap-4">
          <PlayerAvatar
            avatar={previewAvatar}
            name={trimmedUsername || 'Housemate'}
            uid={uid}
            size="xl"
            statusDotClass="bg-[#22c55e]"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="font-mono-tech text-[10px] uppercase tracking-widest text-[#7dd3fc]">
              Public Player Card
            </div>
            <div className="font-display font-extrabold text-lg text-white truncate">
              {trimmedUsername || 'Housemate'}
            </div>
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#060c18] border border-white/12">
              <span className="font-mono-tech text-[10px] text-[#94a3b8]">ID</span>
              <span className="font-mono-tech font-bold text-xs tracking-[0.14em] text-[#facc15]">
                {formattedId}
              </span>
            </div>
          </div>
        </div>

        {/* Privacy Guarantee Notice */}
        <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-[#22c55e]/12 border border-[#22c55e]/40 text-[11px] text-[#bbf7d0] leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-[#4ade80] shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Gmail &amp; Google Photo Hidden:</strong> Other players
            and friends can only see your in-game Username, Player ID, and the custom avatar you
            choose here.
          </span>
        </div>

        {/* Username Field */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="custom-username-input"
              className="font-mono-tech text-[10px] uppercase tracking-widest text-[#cbd5e1]"
            >
              In-Game Username
            </label>
            <button
              type="button"
              onClick={() => setUsername(generateRandomUsername())}
              className="text-[11px] font-semibold text-[#7dd3fc] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5" />
              <span>Random Name</span>
            </button>
          </div>
          <input
            id="custom-username-input"
            type="text"
            value={username}
            maxLength={24}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter your Housemate name..."
            className="w-full px-3 py-2.5 rounded-lg ui-surface-well border border-white/15 focus:border-[#38bdf8] outline-none text-sm font-semibold text-white placeholder:text-[#64748b]"
          />
          <div className="flex items-center justify-between text-[10px] text-[#94a3b8]">
            <span>2–24 characters · Letters, numbers, spaces, _ or -</span>
            <span className="font-mono-tech">{trimmedUsername.length}/24</span>
          </div>
        </div>

        {/* Avatar Source Tabs */}
        <GameSegmentedTabs<CustomizerTab>
          activeId={tab}
          onChange={setTab}
          testIdPrefix="avatar-tab"
          tabs={[
            {
              id: 'studio',
              label: 'Avatar Studio',
              icon: <Palette className="w-3.5 h-3.5 text-[#38bdf8]" />,
            },
            {
              id: 'upload',
              label: 'Upload Photo',
              icon: <ImagePlus className="w-3.5 h-3.5 text-[#facc15]" />,
            },
          ]}
        />

        {tab === 'studio' ? (
          <div className="space-y-4">
            {/* Emblem Grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#94a3b8]">
                  Emblem Icon
                </span>
                <button
                  type="button"
                  onClick={handleRandomizeAvatar}
                  className="text-[11px] font-semibold text-[#facc15] hover:text-[#fde047] flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Randomize Look</span>
                </button>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {AVATAR_ICONS.map((item) => {
                  const active = iconId === item.id;
                  const token = buildAvatarToken(item.id, bgId, frameId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setIconId(item.id)}
                      title={item.label}
                      className={`p-1.5 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8] scale-105 shadow-md'
                          : 'bg-white/5 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <PlayerAvatar avatar={token} name={item.label} size="sm" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background Gradient Picker */}
            <div className="space-y-2">
              <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#94a3b8]">
                Background Color
              </span>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {AVATAR_BACKGROUNDS.map((bg) => {
                  const active = bgId === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setBgId(bg.id)}
                      title={bg.label}
                      aria-label={bg.label}
                      className={`h-8 rounded-lg border-2 flex items-center justify-center transition-transform cursor-pointer ${
                        active ? 'border-white scale-105' : 'border-white/15 hover:border-white/50'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${bg.from} 0%, ${bg.to} 100%)`,
                      }}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ring Frame Picker */}
            <div className="space-y-2">
              <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#94a3b8]">
                Avatar Ring Frame
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {AVATAR_FRAMES.map((fr) => {
                  const active = frameId === fr.id;
                  return (
                    <button
                      key={fr.id}
                      type="button"
                      onClick={() => setFrameId(fr.id)}
                      title={fr.label}
                      aria-label={`${fr.label} ring`}
                      className={`h-7 rounded-lg border-2 flex items-center justify-center cursor-pointer transition-transform ${
                        active ? 'scale-105 border-white' : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: fr.color }}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-[#08101c]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl ui-surface-well border border-white/12 p-4 text-center space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <p className="text-xs text-[#cbd5e1] leading-relaxed">
              Choose any photo from your device. It is automatically center-cropped and compressed
              for fast multiplayer sync.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={processingUpload}
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-lg bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-[#08101c] font-display font-extrabold text-xs uppercase tracking-wide flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                <span>
                  {processingUpload
                    ? 'Processing...'
                    : uploadedPhoto
                      ? 'Choose Another Photo'
                      : 'Choose Photo from Device'}
                </span>
              </button>
              {uploadedPhoto && (
                <button
                  type="button"
                  onClick={() => {
                    setUploadedPhoto(null);
                    setTab('studio');
                  }}
                  className="px-3 py-2 rounded-lg bg-[#ef4444]/15 hover:bg-[#ef4444]/25 border border-[#ef4444]/40 text-[#fca5a5] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Photo</span>
                </button>
              )}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="px-3 py-2 rounded-lg bg-[#ef4444]/18 border border-[#ef4444]/55 text-xs text-[#fecaca]">
            {errorMsg}
          </div>
        )}
      </div>
    </GamePanelShell>
  );
};
