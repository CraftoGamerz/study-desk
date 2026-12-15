import {Ellipsis,BookmarkCheck,MapPin,ArrowRight,SunMoon,Minus,Plus,ListTree} from 'lucide-react';
import {isBookPdf,markPdfRead} from './bookFiles.mjs';
import {MousePointer2,Highlighter,Maximize,Minimize,Hand,TextCursor,Scan,MessageSquare} from 'lucide-react';
import ContinuousPages from './ContinuousPages.jsx';
import PdfPage from './PdfPage.jsx';
import {pdfOptions} from './pdfOptions.mjs';
import VideoThumbnail from './VideoThumbnail.jsx';
import React,{useState,useEffect,useLayoutEffect,useRef} from 'react';
import {ArrowLeft,ChevronLeft,ChevronRight,Check,Bookmark,ExternalLink,Search,FileText,BookOpen} from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {rank} from './search.mjs';
import {Checkpoint} from './Reading.jsx';
import Annotations from './Annotations.jsx';
import {addVisit} from './activity.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
function flattenOutline(items,depth=0,result=[]){for(const item of items||[]){if(item?.dest)result.push({title:String(item.title||'PDF section').slice(0,240),dest:item.dest,depth});if(item?.items?.length)flattenOutline(item.items,depth+1,result);}return result;}
function destinationFocus(dest){const mode=dest?.[1]?.name,num=value=>typeof value==='number'&&Number.isFinite(value)?value:null;if(mode==='XYZ'){const y=num(dest[3]);return y===null?null:{x:num(dest[2])??0,y};}if(mode==='FitH'||mode==='FitBH'){const y=num(dest[2]);return y===null?null:{x:0,y};}if(mode==='FitR'){const left=num(dest[2]),bottom=num(dest[3]),right=num(dest[4]),top=num(dest[5]);if([left,bottom,right,top].every(Number.isFinite))return{x:(left+right)/2,y:(bottom+top)/2};}return null;}
export default function Reader({catalog,state,update,route,go,embedded=false}){
 const pdf=catalog.pdfs.find(p=>p.id===route.get('pdf'));
 const initialPage=Math.max(1,Math.min(pdf?.pageCount||1,parseInt(route.get('page'))||1));
 const [page,setPage]=useState(initialPage),[target,setTarget]=useState({page:initialPage,smooth:false});
 useEffect(()=>{setPage(initialPage);setTarget({page:initialPage,smooth:false});},[pdf?.id,initialPage]);
 const [doc,setDoc]=useState(null),[outline,setOutline]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[search,setSearch]=useState(''),[bookmarksOnly,setBookmarksOnly]=useState(false),[zoom,setZoom]=useState(1),[width,setWidth]=useState(600),[jump,setJump]=useState(String(page));
 const [compact,setCompact]=useState(false);
 const overflow=useRef(null);
 useEffect(()=>{
  const el=controls.current;if(!el)return;
  const observer=new ResizeObserver(([entry])=>setCompact(entry.contentRect.width<510));
  observer.observe(el);
  const close=e=>{
   if(!overflow.current?.open)return;
   if(e.key==='Escape'){e.preventDefault();overflow.current.open=false;overflow.current.querySelector('summary').focus()}
   else if(!e.key&&!overflow.current.contains(e.target))overflow.current.open=false;
  };
  document.addEventListener('pointerdown',close);document.addEventListener('keydown',close);
  return()=>{observer.disconnect();document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',close)};
 },[pdf?.id]);
 const sectionJumps=outline.length?outline:(pdf?.sections||[]).map(section=>({title:section.title,page:section.page}));
 const readerRoot=useRef(null),pageIndex=useRef(null),activePage=useRef(page);activePage.current=page;
 const [fullscreen,setFullscreen]=useState(false),[fullscreenError,setFullscreenError]=useState('');
 useEffect(()=>{const changed=()=>{setFullscreen(document.fullscreenElement===readerRoot.current);setTarget({page:activePage.current,smooth:false});};document.addEventListener('fullscreenchange',changed);return()=>document.removeEventListener('fullscreenchange',changed);},[]);
 async function toggleFullscreen(){try{setFullscreenError('');if(document.fullscreenElement===readerRoot.current)await document.exitFullscreen();else if(readerRoot.current?.requestFullscreen)await readerRoot.current.requestFullscreen();else setFullscreenError('Fullscreen is unavailable in this browser.');}catch{setFullscreenError('Could not enter fullscreen. Try opening this reader in your browser.');}}
 useEffect(()=>{const list=pageIndex.current,row=list?.querySelector('[aria-current=page]');if(!row)return;const a=list.getBoundingClientRect(),b=row.getBoundingClientRect();if(b.top<a.top+8||b.bottom>a.bottom-8)list.scrollTop+=b.top-a.top-(a.height-b.height)/2;},[page,search,bookmarksOnly,fullscreen]);
 const canvas=useRef(null),container=useRef(null),controls=useRef(null);
 const [annotationMode,setAnnotationMode]=useState('cursor');
 const previousZoom=useRef(zoom);
 useEffect(()=>{const before=previousZoom.current;previousZoom.current=zoom;setAnnotationMode(mode=>before<=1&&zoom>1&&mode==='cursor'?'pan':before>1&&zoom<=1&&mode==='pan'?'cursor':mode);},[zoom]);
 const zoomAnchor=useRef(null);
 const changeZoom=value=>{
  const el=container.current,pane=el?.closest('.reader-fullscreen,.pdf-study-drawer'),top=(controls.current?.getBoundingClientRect().bottom||0)+32;
  const node=[...(el?.querySelectorAll('[data-pdf-page]')||[])].find(n=>n.getBoundingClientRect().bottom>top);
  if(node){const r=node.getBoundingClientRect();zoomAnchor.current={number:node.dataset.pdfPage,fraction:(top-r.top)/Math.max(1,r.height),top,pane};}
  setZoom(value);
 };
 useLayoutEffect(()=>{const a=zoomAnchor.current;if(!a)return;zoomAnchor.current=null;const node=container.current?.querySelector('[data-pdf-page="'+a.number+'"]');if(!node)return;const r=node.getBoundingClientRect(),delta=r.top+r.height*a.fraction-a.top;if(a.pane)a.pane.scrollTop+=delta;else window.scrollBy({top:delta,behavior:'instant'});},[zoom,width]);

 useEffect(()=>{const el=container.current;if(!el)return;let last=0;const wheel=e=>{if(!e.altKey||e.ctrlKey||e.metaKey||!e.deltaY)return;e.preventDefault();const now=performance.now();if(now-last<120)return;last=now;changeZoom(v=>Math.max(.5,Math.min(3,Math.round((v+(e.deltaY<0?.25:-.25))*100)/100)));};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[pdf?.id]);
 useEffect(()=>{const el=controls.current;if(!el)return;const observer=new ResizeObserver(()=>el.parentElement.style.setProperty('--reader-controls-height',el.offsetHeight+'px'));observer.observe(el);return()=>observer.disconnect();},[pdf?.id]);
 useEffect(()=>{if(!pdf)return;setDoc(null);setError('');setLoading(true);const task=pdfjs.getDocument(pdfOptions(pdf.id));let alive=true;task.promise.then(d=>{if(alive)setDoc(d);}).catch(e=>{if(alive){setError(e.message);setLoading(false);}});return()=>{alive=false;task.destroy();};},[pdf?.id]);
 useEffect(()=>{if(!doc){setOutline([]);return;}let alive=true;doc.getOutline().then(items=>{if(alive)setOutline(flattenOutline(items));}).catch(()=>{if(alive)setOutline([]);});return()=>{alive=false;};},[doc]);
 useEffect(()=>{const el=container.current;if(!el)return;let resizeTimer,resizePage;
  const observer=new ResizeObserver(([e])=>{
   const next=Math.max(180,Math.floor(e.contentRect.width-18));
   const top=(controls.current?.getBoundingClientRect().bottom||0)+32;
   const node=el.querySelector('[data-pdf-page="'+activePage.current+'"]');
   if(node&&next!==lastWidth&&lastWidth){
    resizePage??=activePage.current;
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>{
     if(resizePage!==activePage.current)setTarget({page:resizePage,smooth:false});
     resizePage=null;
    },160);
    const r=node.getBoundingClientRect();
    if(r.top<top&&r.bottom>top)zoomAnchor.current={number:node.dataset.pdfPage,fraction:(top-r.top)/Math.max(1,r.height),top,pane:el.closest('.reader-fullscreen,.pdf-study-drawer')};}
   lastWidth=next;setWidth(next);
  });let lastWidth=0;observer.observe(el);return()=>{observer.disconnect();clearTimeout(resizeTimer)};},[pdf?.id]);
 useEffect(()=>{setJump(String(page));if(pdf)update(s=>addVisit({...s,lastRead:{id:pdf.id,page}},{id:'pdf:'+pdf.id,kind:'PDF',title:pdf.title+' · p. '+page,url:'#view=reader&pdf='+pdf.id+'&page='+page}));},[pdf?.id,page]);

 if(!pdf)return <div className="empty"><h2>Document not found</h2><button onClick={()=>go('library')}>Back to library</button></div>;
 const pid=`${pdf.id}:${page}`,p=state.pages[pid]||{done:false,bookmark:false,notes:''};
 const patch=v=>update(s=>({...s,pages:{...s.pages,[pid]:{...p,...v}}}));
 const navigate=(n,point=null,smooth=true)=>{const next=Math.max(1,Math.min(pdf.pageCount,n));setPage(next);setTarget({page:next,point,smooth});};
 const jumpToDestination=async destination=>{if(!doc||!destination)return;try{const resolved=typeof destination==='string'?await doc.getDestination(destination):destination;if(!Array.isArray(resolved)||!resolved.length)return;const pageRef=resolved[0],number=typeof pageRef==='number'?pageRef+1:await doc.getPageIndex(pageRef)+1;if(Number.isInteger(number)&&number>=1&&number<=doc.numPages)navigate(number,destinationFocus(resolved));}catch{}};
 const matchingPages=rank(pdf.pages.filter(pg=>!bookmarksOnly||state.pages[`${pdf.id}:${pg.number}`]?.bookmark),search,pg=>pg.text);
 const savePlace=<button title="Save my place" aria-label="Save my place" aria-pressed={state.reading?.[pdf.id]?.stopPage===page} onClick={()=>update(s=>({...s,reading:{...s.reading,[pdf.id]:{title:pdf.title,startPage:Math.min(s.reading?.[pdf.id]?.startPage||page,page),stopPage:page,totalPages:pdf.pageCount,position:s.reading?.[pdf.id]?.position||'',updatedAt:new Date().toISOString()}}}))}><MapPin size={17}/></button>;
 const sectionPicker=sectionJumps.length>0&&<label className="reader-section-jump pdf-icon-select" title="Jump to section"><ListTree size={17}/><select aria-label="Jump to PDF section" defaultValue="" onChange={e=>{if(e.target.value==="")return;const item=sectionJumps[Number(e.target.value)];if(item){if(item.dest)jumpToDestination(item.dest);else navigate(item.page);}e.currentTarget.value="";}}><option value="">PDF sections</option>{sectionJumps.map((item,i)=><option key={i} value={i}>{'\u00a0'.repeat(Math.min(12,(item.depth||0)*2))+item.title}</option>)}</select></label>;
 const pageActions=<><label className="pdf-icon-select" title="Page appearance"><SunMoon size={17}/><select aria-label='Reader page tone' value={state.preferences?.pdfTone||'original'} onChange={e=>update(s=>({...s,preferences:{...s.preferences,pdfTone:e.target.value}}))}><option value='original'>Original</option><option value='soft'>Soft gray</option><option value='night'>Night gray</option></select></label><button className={p.bookmark?'selected':''} title="Bookmark page" aria-label="Bookmark page" aria-pressed={p.bookmark} onClick={()=>patch({bookmark:!p.bookmark})}>{p.bookmark?<BookmarkCheck size={17}/>:<Bookmark size={17}/>}</button><button className='pdf-done' aria-pressed={p.done} aria-label={p.done?'Mark unread':'Mark read'} title={isBookPdf(pdf,state)&&!p.done?'Mark pages 1–'+page+' as read':'Toggle this page read'} onClick={()=>update(s=>markPdfRead(s,pdf,page,!s.pages[pid]?.done,isBookPdf(pdf,s)))}><Check size={15}/><span>{p.done?'Read':'Mark read'}</span></button></>;
 return <div ref={readerRoot} className={(embedded?'reader-embedded':'reader-full')+(fullscreen?' reader-fullscreen':'')}>{!embedded&&<div className="breadcrumb"><button onClick={()=>history.back()}>← Back</button><button onClick={()=>go('library')}><ArrowLeft size={15}/>Library</button><ChevronRight size={14}/><span>{pdf.collection}</span><button onClick={()=>go('reading')}>Reading room</button></div>}
  {!embedded&&<div className="page-heading reader-heading"><div><p className="eyebrow">PDF READER</p><h1>{pdf.title}</h1><p className="muted">{pdf.pageCount} file pages · {pdf.pages.filter(pg=>state.pages[`${pdf.id}:${pg.number}`]?.done).length} read · {pdf.historical?'Unlinked / older edition':'Linked study material'}</p></div><a className="button secondary" target="_blank" rel="noreferrer" href={`/api/file/${pdf.id}#page=${page}`}><ExternalLink size={16}/>Open original</a></div>}
  <details className="reader-checkpoint"><summary>Reading checkpoint</summary><Checkpoint key={pdf.id+':'+(state.reading?.[pdf.id]?.updatedAt||'')} id={pdf.id} title={pdf.title} total={pdf.pageCount} state={state} update={update} onResume={navigate}/></details><div className="reader-layout"><aside ref={pageIndex} className="reader-index"><label className="searchbox"><Search size={16}/><input aria-label="Find in PDF" placeholder="Find in this PDF…" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   {pdf.sections.length>0&&<div className="chapter-links"><p className="eyebrow">QUICK JUMPS</p>{pdf.sections.map(s=><button key={s.title} onClick={()=>navigate(s.page)}>{s.title}<span>p. {s.page}</span></button>)}</div>}
   <p className="eyebrow">PAGES {search&&'· SEARCH RESULTS'}</p><label className="check-label"><input type="checkbox" checked={bookmarksOnly} onChange={e=>setBookmarksOnly(e.target.checked)}/>Bookmarks only</label><div className="page-list">{matchingPages.map(pg=><button className={page===pg.number?'active':''} aria-current={page===pg.number?'page':undefined} key={pg.number} onClick={()=>navigate(pg.number)}><span className="page-number">{pg.number}</span><span>{pg.title}</span>{state.pages[`${pdf.id}:${pg.number}`]?.done?<Check size={13}/>:state.pages[`${pdf.id}:${pg.number}`]?.bookmark?<Bookmark size={13}/>:null}</button>)}</div>{!matchingPages.length&&<p className="small muted">No matching pages. Try fewer words or turn off the bookmark filter.</p>}
  </aside><div className="reader-main"><div className={'reader-controls'+(compact?' reader-slim':'')} ref={controls}><div className="pdf-control-group"><button className="icon-button" title={fullscreen?"Exit fullscreen (Esc)":"Fullscreen PDF"} aria-label={fullscreen?"Exit fullscreen PDF":"Fullscreen PDF"} onClick={toggleFullscreen}>{fullscreen?<Minimize size={18}/>:<Maximize size={18}/>}</button>{!compact&&savePlace}<form onSubmit={e=>{e.preventDefault();navigate(parseInt(jump)||1);e.currentTarget.querySelector('input').blur();}}><input aria-label="PDF page number" type="number" min="1" max={pdf.pageCount} value={jump} onChange={e=>setJump(e.target.value)} onBlur={e=>{if(!e.currentTarget.form.contains(e.relatedTarget))setJump(String(page))}}/><span>/ {pdf.pageCount}</span><button type="submit" title="Go to page" aria-label="Go to page"><ArrowRight size={16}/></button></form>{!compact&&sectionPicker}</div><div className="pdf-control-group pdf-zoom-set"><button aria-label="Zoom out PDF" onClick={()=>changeZoom(v=>Math.max(.5,Math.round((v-.25)*100)/100))} title="Zoom out" disabled={zoom<=.5}><Minus size={16}/></button><select title="Alt + scroll to zoom" aria-label="PDF zoom" value={zoom} onChange={e=>changeZoom(Number(e.target.value))}><option value="0.5">50%</option><option value="0.75">75%</option><option value="1">Fit width</option><option value="1.25">125%</option><option value="1.5">150%</option><option value="2">200%</option><option value="2.5">250%</option><option value="3">300%</option>{![.5,.75,1,1.25,1.5,2,2.5,3].includes(zoom)&&<option value={zoom}>{Math.round(zoom*100)}%</option>}</select><button aria-label="Zoom in PDF" onClick={()=>changeZoom(v=>Math.min(3,Math.round((v+.25)*100)/100))} title="Zoom in" disabled={zoom>=3}><Plus size={16}/></button></div><div className="pdf-control-group pdf-actions">{compact?<details ref={overflow} className="pdf-more" onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}>
 <summary aria-label="More PDF controls" title="More PDF controls"><Ellipsis size={18}/></summary>
 <div onClick={e=>{if(e.target.closest('button'))overflow.current.open=false}} onChange={()=>{overflow.current.open=false}}>
 {savePlace}{sectionPicker}{pageActions}
 </div></details>:pageActions}</div></div>
   {fullscreenError&&<p role='alert'>{fullscreenError}</p>}<div className='pdf-tools-anchor'><div className='pdf-floating-tools' role='toolbar' aria-label='PDF annotation tools'>{[['cursor','Cursor — reading box',MousePointer2],['pan','Hand',Hand],['text','Highlight text',Highlighter],['area','Box highlight',Scan],['notes','Notes',MessageSquare]].map(([key,label,Icon])=><button key={key} className={key==='text'?'pdf-tool-divider':undefined} title={label} aria-label={label} aria-pressed={annotationMode===key} onClick={()=>setAnnotationMode(key)}><Icon size={19}/></button>)}</div></div><div className="pdf-canvas-wrap" ref={container}>{error&&<p className="error-box">{error}</p>}{doc?<ContinuousPages mode={annotationMode} setMode={setAnnotationMode} onNavigateDestination={jumpToDestination} doc={doc} pdf={pdf} target={target} onVisible={setPage} width={width} zoom={zoom} tone={state.preferences?.pdfTone||'original'} state={state} update={update}/>:<p>Opening page…</p>}</div>
   <div className="page-notes"><label>Page {page} · your recall notes<textarea rows="3" maxLength="10000" value={p.notes} placeholder="Close the page. What can you explain from memory?" onChange={e=>patch({notes:e.target.value})}/></label>{pdf.pages[page-1]?.links?.length>0&&<div className="page-resources"><h3>Resources linked on this page</h3>{pdf.pages[page-1].links.map((url,i)=><a className="resource-link" key={url} href={url} target="_blank" rel="noreferrer"><VideoThumbnail url={url}/>{/youtube\.com|youtu\.be/.test(url)?'Video':'Reference'} {i+1} · {new URL(url).hostname.replace('www.','')}<ExternalLink size={13}/></a>)}</div>}<details><summary>Legacy text highlights</summary><Annotations key={pdf.id+":"+page} pdf={pdf} page={page} text={pdf.pages[page-1]?.text||""} state={state} update={update} route={route}/></details></div>
  </div></div>
 </div>;
}



