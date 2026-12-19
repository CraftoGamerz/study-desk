import {reducedMotion} from './accessibility.mjs';
import {readDevice,changeDevice} from './devicePreferences.mjs';
import {lessonGuide,openingSecond} from './lessonGuide.mjs';
import {clock} from './lessons.mjs';
import LessonTimeline from './LessonTimeline.jsx';
import {SkipForward,Columns2} from 'lucide-react';
import {PanelRight,Maximize2,Minimize2,X,Check,CheckCheck,NotebookPen,ExternalLink,Ellipsis,Search} from 'lucide-react';
import {createRateRestorer} from './playbackRate.mjs';
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {primaryVideo,videoKey,markTask} from './studyFlow.mjs';
import {applyPlayback,playbackSample,coverage,thresholds,markRevised,completeVideo} from './videoStudy.mjs';
let apiPromise;
function loadAPI(){if(window.YT?.Player)return Promise.resolve(window.YT);if(apiPromise)return apiPromise;apiPromise=new Promise((resolve,reject)=>{const timer=setTimeout(()=>{apiPromise=null;reject(Error('YouTube is taking too long to connect. Check your connection, then retry.'));},20000);const previous=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);previous?.();resolve(window.YT);};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{clearTimeout(timer);apiPromise=null;script.remove();reject(Error('Could not load YouTube. Check your connection.'));};document.head.appendChild(script);});return apiPromise;}
export default function YouTubePlayer({openingCard,nextLesson,watchNext,reading,row,catalog,state,update,onClose,pausedForSwitch=false,materialsOpen=false,onToggleMaterials,cinema=false,onCinema}){

 const guide=useMemo(()=>lessonGuide(catalog,row),[catalog,row.id]);
 const [ready,setReady]=useState(false);
 const screen=useRef(null);
 const [poster,setPoster]=useState(()=>openingCard.current?.id===row.id?openingCard.current.src:null);
 useLayoutEffect(()=>{
  const card=openingCard.current;
  openingCard.current=null;
  window.scrollTo({top:0,behavior:'instant'});
  const node=screen.current;
  if(card?.id!==row.id||!node.animate||reducedMotion())return;
  const start=card.rect,end=node.getBoundingClientRect();
  if(!start.width||!end.width||start.bottom<=0||start.top>=innerHeight)return;
  const dx=start.left+start.width/2-(end.left+end.width/2);
  const dy=start.top+start.height/2-(end.top+end.height/2);
  const motion=node.animate([
   {transform:`translate(${dx}px,${dy}px) scale(${start.width/end.width},${start.height/end.height})`},
   {transform:'none'}
  ],{duration:330,easing:'cubic-bezier(.2,.75,.2,1)'});
  return ()=>motion.cancel();
 },[row.id,openingCard]);
 const desiredRate=useRef(state.preferences.device?.speed??readDevice().speed),command=useRef(null),[speed,setSpeed]=useState(desiredRate.current),[rates,setRates]=useState([.25,.5,.75,1,1.25,1.5,1.75,2]);
 const playerRef=useRef(null),host=useRef(null),current=useRef({state,catalog,update,row}),record=useRef(state.videoStudy?.videos?.[videoKey(primaryVideo(row))]||{position:0,duration:0,watchedSeconds:0,ranges:[]}),[display,setDisplay]=useState(record.current),[message,setMessage]=useState('Connecting to YouTube…'),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 current.current={state,catalog,update,row};const id=videoKey(primaryVideo(row)),status=state.progress[row.id]?.status||'todo',limits=thresholds(display.duration,state.preferences);
 useEffect(()=>{if(pausedForSwitch)playerRef.current?.pauseVideo?.();},[pausedForSwitch]);
 useEffect(()=>{let alive=true,player,interval,previous,lastSave=0,lastPosition=record.current.position||0,readyTimer,rateTimer,intendedPlaying=false,pendingSeek=null,seekAt=0,lastRateRestore=0,rateRestorer;setReady(false);setError('');setMessage('Connecting to YouTube…');
 const save=(automate=true)=>{if(!record.current.duration)return;const c=current.current,snapshot={...record.current,ranges:record.current.ranges.map(r=>[...r])};c.update(s=>automate?applyPlayback(s,c.catalog,c.row,snapshot):({...s,videoStudy:{...s.videoStudy,videos:{...s.videoStudy?.videos,[id]:snapshot}}}));lastSave=Date.now();};
 const restoreRate=()=>{if(alive)rateRestorer?.restore();};
 const reconcileRate=restoreRate;
 const sample=()=>{if(!player?.getCurrentTime)return;try{const playing=player.getPlayerState()===1,rawPosition=player.getCurrentTime(),duration=player.getDuration();
 if(!duration)return;
 if(pendingSeek!==null){
  if(Math.abs(rawPosition-pendingSeek)>=1&&Date.now()-seekAt<=2500)return;
  pendingSeek=null;
  previous=null;
  if([0,1,2].includes(player.getPlayerState()))intendedPlaying=playing;
 }
 const position=rawPosition;
 if(player.getVideoData?.().video_id&&player.getVideoData().video_id!==id){player.pauseVideo();setError('This is a different video. Choose it from your study list to track it.');return;}const actualRate=player.getPlaybackRate();if(actualRate!==desiredRate.current&&Date.now()-lastRateRestore>1000){lastRateRestore=Date.now();restoreRate();}if(!rateRestorer?.correcting())setSpeed(actualRate);const tick={position,duration,playing:playing&&pendingSeek===null,visible:!document.hidden,at:Date.now(),rate:player.getPlaybackRate()};record.current=playbackSample(record.current,previous,tick);previous=tick;setDisplay({...record.current});const limit=thresholds(duration,current.current.state.preferences),p=current.current.state.progress[row.id],transition=!['done','revise'].includes(p?.status)&&!p?.revisedAt&&((p?.status!=='doing'&&p?.status!=='done'&&record.current.watchedSeconds>=limit.start)||(p?.status!=='done'&&coverage(record.current)>=limit.finish&&record.current.watchedSeconds>=limit.start));if(position!==lastPosition&&(Date.now()-lastSave>=10000||transition)){save();lastPosition=position;}}catch{}};
 const setRate=value=>{if(!player?.getAvailablePlaybackRates)return;const available=player.getAvailablePlaybackRates();if(!available.includes(value))return;previous=null;desiredRate.current=value;setSpeed(value);changeDevice('speed',value);player.setPlaybackRate(value);};
 command.current=(action,value)=>{if(!player?.getPlayerState)return;if(action==='toggle'){
  intendedPlaying=!intendedPlaying;
  if(intendedPlaying)player.playVideo();
  else player.pauseVideo();
 }
 if(action==='seek'||action==='seekTo'){
  const duration=player.getDuration();
  if(!duration||!Number.isFinite(value))return;
  previous=null;
  const target=action==='seekTo'?value:(pendingSeek??player.getCurrentTime())+value;
  const next=Math.max(0,Math.min(duration,target));
  pendingSeek=next;
  seekAt=Date.now();
  record.current={...record.current,duration,position:next,updatedAt:new Date().toISOString()};
  setDisplay(record.current);
  player.seekTo(next,true);
  if(!intendedPlaying)player.pauseVideo();
  save(false);
 }
 if(action==='rate')setRate(value);if(action==='faster'||action==='slower'){const available=player.getAvailablePlaybackRates(),index=available.indexOf(player.getPlaybackRate()),next=Math.max(0,Math.min(available.length-1,index+(action==='faster'?1:-1)));setRate(available[next]);}};
 const keys=e=>{
  if(e.target?.closest?.('button:focus-visible,summary:focus-visible,a:focus-visible'))return;
  if(e.target?.matches?.('.lesson-track input')&&e.code==='Space'){
  e.preventDefault();
  if(!e.repeat)command.current?.('toggle');
  return;
 }
 if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target?.closest?.('input,textarea,select,[contenteditable=true],dialog[open],#row-dialog,.player-overflow-menu,.lesson-materials button,.material-drawer-heading button')||window.getSelection()?.toString())return;const action=e.code==='Space'?'toggle':e.key==='ArrowLeft'?'back':e.key==='ArrowRight'?'forward':e.key==='>'?'faster':e.key==='<'?'slower':null;if(!action)return;e.preventDefault();e.stopPropagation();if(e.repeat&&action==='toggle')return;command.current?.(action==='back'||action==='forward'?'seek':action,action==='back'?-5:5);};
 const external=e=>command.current?.(e.detail.action,e.detail.value);window.addEventListener('study-player-command',external);document.addEventListener('keydown',keys,true);
 loadAPI().then(YT=>{if(!alive)return;const mount=document.createElement('div');host.current.replaceChildren(mount);readyTimer=setTimeout(()=>{if(alive)setError('The player could not connect. Retry or open this video on YouTube.');},20000);player=playerRef.current=new YT.Player(mount,{width:'100%',height:'100%',videoId:id,playerVars:{origin:location.origin,playsinline:1,rel:0,start:openingSecond(row,current.current.state,id)},events:{onReady:()=>{clearTimeout(readyTimer);if(alive){setReady(true);sample();setMessage('Press Play to begin. Only playback in this player is tracked.');player.getIframe()?.setAttribute('title',row.title);rateRestorer=createRateRestorer({player,preferred:()=>desiredRate.current,invalidate:()=>{previous=null;}});const available=player.getAvailablePlaybackRates();setRates(available);const preferred=available.includes(desiredRate.current)?desiredRate.current:1;setRate(preferred);interval=setInterval(sample,500);}},onPlaybackRateChange:e=>{if(!alive)return;previous=null;if(rateRestorer?.correcting())return;const rate=Number(e.data);if(rate===1&&desiredRate.current!==1){clearTimeout(rateTimer);if(Date.now()-lastRateRestore>500){rateTimer=setTimeout(()=>{if(alive){lastRateRestore=Date.now();restoreRate();}},80);}return;}desiredRate.current=rate;setSpeed(rate);changeDevice('speed',rate);},onStateChange:e=>{if(!alive)return;if(e.data===1)setPoster(null);if(pendingSeek===null&&[0,1,2].includes(e.data))intendedPlaying=e.data===1;if([1,2].includes(e.data))reconcileRate();setMessage(({1:'Playing · tracking watched sections',2:'Paused · progress saved',3:'Buffering · not counted',0:'Video ended',5:'Ready to play'})[e.data]||'Ready to play');sample();if(e.data!==1){save();previous=null;}},onError:e=>{clearTimeout(readyTimer);if(alive)setError(({100:'This video is unavailable.',101:'This creator does not allow embedded playback.',150:'This creator does not allow embedded playback.',153:'YouTube could not verify this browser’s player origin.'})[e.data]||'YouTube could not play this video.');}}});}).catch(e=>alive&&setError(e.message));
 const hide=()=>{if(document.hidden){player?.pauseVideo?.();previous=null;save();}};document.addEventListener('visibilitychange',hide);
 return()=>{alive=false;clearTimeout(readyTimer);clearTimeout(rateTimer);rateRestorer?.dispose();clearInterval(interval);document.removeEventListener('visibilitychange',hide);document.removeEventListener('keydown',keys,true);window.removeEventListener('study-player-command',external);command.current=null;if(player?.getCurrentTime)record.current={...record.current,position:pendingSeek??player.getCurrentTime(),updatedAt:new Date().toISOString()};save(false);player?.destroy?.();playerRef.current=null;};
 },[id,retry]);
 return <section className='panel study-player'>
 <div className="player-screen" ref={screen}>
  {poster&&!error&&<LessonPoster src={poster} id={id} ready={ready}/>}
  <div className="youtube-frame" ref={host}/>
 </div>
  <div className="lesson-transport">
  <LessonTimeline topics={guide} title={row.title} record={display} ready={ready&&!error} command={command}/>
  <div className="player-caption-controls transport-tools">
   {nextLesson&&<button className="lesson-next" aria-label={'Next lesson · '+nextLesson.title} title={'Next · '+nextLesson.title} onClick={()=>watchNext(nextLesson)}><SkipForward size={18}/></button>}<select aria-label='Playback speed' title='Playback speed' value={speed} onChange={e=>command.current?.('rate',Number(e.target.value))}>{rates.map(rate=><option key={rate} value={rate}>{rate}×</option>)}</select> <button className='cinema-control' title='Cinema mode' aria-label='Cinema mode' aria-pressed={cinema} onClick={onCinema}>{cinema?<Minimize2 size={20}/>:<Maximize2 size={20}/>}</button>
  </div>
 </div>
 <div className='player-caption'><div className='lesson-title'><p className='eyebrow'>{row.sheetName} · {row.module?'Module '+row.module:''}</p><h2>{row.title}</h2></div><div className='player-caption-controls'><div className='player-action-rail' role='toolbar' aria-label='Video actions'>
 <div className='player-tool-group' role='group' aria-label='Study resources'><button title='Study materials' aria-label='Study materials' aria-expanded={materialsOpen} onClick={onToggleMaterials}><PanelRight size={18}/><span>Materials</span></button>
 {reading&&<label className="split-choice" title="Split layout"><Columns2 size={17}/><select aria-label="Split layout" value={state.preferences.studySplit||'balanced'} onChange={e=>{const studySplit=e.target.value;update(s=>({...s,preferences:{...s.preferences,studySplit}}))}}>
 <option value="video">Larger video</option><option value="balanced">Balanced</option><option value="reader">Larger document</option></select></label>}

 </div><div className='player-tool-group' role='group' aria-label='Completion'><button title='Mark done' aria-label='Mark done' aria-pressed={status==='done'||status==='revise'} onClick={()=>update(s=>completeVideo(s,catalog,row))}><Check size={21}/></button>
 <button title='Mark revised' aria-label='Mark revised' aria-pressed={!!state.progress[row.id]?.revisedAt} onClick={()=>update(s=>markRevised(s,catalog,row,!state.progress[row.id]?.revisedAt))}><CheckCheck size={21}/></button>
 </div>
 </div><PlayerResourceMenu row={row}/></div></div>
 {!error&&<TopicGuide topics={guide} duration={display.duration} position={display.position}
  ready={ready} seek={value=>command.current?.('seekTo',value)}/>}
 {error&&<div role="alert" className="lesson-error"><span>{error}</span><button onClick={()=>setRetry(n=>n+1)}>Retry</button><a href={primaryVideo(row)} target="_blank" rel="noreferrer">YouTube ↗</a></div>}

 </section>;
}

function PlayerResourceMenu({row}){
 const [open,setOpen]=useState(false),root=useRef(null),trigger=useRef(null),first=useRef(null);
 useEffect(()=>{setOpen(false);},[row.id]);
 useEffect(()=>{if(!open)return;first.current?.focus({preventScroll:true});const outside=e=>{if(!root.current?.contains(e.target))setOpen(false);};const escape=e=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus({preventScroll:true});}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[open]);
 return <div className='player-overflow-menu' ref={root} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}><button ref={trigger} className='player-more' title='More options' aria-label='More video options' aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Ellipsis size={20}/></button>{open&&<div className='player-resource-popover' aria-label='Video resources'>
 <a ref={first} href={primaryVideo(row)} target='_blank' rel='noreferrer' onClick={()=>setOpen(false)}><ExternalLink size={18}/><span>Open on YouTube</span></a>
 <a href={'https://www.youtube.com/results?search_query='+encodeURIComponent(row.sheetName+' '+row.title)} target='_blank' rel='noreferrer' onClick={()=>setOpen(false)}><Search size={18}/><span>Search on YouTube</span></a>
 <a href={'#view=library&book='+row.bookId+'&sheet='+row.sheetId+'&row='+row.id} onClick={()=>setOpen(false)}><NotebookPen size={18}/><span>Topic notes</span></a>
 </div>}</div>;
}

function TopicGuide({topics,duration,position,ready,seek}){
 const sections=topics.flatMap(t=>t.ranges);
 const active=sections.find(range=>position>=range.start&&position<range.end);
 if(!sections.length&&topics.length<=1)return null;
 return <details className="topic-guide">
  <summary>Topics · {topics.length}{active?' — '+active.label:sections.length?' · '+sections.length+' timed sections':''}</summary>
  {topics.map(({name,ranges})=><div key={name}>
   <strong>{name}</strong>
   {ranges.length===0&&<small>Full lesson{duration?' · 0:00 – '+clock(duration):''}</small>}
   {ranges.map(({start,end,label})=><button key={start} disabled={!ready||!duration||start>=duration}
    aria-current={position>=start&&position<end?'true':undefined} onClick={()=>seek(start)}>
    <span>{clock(start)} – {clock(duration?Math.min(end,duration):end)}</span>{label}
   </button>)}
  </div>)}
 </details>;
}

function LessonPoster({src,id,ready}){
 const [sharp,setSharp]=useState(null);
 const [finished,setFinished]=useState(false);
 const [fade,setFade]=useState(false);
 useEffect(()=>{
  let active=true;
  const image=new Image();
  image.referrerPolicy='no-referrer';
  image.src='https://i.ytimg.com/vi/'+id+'/maxresdefault.jpg';
  image.decode().then(()=>{
   if(active&&image.naturalWidth>=640)setSharp(image.src);
  }).catch(()=>{}).finally(()=>{if(active)setFinished(true)});
  const timeout=setTimeout(()=>{active=false;setFinished(true)},3500);
  return ()=>{active=false;clearTimeout(timeout)};
 },[id]);
 useEffect(()=>{
  if(!ready||!finished)return;
  const timer=setTimeout(()=>setFade(true),220);
  return ()=>clearTimeout(timer);
 },[ready,finished]);
 const [removed,setRemoved]=useState(false);
 useEffect(()=>{
  if(!fade)return;
  const timer=setTimeout(()=>setRemoved(true),200);
  return ()=>clearTimeout(timer);
 },[fade]);
 if(removed)return null;
 return <div className="lesson-poster" data-fade={fade} aria-hidden="true">
  <img src={src} referrerPolicy="no-referrer" alt=""/>
  {sharp&&<img src={sharp} referrerPolicy="no-referrer" alt=""/>}
 </div>;
}
