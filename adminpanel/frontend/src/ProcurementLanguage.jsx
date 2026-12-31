import React, { useSyncExternalStore } from 'react';
import { boqText } from './boqText';

const key = 'hipro_procurement_lang';
function readLanguage() {
  try { return localStorage.getItem(key) === 'hi' ? 'hi' : 'en'; }
  catch { return 'en'; }
}
const listeners = new Set();
let language = readLanguage();
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const snapshot = () => language;

export function useProcurementText() {
  const lang = useSyncExternalStore(subscribe, snapshot);
  return value => boqText(value, lang);
}

export function ProcurementLanguage() {
  const lang = useSyncExternalStore(subscribe, snapshot);
  function toggle() {
    language = lang === 'hi' ? 'en' : 'hi';
    try { localStorage.setItem(key, language); } catch { /* In-memory selection remains active. */ }
    listeners.forEach(update => update());
  }
  return (
    <button type="button" onClick={toggle}
      className="shrink-0 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700"
      aria-label={lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}>
      {lang === 'hi' ? 'EN' : 'हिन्दी'}
    </button>
  );
}
