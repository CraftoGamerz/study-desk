import React,{useEffect,useState,useRef} from 'react';
import {Download,Upload,History,RefreshCw} from 'lucide-react';
import {pack,unpack,combine} from './portableBackup.mjs';
import {readDevice} from './devicePreferences.mjs';

export function download(backup){
 const blob=new Blob([JSON.stringify(backup)],{type:'application/json'});
 const link=document.createElement('a');
 link.href=URL.createObjectURL(blob);
 link.download='Study-Desk-'+backup.createdAt.slice(0,19).replaceAll(':','-')+'.json';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}

async function snapshots(name=''){
 const response=await fetch('/api/backups'+(name?'/'+encodeURIComponent(name):''));
 if(!response.ok)throw Error('Could not read this backup. Refresh the list and try again.');
 return response.json();
}

function Summary({state}){
 const tasks=Object.values(state.progress);
 const stats=[
  ['Done',tasks.filter(t=>t.status==='done').length],
  ['Revised',tasks.filter(t=>t.revisedAt).length],
  ['Videos',Object.keys(state.videoStudy.videos).length],
  ['Pages',Object.keys(state.pages).length]
 ];
 return <dl className="backup-totals">{stats.map(([title,n])=>
  <div key={title}><dt>{title}</dt><dd>{n}</dd></div>)}</dl>;
}

export default function BackupSettings({state,catalog,restore}){
 const file=useRef(null);
 const [list,setList]=useState([]);
 const previewBox=useRef(null);
 const [candidate,setCandidate]=useState(null);
 const [mode,setMode]=useState('merge');
 const [settings,setSettings]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message]=useState(()=>sessionStorage.getItem('desk-restored'));
 useEffect(()=>{sessionStorage.removeItem('desk-restored')},[]);
 async function run(job){
  setBusy(true);
  setError('');
  try{await job()}catch(e){setError(e.message)}
  finally{setBusy(false)}
 }
 useEffect(()=>{
  if(candidate)previewBox.current?.scrollIntoView({block:'nearest',behavior:'instant'});
 },[candidate]);
 const refresh=()=>run(async()=>setList(await snapshots()));
 useEffect(()=>{
  refresh();
  const changed=()=>snapshots().then(setList).catch(()=>{});
  window.addEventListener('desk-saved',changed);
  return ()=>window.removeEventListener('desk-saved',changed);
 },[]);
 function preview(source,label){
  const parsed=unpack(source,catalog);
  if(!parsed.data.preferences.device)parsed.data.preferences.device=readDevice();
  setCandidate({...parsed,label});
  setMode('merge');
  setSettings(true);
 }
 function selectFile(event){
  const selected=event.target.files[0];
  event.target.value='';
  if(!selected)return;
  setCandidate(null);
  run(async()=>{
   if(selected.size>32*1024*1024)throw Error('Choose a JSON file under 32 MB.');
   const raw=await selected.text();
   let source;
   try{source=JSON.parse(raw)}catch{throw Error('This file contains invalid JSON.')}
   preview(source,selected.name);
  });
 }
 async function apply(){
  const next=combine(state,candidate.data,mode,mode==='settings'||settings);
  await restore(next);
  sessionStorage.setItem('desk-restored','Backup restored.');
  location.reload();
 }
 return <section className="panel backup-settings">
  <h2>Backup & restore</h2>
  <Summary state={state}/>
  <p className="small muted">Transfer progress, notes, reading history, plans and preferences. Connect the same workbooks and PDFs on the new account first. Files and sign-in details stay on this device.</p>
  <div className="button-row">
   <button className="button primary" onClick={()=>download(pack({...state,preferences:{...state.preferences,device:readDevice()}},catalog))}><Download size={16}/>Export JSON</button>
   <button className="button" disabled={busy} onClick={()=>file.current.click()}><Upload size={16}/>Import JSON</button>
   <input type="file" hidden ref={file} accept=".json,application/json" onChange={selectFile}/>
  </div>
  {message&&!candidate&&<p role="status">{message}</p>}
  {candidate&&<div className="backup-preview" ref={previewBox}>
   <strong>{candidate.label}</strong>
   <Summary state={candidate.data}/>
   <small>{candidate.data.annotations.length} annotations · {candidate.data.sessions.length} sessions · {candidate.data.plans.length} plans · {candidate.data.assignments.length} assignments · {candidate.data.coursework.routines.length} routines · {Object.keys(candidate.data.coursework.marks).length} coursework marks</small>
   {(candidate.missing>0||candidate.missingPdfs>0)&&<p role="status">{candidate.missing} task records and {candidate.missingPdfs} documents have no matching source. These records retain their original IDs.</p>}
   {!candidate.modern&&<small>Legacy backup · matches original IDs only</small>}
   <label>Restore mode<select value={mode} onChange={e=>setMode(e.target.value)}>
    <option value="merge">Merge progress</option>
    <option value="replace">Replace progress</option>
    <option value="settings">Preferences only</option>
   </select></label>
   {mode!=='settings'&&<label><input type="checkbox" checked={settings} onChange={e=>setSettings(e.target.checked)}/>Include preferences</label>}
   <p className="small">{mode==='merge'?'Keeps existing completions and revisions. Imported notes and plans take priority on conflicts.':mode==='replace'?'Replaces this account’s study records.':'Applies the saved appearance, playback and study preferences.'} A restore point will be saved first. Files and sign-in details stay on this device.</p>
   <div className="button-row">
    <button className="button primary" disabled={busy} onClick={()=>run(apply)}>Restore backup</button>
    <button className="button" disabled={busy} onClick={()=>setCandidate(null)}>Cancel</button>
   </div>
  </div>}
  {error&&<p role="alert">{error}</p>}
  <div className="backup-heading"><History size={17}/><h3>Automatic backups</h3>
   <button className="icon-button" aria-label="Refresh backups" disabled={busy} onClick={refresh}><RefreshCw size={16}/></button>
  </div>
  <small>Stored on this device · 7 active days and 10 recent saves</small>
  <div className="backup-list">
   {!list.length&&<small>{busy?'Loading…':'Your first save creates a restore point.'}</small>}
   {list.map(({name,time})=>{
    const date=new Date(time).toLocaleString();
    const label=name.startsWith('daily')?'Daily':name.startsWith('before')?'Before import':'Recent';
    return <div key={name}>
     <button disabled={busy} onClick={()=>run(async()=>preview(await snapshots(name),label+' · '+date))}>
      <strong>{label}</strong><small>{date}</small>
     </button>
     <button className="icon-button" disabled={busy} aria-label={'Download '+label+' '+date} onClick={()=>run(async()=>download(await snapshots(name)))}><Download size={16}/></button>
    </div>;
   })}
  </div>
 </section>;
}
