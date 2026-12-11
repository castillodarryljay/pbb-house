import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Eye,
  RotateCcw,
  Shirt,
  Shuffle,
  Sliders,
  Smile,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import {
  BACK_ACCESSORIES,
  CHIBI_EYE_PALETTE,
  CHIBI_HAIR_PALETTE,
  CHIBI_OUTFIT_PALETTE,
  CHIBI_PRESETS,
  CHIBI_SKIN_PALETTE,
  DEFAULT_CHIBI_CONFIG,
  EXPRESSIONS,
  GLASSES_STYLES,
  HAIR_STYLES,
  HAT_STYLES,
  OUTFIT_STYLES,
  SHOE_STYLES,
  randomizeChibiConfig,
} from '../engine/chibiConfig';
import type { CameraMode, ChibiCharacterConfig } from '../engine/types';

type StudioTab = 'presets' | 'face' | 'outfit' | 'extras' | 'body';

interface CharacterStudioModalProps {
  config: ChibiCharacterConfig;
  cameraMode: CameraMode;
  onChange: (next: ChibiCharacterConfig) => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onRotatePreview: (deltaYaw: number) => void;
  onResetPreviewAngle: () => void;
  onClose: () => void;
}

function formatHeightImperial(meters: number): string {
  const totalInches = Math.round(meters * 39.3701);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}

interface SwatchRowProps {
  label: string;
  value: string;
  palette: Array<{ label: string; hex: string }>;
  onSelect: (hex: string) => void;
}

const SwatchRow: React.FC<SwatchRowProps> = ({ label, value, palette, onSelect }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      <span className="text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider">
        {label}
      </span>
      <label className="flex items-center gap-1.5 text-[11px] font-mono-tech text-[#94a3b8] cursor-pointer hover:text-white">
        <span>{value.toUpperCase()}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onSelect(e.target.value)}
          aria-label={`Custom ${label} color`}
          className="w-5 h-5 rounded border border-[#475569] bg-transparent cursor-pointer p-0"
        />
      </label>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {palette.map((c) => {
        const active = value.toLowerCase() === c.hex.toLowerCase();
        return (
          <button
            key={c.hex}
            type="button"
            title={c.label}
            aria-label={`${label}: ${c.label}`}
            onClick={() => onSelect(c.hex)}
            className={`w-7 h-7 rounded-md border transition-transform cursor-pointer flex items-center justify-center ${
              active
                ? 'border-white ring-2 ring-[#38bdf8] scale-110'
                : 'border-[#334155] hover:scale-105 hover:border-[#94a3b8]'
            }`}
            style={{ backgroundColor: c.hex }}
          >
            {active && (
              <Check
                className="w-3.5 h-3.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                style={{
                  color:
                    c.hex.toLowerCase() === '#f8fafc' || c.hex.toLowerCase() === '#f1f5f9' || c.hex.toLowerCase() === '#facc15'
                      ? '#0f172a'
                      : '#ffffff',
                }}
              />
            )}
          </button>
        );
      })}
    </div>
  </div>
);

interface StyleGridProps<T extends string> {
  label: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onSelect: (id: T) => void;
}

function StyleGrid<T extends string>({ label, value, options, onSelect }: StyleGridProps<T>) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider">{label}</div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-1.5">
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className={`px-2.5 py-2 rounded-md border text-xs font-medium text-left transition-colors cursor-pointer truncate ${
                active
                  ? 'bg-[#0ea5e9]/20 border-[#38bdf8] text-white'
                  : 'bg-[#121b2b] border-[#293548] text-[#cbd5e1] hover:border-[#475569] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const CharacterStudioModal: React.FC<CharacterStudioModalProps> = ({
  config,
  cameraMode,
  onChange,
  onChangeCameraMode,
  onRotatePreview,
  onResetPreviewAngle,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('presets');
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  const patch = <K extends keyof ChibiCharacterConfig>(
    key: K,
    value: ChibiCharacterConfig[K],
  ) => {
    onChange({ ...config, [key]: value });
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = { active: true, lastX: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    onRotatePreview(-dx * 0.012);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture was not held
    }
  };

  const [isSideBySide, setIsSideBySide] = useState(
    () => window.innerWidth >= 768 || (window.innerWidth > window.innerHeight && window.innerWidth >= 560),
  );

  React.useEffect(() => {
    const sync = () => {
      setIsSideBySide(
        window.innerWidth >= 768 ||
          (window.innerWidth > window.innerHeight && window.innerWidth >= 560),
      );
    };
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);

  const tabs: Array<{ id: StudioTab; label: string; icon: React.ReactNode }> = [
    { id: 'presets', label: 'Presets', icon: <Sparkles className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'face', label: 'Face', icon: <Smile className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'outfit', label: 'Outfit', icon: <Shirt className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'extras', label: 'Extras', icon: <UserRound className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'body', label: 'Body', icon: <Sliders className="w-3.5 h-3.5 shrink-0" /> },
  ];

  return (
    <div
      data-testid="character-studio-modal"
      className={`fixed inset-0 z-30 flex pointer-events-none select-none ${
        isSideBySide ? 'flex-row' : 'flex-col'
      }`}
    >
      {/* Interactive 360° Live 3D Chibi Preview Area (Structured Flex — Never Overlaps) */}
      <div
        data-testid="character-preview-stage"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className="flex-1 min-h-0 min-w-0 flex flex-col justify-between pointer-events-auto cursor-grab active:cursor-grabbing touch-none"
        style={{
          paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
          paddingBottom: '0.625rem',
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
          paddingRight: '0.625rem',
        }}
      >
        {/* Top Row: Character Identity & Reset Angle */}
        <div className="flex items-start justify-between gap-2">
          <div className="px-2.5 py-1.5 rounded-md bg-[#0c121d] border border-[#334155] min-w-0 max-w-[72%]">
            <div className="text-[10px] font-mono-tech uppercase tracking-wider text-[#38bdf8] truncate">
              Live 3D Chibi · True-to-Size
            </div>
            <div className="text-xs sm:text-sm font-display font-semibold text-white leading-tight truncate">
              {config.name || 'Housemate'}{' '}
              <span className="text-[11px] font-mono-tech text-[#facc15] font-normal ml-1">
                {config.heightMeters.toFixed(2)}m ({formatHeightImperial(config.heightMeters)})
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetPreviewAngle}
            title="Reset 360° preview angle"
            className="px-2.5 py-2 rounded-md bg-[#0c121d] border border-[#334155] text-xs text-[#cbd5e1] hover:text-white hover:border-[#38bdf8] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Center</span>
          </button>
        </div>

        {/* Bottom Row: POV/Chase Cam Switch + Randomize */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="inline-flex flex-row flex-nowrap items-center rounded-md bg-[#0c121d] border border-[#334155] p-0.5 shrink-0">
            <button
              type="button"
              data-testid="studio-cam-chase"
              onClick={() => onChangeCameraMode('third_person')}
              className={`px-2 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                cameraMode === 'third_person'
                  ? 'bg-[#0ea5e9] text-[#08101c] font-semibold'
                  : 'text-[#cbd5e1] hover:text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>Chase</span>
            </button>
            <button
              type="button"
              data-testid="studio-cam-pov"
              onClick={() => onChangeCameraMode('first_person')}
              className={`px-2 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                cameraMode === 'first_person'
                  ? 'bg-[#0ea5e9] text-[#08101c] font-semibold'
                  : 'text-[#cbd5e1] hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>POV</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="studio-randomize-btn"
            onClick={() => onChange(randomizeChibiConfig(config.name))}
            className="px-2.5 py-1.5 rounded-md bg-[#0c121d] border border-[#334155] hover:border-[#facc15] text-xs font-medium text-[#f8fafc] flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
            <span>Randomize</span>
          </button>

          <span className="hidden lg:inline text-[11px] font-mono-tech text-[#e2e8f0] bg-[#0c121d] px-2.5 py-1.5 rounded border border-[#334155]">
            Drag to spin 360°
          </span>
        </div>
      </div>

      {/* Docked Customizer Studio Panel (Side Drawer on Landscape/Desktop, Solid Bottom Sheet on Portrait) */}
      <aside
        className={`bg-[#0b111c] border-[#334155] flex flex-col pointer-events-auto shadow-2xl shrink-0 ${
          isSideBySide
            ? 'w-[315px] sm:w-[350px] lg:w-[410px] h-full border-l'
            : 'w-full h-[50vh] border-t'
        }`}
      >
        {/* Panel Header */}
        <div className="px-3.5 py-2.5 border-b border-[#1e293b] bg-[#0b111c] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-sm sm:text-base text-white leading-tight truncate">
              Chibi Character Studio
            </h2>
            <p className="text-[11px] text-[#94a3b8] truncate">
              Customize hair, face, outfits, extras &amp; camera
            </p>
          </div>
          <button
            type="button"
            data-testid="studio-close-btn"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md bg-[#f8fafc] hover:bg-[#38bdf8] text-[#08101c] font-display font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>Done</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 5 Clean Category Tabs */}
        <div className="flex flex-row items-stretch gap-1 p-2 border-b border-[#1e293b] bg-[#0e1624] shrink-0">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`studio-tab-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`flex-1 min-w-0 py-2 px-1 rounded-md text-[11px] font-medium flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#17304d] text-[#38bdf8] border border-[#38bdf8]'
                    : 'text-[#94a3b8] hover:text-white border border-transparent hover:bg-[#152033]'
                }`}
              >
                {t.icon}
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Customization Controls */}
        <div
          className="flex-1 overflow-y-auto p-4 space-y-4"
          style={{
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
          }}
        >
          {tab === 'presets' && (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="chibi-name-input"
                  className="block text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider"
                >
                  Housemate Name
                </label>
                <input
                  id="chibi-name-input"
                  type="text"
                  maxLength={24}
                  value={config.name}
                  onChange={(e) => patch('name', e.target.value)}
                  placeholder="Enter name..."
                  className="w-full px-3 py-2 rounded-md bg-[#121b2b] border border-[#334155] focus:border-[#38bdf8] focus:outline-none text-sm text-white"
                />
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider">
                  Starter Chibi Presets
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {CHIBI_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`preset-${preset.id}`}
                      onClick={() => onChange({ ...preset.config })}
                      className="p-3 rounded-md bg-[#121b2b] hover:bg-[#18253a] border border-[#293548] hover:border-[#38bdf8] text-left transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-display font-semibold text-white">
                          {preset.label}
                        </div>
                        <div className="text-[11px] text-[#94a3b8] mt-0.5 truncate">
                          {preset.config.name} · {preset.config.heightMeters.toFixed(2)}m (
                          {formatHeightImperial(preset.config.heightMeters)})
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="w-4 h-4 rounded-sm border border-white/25"
                          style={{ backgroundColor: preset.config.hairColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-sm border border-white/25"
                          style={{ backgroundColor: preset.config.topColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-sm border border-white/25"
                          style={{ backgroundColor: preset.config.accentColor }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#1e293b] flex items-center justify-between">
                <span className="text-[11px] text-[#94a3b8]">Saved automatically for offline play</span>
                <button
                  type="button"
                  onClick={() => onChange({ ...DEFAULT_CHIBI_CONFIG })}
                  className="px-2.5 py-1.5 rounded bg-[#162236] hover:bg-[#1e3250] border border-[#334155] text-xs text-[#cbd5e1] hover:text-white cursor-pointer"
                >
                  Reset Default
                </button>
              </div>
            </>
          )}

          {tab === 'face' && (
            <>
              <StyleGrid
                label="Hairstyle"
                value={config.hairStyle}
                options={HAIR_STYLES}
                onSelect={(v) => patch('hairStyle', v)}
              />
              <SwatchRow
                label="Hair Color"
                value={config.hairColor}
                palette={CHIBI_HAIR_PALETTE}
                onSelect={(hex) => patch('hairColor', hex)}
              />
              <SwatchRow
                label="Skin Tone"
                value={config.skinColor}
                palette={CHIBI_SKIN_PALETTE}
                onSelect={(hex) => patch('skinColor', hex)}
              />
              <StyleGrid
                label="Expression"
                value={config.expression}
                options={EXPRESSIONS}
                onSelect={(v) => patch('expression', v)}
              />
              <SwatchRow
                label="Eye Color"
                value={config.eyeColor}
                palette={CHIBI_EYE_PALETTE}
                onSelect={(hex) => patch('eyeColor', hex)}
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider">
                  <span>Cheek Blush</span>
                  <span className="font-mono-tech text-[#f472b6]">
                    {Math.round(config.blushIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.blushIntensity}
                  onChange={(e) => patch('blushIntensity', Number(e.target.value))}
                  className="w-full accent-[#f472b6] cursor-pointer"
                />
              </div>
            </>
          )}

          {tab === 'outfit' && (
            <>
              <StyleGrid
                label="Outfit Style"
                value={config.outfitStyle}
                options={OUTFIT_STYLES}
                onSelect={(v) => patch('outfitStyle', v)}
              />
              <SwatchRow
                label="Top / Jacket Color"
                value={config.topColor}
                palette={CHIBI_OUTFIT_PALETTE}
                onSelect={(hex) => patch('topColor', hex)}
              />
              <SwatchRow
                label="Accent / Trim Color"
                value={config.accentColor}
                palette={CHIBI_OUTFIT_PALETTE}
                onSelect={(hex) => patch('accentColor', hex)}
              />
              <SwatchRow
                label="Bottoms / Skirt Color"
                value={config.bottomColor}
                palette={CHIBI_OUTFIT_PALETTE}
                onSelect={(hex) => patch('bottomColor', hex)}
              />
              <StyleGrid
                label="Footwear"
                value={config.shoeStyle}
                options={SHOE_STYLES}
                onSelect={(v) => patch('shoeStyle', v)}
              />
              <SwatchRow
                label="Shoe Color"
                value={config.shoeColor}
                palette={CHIBI_OUTFIT_PALETTE}
                onSelect={(hex) => patch('shoeColor', hex)}
              />
            </>
          )}

          {tab === 'extras' && (
            <>
              <StyleGrid
                label="Headwear / Ears"
                value={config.hatStyle}
                options={HAT_STYLES}
                onSelect={(v) => patch('hatStyle', v)}
              />
              {config.hatStyle !== 'none' && (
                <SwatchRow
                  label="Headwear Color"
                  value={config.hatColor}
                  palette={CHIBI_OUTFIT_PALETTE}
                  onSelect={(hex) => patch('hatColor', hex)}
                />
              )}
              <StyleGrid
                label="Eyewear"
                value={config.glassesStyle}
                options={GLASSES_STYLES}
                onSelect={(v) => patch('glassesStyle', v)}
              />
              <StyleGrid
                label="Back Accessory"
                value={config.backAccessory}
                options={BACK_ACCESSORIES}
                onSelect={(v) => patch('backAccessory', v)}
              />
              {(config.glassesStyle !== 'none' || config.backAccessory !== 'none') && (
                <SwatchRow
                  label="Accessory / Frame Color"
                  value={config.accessoryColor}
                  palette={CHIBI_OUTFIT_PALETTE}
                  onSelect={(hex) => patch('accessoryColor', hex)}
                />
              )}
            </>
          )}

          {tab === 'body' && (
            <>
              <div className="p-3 rounded-md bg-[#121b2b] border border-[#293548] space-y-2.5">
                <div className="text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider">
                  Active Camera Perspective
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeCameraMode('third_person')}
                    className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                      cameraMode === 'third_person'
                        ? 'bg-[#0ea5e9]/20 border-[#38bdf8] text-white'
                        : 'bg-[#0c121d] border-[#293548] text-[#cbd5e1]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Camera className="w-3.5 h-3.5 text-[#38bdf8]" />
                      <span>Chase Cam</span>
                    </div>
                    <div className="text-[10px] text-[#94a3b8] mt-1">
                      Follow behind your Chibi with smart wall collision
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeCameraMode('first_person')}
                    className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                      cameraMode === 'first_person'
                        ? 'bg-[#0ea5e9]/20 border-[#38bdf8] text-white'
                        : 'bg-[#0c121d] border-[#293548] text-[#cbd5e1]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Eye className="w-3.5 h-3.5 text-[#facc15]" />
                      <span>POV View</span>
                    </div>
                    <div className="text-[10px] text-[#94a3b8] mt-1">
                      First-person eye height matched to your Chibi
                    </div>
                  </button>
                </div>
                <div className="text-[10px] font-mono-tech text-[#94a3b8]">
                  Tip: Press [T] or tap the HUD camera button anytime while playing.
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider">
                  <span>True-to-Size Height</span>
                  <span className="font-mono-tech text-[#facc15]">
                    {config.heightMeters.toFixed(2)}m · {formatHeightImperial(config.heightMeters)}
                  </span>
                </div>
                <input
                  type="range"
                  min={1.35}
                  max={1.75}
                  step={0.01}
                  value={config.heightMeters}
                  onChange={(e) => patch('heightMeters', Number(e.target.value))}
                  className="w-full accent-[#facc15] cursor-pointer"
                />
                <p className="text-[11px] text-[#94a3b8]">
                  Scaled accurately to 1:1 PBB House doorways (2.25m), sofas, beds &amp; counters.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider">
                  <span>Chibi Head Proportion</span>
                  <span className="font-mono-tech text-[#38bdf8]">
                    {Math.round(config.headScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.85}
                  max={1.2}
                  step={0.02}
                  value={config.headScale}
                  onChange={(e) => patch('headScale', Number(e.target.value))}
                  className="w-full accent-[#38bdf8] cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#cbd5e1] uppercase tracking-wider">
                  <span>Chase Cam Follow Distance</span>
                  <span className="font-mono-tech text-[#38bdf8]">
                    {config.chaseDistance.toFixed(2)}m
                  </span>
                </div>
                <input
                  type="range"
                  min={1.6}
                  max={3.4}
                  step={0.05}
                  value={config.chaseDistance}
                  onChange={(e) => patch('chaseDistance', Number(e.target.value))}
                  className="w-full accent-[#38bdf8] cursor-pointer"
                />
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
