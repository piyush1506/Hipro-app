import React, {useEffect, useState} from 'react';

export default function VendorPinToggle({role, kind, id, api}) {
  if (!id || !['ADMIN','SUPER_ADMIN'].includes(role)) return null;
  const url = (api || '') + '/api/v1/admin/vendor-pin/' + kind + '/' + encodeURIComponent(id);
  return <Setting key={url} url={url} />;
}

async function request(url, enabled, signal) {
  const token = localStorage.getItem('hipro_auth_token');
  const writing = typeof enabled === 'boolean';
  const response = await fetch(url, {
    method: writing ? 'PATCH' : 'GET', cache:'no-store', signal,
    headers: {'Content-Type':'application/json', ...(token ? {Authorization:'Bearer ' + token} : {})},
    body: writing ? JSON.stringify({enabled}) : undefined
  });
  const data = await response.json();
  if (!response.ok || typeof data.enabled !== 'boolean') throw new Error('Unavailable');
  return data;
}

function Setting({url}) {
  const [state,setState] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const [retry,setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    request(url,undefined,controller.signal).then(setState).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  },[url,retry]);
  async function toggle() {
    if (busy || !state?.available) return;
    setBusy(true);
    try { setState(await request(url,!state.enabled)); }
    catch { setState(null); setError(true); }
    finally { setBusy(false); }
  }
  return (
    <div className="my-2 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left normal-case">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-slate-900">Share customer GPS pin</div>
        <p className="mt-1 text-xs text-slate-600" aria-live="polite">
          {error ? 'Could not confirm sharing status.' : busy ? 'Saving…' : !state ? 'Checking…' :
            !state.hasPin ? 'No GPS pin was tagged.' : !state.available ? 'Sharing unavailable for closed work.' :
            state.enabled ? 'On · Only vendors assigned to this job can open the pin.' :
            'Off · GPS hidden. Written address stays visible.'}
        </p>
      </div>
      {error ? <button type="button" onClick={()=>setRetry(n=>n+1)} className="text-xs font-bold text-blue-700">Retry</button> :
        <button type="button" role="switch" aria-label="Share customer GPS pin with assigned vendors"
          aria-checked={!!state?.enabled} disabled={busy || !state?.available} onClick={toggle}
          className={'flex h-7 w-12 shrink-0 items-center rounded-full p-1 disabled:opacity-50 ' +
            (state?.enabled ? 'justify-end bg-blue-600' : 'justify-start bg-slate-400')}>
          <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
        </button>}
    </div>
  );
}
