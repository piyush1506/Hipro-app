import React,{useState,useRef} from 'react';
import {RefreshCw,Search,ChevronRight,Wallet,ArrowUpRight,ArrowDownLeft,Clock3} from 'lucide-react';
import {BillReview,Sheet,Status,money,paymentApi,requestKey,usePayments,when} from './PaymentTools';

function PayoutReview({api,row,close,saved}){
  const {data,error}=usePayments(api,'admin/'+row.id+'/details');
  const [busy,setBusy]=useState(false),[warning,setWarning]=useState('');
  const approved=row.status==='APPROVED';
  async function submit(e){
    e.preventDefault();
    const status=e.nativeEvent.submitter.value;
    const form=Object.fromEntries(new FormData(e.currentTarget));
    if(status==='PAID'&&(!form.referenceNo?.trim()||!form.confirmed))return setWarning('Enter the transfer reference and confirm the bank transfer.');
    if(status==='REJECTED'&&!form.note?.trim())return setWarning('Enter a reason for the vendor.');
    const text={APPROVED:'Approve withdrawal',REJECTED:'Reject request',PAID:'Record an existing transfer as paid'};
    if(!window.confirm(text[status]+' · '+row.vendorName+' · '+money(row.amount)+'?'))return;
    setBusy(true);
    try{await paymentApi(api,'admin/'+row.id,'PATCH',{status,...form,confirmed:!!form.confirmed});saved('Payout updated')}
    catch(err){setWarning(err.message)}finally{setBusy(false)}
  }
  return <Sheet title={row.awardId?'Advance details':'Withdrawal details'} onClose={()=>!busy&&close()}>
    <div className="pay-flex"><h3>{money(row.amount)}</h3><Status value={row.status}/></div>
    <strong>{row.vendorName}</strong><small>{row.vendorPhone} · {when(row.requestedAt)}</small>
    <div className="pay-box">
      <strong>{row.bankName}</strong><p>{data?.accountNumber || row.maskedAccount} · {row.ifscCode}</p>
      {row.referenceNo&&<p>Bank reference · {row.referenceNo}</p>}
      {row.note&&<p>{row.note}</p>}
    </div>
    {error&&<p role="alert">{error}</p>}
    {data?.history.map(h=><div key={h.id} className="pay-box"><strong>{h.actor} · {h.status}</strong><small>{when(h.createdAt)}</small><p>{h.note}</p></div>)}
    {data&&['APPROVED','PENDING'].includes(row.status)&&<form onSubmit={submit}>
      {approved&&<>
        <p className="pay-box">Transfer {money(row.amount)} outside HiPro. Verify the beneficiary and check bank history before recording payment.</p>
        <label>UTR / bank reference<input name="referenceNo" autoComplete="off" maxLength={60}/></label>
        <label className="pay-check"><input type="checkbox" name="confirmed"/>I verified the completed transfer against the bank statement.</label>
      </>}
      <label>Note to vendor · required for rejection<textarea name="note" maxLength={300}/></label>
      {warning&&<p role="alert">{warning}</p>}
      <div className="pay-actions">
        <button disabled={busy} className="pay-btn primary" value={approved?'PAID':'APPROVED'}>{approved?'Mark paid':'Approve'}</button>
        <button disabled={busy} className="pay-btn danger" value="REJECTED">Reject</button>
      </div>
    </form>}
  </Sheet>
}

function VendorDetail({vendor,api,close,saved}){
  const [selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[warning,setWarning]=useState('');
  const key=useRef(requestKey());
  async function advance(e){
    e.preventDefault();
    const form=Object.fromEntries(new FormData(e.currentTarget));
    const credit=selected.status==='ADMIN_REVIEW';
    if(!window.confirm((credit?'Approve completed service for ':'Request an advance of ')+money(form.amount)+' for '+vendor.name+'?'))return;
    setBusy(true);
    try{await paymentApi(api,credit?'service-credit':'advance','POST',{jobId:selected.id,vendorId:vendor.id,awardId:selected.awardId,requestKey:key.current,...form});saved(credit?'Service earnings approved':'Advance added to pending requests')}
    catch(err){setWarning(err.message)}finally{setBusy(false)}
  }
  return <Sheet title="Vendor statement" onClose={()=>!busy&&close()}>
    <h3>{vendor.name}</h3><small>{vendor.phone} · {vendor.maskedAccount||'Bank details missing'}</small>
    <div className="pay-box">
      {[['Verified earnings',vendor.totalEarnings],['Reserved',vendor.pendingPayoutAmount],['Paid',vendor.totalPaidOut],['Advances against open work',vendor.advanceOutstanding],['Available',vendor.availableBalance],['Shortfall',vendor.shortfall]].map(([k,n])=>
        <div className="pay-flex" key={k}><span>{k}</span><strong>{money(n)}</strong></div>)}
    </div>
    <h3>Work ledger</h3>
    {!vendor.jobs.length&&<small>No assigned work</small>}
    {vendor.jobs.map(j=><div key={j.id} className="pay-box">
      <div className="pay-flex"><strong>{j.serviceName}</strong><strong>{money(j.amount)}</strong></div>
      <small>{j.requestNumber} · {when(j.date)}</small><Status value={j.status}/>
      {j.advance>0&&<p>Advance paid or reserved · {money(j.advance)}</p>}
      {vendor.active&&((j.awardId&&!j.bill&&j.amount>j.advance&&vendor.bankReady)||(j.status==='ADMIN_REVIEW'&&j.amount>0))&&(
        selected?.id===j.id?<form onSubmit={advance}>
          <label>{j.status==='ADMIN_REVIEW'?'Verified service amount':'Advance amount'} (₹)<input type="number" name="amount" min="0.01" max={(j.amount-(j.advance||0)).toFixed(2)} step="0.01" required/></label>
          <label>Reason<input name="note" required maxLength={300}/></label>
          {warning&&<p role="alert">{warning}</p>}
          <button className="pay-btn primary" disabled={busy}>{j.status==='ADMIN_REVIEW'?'Approve service earnings':'Create advance request'}</button>
        </form>:<button className="pay-btn" disabled={busy} onClick={()=>{key.current=requestKey();setSelected(j);setWarning('')}}>{j.status==='ADMIN_REVIEW'?'Verify service':'New advance'}</button>
      )}
    </div>)}
  </Sheet>
}

export default function PaymentManagement({api}){
  const {data,error,busy,reload}=usePayments(api,'admin');
  const [tab,setTab]=useState('Payouts'),[search,setSearch]=useState(''),[filter,setFilter]=useState('ALL');
  const [detail,setDetail]=useState(null),[notice,setNotice]=useState('');
  const vendors=data?.vendors||[],rows=data?.data||[];
  const total=key=>vendors.reduce((sum,v)=>sum+v[key],0);
  const pending=rows.filter(r=>r.status==='PENDING').length;
  const matches=(...values)=>values.join(' ').toLowerCase().includes(search.toLowerCase().trim());
  const list=tab==='Payouts'?rows.filter(r=>(filter==='ALL'||r.status===filter)&&matches(r.vendorName,r.vendorPhone,r.referenceNo,r.id)):vendors.filter(v=>matches(v.name,v.phone));
  function saved(msg){setDetail(null);setNotice(msg);reload()}
  return <div className="pay-ui">
    <div className="pay-flex">
      <div><h2>Payment Management</h2><small>Vendor balances and manual bank settlements · INR</small></div>
      <button className="pay-btn" onClick={reload} disabled={busy}><RefreshCw size={15}/>Refresh</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    {notice&&<p role="status">{notice}</p>}
    <div className="pay-metrics">
      {[[Wallet,'Verified earnings','totalEarnings'],[Clock3,'Reserved for payouts','pendingPayoutAmount'],[ArrowUpRight,'Paid out','totalPaidOut'],[ArrowDownLeft,'Available','availableBalance']].map(([Icon,label,key])=>
        <div key={key}><Icon size={18}/><small>{label}</small><strong>{data?money(total(key)):'—'}</strong></div>)}
    </div>
    <div className="pay-tabs">{['Payouts','Vendors','Invoices'].map(k=><button key={k} aria-pressed={k===tab} onClick={()=>{setTab(k);setSearch('');setNotice('')}}>{k}{k==='Payouts'&&pending>0?' ('+pending+')':''}</button>)}</div>
    {tab==='Invoices'?<BillReview api={api}/>:<>
      <div className="pay-actions">
        <label className="pay-search"><Search size={16}/><input aria-label="Search vendors" placeholder="Vendor, phone or UTR" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        {tab==='Payouts'&&<select aria-label="Payout status" value={filter} onChange={e=>setFilter(e.target.value)}>
          {['ALL','PENDING','APPROVED','PAID','REJECTED'].map(s=><option key={s} value={s}>{s==='ALL'?'All statuses':s.charAt(0)+s.slice(1).toLowerCase()}</option>)}
        </select>}
      </div>
      {!data&&busy&&<small>Loading payment records…</small>}
      {data&&!list.length&&<div className="pay-empty"><Wallet size={26}/><strong>{search||filter!=='ALL'?'No matching records':'No payout requests yet'}</strong>
        <small>Open Vendors to review balances and create advances for awarded work.</small></div>}
      {list.map(row=><button className="pay-row" key={row.id} onClick={()=>setDetail(row)}>
        {tab==='Payouts'?<>
          <div><strong>{row.vendorName}</strong><small>{row.awardId?'Advance':'Withdrawal'} · {row.maskedAccount} · {when(row.requestedAt)}</small><small>{row.referenceNo}</small></div>
          <div><strong>{money(row.amount)}</strong><Status value={row.status}/></div>
        </>:<>
          <div><strong>{row.name}</strong><small>{row.phone} · {row.bankReady?'Bank saved':'Bank missing'}</small><small>Paid {money(row.totalPaidOut)} · Reserved {money(row.pendingPayoutAmount)}</small></div>
          <div><strong>{money(row.availableBalance)}</strong><small>Available</small></div>
        </>}
        <ChevronRight size={16}/>
      </button>)}
    </>}
    {detail&&(tab==='Payouts'?<PayoutReview row={detail} api={api} close={()=>setDetail(null)} saved={saved}/>:<VendorDetail vendor={detail} api={api} close={()=>setDetail(null)} saved={saved}/>)}
  </div>
}
