import React, { useState } from 'react';
import { Megaphone, RefreshCw, Rocket, Send } from 'lucide-react';
import type { LiveUpdateAnnouncement } from '../services/appMetaService';
import { CURRENT_APP_VERSION } from '../engine/appUpdate';
import { GamePanelShell } from './ui/GamePanelShell';

interface UpdateBroadcastModalProps {
  currentAnnouncement: LiveUpdateAnnouncement | null;
  onPublish: (
    version: string,
    title: string,
    message: string,
    forceReload: boolean,
  ) => Promise<void>;
  onClose: () => void;
}

/**
 * Owner-only panel to instantly notify all online & returning players
 * whenever a new game update or patch is pushed.
 */
export const UpdateBroadcastModal: React.FC<UpdateBroadcastModalProps> = ({
  currentAnnouncement,
  onPublish,
  onClose,
}) => {
  const [version, setVersion] = useState(
    currentAnnouncement?.version || `v${CURRENT_APP_VERSION}`,
  );
  const [title, setTitle] = useState(
    currentAnnouncement?.title || 'New PBB House Update Live!',
  );
  const [message, setMessage] = useState(
    currentAnnouncement?.message ||
      'We just pushed new features, improvements, and bug fixes. Reload to play the latest version!',
  );
  const [forceReload, setForceReload] = useState(
    currentAnnouncement?.forceReload ?? true,
  );
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canPublish = version.trim().length >= 1 && title.trim().length >= 3 && message.trim().length >= 5;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPublish) return;
    setErrorMsg(null);
    setPublishing(true);
    try {
      await onPublish(version.trim(), title.trim(), message.trim(), forceReload);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish update notice.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <GamePanelShell
      title="Push Update Notice"
      subtitle="Instantly alert all connected & returning players in real time"
      icon={<Megaphone className="w-4 h-4" />}
      accent="gold"
      maxWidthClass="max-w-lg"
      zIndexClass="z-50"
      testId="update-broadcast-modal"
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-display font-semibold text-[#cbd5e1] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="push-update-form"
            data-testid="publish-update-notice-btn"
            disabled={!canPublish || publishing}
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#facc15] to-[#f59e0b] hover:from-[#fde047] hover:to-[#fbbf24] disabled:opacity-45 text-[#08101c] font-display font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{publishing ? 'Sending...' : 'Notify All Players'}</span>
          </button>
        </div>
      }
    >
      <form id="push-update-form" onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-[#38bdf8]/12 border border-[#38bdf8]/40 text-[11px] text-[#bae6fd] leading-relaxed">
          <Rocket className="w-4 h-4 text-[#38bdf8] shrink-0 mt-0.5" />
          <span>
            New code builds are already detected automatically. Use this panel anytime you want to
            send custom patch notes or instantly alert active players to reload!
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="update-version-input"
              className="font-mono-tech text-[10px] uppercase tracking-widest text-[#cbd5e1]"
            >
              Version Tag
            </label>
            <input
              id="update-version-input"
              type="text"
              value={version}
              maxLength={24}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="v1.2.0"
              className="w-full px-3 py-2 rounded-lg ui-surface-well border border-white/15 focus:border-[#facc15] outline-none font-mono-tech text-xs font-bold text-[#facc15]"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label
              htmlFor="update-title-input"
              className="font-mono-tech text-[10px] uppercase tracking-widest text-[#cbd5e1]"
            >
              Update Headline
            </label>
            <input
              id="update-title-input"
              type="text"
              value={title}
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What's new in Bahay ni Kuya?"
              className="w-full px-3 py-2 rounded-lg ui-surface-well border border-white/15 focus:border-[#facc15] outline-none text-xs sm:text-sm font-semibold text-white"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label
              htmlFor="update-message-input"
              className="font-mono-tech text-[10px] uppercase tracking-widest text-[#cbd5e1]"
            >
              Patch Notes / Message
            </label>
            <span className="font-mono-tech text-[10px] text-[#94a3b8]">{message.length}/320</span>
          </div>
          <textarea
            id="update-message-input"
            rows={3}
            value={message}
            maxLength={320}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe the new features, fixes, or events..."
            className="w-full px-3 py-2.5 rounded-lg ui-surface-well border border-white/15 focus:border-[#facc15] outline-none text-xs sm:text-sm text-[#f1f5f9] resize-none leading-relaxed"
          />
        </div>

        <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl ui-surface-card border cursor-pointer">
          <div className="flex items-center gap-2.5 min-w-0">
            <RefreshCw className="w-4 h-4 text-[#38bdf8] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-display font-bold text-white">
                Show &ldquo;Update &amp; Reload Now&rdquo; Button
              </div>
              <div className="text-[11px] text-[#94a3b8]">
                Recommended when you just pushed a new app build
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={forceReload}
            onChange={(e) => setForceReload(e.target.checked)}
            className="w-4 h-4 accent-[#facc15] cursor-pointer shrink-0"
          />
        </label>

        {errorMsg && (
          <div className="px-3 py-2 rounded-lg bg-[#ef4444]/18 border border-[#ef4444]/55 text-xs text-[#fecaca]">
            {errorMsg}
          </div>
        )}
      </form>
    </GamePanelShell>
  );
};
