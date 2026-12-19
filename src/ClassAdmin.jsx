import React,{useEffect,useState} from 'react';
import {RefreshCw,FileSpreadsheet,FileText,Users,PanelsTopLeft,FolderOpen,ChevronRight,Upload} from 'lucide-react';
import {api} from './Sources.jsx';
import './class-admin.css';

const menus={continue:'Reading queue',reading:'Bookshelf',assignments:'Assignments',routine:'Routine',sources:'Connected folders',planner:'Study planner',focus:'Focus room',insights:'Your progress'};
const date=v=>new Date(v).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const request=(op,params={},body)=>api('/api/class-admin?'+new URLSearchParams({op,...params}),{method:'POST',body});
const toggle=(list=[],v)=>list.includes(v)?list.filter(x=>x!==v):[...list,v];

function Resource({item,save,stage}){
 const [version,setVersion]=useState(item.current);
 const Icon=item.file.endsWith('.pdf')?FileText:FileSpreadsheet;
 const changed=version!==item.current;
 const apply=state=>save({id:item.id,state,current:state==='live'?version:item.current},
  state==='live'?'Publish this version to eligible class profiles?':'Hide this resource from the class on the next sync?');
 return <article className="ca-item">
  <div className="ca-row"><Icon size={21}/><div className="ca-label"><strong>{item.file.slice(2)}</strong>
   <small>Semester {item.file[0]} · {item.versions.length} versions</small></div>
   {item.current!==item.versions[0].key&&<small>Newer version available</small>}<span className="ca-badge" data-live={item.state==='live'}>{item.state}</span>
  </div>
  <div className="ca-row">
   <select aria-label={'Version of '+item.file} value={version} onChange={e=>setVersion(e.target.value)}>
    {item.versions.map((v,i)=><option key={v.key} value={v.key}>v{item.versions.length-i} · {date(v.date)}{v.key===item.current?' · selected':''}</option>)}
   </select>
   <label className="ca-upload">Replace<input type="file" aria-label={'Replace '+item.file} accept={item.file.toLowerCase().endsWith('.xlsx')?'.xlsx':'.pdf'} onChange={e=>{stage(item.file,e.target.files[0]);e.target.value=''}}/></label>
   <button disabled={!changed&&item.state==='live'} onClick={()=>apply('live')}>{changed?'Publish version':'Publish'}</button>
   <button disabled={item.state==='paused'} onClick={()=>apply('paused')}>Pause</button>
   <button disabled={item.state==='maintenance'} onClick={()=>apply('maintenance')}>Maintenance</button>
  </div>
 </article>
}
function Policy({data,target,save}){
 const personal=!!target;
 const [p,set]=useState(personal?data.profiles[target]||{}:data.policy);
 function patch(key,value){set({...p,[key]:value})}
 function choose(key,label,options){
  return <label>{label}<select value={p[key]||''} onChange={e=>patch(key,e.target.value||undefined)}>
   <option value="">{personal?'Class default':'Personal preference'}</option>
   {options.map(v=><option key={v}>{v}</option>)}
  </select></label>
 }
 const hidden=p.hidden??(personal?data.policy.hidden:[])??[];
 return <form className="ca-settings" onSubmit={e=>{e.preventDefault();save({target,policy:p},personal?'Apply to this profile?':'Update class defaults for all connected profiles?')}}>
  <h2>{personal?'Profile '+target.slice(0,10):'Class defaults'}</h2>
  {personal&&<label>Private admin label<input maxLength={60} placeholder="Name this profile" value={p.alias||''} onChange={e=>patch('alias',e.target.value)}/></label>}
  <label className="ca-check"><input type="checkbox" checked={!!p.paused} onChange={e=>patch('paused',e.target.checked)}/> Pause all shared Excel and PDF resources</label>
  <div className="ca-row">{choose('theme','Theme',['dark','light',...(personal?['personal']:[])])}{choose('density','Spacing',['compact','normal',...(personal?['personal']:[])])}</div>
  <label>Announcement<textarea maxLength={300} rows={2} placeholder={personal?data.policy.notice||'Use class announcement':'Optional message for students'} value={p.notice??''} onChange={e=>patch('notice',e.target.value||undefined)}/></label>
  <strong>Visible sidebar items</strong>
  <div className="ca-grid">{Object.entries(menus).map(([key,label])=><label className="ca-check" key={key}><input type="checkbox" checked={!hidden.includes(key)} onChange={()=>patch('hidden',toggle(hidden,key))}/>{label}</label>)}</div>
  {personal&&<>
   <strong>Allowed resources</strong>
   <small>Class-wide pauses and maintenance still apply.</small>
   {data.resources.map(r=><label className="ca-check" key={r.id}><input type="checkbox" checked={!p.excluded?.includes(r.id)} onChange={()=>patch('excluded',toggle(p.excluded,r.id))}/>{r.file}</label>)}
  </>}
  <div className="ca-row"><button className="primary">Save changes</button>
   <button type="button" onClick={()=>set(personal?{alias:p.alias}:{})}>{personal?'Reset to class defaults':'Reset to personal preferences'}</button></div>
 </form>
}
export default function ClassAdmin(){
 const [data,set]=useState(),[tab,show]=useState('Resources'),[sem,semester]=useState('3'),[target,select]=useState(''),[busy,wait]=useState(false),[note,say]=useState(''),[q,search]=useState('');
 async function run(op='list',params={},body){
  wait(true);say('');
  try{
   if(op!=='list')await request(op,{revision:data.revision,...params},body);
   set(await request('list'));
   if(op!=='list')say(op==='save'?'Saved. Students receive changes at their next sync.':'Version staged. Select it and publish when ready.');
  }catch(e){say(e.message)}finally{wait(false)}
 }
 useEffect(()=>{run()},[]);
 function stage(file,bytes){
  if(!bytes)return;
  if(bytes.size>52428800||!file.toLowerCase().endsWith('.'+bytes.name.split('.').pop().toLowerCase()))return say('Use the same file type, up to 50 MB.');
  if(confirm('Upload '+bytes.name+' as '+file+'? Check for personal notes, marks and hidden sheets first.'))run('upload',{file},bytes);
 }
 function save(body,message){if(confirm(message))run('save',{},JSON.stringify(body))}
 return <div className="ca">
  <div className="ca-row"><div className="ca-label"><h1>Class admin</h1>
   {data&&<small>Revision {data.revision} · {data.resources.filter(r=>r.state==='live').length} live · {data.clients.filter(c=>c.applied===data.revision&&c.status==='current').length} of {data.clients.length} profiles current</small>}</div>
   <button disabled={busy} onClick={()=>run()} title="Reload saved settings"><RefreshCw/> Refresh</button></div>
  <div className="ca-row">{[['Resources',FolderOpen],['Profiles',Users],['Appearance',PanelsTopLeft]].map(([name,Icon])=><button key={name} aria-pressed={tab===name} onClick={()=>show(name)}><Icon/>{name}</button>)}</div>
  <div role="status">{busy?'Connecting…':note}</div>
  {data&&<fieldset disabled={busy} key={data.revision}>
   {tab==='Resources'&&<>
    {data.policy.paused&&<p>All shared resources are paused in Appearance.</p>}
    <div className="ca-row"><select value={sem} aria-label="Upload semester" onChange={e=>semester(e.target.value)}>{Array.from({length:8},(_,i)=><option key={i} value={i+1}>Semester {i+1}</option>)}</select>
     <label className="ca-upload"><Upload/> Stage Excel or PDF<input type="file" aria-label="Stage Excel or PDF" accept=".xlsx,.pdf" onChange={e=>{const f=e.target.files[0];if(f)stage(sem+'/'+f.name,f);e.target.value=''}}/></label>
    </div>
    <small>Replacements stay staged until you publish a version. Pausing hides a resource after sync. Downloaded copies remain on disk.</small>
    {data.resources.map(item=><Resource key={item.id} item={item} save={save} stage={stage}/>)}
    {!data.resources.length&&<p>No class resources yet. Stage a clean file or choose a private master below.</p>}
    <details><summary>Private masters · {data.masters.length}</summary>
     {data.masters.map(file=><div className="ca-row ca-item" key={file}><span className="ca-label">{file}</span><button onClick={()=>{if(confirm('Stage a copy of '+file+'? Only use clean masters.'))run('copy',{file})}}>Stage copy</button></div>)}
    </details>
   </>}
   {tab==='Profiles'&&<>
    <input type="search" value={q} placeholder="Find label or profile code" aria-label="Find profile" onChange={e=>search(e.target.value)}/>
    {!data.clients.length&&<p>Profiles appear after their first sync with the updated class edition.</p>}
    {data.clients.filter(c=>(c.id+' '+(data.profiles[c.id]?.alias||'')).toLowerCase().includes(q.trim().toLowerCase())).map(c=><article className="ca-item" key={c.id}>
     <button className="ca-profile" aria-expanded={target===c.id} onClick={()=>select(target===c.id?'':c.id)}>
      <div className="ca-label">{data.profiles[c.id]?.alias||c.id.slice(0,10)}<small>{c.id.slice(0,10)} · {date(c.seen)} · {c.applied<0?'First sync':'r'+c.applied}</small></div>
      {data.profiles[c.id]?.paused?'Paused':c.status==='error'?'Retry needed':c.applied===data.revision?'Current':'Pending'} <ChevronRight/>
     </button>
     {target===c.id&&<Policy data={data} target={c.id} save={save}/>}
    </article>)}
   </>}
   {tab==='Appearance'&&<Policy data={data} save={save}/>}
  </fieldset>}
 </div>
}