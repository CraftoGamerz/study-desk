function keys(){
 const id=window.deskId;
 return {
  speed:'study-playback-rate-'+id,sidebar:'study-sidebar-closed-'+id,
  density:'density-'+id,notify:'deskNotify-'+id,timer:'study-desk-timer-'+id
 };
}
export function readDevice(){
 const k=keys();
 let focus;
 try{focus=JSON.parse(localStorage[k.timer]||'{}').duration}catch{}
 const speed=Number(localStorage[k.speed]??localStorage['study-playback-rate']);
 return {
  density:localStorage[k.density]==='compact'?'compact':'normal',
  collapsed:(localStorage[k.sidebar]??localStorage['study-sidebar-closed'])==='true',
  speed:speed>=.25&&speed<=4?speed:1,
  notify:localStorage[k.notify]==='yes',sync:localStorage[k.notify+'-auto']!=='off',
  focus:[15,25,45,60].includes(focus)?focus:25
 };
}
export function applyDevice(prefs){
 localStorage.setItem('study-theme',prefs.theme);
 const d=prefs.device;
 if(!d)return;
 const k=keys();
 localStorage[k.speed]=d.speed;
 localStorage[k.sidebar]=d.collapsed;
 localStorage[k.density]=d.density;
 localStorage[k.notify]=d.notify?'yes':'no';
 localStorage[k.notify+'-auto']=d.sync?'on':'off';
 if(readDevice().focus!==d.focus){
  localStorage[k.timer]=JSON.stringify({duration:d.focus,remaining:d.focus*60,end:null,label:''});
 }
}
export function changeDevice(field,value){
 const k=keys();
 const key=field==='sync'?k.notify+'-auto':k[field];
 if(localStorage[key]===String(value))return;
 localStorage[key]=value;
 deviceChanged();
}
export function deviceChanged(){
 window.dispatchEvent(new Event('desk-device'));
}
