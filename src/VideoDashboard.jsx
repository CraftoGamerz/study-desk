import LessonMaterials from './LessonMaterials.jsx';
import './watch.css';
import ModulePicker from './ModulePicker.jsx';
import {ResetFilters} from './WorkspaceControls.jsx';
import {clock} from './lessons.mjs';
import {X,ExternalLink,ArrowLeft} from 'lucide-react';
import StudyMaterialTabs from './StudyMaterialTabs.jsx';
import ActiveReading from './ActiveReading.jsx';
import PdfDrawer from './PdfDrawer.jsx';
import PdfPreview from './PdfPreview.jsx';
import {relatedMaterials} from './relatedMaterials.mjs';
import {resumePage} from './bookFiles.mjs';
import React,{useMemo,useState,useEffect,useRef} from 'react';
import {tasksOf} from './model.mjs';
import {primaryVideo,videoKey,isLab} from './studyFlow.mjs';
import {subjectQueues,coverage,completeVideo,keepVideo} from './videoStudy.mjs';
import VideoThumbnail from './VideoThumbnail.jsx';
import YouTubePlayer from './YouTubePlayer.jsx';
const PRACTICE_CHANNEL='study-desk-practice';
const PRACTICE_LOCATION_KEY='study-desk-practice-locations-v3';
function practiceLocationKey(sourceId,semester,subject){return [sourceId,semester,String(subject||'').trim().toLowerCase()].join('|');}
function readPracticeLocation(sourceId,semester,subject){try{const all=JSON.parse(localStorage.getItem(PRACTICE_LOCATION_KEY)||'{}'),value=all[practiceLocationKey(sourceId,semester,subject)];return value&&((typeof value.anchorId==='string'&&/^[\w-]{1,100}$/.test(value.anchorId))||(Number.isFinite(value.scrollY)&&value.scrollY>0))?value:null;}catch{return null;}}
function savePracticeLocation(sourceId,semester,subject,location){if(!sourceId||!semester||!subject||typeof subject!=='string'||subject.length>200||!location||typeof location!=='object')return;const anchorId=typeof location.anchorId==='string'&&/^[\w-]{1,100}$/.test(location.anchorId)?location.anchorId:'',articleIndex=Number.isInteger(location.articleIndex)&&location.articleIndex>=0&&location.articleIndex<1000?location.articleIndex:null,offset=Number.isFinite(location.offset)&&Math.abs(location.offset)<5000?location.offset:null,scrollY=Number.isFinite(location.scrollY)&&location.scrollY>=0&&location.scrollY<=10000000?location.scrollY:null;if(!anchorId&&scrollY===null)return;try{const all=JSON.parse(localStorage.getItem(PRACTICE_LOCATION_KEY)||'{}');all[practiceLocationKey(sourceId,semester,subject)]={anchorId,articleIndex,offset,scrollY,updatedAt:Date.now()};localStorage.setItem(PRACTICE_LOCATION_KEY,JSON.stringify(all));}catch{}}
export default function VideoDashboard({catalog,state,update,route,go,scope,setScope,sources=[]}){
 const openingCard=useRef(null);
 const cinema=state.preferences?.cinemaMode===true;
 const toggleCinema=()=>update(s=>({...s,preferences:{...s.preferences,cinemaMode:!s.preferences?.cinemaMode}}));
 const rows=useMemo(()=>tasksOf(catalog),[catalog]),selected=rows.find(r=>r.id===route.get('watch')&&primaryVideo(r)),[materialsOpen,setMaterialsOpen]=useState(false),[pending,setPending]=useState(null),[reading,setReading]=useState(null),[materialSemester,setMaterialSemester]=useState(()=>selected?.collection||state.preferences?.defaultSemester||'Semester 3'),[practiceSubject,setPracticeSubject]=useState(()=>selected?.sheetName||''),dialog=useRef(null),practiceFrame=useRef(null),practiceSubjectRef=useRef(selected?.sheetName||'');
 const setPracticeFocus=subject=>{const next=typeof subject==='string'?subject.trim().slice(0,200):'';practiceSubjectRef.current=next;setPracticeSubject(next);};
 useEffect(()=>{if(pending)dialog.current?.showModal();else dialog.current?.close();},[pending]);
 const finishSwitch=done=>{update(s=>done?completeVideo(s,catalog,selected):keepVideo(s,catalog,selected));const next=pending;setPending(null);go('overview',{watch:next.id,mode:isLab(next)?'labs':'classes'});};
 const materials=useMemo(()=>relatedMaterials(catalog,selected),[catalog,selected]),openPdf=p=>setReading({kind:'pdf',id:p.id,page:resumePage(p,state)}),readingPdf=reading?.kind==='pdf'?catalog.pdfs.find(p=>p.id===reading.id):null,practiceSource=sources.find(s=>s.practice&&s.collection===materialSemester),materialPdfs=useMemo(()=>catalog.pdfs.filter(p=>p.collection===materialSemester&&!p.historical),[catalog.pdfs,materialSemester]),semesterOptions=useMemo(()=>[...new Set(['Semester 3','Semester 4','Semester 5','Semester 6','Semester 7','Semester 8',...catalog.pdfs.map(p=>p.collection).filter(c=>/^Semester \d+$/.test(c))])],[catalog.pdfs]);
 useEffect(()=>{if(!selected)return;setMaterialSemester(selected.collection);setPracticeFocus(selected.sheetName);const nextSource=sources.find(s=>s.practice&&s.collection===selected.collection);setReading(current=>current?.kind==='web'&&nextSource?{kind:'web',sourceId:nextSource.id}:null);},[selected?.id]);
 const sendPracticeFocus=()=>{if(reading?.kind!=='web'||!reading.sourceId||!practiceSubjectRef.current)return;const saved=readPracticeLocation(reading.sourceId,materialSemester,practiceSubjectRef.current);practiceFrame.current?.contentWindow?.postMessage({channel:PRACTICE_CHANNEL,version:1,type:'focus',semester:materialSemester,subject:practiceSubjectRef.current,location:saved},'*');};
 useEffect(()=>{if(reading?.kind==='web')sendPracticeFocus();},[reading?.kind,reading?.sourceId,materialSemester,practiceSubject]);
 useEffect(()=>{const onMessage=e=>{if(e.source!==practiceFrame.current?.contentWindow||!['null',location.origin].includes(e.origin))return;const data=e.data;if(!data||data.channel!==PRACTICE_CHANNEL||data.version!==1||typeof data.type!=='string')return;const sourceId=reading?.kind==='web'?reading.sourceId:'';if(!sourceId)return;if(data.type==='location'&&typeof data.subject==='string')savePracticeLocation(sourceId,materialSemester,data.subject,data.location);if(data.type==='focus'&&typeof data.subject==='string'){if(typeof data.previousSubject==='string')savePracticeLocation(sourceId,materialSemester,data.previousSubject,data.location);setPracticeFocus(data.subject);}};window.addEventListener('message',onMessage);return()=>window.removeEventListener('message',onMessage);},[reading?.kind,reading?.sourceId,materialSemester]);
 useEffect(()=>{window.dispatchEvent(new CustomEvent('study-materials',{detail:materialsOpen&&!!selected}));return()=>window.dispatchEvent(new CustomEvent('study-materials',{detail:false}));},[materialsOpen,!!selected]);
 useEffect(()=>{const close=()=>{setMaterialsOpen(false);setReading(null);};window.addEventListener('study-close-materials',close);return()=>window.removeEventListener('study-close-materials',close);},[]);
 useEffect(()=>{const choose=e=>{const row=rows.find(r=>r.id===e.detail);if(row)watch(row);};window.addEventListener('study-watch-request',choose);return()=>window.removeEventListener('study-watch-request',choose);});

 const mode=route.get('mode')||(selected&&isLab(selected)?'labs':'classes');
 useEffect(()=>{if(selected)setScope(selected.collection);},[selected?.id]);
 const closeMaterials=()=>{setReading(null);setMaterialsOpen(false);requestAnimationFrame(()=>document.querySelector('.player-caption [aria-label="Study materials"]')?.focus({preventScroll:true}))};
 useEffect(()=>{
  if(!materialsOpen||!selected||reading?.kind==='pdf')return;
  const key=e=>{
   if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open],.player-resource-popover,.desk-account[open]'))return;
   if(reading)setReading(null);else closeMaterials();
  };
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[materialsOpen,reading,selected?.id]);
 const [filter,choose]=useState('all');
 const queues=useMemo(()=>subjectQueues(catalog,state,scope==='All collections'?(state.preferences?.defaultSemester||'Semester 3'):scope,mode,selected),[catalog,state,scope,mode,selected]),filtered=queues.filter(g=>g.next),reserved=new Set(),visible=filter==='all'?filtered:filtered.flatMap(group=>{
  const choices=group.choices.filter(e=>!reserved.has(e.key)&&(filter==='doing'?e.doing:e.due));
  if(choices.length)reserved.add(choices[0].key);
  return choices.length?[{...group,next:choices[0].row,reason:filter==='doing'?'Resume':'Review due',choices}]:[];
 }),watch=(r,event)=>{
  const thumbnail=event?.currentTarget.closest('.video-study-card')?.querySelector('.video-thumbnail');
  openingCard.current=thumbnail?{id:r.id,rect:thumbnail.getBoundingClientRect(),src:thumbnail.querySelector('img')?.currentSrc}:null;
  if(selected&&state.progress[selected.id]?.status==='doing'&&videoKey(primaryVideo(selected))!==videoKey(primaryVideo(r)))setPending(r);else go('overview',{watch:r.id,mode:isLab(r)?'labs':'classes'});};
 return <section className='video-dashboard'><dialog ref={dialog} className='switch-dialog' aria-labelledby='switch-title' onCancel={()=>setPending(null)}><h2 id='switch-title'>Before the next video</h2><p>How would you like to leave {selected?.title}?</p><div className='switch-choices'><button className='button primary' onClick={()=>finishSwitch(true)}>Done watching</button><button className='button secondary' onClick={()=>finishSwitch(false)}>Keep in progress</button></div><button className='text-button' onClick={()=>setPending(null)}>Cancel · stay here</button></dialog>{selected&&<div data-split={state.preferences.studySplit||'balanced'} className={'watch-workspace'+(cinema?' cinema-mode':'')+(materialsOpen?' materials-open':'')+(reading?' reading-open':'')}><div className='watch-primary'><YouTubePlayer openingCard={openingCard} nextLesson={queues.find(g=>g.id===selected.sheetId)?.next} watchNext={watch} reading={!!reading} cinema={cinema} onCinema={toggleCinema} materialsOpen={materialsOpen} onToggleMaterials={()=>materialsOpen?closeMaterials():setMaterialsOpen(true)} key={selected.id} pausedForSwitch={!!pending||!!reading} row={selected} catalog={catalog} state={state} update={update} onClose={()=>go('overview',{mode})}/></div> {materialsOpen&&<LessonMaterials key={selected.sheetId+materialSemester} hidden={!!reading}
    selected={selected} semester={materialSemester} options={semesterOptions} pdfs={materialPdfs} materials={materials}
    changeSemester={setMaterialSemester} practiceSource={practiceSource} openPdf={openPdf} state={state} update={update} go={go}
    practice={()=>{setPracticeFocus(materialSemester===selected.collection?selected.sheetName:'');setReading({kind:'web',sourceId:practiceSource.id})}}
    close={closeMaterials}/>}{readingPdf&&<PdfDrawer pdf={readingPdf} page={reading.page} setPage={page=>setReading(r=>({...r,page}))} onClose={()=>setReading(null)} catalog={catalog} state={state} update={update} practiceSource={practiceSource} onSelectPractice={()=>{setPracticeFocus(selected.collection===materialSemester?selected.sheetName:'');setReading({kind:'web',sourceId:practiceSource.id});}}/ >}{reading?.kind==='web'&&<aside className='pdf-study-drawer web-practice-drawer' role='dialog' aria-label='Expandable module practice'><div className='drawer-heading material-drawer-heading'><strong className='drawer-title' title={practiceSubject||sources.find(s=>s.id===reading.sourceId)?.label||materialSemester+' · Mock test'}>{practiceSubject||sources.find(s=>s.id===reading.sourceId)?.label||materialSemester+' · Mock test'}</strong><div className='drawer-header-tools'><StudyMaterialTabs active='practice' className='compact' onSelectPdfs={()=>{setReading(null);}}/><div className='drawer-actions drawer-icon-actions'><button type='button' className='drawer-icon-action' title='Open practice page in a new tab' aria-label='Open practice page in a new tab' onClick={()=>window.open('/api/practice/'+reading.sourceId+'/web/index.html?subject='+encodeURIComponent(practiceSubject)+'&semester='+encodeURIComponent(materialSemester),'_blank','noopener,noreferrer')}><ExternalLink size={17}/></button><button type='button' className='drawer-icon-action' title='Close mock test' aria-label='Close mock test' onClick={()=>setReading(null)}><X size={18}/></button></div></div></div><iframe key={reading.sourceId} ref={practiceFrame} onLoad={sendPracticeFocus} title={practiceSubject?practiceSubject+' mock test':materialSemester+' expandable mock test'} sandbox='allow-scripts' src={'/api/practice/'+reading.sourceId+'/web/index.html?v='+encodeURIComponent(sources.find(s=>s.id===reading.sourceId)?.indexedAt||'')} loading='lazy'/></aside>}</div>}<div className='toolbar'><div className='segmented' aria-label='Video categories'>{[['classes','Classes'],['labs','Labs & workshops']].map(([key,label])=><button key={key} aria-pressed={mode===key} className={mode===key?'active':''} onClick={()=>{go('overview',{mode:key});}}>{label}</button>)}</div><select aria-label='Video semester' value={scope} onChange={e=>{setScope(e.target.value);}}>{[...new Set(['Semester 3','Semester 4','Semester 5','Semester 6','Semester 7','Semester 8',...rows.map(r=>r.collection)])].map(c=><option key={c}>{c}</option>)}</select>
<ModulePicker catalog={catalog} state={state} update={update} scope={scope==='All collections'?(state.preferences.defaultSemester||'Semester 3'):scope} mode={mode} selected={selected}/>
<select aria-label="Recommendation order"  value={state.preferences.feedOrder||'smart'} onChange={e=>{const feedOrder=e.target.value;update(s=>({...s,preferences:{...s.preferences,feedOrder}}))}}>
<option value="smart">For you</option><option value="syllabus">Syllabus order</option><option value="finish">Finish first</option></select>
<select aria-label="Time remaining" value={state.preferences.feedMinutes||0} onChange={e=>{const feedMinutes=Number(e.target.value);update(s=>({...s,preferences:{...s.preferences,feedMinutes}}))}}>
<option value="0">Any length</option>{[10,20,30,60].map(m=><option key={m} value={m}>Within {m} min</option>)}</select>
<select aria-label="Lesson status" value={filter} onChange={e=>choose(e.target.value)}><option value="all">All lessons</option><option value="doing">In progress</option><option value="due">Review due</option></select>
{(filter!=='all'||!!state.preferences.feedMinutes||!['smart',undefined].includes(state.preferences.feedOrder))&&<ResetFilters onClick={()=>{choose('all');update(s=>({...s,preferences:{...s.preferences,feedOrder:'smart',feedMinutes:0}}))}}/>}</div>
{!visible.length&&!!filtered.length&&<div className="empty"><button className="button secondary" onClick={()=>choose('all')}>No matches · Show all lessons</button></div>}
<div key={selected?.id||'feed'} className='video-grid-flow' aria-label='Subject video grid'><div className='video-study-grid'>
{visible.map(group=>{
 const row=group.next,[pick,...more]=group.choices;
 return <article className="video-study-card" key={pick.key}>
 <button className="video-card-open" style={{position:'relative'}} onClick={event=>watch(row,event)} aria-label={'Watch '+pick.title}>
 <VideoThumbnail url={primaryVideo(row)}/>
 {!!pick.duration&&<><span style={{position:'absolute',bottom:9,right:8,background:'#111e',color:'white',padding:'3px 6px',borderRadius:5,fontSize:12}}>{clock(pick.remaining)}{pick.duration!==pick.remaining?' left':pick.sections?.length?' focus':''}</span>
 <span style={{position:'absolute',bottom:0,left:0,height:3,background:'#ff6363',width:100*(1-pick.remaining/pick.duration)+'%'}}/></>}</button>
 <div className="video-card-body"><p className="eyebrow">{group.title} · {group.done}/{group.total} · {group.reason}</p>
 <h3><button className="text-button" onClick={event=>watch(row,event)}>{pick.title}</button></h3>
 <p className="small muted">{pick.channel} {row.module&&' · Module '+row.module}</p>
 <a className="text-button" href={'#view=library&book='+row.bookId+'&sheet='+row.sheetId+'&row='+row.id}>{row.title} ↗</a>
 {!!more.length&&<details style={{marginTop:8}}><summary style={{cursor:'pointer'}}>More in {group.title}</summary>{more.slice(0,3).map(e=><button style={{display:'block',textAlign:'left',marginTop:9}} className="text-button" key={e.key} onClick={()=>watch(e.row)}>{e.duration?clock(e.remaining)+' · ':''}{e.title}</button>)}</details>}</div></article>
})}</div>{!filtered.length&&<div className="empty">{state.preferences.feedMinutes?<button className="button secondary" onClick={()=>update(s=>({...s,preferences:{...s.preferences,feedMinutes:0}}))}>No lessons fit · Clear time limit</button>:queues.length?'No more unfinished lessons in this selection.':'No lessons connected for this selection.'}</div>}</div><ActiveReading catalog={catalog} state={state} scope={scope} related={materials.related}/></section>;
}

