import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowUpRight,BookOpen,BookOpenCheck,ChevronDown,ChevronRight,Clock3,FlaskConical,FolderOpen,GraduationCap,ListVideo,Play,RotateCcw,SlidersHorizontal,X} from 'lucide-react';
import {clock} from './lessons.mjs';
import {primaryVideo} from './studyFlow.mjs';
import {holdKey} from './videoStudy.mjs';
import ModulePicker from './ModulePicker.jsx';
import VideoThumbnail from './VideoThumbnail.jsx';
import './lesson-feed.css';

const orders={smart:'For you',syllabus:'Syllabus order',finish:'Finish first'};
const statuses={all:'All lessons',doing:'In progress',due:'Review due'};
const minutes=[10,20,30,60];

function LessonFilters({prefs,update,filter,choose,reset}){
 const [open,toggle]=useState(false);
 const group=useRef(null),opener=useRef(null),popup=useRef(null);
 useLayoutEffect(()=>{
  if(!open)return;
  const node=popup.current;
  function place(){
   const box=node.offsetParent?.getBoundingClientRect();
   if(!box)return;
   const above=box.top-82,below=innerHeight-box.bottom-20;
   const upward=below<node.scrollHeight+8&&above>below;
   node.classList.toggle('feed-above',upward);
   node.style.maxHeight=Math.max(128,upward?above:below)+'px';
  }
  place();
  const observer=new ResizeObserver(place);
  observer.observe(node.offsetParent||group.current);
  window.addEventListener('resize',place);
  window.addEventListener('scroll',place,{passive:true});
  return ()=>{observer.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place)};
 },[open]);
 const {feedOrder='smart',feedMinutes=0}=prefs;
 const change=patch=>update(s=>({...s,preferences:{...s.preferences,...patch}}));
 const chips=[];
 if(feedOrder!=='smart')chips.push([orders[feedOrder],()=>change({feedOrder:'smart'})]);
 if(feedMinutes)chips.push(['Within '+feedMinutes+' min',()=>change({feedMinutes:0})]);
 if(filter!=='all')chips.push([statuses[filter],()=>choose('all')]);
 function close(){toggle(false);opener.current?.focus({preventScroll:true})}
 useEffect(()=>{
  if(!open)return;
  const outside=e=>{if(!group.current?.contains(e.target))toggle(false)};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('focusin',outside);
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside)};
 },[open]);
 return <>
  <div className="feed-filter" ref={group} onKeyDown={e=>{
   if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
  }}>
   <button className="feed-control" aria-label="Filters" aria-expanded={open} aria-controls={open?'lesson-filters':undefined}
    ref={opener} onClick={()=>toggle(!open)}><SlidersHorizontal size={16}/>Filters{chips.length>0&&<b>{chips.length}</b>}</button>
   {open&&<section ref={popup} id="lesson-filters" aria-label="Lesson filters" className="feed-pop">
    <div className="feed-pop-head"><strong>Lesson filters</strong><button className="feed-icon" aria-label="Close filters" onClick={close}><X size={17}/></button></div>
    <label>Sort by<select aria-label="Recommendation order" value={feedOrder} onChange={e=>change({feedOrder:e.target.value})}>
     {Object.entries(orders).map(([v,text])=><option key={v} value={v}>{text}</option>)}</select></label>
    <label>Time left<select aria-label="Time remaining" value={feedMinutes} onChange={e=>change({feedMinutes:Number(e.target.value)})}>
     <option value={0}>Any length</option>{minutes.map(m=><option key={m} value={m}>Within {m} min</option>)}</select></label>
    <label>Status<select aria-label="Lesson status" value={filter} onChange={e=>choose(e.target.value)}>
     {Object.entries(statuses).map(([v,text])=><option key={v} value={v}>{text}</option>)}</select></label>
    <div className="feed-pop-actions">
     <button className="feed-quiet" disabled={!chips.length} onClick={reset}><RotateCcw size={14}/>Reset filters</button>
     <button className="feed-control" onClick={close}>Done</button>
    </div>
   </section>}
  </div>
  {chips.length>0&&<div className="feed-chips" aria-label="Active filters">
   {chips.map(([text,clear])=><button key={text} className="feed-chip" aria-label={'Remove '+text} onClick={()=>{clear();opener.current?.focus({preventScroll:true})}}>{text}<X size={13}/></button>)}
   {chips.length>1&&<button className="feed-quiet" onClick={()=>{reset();opener.current?.focus({preventScroll:true})}}>Clear all</button>}
  </div>}
 </>;
}

function LessonCard({group,watch}){
 const {next:row,title,done,total,reason}=group;
 const [pick,...more]=group.choices;
 const [expanded,setExpanded]=useState(false);
 const next=more.slice(0,3);
 const resume=pick.remaining<pick.duration;
 const status=reason==='Syllabus'?'':reason;
 const section=String(row.module??'').trim();
 const url='#view=library&book='+row.bookId+'&sheet='+row.sheetId+'&row='+row.id;
 const progress=Math.min(1,Math.max(0,done/total));
 return <article className="video-study-card lesson-card">
  <button className="video-card-open" onClick={event=>watch(row,event)} aria-label={'Watch '+pick.title}>
   <VideoThumbnail url={primaryVideo(row)} subject={title}/>
   <span className="lesson-play-icon"><Play size={19} fill="currentColor"/></span>
   {status&&<span className="lesson-state">{pick.doing?<Play size={12} fill="currentColor"/>:pick.due?<Clock3 size={13}/>:null}{status}</span>}
   {!!pick.duration&&<span className="lesson-duration">{clock(pick.remaining)}{resume?' left':pick.sections?.length?' focus':''}</span>}
   {resume&&<span className="lesson-watched"><i style={{width:Math.min(100,100*(1-pick.remaining/pick.duration))+'%'}}/></span>}
  </button>
  <div className="video-card-body">
   <div className="lesson-byline">
    <span className="lesson-subject" title={title}>{title}</span>
    {!!section&&<span className="lesson-module">{/^module\b/i.test(section)?section:'Module '+section}</span>}
    <span className="lesson-count" title={done+' of '+total+' lessons completed'}>
     <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" strokeWidth="2">
      <circle cx="8" cy="8" r="6" stroke="currentColor" opacity=".3"/>
      <circle cx="8" cy="8" r="6" pathLength="100" transform="rotate(-90 8 8)" stroke="var(--ink)" strokeDasharray={progress*100+' 100'}/>
     </svg><span aria-hidden="true">{done}/{total}</span><span className="sr-only">{done} of {total} lessons completed</span>
    </span>
   </div>
   <h3><button type="button" className="text-button" title={pick.title} onClick={event=>watch(row,event)}>{pick.title}</button></h3>
   {pick.channel&&<p className="lesson-channel">{pick.channel}</p>}
   <div className="lesson-links">
    <a href={url} title={'Open topic · '+row.title} aria-label={'Open topic · '+row.title}>
     <BookOpen size={15}/><span>{row.title===pick.title?'Open topic':row.title}</span><ArrowUpRight size={13}/>
    </a>
    {!!next.length&&<button aria-label={'More in '+title} title={'More in '+title}
     aria-expanded={expanded} aria-controls={expanded?'more-'+row.id:undefined}
     className="feed-icon" onClick={()=>setExpanded(v=>!v)}><ListVideo size={18}/><ChevronDown size={12}/></button>}
   </div>
   {expanded&&!!next.length&&<div className="lesson-next-list" id={'more-'+row.id}>
    {next.map(e=><button key={e.key} onClick={()=>watch(e.row)}>
     <Play size={13}/><span>{e.title}</span>{!!e.duration&&<time>{clock(e.remaining)}</time>}
    </button>)}
   </div>}
  </div>
 </article>
}

function EmptyLessons({queues,scope,mode,filter,prefs,selected,go,reset,hidden}){
 const connected=queues.length>0,complete=connected&&queues.every(g=>g.done===g.total);
 const limited=filter!=='all'||prefs.feedMinutes>0;
 const held=queues.some(g=>Array.isArray(prefs.moduleHolds?.[g.id]))&&!prefs.moduleBypass?.[holdKey(scope,mode)];
 let title,detail,action,label,Icon=BookOpen;
 if(!connected){
  Icon=FolderOpen;
  title=(mode==='labs'?'No labs in ':'No classes in ')+scope;
  detail='Choose another semester or check your study materials.';
  const sources=!hidden.includes('sources');
  action=()=>go(sources?'sources':'settings');label=sources?'Connected folders':'Sync settings';
 }else if(complete){
  Icon=BookOpenCheck;title='All caught up';detail='You’ve finished every video in this selection.';
  action=()=>go('library',{collection:scope});label='Review topics';
 }else if(limited){
  title='No lessons match these filters';action=reset;label='Clear filters';
 }else if(held){
  Icon=Layers;title='No lessons in the selected modules';
  detail='Choose Modules to adjust the range, or Full feed to include held lessons.';
 }else{
  title=selected?'No more suggestions in this selection':'No lessons available';
  action=()=>go('library',{collection:scope});label='Open library';
 }
 return <div className="lesson-empty">
  <Icon size={28} strokeWidth={1.6}/><strong>{title}</strong>{detail&&<p>{detail}</p>}
  {action&&<button className="feed-control" onClick={action}>{label}<ChevronRight size={15}/></button>}
 </div>
}

export default function LessonFeed({catalog,state,update,mode,scope,setScope,rows,selected,queues,visible,filter,choose,go,watch}){
 const reset=()=>{
  choose('all');
  if(state.preferences.feedMinutes||state.preferences.feedOrder&&state.preferences.feedOrder!=='smart')
   update(s=>({...s,preferences:{...s.preferences,feedOrder:'smart',feedMinutes:0}}));
 };
 const options=[...new Set(['Semester 3','Semester 4','Semester 5','Semester 6','Semester 7','Semester 8',...rows.map(r=>r.collection).filter(Boolean)])];
 return <section className="lesson-feed" aria-label={selected?'Video suggestions':'Recommended lessons'}>
  <div className="feed-bar">
   <div className="feed-categories" role="group" aria-label="Video categories">
    {[['classes','Classes',GraduationCap],['labs','Labs & workshops',FlaskConical]].map(([key,label,Icon])=>
     <button key={key} aria-pressed={mode===key} aria-label={label} onClick={()=>{
      if(key===mode)return;
      choose('all');go('overview',selected?{watch:selected.id,mode:key}:{mode:key});
     }}><Icon size={17}/>{key==='labs'?<>Labs<span> &amp; workshops</span></>:label}</button>)}
   </div>
   <div className="feed-semester">
    <select aria-label="Video semester" value={scope} onChange={e=>{setScope(e.target.value);choose('all')}}>
     {options.map(c=><option key={c}>{c}</option>)}
    </select><ChevronDown size={15}/>
   </div>
   <span className="feed-space"/>
   <ModulePicker catalog={catalog} state={state} update={update} scope={scope} mode={mode} selected={selected}/>
   <LessonFilters prefs={state.preferences} update={update} filter={filter} choose={choose} reset={reset}/>
  </div>
  <span className="sr-only" role="status">{visible.length} {visible.length===1?'lesson':'lessons'} in {scope}</span>
  <div key={selected?.id||'feed'} className="video-grid-flow">
   {visible.length?<div className="video-study-grid">
    {visible.map(g=><LessonCard group={g} key={g.choices[0].key} watch={watch}/>)}
   </div>:<EmptyLessons {...{queues,scope,mode,filter,selected,go,reset}} prefs={state.preferences} hidden={catalog.classroom?.policy?.hidden||[]}/>}
  </div>
 </section>
}
