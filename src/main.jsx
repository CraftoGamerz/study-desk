import Profile,{signOut} from './Profile.jsx';
import Sharing,{Notices} from './Sharing.jsx';
import {SelectionTranslate} from './TranslationActions.jsx';
import {videoMetrics} from './videoMetrics.mjs';
import KeyboardNavigation from './KeyboardNavigation.jsx';
import GlobalSearch from './GlobalSearch.jsx';
import VideoDashboard from './VideoDashboard.jsx';
import VideoThumbnail from './VideoThumbnail.jsx';
import React,{useState,useMemo,useEffect,Suspense,lazy} from 'react';
import {createRoot} from 'react-dom/client';
import {Sprout,ArrowUp,Menu,LayoutDashboard,LibraryBig,CalendarDays,Timer,ChartNoAxesColumn,Settings,ArrowUpRight,ArrowRight,Search,Check,BookOpen,Flame,Clock,FileText,Download,Upload,HardDrive,ChevronRight,Bookmark,GraduationCap,Command,RefreshCw} from 'lucide-react';
import {useLocalStore,useRoute,downloadJson} from './store.jsx';
import {Library} from './Library.jsx';
import Planner from './Planner.jsx';
import Sources from './Sources.jsx';
import Assignments from './Assignments.jsx';
import Focus from './Focus.jsx';
import Continue,{ContinueCards} from './Continue.jsx';
import Reading from './Reading.jsx';
import {addVisit} from './activity.mjs';
import SyncPanel,{SyncBadge} from './SyncPanel.jsx';
import {Donut,Activity,Histogram,Weekly} from './charts.jsx';
import {tasksOf,totals,today,validState,addDays,planResult,sourceWorkload,assignmentReminder} from './model.mjs';
import {theoryTasks,nextTasks,primaryVideo,videoKey} from './studyFlow.mjs';
import './style.css';
import './player-refinements.css';
import './interaction-refinements.css';
const THEME_KEY='study-theme';
const readTheme=()=>{try{const t=localStorage.getItem(THEME_KEY);return t==='dark'||t==='light'?t:null;}catch{return null;}};
const applyTheme=t=>{document.documentElement.dataset.theme=t;};
applyTheme(readTheme()||'light'); // runs before React renders, so no flash
const HistoryIcon=Clock;
const Reader=lazy(()=>import('./Reader.jsx'));
const navigation=[['overview','Overview',LayoutDashboard],['continue','Reading queue',HistoryIcon],['library','Library',LibraryBig],['reading','Bookshelf',BookOpen],['assignments','Assignments',FileText],['sources','Connected folders',HardDrive],['planner','Study planner',CalendarDays],['focus','Focus room',Timer],['insights','Your progress',ChartNoAxesColumn],['settings','Settings & backup',Settings]];
function App(){
 const {catalog,state,update,error,saving,sources,refresh}=useLocalStore(),[route,go]=useRoute();
 const view=route.get('view')||'overview';
 const [localTheme,setLocalTheme]=useState(readTheme);
const theme=localTheme||state?.preferences?.theme||'light';
const setTheme=t=>{setLocalTheme(t);try{localStorage.setItem(THEME_KEY,t);}catch{}applyTheme(t);update(s=>({...s,preferences:{...s.preferences,theme:t}}));};
useEffect(()=>{if(!state)return;applyTheme(theme);try{localStorage.setItem(THEME_KEY,theme);}catch{}},[theme,!!state]);
useEffect(()=>{const fn=e=>{if(e.key===THEME_KEY&&(e.newValue==='dark'||e.newValue==='light'))setLocalTheme(e.newValue);};window.addEventListener('storage',fn);return()=>window.removeEventListener('storage',fn);},[]);
 if(error)return <div className="startup"><h1>Let’s reconnect your desk.</h1><p>{error}</p><p>Start the local server with <code>npm run dev</code>, then reload.</p><button onClick={()=>location.reload()}>Try again</button></div>;
 if(!catalog||!state)return <div className="startup"><div className="brand-icon"><BookOpen/></div><h1>Opening your study desk…</h1><p>Gathering your worksheets, pages, and local progress.</p></div>;
 return <WorkspaceShell catalog={catalog} state={state} update={update} route={route} go={go} saving={saving} view={view}><ActivityTracker catalog={catalog} route={route} update={update}/>

  {view==='continue'&&<Continue catalog={catalog} state={state} update={update}/>}
  {view==='reading'&&<Reading sources={sources} refresh={refresh} catalog={catalog} state={state} update={update} route={route} go={go}/>}
  {view==='overview'&&<Overview catalog={catalog} state={state} update={update} route={route} go={go} sources={sources}/>}
  {view==='library'&&<Library key={(route.get('book')||route.get('collection')||'all')+':'+(route.get('sheet')||'')} catalog={catalog} state={state} update={update} route={route} go={go}/>}
  {view==='reader'&&<Suspense fallback={<div className="empty">Opening the PDF reader…</div>}><Reader catalog={catalog} state={state} update={update} route={route} go={go}/></Suspense>}
  {view==='sources'&&<Sources sources={sources} catalog={catalog} refresh={refresh} go={go}/>}
  {view==='assignments'&&<Assignments route={route} sources={sources} state={state} update={update} refresh={refresh} go={go}/>}
  {view==='planner'&&<Planner key={route.get("pdf")||"default"} route={route} catalog={catalog} state={state} update={update}/>}
  <Focus state={state} update={update} visible={view==='focus'}/>
  {view==='insights'&&<Insights catalog={catalog} state={state}/>}
  {view==='settings'&&<SettingsPanel catalog={catalog} state={state} update={update} sources={sources} go={go} theme={theme} setTheme={setTheme}/>}
  {!['overview','library','reader','planner','focus','insights','settings','sources','assignments','continue','reading'].includes(view)&&<div className="empty"><h2>This page is not on your desk.</h2><button onClick={()=>go('overview')}>Go to overview</button></div>}
  <footer>Made for your next small step.<span>Local-first · Your files stay yours.</span></footer>
 </WorkspaceShell>;
}
// Layout-only interactions keep the current page subtree intact.
function WorkspaceShell({catalog,state,update,route,go,saving,view,children}){
 const homeTop=e=>{e?.preventDefault();window.dispatchEvent(new Event('study-home-top'));};
 const [navScrolled,setNavScrolled]=useState(false);
 useEffect(()=>{const onScroll=()=>setNavScrolled(window.scrollY>12);onScroll();window.addEventListener('scroll',onScroll,{passive:true});return()=>window.removeEventListener('scroll',onScroll);},[]);
 const [sidebarClosed,setSidebarClosed]=useState(()=>localStorage.getItem('study-sidebar-closed')==='true'),[materialsOpen,setMaterialsOpen]=useState(false);
 useEffect(()=>{const fn=e=>setMaterialsOpen(!!e.detail);window.addEventListener('study-materials',fn);return()=>window.removeEventListener('study-materials',fn);},[]);
 const toggleSidebar=()=>{const next=!(sidebarClosed||materialsOpen);setSidebarClosed(next);localStorage.setItem('study-sidebar-closed',String(next));if(!next){setMaterialsOpen(false);window.dispatchEvent(new Event('study-close-materials'));}};

 useEffect(()=>{const key=e=>{if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='b'&&!e.repeat&&!e.target?.closest?.('input,textarea,select,[contenteditable=true],dialog[open]')){e.preventDefault();toggleSidebar();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[sidebarClosed,materialsOpen]);
 return <div className={"app-shell text-"+(state.preferences?.textSize||"comfortable")+((sidebarClosed||materialsOpen)?" sidebar-collapsed":"")+(route.get("watch")?" watching":"")}><button title="Toggle navigation (Alt+B)" className="sidebar-toggle icon-button" aria-label={(sidebarClosed||materialsOpen)?"Open navigation":"Close navigation"} aria-expanded={!(sidebarClosed||materialsOpen)} onClick={toggleSidebar}><Menu size={21}/></button><a className="compact-brand" href="#view=overview" onClick={homeTop} aria-label="Study Desk home"><BookOpen size={20}/><span>study desk</span></a><nav className="compact-nav" aria-label="Quick navigation">{[['overview','Overview',LayoutDashboard],['library','Library',LibraryBig],['continue','Reading queue',HistoryIcon],['reading','Bookshelf',BookOpen]].map(([id,label,Icon])=><button key={id} title={label} aria-label={label} aria-current={view===id?'page':undefined} onClick={()=>id==='library'?go(id,{collection:state.preferences?.defaultSemester||'Semester 3'}):go(id)}><Icon size={22}/></button>)}<button className="compact-growth" title="Personal growth · Skills & career" aria-label="Personal growth" aria-current={route.get("book")==="W09"?"page":undefined} onClick={()=>go("library",{book:"W09",collection:"Personal growth"})}><Sprout size={23}/></button></nav><aside className="sidebar"><button className="brand" onClick={homeTop}><span className="brand-icon"><BookOpen size={21}/></span><span>study desk<span className="brand-sub">A LITTLE, EVERY DAY.</span></span></button><div className="workspace-label">YOUR WORKSPACE</div><nav>{navigation.map(([id,label,Icon])=><button key={id} className={(view===id||(view==='reader'&&id==='library'))?'active':''} onClick={()=>id==='library'?go(id,{collection:state.preferences?.defaultSemester||'Semester 3'}):go(id)}><Icon size={18}/><span>{label}</span>{view===id&&<span className="nav-dot"/>}</button>)}</nav><div className='workspace-label'>GROWTH</div><button className='text-button' onClick={()=>go('library',{book:'W09',collection:'Personal growth'})}>Skills & career ↗</button><div className="sidebar-note"><span className="small eyebrow">THE LONG GAME</span><p>Build understanding.<br/>The progress will follow.</p><div className="tiny-orbit"><span/><span/><span/></div></div><div className="profile"><span className="avatar">{window.deskName.slice(0,2)}</span><div><strong>{window.deskName}</strong><small>Local profile</small></div><span className="local-dot" title="Local workspace"/></div></aside><div className="main-shell"><header className={"topbar"+(navScrolled?" topbar-glass":"")}><div className="topbar-crumb"><span className="breadcrumb-label">Personal workspace</span><ChevronRight size={14}/><span>{navigation.find(n=>n[0]===view)?.[1]||'Reading desk'}</span></div><GlobalSearch catalog={catalog} state={state} route={route}/><div className="topbar-right"><button className="text-button" disabled={saving!=="Saved locally"} onClick={signOut}>Sign out</button><Notices/><KeyboardNavigation/><SyncBadge go={go} saving={saving}/></div></header><main>{children}</main><SelectionTranslate/>{!['reader','reading'].includes(view)&&<BackToTop/>}</div></div>;
}
function BackToTop(){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{const onScroll=()=>setVisible(window.scrollY>420);onScroll();window.addEventListener('scroll',onScroll,{passive:true});return()=>window.removeEventListener('scroll',onScroll);},[]);
 return visible?<button className="back-to-top" title="Back to top" aria-label="Back to top" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}><ArrowUp size={21}/></button>:null;
}
function ActivityTracker({catalog,route,update}){
 useEffect(()=>{const visit=e=>{if(['PDF','Book'].includes(e.detail.kind))update(s=>addVisit(s,e.detail));};window.addEventListener('study-visit',visit);return()=>window.removeEventListener('study-visit',visit);},[]);
 return null;
}
function Overview({catalog,state,update,route,go,sources}){
 const [scope,setScope]=useState(()=>tasksOf(catalog).find(r=>r.id===route.get('watch'))?.collection||sessionStorage.getItem('study-current-semester')||state.preferences?.defaultSemester||'Semester 3'),all=useMemo(()=>theoryTasks(catalog),[catalog]),tasks=all.filter(t=>scope==='All collections'||t.collection===scope),selected=tasksOf(catalog).find(r=>r.id===route.get('watch')),chartRows=selected?tasksOf(catalog).filter(r=>r.sheetId===selected.sheetId):tasks,metrics=videoMetrics(chartRows,state),counts=metrics.counts,sessions=state.sessions;
 useEffect(()=>{sessionStorage.setItem('study-current-semester',scope);window.dispatchEvent(new Event('study-scope'));},[scope]);
 const minutes=sessions.filter(s=>s.date===today()).reduce((a,s)=>a+s.minutes,0),pages=Object.values(state.pages).filter(p=>p.done).length,due=tasks.filter(t=>state.progress[t.id]?.reviewDate&&state.progress[t.id].reviewDate<=today());
 return <><VideoDashboard scope={scope} setScope={setScope} catalog={catalog} state={state} update={update} route={route} go={go} sources={sources}/>
  {(state.assignments||[]).some(a=>assignmentReminder(a))&&<section className="panel reminder-panel"><div className="section-heading"><h2>Assignments coming up</h2><button className="text-button" onClick={()=>go('assignments')}>View assignments<ArrowRight size={15}/></button></div>{state.assignments.filter(a=>assignmentReminder(a)).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,4).map(a=><button key={a.id} className="queue-row" onClick={()=>go('assignments')}><CalendarDays size={18}/><div><strong>{a.title}</strong><small>{a.subject} · {a.dueDate}</small></div><span className="tag">{assignmentReminder(a).label}</span></button>)}</section>}
<div className='stat-strip'><Stat label='Logged study minutes today' value={minutes} suffix='min' icon={Clock}/><Stat label='Pages read' value={pages} icon={FileText}/><Stat label={selected?'Subject videos done':'Theory videos done'} value={counts.done} suffix={'/ '+Object.values(counts).reduce((a,b)=>a+b,0)} icon={Check}/><Stat label='Revision items due' value={due.length} icon={RefreshCw}/></div>
  <div className="dashboard-grid"><section className="panel"><div className="section-heading"><h2>{selected?selected.sheetName+' progress':'Video progress'}</h2><select aria-label="Dashboard collection" value={scope} onChange={e=>setScope(e.target.value)}>{[...new Set(all.map(t=>t.collection))].map(c=><option key={c}>{c}</option>)}</select></div><Donut counts={counts}/><p className="small muted">{selected?'Unique videos in this subject.':'Unique theory videos in the selected semester.'}</p></section><section className="panel"><div className="section-heading"><h2>Time watched</h2><span className="tag">{selected?selected.sheetName:scope}</span></div><Histogram sessions={metrics.sessions} video/></section></div>
<div className='button-row'><button onClick={()=>go('planner')}>Study planner ↗</button><button onClick={()=>go('library')}>All materials ↗</button><button onClick={()=>go('reading')}>Bookshelf ↗</button></div></>;
}
function Stat({label,value,suffix,icon:Icon}){return <div className="stat"><div><span>{label}</span><Icon size={16}/></div><strong>{value.toLocaleString()}<small>{suffix}</small></strong></div>;}
function Insights({catalog,state}){
 const all=useMemo(()=>theoryTasks(catalog),[catalog]),[scope,setScope]=useState(state.preferences?.defaultSemester||'Semester 3');
 const tasks=all.filter(t=>scope==='All collections'||t.collection===scope),counts=totals(tasks,state),collections=[...new Set(all.map(t=>t.collection))];
 const marked=tasks.filter(t=>t.maxMarks!=null&&state.progress[t.id]?.score!=null),earned=marked.reduce((a,t)=>a+state.progress[t.id].score,0),available=marked.reduce((a,t)=>a+t.maxMarks,0);
 return <><div className="page-heading"><div><p className="eyebrow">EVIDENCE, NOT PRESSURE</p><h1>Look how far you’ve come.</h1><p className="muted">Real activity from your local study records.</p></div><select aria-label="Insights collection" value={scope} onChange={e=>setScope(e.target.value)}><option>All collections</option>{collections.map(c=><option key={c}>{c}</option>)}</select></div><div className="stat-strip"><Stat label="Logged study time · all" value={Math.round(state.sessions.reduce((a,s)=>a+s.minutes,0)/60*10)/10} suffix="hrs" icon={Clock}/><Stat label="Recorded sessions · all" value={state.sessions.length} icon={Timer}/><Stat label="Scored questions · scope" value={marked.length} icon={FileText}/><Stat label="Marks earned · attempted" value={earned} suffix={'/ '+available} icon={Check}/></div>
  <div className="dashboard-grid"><section className="panel"><h2>Task progress</h2><Donut counts={counts}/><p className="muted small">Theory tasks only · labs and workshops excluded · manual and embedded-player completion.</p></section><section className="panel"><h2>Time watched per video</h2><Histogram sessions={videoMetrics(tasks,state).sessions} video/></section><section className="panel"><h2>Across your collections</h2><div className="collection-bars">{collections.map(c=>{const ts=all.filter(t=>t.collection===c),done=totals(ts,state).done;return <div key={c}><div><span>{c}</span><small>{done} / {ts.length}</small></div><div className="bar-track"><i style={{width:`${done/ts.length*100}%`}}/></div></div>;})}</div></section><section className="panel"><h2>Your consistency calendar</h2><Activity sessions={state.sessions}/><p className="muted small">Activity from all logged sessions. No activity is inferred from opening a file or watching a link.</p></section></div>
 </>;
}
function SettingsPanel({catalog,state,update,sources,go,theme,setTheme}){
 const [candidate,setCandidate]=useState(null),[message,setMessage]=useState('');
 const load=async file=>{try{if(!file)return;if(file.size>8*1024*1024)throw Error('Backup exceeds 8 MB.');const data=validState(JSON.parse(await file.text()));setCandidate(data);setMessage('Backup validated. Review the summary before replacing app progress.');}catch(e){setCandidate(null);setMessage(e.message);}};
 return <><div className="page-heading"><div><p className="eyebrow">YOUR DESK. YOUR DATA.</p><h1>Keep it yours.</h1><p className="muted">A local workspace, with a way back if something goes wrong.</p></div></div><div className="dashboard-grid"><section className="panel"><HardDrive size={25}/><h2>Saved on this computer</h2><label>Appearance<select aria-label="Appearance" value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option></select></label><label>PDF page tone<select aria-label="PDF page tone" value={state.preferences?.pdfTone||'original'} onChange={e=>update(s=>({...s,preferences:{...s.preferences,pdfTone:e.target.value}}))}><option value="original">Original colours</option><option value="soft">Soft gray</option><option value="night">Night gray · inverted</option></select></label><label>Default semester<select aria-label="Default semester" value={state.preferences?.defaultSemester||'Semester 3'} onChange={e=>update(s=>({...s,preferences:{...s.preferences,defaultSemester:e.target.value}}))}>{[3,4,5,6,7].map(n=><option key={n}>Semester {n}</option>)}</select></label><label className='check-label'><input type='checkbox' checked={state.preferences?.autoWatch!==false} onChange={e=>update(s=>({...s,preferences:{...s.preferences,autoWatch:e.target.checked}}))}/>Track embedded video progress automatically</label><p className='small muted'>In progress after 120 seconds of active playback. Done after watching all but the last 2 minutes, capped at 20% of the video. Pauses and skipped sections do not count. Revised stays manual.</p><label>Text size<select aria-label="Text size" value={state.preferences?.textSize||"comfortable"} onChange={e=>update(s=>({...s,preferences:{...s.preferences,textSize:e.target.value}}))}><option value="comfortable">Comfortable</option><option value="large">Large</option></select></label><p>Your progress, notes, plans, scores and sessions save to <code>study-desk/user-data/progress.json</code>. Ten rolling file backups are kept alongside it.</p><p className="muted">Use one browser tab at a time. Conflicting saves are blocked. If a save fails, export your current progress before reloading.</p><button className="button primary" onClick={()=>downloadJson(state,sources)}><Download size={16}/>Export progress backup</button></section><section className="panel"><Upload size={25}/><h2>Bring your progress back</h2><p>Import a Study Desk JSON backup. This restores app records. Changed, supported task progress also syncs to Excel; source PDFs stay unchanged.</p><label className="file-input">Choose a progress backup<input type="file" accept=".json,application/json" onChange={e=>load(e.target.files?.[0])}/></label>{message&&<p className="notice" role="status">{message}</p>}{candidate&&<div className="import-confirm"><p>{Object.keys(candidate.progress).length} task records · {Object.keys(candidate.pages).length} page records · {candidate.sessions.length} sessions · {candidate.plans.length} plans</p><div className="button-row"><button className="button primary" onClick={()=>{downloadJson(state,sources);update(candidate);setCandidate(null);setMessage('Imported. A copy of the previous progress was downloaded; wait for “Saved locally”.');}}>Back up current & import</button><button onClick={()=>setCandidate(null)}>Cancel</button></div></div>}</section>
  <Sharing/><SyncPanel/><section className="panel"><h2>Refresh your study collection</h2><button className="text-button" onClick={()=>go('sources')}>Manage connected folders<ArrowUpRight size={15}/></button><p>Custom folders refresh from their cards. Export includes folder references for reconnection; reconnect them explicitly after moving PCs. Attachments and original documents must be backed up separately.</p><p>Saved cell edits refresh automatically. Refresh the connected folder after adding documents.</p><p className="muted">Last index: {catalog.generatedAt.replace('T',' ')}. {catalog.workbooks.length} workbooks, {catalog.workbooks.reduce((n,b)=>n+b.sheets.length,0)} sheets, {catalog.pdfs.length} PDFs.</p><p className="small muted">Row IDs use workbook path, sheet and row number. If rows move or a PDF edition changes, reconcile your existing progress before reusing it. A file refresh does not check whether videos are still accurate.</p></section><section className="panel"><h2>A few useful boundaries</h2><ul className="simple-list"><li>PDF page numbers are physical positions in the file.</li><li>All original worksheet cells remain available under “All source rows”; formula values are snapshots.</li><li>Supported study statuses and marks sync with saved Excel files. Reading checkpoints and phrase comments stay in the app.</li><li>Old/unlinked PDF editions are hidden until you enable them in the library.</li><li>YouTube and other websites need internet. Local materials and tracking work while the server is running.</li><li>Planner time estimates need your own pace calibration.</li></ul></section></div>
 </>;
}
class ErrorBoundary extends React.Component{state={error:null};static getDerivedStateFromError(e){return {error:e.message};}render(){return this.state.error?<div className="startup"><h1>The desk hit a snag.</h1><p>{this.state.error}</p><p>Your saved local progress is still on disk.</p><button onClick={()=>location.reload()}>Reload</button></div>:this.props.children;}}
createRoot(document.getElementById('root')).render(<ErrorBoundary><Profile><App/></Profile></ErrorBoundary>);




