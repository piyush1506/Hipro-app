import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, Wifi, WifiOff, X } from 'lucide-react';

export function PwaOfflineBanner({ isOnline }) {
  if (isOnline) return null;
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-3 py-1.5 text-[11px] font-semibold text-amber-900 flex items-center justify-center gap-1.5">
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-700" />
      <span>Offline mode — cached screens remain available; reconnect to sync live updates.</span>
    </div>
  );
}

export function PwaInstallButton({ pwa, panelName = 'App', compact = true }) {
  const [showGuide, setShowGuide] = useState(false);

  if (!pwa || pwa.isInstalled) return null;

  const handleClick = async () => {
    const res = await pwa.promptInstall();
    if (!res.supported) {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={`Install ${panelName} App`}
        className={`inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold transition-colors ${
          compact ? 'px-2 py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>

      {showGuide && (
        <PwaInstallGuideModal
          panelName={panelName}
          isIos={pwa.isIos}
          onClose={() => setShowGuide(false)}
        />
      )}
    </>
  );
}

export function PwaStatusCard({ pwa, panelName = 'Hipro App' }) {
  const [showGuide, setShowGuide] = useState(false);
  if (!pwa) return null;

  const handleInstall = async () => {
    const res = await pwa.promptInstall();
    if (!res.supported) {
      setShowGuide(true);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-sm text-slate-900">{panelName} PWA</div>
            <div className="text-[11px] text-slate-500">Offline shell & Home-screen app</div>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
            pwa.isOnline
              ? 'bg-sky-50 text-sky-800 border-sky-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {pwa.isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          {pwa.isOnline ? 'Online' : 'Offline'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
          <div className="text-slate-500">Offline Cache</div>
          <div className="font-bold text-slate-800 mt-0.5">
            {pwa.swReady ? 'Active' : 'Initializing'}
          </div>
        </div>
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
          <div className="text-slate-500">App Status</div>
          <div className="font-bold text-slate-800 mt-0.5">
            {pwa.isInstalled ? 'Installed' : 'Browser Mode'}
          </div>
        </div>
      </div>

      {pwa.isInstalled ? (
        <div className="py-2 px-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> Installed on this device
        </div>
      ) : (
        <button
          type="button"
          onClick={handleInstall}
          className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Download className="w-4 h-4" /> Install {panelName}
        </button>
      )}

      {showGuide && (
        <PwaInstallGuideModal
          panelName={panelName}
          isIos={pwa.isIos}
          onClose={() => setShowGuide(false)}
        />
      )}
    </div>
  );
}

function PwaInstallGuideModal({ panelName, isIos, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-5 space-y-3 border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900">Install {panelName}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIos ? (
          <div className="space-y-2 text-xs text-slate-600">
            <p className="flex items-center gap-1.5 font-medium text-slate-800">
              <Share className="w-4 h-4 text-blue-600 shrink-0" />
              1. Tap the Safari <strong>Share</strong> icon at the bottom bar.
            </p>
            <p>
              2. Scroll down and tap <strong>Add to Home Screen</strong> to install{' '}
              <strong>{panelName}</strong> as a full-screen app.
            </p>
          </div>
        ) : (
          <div className="space-y-2 text-xs text-slate-600">
            <p>
              1. Open your browser menu (<strong>⋮</strong> in Chrome/Edge) at the top right.
            </p>
            <p>
              2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong> to save{' '}
              <strong>{panelName}</strong> on your device.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
