const clean=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function relatedMaterials(catalog,row){
 if(!row)return {related:[],others:[]};
 const sheet=catalog.workbooks.find(b=>b.id===row.bookId)?.sheets.find(s=>s.id===row.sheetId);
 const ids=new Set((sheet?.rows||[]).flatMap(r=>r.cells||[]).filter(c=>c.link?.type==='file').map(c=>c.link.id));
 const heading=(sheet?.rows||[]).slice(0,4).flatMap(r=>r.cells||[]).map(c=>c.value).join(' ');
 const codes=heading.match(/\b(?:AM|HU|EC|M)\(?AM\)?\d{3}\b|\bAM\d{3}\b/gi)||[];
 const name=clean(row.sheetName),pdfs=catalog.pdfs.filter(p=>p.collection===row.collection&&!p.historical);
 const related=pdfs.filter(p=>{const head=clean((p.pages?.[0]?.text||'').slice(0,350));return ids.has(p.id)||(name.length>5&&clean((p.pages?.[0]?.text||'').split('\n')[0])===name)||codes.some(code=>new RegExp('\\b'+code.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i').test((p.pages?.[0]?.text||'').slice(0,350)));});
 return {related,others:pdfs.filter(p=>!related.includes(p))};
}
