import React from 'react';
import { Hand, HeartHandshake, ShieldAlert, Sparkles, Swords } from 'lucide-react';
import type { InteractPrompt, PlayerTelemetry } from '../../engine/types';

export interface PromptVisualStyle {
  accentBorder: string;
  keyBg: string;
  btnClass: string;
  shortAction: string;
  icon: 'hand' | 'swords' | 'rescue' | 'alert' | 'sparkle';
}

export function getPromptStyle(prompt: InteractPrompt | null): PromptVisualStyle {
  if (!prompt) {
    return {
      accentBorder: 'border-white/15',
      keyBg: 'bg-[#facc15] text-[#08101c]',
      btnClass: 'bg-[#080d18]/80 border-white/15 text-[#cbd5e1]',
      shortAction: 'Use',
      icon: 'hand',
    };
  }
  if (prompt.kind === 'tag_player' || prompt.kind === 'eliminate_player') {
    return {
      accentBorder: 'border-[#ef4444]/85',
      keyBg: 'bg-[#ef4444] text-white',
      btnClass: 'bg-[#ef4444] border-[#fca5a5] text-white shadow-[0_0_20px_rgba(239,68,68,0.45)]',
      shortAction: prompt.kind === 'eliminate_player' ? 'Eliminate' : 'Tag',
      icon: 'swords',
    };
  }
  if (prompt.kind === 'rescue_player') {
    return {
      accentBorder: 'border-[#22d3ee]/85',
      keyBg: 'bg-[#22d3ee] text-[#08101c]',
      btnClass: 'bg-[#06b6d4] border-[#a5f3fc] text-[#08101c] shadow-[0_0_20px_rgba(34,211,238,0.45)]',
      shortAction: 'Rescue',
      icon: 'rescue',
    };
  }
  if (prompt.kind === 'report_body' || prompt.kind === 'meeting_bell') {
    return {
      accentBorder: 'border-[#f97316]/85',
      keyBg: 'bg-[#f97316] text-white',
      btnClass: 'bg-[#f97316] border-[#fdba74] text-white shadow-[0_0_20px_rgba(249,115,22,0.45)]',
      shortAction: prompt.kind === 'report_body' ? 'Report' : 'Meeting',
      icon: 'alert',
    };
  }
  if (prompt.kind === 'task_station' || prompt.kind === 'sabotage_fix') {
    const isMedallion = prompt.targetId.startsWith('med_');
    return {
      accentBorder: isMedallion ? 'border-[#facc15]/90' : 'border-[#22c55e]/85',
      keyBg: isMedallion ? 'bg-[#facc15] text-[#08101c]' : 'bg-[#22c55e] text-[#052e16]',
      btnClass: isMedallion
        ? 'bg-[#facc15] border-[#fef08a] text-[#08101c] shadow-[0_0_20px_rgba(250,204,21,0.45)]'
        : 'bg-[#22c55e] border-[#86efac] text-[#052e16] shadow-[0_0_18px_rgba(34,197,94,0.4)]',
      shortAction: isMedallion ? 'Claim' : prompt.kind === 'sabotage_fix' ? 'Repair' : 'Task',
      icon: 'sparkle',
    };
  }
  return {
    accentBorder: 'border-[#38bdf8]/70',
    keyBg: 'bg-[#facc15] text-[#08101c]',
    btnClass: 'bg-[#facc15] border-[#fef08a] text-[#08101c] shadow-[0_0_16px_rgba(250,204,21,0.35)]',
    shortAction: 'Use',
    icon: 'hand',
  };
}

export function renderPromptIcon(icon: PromptVisualStyle['icon']) {
  switch (icon) {
    case 'swords':
      return <Swords className="w-4 h-4 shrink-0" />;
    case 'rescue':
      return <HeartHandshake className="w-4 h-4 shrink-0" />;
    case 'alert':
      return <ShieldAlert className="w-4 h-4 shrink-0" />;
    case 'sparkle':
      return <Sparkles className="w-4 h-4 shrink-0" />;
    default:
      return <Hand className="w-4 h-4 shrink-0" />;
  }
}

interface InteractPromptCardProps {
  telemetry: PlayerTelemetry;
  showTouchControls: boolean;
  onInteractClick: () => void;
}

export const InteractPromptCard: React.FC<InteractPromptCardProps> = ({
  telemetry,
  showTouchControls,
  onInteractClick,
}) => {
  const hasActivePrompt = Boolean(telemetry.interactPrompt || telemetry.holdingPropLabel);
  if (!hasActivePrompt) return null;

  const promptStyle = getPromptStyle(telemetry.interactPrompt);

  return (
    <button
      type="button"
      tabIndex={-1}
      data-testid="hud-interact-prompt"
      onClick={(e) => {
        e.currentTarget.blur();
        onInteractClick();
      }}
      className={`game-panel-enter pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#070c16]/88 backdrop-blur-md border ${promptStyle.accentBorder} shadow-[0_12px_32px_rgba(0,0,0,0.55)] max-w-[90vw] cursor-pointer transition-transform active:scale-95`}
    >
      <span
        className={`w-6 h-6 rounded-md font-mono-tech font-bold text-xs flex items-center justify-center shrink-0 ${promptStyle.keyBg}`}
      >
        {showTouchControls ? renderPromptIcon(promptStyle.icon) : 'E'}
      </span>
      <div className="text-left min-w-0">
        <div className="font-display font-bold text-xs sm:text-sm text-[#f8fafc] leading-tight truncate">
          {telemetry.holdingPropLabel
            ? `Release ${telemetry.holdingPropLabel}`
            : telemetry.interactPrompt?.label}
        </div>
        {telemetry.interactPrompt?.actionHint && !telemetry.holdingPropLabel && (
          <div className="text-[10px] text-[#94a3b8] leading-tight truncate">
            {telemetry.interactPrompt.actionHint}
          </div>
        )}
      </div>
    </button>
  );
};
