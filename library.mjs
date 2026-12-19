import fs from 'node:fs/promises';
import path from 'node:path';
import {safeFilename} from './sources.mjs';
const valid=file=>/^[1-8]\/[a-zA-Z0-9][a-zA-Z0-9._() -]{0,140}\.(xlsx|pdf)$/i.test(file)&&safeFilename(file.slice(2));
function check(file,data){
 if(!valid(file)||data.length>52428800||!data.subarray(0,5).toString().startsWith(/\.pdf$/i.test(file)?'%PDF-':'PK'))throw Error('Choose a PDF or Excel workbook up to 50 MB.');
}
export async function library({app,dir,owner,manager,refresh,request=fetch}){
 if(await fs.stat(path.join(app,'board-access.json')).catch(()=>null))return null;
 const config=process.env.STUDY_LIBRARY_CONFIG||path.resolve(app,'../Credentials/desk-library.json');
 const cfg=await fs.readFile(config,'utf8').then(JSON.parse).catch(()=>null);
 if(!cfg?.read||!/^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/desk-library$/.test(cfg.url))return null;
 const log=path.join(dir,'library-files.json');
 let seen=new Set(await fs.readFile(log,'utf8').then(JSON.parse).catch(e=>{if(e.code==='ENOENT')return [];throw e})),job;
 const publish=!!(owner&&cfg.write);
 async function remote(file='',bytes){
  const url=new URL(cfg.url);if(file)url.searchParams.set('file',file);
  const response=await request(url,{method:bytes?'POST':'GET',body:bytes,headers:{'x-library-key':bytes?cfg.write:cfg.read},signal:AbortSignal.timeout(60000),redirect:'error'});
  if(!response.ok)throw Error(bytes?'Upload failed. Use a new filename for a new edition.':'Cloud library unavailable. Local copies are safe.');
  return response;
 }
 async function pull(){
  const files=(await (await remote()).json()).filter(valid);
  let added=0;
  for(const file of files){
   if(seen.has(file))continue;
   const sem=file[0],name=file.slice(2),collection='Semester '+sem;
   if(owner&&name===collection+'.xlsx'&&manager.combined().workbooks.some(b=>b.collection===collection))continue;
   const folder=path.join(dir,'sheets',sem),target=path.join(folder,name);
   await fs.mkdir(folder,{recursive:true});
   const exists=await fs.stat(target).catch(()=>null);
   const old=manager.list().find(s=>s.path===folder);
   if(!exists){
    const bytes=Buffer.from(await (await remote(file)).arrayBuffer());check(file,bytes);
    const temp=target+'.partial';await fs.writeFile(temp,bytes);
    try{await fs.copyFile(temp,target,fs.constants.COPYFILE_EXCL)}finally{await fs.rm(temp,{force:true})}
   }
   if(!old)await manager.add({path:folder,label:collection,collection,purpose:'study'});
   else if(!exists||!Object.values(manager.combined().files).some(f=>f.sourceId===old.id&&f.path===name))await manager.refresh(old.id);
   seen.add(file);
   await fs.writeFile(log+'.tmp',JSON.stringify([...seen]));await fs.rename(log+'.tmp',log);
   refresh();if(!exists)added++;
  }
  return {connected:true,publish,count:files.length,added,checked:Date.now()};
 }
 return async(file,bytes)=>{
  if(bytes){
   if(!publish)throw Error('Publisher access required.');
   check(file,bytes);await remote(file,bytes);
   if(job)await job;
  }
  job??=pull().finally(()=>{job=null});return job;
 };
}
