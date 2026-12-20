import {focusAccessibility} from './accessibility.mjs';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Accessibility,ChartNoAxesColumn,Settings,LogOut,Rows3,Play,Check,RotateCcw,BookOpen,Clock3,ListChecks} from 'lucide-react';
import {today,addDays} from './model.mjs';
import {subjectQueues} from './videoStudy.mjs';
import {signOut} from './Profile.jsx';

export function AccountMenu({saving,go,dense,setDense,hidden=[],density}){
 const ref=useRef(null);
 useEffect(()=>{
  function close(e){
   const menu=ref.current;
   if(!menu?.open)return;
   if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
   else if(!e.key&&!menu.contains(e.target))menu.open=false;
  }
  document.addEventListener('pointerdown',close);
  document.addEventListener('keydown',close);
  document.addEventListener('focusin',close);
  return ()=>{for(const type of ['pointerdown','keydown','focusin'])document.removeEventListener(type,close)};
 },[]);
 const visit=view=>{ref.current.open=false;go(view)};
 return <details className="desk-account" ref={ref}>
 <summary aria-label="Account and display" title="Account and display">{window.deskName.slice(0,2).toUpperCase()}</summary>
 <div className="desk-menu">
 <strong>{window.deskName}</strong>
 {!hidden.includes('insights')&&<button onClick={()=>visit('insights')}><ChartNoAxesColumn/>Progress</button>}
 <button onClick={()=>visit('settings')}><Settings/>Settings & backup</button>
 <button onClick={()=>{ref.current.open=false;go('settings',{section:'accessibility'});requestAnimationFrame(focusAccessibility)}}><Accessibility/>Accessibility</button>
 <button disabled={density==='compact'||density==='normal'} title={density==='compact'||density==='normal'?'Layout set by your class':undefined} aria-pressed={dense} onClick={()=>setDense(!dense)}><Rows3/>Compact layout{dense&&<Check/>}</button>
 <button disabled={saving!=='Saved locally'} title={saving} onClick={signOut}><LogOut/>Sign out</button>
 </div></details>
}
export function Today({state,go,hidden=[]}){
 const date=today();
 const minutes=state.sessions.reduce((n,s)=>n+(s.date===date?s.minutes:0),0);
 const open=state.assignments.filter(a=>!a.archived&&a.status!=='submitted');
 const late=open.filter(a=>a.dueDate&&a.dueDate<date).length;
 if(hidden.includes('assignments')&&hidden.includes('focus'))return null;
 return <section className="desk-today" aria-label="Daily summary">
 {!hidden.includes('focus')&&<button onClick={()=>go('focus')}><Clock3/>Today<strong>{minutes} min</strong></button>}
 {!hidden.includes('assignments')&&<button onClick={()=>go('assignments')}><ListChecks/>{late?'Overdue':'Open tasks'}<strong>{late||open.length}</strong></button>}</section>
}
export function SubjectStats({state,catalog,scope}){
 const [days,range]=useState(7),[mode,change]=useState('classes');
 const date=today(),start=addDays(date,1-days);
 const sessions=state.sessions.filter(s=>s.date>=start&&s.date<=date);
 const groups=useMemo(()=>{
  const clean={...state,preferences:{...state.preferences,feedMinutes:0,feedOrder:'smart'}};
  const scopes=scope==='All collections'?[...new Set(catalog.workbooks.map(b=>b.collection))]:[scope];
  return scopes.flatMap(label=>subjectQueues(catalog,clean,label,mode));
 },[state,catalog,scope,mode]);
 const minutes=sessions.reduce((n,s)=>n+s.minutes,0);
 return <section className="desk-report panel">
 <div className="desk-row"><h2>Study time · All collections</h2><select aria-label="Study period" value={days} onChange={e=>range(Number(e.target.value))}>
 {[7,14,30].map(n=><option key={n} value={n}>Last {n} days</option>)}</select></div>
 <div className="desk-numbers">{[[minutes+' min','Logged time'],[sessions.length,'Sessions'],[new Set(sessions.map(s=>s.date)).size+' / '+days,'Active days']].map(([v,label])=><div key={label}><strong>{v}</strong><small>{label}</small></div>)}</div>
 <div className="desk-row"><h2>Videos by subject</h2><select aria-label="Progress category" value={mode} onChange={e=>change(e.target.value)}><option value="classes">Classes</option><option value="labs">Labs & workshops</option></select></div>
 {groups.map(g=>{
  const r=g.rows[0],percent=Math.round(g.done/g.total*100);
  return <div key={g.id} className="desk-subject">
   <a href={'#view=library&book='+r.bookId+'&sheet='+g.id}><BookOpen/><span>{g.title}<small>{scope==='All collections'?r.collection+' · ':''}{g.done} of {g.total} complete</small></span></a>
   <progress value={g.done} max={g.total} aria-label={g.title+' completed'}/><b>{percent}%</b>
   {g.next?<a className="desk-next" title={g.next.title} aria-label={'Play '+g.next.title} href={'#view=overview&mode='+mode+'&watch='+g.next.id}><Play/></a>:g.done===g.total?<Check aria-label="Completed"/>:<span/>}
  </div>
 })}
 {!groups.length&&<p className="muted">No videos in this selection.</p>}
 </section>
}
export function ResetFilters({onClick}){
 return <button className="desk-reset" onClick={onClick} title="Reset filters" aria-label="Reset filters"><RotateCcw size={16}/></button>
}
