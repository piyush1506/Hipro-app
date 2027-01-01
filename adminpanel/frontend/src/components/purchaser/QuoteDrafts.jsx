import React,{useState,useEffect} from 'react';

const money=n=>Number(n).toLocaleString('en-IN',{style:'currency',currency:'INR'});
const btn='px-3 py-2 rounded-lg text-white bg-blue-600 disabled:opacity-50 font-semibold';
const field='w-full border rounded-lg px-2 py-2 bg-white text-slate-900';
async function api(base,path,body){
  const response=await fetch(base+'/api/v1/quotations'+path,{cache:'no-store',method:body?'POST':'GET',
    headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  const data=await response.json();
  if(!response.ok||!data.success)throw Error(data.message||'Could not load quotation');
  return data;
}

export function QuoteDraft({base,lead,items}){
  const [selection,select]=useState({}), [rates,setRates]=useState({}), [advance,setAdvance]=useState('50');
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const available=items.map(item=>({...item,choices:(item.rfqs||[]).filter(q=>
    ['QUOTED','ACCEPTED'].includes(q.status)&&(!item.assignedVendorId||item.assignedVendorId===q.vendorId))}))
    .filter(i=>i.choices.length);
  if(!lead||!available.length)return null;
  const selected=available.map(i=>({i,q:i.choices.find(q=>q.id===selection[i.id])})).filter(row=>row.q);
  const qty=i=>Number(i.quantity??i.numberOfWorkers??1);
  const lineItem=selected.map(({i})=>({item:i.materialName||i.laborType,qty:qty(i),
    unit:i.unit||('workers · '+i.durationDays+' days'),rate:Number(rates[i.id]||0)}));
  const sum=rows=>rows.reduce((n,l)=>n+Math.round(l.rate*l.qty*100),0)/100;
  const sale=sum(lineItem),cost=selected.reduce((n,{q})=>n+Math.round(q.quotedPrice*100),0)/100;
  const deposit=Math.round(sale*Number(advance))/100;
  async function send(e){
    e.preventDefault();setBusy(true);setNotice('');
    try{
      const requestId=lead.originalRequestId||lead.id;
      const body={requestId,rfqIds:selected.map(({q})=>q.id),grandtotal:sale};
      const checked=await api(base,'/cost-preview',body);
      if(checked.costPaise!==Math.round(cost*100))throw Error('Rates changed. Refresh the BOQ.');
      const materialCost=sum(lineItem.filter((_,index)=>selected[index].i.materialName));
      await api(base,'/drafts',{...body,lineItem,materialCost,laborCost:Math.round((sale-materialCost)*100)/100,
        subtotal:sale,totalCost:sale,taxRate:0,taxGST:0,advanceAmount:deposit,advancePercentage:Number(advance),
        expectedCosts:checked.lines});
      setNotice('Draft sent for admin review.');select({});setRates({});
    }catch(error){setNotice(error.message)}finally{setBusy(false)}
  }
  return <details className="bg-white border border-blue-200 rounded-2xl p-4 text-sm text-slate-800">
    <summary className="font-semibold cursor-pointer text-blue-700">Prepare customer quotation · {available.length} priced items</summary>
    <form onSubmit={send} className="space-y-3 mt-4">
      <p className="text-xs text-slate-500">Select one vendor per included item. Enter the customer unit rate for the full scope. No additional tax will be added.</p>
      {available.map(i=><div key={i.id} className="border-b pb-3 space-y-2">
        <label>{i.materialName||i.laborType} · {qty(i)} {i.unit||'workers'} {i.durationDays?'for '+i.durationDays+' days':''}
          <select className={field} value={selection[i.id]||''} onChange={e=>{select({...selection,[i.id]:e.target.value});setNotice('')}}>
            <option value="">Exclude from quote</option>
            {i.choices.map(q=><option key={q.id} value={q.id}>{q.vendor?.businessName||q.vendor?.name||q.rfqNumber} · {money(q.quotedPrice)}</option>)}
          </select></label>
        {selection[i.id]&&<label>Customer rate per {i.unit||'worker'} (₹)
          <input className={field} type="number" step=".01" min=".01" required value={rates[i.id]||''} onChange={e=>setRates({...rates,[i.id]:e.target.value})}/></label>}
      </div>)}
      <label>Advance (%)<input className={field} type="number" min="1" max="100" step=".01" value={advance} required onChange={e=>setAdvance(e.target.value)}/></label>
      <div className="rounded-xl p-3 bg-slate-50 space-y-1">{[['Vendor cost',cost],['Customer total',sale],['Gross difference',sale-cost],['Advance',deposit]].map(([label,n])=>
        <div className="flex justify-between" key={label}><span>{label}</span><strong>{money(n)}</strong></div>)}</div>
      <button className={btn} disabled={busy||!selected.length||!deposit}>{busy?'Saving…':'Send for admin review'}</button>
      <p role="status">{notice}</p>
    </form>
  </details>;
}

export function DraftInbox({base,refresh}){
  const [rows,setRows]=useState([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  async function load(){
    try{setRows((await api(base,'/drafts/pending')).data)}
    catch(e){setNotice(e.message)}
  }
  useEffect(()=>{load()},[base]);
  async function issue(row){
    if(!window.confirm('Send '+money(row.terms.grandtotal)+' to '+row.customer+' for '+row.requestNumber+'?'))return;
    setBusy(true);
    try{
      await api(base,'',{draftId:row.id});setNotice('Quotation issued.');await load();refresh?.();
    }catch(e){setNotice(e.message)}finally{setBusy(false)}
  }
  return <section className="bg-white border rounded-xl p-4 space-y-3 text-sm">
    <div className="flex justify-between"><strong>Purchaser drafts ({rows.length})</strong><button className="text-blue-700" onClick={load}>Refresh</button></div>
    {rows.map(row=><details key={row.id} className="border-t py-2">
      <summary className="cursor-pointer">{row.customer} · {row.requestNumber} · {money(row.terms.grandtotal)}</summary>
      <p className="mt-2 text-slate-500">Private vendor cost {money(row.lines.reduce((n,l)=>n+l.amountPaise,0)/100)} · Advance {money(row.terms.advanceAmount)}</p>
      {row.terms.lineItem.map((l,i)=><div className="py-2" key={i}>{l.item||l.description} · {l.qty} {l.unit} × {money(l.rate)}</div>)}
      <button className={btn} disabled={busy} onClick={()=>issue(row)}>Approve and send to customer</button>
    </details>)}
    <p role="status">{notice}</p>
  </section>;
}
