import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
const extensions=new Set(['.pdf','.xlsx','.docx','.pptx','.txt','.md','.csv','.png','.jpg','.jpeg','.webp','.zip','.py','.ipynb','.java','.c','.cpp','.js','.ts','.sql']);
export function safeFilename(name){return typeof name==='string'&&name.length>0&&name.length<=180&&name===path.basename(name)&&!/[<>:"/\\|?*\x00-\x1f]/.test(name)&&!/[. ]$/.test(name)&&!/^\./.test(name)&&! /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)&&extensions.has(path.extname(name).toLowerCase());}
export function within(root,target){const rel=path.relative(root,target);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);}
async function readJson(p,fallback){try{return JSON.parse(await fs.readFile(p,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}}
async function atomic(p,data){const temp=p+'.tmp';await fs.writeFile(temp,JSON.stringify(data,null,2));await fs.rename(temp,p);}
export async function createSourceManager(app,dir,base,owner=true){
 const config=path.join(dir,'sources.json'),attachmentsFile=path.join(dir,'attachments.json'),cacheDir=path.join(dir,'catalogs'),portableDir=path.join(app,'portable-content');
 await fs.mkdir(cacheDir,{recursive:true});let sources=await readJson(config,[]),attachments=await readJson(attachmentsFile,{}),cache={};let busy=false;
 const portable=!owner?[]:await readJson(path.join(portableDir,'sources.json'),[]),portableById=new Map(portable.filter(s=>/^[a-f0-9]{16}$/.test(s.id)&&typeof s.path==='string'&&within(path.resolve(app),path.resolve(app,s.path))&&(!s.cache||within(path.resolve(app),path.resolve(app,s.cache)))).map(s=>[s.id,s]));
 for(const s of portable){if(!sources.some(x=>x.id===s.id))sources.push({...s,path:path.resolve(app,s.path)});}
 for(const s of sources){
  cache[s.id]=await readJson(path.join(cacheDir,s.id+'.json'),null);
  if(!cache[s.id]){const fallback=portableById.get(s.id);if(fallback?.cache)cache[s.id]=await readJson(path.resolve(app,fallback.cache),null);}
 }
 async function rootsFor(source){
  const roots=[];
  const fallback=portableById.get(source.id);
  const addPortable=async()=>{if(!fallback)return;try{const root=await fs.realpath(path.resolve(app,fallback.path));if(!roots.includes(root))roots.push(root);}catch{}};
  if(source.practice===true)await addPortable();
  try{const root=await fs.realpath(source.path);if(!roots.includes(root))roots.push(root);}catch{}
  await addPortable();
  if(!roots.length)throw Error('This connected folder is unavailable. Reconnect it in Connected folders.');
  return roots;
 }
 function combined(){const c={...base,workbooks:[...base.workbooks],pdfs:[...base.pdfs],files:{...base.files},warnings:[...base.warnings]};for(const s of sources){const x=cache[s.id];if(!x)continue;c.workbooks.push(...x.workbooks.map(b=>({...b,sourceId:s.id})));c.pdfs.push(...x.pdfs.map(p=>({...p,sourceId:s.id})));Object.assign(c.files,Object.fromEntries(Object.entries(x.files).map(([id,f])=>[id,{...f,collection:s.collection}])));c.warnings.push(...x.warnings.map(w=>s.label+': '+w));}for(const [id,f] of Object.entries(attachments))if(sources.some(s=>s.id===f.sourceId))c.files[id]=f;return c;}
 const list=()=>sources.map(s=>({...s,files:Object.keys(cache[s.id]?.files||{}).length,workbooks:cache[s.id]?.workbooks?.length||0,pdfs:cache[s.id]?.pdfs?.length||0,warnings:cache[s.id]?.warnings||[],indexedAt:cache[s.id]?.generatedAt||null}));
 async function locked(fn){if(busy){const e=Error('Another folder operation is running. Please wait.');e.status=409;throw e;}busy=true;try{return await fn();}finally{busy=false;}}
 async function scan(source){
  const input=path.join(cacheDir,source.id+'-request.json'),output=path.join(cacheDir,source.id+'-scan.json');await fs.writeFile(input,JSON.stringify(source));
  const bundled='python';let python=process.env.STUDY_PYTHON;
  if(!python){try{await fs.access(bundled);python=bundled;}catch{python='python';}}
  await new Promise((resolve,reject)=>{const child=spawn(python,['-X','utf8',path.join(app,'scripts/index_catalog.py'),'--source',input,'--output',output],{windowsHide:true});let error='';const timer=setTimeout(()=>{child.kill();reject(Error('Scan timed out. Choose a smaller folder.'));},600000);child.stdout.resume();child.stderr.on('data',d=>error=(error+d).slice(-3000));child.on('error',e=>{clearTimeout(timer);reject(e);});child.on('exit',code=>{clearTimeout(timer);code===0?resolve():reject(Error('Folder scan failed: '+error));});});
  const data=JSON.parse(await fs.readFile(output,'utf8'));await atomic(path.join(cacheDir,source.id+'.json'),data);await fs.unlink(input);await fs.unlink(output);return data;
 }
 async function add(input){return locked(async()=>{
  if(typeof input.path!=='string'||!path.isAbsolute(input.path)||typeof input.label!=='string'||!input.label.trim()||input.label.length>100||typeof input.collection!=='string'||!input.collection.trim()||input.collection.length>100||!['study','assignments'].includes(input.purpose))throw Error('Enter an absolute folder path, name, collection and valid purpose.');
  const absolute=path.resolve(input.path.trim());if(absolute===path.parse(absolute).root)throw Error('Choose a specific folder, not an entire drive.');
  const real=await fs.realpath(absolute);if(!(await fs.stat(real)).isDirectory())throw Error('This path is not a folder.');
  if(sources.some(s=>s.path.toLowerCase()===real.toLowerCase()))throw Error('That folder is already connected. Refresh its existing card.');
  const source={id:createHash('sha256').update(real.toLowerCase()).digest('hex').slice(0,16),path:real,label:input.label.trim(),collection:input.collection.trim(),purpose:input.purpose,recursive:input.recursive===true,...(input.practice===true?{practice:true}:{})};
  const data=await scan(source);sources=[...sources,source];await atomic(config,sources);cache[source.id]=data;return source;
 });}
 async function refresh(id){return locked(async()=>{const source=sources.find(s=>s.id===id);if(!source)throw Error('Folder is not connected.');cache[id]=await scan(source);return source;});}
 async function detach(id){return locked(async()=>{sources=sources.filter(s=>s.id!==id);await atomic(config,sources);});}
 async function upload(id,name,bytes){return locked(async()=>{
  const source=sources.find(s=>s.id===id&&s.purpose==='assignments');if(!source)throw Error('Choose a connected assignment-storage folder.');
  if(!safeFilename(name))throw Error('Use a supported document/code filename without path separators or reserved names.');
  if(bytes.length>25*1024*1024)throw Error('Attachment exceeds 25 MiB.');
  const root=await fs.realpath(source.path),ext=path.extname(name),stored=path.basename(name,ext)+'-'+randomUUID().slice(0,8)+ext,target=path.join(root,stored);
  if(!within(root,target))throw Error('Invalid attachment path.');await fs.writeFile(target,bytes,{flag:'wx'});
  const fid=createHash('sha256').update(source.id+'|attachment|'+stored).digest('hex').slice(0,16);attachments[fid]={sourceId:source.id,path:stored,mime:ext.toLowerCase()==='.pdf'?'application/pdf':'application/octet-stream',name,attachment:true};await atomic(attachmentsFile,attachments);return {id:fid,name,storedName:stored};
 });}
 async function resolve(entry,baseRoot){const source=entry.sourceId?sources.find(s=>s.id===entry.sourceId):null;if(entry.sourceId&&!source)throw Error('Reconnect this attachment folder first.');const roots=source?await rootsFor(source):[await fs.realpath(baseRoot)];let failure;for(const root of roots){try{const target=await fs.realpath(path.resolve(root,entry.path));if(!within(root,target))throw Error('File is outside its registered folder.');return target;}catch(e){if(e.message.includes('outside its registered'))throw e;failure=e;}}throw Error('Connected file is unavailable.'+(failure?.code==='ENOENT'?' Reconnect its folder or restore the bundled content.':''));}
 async function practiceFile(id,relative){
  const source=sources.find(s=>s.id===id&&s.purpose==='study'&&s.practice===true);
  if(!source)throw Error('No connected practice page is configured for this semester.');
  if(relative!=='web/index.html'&&!/^web\/figures\/[A-Za-z0-9_-]{1,80}\.svg$/.test(relative))throw Error('Practice asset is not in the allowlist.');
  const roots=await rootsFor(source);let failure;
  for(const root of roots){try{const target=await fs.realpath(path.resolve(root,relative));if(!within(root,target))throw Error('Practice asset is outside its connected folder.');const stat=await fs.stat(target);if(!stat.isFile())continue;return {path:target,mime:relative.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8'};}catch(e){if(e.message.includes('outside its connected'))throw e;failure=e;}}
  throw failure||Error('Practice asset is unavailable.');
 }
 return {combined,list,add,refresh,detach,upload,resolve,practiceFile};
}

