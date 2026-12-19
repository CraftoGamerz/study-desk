import {readDevice,applyDevice} from './devicePreferences.mjs';
import {corrected} from './lessons.mjs';
import React,{useEffect,useRef,useState} from 'react';
export function useLocalStore(){
 const [catalog,setCatalog]=useState(null),[sources,setSources]=useState([]),[state,setState]=useState(null),[error,setError]=useState(''),[saving,setSaving]=useState('Loading');
 const syncVersion=useRef(-1),refreshId=useRef(0),retry=useRef(0);
 const rev=useRef(0),pending=useRef(null),busy=useRef(false),halt=useRef(false),timer=useRef(null);
 useEffect(()=>{Promise.all([fetch('/api/catalog').then(check),fetch('/api/state').then(check),fetch('/api/sources').then(check)]).then(([c,s,f])=>{setCatalog(corrected(c));setSources(f.sources);
 if(s.preferences.device)applyDevice(s.preferences);
 else{
  s.preferences={...s.preferences,device:readDevice(),theme:['dark','light'].includes(localStorage['study-theme'])?localStorage['study-theme']:s.preferences.theme};
 }
 setState(s);rev.current=s.revision;setSaving('Saved locally');}).catch(e=>setError(e.message));},[]);
 useEffect(()=>{
  let polling=false;
  async function poll(){
   if(document.hidden||polling||busy.current||pending.current||halt.current)return;
   polling=true;
   try{
    const sync=await fetch('/api/sync').then(check);
    window.dispatchEvent(new CustomEvent('desk-sync-status',{detail:sync}));
    if(sync.busy)return;
    if(sync.revision!==rev.current){
     const remote=await fetch('/api/state').then(check);
     if(busy.current||pending.current||halt.current||remote.revision<=rev.current)return;
     rev.current=remote.revision;
     applyDevice(remote.preferences);
     setState(remote);
    }
    const catalogVersion=sync.version+':'+sync.classVersion;
    if(catalogVersion!==syncVersion.current){
     await refresh();
     syncVersion.current=catalogVersion;
    }
   }catch{}finally{polling=false}
  }
  const timer=setInterval(poll,5000);
  document.addEventListener('visibilitychange',poll);
  return ()=>{
   clearInterval(timer);
   document.removeEventListener('visibilitychange',poll);
  };
 },[]);
 useEffect(()=>{
  const changed=()=>update(s=>({...s,preferences:{...s.preferences,device:readDevice()}}));
  window.addEventListener('desk-device',changed);
  return ()=>window.removeEventListener('desk-device',changed);
 },[]);
 async function restore(data){
  if(busy.current||pending.current||halt.current)throw Error('Wait for pending saves or reload before restoring.');
  busy.current=true;
  setSaving('Restoring…');
  try{
   const result=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({state:data,expectedRevision:rev.current,restore:true,priorPreferences:state.preferences})}).then(check);
   rev.current=result.revision;
   pending.current=null;
   clearTimeout(timer.current);
   setState(data);
   applyDevice(data.preferences);
   setSaving('Saved locally');
  }catch(error){
   setSaving('Restore interrupted');
   throw error;
  }finally{busy.current=false}
 }
 useEffect(()=>{const fn=()=>refresh().catch(()=>{});window.addEventListener("study-catalog-refresh",fn);return()=>window.removeEventListener("study-catalog-refresh",fn);},[]);
 async function refresh(){const seq=++refreshId.current;const [c,f]=await Promise.all([fetch('/api/catalog').then(check),fetch('/api/sources').then(check)]);if(seq===refreshId.current){setCatalog(corrected(c));setSources(f.sources);}}
 async function flush(){
  if(busy.current||halt.current||!pending.current)return;
  const data=pending.current;pending.current=null;busy.current=true;setSaving('Saving…');
  try{
   const res=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:rev.current,state:data})});
   if(res.status>=500||res.status===429)throw new TypeError('Server temporarily unavailable');
   const result=await check(res);rev.current=result.revision;retry.current=0;setSaving('Saved locally');
   window.dispatchEvent(new Event('desk-saved'));
  }catch(e){
   pending.current=pending.current||data;
   if(e instanceof TypeError){
    const seconds=Math.min(30,2**Math.min(5,++retry.current));
    setSaving('Not saved — retrying in '+seconds+'s');
    clearTimeout(timer.current);
    timer.current=setTimeout(flush,seconds*1000);
   }else{halt.current=true;setSaving('Not saved — '+e.message)}
  }
  finally{busy.current=false;if(pending.current&&!halt.current&&!retry.current)flush();}
 }
 function update(change){setSaving(halt.current?saving:'Saving…');setState(previous=>{const next=typeof change==='function'?change(previous):change;pending.current=next;clearTimeout(timer.current);timer.current=setTimeout(flush,400);return next;});}
 useEffect(()=>{
  const resume=()=>{if(pending.current&&!busy.current&&!halt.current){clearTimeout(timer.current);flush()}};
  const hide=()=>{if(document.hidden)resume()};
  window.addEventListener('online',resume);
  document.addEventListener('visibilitychange',hide);
  return ()=>{window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',hide);clearTimeout(timer.current)};
 },[]);
 useEffect(()=>{const fn=e=>{if(pending.current||busy.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn);},[]);
 return {catalog,state,sources,refresh,update,error,saving,restore};
}
async function check(r){const body=await r.json();if(!r.ok)throw new Error(body.error||'Could not load local data');return body;}
export function useRoute(){
 const get=()=>new URLSearchParams(location.hash.slice(1));
 const [route,setRoute]=useState(get);
 useEffect(()=>{let key=location.hash,frame=0,forceTop=false;history.scrollRestoration='manual';const save=()=>{try{sessionStorage.setItem('study-scroll:'+key,String(window.scrollY));}catch{}};const fn=()=>{const before=new URLSearchParams(key.slice(1)),after=get(),closing=before.get('row')&&!after.get('row')&&before.get('book')===after.get('book')&&before.get('sheet')===after.get('sheet');key=location.hash;setRoute(after);cancelAnimationFrame(frame);if(after.get('watch')||after.get('row')||closing||(after.get('view')==='library'&&after.get('book')))return;let target=0;if(!forceTop){try{target=Number(sessionStorage.getItem('study-scroll:'+key))||0;}catch{}}forceTop=false;let tries=0;const restore=()=>{if(++tries<60&&document.documentElement.scrollHeight-innerHeight<target){frame=requestAnimationFrame(restore);return;}window.scrollTo({top:target,behavior:'instant'});};frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(restore);});};const homeTop=()=>{forceTop=true;try{sessionStorage.setItem('study-scroll:#view=overview','0');}catch{}if(location.hash==='#view=overview')fn();else location.hash='view=overview';};window.addEventListener('study-home-top',homeTop);window.addEventListener('scroll',save,{passive:true});window.addEventListener('hashchange',fn);return()=>{cancelAnimationFrame(frame);window.removeEventListener('study-home-top',homeTop);window.removeEventListener('scroll',save);window.removeEventListener('hashchange',fn);};},[]);
 const go=(view,params={})=>{const q=new URLSearchParams({view,...params});location.hash=q.toString();};
 return [route,go];
}
