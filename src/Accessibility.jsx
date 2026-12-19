import React,{useLayoutEffect} from 'react';
import {Accessibility,Contrast,MousePointer2,RotateCcw,Type,Wind} from 'lucide-react';
import {accessibilityDefaults,focusAccessibility} from './accessibility.mjs';

const features=[
 ['highContrast','Higher contrast','Stronger text and outlines',Contrast],
 ['largeControls','Larger controls','More room to tap and click',MousePointer2],
 ['reduceMotion','Reduce motion','Skip animations and smooth scrolling',Wind]
];

export function useAccessibility(prefs,section){
 useLayoutEffect(()=>{
  const root=document.documentElement;
  root.toggleAttribute('data-reduce-motion',!!prefs?.reduceMotion);
  root.toggleAttribute('data-high-contrast',!!prefs?.highContrast);
  root.toggleAttribute('data-large-controls',!!prefs?.largeControls);
 },[prefs?.reduceMotion,prefs?.highContrast,prefs?.largeControls]);
 useLayoutEffect(()=>{
  if(section==='accessibility'){
   const frame=requestAnimationFrame(focusAccessibility);
   return ()=>cancelAnimationFrame(frame);
  }
 },[section]);
}

export function AccessibilityPanel({prefs,update}){
 const change=patch=>update(s=>({...s,preferences:{...s.preferences,...patch}}));
 const changed=features.some(([id])=>prefs[id])||prefs.textSize==='large';
 return <section id="accessibility" tabIndex={-1} aria-labelledby="access-title" className="panel access-panel">
  <div className="access-head">
   <h2 id="access-title"><Accessibility size={20}/>Accessibility</h2>
   <button type="button" className="access-reset" disabled={!changed} aria-label="Reset accessibility settings" onClick={()=>change(accessibilityDefaults)}><RotateCcw size={15}/>Reset</button>
  </div>
  <div className="access-rows">
   <label className="access-row">
    <Type size={18}/><span>Text size</span>
    <select aria-label="Text size" value={prefs.textSize||'comfortable'} onChange={e=>change({textSize:e.target.value})}>
     <option value="comfortable">Standard</option><option value="large">Large</option>
    </select>
   </label>
   {features.map(([id,label,hint,Icon])=><label key={id} className="access-row">
    <Icon size={18}/>
    <span><span id={id+'-label'}>{label}</span><small id={id+'-hint'}>{hint}</small></span>
    <input type="checkbox" role="switch" aria-labelledby={id+'-label'} aria-describedby={id+'-hint'}
     checked={!!prefs[id]} onChange={e=>change({[id]:e.target.checked})}/>
   </label>)}
  </div>
 </section>
}
