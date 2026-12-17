const text=(v,max=120)=>typeof v==='string'&&v.length<=max;
const id=v=>text(v,64)&&/^[a-zA-Z0-9_-]+$/.test(v);
const list=(v,n)=>Array.isArray(v)&&v.length<=n;
function check(ok,message='Invalid routine data.'){if(!ok)throw Error(message)}
export function driveLink(v){
 if(v==='')return true;
 if(!text(v,2048)||!/^https:\/\/(drive|docs)\.google\.com\/[^\s?#]+/i.test(v))return false;
 try{
  const url=new URL(v);
  return text(v,2048)&&['https://drive.google.com','https://docs.google.com'].includes(url.origin)&&!url.username&&!url.password&&url.pathname.length>1;
 }catch{return false}
}
export function routine(input,prior){
 const {meta,subjects,schedule}=input;
 check(id(meta?.routineId)&&text(meta.routineName)&&meta.routineName.trim(),'Include a routine ID and name.');
 const batches=meta.batches||[];
 check(list(batches,24)&&batches.every(b=>text(b,30)&&b.trim()));
 check(list(subjects,100)&&subjects.length,'Include at least one subject.');
 const ids=new Set();
 for(const s of subjects){
  check(id(s.id)&&!ids.has(s.id)&&text(s.label,180)&&s.label.trim()&&text(s.code??'')&&text(s.instructor??'',200),'Check subject labels and unique IDs.');
  ids.add(s.id);
 }
 check(schedule&&typeof schedule==='object'&&!Array.isArray(schedule),'Schedule must use weekday numbers 1 through 7.');
 for(const [day,slots] of Object.entries(schedule)){
  check(/^[1-7]$/.test(day)&&list(slots,100),'Use weekdays 1 through 7.');
  for(const slot of slots){
   check(ids.has(slot.subj)&&text(slot.time,60)&&slot.time.trim()&&['both',...batches].includes(slot.batch??'both')&&['teacher','room','note'].every(k=>text(slot[k]??'',300)),'Check times, subject IDs and batches in the schedule.');
  }
 }
 const settings=prior||input;
 const tracked=settings.tracked??subjects.filter(s=>s.id!=='OTHER').map(s=>s.id);
 check(list(tracked,100)&&tracked.every(id));
 return {meta,subjects,schedule,tracked:[...new Set(tracked.filter(k=>ids.has(k)))],batch:batches.includes(settings.batch)?settings.batch:'both'};
}
export function coursework(value={}){
 const {routines=[],marks={},cache=[],active=''}=value;
 check(list(routines,40)&&text(active,64)&&marks&&typeof marks==='object'&&!Array.isArray(marks));
 const entries=Object.entries(marks);
 check(entries.length<=10000&&entries.every(([key,v])=>id(key)&&['todo','doing','submitted'].includes(v)));
 check(list(cache,1000)&&cache.every(t=>id(t.id)&&id(t.routine)&&id(t.subject)&&text(t.title,180)&&text(t.due,10)&&driveLink(t.link)&&text(t.label,180)&&['Lab','Theory'].includes(t.kind)&&Number.isInteger(t.version)));
 check(new Set(routines.map(r=>r.meta.routineId)).size===routines.length);
 return {routines:routines.map(r=>routine(r)),marks,cache,active};
}
export function upsertRoutine(board,input,preserve=true){
 const key=input.meta?.routineId;
 const old=board.routines.find(r=>r.meta.routineId===key);
 const next=routine(input,preserve?old:null);
 return coursework({...board,active:key,routines:[next,...board.routines.filter(r=>r!==old)]});
}
