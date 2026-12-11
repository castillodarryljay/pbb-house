import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    __pbbApplySwUpdate?: (reloadPage?: boolean) => Promise<void>;
  }
}

if ('serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      window.dispatchEvent(new CustomEvent('pbb-sw-update-available'));
    },
    onOfflineReady() {
      window.dispatchEvent(new CustomEvent('pbb-offline-ready'));
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Check for newly deployed builds periodically and when returning to the tab
      window.setInterval(() => {
        if (navigator.onLine) {
          void registration.update().catch(() => {});
        }
      }, 60_000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          void registration.update().catch(() => {});
        }
      });
    },
    onRegisterError() {
      // Silently ignore SW registration errors in unsupported environments
    },
  });
  window.__pbbApplySwUpdate = updateSW;
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
