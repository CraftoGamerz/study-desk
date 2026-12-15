import React,{useEffect,useRef,useState} from 'react';
import {BookOpen,Pin,PinOff,Search,X,ArrowUpRight,FolderPlus} from 'lucide-react';
import PdfPreview from './PdfPreview.jsx';
import StudyMaterialTabs from './StudyMaterialTabs.jsx';
import {resumePage} from './bookFiles.mjs';

export default function LessonMaterials({selected,semester,changeSemester,options,pdfs,materials,practiceSource,practice,openPdf,close,state,update,go,hidden}){
 const [query,search]=useState(''),[filter,choose]=useState('all');
 const list=useRef(null),last=useRef(null),previous=useRef(hidden);
 useEffect(()=>{
  if(previous.current&&!hidden)last.current?.focus({preventScroll:true});
  previous.current=hidden;
 },[hidden]);
 useEffect(()=>{if(list.current)list.current.scrollTop=0},[query,filter]);
 const pins=state.preferences.materialPins||[];
 const same=semester===selected.collection;
 const related=new Set(same?materials.related.map(p=>p.id):[]);
 const matches=pdfs.filter(p=>p.title.toLowerCase().includes(query.trim().toLowerCase()));
 const groups=[['Pinned',matches.filter(p=>pins.includes(p.id))]];
 if(filter==='all'){
  const rest=matches.filter(p=>!pins.includes(p.id));
  groups.push([selected.sheetName,rest.filter(p=>related.has(p.id))],['Semester PDFs',rest.filter(p=>!related.has(p.id))]);
 }
 function pin(id){
  update(s=>{
   const saved=s.preferences.materialPins||[];
   return {...s,preferences:{...s.preferences,materialPins:saved.includes(id)?saved.filter(v=>v!==id):[...saved,id]}};
  });
 }
 return <aside className="lesson-materials" aria-label="Study materials" hidden={hidden}>
  <div className="lm-top">
   <div className="lm-row"><h2>Study materials</h2>
    <button className="lm-icon" title="Close study materials" aria-label="Close study materials" onClick={close}><X/></button>
   </div>
   <div className="lm-row lm-filters">
    <select aria-label="Browse study materials by semester" value={semester} onChange={e=>changeSemester(e.target.value)}>
     {options.map(c=><option key={c}>{c}</option>)}
    </select>
    {practiceSource&&<StudyMaterialTabs active="pdfs" onSelectPractice={practice}/>}
   </div>
   {!!pdfs.length&&<div className="lm-row"><div className="lm-search"><Search/>
    <input type="search" aria-label="Find PDF" placeholder="Find a PDF" value={query} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'&&query){e.stopPropagation();search('')}}}/>
   </div>
   <button className="lm-icon" aria-label="Pinned PDFs only" title="Pinned PDFs only" aria-pressed={filter==='pins'} onClick={()=>choose(filter==='pins'?'all':'pins')}><Pin/></button></div>}
  </div>
  <div className="lm-results" ref={list}>
   {groups.map(([label,items],index)=>items.length>0&&<section key={index}>
    <h3>{label}<span>{items.length}</span></h3>
    {items.map(pdf=>{
     const pinned=pins.includes(pdf.id),page=resumePage(pdf,state);
     return <div key={pdf.id} className="lm-item">
      <button className="lm-open" onClick={e=>{last.current=e.currentTarget;openPdf(pdf)}} title={pdf.title}>
       <PdfPreview pdf={pdf} page={page} tone={state.preferences.pdfTone}/>
       <span><strong>{pdf.title}</strong><small>{page>1?'Resume p. '+page+' of '+pdf.pageCount:pdf.pageCount+' pages'}</small></span>
      </button>
      <button className="lm-icon" aria-label={(pinned?'Unpin ':'Pin ')+pdf.title} title={pinned?'Unpin PDF':'Pin PDF'} onClick={()=>pin(pdf.id)}>{pinned?<PinOff/>:<Pin/>}</button>
     </div>
    })}
   </section>)}
   {!pdfs.length?<div className="lm-empty">No PDFs in {semester}<button className="text-button" onClick={()=>go('sources')}><FolderPlus/>Connect folder</button></div>:
    !groups.some(([,items])=>items.length)&&<div className="lm-empty">{query?'No matching PDFs':'No pinned PDFs'}<button className="text-button" onClick={()=>{choose('all');search('')}}>Show all PDFs</button></div>}
  </div>
  <button className="lm-library" onClick={()=>go('library',{collection:semester})}><BookOpen/>Open library<ArrowUpRight/></button>
 </aside>
}
