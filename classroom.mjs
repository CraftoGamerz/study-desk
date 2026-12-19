import fs from 'node:fs/promises';
import path from 'node:path';
import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {safeFilename} from './sources.mjs';

const run=promisify(execFile);
const digest=s=>createHash('sha256').update(s).digest('hex').slice(0,16);
const valid=file=>typeof file==='string'&&/^[1-8]\/[a-z0-9][a-z0-9_ ().-]{0,140}\.(xlsx|pdf)$/i.test(file)&&safeFilename(file.slice(2));
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
async function store(p,v){
 await fs.writeFile(p+'.tmp',JSON.stringify(v));
 await fs.rename(p+'.tmp',p);
}
export function stableTopics(book){
 book.managed=true;
 for(const sheet of book.sheets){
  const seen=new Map();
  for(const row of sheet.rows.filter(r=>r.task)){
   const topic=JSON.stringify([sheet.id,row.module,String(row.title).trim().toLowerCase()]);
   const n=seen.get(topic)||0;seen.set(topic,n+1);
   row.id=digest(topic+'|'+n);
  }
 }
}
export async function classroom({app,dir,owner}){
 const cfg=await read(process.env.STUDY_LIBRARY_CONFIG||path.resolve(app,'../Credentials/desk-library.json')).catch(()=>null);
 const member=await read(path.join(app,'board-access.json')).catch(()=>cfg);
 const admin=!!(owner&&cfg?.write&&member===cfg);
 const config=admin?cfg:member;
 if(!config?.read||!/^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/desk-library$/.test(config.url))return null;
 const profile=await fs.readFile(path.join(dir,'coursework.key'),'utf8');
 const base=path.join(dir,'class'),file=path.join(base,'manifest.json');
 await fs.mkdir(base,{recursive:true});
 let job,manifest=await read(file).catch(()=>null),assets=new Map(),failed=false;
 async function remote(op,params={},body={},legacy=false){
  const url=new URL(legacy?config.url:config.url.replace(/desk-library$/,'desk-class'));
  if(!legacy)url.searchParams.set('op',op);
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  const res=await fetch(url,{method:legacy?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(op==='access'?5000:60000),
   headers:{'x-library-key':legacy?config.read:admin?config.write:config.read,'x-profile':profile},
   body:legacy?undefined:Buffer.isBuffer(body)?body:JSON.stringify(body)});
  if(!res.ok)throw Error(res.status===409?'Another change was saved. Refresh and try again.':res.status===403?'Access denied.':res.status===400?'Check your file and settings.':'Class service unavailable. Try again.');
  return res;
 }
 async function manage(op,params,input){
  if(!admin)throw Error('Owner required.');
  if(op==='list'){
   const [data,masters]=await Promise.all([remote('list').then(r=>r.json()),remote('',{},{},true).then(r=>r.json()).catch(()=>[])]);
   return {...data,masters:masters.filter(valid)};
  }
  const revision=params.get('revision');
  if(!revision||!/^\d+$/.test(revision))throw Error('Refresh the console first.');
  if(op==='save'||op==='set-access')return (await remote(op,{revision},JSON.parse(input.toString()))).json();
  const name=params.get('file');
  if(!valid(name)||!['upload','copy'].includes(op))throw Error('Select a semester and a valid Excel or PDF filename.');
  const bytes=op==='copy'?Buffer.from(await (await remote('',{file:name},{},true)).arrayBuffer()):input;
  return (await remote('upload',{revision,file:name},bytes)).json();
 }
 async function asset(r,download){
  if(!valid(r.file)||!/^[-a-f0-9]{36}\.(pdf|xlsx)$/.test(r.current))throw Error('Invalid release.');
  const folder=path.join(base,r.current),target=path.join(folder,r.file.slice(2));
  const index=folder+'.json';
  const cached=await read(index).catch(()=>null);
  if(cached&&await fs.stat(target).catch(()=>null))return {target,data:cached};
  if(!download)throw Error('Cache unavailable');
  const bytes=Buffer.from(await (await remote('download',{key:r.current})).arrayBuffer());
  await fs.mkdir(folder,{recursive:true});
  await fs.writeFile(target,bytes);
  const request=folder+'.request',out=folder+'.scan';
  await store(request,{id:digest(r.id),path:folder,collection:'Semester '+r.file[0],purpose:'study'});
  await run(process.env.STUDY_PYTHON||'python',['-X','utf8',path.join(app,'scripts/index_catalog.py'),'--source',request,'--output',out],{windowsHide:true,timeout:180000});
  const data=await read(out);
  if(data.workbooks.length+data.pdfs.length!==1)throw Error('Invalid release.');
  data.workbooks.forEach(stableTopics);
  await store(index,data);
  await Promise.all([request,out].map(p=>fs.unlink(p).catch(()=>{})));
  return {target,data};
 }
 if(manifest&&!admin){
  for(const r of manifest.resources){
   try{assets.set(r.current,await asset(r,false))}catch{failed=true}
  }
 }
 const report=()=>({applied:manifest?.revision??-1,error:failed});
 async function pull(){
  if(admin)return {admin:true};
  const next=await (await remote('sync',{},report())).json();
  const changed=failed||next.revision!==manifest?.revision||JSON.stringify(next.resources)!==JSON.stringify(manifest?.resources);
  if(changed){
   const fresh=new Map();
   failed=false;
   for(const r of next.resources){
    try{fresh.set(r.current,assets.get(r.current)||await asset(r,true))}
    catch{failed=true}
   }
   assets=fresh;manifest=next;
   await store(file,next);
   await remote('sync',{},report()).then(r=>r.body?.cancel()).catch(()=>{});
  }
  return {changed,failed};
 }
 function merge(c){
  const result={...c,workbooks:[...c.workbooks],pdfs:[...c.pdfs],files:{...c.files},
   classroom:admin?{admin:true}:{id:manifest?.id,policy:manifest?.policy,revision:manifest?.revision,maintenance:manifest?.maintenance,failed}};
  for(const {data} of assets.values()){
   result.workbooks.push(...data.workbooks);result.pdfs.push(...data.pdfs);Object.assign(result.files,data.files);
  }
  return result;
 }
 function locate(id){
  for(const {target,data} of assets.values())if(Object.hasOwn(data.files,id))return {target,mime:data.files[id].mime};
 }
 const accessFile=path.join(base,'access.json');
 let decision=admin?null:await read(accessFile).catch(()=>null),checking;
 const locked=()=>!admin&&!!decision?.holds?.some(h=>!h.until||h.until>Date.now());
 async function access(){
  if(admin)return {holds:[]};
  if(!checking)checking=(async()=>{
   try{
    const next=await (await remote('access')).json();
    if(JSON.stringify(next)!==JSON.stringify(decision)){
     decision=next;
     await store(accessFile,next);
    }
    return next;
   }catch{return {holds:[],...decision,offline:true}}
  })().finally(()=>{checking=null});
  return checking;
 }
 return {admin,manage,merge,locate,locked,access,sync:()=>job??=pull().finally(()=>{job=null})};
}
