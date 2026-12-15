import {normalize,distance} from './search.mjs';
import {X} from 'lucide-react';
import {menuSearchItems} from './menuSearch.mjs';
import {subjectQueues} from './videoStudy.mjs';
import React,{useState,useMemo,useEffect,useRef} from 'react';
import {tasksOf} from './model.mjs';
import {globalRank} from './globalSearch.mjs';
export default function GlobalSearch({catalog,state,route}){
 const input=useRef(null);
 const [query,setQuery]=useState(''),[open,setOpen]=useState(false),[active,setActive]=useState(0);
 const [,rerender]=useState(0);useEffect(()=>{const fn=()=>rerender(v=>v+1);window.addEventListener('study-scope',fn);return()=>window.removeEventListener('study-scope',fn);},[]);
 const scope=route.get('collection')||catalog.workbooks.find(b=>b.id===route.get('book'))?.collection||sessionStorage.getItem('study-current-semester')||state.preferences?.defaultSemester||'Semester 3';
 const items=useMemo(()=>[...tasksOf(catalog).filter(r=>r.collection===scope).map(r=>({title:r.title,detail:r.sheetName+' · Module '+(r.module||'—'),kind:'Topic',url:'#view=library&book='+r.bookId+'&sheet='+r.sheetId+'&row='+r.id})),...catalog.pdfs.filter(p=>!p.historical&&(p.collection===scope||!/Semester/i.test(p.collection))).map(p=>({title:p.title,detail:p.collection,kind:'PDF',url:'#view=reader&pdf='+p.id+'&page='+(state.reading?.[p.id]?.stopPage||1)})),...(catalog.workbooks.find(b=>b.id==='W10')?.sheets.find(s=>s.name==='Book library')?.rows.filter(r=>r.task)||[]).map(b=>({title:b.title,detail:'Bookshelf',kind:'Book',url:'#view=reading&book='+b.id})),...Object.entries(state.reading||{}).filter(([id])=>id.startsWith('book-')).map(([id,b])=>({title:b.title,detail:'Bookshelf',kind:'Book',url:'#view=reading&book='+id})),...(state.assignments||[]).filter(a=>!a.collection||a.collection===scope).map(a=>({title:a.title,detail:a.subject||'Assignment',kind:'Assignment',url:'#view=assignments&assignment='+a.id}))],[catalog,state,scope]);
 const watchId=route.get('watch'),mode=route.get('mode')||'classes';
 const results=useMemo(()=>{
  if(!open||!query.trim())return [];
  const playing=tasksOf(catalog).find(r=>r.id===watchId);
  const feed=subjectQueues(catalog,state,scope,mode,playing).filter(g=>g.next).map(g=>({title:g.title+' · '+g.choices[0].title,detail:g.next.title+' · '+g.next.collection,kind:'Resume video',rowId:g.next.id,url:'#view=overview&watch='+g.next.id+'&mode='+mode}));
  const preferred=globalRank(feed,query),normal=globalRank(items,query);
  const menus=globalRank(menuSearchItems(scope),query),q=normalize(query),directMenus=menus.filter(m=>normalize(m.title).includes(q)||normalize(m.detail).split(' ').includes(q)||distance(q,normalize(m.title),2)<=2);
  const bookPdfs=globalRank(normal.filter(x=>x.kind==='PDF'&&!/Semester/i.test(x.detail)).map(x=>({...x,detail:''})),query);
  const boosted=new Set(bookPdfs.map(x=>x.url));
  return [...bookPdfs,...directMenus,...preferred,...normal.filter(x=>!boosted.has(x.url)).filter(x=>!preferred.some(p=>x.url.endsWith('&row='+p.rowId))),...menus.filter(m=>!directMenus.includes(m))].slice(0,12);
 },[open,query,catalog,state,scope,mode,watchId,items]);

 const choose=i=>{if(!results[i])return;const result=results[i];if(result.rowId&&route.get('watch')&&(route.get('view')||'overview')==='overview')window.dispatchEvent(new CustomEvent('study-watch-request',{detail:result.rowId}));else location.hash=result.url;setOpen(false);};
 return <div className='global-search' onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}><input ref={input} aria-label='Search your study desk' role='combobox' aria-expanded={open&&!!query} aria-controls='global-results' aria-activedescendant={open&&results[active]?'global-result-'+active:undefined} placeholder={'Search '+scope+', books & menus…'} value={query} onFocus={()=>setOpen(true)} onChange={e=>{setQuery(e.target.value);setActive(0);setOpen(true);}} onKeyDown={e=>{if(e.key==='Escape')setOpen(false);if(e.key==='ArrowDown'){e.preventDefault();setActive(a=>Math.min(results.length-1,a+1));}if(e.key==='ArrowUp'){e.preventDefault();setActive(a=>Math.max(0,a-1));}if(e.key==='Enter'){e.preventDefault();choose(active);}}}/>{query&&<button type='button' className='search-clear' title='Clear search' aria-label='Clear search' onClick={()=>{setQuery('');setOpen(false);setActive(0);input.current?.focus();}}><X size={16}/></button>}{open&&query&&<div className='global-results' id='global-results' role='listbox'>{results.length?results.map((x,i)=><button role='option' aria-selected={i===active} id={'global-result-'+i} key={x.url} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}><span>{x.title}<small>{x.detail}</small></span><small>{x.kind}</small></button>):<p>No matches in {scope}. Try another subject or title.</p>}</div>}</div>;
}
