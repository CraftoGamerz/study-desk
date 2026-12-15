import updates from './lessonUpdates.json' with {type:'json'};
export function correction(row){
 const u=updates[row.id];
 if(!u||u.semester<4||row.collection!=='Semester '+u.semester||row.sheetName!==u.sheet||row.title!==u.topic)return;
 const url=row.cells.find(c=>c.column==='D')?.link?.url;
 if(url==='https://www.youtube.com/watch?v='+u.original||url==='https://youtu.be/'+u.original||url==='https://youtube.com/watch?v='+u.original)return u;
}
export function clock(seconds){
 const m=Math.floor(seconds/60),p=n=>String(n).padStart(2,'0');
 return (m>=60?Math.floor(m/60)+':'+p(m%60):m)+':'+p(Math.floor(seconds%60));
}
export function corrected(catalog){
 for(const b of catalog.workbooks)for(const s of b.sheets)for(const row of s.rows){
  if(!updates[row.id])continue;
  const u=correction({...row,collection:b.collection,sheetName:s.name});
  if(!u)continue;
  const values={D:u.title,E:u.channel,F:u.views,G:clock(u.seconds),I:u.topic};
  row.sourceCells=row.cells;
  row.cells=row.cells.map(c=>({...c,value:values[c.column]??c.value,...(['D','J'].includes(c.column)?{link:{type:'web',url:'https://www.youtube.com/watch?v='+u.id}}:{})}));
 }
 return catalog;
}
