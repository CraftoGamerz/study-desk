import React,{useEffect,useState} from 'react';
import {api} from './Sources.jsx';
function useSync(){
 const [data,setData]=useState(null);
 useEffect(()=>{
  let active=true;
  const receive=event=>setData(event.detail);
  window.addEventListener('desk-sync-status',receive);
  api('/api/sync').then(result=>{if(active)setData(result)}).catch(()=>{});
  return ()=>{
   active=false;
   window.removeEventListener('desk-sync-status',receive);
  };
 },[]);
 return [data,setData];
}
export function SyncBadge({go,saving}){const [s]=useSync(),bad=saving?.startsWith('Not')||s?.issues?.length,busy=saving==='Saving…'||s?.busy||s?.pending;const detail=[saving,s?.issues?.length?'Excel sync needs attention':s?.pending?`${s.pending} Excel changes pending`:'Excel connected'].filter(Boolean).join(' · ');return <button className={'sync-badge '+(bad?'save-error':'')} title={detail} aria-label={detail} onClick={()=>go('settings')}><span className={'sync-dot '+(busy?'busy':'')}/><span className='sr-only'>{bad?'Save needs attention':busy?'Saving':'Saved'}</span></button>;}
export default function SyncPanel(){const [s,setData]=useSync(),[message,setMessage]=useState('');const run=async input=>{setMessage('Checking saved workbooks…');try{setData(await api('/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input||{})}));window.dispatchEvent(new Event('study-catalog-refresh'));setMessage('Sync check complete.');}catch(e){setMessage(e.message);}};return <section className="panel"><h2>Excel ↔ Study Desk</h2><p>Saved Excel changes refresh automatically while this server runs. App cell edits write to the same workbook. Supported progress fields sync in both directions.</p><p className="small muted">Save and close Excel before app writes. Formula cells remain read-only and recalculate in Excel. “Done” maps to “Revised” in semester sheets; “In progress” and the app’s revision queue both map to “Watched”. In the skills checklist, Done maps to Demonstrated.</p><button disabled={s?.busy} className="button primary" onClick={()=>run()}>Sync now</button><p>{s?.pending||0} pending changes · {s?.lastCheck?'Checked '+new Date(s.lastCheck).toLocaleTimeString():'Waiting for first check'}</p>{s?.issues.map(issue=><div className="notice" key={issue.id}><strong>{issue.title}</strong><p>{issue.message}</p>{/CONFLICT/.test(issue.message)&&<div className="button-row"><button onClick={()=>run({bookId:issue.id,choice:'excel'})}>Use saved Excel values</button><button onClick={()=>run({bookId:issue.id,choice:'app'})}>Apply my pending app values</button></div>}</div>)}{message&&<p role="status">{message}</p>}<p className="small muted">Before each write, a complete workbook backup is stored in user-data/excel-backups. Reading checkpoints, highlights, history and assignments are app records; they do not invent columns in your study workbooks.</p></section>;}
