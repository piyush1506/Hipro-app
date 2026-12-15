import { useEffect, useState, useCallback } from 'react';

let swRegistrationAttempted = false;
let globalListenersAttached = false;
const promptSubscribers = new Set();

function isNativeCapacitor() {
  return typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
}

function attachGlobalPwaListeners() {
  if (typeof window === 'undefined' || globalListenersAttached || isNativeCapacitor()) return;
  globalListenersAttached = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__hiproDeferredInstallPrompt = e;
    promptSubscribers.forEach((cb) => cb());
  });

  window.addEventListener('appinstalled', () => {
    window.__hiproDeferredInstallPrompt = null;
    window.__hiproPwaInstalled = true;
    promptSubscribers.forEach((cb) => cb());
  });

  if ('serviceWorker' in navigator && !swRegistrationAttempted) {
    swRegistrationAttempted = true;
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(() => {
        window.__hiproSwReady = true;
        promptSubscribers.forEach((cb) => cb());
      })
      .catch((err) => {
        console.warn('[PWA] Service worker registration skipped:', err?.message || err);
      });
  }
}

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  if (isNativeCapacitor()) return true;
  return Boolean(
    window.__hiproPwaInstalled ||
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true
  );
}

function detectIosSafari() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /iPad|iPhone|iPod/i.test(ua) && !window.MSStream;
}

export function usePanelPwa({
  id = 'hipro-panel',
  name = 'Hipro App',
  shortName = 'Hipro',
  description = 'Hindustan Projects portal',
  themeColor = '#2563EB',
  backgroundColor = '#F8FAFC',
  startUrl,
  enabled = true,
} = {}) {
  const [canPromptInstall, setCanPromptInstall] = useState(
    () => typeof window !== 'undefined' && Boolean(window.__hiproDeferredInstallPrompt)
  );
  const [isInstalled, setIsInstalled] = useState(() => isStandaloneMode());
  const [swReady, setSwReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.__hiproSwReady)
  );
  const [isOnline, setIsOnline] = useState(
    () => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true)
  );

  useEffect(() => {
    attachGlobalPwaListeners();

    const syncState = () => {
      setCanPromptInstall(Boolean(window.__hiproDeferredInstallPrompt));
      setIsInstalled(isStandaloneMode());
      setSwReady(Boolean(window.__hiproSwReady));
    };
    promptSubscribers.add(syncState);

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    syncState();
    return () => {
      promptSubscribers.delete(syncState);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Dynamically configure per-panel manifest, theme-color, and title
  useEffect(() => {
    if (!enabled || isNativeCapacitor() || typeof document === 'undefined' || typeof window === 'undefined') return undefined;

    const origin = window.location.origin;
    const resolvedStartUrl = startUrl || `${window.location.pathname}${window.location.search}` || '/';

    const manifestPayload = {
      id: `hipro-panel-${id}`,
      name,
      short_name: shortName,
      description,
      start_url: resolvedStartUrl,
      scope: '/',
      display: 'standalone',
      orientation: 'portrait-primary',
      background_color: backgroundColor,
      theme_color: themeColor,
      icons: [
        {
          src: `${origin}/pwa-192.png`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any maskable',
        },
        {
          src: `${origin}/pwa-512.png`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
      ],
    };

    const blob = new Blob([JSON.stringify(manifestPayload)], {
      type: 'application/manifest+json',
    });
    const blobUrl = URL.createObjectURL(blob);

    let manifestLink = document.querySelector('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }
    manifestLink.href = blobUrl;

    let themeMeta = document.querySelector('meta[name="theme-color"]');
    if (!themeMeta) {
      themeMeta = document.createElement('meta');
      themeMeta.name = 'theme-color';
      document.head.appendChild(themeMeta);
    }
    themeMeta.setAttribute('content', themeColor);

    let appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (!appleTitle) {
      appleTitle = document.createElement('meta');
      appleTitle.name = 'apple-mobile-web-app-title';
      document.head.appendChild(appleTitle);
    }
    appleTitle.setAttribute('content', shortName);

    document.title = name;

    return () => {
      URL.revokeObjectURL(blobUrl);
    };
  }, [enabled, id, name, shortName, description, themeColor, backgroundColor, startUrl]);

  const promptInstall = useCallback(async () => {
    const deferred = typeof window !== 'undefined' ? window.__hiproDeferredInstallPrompt : null;
    if (!deferred) return { supported: false, outcome: 'manual' };

    deferred.prompt();
    const result = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (result?.outcome === 'accepted') {
      window.__hiproDeferredInstallPrompt = null;
      window.__hiproPwaInstalled = true;
      setIsInstalled(true);
      setCanPromptInstall(false);
    }
    return { supported: true, outcome: result?.outcome || 'dismissed' };
  }, []);

  return {
    isInstalled,
    canPromptInstall,
    isIos: detectIosSafari(),
    isOnline,
    swReady,
    promptInstall,
  };
}
