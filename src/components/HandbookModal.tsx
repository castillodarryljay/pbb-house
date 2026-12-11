import React, { useMemo, useState } from 'react';
import { BookOpen, Search, ShieldAlert, X } from 'lucide-react';
import { PBB_HANDBOOK_SECTIONS } from '../engine/pbbHandbook';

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pinoy Big Brother Housemate Handbook"
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-6 bg-[#070a10]/86"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] flex flex-col rounded-lg bg-[#0d1420] border border-[#2d3b52] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#1f2b3d] bg-[#101827]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-[#172840] border border-[#38bdf8]/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 text-[#facc15]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-xl font-semibold text-[#f8fafc] truncate">
                Official Pinoy Big Brother Housemate Handbook
              </h2>
              <p className="text-[11px] sm:text-xs text-[#94a3b8] truncate">
                Kuya&apos;s Rulebook · Book of Infractions · Confession Protocol · Ligtask &amp; Eviction
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono-tech text-[#f8fafc]">
              Session Strikes:{' '}
              <strong className={currentViolations > 0 ? 'text-[#f87171]' : 'text-[#22c55e]'}>
                {currentViolations}/3
              </strong>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Housemate Handbook"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-md bg-[#172030] hover:bg-[#233046] border border-[#334155] flex items-center justify-center text-[#cbd5e1] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto house-scroll grid grid-cols-1 md:grid-cols-12">
          {/* Chapter Index */}
          <div className="md:col-span-4 p-4 border-b md:border-b-0 md:border-r border-[#1f2b3d] bg-[#0b111b] space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Search PBB rules..."
                aria-label="Search PBB handbook rules"
                className="w-full pl-8 pr-3 py-2 rounded-md bg-[#111927] border border-[#243247] text-xs text-[#f8fafc] placeholder:text-[#64748b] focus:outline-none focus:border-[#38bdf8]"
              />
            </div>

            <div className="space-y-1.5">
              {filteredSections.map((sec, idx) => {
                const active = currentSection?.id === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSectionId(sec.id)}
                    className={`w-full px-3 py-2.5 rounded-md text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#17304d] border border-[#38bdf8] text-white'
                        : 'bg-[#101827] border border-transparent hover:border-[#2d3b52] text-[#cbd5e1]'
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
                <div className="space-y-1.5 pb-4 border-b border-[#1f2b3d]">
                  <div className="text-xs font-mono-tech text-[#facc15] uppercase tracking-wider">
                    {currentSection.tagalogSubtitle}
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#f8fafc]">
                    {currentSection.title}
                  </h3>
                  <p className="text-sm text-[#cbd5e1] leading-relaxed max-w-[65ch]">
                    {currentSection.summary}
                  </p>
                </div>

                <div className="space-y-4">
                  {currentSection.rules.map((rule) => (
                    <div
                      key={rule.heading}
                      className="p-4 rounded-md bg-[#111a2b] border border-[#243247] space-y-1.5"
                    >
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
      </div>
    </div>
  );
};
