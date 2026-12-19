import {isDeepStrictEqual} from 'node:util';
import {classroom} from './classroom.mjs';
import {connectBoard} from './coursework.mjs';
import {pack} from './src/portableBackup.mjs';
import {library} from './library.mjs';
import {profiles} from './profiles.mjs';
import {createOcrService} from './ocr.mjs';
import {ensureProductionBuild} from './scripts/ensure-build.mjs';
import {applyExcelFields} from './src/studyFlow.mjs';
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { blankState,validState } from './src/model.mjs';
import {safeRoot,cacheRoot} from './scripts/paths.mjs';
import {safeFilename,createSourceManager} from './sources.mjs';
import {createSyncManager} from './sync.mjs';
import {apiRevision as currentApiRevision} from './scripts/api-revision.mjs';

const app=process.env.STUDY_APP_ROOT||import.meta.dirname,root=app,port=Number(process.env.PORT||5173);
const apiRevision=await currentApiRevision(app);
const dev=!process.argv.includes('--production');
if(!dev)await ensureProductionBuild(app);
const vite=dev?await (await import('vite')).createServer({root:safeRoot(app),cacheDir:cacheRoot(app),resolve:{preserveSymlinks:true},server:{middlewareMode:true,ws:{port:port+20000}},appType:'spa'}):null;
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const allowedHosts=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);
const practiceAssetRoute=/^\/api\/practice\/[a-f0-9]{16}\/(web\/index\.html|web\/figures\/[A-Za-z0-9_-]{1,80}\.svg)$/;
async function body(req,max=8*1024*1024){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>max){const e=Error('Upload exceeds the allowed size.');e.status=413;throw e;}chunks.push(chunk);}return Buffer.concat(chunks);}
async function file(res,req,p,mime,download=false,extraHeaders={}){
 const stat=await fsp.stat(p);const range=req.headers.range;
 const headers={'Content-Type':mime,'Accept-Ranges':'bytes','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',...extraHeaders};
 if(download)headers['Content-Disposition']=`attachment; filename*=UTF-8''${encodeURIComponent(path.basename(p))}`;
 let start=0,end=stat.size-1;
 if(range){
  const m=range.match(/^bytes=(\d*)-(\d*)$/);
  if(!m||(!m[1]&&!m[2])){res.writeHead(416,{'Content-Range':`bytes */${stat.size}`});return res.end();}
  start=m[1]?Number(m[1]):Math.max(0,stat.size-Number(m[2]));end=m[1]&&m[2]?Math.min(Number(m[2]),stat.size-1):stat.size-1;
  if(start>end||start>=stat.size){res.writeHead(416,{'Content-Range':`bytes */${stat.size}`});return res.end();}
  headers['Content-Range']=`bytes ${start}-${end}/${stat.size}`;
 }
 headers['Content-Length']=end-start+1;
 res.writeHead(range?206:200,headers);if(req.method==='HEAD')return res.end();
 if(stat.size===0)return res.end();
 const stream=fs.createReadStream(p,{start,end});stream.on('error',()=>res.destroy());stream.pipe(res);
}
const PRACTICE_BRIDGE=String.raw`(()=>{
 const channel='study-desk-practice',version=1;
 let groups=Array.from(document.querySelectorAll('[data-study-subject]'));
 if(!groups.length)groups=Array.from(document.querySelectorAll('.layout > nav > details'));
 if(!groups.length)groups=Array.from(document.querySelectorAll('nav details')).filter(d=>d.querySelector(':scope > summary'));
 const label=node=>(node.querySelector(':scope > summary')?.textContent||node.dataset.studySubject||'').trim();
 const norm=value=>String(value||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
 let active='',activeLocation=null;
 const send=(type,extra={})=>{try{parent.postMessage({channel,version,type,...extra},'*')}catch{}};
 const choose=subject=>{const wanted=norm(subject);if(!wanted)return null;let best=null,bestScore=0;for(const node of groups){const name=norm(label(node));if(!name)continue;const score=name===wanted?10000-wanted.length:name.includes(wanted)?1000+wanted.length:wanted.includes(name)?500+name.length:0;if(score>bestScore){best=node;bestScore=score}}return best;};
 const locationInfo=subject=>{const sections=Array.from(document.querySelectorAll('main section[id]'));const owned=sections.filter(section=>{const title=norm(section.querySelector('h2')?.textContent||'');return title.startsWith(norm(subject))});const pool=owned.length?owned:sections;const line=120;let section=pool.find(item=>{const rect=item.getBoundingClientRect();return rect.top<=line&&rect.bottom>line})||pool.find(item=>item.getBoundingClientRect().top>line)||pool[pool.length-1];if(!section)return{scrollY:window.scrollY,anchorId:'',articleIndex:null,offset:null};const articles=Array.from(section.querySelectorAll(':scope > article'));const target=articles.find(item=>item.getBoundingClientRect().bottom>line)||articles[articles.length-1]||section;const rect=target.getBoundingClientRect();return{scrollY:Math.max(0,window.scrollY),anchorId:section.id,articleIndex:target===section?null:articles.indexOf(target),offset:Math.max(-5000,Math.min(5000,rect.top))};};
 const restore=(saved,node)=>{if(saved&&typeof saved==='object'&&typeof saved.anchorId==='string'&&/^[\w-]{1,100}$/.test(saved.anchorId)){const section=document.getElementById(saved.anchorId);if(section){const articles=Array.from(section.querySelectorAll(':scope > article'));const target=Number.isInteger(saved.articleIndex)&&articles[saved.articleIndex]?articles[saved.articleIndex]:section;const desired=Number.isFinite(saved.offset)?saved.offset:0;window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-desired),behavior:'instant'});return true;}}if(saved&&Number.isFinite(saved.scrollY)&&saved.scrollY>0){window.scrollTo({top:saved.scrollY,behavior:'instant'});return true;}return false;};
 const moveToFirstModule=node=>{const link=node?.querySelector('a[href^="#"]');const target=link&&document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));if(target)window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-14),behavior:'instant'});else window.scrollTo({top:0,behavior:'instant'});};
 const focus=(subject,saved)=>{const node=choose(subject);if(!node)return false;for(const group of groups)group.open=group===node;active=label(node);activeLocation=null;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!restore(saved,node))moveToFirstModule(node);setTimeout(()=>{activeLocation=locationInfo(active);send('location',{subject:active,location:activeLocation})},100)}));return true;};
 addEventListener('message',event=>{if(event.source!==parent)return;const data=event.data;if(!data||data.channel!==channel||data.version!==version||data.type!=='focus')return;if(typeof data.subject!=='string'||data.subject.length>200)return;focus(data.subject,data.location)});
 document.addEventListener('click',event=>{const link=event.target.closest('a[href^="#"]');if(!link||!active)return;const id=decodeURIComponent(link.getAttribute('href').slice(1)),target=document.getElementById(id);if(!target||!target.matches('main section[id]'))return;const owner=norm(target.querySelector('h2')?.textContent||'');if(!owner.startsWith(norm(active)))return;activeLocation={scrollY:Math.max(0,window.scrollY),anchorId:id,articleIndex:null,offset:0};send('location',{subject:active,location:activeLocation})},true);
 document.addEventListener('click',event=>{const summary=event.target.closest('summary');const group=summary?.parentElement;if(!group||!groups.includes(group))return;const previousSubject=active,previousLocation=activeLocation||locationInfo(previousSubject||label(group));requestAnimationFrame(()=>{if(!group.open)group.open=true;for(const other of groups)if(other!==group)other.open=false;active=label(group);activeLocation=null;if(previousSubject!==active){const first=group.querySelector('a[href^="#"]');const target=first&&document.getElementById(decodeURIComponent(first.getAttribute('href').slice(1)));if(target)window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-14),behavior:'instant'});}send('focus',{subject:active,previousSubject,location:previousLocation})})},true);
 let timer=0;const saveLocation=()=>{if(!active)return;const current=locationInfo(active);if(current.anchorId)activeLocation=current;send('location',{subject:active,location:activeLocation||current})};addEventListener('scroll',()=>{if(!active)return;clearTimeout(timer);timer=setTimeout(saveLocation,120)},{passive:true});addEventListener('hashchange',saveLocation);addEventListener('pagehide',saveLocation);
 const fromUrl=new URLSearchParams(location.search).get('subject');if(fromUrl)focus(fromUrl,null);
})();`;
async function practicePage(res,req,p,sourceId,extraHeaders={}){
 let content=await fsp.readFile(p,'utf8');
 const assetBase=`/api/practice/${sourceId}/web/`;
 content=content.replace(/((?:src|href)\s*=\s*)(["'])(?:\.\/)?figures\/([A-Za-z0-9_-]{1,80}\.svg)\2/gi,(_,prefix,quote,name)=>`${prefix}${quote}${assetBase}figures/${name}${quote}`);
 const injection='<style>body{overscroll-behavior-y:contain}main section[id]{scroll-margin-top:14px}@media(max-width:800px){main section h2{font-size:1.25rem;margin-top:0}main section article{padding:14px;border-radius:12px;margin-block:12px}main section article p{line-height:1.6}main section img{max-width:100%;height:auto}}</style><script>'+PRACTICE_BRIDGE+'</script>';
 if(/<\/body\s*>/i.test(content))content=content.replace(/<\/body\s*>/i,injection+'</body>');
 else if(/<\/html\s*>/i.test(content))content=content.replace(/<\/html\s*>/i,injection+'</html>');
 else content+=injection;
 const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',...extraHeaders};
 headers['Content-Length']=Buffer.byteLength(content);
 res.writeHead(200,headers);if(req.method==='HEAD')return res.end();res.end(content);
}
const recognizeCrop=createOcrService();

const baseDir=process.env.STUDY_DATA_DIR||path.join(app,'user-data');
const managed=fs.existsSync(path.join(app,'managed.json'))||fs.existsSync(path.join(app,'board-access.json'));
const ownerOnly=fs.existsSync(path.join(app,'owner-only.flag'));
if(ownerOnly&&managed)throw Error('Use a separate folder for the student edition. Your owner data was left unchanged.');
const accounts=await profiles(baseDir,!managed&&fs.existsSync(path.join(app,'data/catalog.json')),ownerOnly);
const desks=new Map();
async function workspace({id,owner}){
 const dir=owner?baseDir:path.join(baseDir,'profiles',id),statePath=path.join(dir,'progress.json');
 await fsp.mkdir(dir,{recursive:true});
 const initial=owner?JSON.parse(await fsp.readFile(path.join(app,'data/catalog.json'),'utf8')):
 {schemaVersion:1,generatedAt:new Date().toISOString(),workbooks:[],pdfs:[],files:{},warnings:[]};
 const sourceManager=await createSourceManager(app,dir,initial,owner);
 if(!owner&&!fs.existsSync(path.join(dir,'initialized'))){
  for(let sem=1;sem<=8;sem++){
   const name='Semester '+sem+'.xlsx',source=path.join(app,'templates',name);
   if(!fs.existsSync(source))continue;
   const folder=path.join(dir,'sheets',String(sem));
   await fsp.mkdir(folder,{recursive:true});
   if(!fs.existsSync(path.join(folder,name)))await fsp.copyFile(source,path.join(folder,name),fs.constants.COPYFILE_EXCL);
   if(!sourceManager.list().some(s=>s.path===folder))await sourceManager.add({path:folder,collection:'Semester '+sem,label:'Semester '+sem,purpose:'study'});
  }
  await fsp.writeFile(path.join(dir,'initialized'),'1');
 }
 let catalog=sourceManager.combined();
let state;
try{state=validState(JSON.parse(await fsp.readFile(statePath,'utf8')));}catch(e){
 if(e.code!=='ENOENT')throw Error('Progress file needs recovery; it was NOT reset. Restore a user-data backup. '+e.message);
 state=blankState();
}
let validIds,pdfIds,room;
const backupCatalog=()=>room?.merge(catalog)??catalog;
function refreshCatalog(){catalog=sourceManager.combined();validIds=new Map(catalog.workbooks.flatMap(b=>b.sheets.flatMap(s=>s.rows.filter(r=>r.task).map(r=>[r.id,r]))));pdfIds=new Map(catalog.pdfs.map(p=>[p.id,p.pageCount]));}
refreshCatalog();
const snapshotPattern=/^(?:backup-\d+|daily-\d{4}-\d{2}-\d{2}|before-import)\.json$/;
async function snapshot(name,value){
 const file=path.join(dir,name);
 await fsp.writeFile(file+'.tmp',JSON.stringify(value));
 await fsp.rename(file+'.tmp',file);
}
let savedDay='';
async function persist(next){
 const tmp=statePath+'.tmp';
 const day=new Date().toLocaleDateString('sv-SE');
 if(day!==savedDay){
  await snapshot('daily-'+day+'.json',pack(state.revision?state:next,backupCatalog()));
  savedDay=day;
 }
 await fsp.writeFile(tmp,JSON.stringify(next));
 try{await fsp.copyFile(statePath,path.join(dir,`backup-${Date.now()}.json`));}catch(e){if(e.code!=='ENOENT')throw e;}
 await fsp.rename(tmp,statePath);
 const files=await fsp.readdir(dir);
 const old=files.filter(f=>/^backup-\d+\.json$/.test(f)).sort().slice(0,-10);
 old.push(...files.filter(f=>/^daily-.*\.json$/.test(f)&&snapshotPattern.test(f)).sort().slice(0,-7));
 for(const f of old)await fsp.unlink(path.join(dir,f)).catch(()=>{});
}
let writeQueue=Promise.resolve();
const sync=await createSyncManager({app,dir,getCatalog:()=>catalog,getState:()=>state,resolveFile:book=>sourceManager.resolve(catalog.files[book.fileId],root),onCatalog:refreshCatalog,applyFields:fields=>{const job=writeQueue.then(async()=>{const before=state,next=applyExcelFields(state,catalog,fields);next.revision=state.revision+1;validState(next);await persist(next);state=next;if(process.env.STUDY_SYNC!=='0')await sync.queue(before,next);});writeQueue=job.catch(()=>{});return job;}});


 const board=await connectBoard({app,dir,owner,managed});
 room=board?await classroom({app,dir,owner,managed}):null;
 const librarySync=managed?null:await library({app,dir,owner,manager:sourceManager,refresh:refreshCatalog});
 return async(req,res,url,localOrigin)=>{
  if(url.pathname==='/api/class-access'){
   if(!localOrigin||req.method!=='POST'||req.headers['x-desk-id']!==id)return json(res,403,{error:'Profile required.'});
   return json(res,200,room?await room.access():{holds:[]});
  }
  if(room?.locked()){
   if(req.method==='GET'&&url.pathname==='/api/catalog')return json(res,200,{workbooks:[],pdfs:[],files:{},warnings:[],classroom:{locked:true}});
   if(req.method==='GET'&&url.pathname==='/api/sources')return json(res,200,{sources:[]});
   if(url.pathname!=='/api/state'&&!(req.method==='GET'&&url.pathname==='/api/sync'))
    return json(res,423,{error:'Managed Edition access is on hold.'});
  }
  if(req.method==='GET'&&url.pathname==='/api/backups'){
   const files=(await fsp.readdir(dir)).filter(name=>snapshotPattern.test(name));
   const list=await Promise.all(files.map(async name=>{
    const stat=await fsp.stat(path.join(dir,name)).catch(()=>null);
    return stat&&{name,time:stat.mtimeMs};
   }));
   return json(res,200,list.filter(Boolean).sort((a,b)=>b.time-a.time));
  }
  if(req.method==='GET'&&url.pathname.startsWith('/api/backups/')){
   const name=url.pathname.slice('/api/backups/'.length);
   if(!snapshotPattern.test(name))return json(res,404,{error:'Unknown backup.'});
   const saved=JSON.parse(await fsp.readFile(path.join(dir,name),'utf8'));
   if(saved.format==='study-desk')return json(res,200,saved);
   return json(res,200,{...pack(validState(saved),backupCatalog()),createdAt:new Date(Number(name.slice(7,-5))).toISOString()});
  }
  if(['/api/class-sync','/api/class-admin'].includes(url.pathname)){
   if(!localOrigin||req.method!=='POST'||req.headers['x-desk-id']!==id)return json(res,403,{error:'Profile required.'});
   const admin=url.pathname==='/api/class-admin';
   if(admin&&!room?.admin)return json(res,403,{error:'Owner required.'});
   try{
    if(!admin)return json(res,200,room?await room.sync(url.searchParams.get('files')!=='defer'):managed?{unconfigured:true}:{});
    return json(res,200,await room.manage(url.searchParams.get('op'),url.searchParams,await body(req,52428800)));
   }catch(e){return json(res,400,{error:e.message})}
  }
  if(url.pathname==='/api/routine-template'&&req.method==='GET'){
   const source=await fsp.readFile(path.join(app,'data','routine.json'),'utf8').catch(()=>null);
   return json(res,200,{source});
  }
  if(url.pathname==='/api/coursework'){
   if(!localOrigin||req.method!=='POST'||req.headers['x-desk-id']!==id)return json(res,403,{error:'Sign in first.'});
   if(!board)return json(res,503,{error:'Connect the shared library to sync coursework.'});
   try{return json(res,200,await board(JSON.parse((await body(req,8192)).toString())))}
   catch(e){return json(res,400,{error:e.message})}
  }
  if(url.pathname==='/api/library-sync'){
   if(!localOrigin||req.method!=='POST'||req.headers['x-desk-id']!==id)return json(res,403,{error:'Sign in first.'});
   if(!librarySync)return json(res,200,{connected:false});
   const file=url.searchParams.get('file');
   try{return json(res,200,await librarySync(file,file?await body(req,52428800):null))}
   catch(e){return json(res,400,{error:e.message})}
  }
  if(url.pathname==='/api/cloud-session'){
   if(!localOrigin||req.method!=='POST'||req.headers['x-desk-id']!==id)return json(res,403,{error:'Profile required.'});
   const input=JSON.parse((await body(req,65536)).toString());
   if(!['get','set','remove'].includes(input.op)||!/^desk-[a-f0-9]{64}(-[a-z-]+)?$/.test(input.key)||!input.key.startsWith('desk-'+id))return json(res,400,{error:'Invalid session key.'});
   const target=path.join(dir,input.key+'.session');
   if(input.op==='get')return json(res,200,{value:await fsp.readFile(target,'utf8').catch(e=>{if(e.code==='ENOENT')return null;throw e})});
   if(input.op==='remove')await fsp.rm(target,{force:true});
   else await fsp.writeFile(target,String(input.value),{mode:0o600});
   return json(res,200,{ok:true});
  }
  if(url.pathname==='/api/shared-copy'&&req.method==='POST'){
   if(!localOrigin)return json(res,403,{error:'Local browser required.'});
   try{
    const name=url.searchParams.get('name'),semester=url.searchParams.get('semester'),owner=url.searchParams.get('owner');
    if(!/^[a-f0-9-]{36}$/.test(owner)||!/^[1-8]$/.test(semester)||!safeFilename(name)||!/\.(xlsx|pdf)$/i.test(name))throw Error('Invalid source.');
    const folder=path.resolve(dir,'shared',owner,semester),collection='Semester '+semester;
    await fsp.mkdir(folder,{recursive:true});
    const bytes=await body(req,50*1024*1024);
    if(!bytes.subarray(0,5).toString().startsWith(/\.pdf$/i.test(name)?'%PDF-':'PK'))throw Error('Unexpected file type.');
    const target=path.join(folder,name);
    try{await fsp.writeFile(target,bytes,{flag:'wx'});}
    catch(e){if(e.code!=='EEXIST')throw e;if(!(await fsp.readFile(target)).equals(bytes))return json(res,409,{error:'Local copy differs. Rename the new edition to protect existing progress.'});}
    const old=sourceManager.list().find(s=>s.path===folder);
    if(old)await sourceManager.refresh(old.id);
    else await sourceManager.add({path:folder,label:'Shared · '+collection+' · '+owner.slice(0,8),collection,purpose:'study'});
    refreshCatalog();return json(res,200,{ok:true});
   }catch(e){return json(res,400,{error:e.message});}
  }
  if(url.pathname==='/api/sync'&&req.method==='GET')return json(res,200,{...sync.status(),revision:state.revision,classVersion:room?.generation()??0});
  if(url.pathname==='/api/sync'&&req.method==='POST'){try{const input=JSON.parse((await body(req)).toString('utf8')||'{}');if(input.bookId)await sync.resolve(input.bookId,input.choice);else{await sync.drain();await sync.scan(true);}return json(res,200,sync.status());}catch(e){return json(res,400,{error:e.message});}}
  const cellRoute=url.pathname.match(/^\/api\/workbooks\/([A-Za-z0-9]+)\/cells$/);
  if(cellRoute&&req.method==='PATCH'){try{return json(res,200,await sync.edit(cellRoute[1],JSON.parse((await body(req)).toString('utf8'))));}catch(e){return json(res,/CONFLICT/.test(e.message)?409:/LOCKED|permission|EACCES/i.test(e.message)?423:400,{error:e.message});}}
  if(url.pathname==='/api/ocr'&&req.method==='POST'){
   if(!req.headers['content-type']?.startsWith('application/json'))return json(res,415,{error:'Use a JSON image request.'});
   try{const input=JSON.parse((await body(req,6*1024*1024)).toString('utf8'));return json(res,200,await recognizeCrop(input.image));}catch(e){return json(res,e.status||400,{error:e instanceof SyntaxError?'Invalid OCR request.':e.status?e.message:'OCR is unavailable. Check the local credential file.'});}
  }

  if(url.pathname==='/api/catalog'&&req.method==='GET')return json(res,200,room?.merge(catalog)??catalog);
  if(url.pathname==='/api/state'&&req.method==='GET')return json(res,200,state);
  if(url.pathname==='/api/sources'&&req.method==='GET')return json(res,200,{sources:sourceManager.list(),defaultAssignmentPath:path.join(root,'Assignment')});
  if(url.pathname==='/api/sources'&&req.method==='POST'){
   try{const input=JSON.parse((await body(req)).toString('utf8'));const real=await fsp.realpath(input.path);
   const privateFolder=path.dirname(path.resolve(process.env.STUDY_LIBRARY_CONFIG||path.join(app,'../Credentials/desk-library.json')));
   const privateRel=path.relative(privateFolder,real);
   if(!privateRel||(!privateRel.startsWith('..'+path.sep)&&!path.isAbsolute(privateRel))||privateFolder.startsWith(real+path.sep))throw Error('Select a study folder outside the credentials directory.');
   const rel=path.relative(path.resolve(baseDir),real);
   if(!rel||(!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel))||path.resolve(baseDir).startsWith(real+path.sep))throw Error('Select a folder outside private account storage.');
   await sourceManager.add(input);refreshCatalog();return json(res,200,{sources:sourceManager.list()});}catch(e){return json(res,e.status||400,{error:e.message});}
  }
  const practiceRoute=url.pathname.match(/^\/api\/practice\/([a-f0-9]{16})\/(web\/index\.html|web\/figures\/[A-Za-z0-9_-]{1,80}\.svg)$/);
  if(practiceRoute&&['GET','HEAD'].includes(req.method)){
   try{const asset=await sourceManager.practiceFile(practiceRoute[1],practiceRoute[2]);const csp={'Content-Security-Policy':`default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: http://127.0.0.1:${port} http://localhost:${port}; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; sandbox allow-scripts`};return asset.mime.startsWith('text/html')?await practicePage(res,req,asset.path,practiceRoute[1],csp):await file(res,req,asset.path,asset.mime,false,csp);}
   catch(e){return json(res,404,{error:'Connected practice page or asset is unavailable.'});}
  }
  const sourceRoute=url.pathname.match(/^\/api\/sources\/([a-f0-9]{16})(?:\/(refresh|attachment))?$/);
  if(sourceRoute){const [,id,action]=sourceRoute;
   try{
    if(req.method==='POST'&&action==='refresh'){await sourceManager.refresh(id);refreshCatalog();return json(res,200,{sources:sourceManager.list()});}
    if(req.method==='DELETE'&&!action){await sourceManager.detach(id);refreshCatalog();return json(res,200,{sources:sourceManager.list()});}
    if(req.method==='PUT'&&action==='attachment'){const result=await sourceManager.upload(id,url.searchParams.get('name'),await body(req,25*1024*1024));refreshCatalog();return json(res,200,result);}
   }catch(e){return json(res,e.status||400,{error:e.message});}
  }
  if(url.pathname==='/api/state'&&req.method==='PUT'){
   let chunks=[],length=0;
   for await(const chunk of req){length+=chunk.length;if(length>8*1024*1024)return json(res,413,{error:'Backup exceeds 8 MB.'});chunks.push(chunk);}
   const body=Buffer.concat(chunks).toString('utf8');
   let input;try{input=JSON.parse(body);validState(input.state);}catch(e){return json(res,400,{error:e.message});}
   const job=writeQueue.then(async()=>{
    const next=validState(input.state);
    if(input.expectedRevision!==state.revision){
     // A lost response may replay the last committed save. Never reapply its side effects.
     if(input.restore!==true&&input.expectedRevision===state.revision-1&&
        isDeepStrictEqual({...next,revision:state.revision},state))return json(res,200,{revision:state.revision});
     return json(res,409,{error:'Another tab saved newer progress. Export this tab as a backup, then reload.'});
    }
    for(const [id,p] of Object.entries(next.progress)){
     const task=validIds.get(id);
     if(task&&p.score!=null&&task.maxMarks!==undefined&&p.score>task.maxMarks)return json(res,400,{error:'Score exceeds maximum marks.'});
    }
    for(const id of Object.keys(next.pages)){
     const [pid,n]=id.split(':');if(pdfIds.has(pid)&&(+n<1||+n>pdfIds.get(pid)))return json(res,400,{error:'Page is outside the document.'});
    }
    if(input.restore===true){
     const previous=validState({...state,preferences:input.priorPreferences??state.preferences});
     await snapshot('before-import.json',pack(previous,backupCatalog()));
    }
    next.revision=state.revision+1;const before=state;await persist(next);state=next;if(process.env.STUDY_SYNC!=='0')await sync.queue(before,next);json(res,200,{revision:state.revision});
   });writeQueue=job.catch(()=>{});await job;return;
  }
  if(url.pathname.startsWith('/api/file/')&&['GET','HEAD'].includes(req.method)){
   const id=url.pathname.slice('/api/file/'.length),entry=catalog.files[id];
   const managed=room?.locate(id);
   if(managed)return file(res,req,managed.target,managed.mime,url.searchParams.has('download'));
   if(!entry)return json(res,404,{error:'File is not in the study catalog.'});
   const target=await sourceManager.resolve(entry,root);
   return await file(res,req,target,entry.mime,url.searchParams.has('download')||entry.mime==='application/octet-stream');
  }
  if(url.pathname.startsWith('/api/'))return json(res,404,{error:'Unknown API route.'});

 };
}
const server=http.createServer(async(req,res)=>{
 try{
  if(!allowedHosts.has(req.headers.host))return json(res,403,{error:'Local access only.'});
  const url=new URL(req.url,'http://127.0.0.1:'+port);
  const practiceRead=['GET','HEAD'].includes(req.method)&&practiceAssetRoute.test(url.pathname);
  const localOrigin=['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin);
  if(req.headers.origin&&!localOrigin&&!(req.headers.origin==='null'&&practiceRead))return json(res,403,{error:'Foreign origin rejected.'});
  if(url.pathname==='/api/health')return json(res,200,{ok:true,app:'study-desk',pid:process.pid,root:app,apiRevision});
  if(url.pathname==='/api/profile'){
   if(req.method==='POST'&&localOrigin){
    try{return json(res,200,await accounts.account(req,res,JSON.parse((await body(req,4096)).toString())))}
    catch(e){return json(res,400,{error:e.message})}
   }
   const p=accounts.current(req,res);return json(res,200,p?{name:p.name,id:p.id}:{first:await accounts.first(),ownerOnly});
  }
  if(url.pathname.startsWith('/api/')){
   if(!['GET','HEAD'].includes(req.method)&&!localOrigin)return json(res,403,{error:'Open this request from Study Desk.'});
   const p=accounts.current(req);
   if(!p||req.headers['x-desk-id']&&req.headers['x-desk-id']!==p.id)return json(res,401,{error:'Sign in again.'});
   if(ownerOnly&&!p.owner)return json(res,403,{error:'Owner required.'});
   if(!desks.has(p.id))desks.set(p.id,workspace(p).catch(e=>{desks.delete(p.id);throw e}));
   return await (await desks.get(p.id))(req,res,url,localOrigin);
  }
  if(vite)return vite.middlewares(req,res);
  let target=path.resolve(app,'dist','.'+decodeURIComponent(url.pathname));
  const base=path.resolve(app,'dist');
  if(!target.startsWith(base+path.sep)&&target!==base)return json(res,403,{error:'Invalid asset path.'});
  if(!fs.existsSync(target)||fs.statSync(target).isDirectory())target=path.join(base,'index.html');
  if(target===path.join(base,'index.html'))await ensureProductionBuild(app);
  const ext=path.extname(target),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wasm':'application/wasm','.webmanifest':'application/manifest+json; charset=utf-8'}[ext]||'application/octet-stream';
  return await file(res,req,target,mime);
 }catch(e){console.error(e.message);if(!res.headersSent)json(res,e.code==='ENOENT'?404:500,{error:e.code==='ENOENT'?'Source file moved or missing. Refresh the catalog.':'Local save or file operation failed: '+e.message});else res.destroy();}
});
server.listen(port,'127.0.0.1',()=>console.log(`Study Desk: http://127.0.0.1:${port} (${dev?'development':'production'})`));
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Port ${port} is busy. Close the other Study Desk process or set PORT.`:e.message);process.exit(1);});

