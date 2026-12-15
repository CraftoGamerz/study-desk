import React,{useEffect,useState} from 'react';
import {createClient} from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let client,bucket;
export function linkProfile(id){
 async function session(op,key,value){
  const response=await fetch('/api/cloud-session',{method:'POST',body:JSON.stringify({op,key,value})});
  if(!response.ok)throw Error('Local profile unavailable');
  return (await response.json()).value;
 }
 const storage={getItem:k=>session('get',k),setItem:(k,v)=>session('set',k,v),removeItem:k=>session('remove',k)};
 client=url&&key?createClient(url,key,{auth:{storage,storageKey:'desk-'+id,detectSessionInUrl:false}}):null;
 bucket=client?.storage.from('desk-private');
}

const unwrap=({data,error})=>{if(error)throw error;return data};
const noticeKey=()=> 'deskNotify-'+window.deskName;
const repo='CraftoGamerz/study-desk';
export function Notices(){
 const [commit,set]=useState('');
 useEffect(()=>{

  async function check(){
   if(localStorage[noticeKey()]!=='yes'){set('');return}
   try{
    const r=await fetch('https://api.github.com/repos/'+repo+'/commits/main',{credentials:'omit',referrerPolicy:'no-referrer'});
    if(!r.ok)return;
    const {sha}=await r.json();
    if(!/^[a-f0-9]{40}$/.test(sha))return;
    if(!localStorage[noticeKey()+"-seen"])localStorage[noticeKey()+"-seen"]=sha;
    if(localStorage[noticeKey()]==='yes')set(sha!==localStorage[noticeKey()+"-seen"]?sha:'');
   }catch{}
  }
  check();const timer=setInterval(check,900000);window.addEventListener('desk-check',check);
  return ()=>{clearInterval(timer);window.removeEventListener('desk-check',check)};
 },[]);
 return commit?<aside role="status" className="panel" style={{position:'fixed',bottom:24,right:24,zIndex:1000}}>
 <a href={'https://github.com/'+repo+'/commit/'+commit} target="_blank" rel="noreferrer">Study Desk update · View changes ↗</a>
 <button aria-label="Dismiss update" onClick={()=>{localStorage[noticeKey()+"-seen"]=commit;set('')}}>×</button></aside>:null;
}
export default function Sharing(){
 const [user,setUser]=useState(),[sem,choose]=useState('4'),[recipient,type]=useState(''),[files,list]=useState([]),[grants,show]=useState([]),[busy,wait]=useState(false),[message,say]=useState('');
 useEffect(()=>{
  if(!client)return;
  const {data}=client.auth.onAuthStateChange((_,s)=>{setUser(s?.user);if(!s){list([]);show([])}});
  return ()=>data.subscription.unsubscribe();
 },[]);
 async function run(fn){
  wait(true);say('');
  try{say(await fn()||'')}catch(e){say(e.message)}finally{wait(false)}
 }
 async function refresh(){
  const rows=unwrap(await client.from('desk_grants').select('*').eq('semester',Number(sem)));
  const result=[];
  for(const owner of new Set([user.id,...rows.map(g=>g.owner)])){
   for(let offset=0;;offset+=100){
    const items=unwrap(await bucket.list(owner+'/'+sem,{limit:100,offset}));
    for(const f of items)if(f.id)result.push({...f,owner,path:owner+'/'+sem+'/'+f.name});
    if(items.length<100)break;
   }
  }
  show(rows.filter(g=>g.owner===user.id));list(result);
 }
 useEffect(()=>{list([]);show([]);if(user)run(refresh)},[sem,user?.id]);
 async function save(f){
  const blob=unwrap(await bucket.download(f.path));
  const res=await fetch('/api/shared-copy?'+new URLSearchParams({semester:sem,owner:f.owner,name:f.name}),{method:'POST',body:blob});
  if(!res.ok)throw Error((await res.json()).error);
  window.dispatchEvent(new Event('study-catalog-refresh'));return 'Added to '+('Semester '+sem);
 }
 return <section className="panel"><h2>Sharing & updates</h2>
 <label><input type="checkbox" defaultChecked={localStorage[noticeKey()]==='yes'} onChange={e=>{localStorage[noticeKey()]=e.target.checked?'yes':'no';window.dispatchEvent(new Event('desk-check'))}}/> Notify me of new GitHub commits</label>
 <hr/><fieldset disabled={busy} style={{border:0,padding:0,minWidth:0,display:'grid',gap:12}}>
 {!client?<p>Cloud sharing is unconfigured. Local folders are available.</p>:!user?<button className="button secondary" onClick={()=>run(async()=>{unwrap(await client.auth.signInAnonymously())})}>Connect private cloud ID</button>:<>
 <div>Cloud ID · {user.id.slice(0,8)} <button className="text-button" onClick={()=>run(async()=>{if(confirm('Disconnect permanently? This anonymous cloud ID cannot be recovered.'))unwrap(await client.auth.signOut({scope:'local'}))})}>Disconnect</button></div>
 <button className="button secondary" onClick={()=>run(async()=>{await navigator.clipboard.writeText(user.id);return 'Account ID copied'})}>Copy my account ID</button>
 <select aria-label="Shared semester" value={sem} onChange={e=>choose(e.target.value)}>{[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>Semester {n}</option>)}</select>
 <label>Share this semester with<input placeholder="Recipient account ID" value={recipient} onChange={e=>type(e.target.value.trim())}/></label>
 <button className="button secondary" disabled={!recipient} onClick={()=>run(async()=>{unwrap(await client.from('desk_grants').insert({recipient,semester:Number(sem)}));type('');await refresh()})}>Grant read access</button>
 {grants.map(g=><div key={g.recipient} style={{overflowWrap:'anywhere'}}>{g.recipient} <button onClick={()=>run(async()=>{unwrap(await client.from('desk_grants').delete().match(g));await refresh()})}>Revoke</button></div>)}
 <small>Access covers current and future files. Downloaded copies remain local after revocation. Back up this profile. An anonymous ID cannot be recovered if the profile is lost.</small>
 <label>Publish clean workbook templates or PDFs<input type="file" multiple accept=".xlsx,.pdf" onChange={e=>{
  const batch=[...e.target.files];e.target.value='';
  if(batch.length&&confirm('Publish '+batch.length+' files to Semester '+sem+'? Check that personal progress and notes have been removed.'))run(async()=>{
   try{for(const f of batch)unwrap(await bucket.upload(user.id+'/'+sem+'/'+f.name,f,{contentType:/\.pdf$/i.test(f.name)?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))}
   finally{await refresh()}
  })
 }}/></label>
 <button className="button secondary" onClick={()=>run(refresh)}>Refresh shared files</button>
 {!files.length&&!busy&&<small>No files listed.</small>}
 {files.map(f=><div key={f.path} style={{overflowWrap:'anywhere'}}>{f.name} · {f.owner===user.id?'Mine':f.owner.slice(0,8)} <button className="text-button" onClick={()=>run(()=>save(f))}>Sync local copy</button> {f.owner===user.id&&<button className="text-button" onClick={()=>{if(confirm('Remove '+f.name+' from the cloud?'))run(async()=>{unwrap(await bucket.remove([f.path]));await refresh()})}}>Remove</button>}</div>)}
 </>}</fieldset><p role="status">{busy?'Connecting…':message}</p></section>
}
