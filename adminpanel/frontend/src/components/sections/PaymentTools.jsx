import React,{useEffect,useState,useRef,useCallback} from 'react';
import {RefreshCw, ReceiptText, X} from 'lucide-react';
import './payments.css';

export const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
export const when=date=>date?new Date(date).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):'—';
export const requestKey=()=>crypto.randomUUID();
export async function paymentApi(api,path,method='GET',body){
  const token=localStorage.getItem('hipro_auth_token') || localStorage.getItem('vendor_token');
  const res=await fetch((api || '')+'/api/v1/vendor-payments/'+path,{
    method,cache:'no-store',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  const data=await res.json().catch(()=>({}));
  if(!res.ok||!data.success)throw Error(data.message||'Refresh to confirm the current status.');
  return data;
}
export function usePayments(api,path){
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const seq=useRef(0);
  const reload=useCallback(async()=>{
    const n=++seq.current;setBusy(true);
    try{
      const result=await paymentApi(api,path);
      if(n===seq.current){setData(result);setError('');}
    }catch(e){if(n===seq.current){setError(e.message);setData(null);}}
    finally{if(n===seq.current)setBusy(false);}
  },[api,path]);
  useEffect(()=>{reload();const refresh=()=>{if(!document.hidden)reload()};
    const timer=setInterval(refresh,45000);
    window.addEventListener('focus',refresh);
    return ()=>{++seq.current;clearInterval(timer);window.removeEventListener('focus',refresh)};
  },[reload]);
  return {data,error,busy,reload};
}
export function Status({value}){
  return <span className="pay-status" data-state={value}>{value.replaceAll('_',' ').toLowerCase()}</span>
}
export function Sheet({title,onClose,children}){
  const ref=useRef(null);
  useEffect(()=>{const d=ref.current;d.showModal();return ()=>d.close()},[]);
  return <dialog ref={ref} aria-label={title} className="pay-sheet" onCancel={e=>{e.preventDefault();onClose()}}>
    <div className="pay-flex"><h3>{title}</h3><button className="pay-btn" type="button" aria-label="Close" onClick={onClose}><X size={16}/></button></div>
    {children}
  </dialog>
}
export function BillReview({api,pt=x=>x}){
  const {data,error,busy,reload}=usePayments(api,'bills');
  const [bill,setBill]=useState(null),[waiting,setWaiting]=useState(false),[warning,setWarning]=useState('');
  const [filter,setFilter]=useState('open');
  const rows=(data?.bills||[]).filter(b=>filter==='all'||b.canReview);
  async function review(e){
    e.preventDefault();
    const action=e.nativeEvent.submitter.value;
    const note=new FormData(e.currentTarget).get('note');
    if(!window.confirm(pt(action==='REJECT'?'Return this invoice?':action==='VERIFY'?'Confirm attendance?':'Release this invoice to vendor earnings?')+' '+money(bill.amount)))return;
    setWaiting(true);
    try{await paymentApi(api,'bills/'+bill.id,'PATCH',{action,note,expected:bill.status});setBill(null);reload()}
    catch(err){setWarning(err.message)}finally{setWaiting(false)}
  }
  return <div className="pay-ui">
    <div className="pay-flex">
      <h3>{pt('Invoice review')}</h3>
      <button type="button" className="pay-btn" onClick={reload} disabled={busy}><RefreshCw size={14}/>{pt('Refresh')}</button>
    </div>
    <div className="pay-tabs">{['open','all'].map(k=><button key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{pt(k==='open'?'Needs review':'All')}</button>)}</div>
    {error&&<p role="alert">{error}</p>}
    {data&&!rows.length&&<div className="pay-empty">{pt('No invoices in this view.')}</div>}
    {rows.map(b=><button type="button" className="pay-row" key={b.id} onClick={()=>{setBill(b);setWarning('')}}>
      <div><strong>{pt(b.name)}</strong><small>{b.vendor} · {b.reference}</small><small>{b.number} · {when(b.date)}</small></div>
      <div><strong>{money(b.amount)}</strong><Status value={b.status}/></div>
    </button>)}
    {bill&&<Sheet title={pt('Invoice review')} onClose={()=>!waiting&&setBill(null)}>
      <h3>{pt(bill.name)} · {money(bill.amount)}</h3>
      <p>{bill.vendor} · {bill.reference}</p><small>{bill.lead} · {bill.number}</small>
      <div className="pay-box">
        <strong>{pt('Agreed amount')} · {money(bill.agreed)}</strong>
        {bill.type==='MATERIAL'?<p>{pt('Delivered quantity')} · {bill.quantity} {pt(bill.unit)}</p>:
          <><p>{pt('Attendance')} · {bill.workers} {pt('workers')} × {bill.days||'—'} {pt('days')}</p>
          {bill.attendance.map(r=><div key={r.date} className="pay-flex"><span>{r.date}</span><strong>{r.count} {pt('workers')}</strong></div>)}</>}
        <p>{bill.evidence}</p>
      </div>
      {bill.history?.map(h=><div key={h.id} className="pay-box">
        <small>{h.actorRole.replaceAll('_',' ')} · {when(h.createdAt)}</small><Status value={h.status}/><p>{h.note}</p>
      </div>)}
      {!bill.history?.length&&bill.reviewNote&&<p>{pt('Review note')} · {bill.reviewNote}</p>}
      {bill.canReview && <form onSubmit={review}>
        <label>{pt('Review note')}<textarea name="note" required maxLength={300}/></label>
        {warning&&<p role="alert">{warning}</p>}
        <div className="pay-actions">
          <button className="pay-btn primary" disabled={waiting} value={bill.status==='ENGINEER_REVIEW'?'VERIFY':'APPROVE'}>{pt(bill.status==='ENGINEER_REVIEW'?'Verify attendance':'Approve invoice')}</button>
          <button className="pay-btn danger" disabled={waiting} value="REJECT">{pt('Reject')}</button>
        </div>
      </form>}
    </Sheet>}
  </div>
}

export function InvoiceForm({job,api,onClose,onSave,t}){
  const labor=job.type==='LABOR';
  const [rows,setRows]=useState([{date:'',count:job.numberOfWorkers}]);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e){
    e.preventDefault();setBusy(true);setError('');
    const payload=Object.fromEntries(new FormData(e.currentTarget));
    try{
      await paymentApi(api,'bills','POST',{...payload,awardId:job.awardId,attendance:labor?rows:[]});
      onSave();
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <div className="pay-ui"><Sheet title={t('Submit invoice','बिल भेजें')} onClose={()=>!busy&&onClose()}>
    <h3>{job.serviceName} · {money(job.amount)}</h3><small>{job.requestNumber}</small>
    {job.advance>0&&<p>{t('Advance paid or reserved','अग्रिम भुगतान या आरक्षित राशि')} · {money(job.advance)}</p>}
    <form onSubmit={submit}>
      <label>{t('Invoice number','बिल नंबर')}<input name="reference" required maxLength={80}/></label>
      <label>{t('Total bill including advance (₹)','अग्रिम सहित कुल बिल (₹)')}<input type="number" name="amount" required step="0.01" min={job.advance||0.01} max={job.amount} defaultValue={job.amount}/></label>
      {!labor?<label>{t('Delivered quantity','दी गई मात्रा')} · {job.quantity} {job.unit}<input type="number" name="quantity" step="any" required min={job.quantity} max={job.quantity}/></label>:
        <div className="pay-box">
          <strong>{t('Daily attendance','दैनिक हाज़िरी')}</strong>
          {rows.map((r,i)=><div key={i} className="pay-actions">
            <input type="date" required aria-label="Work date" value={r.date} onChange={e=>setRows(rows.map((x,k)=>k===i?{...x,date:e.target.value}:x))}/>
            <input type="number" required aria-label="Worker count" min={1} max={job.numberOfWorkers} value={r.count} onChange={e=>setRows(rows.map((x,k)=>k===i?{...x,count:e.target.value}:x))}/>
            {rows.length>1&&<button type="button" aria-label="Remove day" onClick={()=>setRows(rows.filter((_,k)=>k!==i))}><X size={16}/></button>}
          </div>)}
          {rows.length<(job.durationDays||366)&&<button type="button" className="pay-btn" onClick={()=>setRows([...rows,{date:'',count:job.numberOfWorkers}])}>{t('Add day','दिन जोड़ें')}</button>}
        </div>}
      <label>{t('Work details or delivery challan reference','कार्य विवरण या डिलीवरी चालान नंबर')}<textarea name="evidence" required maxLength={800}/></label>
      {error&&<p role="alert">{error}</p>}
      <button className="pay-btn primary" disabled={busy}><ReceiptText size={16}/>{t('Submit invoice','बिल भेजें')}</button>
    </form>
  </Sheet></div>
}
