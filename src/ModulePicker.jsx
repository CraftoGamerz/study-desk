import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Layers,Pause,Play,X,RotateCcw} from 'lucide-react';
import {holdKey,moduleSubjects,setModules} from './videoStudy.mjs';
import './module-picker.css';

function Range({modules,apply,allowed}){
 const included=modules.map((m,i)=>allowed.includes(m)?i:-1).filter(i=>i>=0);
 const [start,from]=useState(included[0]??0),[end,to]=useState(included.at(-1)??modules.length-1);
 const options=modules.map((m,i)=><option key={m} value={i}>{m}</option>);
 return <div className="hold-range">
  <label>From<select aria-label="From" value={start} onChange={e=>{const n=Number(e.target.value);from(n);if(n>end)to(n)}}>{options}</select></label>
  <label>To<select aria-label="To" value={end} onChange={e=>{const n=Number(e.target.value);to(n);if(n<start)from(n)}}>{options}</select></label>
  <button className="button secondary" onClick={()=>apply(modules.slice(start,end+1))}>Set range</button>
 </div>
}
export default function ModulePicker({catalog,state,update,scope,mode,selected}){
 const dialog=useRef(null);
 const subjects=useMemo(()=>moduleSubjects(catalog,scope,mode),[catalog,scope,mode]);
 const [choice,choose]=useState('');
 const [open,show]=useState(false);
 const key=holdKey(scope,mode),holds=state.preferences.moduleHolds||{};
 const count=subjects.filter(s=>Array.isArray(holds[s.id])).length;
 const bypass=!!state.preferences.moduleBypass?.[key];
 const current=subjects.find(s=>s.id===choice)||subjects.find(s=>s.id===selected?.sheetId)||subjects[0];
 useEffect(()=>{choose('')},[key,selected?.sheetId]);
 if(!current)return null;
 const {id,modules}=current,allowed=holds[id]||modules;
 const apply=values=>update(s=>setModules(s,subjects,scope,mode,id,values));
 const toggle=()=>update(s=>({...s,preferences:{...s.preferences,moduleBypass:{...s.preferences.moduleBypass,[key]:!bypass}}}));
 const switchButton=<button type="button" className="button secondary hold-toggle" onClick={toggle}>{bypass?<Play size={15}/>:<Pause size={15}/>}{bypass?'Resume holds':'Full feed'}</button>;
 return <>
 <button type="button" className="button secondary hold-open" aria-haspopup="dialog" onClick={()=>{show(true);dialog.current.showModal()}}><Layers size={16}/>Modules{count>0&&<b>{count}</b>}</button>
 {count>0&&switchButton}
 <dialog className="module-dialog" ref={dialog} onClose={()=>show(false)} aria-labelledby="hold-title" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
  <div className="hold-content">
   <div className="hold-header"><div><small>{scope} · {mode==='labs'?'Labs & workshops':'Classes'}</small><h2 id="hold-title">Feed modules</h2></div>
   <button aria-label="Close module settings" className="desk-reset" onClick={()=>dialog.current.close()}><X size={18}/></button></div>
   <select aria-label="Subject" value={id} onChange={e=>choose(e.target.value)}>{subjects.map(s=><option key={s.id} value={s.id}>{s.title}{holds[s.id]?holds[s.id].length?' · Filtered':' · On hold':''}</option>)}</select>
   <div className="hold-header"><strong>Include in feed</strong><small aria-live="polite">{modules.filter(m=>allowed.includes(m)).length} of {modules.length}</small></div>
   <div className="hold-chips">{modules.map(m=><button key={m} aria-label={'Module '+m} aria-pressed={allowed.includes(m)} onClick={()=>apply(allowed.includes(m)?allowed.filter(v=>v!==m):[...allowed,m])}>{m}</button>)}</div>
   {open&&modules.length>1&&<Range key={JSON.stringify([id,modules,allowed])} allowed={allowed} modules={modules} apply={apply}/>}
   <div className="hold-header hold-actions">
   <button className="text-button" disabled={!allowed.length} onClick={()=>apply([])}><Pause size={15}/>Hold subject</button>
   <button className="text-button" disabled={!holds[id]} onClick={()=>apply(null)}><RotateCcw size={15}/>Release subject</button>
   </div>
   {count>0&&<><small>{bypass?'Full feed is on. Editing a selection resumes holds.':'Unselected modules are on hold. Full feed temporarily shows them again.'}</small>
   <div className="hold-header hold-bottom">{switchButton}<button className="text-button" onClick={()=>update(s=>setModules(s,subjects,scope,mode,null,null))}>Release all ({count})</button></div></>}
  </div>
 </dialog></>
}
