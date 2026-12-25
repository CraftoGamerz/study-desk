import React,{useMemo,useState} from 'react';
import {BookOpen,RefreshCw,Search,X} from 'lucide-react';
import {bookLabel,resumePage} from './bookFiles.mjs';
import {rank} from './search.mjs';
import {useClassSync} from './Sharing.jsx';
import PdfPreview from './PdfPreview.jsx';
import './class-books.css';

export default function ClassBooks({catalog,state,go}){
 const {busy,error,syncNow}=useClassSync();
 const [query,search]=useState(''),[filter,choose]=useState('all');
 const room=catalog.classroom;
 const books=useMemo(()=>{
  const opened=new Map((state.history||[]).map(h=>[h.id,h]));
  return catalog.pdfs.filter(pdf=>pdf.classBook&&!pdf.historical).map(pdf=>{
   const entry=opened.get('pdf:'+pdf.id),saved=state.reading?.[pdf.id];
   const page=resumePage(pdf,state);
   const read=pdf.pages.reduce((sum,p)=>sum+(state.pages?.[pdf.id+':'+p.number]?.done?1:0),0);
   const started=!!(saved||entry||read||page>1||state.lastRead?.id===pdf.id);
   const status=read===pdf.pageCount?'finished':started?'reading':'new';
   return {pdf,...bookLabel(pdf),page,read,status,started};
  }).sort((a,b)=>a.title.localeCompare(b.title));
 },[catalog.pdfs,state.pages,state.history,state.lastRead,state.reading]);
 const visible=rank(books.filter(b=>filter==='all'||b.status===filter),query,b=>b.title+' '+b.author);
 const waiting=room.deferred?.some(f=>/^[1-8]\/Book - .+\.pdf$/i.test(f));
 const paused=room.policy?.paused;
 const status=busy?'Syncing class resources…':paused?'Class sharing is paused.':
  error?'Sync unavailable. You can still open downloaded books.':
  waiting?'New books are waiting. Select Sync now to download them.':'';
 return <section className="class-books" aria-label="Class books">
  <div className="shelf-tools">
   <label className="shelf-query"><Search size={17}/>
    <input aria-label="Search class books" placeholder="Search titles or authors" value={query} onChange={e=>search(e.target.value)}/>
   </label>
   {query&&<button className="icon-button" aria-label="Clear book search" onClick={()=>search('')}><X size={17}/></button>}
   <select aria-label="Reading status" value={filter} onChange={e=>choose(e.target.value)}>
    <option value="all">All books</option><option value="reading">Reading</option>
    <option value="new">Not started</option><option value="finished">Finished</option>
   </select>
   <button className="button secondary" onClick={syncNow} disabled={busy} title="Sync now" aria-label="Sync now"><RefreshCw size={16}/><span>Sync now</span></button>
  </div>
  <p className="small muted shelf-count" role="status">{visible.length===books.length?books.length:visible.length+' of '+books.length} {books.length===1?'book':'books'}{status&&' · '+status}</p>
  <div className="class-book-grid">
   {visible.map(({pdf,title,author,page,read,started})=>
    <button className="class-book" key={pdf.id} onClick={()=>go('reader',{pdf:pdf.id,page:String(page)})}
     aria-label={(started?'Resume ':'Read ')+title+(author?' by '+author:'')+', page '+page+' of '+pdf.pageCount+', '+read+' pages marked read'}>
     <PdfPreview pdf={pdf} page={1}/>
     <strong>{title}</strong>
     {author&&<span className="book-author">{author}</span>}
     <span className="book-place">{read===pdf.pageCount?'Finished':started?'Continue · p. '+page:pdf.pageCount+' pages'}</span>
     <span className="book-meter"><span style={{width:(100*read/pdf.pageCount)+'%'}}/></span>
    </button>)}
  </div>
  {visible.length===0&&<div className="empty"><BookOpen size={26}/>
   <h3>{books.length?'No matching books':busy?'Checking for books…':'No class books yet'}</h3>
   {books.length>0?<button className="text-button" onClick={()=>{search('');choose('all')}}>Clear filters</button>:
    !status&&<p>Books appear here when your class library syncs.</p>}
  </div>}
 </section>;
}
