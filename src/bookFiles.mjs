export function bookFiles(catalog,sourceId){
 const pdfs=new Map(catalog.pdfs.map(p=>[p.id,p]));
 return Object.entries(catalog.files).filter(([,f])=>f.sourceId===sourceId&&!f.attachment).map(([id,f])=>{
  const path=f.path.replaceAll('\\','/'),parts=path.split('/'),name=parts.pop(),pdf=pdfs.get(id);
  return {id,path,name,folder:parts.join('/'),type:name.split('.').pop().toLowerCase(),pdf,title:pdf?.title||name};
 }).sort((a,b)=>a.path.localeCompare(b.path));
}
export function resumePage(pdf,state){return Math.max(1,Math.min(pdf.pageCount,state.reading?.[pdf.id]?.stopPage||(state.lastRead?.id===pdf.id?state.lastRead.page:0)||Number(new URLSearchParams(state.history?.find(h=>h.id==='pdf:'+pdf.id)?.url?.split('#')[1]||'').get('page'))||1));}
export function folderTree(files){const root={name:'All folders',path:'',count:files.length,children:{}};for(const file of files){let node=root,parts=[];for(const part of file.folder.split('/').filter(Boolean)){parts.push(part);node.children[part]??={name:part,path:parts.join('/'),count:0,children:{}};node=node.children[part];node.count++;}}return root;}

export function bookLabel(pdf){
 const label=pdf.title.replace(/^Book - /i,'');
 const cut=label.lastIndexOf(' - ');
 return cut>0?{title:label.slice(0,cut),author:label.slice(cut+3)}:{title:label,author:''};
}
export function isBookPdf(pdf,state){return pdf?.classBook===true||pdf?.collection==='Personal growth'||Object.values(state.reading||{}).some(r=>r.pdfId===pdf?.id);}
export function markPdfRead(state,pdf,page,done,cumulative=false){
 const end=Math.max(1,Math.min(pdf.pageCount,Math.floor(Number(page)||1))),pages={...state.pages};
 for(let n=cumulative&&done?1:end;n<=end;n++){const id=pdf.id+':'+n;pages[id]={done:false,bookmark:false,notes:'',...pages[id],done};}
 return {...state,pages};
}
