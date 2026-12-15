import React,{useState,useRef,useEffect} from 'react';
import {Languages,ScanText,ArrowUpRight} from 'lucide-react';
import {bengaliTranslationUrl} from './translation.mjs';
export default function TranslationActions({text,getImage}){
 const [recognized,setRecognized]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');const request=useRef(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 const value=text??recognized??'',url=bengaliTranslationUrl(value);
 async function read(){if(busy)return;setBusy(true);setError('');request.current=new AbortController();
  try{const image=getImage();const response=await fetch('/api/ocr',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image}),signal:request.current.signal});const result=await response.json();if(!response.ok)throw Error(result.error||'OCR failed. Please retry.');setRecognized(result.text.slice(0,5000));if(!result.text.trim())setError('No text found. Try a closer box around the printed words.');}
  catch(e){if(e.name!=='AbortError')setError(e.message);}finally{if(!request.current?.signal.aborted)setBusy(false);}
 }
 return <div className='translation-actions' aria-busy={busy}>{getImage&&<button type='button' disabled={busy} onClick={read} title='Send only this selected area to OCR.space'><ScanText size={16}/>{busy?'Reading text…':recognized===null?'Read text · OCR':'Retry OCR'}</button>}{recognized!==null&&<label>Detected text<textarea aria-label='Detected text for translation' value={recognized} maxLength={5000} rows={3} onChange={e=>setRecognized(e.target.value)}/></label>}{url&&<a className='button translation-link' href={url} target='_blank' rel='noreferrer' aria-label='Translate to Bengali'><Languages size={17}/>বাংলায় অনুবাদ<ArrowUpRight size={15}/></a>}{String(text||'').length>5000&&<small>Translation link uses the first 5,000 characters.</small>}{error&&<p className='small' role='alert'>{error}</p>}{busy&&<span className='sr-only' role='status'>Reading selected image text</span>}</div>;
}
export function SelectionTranslate(){
 const [selection,setSelection]=useState(null);
 useEffect(()=>{let timer;const pick=()=>{clearTimeout(timer);timer=setTimeout(()=>{const sel=window.getSelection(),node=sel?.anchorNode,el=node?.nodeType===1?node:node?.parentElement;
  if(!sel||sel.isCollapsed||!sel.rangeCount||el?.closest('input,textarea,[contenteditable=true],.pdf-page-stage,.pdf-annotation-editor,.selection-translate')){setSelection(null);return;}
  const text=sel.toString().trim();if(!text){setSelection(null);return;}const rect=sel.getRangeAt(0).getBoundingClientRect();setSelection({text,x:Math.max(8,Math.min(innerWidth-220,rect.left)),y:Math.max(70,Math.min(innerHeight-55,rect.bottom+8))});
 },100);};const clear=()=>setSelection(null),key=e=>{if(e.key==='Escape')clear();};document.addEventListener('selectionchange',pick);window.addEventListener('scroll',clear,true);window.addEventListener('keydown',key);return()=>{clearTimeout(timer);document.removeEventListener('selectionchange',pick);window.removeEventListener('scroll',clear,true);window.removeEventListener('keydown',key);};},[]);
 return selection?<a className='selection-translate button' style={{left:selection.x,top:selection.y}} onPointerDown={e=>e.preventDefault()} href={bengaliTranslationUrl(selection.text)} target='_blank' rel='noreferrer' aria-label='Translate selected text to Bengali'><Languages size={17}/>বাংলায় অনুবাদ<ArrowUpRight size={15}/></a>:null;
}
