import {AccessibilityPanel,useAccessibility} from './Accessibility.jsx';
import {reducedMotion} from './accessibility.mjs';
import {AccessScreen,useManagedAccess} from './ManagedAccess.jsx';
import BackupSettings from './BackupSettings.jsx';
import {readDevice,changeDevice} from './devicePreferences.mjs';
import {AccountMenu,Today,SubjectStats} from './WorkspaceControls.jsx';
import Profile,{signOut} from './Profile.jsx';
import Sharing,{Notices} from './Sharing.jsx';
import {SelectionTranslate} from './TranslationActions.jsx';
import {videoMetrics} from './videoMetrics.mjs';
import KeyboardNavigation from './KeyboardNavigation.jsx';
import GlobalSearch from './GlobalSearch.jsx';
import VideoDashboard from './VideoDashboard.jsx';
import VideoThumbnail from './VideoThumbnail.jsx';
import React,{useState,useMemo,useRef,useEffect,Suspense,lazy} from 'react';
import {createRoot} from 'react-dom/client';
import {ShieldCheck,Sprout,ArrowUp,Menu,LayoutDashboard,LibraryBig,CalendarDays,Timer,ChartNoAxesColumn,Settings,ArrowUpRight,ArrowRight,Search,Check,BookOpen,Flame,Clock,FileText,Upload,HardDrive,ChevronRight,Bookmark,GraduationCap,Command,RefreshCw} from 'lucide-react';
import {useLocalStore,useRoute} from './store.jsx';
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
import {tasksOf,totals,today,addDays,planResult,sourceWorkload,assignmentReminder} from './model.mjs';
import {theoryTasks,nextTasks,primaryVideo,videoKey,isLab} from './studyFlow.mjs';
import './style.css';
import './player-refinements.css';
import './interaction-refinements.css';
import './workspace.css';
import './accessibility.css';
import './navigation.css';
const THEME_KEY='study-theme';
const readTheme=()=>{try{const t=localStorage.getItem(THEME_KEY);return t==='dark'||t==='light'?t:null;}catch{return null;}};
const applyTheme=t=>{document.documentElement.dataset.theme=t;};
applyTheme(readTheme()||'light'); // runs before React renders, so no flash
const HistoryIcon=Clock;
const ClassAdmin=lazy(()=>import('./ClassAdmin.jsx'));
const Routine=lazy(()=>import('./Routine.jsx'));
const Reader=lazy(()=>import('./Reader.jsx'));
const navigation=[['overview','Overview',LayoutDashboard],['continue','Reading queue',HistoryIcon],['library','Library',LibraryBig],['reading','Bookshelf',BookOpen],['assignments','Assignments',FileText],['routine','Routine',CalendarDays],['sources','Connected folders',HardDrive],['planner','Study planner',CalendarDays],['focus','Focus room',Timer],['insights','Your progress',ChartNoAxesColumn],['settings','Settings & backup',Settings]];
function App(){
 const [,refreshName]=useState(0);
 useEffect(()=>{const renamed=()=>refreshName(v=>v+1);window.addEventListener('desk-rename',renamed);return()=>window.removeEventListener('desk-rename',renamed)},[]);
 const {catalog,state,update,error,saving,sources,refresh,restore}=useLocalStore(),[route,go]=useRoute();
 const view=route.get('view')||'overview';
 const access=useManagedAccess();
 const room=catalog?.classroom;
 const held=access.status?.holds?.length>0;
 useAccessibility(state?.preferences,view==='settings'&&access.status&&!held&&catalog&&state?route.get('section'):null);
 useEffect(()=>{
  if(access.status&&!held&&room?.locked)refresh().catch(()=>{});
 },[held,room?.locked,!!access.status]);
 const forced=room?.policy?.theme;
 const effective=t=>forced==='light'||forced==='dark'?forced:t;
 const [localTheme,setLocalTheme]=useState(readTheme);
const theme=state?.preferences?.theme||localTheme||'light';
const setTheme=t=>{setLocalTheme(t);try{localStorage.setItem(THEME_KEY,t);}catch{}applyTheme(effective(t));update(s=>({...s,preferences:{...s.preferences,theme:t}}));};
useEffect(()=>{if(!state)return;applyTheme(effective(theme));try{localStorage.setItem(THEME_KEY,theme);}catch{}},[theme,!!state,forced]);
useEffect(()=>{const fn=e=>{if(e.key===THEME_KEY&&(e.newValue==='dark'||e.newValue==='light'))setLocalTheme(e.newValue);};window.addEventListener('storage',fn);return()=>window.removeEventListener('storage',fn);},[]);
 if(error)return <div className="startup"><h1>Let’s reconnect your desk.</h1><p>{error}</p><p>Start the local server with <code>npm run dev</code>, then reload.</p><button onClick={()=>location.reload()}>Try again</button></div>;
 if(!catalog||!state)return null;
 if(!access.status)return <div className="startup">Opening Study Desk…</div>;
 if(held)return <AccessScreen access={access} state={state} catalog={catalog} saving={saving}/>;
 if(room?.locked)return <div className="startup"><button className="button" onClick={()=>location.reload()}>Reconnect to Study Desk</button></div>;
 return <WorkspaceShell catalog={catalog} state={state} update={update} route={route} go={go} saving={saving} view={view}><ActivityTracker catalog={catalog} route={route} update={update}/>

  {view==='continue'&&<Continue catalog={catalog} state={state} update={update}/>}
  {view==='reading'&&<Reading sources={sources} refresh={refresh} catalog={catalog} state={state} update={update} route={route} go={go}/>}
  {view==='overview'&&<Overview catalog={catalog} state={state} update={update} route={route} go={go} sources={sources}/>}
  {view==='library'&&<Library key={(route.get('book')||route.get('collection')||'all')+':'+(route.get('sheet')||'')} catalog={catalog} state={state} update={update} route={route} go={go}/>}
  {view==='reader'&&<Suspense fallback={<div className="empty">Opening the PDF reader…</div>}><Reader catalog={catalog} state={state} update={update} route={route} go={go}/></Suspense>}
  {view==='sources'&&<Sources sources={sources} catalog={catalog} refresh={refresh} go={go}/>}
  {view==='admin'&&room?.admin&&<Suspense fallback={<p>Opening console…</p>}><ClassAdmin/></Suspense>}
  {view==='routine'&&<Suspense fallback={<div className="empty">Opening routine…</div>}><Routine state={state} update={update} go={go}/></Suspense>}
  {view==='assignments'&&<Assignments route={route} sources={sources} state={state} update={update} refresh={refresh} go={go}/>}
  {view==='planner'&&<Planner key={route.get("pdf")||"default"} route={route} catalog={catalog} state={state} update={update}/>}
  <Focus state={state} update={update} visible={view==='focus'}/>
  {view==='insights'&&<Insights catalog={catalog} state={state}/>}
  {view==='settings'&&<SettingsPanel restore={restore} catalog={catalog} state={state} update={update} sources={sources} go={go} theme={theme} setTheme={setTheme}/>}
  {!['overview',...(room?.admin?['admin']:[]),'library','reader','planner','focus','insights','settings','sources','assignments','routine','continue','reading'].includes(view)&&<div className="empty"><h2>This page is not on your desk.</h2><button onClick={()=>go('overview')}>Go to overview</button></div>}
  <footer>Made for your next small step.<span>Local-first · Your files stay yours.</span></footer>
 </WorkspaceShell>;
}
// Layout-only interactions keep the current page subtree intact.
function WorkspaceShell({catalog,state,update,route,go,saving,view,children}){
 const room=catalog.classroom,policy=room?.policy||{};
 const visible=([id])=>!policy.hidden?.includes(id);
 const menu=room?.admin?[...navigation,['admin','Class admin',Settings]]:navigation.filter(visible);
 const pageName=menu.find(n=>n[0]===view)?.[1]||(view==='reader'?'Reading desk':'Study Desk');
 useEffect(()=>{document.title=pageName==='Study Desk'?pageName:pageName+' \u00b7 Study Desk'},[pageName]);
 const densityKey='density-'+window.deskId;
 const [dense,setDense]=useState(()=>localStorage[densityKey]==='compact');
 const homeTop=e=>{e?.preventDefault();window.dispatchEvent(new Event('study-home-top'));};
 const [navScrolled,setNavScrolled]=useState(false);
 useEffect(()=>{const onScroll=()=>setNavScrolled(window.scrollY>12);onScroll();window.addEventListener('scroll',onScroll,{passive:true});return()=>window.removeEventListener('scroll',onScroll);},[]);
 const [narrow,setNarrow]=useState(()=>matchMedia('(max-width: 850px)').matches);
 const [sidebarClosed,setSidebarClosed]=useState(()=>narrow||readDevice().collapsed);
 const [materialsOpen,setMaterialsOpen]=useState(false);
 const collapsed=sidebarClosed||materialsOpen,drawer=narrow&&!collapsed;
 const toggleRef=useRef(null),side=useRef(null);
 const personal=route.get('book')==='W09'&&view==='library';
 const active=id=>id==='growth'?personal:!personal&&(view===id||(view==='reader'&&id==='library'));
 const groups=[
  ['Study',['overview','continue','library','reading','sources']],
  ['Organize',['assignments','routine','planner','focus','insights']],
  ['Workspace',['growth','settings','admin']]
 ];
 const links=[...menu,['growth','Skills & career',Sprout]];
 const closeDrawer=()=>{
  setSidebarClosed(true);
  toggleRef.current?.focus({preventScroll:true});
 };
 const visit=(id,params)=>{
  if(drawer)closeDrawer();
  if(id==='library')go(id,{collection:sessionStorage.getItem('study-current-semester')||state.preferences?.defaultSemester||'Semester 3'});
  else if(id==='growth')go('library',{book:'W09',collection:'Personal growth'});
  else go(id,params);
 };
 const toggleSidebar=()=>{
  setSidebarClosed(!collapsed);
  if(!narrow)changeDevice('sidebar',!collapsed);
  if(materialsOpen){setMaterialsOpen(false);window.dispatchEvent(new Event('study-close-materials'))}
 };
 useEffect(()=>{
  const fn=e=>setMaterialsOpen(!!e.detail);
  window.addEventListener('study-materials',fn);
  return()=>window.removeEventListener('study-materials',fn);
 },[]);
 useEffect(()=>{
  const media=matchMedia('(max-width: 850px)');
  const resize=()=>{setNarrow(media.matches);setSidebarClosed(media.matches||readDevice().collapsed)};
  media.addEventListener('change',resize);
  return ()=>media.removeEventListener('change',resize);
 },[]);
 useEffect(()=>{if(narrow)setSidebarClosed(true)},[view,narrow]);
 useEffect(()=>{
  if(!drawer)return;
  const first=side.current.querySelector('button[aria-current=page]')||side.current.querySelector('nav button');
  first?.focus({preventScroll:true});
  first?.scrollIntoView({block:'nearest',behavior:'instant'});
 },[drawer]);
 useEffect(()=>{
  const key=e=>{
   if(e.defaultPrevented||e.isComposing)return;
   if(drawer&&e.key==='Tab'){
    const last=Array.from(side.current.querySelectorAll('button')).at(-1);
    if(e.shiftKey&&e.target===toggleRef.current){e.preventDefault();last?.focus()}
    if(!e.shiftKey&&e.target===last){e.preventDefault();toggleRef.current?.focus()}
    return;
   }
   if(e.key==='Escape'&&!collapsed&&(drawer||e.target.closest?.('.sidebar,.sidebar-toggle'))){
    e.preventDefault();closeDrawer();return;
   }
   if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='b'&&!e.repeat&&!e.target?.closest?.('input,textarea,select,[contenteditable=true],dialog[open]')){
    e.preventDefault();toggleSidebar();
   }
  };
  window.addEventListener('keydown',key);
  return()=>window.removeEventListener('keydown',key);
 },[narrow,sidebarClosed,materialsOpen]);
 const density=policy.density==='compact'||((!policy.density||policy.density==='personal')&&dense);
 const large=state.preferences?.textSize||'comfortable';
 return <div className={'app-shell '+(density?'dense ':'')+'text-'+large+(collapsed?' sidebar-collapsed':'')+(route.get('watch')?' watching':'')+(drawer?' drawer-active':'')}>
  <button className="skip-desk" inert={drawer} onClick={()=>{
   const main=document.getElementById('study-content');main.focus({preventScroll:true});
   main.scrollIntoView({block:'start',behavior:'instant'});
  }}>Skip to content</button>
  <span className="sr-only" role="status">{pageName}</span>
  <span className="sr-only" role="alert">{saving.startsWith('Not saved')?saving:''}</span>
  <button ref={toggleRef} aria-controls="study-side" aria-keyshortcuts="Alt+B" title="Toggle navigation (Alt+B)"
   className="sidebar-toggle icon-button" aria-label={collapsed?'Open navigation':'Close navigation'}
   aria-expanded={!collapsed} onClick={toggleSidebar}><Menu size={21}/></button>
  <a className="compact-brand" href="#view=overview" onClick={homeTop} aria-label="Study Desk home">
   <img src="/study-desk-192.png" width="24" height="24" alt=""/><span>Study Desk</span>
  </a>
  <nav className="compact-nav" aria-label="Quick navigation" inert={!collapsed}>
   {[['overview','Overview',LayoutDashboard],['library','Library',LibraryBig],['continue','Reading queue',HistoryIcon],['reading','Bookshelf',BookOpen],['growth','Personal growth',Sprout]].filter(visible).map(([id,label,Icon])=>
    <button key={id} className={id==='growth'?'compact-growth':undefined} title={id==='growth'?'Personal growth · Skills & career':label} aria-label={label}
     aria-current={active(id)?'page':undefined} onClick={()=>visit(id)}><Icon size={21}/></button>)}
  </nav>
  {drawer&&<div aria-hidden="true" className="desk-nav-shade" onClick={closeDrawer}/>}
  <aside ref={side} id="study-side" className="sidebar" aria-label="Workspace" inert={collapsed}>
   <button className="brand" aria-label="Study Desk home" onClick={e=>{if(drawer)closeDrawer();homeTop(e)}}>
    <span className="brand-icon"><img src="/study-desk-192.png" width="24" height="24" alt=""/></span><span>Study Desk</span>
   </button>
   <nav aria-label="Main navigation">{groups.map(([name,ids])=>{
    const entries=ids.map(key=>links.find(([id])=>id===key)).filter(Boolean);
    if(!entries.length)return null;
    return <div className="desk-nav-group" key={name}>
     <div className="workspace-label">{name}</div>
     {entries.map(([id,label,Icon])=>
      <button key={id} aria-current={active(id)?'page':undefined} className={active(id)?'active':''} onClick={()=>visit(id)}>
        {id==='admin'?<ShieldCheck size={19}/>:<Icon size={19}/>}<span>{label}</span>
      </button>)}
    </div>
   })}</nav>
   <Today state={state} go={visit} hidden={policy.hidden}/>
  </aside>
  <div className="main-shell" inert={drawer}>
   <header className={'topbar'+(navScrolled?' topbar-glass':'')}>
    <div className="topbar-crumb"><span>{personal?'Skills & career':pageName}</span></div>
    <GlobalSearch catalog={catalog} state={state} route={route}/>
    <div className="topbar-right">
     <Notices room={room}/><KeyboardNavigation/><SyncBadge go={go} saving={saving}/>
     <AccountMenu saving={saving} go={go} hidden={policy.hidden} density={policy.density}
      dense={density} setDense={v=>{setDense(v);changeDevice('density',v?'compact':'normal')}}/>
    </div>
   </header>
   <main id="study-content" aria-label={pageName} tabIndex={-1}>
  {room&&!room.admin&&!route.get('watch')&&view!=='reader'&&<>
   {policy.notice&&<p className="notice" style={{overflowWrap:'anywhere'}}>{policy.notice}</p>}
   {policy.paused?<p className="muted">Shared resources paused</p>:room.maintenance?.length>0&&<p className="muted">Maintenance · {room.maintenance.join(', ')}</p>}
  </>}
  {children}</main><SelectionTranslate/>{!['reader','reading'].includes(view)&&<BackToTop/>}</div></div>;
}
function BackToTop(){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{const onScroll=()=>setVisible(window.scrollY>420);onScroll();window.addEventListener('scroll',onScroll,{passive:true});return()=>window.removeEventListener('scroll',onScroll);},[]);
 return visible?<button className="back-to-top" title="Back to top" aria-label="Back to top" onClick={()=>window.scrollTo({top:0,behavior:reducedMotion()?'instant':'smooth'})}><ArrowUp size={21}/></button>:null;
}
function ActivityTracker({catalog,route,update}){
 useEffect(()=>{const visit=e=>{if(['PDF','Book'].includes(e.detail.kind))update(s=>addVisit(s,e.detail));};window.addEventListener('study-visit',visit);return()=>window.removeEventListener('study-visit',visit);},[]);
 return null;
}
function Overview({catalog,state,update,route,go,sources}){
 const rows=useMemo(()=>tasksOf(catalog),[catalog]);
 const selected=rows.find(r=>r.id===route.get('watch')&&primaryVideo(r));
 const [scope,setScope]=useState(()=>[selected?.collection,sessionStorage.getItem('study-current-semester'),state.preferences?.defaultSemester]
  .find(value=>value&&value!=='All collections')||'Semester 3');
 const hidden=catalog.classroom?.policy?.hidden||[];
 const labs=selected?isLab(selected):route.get('mode')==='labs';
 const tasks=selected?rows.filter(r=>r.sheetId===selected.sheetId):rows.filter(r=>r.collection===scope&&isLab(r)===labs);
 const metrics=videoMetrics(tasks,state),counts=metrics.counts,sessions=state.sessions;
 const total=Object.values(counts).reduce((a,b)=>a+b,0);
 const summary=selected?selected.sheetName:scope+(labs?' \u00b7 Labs':' \u00b7 Classes');
 useEffect(()=>{sessionStorage.setItem('study-current-semester',scope);window.dispatchEvent(new Event('study-scope'));},[scope]);
 const minutes=sessions.filter(s=>s.date===today()).reduce((a,s)=>a+s.minutes,0),pages=Object.values(state.pages).filter(p=>p.done).length,due=tasks.filter(t=>state.progress[t.id]?.reviewDate&&state.progress[t.id].reviewDate<=today());
 return <><VideoDashboard scope={scope} setScope={setScope} catalog={catalog} state={state} update={update} route={route} go={go} sources={sources}/>
  {!hidden.includes('assignments')&&(state.assignments||[]).some(a=>assignmentReminder(a))&&<section className="panel reminder-panel"><div className="section-heading"><h2>Assignments coming up</h2><button className="text-button" onClick={()=>go('assignments')}>View assignments<ArrowRight size={15}/></button></div>{state.assignments.filter(a=>assignmentReminder(a)).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,4).map(a=><button key={a.id} className="queue-row" onClick={()=>go('assignments')}><CalendarDays size={18}/><div><strong>{a.title}</strong><small>{a.subject} · {a.dueDate}</small></div><span className="tag">{assignmentReminder(a).label}</span></button>)}</section>}
  {total>0&&<section className="feed-summary" aria-labelledby="overview-progress">
   <div className="section-heading"><h2 id="overview-progress">Progress</h2><span>{summary}</span></div>
   <div className="stat-strip">
    <Stat label="Study time today" value={minutes} suffix="min" icon={Clock}/>
    <Stat label="Pages read" value={pages} icon={FileText}/>
    <Stat label="Videos completed" value={counts.done} suffix={'/ '+total} icon={Check}/>
    <Stat label="Reviews due" value={due.length} icon={RefreshCw}/>
   </div>
   <div className="dashboard-grid">
    <section className="panel"><h3>Video progress</h3><Donut counts={counts}/></section>
    <section className="panel"><h3>Time watched</h3>
     {metrics.sessions.length?<Histogram sessions={metrics.sessions} video/>:
      <div className="watch-time-empty"><ChartNoAxesColumn size={26}/><p>Play a lesson to see your watch time here.</p></div>}
    </section>
   </div>
  </section>}
  <div className="feed-shortcuts">
   {!hidden.includes('planner')&&<button onClick={()=>go('planner')}><CalendarDays/>Study planner</button>}
   <button onClick={()=>go('library',{collection:scope})}><LibraryBig/>All materials</button>
   {!hidden.includes('reading')&&<button onClick={()=>go('reading')}><BookOpen/>Bookshelf</button>}
  </div></>;
}
function Stat({label,value,suffix,icon:Icon}){return <div className="stat"><div><span>{label}</span><Icon size={16}/></div><strong>{value.toLocaleString()}<small>{suffix}</small></strong></div>;}
function Insights({catalog,state}){
 const all=useMemo(()=>theoryTasks(catalog),[catalog]),[scope,setScope]=useState(sessionStorage.getItem('study-current-semester')||state.preferences?.defaultSemester||'Semester 3');
 const tasks=all.filter(t=>scope==='All collections'||t.collection===scope),counts=totals(tasks,state),collections=[...new Set(all.map(t=>t.collection))];
 const marked=tasks.filter(t=>t.maxMarks!=null&&state.progress[t.id]?.score!=null),earned=marked.reduce((a,t)=>a+state.progress[t.id].score,0),available=marked.reduce((a,t)=>a+t.maxMarks,0);
 return <><div className="page-heading"><div><h1>Progress</h1></div><select aria-label="Insights collection" value={scope} onChange={e=>setScope(e.target.value)}><option>All collections</option>{collections.map(c=><option key={c}>{c}</option>)}</select></div><SubjectStats catalog={catalog} scope={scope} state={state}/><div className="stat-strip"><Stat label="Logged study time · all" value={Math.round(state.sessions.reduce((a,s)=>a+s.minutes,0)/60*10)/10} suffix="hrs" icon={Clock}/><Stat label="Recorded sessions · all" value={state.sessions.length} icon={Timer}/><Stat label="Scored questions · scope" value={marked.length} icon={FileText}/><Stat label="Marks earned · attempted" value={earned} suffix={'/ '+available} icon={Check}/></div>
  <div className="dashboard-grid"><section className="panel"><h2>Task progress</h2><Donut counts={counts}/><p className="muted small">Theory tasks only · labs and workshops excluded · manual and embedded-player completion.</p></section><section className="panel"><h2>Time watched per video</h2><Histogram sessions={videoMetrics(tasks,state).sessions} video/></section><section className="panel"><h2>Across your collections</h2><div className="collection-bars">{collections.map(c=>{const ts=all.filter(t=>t.collection===c),done=totals(ts,state).done;return <div key={c}><div><span>{c}</span><small>{done} / {ts.length}</small></div><div className="bar-track"><i style={{width:`${done/ts.length*100}%`}}/></div></div>;})}</div></section><section className="panel"><h2>Your consistency calendar</h2><Activity sessions={state.sessions}/><p className="muted small">Activity from all logged sessions. No activity is inferred from opening a file or watching a link.</p></section></div>
 </>;
}
import AccountSettings from './AccountSettings.jsx';
function SettingsPanel({restore,catalog,state,update,sources,go,theme,setTheme}){
 return <><div className="page-heading"><div><p className="eyebrow">STUDY DESK</p><h1>Settings</h1><p className="muted">{window.deskName}</p></div></div><div className="dashboard-grid desk-settings"><div className="desk-tools"><AccessibilityPanel prefs={state.preferences} update={update}/><section className="panel"><h2>Preferences</h2><label>Appearance<select aria-label="Appearance" value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option></select></label><label>PDF page tone<select aria-label="PDF page tone" value={state.preferences?.pdfTone||'original'} onChange={e=>update(s=>({...s,preferences:{...s.preferences,pdfTone:e.target.value}}))}><option value="original">Original colours</option><option value="soft">Soft gray</option><option value="night">Night gray · inverted</option></select></label><label>Default semester<select aria-label="Default semester" value={state.preferences?.defaultSemester||'Semester 3'} onChange={e=>update(s=>({...s,preferences:{...s.preferences,defaultSemester:e.target.value}}))}>{[3,4,5,6,7].map(n=><option key={n}>Semester {n}</option>)}</select></label><label className='check-label'><input type='checkbox' checked={state.preferences?.autoWatch!==false} onChange={e=>update(s=>({...s,preferences:{...s.preferences,autoWatch:e.target.checked}}))}/>Track embedded video progress automatically</label><p className='small muted'>Only active playback counts. Mark revisions manually.</p></section><SyncPanel/></div><div className="desk-tools">
  <AccountSettings/><Sharing room={catalog.classroom}/><BackupSettings state={state} catalog={catalog} restore={restore}/>
  </div><section className="panel"><h2>Study materials</h2><button className="text-button" onClick={()=>go('sources')}>Manage connected folders<ArrowUpRight size={15}/></button><p>Use Refresh all after adding local PDFs or workbooks. Back up original files separately.</p><p className="muted">Last index: {catalog.generatedAt.replace('T',' ')}. {catalog.workbooks.length} workbooks, {catalog.workbooks.reduce((n,b)=>n+b.sheets.length,0)} sheets, {catalog.pdfs.length} PDFs.</p><p className="small muted">Row IDs use workbook path, sheet and row number. If rows move or a PDF edition changes, reconcile your existing progress before reusing it. A file refresh does not check whether videos are still accurate.</p></section><section className="panel"><h2>A few useful boundaries</h2><ul className="simple-list"><li>PDF page numbers are physical positions in the file.</li><li>All original worksheet cells remain available under “All source rows”; formula values are snapshots.</li><li>Supported study statuses and marks sync with saved Excel files. Reading checkpoints and phrase comments stay in the app.</li><li>Old/unlinked PDF editions are hidden until you enable them in the library.</li><li>YouTube and other websites need internet. Local materials and tracking work while the server is running.</li><li>Planner time estimates need your own pace calibration.</li></ul></section></div>
 </>;
}
class ErrorBoundary extends React.Component{state={error:null};static getDerivedStateFromError(e){return {error:e.message};}render(){return this.state.error?<div className="startup"><h1>The desk hit a snag.</h1><p>{this.state.error}</p><p>Your saved local progress is still on disk.</p><button onClick={()=>location.reload()}>Reload</button></div>:this.props.children;}}
createRoot(document.getElementById('root')).render(<ErrorBoundary><Profile><App/></Profile></ErrorBoundary>);




