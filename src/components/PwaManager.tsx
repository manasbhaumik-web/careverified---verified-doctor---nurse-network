import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff, X, Share } from 'lucide-react';
import { useTr } from '../locale';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'medicred_pwa_install_dismissed_v1';

/**
 * Global Progressive Web App (PWA) companion bar:
 * 1. Offline alert banner when network disconnects (with 999 emergency reminder).
 * 2. Service worker update prompt when a fresh build is ready.
 * 3. Install App banner for Chrome/Edge/Android (and iOS Safari Add-to-Home-Screen hint).
 */
export default function PwaManager() {
  const tx = useTr();
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as any).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || '';
    const ios = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    setIsIosSafari(ios && safari && !standalone);

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };
    const onSwUpdate = (e: Event) => {
      const sw = (e as CustomEvent<ServiceWorker>).detail;
      if (sw) setUpdateWaiting(sw);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('medicred-sw-update', onSwUpdate);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('medicred-sw-update', onSwUpdate);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    } catch {
      // Ignore prompt errors
    }
  };

  const handleDismissInstall = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleApplyUpdate = () => {
    if (!updateWaiting) return;
    updateWaiting.postMessage({ type: 'SKIP_WAITING' });
    setUpdateWaiting(null);
    window.location.reload();
  };

  const showInstallBanner = !isStandalone && !dismissed && (Boolean(installPrompt) || isIosSafari);

  return (
    <>
      {/* 1. Offline Safety Banner */}
      {isOffline && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-[120] bg-rose-950 text-white border border-rose-700 shadow-lg p-3.5 flex items-start gap-3"
        >
          <WifiOff className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-extrabold">{tx('You are offline')}</p>
            <p className="text-rose-100 mt-0.5 leading-snug">
              {tx('Live records and consultations require internet. For emergencies, call 999 or 112.')}
            </p>
          </div>
        </div>
      )}

      {/* 2. App Update Available Toast */}
      {updateWaiting && !isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-[115] bg-slate-900 text-white border border-slate-700 border-t-2 border-t-[color:var(--t-500)] shadow-lg p-3.5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0 text-xs">
            <p className="font-extrabold">{tx('Update available')}</p>
            <p className="text-slate-300 mt-0.5">{tx('A newer version of MediCred is ready.')}</p>
          </div>
          <button
            type="button"
            onClick={handleApplyUpdate}
            className="btn btn-sm btn-primary shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tx('Refresh')}</span>
          </button>
        </div>
      )}

      {/* 3. Install MediCred PWA Prompt */}
      {showInstallBanner && !isOffline && !updateWaiting && (
        <aside
          aria-label={tx('Install MediCred App')}
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-[110] bg-white border border-slate-300 border-t-2 border-t-[color:var(--t-600)] shadow-lg p-3.5 flex items-start gap-3"
        >
          <img
            src="/icons/icon-192.png"
            alt=""
            aria-hidden="true"
            className="w-10 h-10 shrink-0 border border-slate-200 object-cover"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-900">
                {tx('Install MediCred App')}
              </p>
              <button
                type="button"
                onClick={handleDismissInstall}
                aria-label={tx('Dismiss install banner')}
                className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            {installPrompt ? (
              <>
                <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                  {tx('Launch faster from your home screen with full-screen clinical workspaces.')}
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleInstall}
                    className="btn btn-sm btn-primary"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tx('Install App')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissInstall}
                    className="btn btn-sm btn-secondary"
                  >
                    {tx('Not now')}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-600 mt-0.5 leading-snug inline-flex flex-wrap items-center gap-1">
                <span>{tx('Tap')}</span>
                <Share className="h-3.5 w-3.5 text-[color:var(--t-600)] inline" aria-hidden="true" />
                <span>{tx('then "Add to Home Screen" to install MediCred.')}</span>
              </p>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
