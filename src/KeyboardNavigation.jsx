import React,{useEffect,useRef,useState} from 'react';
import {Keyboard} from 'lucide-react';
import {nextByDirection} from './keyboardNavigation.mjs';
const groups='.compact-nav,.sidebar nav,.video-study-grid,.library-grid,.pdf-grid,.assignment-grid,.continue-grid,.book-shelf-grid,.sheet-tabs,.page-list,.chapter-links,.table-card tbody';
const controls='button:not([disabled]),a[href],input:not([disabled]),select:not([disabled])';
function visible(el){return el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[hidden],[inert]');}
function items(group){
 if(group.matches('tbody'))return [...group.querySelectorAll('tr')].flatMap(r=>[...r.querySelectorAll(controls)].filter(visible));
 if(group.matches('.compact-nav,.sidebar nav,.sheet-tabs,.page-list,.chapter-links'))return [...group.querySelectorAll(controls)].filter(visible);
 return [...group.children].map(card=>card.matches(controls)?card:card.querySelector(controls)).filter(el=>el&&visible(el));
}
export default function KeyboardNavigation(){
 const [open,setOpen]=useState(false),dialog=useRef(null),previous=useRef(null);
 useEffect(()=>{if(open){previous.current=document.activeElement;dialog.current?.showModal();}else dialog.current?.close();},[open]);
 useEffect(()=>{const onKey=e=>{
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.isComposing)return;
 const target=e.target instanceof Element?e.target:null;
 if(!target||target.closest('input,textarea,select,[contenteditable="true"],[role="textbox"],[role="combobox"],.textLayer,.pdf-page-stage,video,iframe,dialog[open],#row-dialog'))return;
 if(window.getSelection()?.toString())return;
 if(e.altKey){if(!['ArrowUp','ArrowDown'].includes(e.key)||e.shiftKey)return;const links=[...document.querySelectorAll('.compact-nav button,.sidebar nav button')].filter(visible),index=links.findIndex(x=>x.getAttribute('aria-current')==='page'),next=index+(e.key==='ArrowDown'?1:-1);if(links[next]){e.preventDefault();links[next].click();links[next].focus({preventScroll:true});}return;}
 if(document.querySelector('.drawer-active')&&['/','?'].includes(e.key))return;
 if(e.key==='/'){const search=document.querySelector('[aria-label="Search your study desk"]');if(search){e.preventDefault();search.focus();search.select();}return;}
 if(e.key==='?'){e.preventDefault();setOpen(true);return;}
 if(e.shiftKey||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 let group=target.closest(groups);
 if(!group){if(!['BODY','HTML','MAIN'].includes(target.tagName))return;if(['Home','End'].includes(e.key))return;group=[...document.querySelectorAll('main '+groups.split(',').filter(x=>!x.startsWith('.sidebar')&&!x.startsWith('.compact-nav')).join(',main '))].find(visible);}
 if(!group)return;const nodes=items(group),index=nodes.indexOf(target.closest(controls));
 const rects=nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
 const next=nextByDirection(rects,index,e.key);if(next<0)return;e.preventDefault();nodes[next].focus({preventScroll:true});nodes[next].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 };document.addEventListener('keydown',onKey);return()=>document.removeEventListener('keydown',onKey);},[]);
 const close=()=>{setOpen(false);previous.current?.focus?.({preventScroll:true});};
 return <><button className='keyboard-help icon-button' aria-keyshortcuts='?' aria-label='Keyboard shortcuts' title='Keyboard shortcuts (?)' onClick={()=>setOpen(true)}><Keyboard size={18}/></button><dialog className='keyboard-dialog' ref={dialog} aria-labelledby='keyboard-title' onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}><div className='section-heading'><h2 id='keyboard-title'>Keyboard shortcuts</h2><button onClick={close} aria-label='Close keyboard shortcuts'>×</button></div><dl><dt>Alt + B</dt><dd>Toggle left navigation</dd><dt>Space</dt><dd>Play / pause the open video</dd><dt>← / → with video</dt><dd>Seek back / forward 5 seconds</dd><dt>&lt; / &gt;</dt><dd>Decrease / increase video speed</dd><dt>↑ ↓ ← →</dt><dd>Move through focused lists, cards and worksheet controls</dd><dt>Enter / Space</dt><dd>Open or activate the focused control</dd><dt>Home / End</dt><dd>First / last item in the focused list</dd><dt>Alt + ↑ / ↓</dt><dd>Previous / next sidebar section</dd><dt>Alt + ← / →</dt><dd>Browser back / forward</dd><dt>/</dt><dd>Search your study desk</dd><dt>?</dt><dd>Show these shortcuts</dd><dt>Tab / Shift + Tab</dt><dd>Move between controls and lists</dd></dl><p className='small muted'>Typing, PDF text selection and YouTube’s own controls keep their usual keys.</p></dialog></>;
}
