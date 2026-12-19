import {apiRevision} from './api-revision.mjs';
import {createHash} from 'node:crypto';
import {spawnSync,spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const root=path.resolve(import.meta.dirname,'..');
const port=Number(process.env.PORT||5173);
const url='http://127.0.0.1:'+port;
const action=process.argv[2];
const pidFile=path.join(root,'.cache','desktop.pid');
const log=path.join(root,'.cache','startup.log');

async function health(){
 const res=await fetch(url+'/api/health',{signal:AbortSignal.timeout(2000)}).catch(e=>{
  if(e.cause?.code==='ECONNREFUSED')return null;
  throw e;
 });
 if(!res)return null;
 const h=await res.json();
 if(h.app!=='study-desk'||!Number.isSafeInteger(h.pid)||h.pid<=0||
    path.resolve(h.root).toLowerCase()!==root.toLowerCase()){
  throw Error('Port '+port+' belongs to another app or Study Desk folder.');
 }
 return h;
}
async function main(){
 const current=await health();
 if(action==='stop'){
  if(!current)return;
  if(await fs.readFile(pidFile,'utf8').catch(()=>'')!==String(current.pid))
   throw Error('This server was started separately. Close its original terminal.');
  process.kill(current.pid);
  for(let n=0;n<30;n++){
   await sleep(150);
   if(!await health())return;
  }
  throw Error('Server still running.');
 }
 if(current&&current.apiRevision!==await apiRevision(root))
  throw Error('Server update pending. Wait for your work to save, run Stop Study Desk.cmd, then Start Study Desk.cmd.');
 const stamp=path.join(root,'.cache','installed');
 const lock=await fs.readFile(path.join(root,'package-lock.json'));
 const expected=createHash('sha256').update(lock).update(process.versions.node.split('.')[0]).digest('hex');
 const ready=await fs.readFile(stamp,'utf8').catch(()=>'')===expected&&
  await fs.stat(path.join(root,'node_modules/.bin/vite.cmd')).then(s=>s.isFile()).catch(()=>false);
 if(!ready){
  if(current)throw Error('Save your work and stop Study Desk before updating dependencies.');
  if(action!=='setup')throw Error('Run Start Study Desk.cmd once to finish setup.');
  const install=spawnSync('cmd.exe',['/d','/c','npm.cmd ci --no-audit --no-fund'],{cwd:root,stdio:'inherit',windowsHide:true});
  if(install.status!==0)throw Error('Unable to install dependencies. Check the internet connection and retry.');
  await fs.writeFile(stamp,expected);
  // Extracted source timestamps may be older than the previous build.
  await fs.utimes(path.join(root,'package.json'),new Date(),new Date());
 }
 if(action==='setup')return;
 if(!current){
  const out=await fs.open(log,'a');
  const child=spawn(process.execPath,['server.mjs','--production'],{
   cwd:root,windowsHide:true,detached:true,stdio:['ignore',out.fd,out.fd],
   env:{...process.env,STUDY_PYTHON:process.env.STUDY_PYTHON||'python'}
  });
  child.unref();
  await out.close();
  for(let n=0;n<240;n++){
   await sleep(250);
   const h=await health();
   if(h){
    if(h.pid===child.pid)await fs.writeFile(pidFile,String(h.pid));
    return;
   }
   if(child.exitCode!==null&&n>4)break;
  }
  throw Error('Server did not become ready. Check the startup log.');
 }
}
try{
 await fs.mkdir(path.dirname(log),{recursive:true});
 await main();
 if(action==='open'){
  const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,windowsHide:true,stdio:'ignore'});
  browser.unref();
 }
}catch(e){
 console.error(e.message);
 await fs.appendFile(log,new Date().toISOString()+' '+e.message+'\n').catch(()=>{});
 process.exitCode=1;
}
