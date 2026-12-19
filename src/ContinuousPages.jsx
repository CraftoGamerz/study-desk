import {reducedMotion} from './accessibility.mjs';
import React,{useEffect,useRef,useState} from 'react';
import PdfPage from './PdfPage.jsx';
function Page({doc,pdf,number,width,zoom,tone,state,update,onVisible,mode,setMode,onNavigateDestination}){
 const ref=useRef(null),[visible,setVisible]=useState(false),[ratio,setRatio]=useState(1.414);
 useEffect(()=>{let alive=true;const observer=new IntersectionObserver(entries=>{const e=entries[0];setVisible(e.isIntersecting);if(e.isIntersecting)doc.getPage(number).then(p=>{if(alive){const v=p.getViewport({scale:1});setRatio(v.height/v.width);}});},{rootMargin:'700px'});observer.observe(ref.current);return()=>{alive=false;observer.disconnect();};},[doc,number]);
 return <section ref={ref} className='continuous-page' aria-label={'Page '+number} data-pdf-page={number} style={{minHeight:width*zoom*ratio}}>{visible?<PdfPage doc={doc} pdf={pdf} page={number} width={width} zoom={zoom} tone={tone} state={state} update={update} mode={mode} setMode={setMode} onNavigateDestination={onNavigateDestination}/>:<div className='page-placeholder' style={{width:width*zoom,height:width*zoom*ratio}}/>}</section>;
}
export default function ContinuousPages({doc,pdf,width,zoom,tone,state,update,onVisible,target,mode,setMode,onNavigateDestination}){
 const root=useRef(null),settled=useRef(null);
 useEffect(()=>{
  const list=root.current,pane=list.closest('.reader-fullscreen,.pdf-study-drawer'),controls=list.closest('.reader-main')?.querySelector('.reader-controls');
  let frame=0;
  const measure=()=>{
   frame=0;
   const top=Math.max(0,controls?.getBoundingClientRect().bottom||0);
   const bottom=Math.min(innerHeight,pane?.getBoundingClientRect().bottom??innerHeight);
   if(bottom<=top)return;
   const line=top+Math.min(95,(bottom-top)*.26);
   let lo=0,hi=list.children.length-1;
   while(lo<hi){const middle=(lo+hi)>>1;if(list.children[middle].getBoundingClientRect().bottom<line)lo=middle+1;else hi=middle;}
   const page=list.children[lo];if(page&&page.getBoundingClientRect().top<bottom&&page.getBoundingClientRect().bottom>top)onVisible(lo+1);
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure)};
  const observer=new ResizeObserver(schedule);observer.observe(list);
  document.addEventListener('scroll',schedule,true);window.addEventListener('resize',schedule);
  return()=>{observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener('scroll',schedule,true);window.removeEventListener('resize',schedule)};
 },[doc,onVisible]);

 useEffect(()=>{if(settled.current===target)return;let cancelled=false,frame=0;const timer=setTimeout(async()=>{const el=root.current?.querySelector('[data-pdf-page="'+target.page+'"]');if(!el)return;let pageOffset=0,focusRatio=.16;if(target.point&&Number.isFinite(target.point.y)){try{const page=await doc.getPage(target.page);if(cancelled)return;const base=page.getViewport({scale:1}),viewport=page.getViewport({scale:width/base.width*zoom}),point=viewport.convertToViewportPoint(Number.isFinite(target.point.x)?target.point.x:0,target.point.y);if(Number.isFinite(point[1])){pageOffset=Math.max(0,Math.min(viewport.height,point[1]));focusRatio=.42;}}catch{}}
   if(cancelled)return;const pane=el.closest('.reader-fullscreen,.pdf-study-drawer'),rect=el.getBoundingClientRect(),viewTop=pane?pane.getBoundingClientRect().top:0,viewHeight=pane?pane.clientHeight:window.innerHeight,current=pane?pane.scrollTop:window.scrollY,pageTop=current+rect.top-viewTop;let destination;
   const toolbar=el.closest('.reader-main')?.querySelector('.reader-controls');
   const header=pane&&!pane.classList.contains('reader-fullscreen')?pane.querySelector('.material-drawer-heading')?.offsetHeight||0:0;
   const inset=(toolbar?.offsetHeight||0)+(pane?header:document.querySelector('.topbar')?.offsetHeight||0);
   destination=pageTop+pageOffset-(target.point?inset+(viewHeight-inset)*focusRatio:inset+6);
   if(target.page===1&&pane&&!target.point)destination=0;
   settled.current=target;
   const max=pane?Math.max(0,pane.scrollHeight-pane.clientHeight):Math.max(0,document.documentElement.scrollHeight-window.innerHeight);destination=Math.max(0,Math.min(max,destination));const setScroll=value=>{if(pane)pane.scrollTop=value;else window.scrollTo(0,value);};
   if(target.smooth===false||reducedMotion()||Math.abs(destination-current)<2){setScroll(destination);return;}
   const start=current,distance=destination-start,duration=380;let startedAt=null;const step=now=>{if(cancelled)return;if(startedAt===null)startedAt=now;const progress=Math.min(1,(now-startedAt)/duration),eased=1-Math.pow(1-progress,3);setScroll(start+distance*eased);if(progress<1)frame=requestAnimationFrame(step);};frame=requestAnimationFrame(step);
  },90);return()=>{cancelled=true;clearTimeout(timer);if(frame)cancelAnimationFrame(frame);};},[doc,target,width,zoom]);
 return <div ref={root} className='continuous-pages'>{Array.from({length:doc.numPages},(_,i)=><Page key={i+1} doc={doc} pdf={pdf} number={i+1} width={width} zoom={zoom} tone={tone} state={state} update={update} mode={mode} setMode={setMode} onVisible={onVisible} onNavigateDestination={onNavigateDestination}/>)}</div>;
}
