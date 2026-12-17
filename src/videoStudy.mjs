import {watchRanges,studyTime} from './lessonGuide.mjs';
import {tasksOf,today} from './model.mjs';
import {primaryVideo,videoKey,isLab,markTask} from './studyFlow.mjs';
export const emptyVideoStudy=()=>({videos:{},subjects:{}});
export function mergeRanges(ranges){const sorted=ranges.filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b>a).sort((a,b)=>a[0]-b[0]),out=[];for(const [a,b] of sorted){const last=out.at(-1);if(last&&a<=last[1]+0.05)last[1]=Math.max(last[1],b);else out.push([a,b]);}return out.slice(0,2000);}
export function coverage(record){return (record?.ranges||[]).reduce((n,[a,b])=>n+b-a,0);}
export function thresholds(duration,prefs={}){return {start:Math.min(120,duration*0.8),finish:Math.max(0,duration-Math.min(prefs.watchEndSeconds??120,duration*0.2))};}
export function playbackSample(record={},previous,sample){
 const duration=Math.max(0,sample.duration||0),position=Math.max(0,Math.min(duration,sample.position||0)),next={position,duration,watchedSeconds:record.watchedSeconds||0,ranges:record.ranges||[],updatedAt:new Date().toISOString()};
 if(!previous||sample.rate!==previous.rate||!sample.visible||!previous.visible||!sample.playing||!previous.playing||!duration)return next;
 const wall=(sample.at-previous.at)/1000,delta=position-previous.position,rate=Math.max(0.25,Math.min(4,sample.rate||1));
 if(wall<=0||wall>5||delta<=0||delta>wall*rate+0.75)return next;
 next.watchedSeconds+=Math.min(wall,delta/rate);next.ranges=mergeRanges([...next.ranges,[Math.max(0,previous.position),position]]);return next;
}
export function applyPlayback(state,catalog,row,record){
 const id=videoKey(primaryVideo(row));if(!id)return state;const old=state.progress[row.id]||{status:'todo'},limits=thresholds(record.duration,state.preferences),enabled=state.preferences?.autoWatch!==false,completed=record.duration>0&&record.watchedSeconds>=limits.start&&coverage(record)>=limits.finish;
 let next={...state,videoStudy:{...(state.videoStudy||emptyVideoStudy()),videos:{...state.videoStudy?.videos,[id]:record},subjects:{...state.videoStudy?.subjects}}};
 if(enabled&&record.duration>0&&record.watchedSeconds>=limits.start){next.videoStudy.subjects[row.sheetId]={rowId:row.id,videoId:id,updatedAt:record.updatedAt};if(!['done','revise'].includes(old.status)&&!old.revisedAt){const status=completed?'done':'doing';if(old.status!==status)next=markTask(next,catalog,row.id,{status,watchAuto:true});}}
 return next;
}
export function completeVideo(state,catalog,row){const next=markTask(state,catalog,row.id,{status:'done',watchAuto:true});return {...next,videoStudy:{...(next.videoStudy||emptyVideoStudy()),subjects:{...next.videoStudy?.subjects,[row.sheetId]:{rowId:row.id,videoId:videoKey(primaryVideo(row)),updatedAt:new Date().toISOString()}}}};}
export function markRevised(state,catalog,row,value){return markTask(state,catalog,row.id,{...(value?{status:'done'}:{}),revisedAt:value?today():'',watchAuto:true});}
export function keepVideo(state,catalog,row){const next=completeVideo(state,catalog,row);return markTask(next,catalog,row.id,{status:'doing',revisedAt:'',watchAuto:true});}
import {addDays} from './model.mjs';
const cache=new WeakMap();
function lessons(catalog){
 if(cache.has(catalog))return cache.get(catalog);
 const groups=new Map();
 for(const row of tasksOf(catalog)){
  if(/^(career plan|mock practice|resource updates|practice summary)$/i.test(row.sheetName)||row.maxMarks!=null)continue;
  const key=videoKey(primaryVideo(row));if(!key)continue;
  if(!groups.has(row.sheetId))groups.set(row.sheetId,new Map());
  const group=groups.get(row.sheetId);
  const field=pattern=>row.cells.find(c=>pattern.test(row.headers?.[c.column]))?.value;
  const time=String(field(/^duration/i)||'');
  const duration=/^(?:\d+:){1,2}\d{2}$/.test(time)?time.split(':').reduce((t,v)=>t*60+Number(v),0):0;
  const existing=group.get(key);
  const entry={row,key,sections:watchRanges(row),index:existing?.index??group.size,duration,title:field(/^video [—-]/i)||row.title,channel:field(/^channel/i)};
  if(existing)existing.variants.push(entry);
  else group.set(key,{...entry,variants:[entry]});
 }
 const result=Array.from(groups.values(),g=>Array.from(g.values()));cache.set(catalog,result);return result;
}
const moduleName=e=>String(e.row.module??'').trim()||'Other';
export function moduleSubjects(catalog,scope,mode){
 return lessons(catalog).filter(([e])=>e.row.collection===scope&&isLab(e.row)===(mode==='labs')).map(entries=>{
  const {sheetId:id,sheetName:title}=entries[0].row;
  const modules=[...new Set(entries.flatMap(e=>e.variants.map(moduleName)))];
  return {id,title,modules};
 });
}
export const holdKey=(scope,mode)=>JSON.stringify([scope,mode]);
export function setModules(state,subjects,scope,mode,id,allowed){
 const prefs=state.preferences||{},moduleHolds={...prefs.moduleHolds},moduleBypass={...prefs.moduleBypass};
 for(const subject of subjects){
  if(id&&id!==subject.id)continue;
  const values=subject.modules.filter(m=>allowed?.includes(m));
  if(!allowed||values.length===subject.modules.length)delete moduleHolds[subject.id];
  else moduleHolds[subject.id]=values;
 }
 delete moduleBypass[holdKey(scope,mode)];
 return {...state,preferences:{...prefs,moduleHolds,moduleBypass}};
}
export function subjectQueues(catalog,state,scope,mode='classes',playing=null){
 const date=today(),week=addDays(date,7),playingKey=playing&&videoKey(primaryVideo(playing));
 const {feedOrder='smart',feedMinutes=0}=state.preferences||{},groups=[];
 for(const entries of lessons(catalog)){
  const {sheetName:title,sheetId:id,collection}=entries[0].row;
  if(collection!==scope||isLab(entries[0].row)!==(mode==='labs'))continue;
  const allowed=state.preferences?.moduleBypass?.[holdKey(scope,mode)]?undefined:state.preferences?.moduleHolds?.[id];
  const deadlines=[...(state.plans||[]).filter(x=>x.sourceType==='sheet'&&x.sourceId===id).map(x=>x.deadline),
    ...(state.assignments||[]).filter(x=>!x.archived&&x.status!=='submitted'&&x.collection===scope&&x.subject?.trim().toLowerCase()===title.toLowerCase()).map(x=>x.dueDate)];
  const deadline=deadlines.filter(d=>d&&d<=week).sort()[0];
  const choices=[],total=entries.length,at=entries.findIndex(e=>e.key===playingKey);
  let done=0;
  for(const entry of entries){
   const e=Array.isArray(allowed)?entry.variants.find(v=>allowed.includes(moduleName(v))):entry;
   const p=state.progress[(e||entry).row.id]||{};
   if(['done','revise'].includes(p.status)||p.revisedAt){done++;continue;}
   if(!e||e.key===playingKey)continue;
   const record=state.videoStudy?.videos?.[e.key];
   const fullLength=record?.duration||e.duration;
   const {duration,remaining}=e.sections.length?studyTime(e.sections,record):{
    duration:fullLength,remaining:Math.max(0,Math.ceil(fullLength-coverage(record)))
   };
   if(feedMinutes&&(!duration||remaining>feedMinutes*60))continue;
   const due=p.reviewDate&&p.reviewDate<=date?p.reviewDate:'',doing=p.status==='doing';
   choices.push({...e,duration,remaining,due,doing,updated:record?.updatedAt||p.updatedAt||'',distance:(e.index-at+total)%total});
  }
  const continuity=id===playing?.sheetId&&at>=0;
  choices.sort((a,b)=>{
   if(feedOrder==='syllabus')return a.index-b.index;
   if(feedOrder==='finish')return Number(b.doing)-Number(a.doing)||(a.remaining||a.duration||Infinity)-(b.remaining||b.duration||Infinity)||a.index-b.index;
   return (a.due||'z').localeCompare(b.due||'z')||Number(b.doing)-Number(a.doing)||(a.doing?b.updated.localeCompare(a.updated):0)||(continuity?a.distance-b.distance:0)||a.index-b.index;
  });
  groups.push({id,title,rows:entries.map(e=>e.row),total,done,choices,deadline,continuity});
 }
 const used=new Set(),result=[];
 while(groups.length){
  for(const g of groups){
   g.choices=g.choices.filter(e=>!used.has(e.key));
   const e=g.choices[0];g.next=e?.row;g.syllabusPosition=e?e.index/g.total:1;
   g.reason=e?.due?'Review due':e?.doing?'Resume':g.deadline?'Due '+g.deadline:g.continuity&&feedOrder==='smart'?'Up next':feedOrder==='finish'?'Quick finish':'Syllabus';
  }
  groups.sort((a,b)=>{
   const x=a.choices[0],y=b.choices[0];
   if(!x||!y)return Number(!!y)-Number(!!x);
   if(feedOrder==='syllabus')return a.syllabusPosition-b.syllabusPosition||a.done/a.total-b.done/b.total;
   if(feedOrder==='finish')return Number(y.doing)-Number(x.doing)||(x.duration?x.remaining:Infinity)-(y.duration?y.remaining:Infinity)||b.done/b.total-a.done/a.total;
   return (x.due||'z').localeCompare(y.due||'z')||(a.deadline||'z').localeCompare(b.deadline||'z')||Number(y.doing)-Number(x.doing)||Number(b.continuity)-Number(a.continuity)||compareQueueGroups(a,b,state,date);
  });
  const pick=groups.shift();if(pick.next)used.add(pick.choices[0].key);result.push(pick);
 }
 return result;
}
export function compareQueueGroups(a,b,state,date=today()){
 const meta=g=>{const p=state.progress[g.next?.id]||{};return {available:!!g.next,due:!!g.next&&!!p.reviewDate&&p.reviewDate<=date,doing:p.status==='doing',dueDate:p.reviewDate||'',updated:state.videoStudy?.videos?.[videoKey(g.next?primaryVideo(g.next):null)]?.updatedAt||p.updatedAt||'',syllabus:g.syllabusPosition??(g.total?g.done/g.total:1),ratio:g.total?g.done/g.total:1};};
 const x=meta(a),y=meta(b);
 return Number(y.available)-Number(x.available)||Number(y.due)-Number(x.due)||(x.due&&y.due?x.dueDate.localeCompare(y.dueDate):0)||Number(y.doing)-Number(x.doing)||(x.doing&&y.doing?y.updated.localeCompare(x.updated):0)||x.syllabus-y.syllabus||x.ratio-y.ratio;
}
