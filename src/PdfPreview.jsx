import React,{useEffect,useRef,useState} from 'react';
import {FileText} from 'lucide-react';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {pdfOptions} from './pdfOptions.mjs';
export default function PdfPreview({pdf,page=1,tone='original',attempt=0}){
 const frame=useRef(null),canvas=useRef(null),[visible,setVisible]=useState(false),[status,setStatus]=useState('loading');
 const [shownPage,setShownPage]=useState(page),[count,setCount]=useState(pdf.pageCount);
 useEffect(()=>{const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){setVisible(true);observer.disconnect();}},{rootMargin:'100px'});observer.observe(frame.current);return()=>observer.disconnect();},[]);
 useEffect(()=>{if(!visible)return;let alive=true,task,render;setStatus('loading');
 (async()=>{try{const lib=await import('pdfjs-dist');if(!alive)return;lib.GlobalWorkerOptions.workerSrc=workerUrl;task=lib.getDocument(pdfOptions(pdf.id));const doc=await task.promise;if(!alive)return;const number=Math.max(1,Math.min(doc.numPages,Math.floor(Number(page)||1)));setShownPage(number);setCount(doc.numPages);const p=await doc.getPage(number);if(!alive)return;const base=p.getViewport({scale:1}),view=p.getViewport({scale:Math.min(Math.min(1200,Math.max(480,frame.current.clientWidth*Math.min(devicePixelRatio||1,2)))/base.width,1800/base.height)}),el=canvas.current;el.width=Math.ceil(view.width);el.height=Math.ceil(view.height);render=p.render({canvasContext:el.getContext('2d'),viewport:view});await render.promise;if(alive)setStatus('ready');}catch{if(alive)setStatus('error');}})();
 return()=>{alive=false;render?.cancel();task?.destroy().catch(()=>{});};
 },[visible,pdf.id,page,attempt]);
 return <span className={'pdf-preview preview-'+status} ref={frame}><canvas ref={canvas} className={'pdf-tone-'+tone} aria-label={pdf.title+' preview, page '+shownPage} style={{visibility:status==='ready'?'visible':'hidden'}}/>{status!=='ready'&&<span className='preview-message'><FileText size={28}/>{status==='error'?'Preview unavailable · retry or open document':'Loading page preview…'}</span>}<span className='preview-page'>Page {shownPage} / {count}</span></span>;
}
