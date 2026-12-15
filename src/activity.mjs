export function recordVisit(item){window.dispatchEvent(new CustomEvent('study-visit',{detail:item}));}
export function addVisit(state,item){const at=new Date().toISOString(),id=item.id||item.url;return {...state,history:[{...item,id,at},...(state.history||[]).filter(x=>x.id!==id)].slice(0,200)};}
export function safeResume(url){return typeof url==='string'&&(url.startsWith('#view=')||/^https?:\/\//i.test(url));}

export function removeQueueEntry(state,id){
 const entry=(state.history||[]).find(h=>h.id===id);
 const params=url=>new URLSearchParams(url?.split('#')[1]||'');
 const linkedPdf=entry?.kind==='Book'?state.reading?.[params(entry.url).get('book')]?.pdfId:null;
 return {...state,history:(state.history||[]).filter(h=>h.id!==id&&!(linkedPdf&&h.kind==='PDF'&&params(h.url).get('pdf')===linkedPdf))};
}
