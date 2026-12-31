import React, {useRef, useState} from 'react';
import {useProcurementText} from '../../ProcurementLanguage';

const formatTime = value => new Date(value).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day:'numeric', month:'short', year:'numeric', hour:'numeric', minute:'2-digit'
});
const latest = row => row.lastResentAt || row.sentAt;
const isPending = row => ['SENT','VIEWED'].includes(row.status) &&
  (!row.expiresAt || new Date(row.expiresAt) > new Date());

export default function RfqDelivery({item,type,api,headers,refresh}) {
  const pt = useProcurementText();
  const modal = useRef(null);
  const [busy,setBusy] = useState(null);
  const [feedback,setFeedback] = useState('');
  const [updates,setUpdates] = useState({});
  const rows = (item.rfqs || []).map(row => {
    const update = updates[row.id];
    return update && update.resendCount > (row.resendCount || 0) ? {...row,...update} : row;
  }).sort((a,b)=>new Date(latest(b))-new Date(latest(a)));
  if (!rows.length) return null;
  const vendors = new Map();
  for (const row of rows) {
    const id = row.vendorId || row.vendor?.id || row.id;
    if (!vendors.has(id)) vendors.set(id,row);
  }
  const received = [...vendors.values()].filter(q => q.receivedAt || q.quotedAt || ['QUOTED','ACCEPTED'].includes(q.status)).length;
  const open = !item.assignedVendorId && ['PENDING','RFQ_SENT','QUOTATIONS_RECEIVED'].includes(item.status);
  const name = row => row.vendor?.businessName || row.vendor?.name || pt('Vendor');

  async function resend(row) {
    if (busy || !window.confirm(pt('Resend RFQ') + ' · ' + name(row) + ' · ' + row.rfqNumber + '?')) return;
    setBusy(row.id);
    setFeedback('');
    try {
      const res = await fetch(api + '/api/v1/rfq/' + encodeURIComponent(row.id) + '/resend',{
        method:'POST',headers:headers(),body:JSON.stringify({type,version:row.resendCount || 0})
      });
      const data = await res.json();
      if (!res.ok || !data.success || data.rfq?.id !== row.id)
        throw new Error(data.message || pt('Could not confirm resend. Refresh details.'));
      setUpdates(prev=>({...prev,[row.id]:data.rfq}));
      setFeedback(pt('RFQ resent') + ' · ' + name(row));
    } catch (error) {
      setFeedback(pt(error.message) || pt('Could not confirm resend. Refresh details.'));
    } finally {
      setBusy(null);
      refresh();
    }
  }

  return (
    <div className="my-2 text-xs text-left whitespace-normal">
      <button type="button" onClick={()=>{setFeedback('');modal.current.showModal();refresh();}}
        className="w-full rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-left text-blue-900 hover:bg-blue-100">
        <span className="flex flex-wrap justify-between gap-x-2 gap-y-1 font-semibold">
          <span>{pt('RFQ sent')} · {vendors.size} {pt(vendors.size === 1 ? 'Vendor' : 'Vendors')}</span>
          <span className="text-blue-700">{pt('Details')} →</span>
        </span>
        <span className="mt-1 block text-slate-600">{pt('Received')} {received}/{vendors.size}</span>
      </button>
      <dialog ref={modal} aria-label={pt('RFQ details')} className="m-auto w-[94vw] max-w-md rounded-2xl bg-white p-0 shadow-xl backdrop:bg-slate-900/40">
        <div className="flex max-h-[85dvh] flex-col text-left text-slate-800">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 p-4">
            <div>
              <h3 className="text-base font-bold">{pt('RFQ details')}</h3>
              <p className="mt-1 text-sm break-words">{pt(item.materialName || item.laborType)}</p>
              <p className="mt-1 text-xs text-slate-500">{pt('Received means the vendor app loaded the RFQ or the vendor replied.')} · IST</p>
            </div>
            <button type="button" className="rounded-lg px-3 py-2 font-semibold text-blue-700" onClick={()=>modal.current.close()}>{pt('Close')}</button>
          </div>
          <div className="overflow-y-auto space-y-3 p-4">
            {feedback && <div role="status" className="rounded-lg bg-blue-50 p-2 text-blue-900">{feedback}</div>}
            {rows.map(row=>{
              const pending = isPending(row);
              const status = !pending && ['SENT','VIEWED'].includes(row.status) ? 'EXPIRED' : row.status;
              return (
                <section key={row.id} className="space-y-1.5 rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <strong className="text-sm break-words">{name(row)}</strong>
                    <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 font-semibold">{pt(status)}</span>
                  </div>
                  {row.vendor?.phone && <a className="block text-blue-700" href={'tel:'+row.vendor.phone}>{row.vendor.phone}</a>}
                  <p className="font-mono text-slate-600">{row.rfqNumber}</p>
                  <p>{pt('Sent:')} {formatTime(row.sentAt)}</p>
                  {row.lastResentAt && <p>{pt('Last resent')} ({row.resendCount}) · {formatTime(row.lastResentAt)}</p>}
                  {row.receivedAt && <p className="font-semibold text-emerald-700">{pt('Received')} · {formatTime(row.receivedAt)}</p>}
                  {row.quotedAt && <p className="text-emerald-700">{pt('Replied')} · {formatTime(row.quotedAt)}</p>}
                  {!row.receivedAt && !row.quotedAt && pending && <p className="text-amber-800">{pt('Receipt not confirmed')}</p>}
                  {open && pending && (
                    <button type="button" disabled={!!busy} onClick={()=>resend(row)}
                      className="w-full rounded-lg bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
                      {busy===row.id ? pt('Sending...') : pt('Resend RFQ')}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      </dialog>
    </div>
  );
}
