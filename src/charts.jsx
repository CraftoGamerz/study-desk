import React from 'react';
import {addDays,today,statusLabels} from './model.mjs';
const colors=['#85898f','#7898bf','#729b81','#b9a16b'];
export function Donut({counts}){
 const total=Object.values(counts).reduce((a,b)=>a+b,0);let before=0;
 return <div className="donut-layout"><div className="donut"><svg viewBox="0 0 160 160" role="img" aria-label={Object.entries(counts).map(([k,v])=>`${statusLabels[k]} ${v}`).join(', ')}><circle cx="80" cy="80" r="62" fill="none" stroke="#ecebe6" strokeWidth="17"/>{Object.entries(counts).map(([key,n],i)=>{const length=total?n/total*389.56:0,offset=-before;before+=length;return <circle key={key} cx="80" cy="80" r="62" fill="none" stroke={colors[i]} strokeWidth="17" strokeDasharray={`${length} ${389.56-length}`} strokeDashoffset={offset} transform="rotate(-90 80 80)"/>;})}</svg><div><strong>{total?Math.round(counts.done/total*100):0}%</strong><span>complete</span></div></div><ul className="legend">{Object.entries(counts).map(([k,n],i)=><li key={k}><span className="swatch" style={{background:colors[i]}}/>{statusLabels[k]}<b>{n.toLocaleString()}</b></li>)}</ul></div>;
}
export function Activity({sessions}){
 const sum={};sessions.forEach(s=>sum[s.date]=(sum[s.date]||0)+s.minutes);
 const dates=Array.from({length:70},(_,i)=>addDays(today(),i-69));
 return <><div className="heatmap" role="img" aria-label="Study minutes over the last 70 days">{dates.map(d=><div key={d} title={`${d}: ${sum[d]||0} minutes`} style={{background:!sum[d]?'#eeede8':sum[d]<30?'#c7c7c0':sum[d]<60?'#8f8f88':'#282828'}}/>)}</div><div className="chart-caption"><span>10 weeks ago</span><span>Today · {sum[today()]||0} min</span></div></>;
}
export function Histogram({sessions,video=false}){
 const bins=[{label:'≤15',a:0,b:15},{label:'16–30',a:15,b:30},{label:'31–45',a:30,b:45},{label:'46–60',a:45,b:60},{label:'61+',a:60,b:Infinity}];
 const values=bins.map(b=>sessions.filter(s=>s.minutes>b.a&&s.minutes<=b.b).length),max=Math.max(1,...values);
 return <>{!sessions.length&&<p className='small muted'>{video?'Watch a video here to start this chart.':'No study sessions logged yet.'}</p>}<div className="histogram" role="img" aria-label={(video?'Watched time per video: ':'Session duration distribution: ')+bins.map((b,i)=>b.label+' minutes: '+values[i]+(video?' videos':' sessions')).join(', ')}>{bins.map((b,i)=><div className="hist-column" key={b.label}><b>{values[i]}</b><div className="hist-bar" style={{height:Math.max(2,values[i]/max*125)}}/><span>{b.label}</span></div>)}</div><p className="muted small">{video?'Actual minutes watched per video · bar height = number of videos':'Minutes per session · bar height = number of sessions'}</p></>;
}
export function Weekly({sessions}){
 const dates=Array.from({length:7},(_,i)=>addDays(today(),i-6)),values=dates.map(d=>sessions.filter(s=>s.date===d).reduce((a,s)=>a+s.minutes,0)),max=Math.max(30,...values);
 return <div className="week-bars">{dates.map((d,i)=><div key={d}><span>{values[i]}m</span><div className="week-track"><div style={{height:`${Math.max(2,values[i]/max*100)}%`}}/></div><small>{new Date(d+'T12:00:00').toLocaleDateString('en-IN',{weekday:'short'})}</small></div>)}</div>;
}

