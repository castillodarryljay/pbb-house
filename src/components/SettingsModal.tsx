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
import { GamePanelShell, GameSegmentedTabs } from './ui/GamePanelShell';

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
    <div className="space-y-2 py-3 border-b border-white/8 last:border-b-0">
      <div>
        <div className="text-xs font-semibold text-[#f8fafc]">{label}</div>
        {description && <div className="text-[11px] text-[#94a3b8] mt-0.5">{description}</div>}
      </div>
      <div className="flex flex-row items-center gap-1 bg-[#050912] p-1 rounded-lg border border-white/8">
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`${testIdPrefix}-${opt.id}`}
              onClick={() => onSelect(opt.id)}
              className={`flex-1 py-2 px-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#38bdf8] text-[#08101c] font-semibold'
                  : 'text-[#cbd5e1] hover:text-white hover:bg-white/[0.05]'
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
  <div className="flex items-center justify-between gap-4 py-3 border-b border-white/8 last:border-b-0">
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
      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer flex items-center ${
        checked ? 'bg-[#38bdf8] justify-end' : 'bg-white/15 justify-start'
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
    <GamePanelShell
      title="Game Settings"
      subtitle="Joystick, sensitivity, camera, audio & display"
      icon={<Settings className="w-4 h-4" />}
      accent="sky"
      maxWidthClass="max-w-xl"
      closeLabel="Done"
      testId="settings-modal"
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-2">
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
            className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-[#e2e8f0] hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
        </div>
      }
    >
      <div className="px-4 sm:px-5 pt-3.5 pb-4 space-y-3">
        <GameSegmentedTabs
          tabs={tabs}
          activeId={tab}
          onChange={setTab}
          testIdPrefix="settings-tab"
        />

        <div className="pt-0.5">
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

              <div className="space-y-1.5 py-3 border-b border-white/8">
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
              <div className="space-y-2 py-3 border-b border-white/8">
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
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      cameraMode === 'third_person'
                        ? 'bg-[#38bdf8]/12 border-[#38bdf8]/70 text-white'
                        : 'bg-white/[0.03] border-white/10 text-[#cbd5e1] hover:border-white/25'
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
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      cameraMode === 'first_person'
                        ? 'bg-[#facc15]/12 border-[#facc15]/70 text-white'
                        : 'bg-white/[0.03] border-white/10 text-[#cbd5e1] hover:border-white/25'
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

              <div className="space-y-1.5 py-3 border-b border-white/8">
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
              <div className="flex items-center justify-between gap-4 py-3 border-b border-white/8">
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
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer flex items-center ${
                    audioEnabled ? 'bg-[#38bdf8] justify-end' : 'bg-white/15 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow block" />
                </button>
              </div>

              <div className="space-y-1.5 py-3">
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
      </div>
    </GamePanelShell>
  );
};
