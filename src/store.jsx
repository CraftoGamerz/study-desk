import {corrected} from './lessons.mjs';
import React,{useEffect,useRef,useState} from 'react';
export function useLocalStore(){
 const [catalog,setCatalog]=useState(null),[sources,setSources]=useState([]),[state,setState]=useState(null),[error,setError]=useState(''),[saving,setSaving]=useState('Loading');
 const syncVersion=useRef(-1);
 const rev=useRef(0),pending=useRef(null),busy=useRef(false),halt=useRef(false),timer=useRef(null);
 useEffect(()=>{Promise.all([fetch('/api/catalog').then(check),fetch('/api/state').then(check),fetch('/api/sources').then(check)]).then(([c,s,f])=>{setCatalog(corrected(c));setSources(f.sources);setState(s);rev.current=s.revision;setSaving('Saved locally');}).catch(e=>setError(e.message));},[]);
 useEffect(()=>{const timer=setInterval(async()=>{if(busy.current||pending.current||halt.current)return;try{const sync=await fetch('/api/sync').then(check);if(sync.busy)return;const remote=await fetch('/api/state').then(check);if(busy.current||pending.current||halt.current)return;if(remote.revision!==rev.current){rev.current=remote.revision;setState(remote);}if(sync.version!==syncVersion.current){syncVersion.current=sync.version;await refresh();}}catch{}},5000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{const fn=()=>refresh().catch(()=>{});window.addEventListener("study-catalog-refresh",fn);return()=>window.removeEventListener("study-catalog-refresh",fn);},[]);
 async function refresh(){const [c,f]=await Promise.all([fetch('/api/catalog').then(check),fetch('/api/sources').then(check)]);setCatalog(corrected(c));setSources(f.sources);}
 async function flush(){
  if(busy.current||halt.current||!pending.current)return;
  const data=pending.current;pending.current=null;busy.current=true;setSaving('Saving…');
  try{
   const res=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:rev.current,state:data})});
   const result=await check(res);rev.current=result.revision;setSaving('Saved locally');
  }catch(e){pending.current=pending.current||data;halt.current=true;setSaving('Not saved — '+e.message);}
  finally{busy.current=false;if(pending.current&&!halt.current)flush();}
 }
 function update(change){setSaving(halt.current?saving:'Saving…');setState(previous=>{const next=typeof change==='function'?change(previous):change;pending.current=next;clearTimeout(timer.current);timer.current=setTimeout(flush,400);return next;});}
 useEffect(()=>{const fn=e=>{if(pending.current||busy.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn);},[]);
 return {catalog,state,sources,refresh,update,error,saving};
}
async function check(r){const body=await r.json();if(!r.ok)throw new Error(body.error||'Could not load local data');return body;}
export function useRoute(){
 const get=()=>new URLSearchParams(location.hash.slice(1));
 const [route,setRoute]=useState(get);
 useEffect(()=>{let key=location.hash,frame=0,forceTop=false;history.scrollRestoration='manual';const save=()=>{try{sessionStorage.setItem('study-scroll:'+key,String(window.scrollY));}catch{}};const fn=()=>{const before=new URLSearchParams(key.slice(1)),after=get(),closing=before.get('row')&&!after.get('row')&&before.get('book')===after.get('book')&&before.get('sheet')===after.get('sheet');key=location.hash;setRoute(after);cancelAnimationFrame(frame);if(after.get('watch')||after.get('row')||closing||(after.get('view')==='library'&&after.get('book')))return;let target=0;if(!forceTop){try{target=Number(sessionStorage.getItem('study-scroll:'+key))||0;}catch{}}forceTop=false;let tries=0;const restore=()=>{if(++tries<60&&document.documentElement.scrollHeight-innerHeight<target){frame=requestAnimationFrame(restore);return;}window.scrollTo({top:target,behavior:'instant'});};frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(restore);});};const homeTop=()=>{forceTop=true;try{sessionStorage.setItem('study-scroll:#view=overview','0');}catch{}if(location.hash==='#view=overview')fn();else location.hash='view=overview';};window.addEventListener('study-home-top',homeTop);window.addEventListener('scroll',save,{passive:true});window.addEventListener('hashchange',fn);return()=>{cancelAnimationFrame(frame);window.removeEventListener('study-home-top',homeTop);window.removeEventListener('scroll',save);window.removeEventListener('hashchange',fn);};},[]);
 const go=(view,params={})=>{const q=new URLSearchParams({view,...params});location.hash=q.toString();};
 return [route,go];
}
export function downloadJson(state,sources=[]){const blob=new Blob([JSON.stringify({...state,sourceConnections:sources},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='study-desk-progress-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
