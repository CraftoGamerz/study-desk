import {validateAccessibility} from './accessibility.mjs';
import {coursework} from './routine.mjs';
import {validRects} from './annotationGeometry.mjs';
export function safeResourceUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password;}catch{return false;}}
export const STATUSES=['todo','doing','done','revise'];
export const statusLabels={todo:'Not started',doing:'In progress',done:'Done',revise:'Revise'};
export function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function validDate(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===v;}
export function addDays(v,n){const d=new Date(v+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export function blankState(){return {schemaVersion:1,revision:0,progress:{},pages:{},sessions:[],plans:[],assignments:[],history:[],reading:{},annotations:[],preferences:{cinemaMode:false,textSize:"comfortable",theme:"light",pdfTone:"original",defaultSemester:"Semester 3",autoWatch:true,watchStartSeconds:60,watchEndSeconds:120},videoStudy:{videos:{},subjects:{}},lastRead:null};}
export function tasksOf(catalog){return catalog.workbooks.flatMap(b=>b.sheets.flatMap(s=>s.rows.filter(r=>r.task).map(r=>({...r,bookId:b.id,sheetId:s.id,sheetName:s.name,collection:b.collection}))));}
export function totals(tasks,state){const counts={todo:0,doing:0,done:0,revise:0};tasks.forEach(t=>counts[state.progress[t.id]?.status||'todo']++);return counts;}
export function planResult(p,asOf=today()){
 const error=[];
 if(!validDate(p.startDate)||!validDate(p.deadline))return {error:['Choose valid start and deadline dates.']};
 if(p.deadline<=p.startDate)return {error:['The deadline must be after the start date.']};
 const effectiveStart=p.startDate<asOf?asOf:p.startDate;
 if(p.deadline<=effectiveStart)return {error:['This deadline has arrived or passed. Choose a future deadline.']};
 const span=(Date.parse(p.deadline)-Date.parse(effectiveStart))/86400000;
 if(span>3660)return {error:['Choose a deadline within ten years.']};
 if(!p.weekdays?.length)return {error:['Select at least one study weekday.']};
 const dates=[];for(let d=effectiveStart;d<p.deadline;d=addDays(d,1))if(p.weekdays.includes(new Date(d+'T12:00:00Z').getUTCDay()))dates.push(d);
 const reserve=Math.max(0,Math.floor(Number(p.revisionDays)||0)),learningDays=Math.max(0,dates.length-reserve);
 const pages=Math.max(0,Number(p.pages)-Number(p.pagesDone)),videos=Math.max(0,Number(p.videos)-Number(p.videosDone));
 if(pages&&p.minutesPerPage<=0)error.push('Enter a positive minutes-per-page estimate.');
 if(videos&&(p.minutesPerVideo<=0||p.practiceFactor<=0))error.push('Video duration and practice multiplier must be positive.');
 if(!learningDays&&(pages||videos))error.push('No learning days remain after the revision reserve. Reduce the reserve or move the deadline.');
 const pagesPerDay=learningDays?Math.ceil(pages/learningDays):0,videosPerDay=learningDays?Math.ceil(videos/learningDays):0;
 const minutes=pagesPerDay*p.minutesPerPage+videosPerDay*p.minutesPerVideo*p.practiceFactor;
 return {error,effectiveStart,days:dates.length,learningDays,reserve:Math.min(reserve,dates.length),pages,videos,pagesPerDay,videosPerDay,minutes,overCapacity:minutes>p.minutesPerDay,calendarDays:span,dates,revisionStart:reserve&&dates.length?dates[Math.max(0,dates.length-reserve)]:null,totalMinutes:pages*p.minutesPerPage+videos*p.minutesPerVideo*p.practiceFactor};
}
export function sourceWorkload(plan,catalog,state){
 if(plan.sourceType==='pdf'){
  const pdf=catalog.pdfs.find(p=>p.id===plan.sourceId);
  if(pdf)return {...plan,pages:pdf.pageCount,pagesDone:pdf.pages.filter(p=>state.pages[`${pdf.id}:${p.number}`]?.done).length};
 }
 if(plan.sourceType==='sheet'){
  const sheet=catalog.workbooks.flatMap(b=>b.sheets).find(s=>s.id===plan.sourceId);
  if(sheet){
   const groups=new Map();
   sheet.rows.filter(r=>r.task).forEach(r=>r.cells.forEach(c=>{
    const url=c.link?.url;
    if(url&&/youtube\.com\/watch|youtu\.be\//i.test(url)){
     const id=url.match(/[?&]v=([^&]+)/)?.[1]||url.match(/youtu\.be\/([^?]+)/)?.[1]||url;
     const rows=groups.get(id)||new Set();rows.add(r.id);groups.set(id,rows);
    }
   }));
   return {...plan,videos:groups.size,videosDone:[...groups.values()].filter(ids=>[...ids].every(id=>state.progress[id]?.status==='done')).length};
  }
 }
 return plan;
}
export function validState(s){
 const fail=message=>{throw new Error(message);};
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const str=(v,max=10000)=>typeof v==='string'&&v.length<=max;
 const num=(v,max=100000)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
 if(!object(s)||s.schemaVersion!==1||!object(s.progress)||!object(s.pages)||!Array.isArray(s.sessions)||!Array.isArray(s.plans))fail('Unsupported backup structure.');
 if(Object.keys(s.progress).length>100000||Object.keys(s.pages).length>100000||s.sessions.length>50000||s.plans.length>1000)fail('Backup is too large.');
 for(const [id,p] of Object.entries(s.progress)){
  if(p.watchAuto!==undefined&&typeof p.watchAuto!=='boolean'||p.revisedAt&&!validDate(p.revisedAt))fail('Invalid video revision status.');
  if(p.externalLinks!==undefined&&(!Array.isArray(p.externalLinks)||p.externalLinks.length>12||p.externalLinks.some(l=>!object(l)||!str(l.label,100)||!l.label.trim()||!str(l.url,2000)||!safeResourceUrl(l.url))))fail('Invalid topic links.');
  if(!/^[a-f0-9]{16}$/.test(id)||!object(p)||!STATUSES.includes(p.status)||!str(p.notes||'')||(p.reviewDate&&!validDate(p.reviewDate))||(p.studiedDate&&!validDate(p.studiedDate))||(p.score!==undefined&&p.score!==null&&!num(p.score,10000)))fail('Invalid task progress.');
 }
 for(const [id,p] of Object.entries(s.pages))if(!/^[a-f0-9]{16}:\d+$/.test(id)||!object(p)||typeof p.done!=='boolean'||typeof p.bookmark!=='boolean'||!str(p.notes||''))fail('Invalid page progress.');
 const sessionIds=new Set(),planIds=new Set();
 for(const log of s.sessions){
  if(!object(log)||!str(log.id,100)||sessionIds.has(log.id)||!validDate(log.date)||!num(log.minutes,1440)||log.minutes===0||!str(log.label,300))fail('Invalid study session.');
  sessionIds.add(log.id);
 }
 for(const p of s.plans){
  if(!object(p)||!str(p.id,100)||planIds.has(p.id)||!str(p.name,120)||!['custom','pdf','sheet'].includes(p.sourceType)||!str(p.sourceId,100)||!validDate(p.startDate)||!validDate(p.deadline)||!Array.isArray(p.weekdays)||p.weekdays.some(d=>!Number.isInteger(d)||d<0||d>6)||new Set(p.weekdays).size!==p.weekdays.length)fail('Invalid plan.');
  for(const k of ['revisionDays','pages','pagesDone','videos','videosDone','minutesPerPage','minutesPerVideo','practiceFactor','minutesPerDay'])if(!num(p[k]))fail('Invalid plan number: '+k);
  planIds.add(p.id);
 }
 if(s.lastRead!==null&&s.lastRead!==undefined&&(!object(s.lastRead)||!str(s.lastRead.id,100)||!Number.isInteger(s.lastRead.page)||s.lastRead.page<1))fail('Invalid last-read position.');
 const assignments=s.assignments||[];if(!Array.isArray(assignments)||assignments.length>10000)fail('Invalid assignment list.');const assignmentIds=new Set();
 for(const a of assignments){if(!object(a)||!str(a.id,100)||assignmentIds.has(a.id)||!str(a.title,200)||!a.title.trim()||!str(a.subject,120)||!str(a.notes,10000)||!['todo','doing','submitted'].includes(a.status)||!['low','normal','high'].includes(a.priority)||(a.dueDate&&!validDate(a.dueDate))||!num(a.reminderDays,365)||!str(a.folderId,100)||typeof a.archived!=='boolean'||!Array.isArray(a.attachments)||a.attachments.length>100||a.attachments.some(f=>!object(f)||!str(f.id,100)||!str(f.name,200)))fail('Invalid assignment data.');assignmentIds.add(a.id);}
 const history=s.history||[],reading=s.reading||{},annotations=s.annotations||[],preferences={textSize:'comfortable',...(s.preferences||{})};
 if(!Array.isArray(history)||history.length>200||history.some(h=>!object(h)||!str(h.id,2000)||!str(h.title,500)||!str(h.kind,30)||!str(h.at,40)||!str(h.url,3000)||!(/^(#view=|https?:\/\/)/i.test(h.url))))fail('Invalid history.');
 if(!object(reading)||Object.keys(reading).length>10000)fail('Invalid reading records.');
 for(const [id,b] of Object.entries(reading))if(!str(id,100)||!object(b)||!str(b.title,500)||!Number.isInteger(b.startPage)||!Number.isInteger(b.stopPage)||b.startPage<1||b.stopPage<b.startPage||!num(b.totalPages)||b.stopPage>100000||(b.totalPages&&b.stopPage>b.totalPages)||!str(b.position,2000)||!str(b.updatedAt,40)||(b.pdfId!==undefined&&!str(b.pdfId,100)))fail('Invalid reading checkpoint.');
 if(!Array.isArray(annotations)||annotations.length>10000||annotations.some(a=>!object(a)||!str(a.id,100)||!str(a.pdfId,100)||!Number.isInteger(a.page)||a.page<1||!Number.isInteger(a.start)||!Number.isInteger(a.end)||a.start<0||a.end<=a.start||!str(a.quote,20000)||!str(a.comment,3000)||!str(a.createdAt,40)||(a.rects!==undefined&&(!validRects(a.rects)||!['text','area'].includes(a.kind)))))fail('Invalid annotations.');
 if(!object(preferences)||!['comfortable','large'].includes(preferences.textSize))fail('Invalid text size.');
 validateAccessibility(preferences);
 if(preferences.materialPins!==undefined&&(!Array.isArray(preferences.materialPins)||preferences.materialPins.some(id=>typeof id!=='string'||id.length>180)))fail('Invalid PDF pins.');
 if(preferences.studySplit!==undefined&&!['video','balanced','reader'].includes(preferences.studySplit))fail('Invalid split layout.');
 if(preferences.moduleHolds!==undefined&&(!object(preferences.moduleHolds)||Object.values(preferences.moduleHolds).some(v=>!Array.isArray(v)||v.some(m=>typeof m!=='string'))))fail('Invalid module selection.');
 if(preferences.moduleBypass!==undefined&&(!object(preferences.moduleBypass)||Object.values(preferences.moduleBypass).some(v=>typeof v!=='boolean')))fail('Invalid module mode.');
 if(preferences.device!==undefined){
  const d=preferences.device;
  if(!object(d)||!['compact','normal'].includes(d.density)||typeof d.collapsed!=='boolean'||
   typeof d.notify!=='boolean'||typeof d.sync!=='boolean'||!num(d.speed,4)||d.speed<0.25||
   ![15,25,45,60].includes(d.focus))fail('Invalid device preferences.');
 }
 preferences.cinemaMode??=false;if(typeof preferences.cinemaMode!=='boolean')fail('Invalid cinema mode.');
 preferences.theme??='light';preferences.pdfTone??='original';preferences.defaultSemester??='Semester 3';if(!['light','dark'].includes(preferences.theme)||!['original','soft','night'].includes(preferences.pdfTone)||!/^Semester [3-7]$/.test(preferences.defaultSemester))fail('Invalid appearance or semester.');
 const videoStudy=s.videoStudy||{videos:{},subjects:{}};
 if(!object(videoStudy)||!object(videoStudy.videos)||!object(videoStudy.subjects)||Object.keys(videoStudy.videos).length>20000||Object.keys(videoStudy.subjects).length>2000)fail('Invalid video study records.');
 for(const [id,v] of Object.entries(videoStudy.videos)){if(!/^[\w-]{11}$/.test(id)||!object(v)||!num(v.position,1000000)||!num(v.duration,1000000)||v.position>v.duration||!num(v.watchedSeconds,100000000)||!str(v.updatedAt,40)||!Array.isArray(v.ranges)||v.ranges.length>2000||v.ranges.some((x,i)=>!Array.isArray(x)||x.length!==2||!num(x[0],1000000)||!num(x[1],1000000)||x[1]<=x[0]||x[1]>v.duration+1||(i>0&&x[0]<v.ranges[i-1][1])))fail('Invalid watched coverage.');}
 for(const v of Object.values(videoStudy.subjects))if(!object(v)||!str(v.rowId,100)||!/^[\w-]{11}$/.test(v.videoId)||!str(v.updatedAt,40))fail('Invalid active video.');
 preferences.autoWatch??=true;preferences.watchStartSeconds??=60;preferences.watchEndSeconds??=120;
 if(typeof preferences.autoWatch!=='boolean'||!num(preferences.watchStartSeconds,300)||preferences.watchStartSeconds<10||!num(preferences.watchEndSeconds,300))fail('Invalid tracking preferences.');
 return {coursework:coursework(s.coursework),videoStudy,history,reading,annotations,preferences,schemaVersion:1,revision:Number.isInteger(s.revision)?s.revision:0,progress:s.progress,pages:s.pages,sessions:s.sessions,plans:s.plans,assignments,lastRead:s.lastRead||null};
}
export function assignmentReminder(a,asOf=today()){if(a.archived||a.status==='submitted'||!a.dueDate)return null;const days=Math.round((Date.parse(a.dueDate)-Date.parse(asOf))/86400000);return days<0?{type:'overdue',days,label:`${Math.abs(days)} day${days===-1?'':'s'} overdue`}:days===0?{type:'today',days,label:'Due today'}:days<=a.reminderDays?{type:'soon',days,label:`Due in ${days} days`}:null;}

