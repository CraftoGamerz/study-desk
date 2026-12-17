import {validState} from './model.mjs';

function manifest(catalog){
 return {
  books:catalog.workbooks.map(book=>({
   id:book.id,title:book.title,collection:book.collection,
   sheets:book.sheets.map(sheet=>({
    id:sheet.id,name:sheet.name,
    rows:sheet.rows.filter(row=>row.task).map(row=>[row.id,row.number,row.title])
   }))
  })),
  pdfs:catalog.pdfs.map(({id,title,path,pageCount,collection})=>({
   id,title,file:path?.split(/[\\/]/).pop(),pageCount,collection
  }))
 };
}

export function pack(state,catalog){
 return {format:'study-desk',version:2,createdAt:new Date().toISOString(),state,library:manifest(catalog)};
}

function unique(items,test){
 const matches=items.filter(test);
 return matches.length===1?matches[0]:null;
}

export function unpack(input,catalog){
 const modern=input?.format==='study-desk';
 if(modern&&input.version!==2)throw Error('Unsupported Study Desk backup version.');
 const data=validState(structuredClone(modern?input.state:input));
 const current=manifest(catalog);
 const ids=new Map();
 const available=new Set(current.pdfs.map(pdf=>pdf.id));
 for(const book of current.books)for(const sheet of book.sheets){
  for(const [id] of sheet.rows)available.add(id);
 }
 if(modern){
  for(const book of input.library.books){
   const target=current.books.find(b=>b.id===book.id)||
    unique(current.books,b=>b.collection===book.collection&&b.title===book.title);
   if(!target)continue;
   ids.set(book.id,target.id);
   for(const sheet of book.sheets){
    const dest=unique(target.sheets,s=>s.name===sheet.name);
    if(!dest)continue;
    ids.set(sheet.id,dest.id);
    const titles=new Map();
    for(const row of dest.rows){
     if(!titles.has(row[2]))titles.set(row[2],[]);
     titles.get(row[2]).push(row);
    }
    for(const [id,number,title] of sheet.rows){
     const matches=titles.get(title)||[];
     const match=matches.length===1?matches[0]:matches.find(r=>r[1]===number);
     if(match)ids.set(id,match[0]);
    }
   }
  }
  for(const pdf of input.library.pdfs){
   const match=unique(current.pdfs,p=>p.file===pdf.file&&p.pageCount===pdf.pageCount&&p.collection===pdf.collection);
   if(match)ids.set(pdf.id,match.id);
  }
 }
 const map=id=>ids.get(id)??id;
 const remap=(obj,convert=map)=>Object.fromEntries(Object.entries(obj).map(([id,item])=>[convert(id),item]));
 data.progress=remap(data.progress);
 data.pages=remap(data.pages,key=>{
  const [id,n]=key.split(':');
  return map(id)+':'+n;
 });
 data.reading=remap(data.reading);
 for(const checkpoint of Object.values(data.reading))if(checkpoint.pdfId)checkpoint.pdfId=map(checkpoint.pdfId);
 if(data.lastRead)data.lastRead.id=map(data.lastRead.id);
 for(const a of data.annotations)a.pdfId=map(a.pdfId);
 for(const plan of data.plans)plan.sourceId=map(plan.sourceId);
 data.videoStudy.subjects=remap(data.videoStudy.subjects);
 for(const subject of Object.values(data.videoStudy.subjects))subject.rowId=map(subject.rowId);
 const prefs=data.preferences;
 if(prefs.moduleHolds)prefs.moduleHolds=remap(prefs.moduleHolds);
 if(prefs.materialPins)prefs.materialPins=prefs.materialPins.map(map);
 for(const visit of data.history){
  if(!visit.url.startsWith('#view='))continue;
  const params=new URLSearchParams(visit.url.slice(1));
  for(const key of ['book','sheet','row','watch','pdf']){
   if(params.has(key))params.set(key,map(params.get(key)));
  }
  visit.id=visit.id===visit.url?'#'+params:map(visit.id);
  visit.url='#'+params;
 }
 const missing=Object.keys(data.progress).filter(id=>!available.has(id)).length;
 const documents=new Set([...Object.keys(data.pages).map(key=>key.split(':')[0]),...data.annotations.map(a=>a.pdfId)]);
 return {data:validState(data),missing,missingPdfs:[...documents].filter(id=>!available.has(id)).length,modern};
}

export function combine(current,incoming,mode,preferences){
 const result=structuredClone(mode==='replace'?incoming:current);
 if(mode==='replace'){
  // Explicit empty fields tell workbook sync to clear superseded marks.
  for(const [id,old] of Object.entries(current.progress)){
   const item=result.progress[id]??={status:'todo'};
   if(old.score!=null&&item.score===undefined)item.score=null;
   if(old.notes&&item.notes===undefined)item.notes='';
   if(old.reviewDate&&item.reviewDate===undefined)item.reviewDate='';
  }
 }
 if(mode==='merge'){
  const a=current.coursework,b=incoming.coursework;
  if(b)result.coursework={...b,active:b.active||a?.active||'',
   routines:[...new Map([...(a?.routines||[]),...b.routines].map(r=>[r.meta.routineId,r])).values()],
   marks:{...a?.marks,...b.marks},cache:b.cache.length?b.cache:a?.cache||[]};
  for(const key of ['progress','reading','pages']){
   result[key]={...current[key],...incoming[key]};
  }
  const rank=p=>p.revisedAt?4:({done:3,revise:2,doing:1,todo:0})[p.status];
  for(const [id,old] of Object.entries(current.progress)){
   const next=incoming.progress[id];
   if(!next)continue;
   result.progress[id]=rank(old)>rank(next)?{...next,...old}:{...old,...next};
   if(!next.notes&&old.notes)result.progress[id].notes=old.notes;
   if(old.revisedAt&&old.revisedAt>=(next.revisedAt||''))result.progress[id].revisedAt=old.revisedAt;
  }
  for(const [key,page] of Object.entries(current.pages)){
   const next=incoming.pages[key];
   if(next)result.pages[key]={...next,done:page.done||next.done,bookmark:page.bookmark||next.bookmark,notes:next.notes||page.notes};
  }
  for(const key of ['sessions','plans','assignments','annotations','history']){
   result[key]=[...new Map([...current[key],...incoming[key]].map(item=>[item.id,item])).values()];
  }
  result.history.sort((a,b)=>b.at.localeCompare(a.at));
  result.history=result.history.slice(0,200);
  for(const key of ['subjects','videos']){
   for(const [id,item] of Object.entries(incoming.videoStudy[key])){
    const prior=result.videoStudy[key][id];
    if(!prior||prior.updatedAt<item.updatedAt)result.videoStudy[key][id]=item;
   }
  }
  result.lastRead=incoming.lastRead||current.lastRead;
 }
 result.preferences=preferences?incoming.preferences:current.preferences;
 return validState(result);
}
