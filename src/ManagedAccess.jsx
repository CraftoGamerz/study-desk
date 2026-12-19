import React,{useEffect,useRef,useState} from 'react';
import {Shield,RefreshCw,Download,LogOut} from 'lucide-react';
import {download} from './BackupSettings.jsx';
import {pack} from './portableBackup.mjs';
import {signOut} from './Profile.jsx';
import {readDevice} from './devicePreferences.mjs';

export function useManagedAccess(){
 const [status,set]=useState(null),[busy,wait]=useState(false);
 const running=useRef(false);
 async function check(){
  if(running.current)return;
  running.current=true;wait(true);
  try{
   const res=await fetch('/api/class-access',{method:'POST'});
   if(!res.ok)throw Error();
   const data=await res.json();
   set({...data,holds:data.holds.filter(h=>!h.until||h.until>Date.now())});
  }catch{set(old=>({...old,offline:true,holds:old?.holds||[]}))}
  finally{running.current=false;wait(false)}
 }
 useEffect(()=>{
  check();
  const visible=()=>{if(!document.hidden)check()};
  const poll=setInterval(visible,45000);
  window.addEventListener('focus',visible);window.addEventListener('online',visible);
  document.addEventListener('visibilitychange',visible);
  return ()=>{clearInterval(poll);window.removeEventListener('online',visible);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible)};
 },[]);
 const end=Math.min(...(status?.holds||[]).map(h=>h.until||Infinity));
 useEffect(()=>{
  if(!Number.isFinite(end))return;
  const timer=setTimeout(()=>{set(old=>({...old,holds:old.holds.filter(h=>!h.until||h.until>Date.now())}));check()},Math.max(0,end-Date.now())+100);
  return ()=>clearTimeout(timer);
 },[end]);
 return {status,busy,check};
}

export function AccessScreen({access,state,catalog,saving}){
 const {status,busy,check}=access;
 const suspended=status.holds.some(h=>h.target!=='class');
 return <main className="startup"><section className="panel" style={{maxWidth:520,margin:'10vh auto',overflowWrap:'anywhere'}}>
  <Shield size={28}/>
  <p className="eyebrow">Study Desk · Managed Edition</p>
  <h1>{suspended?'Profile suspended':'Maintenance in progress'}</h1>
  {status.holds.map(h=><div key={h.target}>
   <p>{h.reason||(h.target==='class'?'The class administrator is updating Study Desk.':'Contact your class administrator to restore access.')}</p>
   <strong>{h.until?'Scheduled return · '+new Date(h.until).toLocaleString():'Until restored by the administrator'}</strong>
  </div>)}
  <p className="muted">Your local work is preserved. Profile {status.id?.slice(0,10)}</p>
  {status.offline&&<p role="status">Offline · Showing the last saved access status.</p>}
  <div className="toolbar">
   <button className="button" disabled={busy} onClick={check}><RefreshCw size={16}/> Check again</button>
   <button className="button" onClick={()=>download(pack({...state,preferences:{...state.preferences,device:readDevice()}},catalog))}><Download size={16}/> Export JSON</button>
   <button className="button" disabled={saving!=='Saved locally'} onClick={signOut}><LogOut size={16}/> Sign out</button>
  </div>
 </section></main>
}
