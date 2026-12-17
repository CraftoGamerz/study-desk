import React,{useLayoutEffect,useRef,useState} from 'react';
import {clock} from './lessons.mjs';

function topicAt(topics,seconds,title){
 for(const topic of topics){
  const range=topic.ranges.find(r=>seconds>=r.start&&seconds<r.end);
  if(range)return range.label;
 }
 return title?'Lesson · '+title:'';
}

function TopicPreview({seconds,duration,label}){
 const popup=useRef(null);
 const fraction=useRef(0),update=useRef(null);
 useLayoutEffect(()=>{
  const node=popup.current,track=node.parentElement;
  const frame=track.closest('.lesson-transport')||track;
  function place(){
   const bounds=frame.getBoundingClientRect(),bar=track.getBoundingClientRect();
   const half=node.offsetWidth/2+6;
   const x=bar.left+bar.width*fraction.current;
   node.style.left=(Math.max(bounds.left+half,Math.min(x,bounds.right-half))-bar.left)+'px';
  }
  update.current=place;
  const observer=new ResizeObserver(place);
  observer.observe(node);
  observer.observe(frame);
  observer.observe(track);
  return ()=>observer.disconnect();
 },[]);
 useLayoutEffect(()=>{
  fraction.current=seconds/duration;
  update.current();
 },[seconds,duration,label]);
 return <div className="lesson-preview" ref={popup} aria-hidden="true">
  <time>{clock(seconds)}</time><span>{label}</span>
 </div>;
}

export default function LessonTimeline({record,ready,command,topics=[],title}){
 const [keyboard,setKeyboard]=useState(false);
 const {duration=0,position=0,ranges=[]}=record;
 const [preview,setPreview]=useState(null);
 const [drag,setDrag]=useState(null);
 const pointer=useRef(null);
 const previous=useRef(position);
 const enabled=ready&&duration>0;
 const advance=position-previous.current;
 const follow=drag===null&&advance>=0&&advance<1.5;
 useLayoutEffect(()=>{previous.current=position},[position]);
 const time=drag??position;
 const hover=drag??preview??(keyboard?time:null);
 const percent=value=>duration?Math.max(0,Math.min(100,100*value/duration))+'%':'0%';

 function point(event){
  const rect=event.currentTarget.parentElement.getBoundingClientRect();
  return Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width))*duration;
 }
 function start(event){
  if(!enabled||event.button!==0||pointer.current!==null)return;
  event.preventDefault();
  setKeyboard(false);
  event.currentTarget.focus({preventScroll:true});
  event.currentTarget.setPointerCapture(event.pointerId);
  pointer.current=event.pointerId;
  setDrag(point(event));
 }
 function clear(){
  pointer.current=null;
  setDrag(null);
  setPreview(null);
 }
 function finish(event){
  if(pointer.current!==event.pointerId)return;
  const value=point(event);
  clear();
  command.current?.('seekTo',value);
 }
 function key(event){
  if(event.key==='Escape'){setKeyboard(false);clear();return}
  if(pointer.current===null){setKeyboard(true);setPreview(null)}
  if(event.key==='Home'||event.key==='End'){
   event.preventDefault();
   command.current?.('seekTo',event.key==='Home'?0:duration);
   return;
  }
  const step=event.shiftKey?10:5;
  const targets={ArrowLeft:-step,ArrowDown:-step,ArrowRight:step,ArrowUp:step,PageUp:30,PageDown:-30};
  if(Object.hasOwn(targets,event.key)){
   event.preventDefault();
   command.current?.('seek',targets[event.key]);
  }
 }

 return <div className="lesson-timeline">
  <span>{clock(time)}</span>
  <div className="lesson-track" data-follow={follow} data-dragging={drag!==null} data-enabled={enabled}>
   <div className="lesson-track-line" aria-hidden="true">
    {ranges.map(([from,to])=><i key={from} style={{left:percent(from),width:percent(to-from)}}/>)}
    <b style={{width:percent(time)}}/>
   </div>
   <div className="lesson-thumb" style={{left:percent(time)}}/>
   {enabled&&hover!==null&&<>
    <div className="lesson-pointer" aria-hidden="true" style={{left:percent(hover)}}/>
    <TopicPreview seconds={hover} duration={duration} label={topicAt(topics,hover,title)}/>
   </>}
   <input type="range" aria-label="Seek video" aria-valuetext={clock(time)+' of '+clock(duration)+' '+topicAt(topics,time,title)}
    disabled={!enabled} min={0} max={duration||1} step="any" value={time}
    onFocus={event=>setKeyboard(event.currentTarget.matches(':focus-visible'))}
    onBlur={()=>setKeyboard(false)}
    onPointerDown={start} onPointerUp={finish} onPointerCancel={clear} onLostPointerCapture={clear}
    onPointerLeave={()=>setPreview(null)}
    onPointerMove={event=>{
     if(pointer.current===event.pointerId)setDrag(point(event));
     else if(event.pointerType!=='touch'){setKeyboard(false);setPreview(point(event))}
    }}
    onKeyDown={key} onChange={event=>{
     if(pointer.current===null)command.current?.('seekTo',event.target.valueAsNumber);
    }}/>
  </div>
  <span>{duration?clock(duration):'–:––'}</span>
 </div>;
}
