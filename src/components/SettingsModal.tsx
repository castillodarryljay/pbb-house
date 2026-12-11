import React, { useState } from 'react';
import {
  Camera,
  Eye,
  Gamepad2,
  Monitor,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CameraMode } from '../engine/types';
import {
  DEFAULT_USER_SETTINGS,
  type GraphicsQuality,
  type HudDensity,
  type JoystickSize,
  type TouchControlVisibility,
  type UserSettings,
} from '../engine/userSettings';

type SettingsTab = 'controls' | 'camera' | 'audio' | 'display';

interface SettingsModalProps {
  settings: UserSettings;
  cameraMode: CameraMode;
  audioEnabled: boolean;
  onChangeSettings: (next: UserSettings) => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onToggleAudio: (enabled: boolean) => void;
  onClose: () => void;
}

interface SegmentedRowProps<T extends string> {
  label: string;
  description?: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onSelect: (val: T) => void;
  testIdPrefix: string;
}

function SegmentedRow<T extends string>({
  label,
  description,
  value,
  options,
  onSelect,
  testIdPrefix,
}: SegmentedRowProps<T>) {
  return (
    <div className="space-y-2 py-2.5 border-b border-[#1e293b] last:border-b-0">
      <div>
        <div className="text-xs font-semibold text-[#f8fafc]">{label}</div>
        {description && <div className="text-[11px] text-[#94a3b8] mt-0.5">{description}</div>}
      </div>
      <div className="flex flex-row items-center gap-1.5 bg-[#0e1624] p-1 rounded-md border border-[#1e293b]">
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`${testIdPrefix}-${opt.id}`}
              onClick={() => onSelect(opt.id)}
              className={`flex-1 py-2 px-2 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0ea5e9] text-[#08101c] font-semibold'
                  : 'text-[#cbd5e1] hover:text-white hover:bg-[#172338]'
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

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
  testId: string;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  label,
  description,
  checked,
  onToggle,
  testId,
}) => (
  <div className="flex items-center justify-between gap-4 py-2.5 border-b border-[#1e293b] last:border-b-0">
    <div className="min-w-0">
      <div className="text-xs font-semibold text-[#f8fafc]">{label}</div>
      <div className="text-[11px] text-[#94a3b8] mt-0.5">{description}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      onClick={() => onToggle(!checked)}
      className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer flex items-center ${
        checked ? 'bg-[#0ea5e9] justify-end' : 'bg-[#263246] justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow block" />
    </button>
  </div>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  cameraMode,
  audioEnabled,
  onChangeSettings,
  onChangeCameraMode,
  onToggleAudio,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('controls');

  const patch = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    onChangeSettings({ ...settings, [key]: value });
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'controls', label: 'Controls', icon: <Gamepad2 className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'camera', label: 'Camera', icon: <Camera className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'audio', label: 'Audio', icon: <Volume2 className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'display', label: 'Display', icon: <Monitor className="w-3.5 h-3.5 shrink-0" /> },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
      data-testid="settings-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-[#06090f]/82 select-none"
    >
      <div className="w-full max-w-xl max-h-[92dvh] rounded-lg bg-[#0b111c] border border-[#334155] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#1e293b] bg-[#0e1624] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-[#17304d] border border-[#38bdf8]/60 flex items-center justify-center text-[#38bdf8] shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-white leading-tight truncate">
                Game Settings
              </h2>
              <p className="text-[11px] text-[#94a3b8] truncate">
                Joystick, sensitivity, camera, audio &amp; display
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="settings-close-btn"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md bg-[#f8fafc] hover:bg-[#38bdf8] text-[#08101c] font-display font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>Done</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Single-Row Category Tabs */}
        <div className="flex flex-row items-stretch gap-1 p-2 border-b border-[#1e293b] bg-[#0c1320] shrink-0">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`settings-tab-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`flex-1 min-w-0 py-2 px-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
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

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto house-scroll px-4 py-3 space-y-1">
          {tab === 'controls' && (
            <>
              <SegmentedRow<TouchControlVisibility>
                label="On-Screen Joystick & Touch Buttons"
                description="Auto shows the thumb joystick on phones & tablets; Always On enables it on desktop too."
                value={settings.touchControls}
                options={[
                  { id: 'auto', label: 'Auto' },
                  { id: 'on', label: 'Always On' },
                  { id: 'off', label: 'Off' },
                ]}
                onSelect={(v) => patch('touchControls', v)}
                testIdPrefix="setting-touch"
              />

              <SegmentedRow<JoystickSize>
                label="Thumb Joystick Size"
                description="Push near the outer rim while walking forward to sprint smoothly."
                value={settings.joystickSize}
                options={[
                  { id: 'compact', label: 'Compact' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'large', label: 'Large' },
                ]}
                onSelect={(v) => patch('joystickSize', v)}
                testIdPrefix="setting-joy-size"
              />

              <ToggleRow
                label="Left-Handed Layout (Swap Sides)"
                description="Places the thumb joystick on the right and Use / Jump buttons on the left."
                checked={settings.leftHandedControls}
                onToggle={(v) => patch('leftHandedControls', v)}
                testId="setting-left-handed"
              />

              <div className="space-y-1.5 py-2.5 border-b border-[#1e293b]">
                <div className="flex items-center justify-between text-xs font-semibold text-[#f8fafc]">
                  <span>Look Sensitivity</span>
                  <span className="font-mono-tech tabular-nums text-[#38bdf8]">
                    {settings.lookSensitivity.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Look sensitivity"
                  data-testid="setting-sensitivity-slider"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={settings.lookSensitivity}
                  onChange={(e) => patch('lookSensitivity', Number(e.target.value))}
                  className="w-full accent-[#38bdf8] cursor-pointer"
                />
              </div>

              <ToggleRow
                label="Invert Vertical Look (Y-Axis)"
                description="Reverses up/down camera tilt for mouse and touch drag."
                checked={settings.invertLookY}
                onToggle={(v) => patch('invertLookY', v)}
                testId="setting-invert-y"
              />
            </>
          )}

          {tab === 'camera' && (
            <>
              <div className="space-y-2 py-2.5 border-b border-[#1e293b]">
                <div>
                  <div className="text-xs font-semibold text-[#f8fafc]">Camera Perspective</div>
                  <div className="text-[11px] text-[#94a3b8] mt-0.5">
                    Switch anytime with [T] or the top-right camera button.
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="setting-cam-chase"
                    onClick={() => onChangeCameraMode('third_person')}
                    className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                      cameraMode === 'third_person'
                        ? 'bg-[#17304d] border-[#38bdf8] text-white'
                        : 'bg-[#0e1624] border-[#263246] text-[#cbd5e1] hover:border-[#475569]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Camera className="w-3.5 h-3.5 text-[#38bdf8]" />
                      <span>Chase Cam</span>
                    </div>
                    <div className="text-[11px] text-[#94a3b8] mt-0.5">
                      Third-person view following your Chibi
                    </div>
                  </button>
                  <button
                    type="button"
                    data-testid="setting-cam-pov"
                    onClick={() => onChangeCameraMode('first_person')}
                    className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                      cameraMode === 'first_person'
                        ? 'bg-[#17304d] border-[#38bdf8] text-white'
                        : 'bg-[#0e1624] border-[#263246] text-[#cbd5e1] hover:border-[#475569]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Eye className="w-3.5 h-3.5 text-[#facc15]" />
                      <span>First-Person POV</span>
                    </div>
                    <div className="text-[11px] text-[#94a3b8] mt-0.5">
                      True-to-size eye level inside the House
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 py-2.5 border-b border-[#1e293b]">
                <div className="flex items-center justify-between text-xs font-semibold text-[#f8fafc]">
                  <span>Field of View (FOV)</span>
                  <span className="font-mono-tech tabular-nums text-[#facc15]">
                    {settings.fov}°
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Field of View"
                  data-testid="setting-fov-slider"
                  min={58}
                  max={86}
                  step={1}
                  value={settings.fov}
                  onChange={(e) => patch('fov', Number(e.target.value))}
                  className="w-full accent-[#facc15] cursor-pointer"
                />
              </div>

              <ToggleRow
                label="Show Center Reticle Dot"
                description="Keeps the interaction targeting dot centered in the viewport."
                checked={settings.showReticle}
                onToggle={(v) => patch('showReticle', v)}
                testId="setting-reticle"
              />

              <ToggleRow
                label="Show Corner Minimap"
                description="Displays live room layout & heading arrow in the top-left corner."
                checked={settings.showMinimap}
                onToggle={(v) => patch('showMinimap', v)}
                testId="setting-minimap"
              />
            </>
          )}

          {tab === 'audio' && (
            <>
              <div className="flex items-center justify-between gap-4 py-2.5 border-b border-[#1e293b]">
                <div className="flex items-center gap-2.5 min-w-0">
                  {audioEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#f87171] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f8fafc]">House Audio &amp; SFX</div>
                    <div className="text-[11px] text-[#94a3b8] mt-0.5">
                      Footsteps, doors, switches, elevator chimes &amp; interactions
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={audioEnabled}
                  data-testid="setting-audio-toggle"
                  onClick={() => onToggleAudio(!audioEnabled)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer flex items-center ${
                    audioEnabled ? 'bg-[#0ea5e9] justify-end' : 'bg-[#263246] justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow block" />
                </button>
              </div>

              <div className="space-y-1.5 py-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#f8fafc]">
                  <span>Master Volume</span>
                  <span className="font-mono-tech tabular-nums text-[#38bdf8]">
                    {audioEnabled ? `${settings.masterVolume}%` : 'Muted'}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Master Volume"
                  data-testid="setting-volume-slider"
                  min={0}
                  max={100}
                  step={5}
                  disabled={!audioEnabled}
                  value={settings.masterVolume}
                  onChange={(e) => patch('masterVolume', Number(e.target.value))}
                  className="w-full accent-[#38bdf8] cursor-pointer disabled:opacity-40"
                />
              </div>
            </>
          )}

          {tab === 'display' && (
            <>
              <SegmentedRow<GraphicsQuality>
                label="Graphics Quality"
                description="Performance lowers resolution scaling for smoother frame rates on older phones."
                value={settings.graphicsQuality}
                options={[
                  { id: 'performance', label: 'Performance' },
                  { id: 'auto', label: 'Balanced' },
                  { id: 'high', label: 'High' },
                ]}
                onSelect={(v) => patch('graphicsQuality', v)}
                testIdPrefix="setting-quality"
              />

              <SegmentedRow<HudDensity>
                label="HUD Button Size"
                description="Compact leaves extra open 3D view on smaller screens."
                value={settings.hudDensity}
                options={[
                  { id: 'compact', label: 'Compact' },
                  { id: 'standard', label: 'Standard' },
                ]}
                onSelect={(v) => patch('hudDensity', v)}
                testIdPrefix="setting-hud-density"
              />
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-[#1e293b] bg-[#0e1624] flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[#94a3b8] truncate">
            Saved locally for offline play
          </span>
          <button
            type="button"
            data-testid="settings-reset-btn"
            onClick={() => {
              onChangeSettings({ ...DEFAULT_USER_SETTINGS });
              onToggleAudio(true);
            }}
            className="px-3 py-1.5 rounded-md bg-[#162236] hover:bg-[#1e3250] border border-[#334155] text-xs text-[#e2e8f0] hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>
    </div>
  );
};
