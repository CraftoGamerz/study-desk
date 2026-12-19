export const accessibilityDefaults={textSize:'comfortable',highContrast:false,largeControls:false,reduceMotion:false};

export function reducedMotion(){
 return typeof document!=='undefined'&&(
  document.documentElement.hasAttribute('data-reduce-motion')||
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 );
}
export function focusAccessibility(){
 const panel=document.getElementById('accessibility');
 if(!panel)return;
 const top=document.querySelector('.topbar')?.getBoundingClientRect().height||68;
 window.scrollTo({top:Math.max(0,window.scrollY+panel.getBoundingClientRect().top-top-16),behavior:'instant'});
 panel.focus({preventScroll:true});
}

export function validateAccessibility(prefs){
 for(const key of ['highContrast','largeControls','reduceMotion']){
  if(prefs[key]!==undefined&&typeof prefs[key]!=='boolean')throw Error('Invalid accessibility preference.');
 }
}
