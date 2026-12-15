import React from 'react';
import PdfPreview from './PdfPreview.jsx';
import {resumePage} from './bookFiles.mjs';
export default function ActiveReading({catalog,state,scope,related=[]}){
 const recent=pdf=>state.history?.find(h=>h.id==='pdf:'+pdf.id),pdfs=catalog.pdfs.filter(p=>{if(p.historical)return false;const saved=state.reading?.[p.id],page=resumePage(p,state);if(saved?.totalPages&&saved.stopPage>=saved.totalPages)return false;return ((saved||page>1)&&!/Semester/i.test(p.collection))||(related.some(r=>r.id===p.id)&&!!recent(p))||(p.collection===scope&&page>1&&!!recent(p));}).sort((a,b)=>(recent(b)?.at||state.reading?.[b.id]?.updatedAt||'').localeCompare(recent(a)?.at||state.reading?.[a.id]?.updatedAt||'')).slice(0,4);
 if(!pdfs.length)return null;return <section className='active-reading'><h2>Continue reading</h2><div className='active-reading-grid'>{pdfs.map(p=><a key={p.id} href={'#view=reader&pdf='+p.id+'&page='+resumePage(p,state)}><PdfPreview pdf={p} page={resumePage(p,state)} tone={state.preferences?.pdfTone}/><span><strong>{p.title}</strong><small>Page {resumePage(p,state)} · {p.collection}</small></span></a>)}</div></section>;
}
