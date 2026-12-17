import {tasksOf} from './model.mjs';
import {primaryVideo,videoKey} from './studyFlow.mjs';

const seconds=text=>text.split(':').reduce((sum,part)=>sum*60+Number(part),0);

export function watchRanges(row){
 const notes=row.cells?.find(cell=>cell.column==='I')?.value;
 if(typeof notes!=='string'||!notes.startsWith('Watch: '))return [];
 const ranges=[];
 for(const part of notes.split('\n')[0].slice(7).split(' | ')){
  const match=part.match(/^((?:\d+:)?\d+:[0-5]\d)-((?:\d+:)?\d+:[0-5]\d) (.+)$/);
  if(!match)continue;
  const start=seconds(match[1]),end=seconds(match[2]);
  if(end>start&&end<=1000000)ranges.push({start,end,label:match[3]});
 }
 return ranges;
}

export function lessonGuide(catalog,row){
 const key=videoKey(primaryVideo(row));
 const topics=new Map();
 for(const candidate of [row,...tasksOf(catalog)]){
  if(!candidate.module||candidate.maxMarks!=null||/^(mock practice|career plan|resource updates)$/i.test(candidate.sheetName)||videoKey(primaryVideo(candidate))!==key)continue;
  const name=candidate.title;
  if(!topics.has(name))topics.set(name,{name,ranges:watchRanges(candidate)});
 }
 return [...topics.values()];
}

export function openingSecond(row,state,id){
 const progress=state.progress[row.id];
 const saved=state.videoStudy?.videos?.[id];
 if(progress?.revisedAt||['done','revise'].includes(progress?.status))return 0;
 if(saved||progress?.status==='doing')return Math.floor(saved?.position||0);
 return watchRanges(row)[0]?.start||0;
}

export function studyTime(ranges,record){
 let duration=0,watched=0;
 for(const {start,end} of ranges){
  duration+=end-start;
  for(const [from,to] of record?.ranges||[]){
   watched+=Math.max(0,Math.min(to,end)-Math.max(from,start));
  }
 }
 return {duration,remaining:Math.max(0,Math.ceil(duration-watched))};
}
