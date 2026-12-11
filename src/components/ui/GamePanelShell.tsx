import React from 'react';
import { X } from 'lucide-react';

export type GamePanelAccent = 'gold' | 'sky' | 'emerald' | 'rose' | 'neutral';

const ACCENT_TOP_RAIL: Record<GamePanelAccent, string> = {
  gold: 'from-[#facc15] via-[#f59e0b] to-transparent',
  sky: 'from-[#38bdf8] via-[#0ea5e9] to-transparent',
  emerald: 'from-[#22c55e] via-[#38bdf8] to-transparent',
  rose: 'from-[#f472b6] via-[#facc15] to-transparent',
  neutral: 'from-white/30 via-white/10 to-transparent',
};

const ACCENT_ICON_BOX: Record<GamePanelAccent, string> = {
  gold: 'bg-[#facc15]/12 border-[#facc15]/35 text-[#facc15]',
  sky: 'bg-[#38bdf8]/12 border-[#38bdf8]/35 text-[#38bdf8]',
  emerald: 'bg-[#22c55e]/12 border-[#22c55e]/35 text-[#4ade80]',
  rose: 'bg-[#f472b6]/12 border-[#f472b6]/35 text-[#f472b6]',
  neutral: 'bg-white/6 border-white/12 text-[#e2e8f0]',
};

interface GamePanelShellProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: GamePanelAccent;
  maxWidthClass?: string;
  zIndexClass?: string;
  testId?: string;
  ariaLabel?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  closeLabel?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Unified AAA Game Dialog/Overlay Shell.
 * Guarantees consistent obsidian glass, hairline borders, spacing, typography,
 * responsive viewport fit, and single-click backdrop dismissal across all game panels.
 */
export const GamePanelShell: React.FC<GamePanelShellProps> = ({
  title,
  subtitle,
  icon,
  accent = 'sky',
  maxWidthClass = 'max-w-2xl',
  zIndexClass = 'z-40',
  testId,
  ariaLabel,
  headerRight,
  footer,
  closeLabel,
  onClose,
  children,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      data-testid={testId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-[#04070e]/78 backdrop-blur-md p-2.5 sm:p-4 select-none`}
    >
      <div
        className={`game-panel-enter w-full ${maxWidthClass} max-h-[92dvh] flex flex-col rounded-xl bg-[#080d18]/96 border border-white/12 shadow-[0_28px_80px_rgba(0,0,0,0.72)] overflow-hidden`}
      >
        {/* Crisp top accent hairline */}
        <div className={`h-[2px] w-full bg-gradient-to-r ${ACCENT_TOP_RAIL[accent]} shrink-0`} />

        {/* Unified Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/8 bg-[#0b1220]/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${ACCENT_ICON_BOX[accent]}`}
              >
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base sm:text-lg text-[#f8fafc] tracking-tight leading-tight truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[11px] sm:text-xs text-[#94a3b8] leading-snug mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerRight}
            {closeLabel ? (
              <button
                type="button"
                data-testid={testId ? `${testId}-close-btn` : undefined}
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg bg-[#f8fafc] hover:bg-[#facc15] text-[#08101c] font-display font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span>{closeLabel}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                data-testid={testId ? `${testId}-close-btn` : undefined}
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="w-8 h-8 rounded-lg bg-white/6 hover:bg-white/14 border border-white/10 text-[#cbd5e1] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto house-scroll">{children}</div>

        {/* Optional Unified Footer */}
        {footer && (
          <div className="px-4 sm:px-5 py-3 border-t border-white/8 bg-[#0b1220]/90 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

interface GameTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
  badgeTone?: 'danger' | 'gold' | 'neutral';
}

interface GameSegmentedTabsProps<T extends string> {
  tabs: Array<GameTabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  testIdPrefix?: string;
}

export function GameSegmentedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  testIdPrefix,
}: GameSegmentedTabsProps<T>) {
  return (
    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#050912] border border-white/8">
      {tabs.map((t) => {
        const active = t.id === activeId;
        const badgeClass =
          t.badgeTone === 'danger'
            ? 'bg-[#ef4444] text-white'
            : t.badgeTone === 'gold'
              ? 'bg-[#facc15] text-[#08101c] font-bold'
              : 'bg-white/10 text-[#cbd5e1]';
        return (
          <button
            key={t.id}
            type="button"
            data-testid={testIdPrefix ? `${testIdPrefix}-${t.id}` : undefined}
            onClick={() => onChange(t.id)}
            className={`flex-1 min-w-0 py-2 px-2.5 rounded-md font-display font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              active
                ? 'bg-[#152238] text-[#f8fafc] border border-white/14 shadow-sm'
                : 'text-[#94a3b8] hover:text-white border border-transparent hover:bg-white/[0.04]'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
            {t.badge !== undefined && t.badge !== 0 && t.badge !== '' && (
              <span
                className={`px-1.5 py-0.5 rounded font-mono-tech text-[10px] leading-none shrink-0 ${badgeClass}`}
              >
                {t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
