import {focusAccessibility} from './accessibility.mjs';
import {normalize,distance} from './search.mjs';
import {X,ArrowLeft,Search,Files,BookOpen,FileText,ListChecks,PlayCircle,LayoutGrid} from 'lucide-react';
import {menuSearchItems} from './menuSearch.mjs';
import {subjectQueues} from './videoStudy.mjs';
import React,{useState,useMemo,useEffect,useRef} from 'react';
import {tasksOf} from './model.mjs';
import {globalRank} from './globalSearch.mjs';
import {bookLabel,resumePage} from './bookFiles.mjs';
const icons={Video:PlayCircle,Menu:LayoutGrid,Topic:Files,PDF:FileText,Book:BookOpen,Assignment:ListChecks,'Resume video':PlayCircle};
export default function GlobalSearch({catalog,state,route}){
 const input=useRef(null);
 const [compact,setCompact]=useState(()=>window.innerWidth<=620);
 useEffect(()=>{
  const width=window.matchMedia('(max-width:620px)');
  const resize=()=>setCompact(width.matches);
  width.addEventListener('change',resize);
  return ()=>width.removeEventListener('change',resize);
 },[]);
 const [query,setQuery]=useState(''),[open,setOpen]=useState(false),[active,setActive]=useState(0);
 const [,rerender]=useState(0);useEffect(()=>{const fn=()=>rerender(v=>v+1);window.addEventListener('study-scope',fn);return()=>window.removeEventListener('study-scope',fn);},[]);
 const scope=route.get('collection')||catalog.workbooks.find(b=>b.id===route.get('book'))?.collection||sessionStorage.getItem('study-current-semester')||state.preferences?.defaultSemester||'Semester 3';
 const hidden=catalog.classroom?.policy?.hidden;
 const items=useMemo(()=>{
  const topics=tasksOf(catalog).filter(r=>r.collection===scope).map(r=>({
   title:r.title,detail:[r.sheetName,r.module&&'Module '+r.module].filter(Boolean).join(' \u00b7 '),
   kind:'Topic',topicId:r.id,url:'#view=library&book='+r.bookId+'&sheet='+r.sheetId+'&row='+r.id
  }));
  const pdfs=catalog.pdfs.filter(p=>!p.historical&&(p.classBook||p.collection===scope||!/Semester/i.test(p.collection))).map(p=>{
   const label=p.classBook?bookLabel(p):null;
   return {title:label?[label.title,label.author].filter(Boolean).join(' - '):p.title,
    detail:label?'Class books':p.collection,kind:'PDF',url:'#view=reader&pdf='+p.id+'&page='+resumePage(p,state)};
  });
  const books=hidden?.includes('reading')?[]:[
   ...(catalog.workbooks.find(b=>b.id==='W10')?.sheets.find(s=>s.name==='Book library')?.rows.filter(r=>r.task)||[]),
   ...Object.entries(state.reading||{}).filter(([id])=>id.startsWith('book-')).map(([id,b])=>({id,title:b.title}))
  ].map(b=>({title:b.title,detail:'Bookshelf',kind:'Book',url:'#view=reading&book='+b.id}));
  const assignments=hidden?.includes('assignments')?[]:(state.assignments||[]).filter(a=>!a.collection||a.collection===scope).map(a=>({
   title:a.title,detail:a.subject||'Assignment',kind:'Assignment',url:'#view=assignments&assignment='+a.id
  }));
  return [...topics,...pdfs,...books,...assignments];
 },[catalog,state.reading,state.lastRead,state.history,state.assignments,scope,hidden]);
 const watchId=route.get('watch'),mode=route.get('mode')||'classes';
 const results=useMemo(()=>{
  if(!open||!query.trim())return [];
  const playing=tasksOf(catalog).find(r=>r.id===watchId);
  const feed=subjectQueues(catalog,state,scope,mode,playing).filter(g=>g.next).map(g=>({
   subject:g.title,topic:g.next.title,
   title:g.title+' \u00b7 '+g.choices[0].title,detail:g.next.title+' \u00b7 '+g.next.collection,
   kind:g.choices[0].doing?'Resume video':'Video',rowId:g.next.id,url:'#view=overview&watch='+g.next.id+'&mode='+mode
  }));
  const q=normalize(query);
  const preferred=globalRank(feed,query),normal=globalRank(items,query);
  const menus=globalRank(menuSearchItems(scope).filter(item=>!hidden?.includes(new URLSearchParams(item.url.slice(1)).get('view'))),query);
  const directMenus=menus.filter(m=>normalize(m.title).includes(q)||normalize(m.detail).split(' ').includes(q)||distance(q,normalize(m.title),2)<=2);
  const bookPdfs=globalRank(normal.filter(x=>x.kind==='PDF'&&!/Semester/i.test(x.detail)).map(x=>({...x,detail:''})),query);
  const boosted=new Set(bookPdfs.map(x=>x.url));
  const feedRows=new Set(preferred.map(p=>p.rowId));
  const direct=[],partial=[],similar=[];
  const rest=normal.filter(x=>!boosted.has(x.url)&&!feedRows.has(x.topicId));
  for(const item of [...bookPdfs,...directMenus,...preferred,...rest,...menus.filter(m=>!directMenus.includes(m))]){
   const text=normalize(item.title+' '+item.detail);
   if((' '+text+' ').includes(' '+q+' ')||normalize(item.subject).startsWith(q)||normalize(item.title).startsWith(q))direct.push(item);
   else if(text.includes(q))partial.push(item);
   else similar.push(item);
  }
  return direct.concat(partial,similar).slice(0,12);
 },[open,query,catalog,state,scope,mode,watchId,items,hidden]);

 const expanded=open&&!!query.trim();
 const selected=Math.max(0,Math.min(active,results.length-1));
 useEffect(()=>{
  if(!expanded||!results.length)return;
  const el=document.getElementById('global-result-'+selected);
  if(!el)return;
  const list=el.parentElement;
  if(el.offsetTop<list.scrollTop)list.scrollTop=el.offsetTop;
  else if(el.offsetTop+el.offsetHeight>list.scrollTop+list.clientHeight)
   list.scrollTop=el.offsetTop+el.offsetHeight-list.clientHeight;
 },[selected,expanded,results]);
 const choose=i=>{
  const result=results[i];
  if(!result)return;
  if(result.rowId&&route.get('watch')&&(route.get('view')||'overview')==='overview')
   window.dispatchEvent(new CustomEvent('study-watch-request',{detail:result.rowId}));
  else location.hash=result.url;
  setOpen(false);
  input.current.blur();
  if(result.url.endsWith('section=accessibility'))requestAnimationFrame(focusAccessibility);
 };
 const keys=e=>{
  if(e.isComposing||e.nativeEvent.isComposing)return;
  if(e.key==='Escape'){
   e.preventDefault();setOpen(false);if(compact)input.current.blur();
   return;
  }
  if(!query.trim())return;
  if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();
   if(!open){setOpen(true);setActive(0);return}
   setActive(Math.max(0,Math.min(results.length-1,selected+(e.key==='ArrowDown'?1:-1))));
  }
  if(e.key==='Enter'&&expanded){e.preventDefault();choose(selected)}
 };
 return <div className="global-search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
  <button className="search-back" aria-label="Close search" type="button"
   onClick={e=>{setOpen(false);e.currentTarget.blur();input.current?.blur()}}><ArrowLeft size={19}/></button>
  <Search className="search-symbol" size={17} aria-hidden="true"/>
  <input ref={input} enterKeyHint="search" aria-label="Search your study desk" role="combobox" aria-autocomplete="list" aria-keyshortcuts="/"
   aria-expanded={expanded} aria-controls={expanded?'global-results':undefined}
   aria-activedescendant={expanded&&results[selected]?'global-result-'+selected:undefined}
   placeholder={compact?'Search':'Search '+scope+', books & menus\u2026'} value={query}
   onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
   onChange={e=>{setQuery(e.target.value);setActive(0);setOpen(true)}} onKeyDown={keys}/>
  {!query&&<kbd aria-hidden="true">/</kbd>}
  {query&&<button type="button" className="search-clear" title="Clear search" aria-label="Clear search"
    onClick={()=>{setQuery('');setActive(0);input.current?.focus();setOpen(false)}}><X size={16}/></button>}
  <span role="status" className="sr-only">{expanded?(results.length?results.length+(results.length===1?' result':' results'):'No matches'):''}</span>
  {expanded&&<div className="global-results" id="global-results" role="listbox" aria-label="Search results">
   {results.length?results.map((x,i)=>{
     const Icon=icons[x.kind]||Files;
     return <button type="button" role="option" tabIndex={-1} aria-selected={i===selected}
     id={'global-result-'+i} key={x.url} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}>
     <Icon size={17} className="result-symbol" aria-hidden="true"/>
     <span className="result-copy" title={x.title}>
      <span className="result-title">{x.topic||x.title}</span>
      {x.kind!=='Menu'&&<small className="result-detail">{x.subject||x.detail}</small>}
     </span><small className="result-kind">{x.kind}</small>
   </button>}):<p role="option" aria-disabled="true">No matches in {scope}. Try another subject or title.</p>}
  </div>}
 </div>;
}
