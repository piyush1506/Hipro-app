import React, { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import './vendorMobile.css';

export function useVendorMobile({tab, section, navigate, setSection, overlay, close, refresh, adventure, id}) {
  const [busy,setBusy] = useState(false);
  const [pull,setPull] = useState(0);
  const [ready,setReady] = useState(false);
  const gesture = useRef(null);
  const syncing = useRef(false);
  const restoring = useRef(false);
  const current = useRef();
  const tabs = adventure ? ['dashboard','adventure','experiences','profile'] : ['dashboard','requests','builder','profile'];
  const page = tab === 'profile' && section === 'documents' ? 'documents' : tab;
  const reload = async () => {
    if (syncing.current || !navigator.onLine) return;
    syncing.current=true;
    setBusy(true);
    try { await refresh(); }
    finally { syncing.current=false; setBusy(false); }
  };
  current.current={overlay,close,navigate,reload,page};
  useEffect(()=>{
    if (!id) return;
    const visit = target => {
      if (['requests','assigned','rfqs','payments'].includes(target)) {
        current.current.navigate(target);
        current.current.reload();
      }
    };
    const message = e => { if(e.data?.type==='vendor-open') visit(e.data.tab); };
    const online = () => current.current.reload();
    const back = e => {
      if (e.state?.hiproVendor !== id) return;
      restoring.current=true;
      if (current.current.overlay) current.current.close();
      current.current.navigate(e.state.page || 'dashboard');
    };
    const initial = new URL(location.href);
    const target = initial.searchParams.get('work');
    if(target) initial.searchParams.delete('work');
    history.replaceState({hiproVendor:id, page:'dashboard'},'',initial);
    visit(target);
    window.addEventListener('popstate',back);
    window.addEventListener('online',online);
    navigator.serviceWorker?.addEventListener('message',message);
    return ()=>{
      window.removeEventListener('popstate',back);
      window.removeEventListener('online',online);
      navigator.serviceWorker?.removeEventListener('message',message);
    };
  },[id]);
  useEffect(()=>{
    if (!id) return;
    const prev=history.state;
    if(restoring.current) { restoring.current=false; }
    else if(prev?.hiproVendor===id) {
      if(prev.overlay && !overlay && prev.page===page) history.back();
      else if(prev.page!==page || Boolean(prev.overlay)!==Boolean(overlay)){
        const action=prev.overlay?'replaceState':'pushState';
        history[action]({hiproVendor:id,page,overlay:Boolean(overlay)},'');
      }
    }
  },[page,!!overlay,id]);
  useEffect(()=>{window.scrollTo(0,0);},[page]);
  useEffect(()=>{
    if (!overlay) return;
    const old=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const escape=e=>{if(e.key==='Escape') current.current.close();};
    window.addEventListener('keydown',escape);
    return ()=>{document.body.style.overflow=old;window.removeEventListener('keydown',escape);};
  },[!!overlay]);
  useEffect(()=>{
    const old=document.documentElement.style.overscrollBehaviorY;
    document.documentElement.style.overscrollBehaviorY='contain';
    return ()=>{document.documentElement.style.overscrollBehaviorY=old;};
  },[]);
  function start(e){
    gesture.current=null;
    if(overlay || e.touches.length!==1 || innerWidth>=768 || e.target.closest('button,a,input,textarea,select,[contenteditable],.overflow-x-auto,.overflow-y-auto')) return;
    const p=e.touches[0];
    if(p.clientX<24 || p.clientX>innerWidth-24) return;
    gesture.current={x:p.clientX,y:p.clientY,top:window.scrollY<=1};
  }
  function move(e){
    const g=gesture.current;
    if(!g)return;
    if(e.touches.length!==1){cancel();return;}
    const dy=e.touches[0].clientY-g.y;
    if(g.top && dy>0 && dy>Math.abs(e.touches[0].clientX-g.x)*2) setPull(Math.min(76,dy/2));
  }
  function cancel(){gesture.current=null;setPull(0);}
  function end(e){
    const g=gesture.current;cancel();
    if(!g)return;
    const dx=e.changedTouches[0].clientX-g.x,dy=e.changedTouches[0].clientY-g.y;
    if(g.top && dy>112 && dy>Math.abs(dx)*2) reload();
    else if(Math.abs(dx)>82 && Math.abs(dx)>Math.abs(dy)*2){
      const i=tabs.indexOf(tab);
      if(i>=0 && tabs[i-Math.sign(dx)]) navigate(tabs[i-Math.sign(dx)]);
    }
  }
  return {busy,pull,reload,page,ready,setReady,handlers:{onTouchStart:start,onTouchMove:move,onTouchEnd:end,onTouchCancel:cancel}};
}

export function LoadingRows(){
  return <div className="ios-loading" role="status" aria-label="Loading">{[1,2,3].map(i=><div key={i}><i/><span/></div>)}</div>;
}

export function PushSwitch({api,t,vendorId}){
  const [enabled,setEnabled]=useState(false);
  const [working,setWorking]=useState(false);
  const [hint,setHint]=useState('');
  const key='hipro-push-owner';
  useEffect(()=>{setEnabled(localStorage.getItem(key)===vendorId && window.Notification?.permission==='granted');},[vendorId]);
  const toggle=async()=>{
    setWorking(true);
    setHint('');
    try{
      if(!window.PushManager || !navigator.serviceWorker || !window.Notification)
        throw Error(t('Install the app on your Home Screen and open it over HTTPS.','ऐप को होम स्क्रीन पर जोड़ें और HTTPS पर खोलें।'));
      if(!enabled && await Notification.requestPermission()!=='granted')
        throw Error(t('Allow notifications in device settings.','डिवाइस सेटिंग में सूचनाएँ चालू करें।'));
      const reg=await navigator.serviceWorker.getRegistration();
      if(!reg?.active) throw Error(t('Reopen the installed app and try again.','ऐप फिर से खोलें और कोशिश करें।'));
      const url=api+'/api/v1/vendors/push';
      const headers={Authorization:'Bearer '+(localStorage.getItem('hipro_auth_token')||localStorage.getItem('vendor_token')),'Content-Type':'application/json'};
      let sub=await reg.pushManager.getSubscription();
      if(enabled){
        if(sub){
          const result=await fetch(url,{method:'DELETE',headers,body:JSON.stringify({endpoint:sub.endpoint})});
          if(!result.ok) throw Error();
          await sub.unsubscribe();
        }
        localStorage.removeItem(key);
      }else{
        const config=await fetch(url,{headers,cache:'no-store'});
        if(!config.ok)throw Error(t('Alerts are not configured on this server.','सर्वर पर सूचनाएँ सेट नहीं हैं।'));
        const {publicKey}=await config.json();
        sub ||= await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
        const response=await fetch(url,{method:'POST',headers,body:JSON.stringify(sub)});
        if(!response.ok)throw Error();
        localStorage.setItem(key,vendorId);
      }
      setEnabled(!enabled);
    }catch(err){setHint(err.message || t('Unable to change alerts. Try again.','सूचनाएँ बदल नहीं सकीं। फिर कोशिश करें।'));}
    finally{setWorking(false);}
  };
  return <div className="ios-push"><button type="button" role="switch" aria-checked={enabled} onClick={toggle} disabled={working}>
    <Bell size={19}/>{t('Work notifications','काम की सूचनाएँ')}<i/></button>
    {hint && <p role="status">{hint}</p>}</div>;
}
