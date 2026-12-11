import React, { useMemo, useState } from 'react';
import { BookOpen, Search, ShieldAlert } from 'lucide-react';
import { PBB_HANDBOOK_SECTIONS } from '../engine/pbbHandbook';
import { GamePanelShell } from './ui/GamePanelShell';

interface HandbookModalProps {
  currentViolations: number;
  onClose: () => void;
}

export const HandbookModal: React.FC<HandbookModalProps> = ({
  currentViolations,
  onClose,
}) => {
  const [activeSectionId, setActiveSectionId] = useState(PBB_HANDBOOK_SECTIONS[0].id);
  const [queryText, setQueryText] = useState('');

  const filteredSections = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return PBB_HANDBOOK_SECTIONS;
    return PBB_HANDBOOK_SECTIONS.map((sec) => ({
      ...sec,
      rules: sec.rules.filter(
        (r) =>
          r.heading.toLowerCase().includes(q) ||
          r.detail.toLowerCase().includes(q) ||
          sec.title.toLowerCase().includes(q),
      ),
    })).filter((sec) => sec.rules.length > 0);
  }, [queryText]);

  const currentSection =
    filteredSections.find((s) => s.id === activeSectionId) ?? filteredSections[0] ?? null;

  return (
    <GamePanelShell
      title="Housemate Handbook"
      subtitle="Kuya's Rulebook · Infractions · Confession Protocol · Ligtask & Eviction"
      icon={<BookOpen className="w-4 h-4" />}
      accent="gold"
      maxWidthClass="max-w-5xl"
      ariaLabel="Pinoy Big Brother Housemate Handbook"
      headerRight={
        <span className="text-xs font-mono-tech tabular-nums text-[#cbd5e1] hidden sm:inline whitespace-nowrap">
          Strikes:{' '}
          <strong className={currentViolations > 0 ? 'text-[#f87171]' : 'text-[#4ade80]'}>
            {currentViolations}/3
          </strong>
        </span>
      }
      onClose={onClose}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[60dvh]">
        {/* Chapter Index */}
        <div className="md:col-span-4 p-4 border-b md:border-b-0 md:border-r border-white/8 bg-[#050912]/60 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search PBB rules..."
              aria-label="Search PBB handbook rules"
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-[#f8fafc] placeholder:text-[#64748b] focus:outline-none focus:border-[#facc15]/60"
            />
          </div>

          <div className="space-y-1">
            {filteredSections.map((sec, idx) => {
              const active = currentSection?.id === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSectionId(sec.id)}
                  className={`w-full px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#facc15]/12 border border-[#facc15]/50 text-white'
                      : 'bg-transparent border border-transparent hover:bg-white/[0.04] text-[#cbd5e1]'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">
                    0{idx + 1}. {sec.title}
                  </div>
                  <div className="text-[11px] text-[#94a3b8] truncate mt-0.5">
                    {sec.tagalogSubtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chapter Detail */}
        <div className="md:col-span-8 p-5 sm:p-6 space-y-5">
          {currentSection ? (
            <>
              <div className="space-y-1.5 pb-4 border-b border-white/8">
                <div className="text-[11px] font-mono-tech text-[#facc15] uppercase tracking-wider">
                  {currentSection.tagalogSubtitle}
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#f8fafc]">
                  {currentSection.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed max-w-[65ch]">
                  {currentSection.summary}
                </p>
              </div>

              <div className="divide-y divide-white/8">
                {currentSection.rules.map((rule) => (
                  <div key={rule.heading} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-sm sm:text-base font-semibold text-[#f8fafc]">
                        {rule.heading}
                      </h4>
                      {rule.severity && (
                        <span
                          className={`text-[10px] font-mono-tech uppercase shrink-0 ${
                            rule.severity === 'critical'
                              ? 'text-[#f87171]'
                              : rule.severity === 'warning'
                                ? 'text-[#facc15]'
                                : 'text-[#38bdf8]'
                          }`}
                        >
                          {rule.severity === 'critical'
                            ? 'Forced Eviction Risk'
                            : rule.severity === 'warning'
                              ? 'Infraction'
                              : 'Core Rule'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed max-w-[65ch]">
                      {rule.detail}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-sm text-[#94a3b8] flex flex-col items-center gap-2">
              <ShieldAlert className="w-6 h-6 text-[#64748b]" />
              <span>No handbook entries match &ldquo;{queryText}&rdquo;.</span>
            </div>
          )}
        </div>
      </div>
    </GamePanelShell>
  );
};
