import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
import {Maximize2,Minimize2,X} from 'lucide-react';
import StudyMaterialTabs from './StudyMaterialTabs.jsx';

const Reader=lazy(()=>import('./Reader.jsx'));

export default function PdfDrawer({pdf,page,setPage,onClose,catalog,state,update,practiceSource,onSelectPractice}){
 const box=useRef(null),[full,setFull]=useState(false);
 useEffect(()=>{
  const previous=document.activeElement;
  box.current?.focus({preventScroll:true});
  const close=e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.fullscreenElement&&!document.querySelector('dialog[open]')){if(full)setFull(false);else onClose();}};
  window.addEventListener('keydown',close);
  return()=>{window.removeEventListener('keydown',close);previous?.focus?.({preventScroll:true});};
 },[pdf.id,full]);
 const route=new URLSearchParams({pdf:pdf.id,page:String(page)});
 return <aside ref={box} tabIndex={-1} className={'pdf-study-drawer'+(full?' pdf-expanded':'')} role='dialog' aria-label={'Reading '+pdf.title}>
  <div className='drawer-heading material-drawer-heading'>
   <strong className='drawer-title' title={pdf.title}>{pdf.title}</strong>
   <div className='drawer-header-tools'>
    {practiceSource&&<StudyMaterialTabs active='pdfs' onSelectPractice={onSelectPractice}/>}
    <div className='drawer-actions drawer-icon-actions'>
     <button type='button' className='drawer-icon-action' title={full?'Return to split view':'Expand PDF'} aria-label={full?'Return to split view':'Expand PDF'} aria-pressed={full} onClick={()=>setFull(v=>!v)}>{full?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button>
     <button type='button' className='drawer-icon-action' title='Close PDF' aria-label='Close PDF panel' onClick={onClose}><X size={18}/></button>
    </div>
   </div>
  </div>
  <Suspense fallback={<p>Opening PDF…</p>}>
   <Reader embedded catalog={catalog} state={state} update={update} route={route} go={(view,params)=>{if(view==='reader')setPage(Number(params.page)||1);}}/>
  </Suspense>
 </aside>;
}
