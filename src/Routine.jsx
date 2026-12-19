import React,{useState,useEffect,useRef} from 'react';
import {Upload,Download,RefreshCw,Plus,Pencil,Trash2,ExternalLink,CalendarDays,SlidersHorizontal,X} from 'lucide-react';
import {coursework,upsertRoutine,driveLink} from './routine.mjs';
import {today} from './model.mjs';
import {api} from './Sources.jsx';
import './routine.css';

const days=['','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const call=input=>api('/api/coursework',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
function download(r){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));
 a.download='routine_'+r.meta.routineId+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function Schedule({r,save}){
 const [edit,setEdit]=useState(null);
 const slots=Object.entries(r.schedule).flatMap(([day,entries])=>entries.map((s,i)=>({...s,day,i})))
  .filter(s=>r.batch==='both'||!s.batch||s.batch==='both'||s.batch===r.batch);
 function commit(remove){
  const schedule=structuredClone(r.schedule);
  const {day,original,i,...slot}=edit;
  if(original)schedule[original].splice(i,1);
  if(!remove){
   (schedule[day]??=[]).push(slot);
   schedule[day].sort((a,b)=>a.time.localeCompare(b.time,undefined,{numeric:true}));
  }
  save({...r,schedule});setEdit(null);
 }
 const field=k=>({value:edit[k]||'',onChange:e=>setEdit({...edit,[k]:e.target.value})});
 return <section className="panel">
  <header><h2>Weekly timetable</h2>
   <select aria-label="Batch" value={r.batch} onChange={e=>save({...r,batch:e.target.value})}><option value="both">All batches</option>{r.meta.batches?.map(b=><option key={b}>{b}</option>)}</select>
   <button onClick={()=>setEdit({day:'1',subj:r.subjects[0].id,batch:r.batch})}><Plus/> Class</button>
  </header>
  {edit&&<form onSubmit={e=>{e.preventDefault();if(edit.time?.trim())commit(false)}}>
   <select aria-label="Weekday" {...field('day')}>{days.slice(1).map((d,i)=><option key={d} value={i+1}>{d}</option>)}</select>
   <select aria-label="Class subject" {...field('subj')}>{r.subjects.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select>
   <select aria-label="Class batch" {...field('batch')}><option value="both">All batches</option>{r.meta.batches?.map(b=><option key={b}>{b}</option>)}</select>
   {['time','room','teacher','note'].map(k=><input key={k} aria-label={k} placeholder={k==='time'?'10:00–11:45':k} maxLength={k==='time'?60:300} required={k==='time'} {...field(k)}/>)}
   <button>Save class</button><button type="button" onClick={()=>setEdit(null)}>Cancel</button>
   {edit.original&&<button type="button" onClick={()=>{if(confirm('Remove this class?'))commit(true)}}>Remove class</button>}
  </form>}
  {days.map((day,d)=>slots.some(s=>+s.day===d)&&<div className="weekline" key={day}>
   <strong>{day}</strong>{slots.filter(s=>+s.day===d).map(s=>{
    const subject=r.subjects.find(x=>x.id===s.subj);
    return <button key={s.i} title={[subject.label,s.note,s.teacher||subject.instructor,'Edit class'].filter(Boolean).join(' · ')}
     onClick={()=>setEdit({...s,original:s.day,batch:s.batch||'both'})}>
     <small>{s.time}</small><b>{s.subj}{s.batch&&s.batch!=='both'?' · '+s.batch:''}</b><small>{s.room}</small>
    </button>
   })}
  </div>)}
  {!slots.length&&<p>No classes for this batch.</p>}
 </section>
}

export default function Routine({state,update,go}){
 const [starter,setStarter]=useState(null);
 useEffect(()=>{api('/api/routine-template').then(data=>setStarter(data.source)).catch(()=>{})},[]);
 const board=state.coursework||coursework();
 const r=board.routines.find(v=>v.meta.routineId===board.active)||board.routines[0];
 const [view,show]=useState('work'),[filter,setFilter]=useState('Open'),[draft,setDraft]=useState(null);
 const [status,setStatus]=useState('Connecting…'),[message,say]=useState(''),[admin,setAdmin]=useState(false),[moderate,unlock]=useState(false);
 const [mine,setMine]=useState(new Set()),[busy,wait]=useState(false),[all,seeAll]=useState(false);
 const [readOnly,setReadOnly]=useState(false);
 const running=useRef(false),file=useRef(null);
 const change=fn=>update(s=>({...s,coursework:fn(s.coursework||coursework())}));
 const save=next=>change(b=>upsertRoutine(b,next,false));
 async function refresh(action){
  if(running.current)return;
  running.current=true;wait(true);
  let wrote=false;
  try{
   if(action){say('');await call({...action,moderate:admin&&moderate});wrote=true;setDraft(null);say('Shared changes saved.')}
   const {items,admin:isAdmin,readOnly:limited}=await call({op:'list'});
   setReadOnly(!!limited);setAdmin(isAdmin);setMine(new Set(items.filter(i=>i.mine).map(i=>i.id)));
   const cache=items.map(({mine,...item})=>item);
   coursework({cache});
   const fingerprint=JSON.stringify(cache);
   if(fingerprint!==last.current){
    last.current=fingerprint;
    change(b=>({...b,cache}));
   }
   setStatus('Synced · '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}));
  }catch(e){
   setStatus('Offline · showing saved work');
   if(action&&!wrote){say(e.message);setStatus('Changes not saved · Refresh to check for updates');}
   else setStatus(e.message+' · Showing saved work');
  }finally{running.current=false;wait(false)}
 }
 const last=useRef(JSON.stringify(board.cache));
 useEffect(()=>{
  refresh();
  const poll=()=>{if(!document.hidden)refresh()};
  const timer=setInterval(poll,30000);
  document.addEventListener('visibilitychange',poll);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',poll)};
 },[]);
 useEffect(()=>{
  let typed='';
  function key(e){
   if(e.target.closest('input,textarea,select,[contenteditable]')||e.ctrlKey||e.altKey||e.metaKey)return;
   typed=(typed+e.key.toLowerCase()).slice(-6);
   if(typed==='cocfun'){unlock(v=>!v);typed=''}
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[]);
 async function importFile(f){
  if(!f)return;
  try{
   if(f.size>512000)throw Error('Use a routine under 500 KB.');
   const input=JSON.parse((await f.text()).replace(/^\uFEFF/,''));
   const next=upsertRoutine(board,input);
   if(board.routines.some(t=>t.meta.routineId===next.active)&&!confirm('Replace the timetable with this file? Your tracked subjects and task progress will stay.'))return;
   change(b=>upsertRoutine(b,input));show('week');seeAll(false);setDraft(null);say('Routine imported.');
  }catch(e){say(e.message)}
 }
 const visible=board.cache.filter(t=>!r||all||(t.routine===r.meta.routineId&&r.tracked.includes(t.subject)));
 const done=t=>board.marks[t.id]==='submitted';
 const open=visible.filter(t=>!done(t)).length;
 const tasks=visible.filter(t=>filter==='All'||(filter==='Open'?!done(t):done(t))).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 const patch=k=>({value:draft[k],onChange:e=>setDraft({...draft,[k]:e.target.value})});
 function add(subj){
  const s=r.subjects.find(x=>x.id===subj);
  setDraft({op:'add',routine:r.meta.routineId,subject:s.id,label:s.label,kind:/lab|workshop/i.test(s.label)?'Lab':'Theory',title:'',link:'',due:''});
 }
 return <div className="routine">
  <header>
   <h1>Routine</h1>
   {!r&&starter&&<button onClick={()=>importFile(new Blob([starter]))}>Use local routine</button>}
   <button onClick={()=>file.current.click()}><Upload/> Import JSON</button>
   <input ref={file} type="file" hidden accept=".json" onChange={e=>{importFile(e.target.files[0]);e.target.value=''}}/>
   {r&&<button title="Export routine JSON" aria-label="Export routine JSON" onClick={()=>download(r)}><Download/></button>}
  </header>
  {r?<header>
   <select aria-label="Current routine" value={r.meta.routineId} onChange={e=>{const active=e.target.value;change(b=>({...b,active}));setDraft(null);seeAll(false)}}>
    {board.routines.map(v=><option key={v.meta.routineId} value={v.meta.routineId}>{v.meta.routineName}</option>)}
   </select>
   <button aria-pressed={view==='work'} onClick={()=>show('work')}>Assignments · {open}</button>
   <button aria-pressed={view==='week'} onClick={()=>show('week')}><CalendarDays/> Schedule</button>
   <button aria-pressed={view==='subjects'} onClick={()=>show('subjects')}><SlidersHorizontal/> Subjects</button>
  </header>:<p>Import a weekly timetable to choose subjects and add assignments. Shared work is visible below.</p>}
  {message&&<header role="status"><span>{message}</span><button aria-label="Dismiss" onClick={()=>say('')}><X/></button></header>}
  {view==='week'&&r&&<Schedule key={r.meta.routineId+JSON.stringify(r.schedule)} r={r} save={save}/>}
  {view==='subjects'&&r&&<section className="panel"><h2>Track assignments</h2>
   {r.subjects.map(s=><label className="subject-choice" key={s.id}>
    <input type="checkbox" checked={r.tracked.includes(s.id)} onChange={e=>{seeAll(false);save({...r,tracked:e.target.checked?[...r.tracked,s.id]:r.tracked.filter(k=>k!==s.id)})}}/>
    {s.label}<small>{s.code}</small>
   </label>)}
  </section>}
  {view==='work'&&<section className="panel">
   <header><h2>Shared work</h2>
    <button title="Refresh shared work" aria-label="Refresh shared work" disabled={busy} onClick={()=>refresh()}><RefreshCw/></button>
    {r&&!readOnly&&<button disabled={!r.tracked.length||busy} onClick={()=>add(r.tracked[0])}><Plus/> Add assignment</button>}
   </header>
   <small>{status}{readOnly&&" · Read-only board. Your submission status is still editable."}</small>
   {moderate&&admin&&<button onClick={()=>unlock(false)}>Exit moderation</button>}
   <header>{['Open','Submitted','All'].map(v=><button key={v} aria-pressed={filter===v} onClick={()=>setFilter(v)}>{v} · {v==='Open'?open:v==='All'?visible.length:visible.length-open}</button>)}
    {r&&<label><input type="checkbox" checked={all} onChange={e=>seeAll(e.target.checked)}/> All routines & subjects</label>}
   </header>
   {draft&&<form onSubmit={e=>{
    e.preventDefault();
    if(!draft.title.trim()||!driveLink(draft.link.trim()))return say('Enter a title and an optional Google Drive or Docs link.');
    refresh({...draft,title:draft.title.trim(),link:draft.link.trim()});
   }}>
    <strong>{draft.id?'Edit shared assignment':'New shared assignment'}</strong>
    {draft.id?<span>{draft.label}</span>:<select aria-label="Subject" value={draft.subject} onChange={e=>{const s=r.subjects.find(x=>x.id===e.target.value);setDraft({...draft,subject:s.id,label:s.label,kind:/lab|workshop/i.test(s.label)?'Lab':'Theory'})}}>
     {r.subjects.filter(s=>r.tracked.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
    </select>}
    <select aria-label="Work type" {...patch('kind')}><option>Theory</option><option>Lab</option></select>
    <input aria-label="Assignment title" required placeholder="Assignment title" maxLength={180} {...patch('title')}/>
    <input aria-label="Due date" type="date" {...patch('due')}/>
    <input aria-label="Drive link" type="url" placeholder="Google Drive link (optional)" maxLength={2048} {...patch('link')}/>
    <small>Visible to everyone connected to this library. Your submission status stays private.</small>
    <button disabled={busy||readOnly}>Save & share</button><button type="button" onClick={()=>setDraft(null)}>Cancel</button>
   </form>}
   {!tasks.length&&<p>{r&&!r.tracked.length&&!all?'Choose subjects to track.':'No assignments in this view.'}</p>}
   {tasks.map(t=><div className="workrow" key={t.id}>
    <div><small>{t.label} · {t.kind}{mine.has(t.id)?' · Yours':''}{(all||!r)&&' · '+t.routine}</small>
     <strong>{t.title}</strong>
     {t.due&&<small>{!done(t)&&t.due<today()?'Overdue · ':'Due '}{t.due}</small>}
    </div>
    {t.link&&<a href={t.link} target="_blank" rel="noopener noreferrer">Drive <ExternalLink/></a>}
    <select aria-label={'My status for '+t.title} value={board.marks[t.id]||'todo'} onChange={e=>{const value=e.target.value;change(b=>({...b,marks:{...b.marks,[t.id]:value}}))}}>
     <option value="todo">To do</option><option value="doing">In progress</option><option value="submitted">Submitted</option>
    </select>
    {!readOnly&&(mine.has(t.id)||admin&&moderate)&&<>
     <button title="Edit shared assignment or replace link" aria-label="Edit assignment" onClick={()=>{setDraft({...t,op:'edit'});document.querySelector('.routine h2')?.scrollIntoView({block:'center'})}}><Pencil/></button>
     {t.link&&<button disabled={busy} onClick={()=>confirm('Remove this link for everyone?')&&refresh({...t,op:'edit',link:''})}>Remove link</button>}
     <button disabled={busy} title="Delete shared assignment" aria-label="Delete shared assignment" onClick={()=>confirm('Delete this assignment for everyone?')&&refresh({...t,op:'delete'})}><Trash2/></button>
    </>}
   </div>)}
   <button onClick={()=>go('assignments')}>Personal assignments</button>
  </section>}
 </div>
}
