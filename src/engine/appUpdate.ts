declare const __APP_VERSION__: string;
declare const __APP_BUILD_ID__: string;

export const CURRENT_APP_VERSION: string =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__ ? __APP_VERSION__ : '1.0.0';

export const CURRENT_BUILD_ID: string =
  typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__ ? __APP_BUILD_ID__ : 'dev';

const KEY_DISMISSED_ANNOUNCEMENT = 'pbb_dismissed_update_ts_v1';
const KEY_DISMISSED_BUILD = 'pbb_dismissed_build_id_v1';

export interface RemoteVersionInfo {
  version: string;
  buildId: string;
  builtAt?: string;
}

export async function checkForNewDeployedBuild(): Promise<RemoteVersionInfo | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<RemoteVersionInfo>;
    if (typeof data.buildId === 'string' && data.buildId && data.buildId !== CURRENT_BUILD_ID) {
      return {
        version: typeof data.version === 'string' && data.version ? data.version : CURRENT_APP_VERSION,
        buildId: data.buildId,
        builtAt: data.builtAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getDismissedAnnouncementTs(): number {
  try {
    const raw = window.localStorage.getItem(KEY_DISMISSED_ANNOUNCEMENT);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

export function setDismissedAnnouncementTs(ts: number): void {
  try {
    window.localStorage.setItem(KEY_DISMISSED_ANNOUNCEMENT, String(ts));
  } catch {
    // Ignore storage errors
  }
}

export function getDismissedBuildId(): string {
  try {
    return window.localStorage.getItem(KEY_DISMISSED_BUILD) || '';
  } catch {
    return '';
  }
}

export function setDismissedBuildId(buildId: string): void {
  try {
    window.localStorage.setItem(KEY_DISMISSED_BUILD, buildId);
  } catch {
    // Ignore storage errors
  }
}

export async function applyUpdateAndReload(): Promise<void> {
  try {
    const applySw = (window as unknown as {
      __pbbApplySwUpdate?: (reloadPage?: boolean) => Promise<void>;
    }).__pbbApplySwUpdate;
    if (applySw) {
      await applySw(true);
      return;
    }
  } catch {
    // Fall back to hard reload
  }
  window.location.reload();
}
